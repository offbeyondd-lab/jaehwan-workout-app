export type RoutineUnit = 'kg' | 'lb' | '칸' | '장'
export type SavedRoutineExercise = { name: string; muscle: string; sets: string; weight: string; setWeights?: string[]; unit: RoutineUnit }
export type SavedRoutine = {
  id: string
  name: string
  createdAt: string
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

// Copy only plan fields: private journal, repetitions and memos never travel with a routine.
export const cleanRoutine = (value: unknown): SavedRoutine => {
  const item = object(value)
  const name = text(item.name, 100).trim()
  if (!name || !Array.isArray(item.days) || item.days.length !== 7) throw invalid()
  return {
    id: text(item.id), name, createdAt: text(item.createdAt, 40),
    days: item.days.map((value) => {
      const day = object(value)
      if (!Array.isArray(day.muscles) || day.muscles.length > 30 || !Array.isArray(day.exercises) || day.exercises.length > 15 || !Array.isArray(day.order)) throw invalid()
      const exercises: SavedRoutineExercise[] = day.exercises.map((value) => {
        const exercise = object(value)
        if (!['kg', 'lb', '칸', '장'].includes(String(exercise.unit))) throw invalid()
        if (exercise.setWeights !== undefined && (!Array.isArray(exercise.setWeights) || exercise.setWeights.length > 5)) throw invalid()
        return { name: text(exercise.name), muscle: text(exercise.muscle), sets: text(exercise.sets, 20),
          weight: text(exercise.weight, 30), unit: exercise.unit as RoutineUnit,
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

export const serializeRoutine = (routine: SavedRoutine): string => JSON.stringify({
  format: 'ljh-workout-routine', version: 1, routine: cleanRoutine(routine),
}, null, 2)

export const parseRoutineFile = (raw: string): SavedRoutine => {
  const file = object(JSON.parse(raw))
  if (file.format !== 'ljh-workout-routine' || file.version !== 1) throw invalid()
  return cleanRoutine(file.routine)
}

export const addImportedRoutine = (current: SavedRoutine[], incoming: SavedRoutine, id: string): SavedRoutine[] => {
  if (!id || current.some((item) => item.id === id)) throw new Error('루틴 ID가 중복됩니다. 다시 가져와주세요.')
  return [{ ...cleanRoutine(incoming), id }, ...current]
}
