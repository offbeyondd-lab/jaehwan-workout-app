export type DailyExercise = {
  name: string
  unit: string
  reps: string[]
  rirs?: string[]
  weights: string[]
  memo?: string
}

export type DailyRecording = {
  id: string
  date: string
  week: string
  day: string
  focus: string
  comment?: string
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

// Use UTC only for calendar arithmetic; stored dates are Seoul calendar dates.
export const recordingCalendarDays = (month: string): Array<string | null> => {
  if (!isRecordingDate(`${month}-01`)) return []
  const first = new Date(`${month}-01T00:00:00Z`)
  const last = new Date(first)
  last.setUTCMonth(last.getUTCMonth() + 1)
  last.setUTCDate(0)
  const offset = first.getUTCDay()
  const length = last.getUTCDate()
  return Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, index) => {
    const day = index - offset + 1
    return day > 0 && day <= length ? `${month}-${String(day).padStart(2, '0')}` : null
  })
}

export const shiftRecordingMonth = (date: string, amount: number) => {
  if (!isRecordingDate(date)) return date
  const first = new Date(`${date.slice(0, 7)}-01T00:00:00Z`)
  first.setUTCMonth(first.getUTCMonth() + amount)
  const next = first.toISOString().slice(0, 10)
  return isRecordingDate(next) ? next : date
}

export const recordingsOnDate = (records: DailyRecording[], date: string) =>
  records.filter((record) => record.date === date)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt))

export const recordingCountsByDate = (records: DailyRecording[]) => {
  const counts = new Map<string, number>()
  records.forEach((record) => counts.set(record.date, (counts.get(record.date) ?? 0) + 1))
  return counts
}

export const changeDailyRecordingDate = (records: DailyRecording[], id: string, date: string) => {
  if (!isRecordingDate(date)) throw new Error('올바른 운동 날짜를 선택해주세요.')
  const record = records.find((item) => item.id === id)
  if (!record) throw new Error('날짜를 변경할 기록을 찾지 못했습니다.')
  return upsertDailyRecording(records, { ...record, date })
}

export const formatDailyExercise = (exercise: DailyExercise, index: number) => {
  const sets = Array.from({length:Math.max(exercise.reps.length, exercise.rirs?.length ?? 0)},(_,i)=>exercise.reps[i] ?? '').flatMap((rep, setIndex) => {
    if (!rep.trim() && !exercise.rirs?.[setIndex]?.trim()) return []
    const weight = exercise.weights[setIndex]?.trim()
    return [`${weight ? `${weight}${exercise.unit}` : '중량 미입력'} x ${rep.trim() || '횟수 미입력'}${exercise.rirs?.[setIndex] ? ` (RIR ${exercise.rirs[setIndex]})` : ''}`]
  })
  const memo = exercise.memo?.trim()
  return `${index + 1}. ${exercise.name} ${sets.length ? sets.join(', ') : '세트 기록 없음'} (${sets.length} set)${memo ? `\n   Memo: ${memo}` : ''}`
}

export const formatDailyRecordings = (records: DailyRecording[]) =>
  [...new Set(records.map((record) => record.date))].sort((a, b) => b.localeCompare(a))
    .map((date) => [recordingDateLabel(date), ...recordingsOnDate(records, date).map((record) =>
      `${record.week} ${record.day} · ${record.focus}\n${record.exercises.map(formatDailyExercise).join('\n')}${record.comment?.trim() ? `\nComment: ${record.comment}` : ''}`,
    )].join('\n')).join('\n\n')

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

export function fillTargets(actual: string[] | undefined, goal: string[], performed: (i:number)=>boolean) {
  return Array.from({ length: Math.max(5, actual?.length ?? 0, goal.length) }, (_, i) =>
    actual?.[i]?.trim() ? actual[i] : (goal[i] && performed(i) ? goal[i] : ''))
}

export function memoTargets(memo?:string) {
  const m = memo?.match(/^\s*목표\s*([\d /]+)회\s*·\s*RIR\s*([\d.~ /]+)\s*·\s*휴식/)
  if (!m) return
  const targets = m[1].split('/').map(x=>x.trim())
  const effort = m[2].split('/').map(x=>x.replace(/\s/g,''))
  if (targets.length === effort.length && targets.every(x=>/^\d+$/.test(x)) &&
      effort.every(x=>/^\d+(?:\.\d+)?(?:~\d+(?:\.\d+)?)?$/.test(x))) return {targets,effort}
}

export function restorePullTargets(records: DailyRecording[], plan: {name:string;targets:string[];effort:string[]}[]) {
  const key = (s:string) => s.replace(/\s/g,'')
  const matches = records.filter(r => r.date === '2026-12-23' && key(r.week) === 'W3' && key(r.day) === 'Day2'
    && key(r.focus) === '당기기A')
  if (matches.length !== 1) return
  const record = matches[0]
  const exercises = record.exercises.map(ex => {
    const target = memoTargets(ex.memo) ?? plan.find(p=>key(p.name) === key(ex.name))
    if (!target) return ex
    return {...ex, reps:fillTargets(ex.reps,target.targets,()=>true), rirs:fillTargets(ex.rirs,target.effort,i=>ex.reps[i]?.trim()!=='0')}
  })
  if (exercises.every((ex,i)=>ex.reps.every((v,j)=>v===(record.exercises[i].reps[j] ?? '')) && (ex.rirs ?? []).every((v,j)=>v===(record.exercises[i].rirs?.[j] ?? '')))) return
  return {...record, exercises}
}
