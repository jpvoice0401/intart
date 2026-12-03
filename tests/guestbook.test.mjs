// Server-free checks: real Supabase HTTP client with an in-memory fetch transport.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createEntryId, isEntry, mergeEntries, validateDraft, PAGE_SIZE } from '../src/guestbook-model.ts'
import { createGuestbookClient, loadEntries, saveEntry, validConfiguration } from '../src/guestbook-client.ts'

const key = 'sb_publishable_test_browser_safe_key'
const entry = { id: '12345678-1234-4234-8234-123456789012', name: '방문자', message: '안녕하세요!\n반가워요.', created_at: '2026-12-03T01:02:03.123456+00:00' }

test('blank and overlong notes are rejected; multiline and HTML-like text remain plain data', () => {
  assert.ok(validateDraft({ name: ' \n ', message: 'hi' }))
  assert.ok(validateDraft({ name: 'me', message: '\t\n ' }))
  assert.ok(validateDraft({ name: '가'.repeat(41), message: 'hi' }))
  assert.ok(validateDraft({ name: 'me', message: '가'.repeat(501) }))
  assert.equal(validateDraft({ name: '가'.repeat(40), message: '가'.repeat(500) }), null)
  assert.equal(validateDraft({ name: 'me', message: '<script>alert(1)</script>\nhello' }), null)
})

test('snapshot, own insert and realtime echoes merge without duplicate notes or lost arrivals', () => {
  const later = { ...entry, id: '22345678-1234-4234-8234-123456789012', created_at: '2026-12-03T01:02:04+00:00' }
  let state = mergeEntries([], [later]) // Live arrival before the initial query returns.
  state = mergeEntries(state, [entry]) // Older snapshot must not overwrite live state.
  state = mergeEntries(state, [later, entry]) // Save response plus Realtime echo.
  assert.deepEqual(state, [later, entry])
  assert.equal(new Set(state.map(note => note.id)).size, 2)
})

test('ordering retains microsecond precision and UUID tie-breaking for pagination', () => {
  const newer = { ...entry, created_at: '2026-12-03T01:02:03.123457Z' }
  const tied = { ...entry, id: '22345678-1234-4234-8234-123456789012' }
  assert.deepEqual(mergeEntries([], [entry, tied]), [tied, entry])
  assert.ok(mergeEntries([], [tied, newer])[0] === newer)
  assert.equal(isEntry({ ...entry, id: 'filter,injection' }), false)
  assert.equal(isEntry({ ...entry, created_at: 'invalid' }), false)
  assert.equal(isEntry({ ...entry, message: 42 }), false)
  assert.equal(isEntry({ ...entry, id: createEntryId() }), true)
})

test('browser configuration accepts publishable / anon keys and rejects privileged or placeholder keys', () => {
  const jwt = role => `e30.${btoa(JSON.stringify({ role }))}.signature`
  assert.equal(validConfiguration('https://demo.supabase.co', key), true)
  assert.equal(validConfiguration('https://demo.supabase.co', jwt('anon')), true)
  for (const unsafe of ['sb_secret_never_use_this', jwt('service_role'), '', 'sb_publishable_REPLACE_ME']) {
    assert.equal(validConfiguration('https://demo.supabase.co', unsafe), false)
  }
  assert.equal(validConfiguration('http://demo.supabase.co', key), false)
})

test('Supabase stores trimmed fields and returns database timestamps without browser credentials or a custom server', async () => {
  const originalFetch = globalThis.fetch
  const requests = []
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), options })
    return new Response(JSON.stringify(entry), { headers: { 'Content-Type': 'application/json' } })
  }
  try {
    const client = createGuestbookClient('https://demo.supabase.co', key)
    assert.deepEqual(await saveEntry(client, entry.id, { name: ' 방문자 ', message: ` ${entry.message} ` }), entry)
    assert.equal(requests.length, 1)
    assert.deepEqual(JSON.parse(requests[0].options.body), { id: entry.id, name: entry.name, message: entry.message })
    assert.equal(new Headers(requests[0].options.headers).get('apikey'), key)
    assert.equal(requests[0].options.method, 'POST')
  } finally { globalThis.fetch = originalFetch }
})

test('retrying an already-saved UUID reads the original note instead of duplicating it', async () => {
  const originalFetch = globalThis.fetch
  const methods = []
  globalThis.fetch = async (_url, options) => {
    methods.push(options.method)
    return options.method === 'POST'
      ? new Response(JSON.stringify({ code: '23505', message: 'duplicate key' }), { status: 409, headers: { 'Content-Type': 'application/json' } })
      : new Response(JSON.stringify(entry), { headers: { 'Content-Type': 'application/json' } })
  }
  try {
    const client = createGuestbookClient('https://demo.supabase.co', key)
    assert.deepEqual(await saveEntry(client, entry.id, entry), entry)
    assert.deepEqual(methods, ['POST', 'GET'])
  } finally { globalThis.fetch = originalFetch }
})

test('older pages use a timestamp/UUID cursor so incoming notes do not shift pagination', async () => {
  const originalFetch = globalThis.fetch
  let requested
  globalThis.fetch = async url => {
    requested = new URL(url)
    return new Response(JSON.stringify([entry]), { headers: { 'Content-Type': 'application/json' } })
  }
  try {
    const client = createGuestbookClient('https://demo.supabase.co', key)
    assert.deepEqual(await loadEntries(client, entry), [entry])
    assert.equal(requested.searchParams.get('limit'), String(PAGE_SIZE))
    assert.match(requested.searchParams.get('or'), /created_at\.lt\./)
    assert.match(requested.searchParams.get('or'), /id\.lt\./)
    assert.equal(requested.searchParams.has('offset'), false)
  } finally { globalThis.fetch = originalFetch }
})

test('database errors are surfaced rather than reporting a successful save', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({ code: '42501', message: 'RLS denied' }), { status: 403, headers: { 'Content-Type': 'application/json' } })
  try {
    const client = createGuestbookClient('https://demo.supabase.co', key)
    await assert.rejects(saveEntry(client, entry.id, entry), { code: '42501' })
    await assert.rejects(loadEntries(client), { code: '42501' })
  } finally { globalThis.fetch = originalFetch }
})
