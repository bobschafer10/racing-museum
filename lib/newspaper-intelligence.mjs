export const VERSION = 'local-v4';

const marker = /^[ \t]*===[ \t]*COLUMN[ \t]+\d+[ \t]*===[ \t]*$/gim;
const trackPattern = "[A-Z][A-Za-z0-9 &'’.-]{2,50} (?:Speedway|Raceway|Race Track|Motorplex)";
const divisionPattern = "Late Model Sportsman|Limited Late Models?|Super Late Models?|Late Models?|Sportsm[ae]n|Mini[- ]?Stocks?|Hobby Stocks?|Street Stocks?|Modifieds?|Figure (?:8|Eight)|Sprint Cars?|Midgets?";
const placement = /^(\d{1,3})(?:[.)-]|\s+-)\s+(.+)$/;
const namePattern = /^[\p{Lu}][\p{L}.'’\-]+(?: [\p{Lu}][\p{L}.'’\-]+){1,4}$/u;
const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const datePattern = new RegExp(`\\b(${months.map(m => m.length > 3 ? m.slice(0,3) + '(?:' + m.slice(3) + ')?' : m).join('|')})\\.? +(\\d{1,2})(?:,? +(19\\d{2}|20\\d{2})\\b)?`, 'i');

function raceDate(header, issueDate) {
  const date = header.match(datePattern);
  if (!date || !issueDate) return null;
  const month = months.findIndex(m => m.slice(0,3).toLowerCase() === date[1].slice(0,3).toLowerCase()) + 1;
  const year = Number(date[3] || issueDate.slice(0,4));
  const result = `${year}-${String(month).padStart(2,'0')}-${date[2].padStart(2,'0')}`;
  const epoch = Date.parse(result);
  if (!Number.isFinite(epoch) || new Date(epoch).toISOString().slice(0,10) !== result || result > issueDate) return null;
  // An undated year is safe only within the recent reporting window.
  if (!date[3] && Date.parse(issueDate) - epoch > 31 * 86400000) return null;
  return result;
}

function driver(text) {
  const [driverName, ...hometown] = text.split(/,(?!\s*(?:Jr|Sr)\b)/i);
  // A dropped semicolon can merge two finishers into one token. Do not
  // assign positions past that break in an unnumbered list.
  if (hometown.length > 2 || (hometown.length === 2 && !/^\s*[A-Z]{2}\.?\s*$/.test(hometown[1]))) return null;
  const name = driverName.trim();
  return namePattern.test(name.replace(/,/, '')) ? name : null;
}

export function validate(page, output) {
  for (const article of output.articles) {
    if (!article.evidence || !page.ocr_text.includes(article.evidence)) throw Error('Invalid article evidence');
    for (const fact of article.facts) {
      if (!fact.evidence || !article.evidence.includes(fact.evidence)) throw Error('Invalid fact evidence');
    }
  }
  return output;
}

function columns(page) {
  const text = page.ocr_text;
  const original = text.split(marker);
  if (original.length > 1 || !Array.isArray(page.line_layout)) {
    return original.map(column => ({ text: column, layout: original.length > 1 ? 'column' : 'unsegmented' }));
  }

  const lines = page.line_layout.filter(line => typeof line.t === 'string' && line.t.trim() && !/^\d$/.test(line.t.trim()) &&
    [line.x, line.y, line.w, line.h].every(Number.isFinite) && line.w > 0 && line.h > 0);
  const body = lines.filter(line => line.w >= 0.09 && line.w <= 0.46);
  if (body.length < 12) return [{ text, layout: 'unsegmented' }];

  // Learn stable gutters from the horizontal gaps in body text. Keep spanning
  // headlines out of the vote so they cannot combine adjoining columns.
  const cuts = [];
  let gap = [];
  for (let i = 8; i < 93; i++) {
    const x = i / 100;
    const crossing = body.filter(line => line.x < x && line.x + line.w > x).length;
    if (crossing <= Math.max(1, body.length * 0.025)) gap.push(x);
    else if (gap.length) {
      const cut = gap[Math.floor(gap.length / 2)];
      if (body.filter(line => line.x + line.w <= cut).length >= 6 &&
          body.filter(line => line.x >= cut).length >= 6) cuts.push(cut);
      gap = [];
    }
  }
  if (!cuts.length) return [{ text, layout: 'unsegmented' }];

  return [0, ...cuts].map((left, index) => {
    const right = cuts[index] ?? 1;
    const sorted = lines.filter(line => line.x + line.w / 2 >= left && line.x + line.w / 2 < right &&
      line.x >= left - 0.02 && line.x + line.w <= right + 0.02)
      .sort((a,b) => a.y-b.y || a.x-b.x);
    const rows = [];
    for (const line of sorted) {
      const row = rows.at(-1);
      if (row && Math.abs(row.y - line.y) <= Math.min(row.h,line.h) * 0.5) row.parts.push(line);
      else rows.push({ y: line.y, h: line.h, parts: [line] });
    }
    let last;
    let reconstructed = '';
    const map = [];
    for (const row of rows) {
      if (last) reconstructed += row.y - last.y > 0.032 ? '\n\n' : '\n';
      const start = reconstructed.length;
      const pieces = row.parts.sort((a,b) => a.x-b.x).map(line => line.t.trim());
      reconstructed += pieces.join(' ');
      map.push({ start, end: reconstructed.length, y: row.y, pieces });
      last = row;
    }
    return { text: reconstructed, layout: 'geometry', map };
  });
}

