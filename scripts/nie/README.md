# Newspaper audits

Museum administration is at `/admin/newspaper-audit`. Use the museum research PIN,
choose the publication code, archive year and track slug, then run the audit.
The existing queue is available from the same screen. A scan can be rerun safely.
Changing OCR creates a new staging record for the current text and hides stale evidence.

The server needs the existing `UMARM_RESEARCH_PIN`, `SUPABASE_SERVICE_ROLE_KEY`,
and `NEXT_PUBLIC_SUPABASE_URL` (or `SUPABASE_URL`). The RPCs are granted only
to the server role. Apply the SQL files in `scripts/nie/sql` in order when
deploying to a fresh copy of the existing NIE schema.

The CLI uses the same local extractor and staging RPC:

```sh
node scripts/nie/worker.mjs checkered-flag-racing-news 1982 slinger-speedway-wi
node --test scripts/nie/extract.test.mjs
```

The archive scan selects pages with a track name or year-valid alias in the OCR.
The parser uses stored column markers or OCR line coordinates where available.
For each candidate, open the issue and compare the printed page, race date,
division, driver, and position. A match is a database comparison. OCR noise,
incomplete prose, uncertain event attribution, and shared names require review.
A source may use a dateline in an adjoining column; check both columns on the scan.

Only an explicit review can change museum data. Results can be added to a uniquely
identified existing race or corrected into an empty finishing position. Final
standings and championship records can be added to empty slots. Existing season
records with conflicts require individual source review and correction. Successful
writes record the source fact, review note, previous value when present, and new value.
The engine uses local code and the existing archive and database.
