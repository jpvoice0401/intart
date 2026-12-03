export type GuestbookEntry = { id: string; name: string; message: string; created_at: string }
export type GuestbookDraft = { name: string; message: string }
export const PAGE_SIZE = 48
export const NAME_LIMIT = 40
export const MESSAGE_LIMIT = 500

export function createEntryId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 15) | 64
  bytes[8] = (bytes[8]! & 63) | 128
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function validateDraft(draft: GuestbookDraft): string | null {
  if (!draft.name.trim()) return '이름을 입력해 주세요.'
  if (draft.name.trim().length > NAME_LIMIT) return `이름은 ${NAME_LIMIT}자까지 입력할 수 있어요.`
  if (!draft.message.trim()) return '남기고 싶은 말을 입력해 주세요.'
  if (draft.message.trim().length > MESSAGE_LIMIT) return `내용은 ${MESSAGE_LIMIT}자까지 입력할 수 있어요.`
  return null
}

export function isEntry(value: unknown): value is GuestbookEntry {
  if (!value || typeof value !== 'object') return false
  const entry = value as GuestbookEntry
  return typeof entry.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entry.id)
    && typeof entry.name === 'string' && typeof entry.message === 'string'
    && typeof entry.created_at === 'string'
    && /^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:\d{2})$/.test(entry.created_at)
    && Number.isFinite(Date.parse(entry.created_at))
}

// Compare full timestamp precision (Postgres uses microseconds), then UUID for tied dates.
export function compareEntries(a: GuestbookEntry, b: GuestbookEntry): number {
  const milliseconds = Date.parse(b.created_at) - Date.parse(a.created_at)
  if (milliseconds) return milliseconds
  const fraction = (date: string) => (date.match(/\.(\d+)/)?.[1] ?? '').padEnd(6, '0').slice(0, 6)
  const precision = fraction(b.created_at).localeCompare(fraction(a.created_at))
  return precision || b.id.localeCompare(a.id)
}

export function mergeEntries(current: GuestbookEntry[], incoming: GuestbookEntry[]): GuestbookEntry[] {
  const entries = new Map(current.map(entry => [entry.id, entry]))
  for (const entry of incoming) entries.set(entry.id, entry)
  return [...entries.values()].sort(compareEntries)
}

export function noteStyle(id: string) {
  const seed = [...id].reduce((sum, character) => sum + character.charCodeAt(0), 0)
  return { color: seed % 5, rotation: ((seed % 9) - 4) * .55 }
}