function archiveEvidence(page, column, start, end, extra = []) {
  if (!column.map && !extra.length) return column.text.slice(start,end);
  const pieces = [
    ...(column.map ? column.map.filter(row => row.start < end && row.end > start).flatMap(row => row.pieces) : [column.text.slice(start,end)]),
    ...extra,
  ].map(piece => ({ start: page.ocr_text.indexOf(piece), length: piece.length }));
  if (pieces.some(piece => piece.start < 0)) return null;
  return page.ocr_text.slice(Math.min(...pieces.map(p => p.start)), Math.max(...pieces.map(p => p.start+p.length)));
}

const datelinePattern = /^([A-Z][A-Za-z .'-]+),\s*([A-Za-z]{2}),\s*([A-Za-z]{3,9}\.?\s+\d{1,2}(?:,?\s+\d{4})?)\s*[-–—]/;

function articleDatelines(page, layouts) {
  if (layouts[0]?.layout !== 'geometry' || !Array.isArray(page.track_names)) return [];
  return layouts.flatMap((column, index) => column.map.flatMap((line, lineIndex) => {
    const match = column.text.slice(line.start,line.end).match(datelinePattern);
    const date = match && raceDate(match[3],page.issue_date);
    if (!date) return [];
    const nearby = column.map.slice(lineIndex,lineIndex+6);
    const context = column.text.slice(line.start,nearby.at(-1).end);
    const names = page.track_names.filter(name => context.toLowerCase().includes(name.toLowerCase()))
      .sort((a,b) => b.length-a.length);
    if (!names.length) return [];
    return [{ index, y: line.y, date, track: names[0], pieces: nearby.flatMap(row => row.pieces) }];
  }));
}

export function extract(page) {
  const articles = [];
  const layouts = columns(page);
  const datelines = articleDatelines(page, layouts);
  for (const [columnIndex, layout] of layouts.entries()) {
    const column = layout.text;
    const lines = [...column.matchAll(/[^\r\n]+/g)];
    let track, context, division;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i][0].trim();
      const trackMatch = line.match(new RegExp(`^(${trackPattern})(?=[:;, –—-]|$)`));
      if (trackMatch) {
        track = trackMatch[1];
        context = i;
        division = null;
      } else if (/^[A-Z .'-]+,\s*[A-Z]{2},/.test(line) || (i && lines[i].index - lines[i-1].index - lines[i-1][0].length > 3)) {
        track = null;
        division = null;
      }
      const divisionOnly = line.match(new RegExp(`^(${divisionPattern})$`, 'i'));
      if (divisionOnly) division = divisionOnly[1];
      const heading = line.match(new RegExp(`^(?:(${trackPattern})\\s*[:–—-]\\s*)?(?:(${divisionPattern})\\s+)?(Feature|Main Event|Final(?: Season)? (?:Point |Points )?Standings|(?:Track |Season )?Champion)(?=\\s*:|$)\\s*:?(.*)$`, 'i'));
      if (!heading) continue;
      const [, inlineTrack, inlineDivision, label, remainder] = heading;
      const kind = /^final/i.test(label) ? 'standing' : /champion/i.test(label) ? 'championship' : 'result';
      const anchor = layout.map?.[i];
      const candidates = anchor ? datelines.filter(d => d.index === columnIndex - 1 && Math.abs(d.y-anchor.y)<0.16) : [];
      const adjacent = candidates.length === 1 ? candidates[0] : null;
      const currentTrack = inlineTrack || (track && i - context <= 25 ? track : null) || adjacent?.track || null;
      const currentDivision = inlineDivision || division || null;
      if (kind === 'result') division = null;
      const start = currentTrack && !inlineTrack && track && i - context <= 25 ? context : i;
      const date = kind === 'result' && currentTrack ? (raceDate(lines[start][0], page.issue_date) || adjacent?.date || null) : null;
      const season = date ? Number(date.slice(0,4)) : kind === 'result' ? null : Number(lines[start][0].match(/\b(?:19|20)\d{2}\b/)?.[0]) || null;
      const rows = [];
      let end = i;
      let inlineRows = remainder.trim();
      if (kind === 'result' && layout.layout !== 'unsegmented') {
        for (let j=i+1; j<lines.length && j<=i+8; j++) {
          const continuation = lines[j][0].trim();
          if (lines[j].index - lines[j-1].index - lines[j-1][0].length > 2 ||
              /[:]/.test(continuation) || placement.test(continuation) || !/[,;]/.test(continuation)) break;
          inlineRows += ' ' + continuation;
          end = j;
          if (/[.]$/.test(continuation) && !/\b(?:Jr|Sr|St|Wis)\.$/i.test(continuation)) break;
        }
      }
      if (inlineRows.trim()) {
        const tokens = inlineRows.trim().split(/;\s*/);
        if (kind === 'championship') {
          const name = driver(tokens[0]);
          if (name && tokens.length === 1) rows.push({ name, position: 1, points: null, evidence: line });
        } else if (tokens.length > 1 || placement.test(tokens[0])) {
          for (const [index, token] of tokens.entries()) {
            const numbered = token.match(placement);
            const entry = (numbered?.[2] || token).match(/^(.*?)(?:\s+[-–:]?\s*(\d[\d,]*)\s*(?:pts\.?|points)?)?$/i);
            const name = driver(entry[1]);
            if (!name || (kind === 'standing' && (!numbered || !entry[2]))) break;
            rows.push({ name, position: Number(numbered?.[1] || index + 1), points: kind === 'standing' ? Number(entry[2].replaceAll(',','')) : null, evidence: line });
          }
        }
      } else if (kind !== 'championship') {
        for (let j = i + 1; j < lines.length && j <= i + 100; j++) {
          if (lines[j].index - lines[j-1].index - lines[j-1][0].length > 2) break;
          const numbered = lines[j][0].trim().match(placement);
          if (!numbered) break;
          const entry = numbered[2].match(/^(.*?)(?:\s+[-–:]?\s*(\d[\d,]*)\s*(?:pts\.?|points)?)?$/i);
          const name = driver(entry[1]);
          if (!name || (kind === 'standing' && !entry[2])) break;
          rows.push({ name, position: Number(numbered[1]), points: kind === 'standing' ? Number(entry[2].replaceAll(',','')) : null, evidence: lines[j][0].trim() });
          end = j;
        }
      }
      if (!rows.length || rows.some(r => r.position < 1) || new Set(rows.map(r => r.position)).size !== rows.length) continue;
      const evidence = archiveEvidence(page,layout,lines[start].index,lines[end].index + lines[end][0].length,adjacent?.pieces);
      if (!evidence) continue;
      const facts = rows.map(row => ({
        kind, race_date: date, season_year: season, track_name: currentTrack, division_name: currentDivision,
        driver_name: row.name, race_type: kind === 'result' ? 'feature' : null, position: row.position,
        points: row.points, evidence: evidence.includes(row.evidence) ? row.evidence : evidence, details: { extractor: VERSION, layout: layout.layout, inferred_context: Boolean(adjacent) },
      }));
      articles.push({ heading: line, category: kind, evidence, facts });
      i = end;
    }
  }
  return validate(page, { articles });
}
