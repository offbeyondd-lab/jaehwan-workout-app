export type DailyExercise = {
  name: string
  unit: string
  reps: string[]
  weights: string[]
  memo?: string
}

export type DailyRecording = {
  id: string
  date: string
  week: string
  day: string
  focus: string
  savedAt: string
  exercises: DailyExercise[]
}

export const recordingDate = (now = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now)
  const part = (name: string) => parts.find((p) => p.type === name)!.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

export const recordingDateLabel = (date: string) => {
  const weekday = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', weekday: 'short' })
    .format(new Date(`${date}T12:00:00+09:00`))
  return `${date} (${weekday})`
}

export const isRecordingDate = (date: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < '0001-01-01') return false
  const parsed = new Date(`${date}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
}

export const changeDailyRecordingDate = (records: DailyRecording[], id: string, date: string) => {
  if (!isRecordingDate(date)) throw new Error('올바른 운동 날짜를 선택해주세요.')
  const record = records.find((item) => item.id === id)
  if (!record) throw new Error('날짜를 변경할 기록을 찾지 못했습니다.')
  return upsertDailyRecording(records, { ...record, date })
}

export const formatDailyExercise = (exercise: DailyExercise, index: number) => {
  const sets = exercise.reps.flatMap((rep, setIndex) => {
    if (!rep.trim()) return []
    const weight = exercise.weights[setIndex]?.trim()
    return [`${weight ? `${weight}${exercise.unit}` : '중량 미입력'} x ${rep.trim()}`]
  })
  const memo = exercise.memo?.trim()
  return `${index + 1}. ${exercise.name} ${sets.length ? sets.join(', ') : '세트 기록 없음'} (${sets.length} set)${memo ? `\n   Memo: ${memo}` : ''}`
}

export const upsertDailyRecording = (records: DailyRecording[], entry: DailyRecording) =>
  [...records.filter((record) => record.id !== entry.id), structuredClone(entry)]
    .sort((a, b) => b.date.localeCompare(a.date) || b.savedAt.localeCompare(a.savedAt))

// Reserve matching slots before assigning new exercises so retained records never
// get reassigned to a different exercise when the selection/order changes.
export const assignExerciseSlots = (
  previousNames: string[], selectedNames: string[], preferredSlots: Array<number | undefined> = [],
) => {
  const used = new Set<number>()
  const assigned = selectedNames.map((name, i) => {
    const preferred = preferredSlots[i]
    const slot = preferred !== undefined && previousNames[preferred] === name && !used.has(preferred)
      ? preferred : previousNames.findIndex((previous, index) => previous === name && !used.has(index))
    if (slot >= 0) used.add(slot)
    return slot
  })
  return assigned.map((slot) => {
    if (slot >= 0) return slot
    const available = previousNames.findIndex((_, index) => !used.has(index))
    if (available < 0) throw new Error('DAY 운동 칸이 부족합니다.')
    used.add(available)
    return available
  })
}

// A saved memo (including an intentionally empty one) belongs to that session.
// Older daily history rows can recover it from the matching journal snapshot.
export const historyMemoFor = (
  entry: { id: string; name: string; memo?: string }, records: DailyRecording[], currentMemo?: string,
) => {
  if (entry.memo !== undefined) return entry.memo
  if (entry.id.startsWith('daily-')) {
    const record = records.find((record) => entry.id.startsWith(`daily-${record.id}-`))
    return record?.exercises.find((exercise) => exercise.name.trim().toLowerCase() === entry.name.trim().toLowerCase())?.memo
  }
  return currentMemo
}
