import { createClient } from '@supabase/supabase-js'
import { createHash, timingSafeEqual } from 'node:crypto'
import { extract } from '@/lib/newspaper-intelligence.mjs'

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

function databaseFailure(error: { code?: string; message: string }, write = false) {
  const retryable = /^(?:50[234]|52[0-9]|57014|PGRST00[0-3])$/.test(error.code || '') ||
    /<!doctype html|<html|timeout|timed out|fetch failed|connection/i.test(error.message)
  if (retryable) {
    return reply({ error: write
      ? 'The museum database did not confirm the change. Refresh the comparisons before applying it again.'
      : 'The museum database is temporarily unavailable or took too long to respond. Try the audit again shortly.' }, 503)
  }
  return reply({ error: write ? error.message : 'The museum database could not complete the audit request.' }, write ? 409 : 502)
}

function checkPin(value: string, expected: string) {
  const digest = (text: string) => createHash('sha256').update(text).digest()
  return timingSafeEqual(digest(value), digest(expected))
}

export async function POST(request: Request) {
  const pin = process.env.UMARM_RESEARCH_PIN
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  if (!pin || !key || !url) return reply({ error: 'Newspaper audit credentials are missing on this deployment.' }, 503)
  if (!checkPin(request.headers.get('x-umarm-research-pin') || '', pin)) return reply({ error: 'Research PIN is incorrect.' }, 401)

  const body = await request.json().catch(() => null)
  if (!body) return reply({ error: 'Invalid audit request.' }, 400)
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

  if (body.action === 'apply' || body.action === 'apply-season') {
    if (body.confirmed !== true || !Number.isSafeInteger(body.fact) || body.fact <= 0 ||
        (body.expectedResult !== null && (!Number.isSafeInteger(body.expectedResult) || body.expectedResult <= 0)) ||
        (body.expectedPosition !== null && (!Number.isInteger(body.expectedPosition) || body.expectedPosition <= 0)) ||
        typeof body.note !== 'string' || body.note.trim().length < 20 || body.note.length > 1000) {
      return reply({ error: 'Confirm the scan and provide the reason for the change.' }, 400)
    }
    if (body.action === 'apply-season') {
      const { data, error } = await db.rpc('nie_apply_reviewed_season_record', {
        p_fact: body.fact, p_review_note: body.note.trim(),
      })
      return error ? databaseFailure(error, true) : reply({ result: data })
    }
    const { data, error } = await db.rpc('nie_apply_reviewed_result', {
      p_fact: body.fact, p_expected_result: body.expectedResult,
      p_expected_position: body.expectedPosition, p_review_note: body.note.trim(),
    })
    return error ? databaseFailure(error, true) : reply({ result: data })
  }

  const { publication, year, track, action, after = 0 } = body
  if (typeof publication !== 'string' || publication.length > 120 || !slug.test(publication) ||
      typeof track !== 'string' || track.length > 120 || !slug.test(track) ||
      !Number.isInteger(year) || year < 1900 || year > 2100 ||
      !Number.isSafeInteger(after) || after < 0 || !['scan', 'report', 'legacy'].includes(action)) {
    return reply({ error: 'Enter a publication, archive year, and track slug.' }, 400)
  }
  const scope = { p_publication: publication, p_year: year, p_track: track, p_after: after }
  if (action === 'legacy') {
    const { data, error } = await db.rpc('nie_audit_queue', { p_track: track, p_year: year, p_limit: 100, p_offset: after })
    if (error) return databaseFailure(error)
    const rows = data || []
    return reply({ rows: rows.filter((row: { publication_code: string }) => row.publication_code === publication),
      next: rows.length === 100 ? after + 100 : null })
  }
  if (action === 'report') {
    const { data, error } = await db.rpc('nie_local_report', scope)
    if (error) return databaseFailure(error)
    const rows = data || []
    return reply({ rows, next: rows.length === 100 ? rows.at(-1).fact_id : null })
  }

  const { data: pages, error } = await db.rpc('nie_layout_pages', scope)
  if (error) return databaseFailure(error)
  if (pages?.length) {
    const { error: storeError } = await db.rpc('nie_store_local_batch', {
      p_pages: pages.map(page => ({ source: page.id, hash: page.ocr_hash, output: extract(page) })),
    })
    if (storeError) return databaseFailure(storeError)
  }
  return reply({ pages: pages?.length || 0, next: pages?.length === 12 ? pages.at(-1).id : null })
}
