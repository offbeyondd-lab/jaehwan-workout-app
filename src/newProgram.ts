export const workspaceKeys = ['workout-program-info', 'workout-reps', 'workout-rirs', 'workout-set-weights', 'workout-overrides', 'workout-names', 'workout-exercise-muscles', 'workout-memos', 'workout-hidden-memos', 'workout-completed', 'workout-day-muscles', 'workout-day-focuses', 'workout-exercise-orders', 'workout-visible-empty-slots', 'workout-selected-week', 'workout-selected-day'] as const
export type ProgramArchive = { id: string; label: string; values: Record<string, unknown> }
export const blankProgram = (name: string, duration: number, weeks: string[], slots: number[]) => {
  if (!name.trim() || !Number.isInteger(duration) || duration < 1 || duration > weeks.length) throw new Error('프로그램 이름과 기간을 확인해주세요.')
  const values: Record<string, unknown> = Object.fromEntries(workspaceKeys.map(key => [key, {}]))
  const names: Record<string, string> = {}, muscles: Record<string, string> = {}, overrides: Record<string, unknown> = {}
  weeks.forEach(week => slots.forEach((count, day) => {
    for (let i = 0; i < count; i++) {
      const key = `${week}-${day}-${i}`
      names[key] = ''; muscles[key] = ''; overrides[key] = { sets: '', weight: '', unit: 'kg' }
    }
  }))
  return { ...values, 'workout-names': names, 'workout-exercise-muscles': muscles, 'workout-overrides': overrides,
    'workout-day-muscles': Object.fromEntries(slots.map((_, day) => [day, []])),
    'workout-day-focuses': Object.fromEntries(slots.map((_, day) => [day, '자율 운동'])),
    'workout-program-info': Object.fromEntries(weeks.map(week => [week, { name: name.trim(), durationWeeks: duration, startWeek: 1 }])),
    'workout-selected-week': 'W1', 'workout-selected-day': 0 }
}

// Archive before touching the workspace. Journal, History, catalog and saved routines are excluded.
export function switchProgram(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, current: Record<string, unknown>, next: Record<string, unknown>, archives: ProgramArchive[], id: string, label: string) {
  const snapshot = Object.fromEntries(workspaceKeys.map(key => [key, current[key]]))
  const backup = [...archives, { id, label, values: snapshot }]
  storage.setItem('workout-program-archives', JSON.stringify(backup))
  const previous = workspaceKeys.map(key => [key, storage.getItem(key)] as const)
  try {
    for (const key of workspaceKeys) {
      if (key === 'workout-rirs' && !(key in next)) { storage.setItem(key, '{}'); continue }
      if (!(key in next)) throw new Error('프로그램 보관 데이터가 불완전합니다.')
      storage.setItem(key, JSON.stringify(next[key]))
    }
  } catch (error) {
    for (const [key, raw] of previous) { try { if (raw === null) storage.removeItem(key); else storage.setItem(key, raw) } catch { /* The complete archive remains available. */ } }
    throw error
  }
  return backup
}
