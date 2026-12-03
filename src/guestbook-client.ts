import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { isEntry, PAGE_SIZE, validateDraft, type GuestbookDraft, type GuestbookEntry } from './guestbook-model.ts'

type Database = {
  public: {
    Tables: {
      guestbook_entries: {
        Row: GuestbookEntry
        Insert: GuestbookDraft & { id: string }
        Update: never
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
  }
}
const columns = 'id,name,message,created_at'

export function validConfiguration(url: string, key: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || /YOUR_PROJECT|REPLACE_ME/i.test(url + key)) return false
    if (key.startsWith('sb_publishable_')) return key.length > 20
    // The old anon JWT is safe for the browser too; reject privileged keys.
    const payload = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return key.split('.').length === 3 && payload.role === 'anon'
  } catch { return false }
}

export function createGuestbookClient(url: string, key: string) {
  if (!validConfiguration(url, key)) throw new Error('방명록 연결 설정이 필요합니다.')
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
export type GuestbookClient = SupabaseClient<Database>

async function withDeadline<T>(request: (signal: AbortSignal) => PromiseLike<T>): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  try { return await request(controller.signal) }
  finally { clearTimeout(timer) }
}

export async function loadEntries(client: GuestbookClient, cursor?: GuestbookEntry) {
  let query = client.from('guestbook_entries').select(columns)
    .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(PAGE_SIZE)
  if (cursor) {
    if (!isEntry(cursor)) throw new Error('잘못된 방명록 페이지입니다.')
    query = query.or(`created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})`)
  }
  const { data, error } = await withDeadline(signal => query.abortSignal(signal))
  if (error) throw error
  if (!Array.isArray(data) || !data.every(isEntry)) throw new Error('방명록 응답을 확인하지 못했습니다.')
  return data
}

export async function saveEntry(client: GuestbookClient, id: string, draft: GuestbookDraft) {
  const validation = validateDraft(draft)
  if (validation) throw new Error(validation)
  const { data, error } = await withDeadline(signal => client.from('guestbook_entries')
    .insert({ id, name: draft.name.trim(), message: draft.message.trim() })
    .select(columns).abortSignal(signal).single())
  if (error?.code === '23505') {
    // A retry after a lost response reuses its UUID instead of creating a second note.
    const existing = await withDeadline(signal => client.from('guestbook_entries').select(columns).eq('id', id)
      .abortSignal(signal).single())
    if (existing.error) throw existing.error
    if (isEntry(existing.data) && existing.data.name === draft.name.trim() && existing.data.message === draft.message.trim()) return existing.data
  }
  if (error) throw error
  if (!isEntry(data)) throw new Error('저장 결과를 확인하지 못했습니다.')
  return data
}
