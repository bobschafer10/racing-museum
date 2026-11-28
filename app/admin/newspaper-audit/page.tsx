'use client'

import { useState, type FormEvent } from 'react'

type Scope = { publication: string; year: number; track: string }
type Row = {
  fact_id?: number
  race_id?: number | null
  result_id?: number | null
  current_position?: number | null
  page_id?: number
  block_no?: number
  kind?: string
  comparison?: string
  review_status?: string
  driver_name?: string
  raw_name?: string
  position?: number
  proposed_position?: number
  issue_date: string
  page_label: string
  storage_path?: string
  race_date?: string
  season_year?: number
  division_name?: string
  points?: number | null
  evidence: string
}

async function audit(pin: string, body: object) {
  const response = await fetch('/api/newspaper-audit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-umarm-research-pin': pin },
    body: JSON.stringify(body),
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.error || 'The audit request failed.')
  return data
}

export default function NewspaperAudit() {
  const [rows, setRows] = useState<Row[]>([])
  const [pin, setPin] = useState('')
  const [scope, setScope] = useState<Scope | null>(null)
  const [action, setAction] = useState('report')
  const [next, setNext] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [approved, setApproved] = useState<number | null>(null)
  const [note, setNote] = useState('')

  async function load(selected: Scope, mode: string, after = 0) {
    setBusy(true)
    setStatus('')
    setApproved(null)
    try {
      let scanned = 0
      if (mode === 'scan') {
        let cursor = 0
        do {
          const batch = await audit(pin, { ...selected, action: 'scan', after: cursor })
          scanned += batch.pages
          cursor = batch.next
        } while (cursor !== null)
        mode = 'report'
      }
      let data = await audit(pin, { ...selected, action: mode, after })
      let usedQueue = false
      if (mode === 'report' && after === 0 && data.rows.length === 0) {
        const queue = await audit(pin, { ...selected, action: 'legacy' })
        if (queue.rows.length || queue.next !== null) {
          data = queue
          mode = 'legacy'
          usedQueue = true
        }
      }
      setAction(mode)
      setScope(selected)
      setNext(data.next)
      setRows(previous => after ? [...previous, ...data.rows] : data.rows)
      const scanStatus = scanned ? `${scanned} archive pages scanned. ` : ''
      const resultStatus = mode === 'legacy'
        ? `${data.rows.length} candidates shown for source review.`
        : data.rows.length ? `${data.rows.length} comparison rows shown.`
          : 'No extracted entries could be compared for this track.'
      setStatus(scanStatus + (usedQueue ? 'No direct comparisons. ' : '') + resultStatus)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'The audit failed.')
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const selected = {
      publication: String(form.get('publication')).trim(),
      year: Number(form.get('year')),
      track: String(form.get('track')).trim(),
    }
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    void load(selected, button?.value || 'report')
  }

  async function apply(row: Row) {
    if (!scope) return
    setBusy(true)
    try {
      await audit(pin, { action: row.kind === 'result' ? 'apply' : 'apply-season', fact: row.fact_id,
        expectedResult: row.result_id ?? null, expectedPosition: row.current_position ?? null, note, confirmed: true })
      setRows(current => current.map(item => item.fact_id === row.fact_id ? { ...item, comparison: 'matched' } : item))
      setApproved(null)
      setNote('')
      setStatus('Museum record saved and logged with the review note.')
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'The change failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main style={{ maxWidth: 1100, margin: 'auto', padding: '2rem 1rem' }}>
      <h1>Newspaper Audit</h1>
      <form onSubmit={submit} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'end', gap: '0.8rem' }}>
        <label>Publication<br /><input name="publication" defaultValue="checkered-flag-racing-news" list="newspaper-publications" required /></label>
        <datalist id="newspaper-publications">
          <option value="checkered-flag-racing-news" /><option value="midwest-racing-news" />
          <option value="hawkeye-racing-news" /><option value="all-the-dirt-racing-news" />
        </datalist>
        <label>Archive year<br /><input name="year" type="number" min={1900} max={2100} defaultValue={1982} required /></label>
        <label>Track slug<br /><input name="track" defaultValue="slinger-speedway-wi" required /></label>
        <label>Research PIN<br /><input type="password" value={pin} onChange={event => setPin(event.target.value)} required /></label>
        <button value="scan" disabled={busy}>Run audit</button>
        <button value="report" disabled={busy}>View comparisons</button>
        <button value="legacy" disabled={busy}>View existing queue</button>
      </form>
      <p role="status">{busy ? 'Working…' : status}</p>
      <section aria-label="Audit comparisons">
        {rows.map(row => {
          const key = row.fact_id ?? `${row.page_id}-${row.block_no}-${row.proposed_position}`
          const pageQuery = row.storage_path ? `?ocrPath=${encodeURIComponent(row.storage_path)}` : ''
          const issue = scope ? `/media/newspapers/${scope.publication}/${row.issue_date}${pageQuery}` : undefined
          const canApply = row.kind === 'result'
            ? row.race_id && ['missing', 'conflict'].includes(row.comparison || '')
            : ['standing','championship'].includes(row.kind || '') && row.comparison === 'missing'
          return (
            <details key={key} style={{ borderTop: '1px solid #888', padding: '0.65rem 0' }}>
              <summary>
                {row.race_date || row.season_year || row.issue_date} · {row.division_name || 'Division unresolved'} · {row.kind || 'Feature candidate'} ·
                {' '}{row.position ?? row.proposed_position}. {row.driver_name || row.raw_name}
                {row.points != null && ` (${row.points} points)`} · {row.comparison || row.review_status}
              </summary>
              <p><a href={issue} target="_blank" rel="noreferrer">Open source scan</a> · {row.page_label}
                {row.current_position != null && ` · Museum position ${row.current_position}`}
              </p>
              <pre style={{ whiteSpace: 'pre-wrap' }}>{row.evidence}</pre>
              {canApply && (approved === row.fact_id ? (
                <div>
                  <label>I checked the newspaper scan, race, division, and driver. My reason for the change<br />
                    <textarea value={note} maxLength={1000} onChange={event => setNote(event.target.value)} />
                  </label>
                  <button type="button" disabled={busy || note.trim().length < 20} onClick={() => apply(row)}>Apply verified record</button>
                </div>
              ) : <button type="button" disabled={busy} onClick={() => { setApproved(row.fact_id!); setNote('') }}>Review change</button>)}
            </details>
          )
        })}
      </section>
      {scope && next !== null && <button disabled={busy} onClick={() => load(scope, action, next)}>Load more</button>}
    </main>
  )
}
