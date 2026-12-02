export type DailyExercise = {
  name: string
  unit: string
  reps: string[]
  weights: string[]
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

export const formatDailyExercise = (exercise: DailyExercise, index: number) => {
  const sets = exercise.reps.flatMap((rep, setIndex) => {
    if (!rep.trim()) return []
    const weight = exercise.weights[setIndex]?.trim()
    return [`${weight ? `${weight}${exercise.unit}` : '중량 미입력'} x ${rep.trim()}`]
  })
  return `${index + 1}. ${exercise.name} ${sets.length ? sets.join(', ') : '세트 기록 없음'} (${sets.length} set)`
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
