import assert from 'node:assert/strict';
import test from 'node:test';
import { extract } from './extract.mjs';

const issue_date = '1982-05-26';
const parse = (ocr_text, extra) => extract({ ocr_text, issue_date, ...extra }).articles.flatMap(a => a.facts);

test('keeps race context inside the source column', () => {
  const rows = parse([
    'Slinger Speedway, May 23',
    'Sportsman Feature: Tom Bromley, New Berlin; Ron Howden, Richfield',
    '=== COLUMN 2 ===',
    'Late Model Feature: John Ziegler, Sun Prairie; Dave Watson, Milton',
  ].join('\n'));
  assert.deepEqual(rows.map(r => [r.track_name,r.race_date,r.position]), [
    ['Slinger Speedway','1982-05-23',1], ['Slinger Speedway','1982-05-23',2],
    [null,null,1], [null,null,2],
  ]);
});

test('distinguishes final points, interim points, and championships', () => {
  const rows = parse([
    'Slinger Speedway, 1982',
    'Sportsman Point Standings:',
    '1. Art Wachs 2,400',
    'Sportsman Final Point Standings:',
    '1. Tom Bromley 2,300',
    '2. Art Wachs 2,200',
    'Sportsman Track Champion: Tom Bromley',
  ].join('\n'));
  assert.deepEqual(rows.map(r => [r.kind,r.driver_name,r.position,r.points,r.season_year]), [
    ['standing','Tom Bromley',1,2300,1982], ['standing','Art Wachs',2,2200,1982],
    ['championship','Tom Bromley',1,null,1982],
  ]);
});

test('leaves invalid dates and ambiguous feature labels for review', () => {
  const rows = parse('Slinger Speedway, May 32\nFeature: 1. Tom Bromley; 3. Art Wachs');
  assert.deepEqual(rows.map(r => [r.race_date,r.division_name,r.position]), [[null,null,1],[null,null,3]]);
  assert.deepEqual(parse('Sportsman Feature: 1. Tom Bromley; 1. Art Wachs'), []);
  assert.deepEqual(parse('Sportsman Semi-Feature: Tom Bromley; Art Wachs'), []);
});

test('restores a wrapped feature list from interleaved OCR line coordinates', () => {
  const a = ['Slinger Speedway, May 23', 'Sportsman', 'Feature: Tom Bromley, New Berlin; Ron', 'Howden, Richfield; Lonnie Lentz, Watertown.'];
  const b = ['On the opposite side is a separate article', 'An advertisement describes next weekend', 'Late models will race at another track', 'Reserved seating is available at the office'];
  const line = (t,x,y) => ({ t,x,y,w:0.25,h:0.009 });
  const line_layout = [];
  for (let i=0; i<8; i++) {
    line_layout.push(line(a[i] || 'On this side is the remainder of the story',0.1,0.1+i*0.012));
    line_layout.push(line(b[i] || 'More details about next week will follow',0.58,0.1+i*0.012));
  }
  const ocr_text = line_layout.map(l => l.t).join('\n');
  const rows = parse(ocr_text,{line_layout});
  assert.deepEqual(rows.map(r => [r.driver_name,r.position,r.race_date]), [
    ['Tom Bromley',1,'1982-05-23'], ['Ron Howden',2,'1982-05-23'], ['Lonnie Lentz',3,'1982-05-23'],
  ]);
  assert.ok(rows.every(r => ocr_text.includes(r.evidence)));
});

test('holds positions after OCR loses a separator between two finishers', () => {
  const rows = parse('Sportsman Feature: Tom Bromley, New Berlin; Ron Howden, Richfield Art Wachs, Hartford; Lee Sohns, Waterford');
  assert.deepEqual(rows.map(row => [row.driver_name,row.position]), [['Tom Bromley',1]]);
});
