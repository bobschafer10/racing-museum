import { createClient } from '@supabase/supabase-js';
import { extract } from './extract.mjs';

const { SUPABASE_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const url = SUPABASE_URL || NEXT_PUBLIC_SUPABASE_URL;
if (!url || !SUPABASE_SERVICE_ROLE_KEY) throw Error('Missing server credentials');
const [publication, yearText, track] = process.argv.slice(2);
const year = Number(yearText);
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
if (!slug.test(publication || '') || !slug.test(track || '') || !Number.isInteger(year) || year < 1900 || year > 2100) {
  throw Error('Usage: node scripts/nie/worker.mjs <publication> <year> <track-slug>');
}

const db = createClient(url, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
async function rpc(name, args) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw Error(error.message);
  return data;
}

let stop = false;
process.on('SIGTERM', () => { stop = true; });
process.on('SIGINT', () => { stop = true; });
let after = 0;
let scanned = 0;
while (!stop) {
  const pages = await rpc('nie_layout_pages', { p_publication: publication, p_year: year, p_track: track, p_after: after });
  if (!pages.length) break;
  if (stop) break;
  await rpc('nie_store_local_batch', {
    p_pages: pages.map(page => ({ source: page.id, hash: page.ocr_hash, output: extract(page) })),
  });
  after = pages.at(-1).id;
  scanned += pages.length;
}
console.log(JSON.stringify({ publication, year, track, scanned, stopped: stop }));
