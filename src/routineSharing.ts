export type RoutineUnit = 'kg' | 'lb' | '칸' | '장' | '표시'
export type SavedRoutineExercise = { name: string; muscle: string; sets: string; weight: string; setWeights?: string[]; unit: RoutineUnit; memo?: string }
export type SavedRoutine = {
  id: string
  name: string
  createdAt: string
  durationWeeks?: number
  days: Array<{ focus: string; muscles: string[]; order: number[]; exercises: SavedRoutineExercise[] }>
}

const invalid = () => new Error('올바른 루틴 공유 파일이 아닙니다. 앱에서 내보낸 루틴 파일을 선택해주세요.')
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid()
  return value as Record<string, unknown>
}
const text = (value: unknown, max = 200): string => {
  if (typeof value !== 'string' || value.length > max) throw invalid()
  return value
}

// Copy only routine fields. Sharing memos requires an explicit opt-in below.
export const cleanRoutine = (value: unknown): SavedRoutine => {
  const item = object(value)
  const name = text(item.name, 100).trim()
  if (!name || !Array.isArray(item.days) || item.days.length !== 7) throw invalid()
  if (item.durationWeeks !== undefined && (!Number.isInteger(item.durationWeeks) || Number(item.durationWeeks) < 1 || Number(item.durationWeeks) > 12)) throw invalid()
  return {
    id: text(item.id), name, createdAt: text(item.createdAt, 40),
    ...(item.durationWeeks === undefined ? {} : { durationWeeks: Number(item.durationWeeks) }),
    days: item.days.map((value) => {
      const day = object(value)
      if (!Array.isArray(day.muscles) || day.muscles.length > 30 || !Array.isArray(day.exercises) || day.exercises.length > 15 || !Array.isArray(day.order)) throw invalid()
      const exercises: SavedRoutineExercise[] = day.exercises.map((value) => {
        const exercise = object(value)
        if (!['kg', 'lb', '칸', '장', '표시'].includes(String(exercise.unit))) throw invalid()
        if (exercise.setWeights !== undefined && (!Array.isArray(exercise.setWeights) || exercise.setWeights.length > 5)) throw invalid()
        return { name: text(exercise.name), muscle: text(exercise.muscle), sets: text(exercise.sets, 20),
          weight: text(exercise.weight, 30), unit: exercise.unit as RoutineUnit,
          ...(exercise.memo === undefined ? {} : { memo: text(exercise.memo, 4000) }),
          ...(exercise.setWeights === undefined ? {} : { setWeights: (exercise.setWeights as unknown[]).map((weight) => text(weight, 30)) }) }
      })
      const order = day.order as unknown[]
      if (order.length > 15 || new Set(order).size !== order.length || order.some((index) => !Number.isInteger(index) || Number(index) < 0 || Number(index) >= exercises.length)) throw invalid()
      // Older saved routines may have ten slots. Explicit blanks prevent receiver defaults from leaking in.
      while (exercises.length < 15) exercises.push({ name: '', muscle: '', sets: '', weight: '', unit: 'kg' })
      return { focus: text(day.focus), muscles: day.muscles.map((muscle) => text(muscle)), exercises,
        order: [...order as number[], ...exercises.map((_, index) => index).filter((index) => !order.includes(index))] }
    }),
  }
}

export const serializeRoutine = (routine: SavedRoutine, includeMemos = false): string => {
  const cleaned = cleanRoutine(routine)
  if (!includeMemos) cleaned.days.forEach((day) => day.exercises.forEach((exercise) => { delete exercise.memo }))
  return JSON.stringify({ format: 'ljh-workout-routine', version: 1, routine: cleaned }, null, 2)
}

export const mergeRoutineMemo = (current: string, incoming?: string): string => {
  if (!incoming?.trim() || current.includes(incoming)) return current
  return current.trim() ? `${current}\n\n${incoming}` : incoming
}

export const parseRoutineFile = (raw: string): SavedRoutine => {
  const file = object(JSON.parse(raw))
  if (file.format !== 'ljh-workout-routine' || file.version !== 1) throw invalid()
  return cleanRoutine(file.routine)
}

export const addImportedRoutine = (current: SavedRoutine[], incoming: SavedRoutine, id: string): SavedRoutine[] => {
  if (!id || current.some((item) => item.id === id)) throw new Error('루틴 ID가 중복됩니다. 다시 가져와주세요.')
  return [{ ...cleanRoutine(incoming), id }, ...current]
}

type RoutineTemplate = { id: string; name: string; createdAt: string; updatedAt: string; exercises: Array<{ id: string; name: string; sets: number; oneRm?: string; includeInWorkout?: boolean }> }
export const exerciseIdentity = (name: string) => {
  const normalized = name.replace(/\s+/g, '').toLowerCase()
  const aliases: Record<string, string> = {
    바벨벤치프레스: '벤치프레스', 바벨스쿼트: '스쿼트', 케이블랫풀다운: '랫풀다운', 케이블렛풀다운: '랫풀다운', 렛풀다운: '랫풀다운',
    덤벨레터럴레이즈: '사레레(측면)', 사이드레터럴레이즈: '사레레(측면)', 덤벨해머컬: '해머컬',
    케이블푸쉬다운: '케이블푸시다운', 라잉트라이셉스익스텐션: '라트익',
  }
  return aliases[normalized] ?? normalized
}

export const syncRoutineTemplates = (current: RoutineTemplate[], routine: SavedRoutine, date: string, makeId: () => string, updateExisting = true): RoutineTemplate[] => {
  const next = current.map((template) => ({ ...template, exercises: template.exercises.map((exercise) => ({ ...exercise })) }))
  const planned = new Map<string, SavedRoutineExercise>()
  for (const day of routine.days) for (const exercise of day.exercises) {
    if (!exercise.name.trim()) continue
    const identity = exerciseIdentity(exercise.name)
    const previous = planned.get(identity)
    if (!previous || Number(exercise.sets) > Number(previous.sets)) planned.set(identity, exercise)
  }
  for (const [identity, exercise] of planned) {
    let found = false
    for (const template of next) for (const existing of template.exercises) {
      if (exerciseIdentity(existing.name) !== identity) continue
      found = true
      if (updateExisting && Number(exercise.sets) > 0 && existing.sets !== Number(exercise.sets)) {
        existing.sets = Number(exercise.sets)
        template.updatedAt = date
      }
    }
    if (found) continue
    const muscle = exercise.muscle.trim() || '기타'
    let template = next.find((item) => item.name === muscle)
    if (!template) {
      template = { id: makeId(), name: muscle, createdAt: date, updatedAt: date, exercises: [] }
      next.push(template)
    }
    template.exercises.push({ id: makeId(), name: exercise.name, sets: Number(exercise.sets) > 0 ? Number(exercise.sets) : 3 })
    template.updatedAt = date
  }
  return next
}
