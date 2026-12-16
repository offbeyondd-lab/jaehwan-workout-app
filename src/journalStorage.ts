import { isRecordingDate } from './dailyRecording.ts'
import type { DailyRecording } from './dailyRecording.ts'

export const JOURNAL_KEY = 'workout-daily-recordings'
const BACKUP_KEY = 'workout-daily-recordings-backups'
type Store = Pick<Storage, 'getItem' | 'setItem'>

export function validateJournal(value: unknown): DailyRecording[] {
  if (!Array.isArray(value)) throw new Error('운동 일지 파일 형식이 올바르지 않습니다.')
  const ids = new Set<string>()
  const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')
  for (const r of value) {
    if (!r || typeof r.id !== 'string' || !r.id || ids.has(r.id) || typeof r.date !== 'string' || !isRecordingDate(r.date)
      || (r.comment !== undefined && typeof r.comment !== 'string')
      || typeof r.week !== 'string' || typeof r.day !== 'string' || typeof r.focus !== 'string'
      || typeof r.savedAt !== 'string' || !Number.isFinite(Date.parse(r.savedAt)) || !Array.isArray(r.exercises)
      || !r.exercises.every((e: { name?: unknown; unit?: unknown; reps?: unknown; rirs?: unknown; weights?: unknown; memo?: unknown }) =>
        e && typeof e.name === 'string' && typeof e.unit === 'string' && strings(e.reps) && strings(e.weights) && (e.rirs === undefined || strings(e.rirs))
        && (e.memo === undefined || typeof e.memo === 'string'))) {
      throw new Error('읽을 수 없는 운동 기록이 있습니다. 원본 데이터는 변경하지 않았습니다.')
    }
    ids.add(r.id)
  }
  return value
}

export function readJournal(store: Store) {
  let raw: string | null = null
  try {
    raw = store.getItem(JOURNAL_KEY)
    return { raw, records: raw === null ? [] : validateJournal(JSON.parse(raw)), error: '' }
  } catch {
    return { raw, records: [], error: '저장된 일지를 읽지 못했습니다. 원본을 보존했습니다. 데이터 백업 후 확인이 필요합니다.' }
  }
}

export function journalBackups(store: Store): Array<{ savedAt: string; records: DailyRecording[] }> {
  try {
    const values = JSON.parse(store.getItem(BACKUP_KEY) ?? '[]')
    if (!Array.isArray(values)) return []
    return values.filter((v) => {
      try { return v && typeof v.savedAt === 'string' && validateJournal(v.records).length > 0 } catch { return false }
    })
  } catch { return [] }
}

export function writeJournal(store: Store, expectedRaw: string | null, records: DailyRecording[]) {
  validateJournal(records)
  const current = store.getItem(JOURNAL_KEY)
  if (current !== expectedRaw) throw new Error('다른 창에서 일지가 변경됐습니다. 현재 입력을 확인한 뒤 앱을 다시 열어주세요. 기존 일지는 덮어쓰지 않았습니다.')
  // Never replace unreadable data with the empty fallback shown by the app.
  const previous = current === null ? [] : validateJournal(JSON.parse(current))
  if (previous.length) {
    const backups = journalBackups(store)
    if (JSON.stringify(backups[0]?.records) !== JSON.stringify(previous)) {
      store.setItem(BACKUP_KEY, JSON.stringify([{ savedAt: new Date().toISOString(), records: previous }, ...backups].slice(0, 5)))
    }
  }
  const next = JSON.stringify(records)
  store.setItem(JOURNAL_KEY, next)
  return next
}

export function parseJournalFile(text: string) {
  const file = JSON.parse(text)
  if (!file || file.version !== 1) throw new Error('지원하는 운동 일지 백업 파일이 아닙니다.')
  return validateJournal(file.dailyRecordings)
}

export function mergeJournal(current: DailyRecording[], incoming: DailyRecording[]) {
  const ids = new Set(current.map((r) => r.id))
  return [...current, ...incoming.filter((r) => !ids.has(r.id))]
    .sort((a, b) => b.date.localeCompare(a.date) || b.savedAt.localeCompare(a.savedAt))
}
