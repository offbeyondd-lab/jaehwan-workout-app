import { test } from 'node:test'
import assert from 'node:assert/strict'
import { serializeRoutine, parseRoutineFile, addImportedRoutine } from './routineSharing.ts'

const routine = () => ({ id: 'source', name: '친구와 운동', createdAt: '2026.12.04', days: Array.from({ length: 7 }, (_, i) => ({
  focus: `운동 ${i + 1}`, muscles: ['가슴'], order: [1, 0], exercises: [
    { name: '벤치프레스', muscle: '가슴', sets: '3', weight: '100', unit: 'kg', setWeights: ['100', '90', '80', '', ''] },
    { name: '프레스', muscle: '가슴', sets: '4', weight: '50', unit: 'lb', setWeights: ['50', '40', '', '', ''] },
  ],
})) })

test('shared routine preserves seven days, reordered exercises, sets and weights without personal logs', () => {
  const source = routine()
  source.dailyRecordings = [{ memo: 'private' }]
  source.days[0].exercises[0].memo = 'private'
  source.days[0].exercises[0].reps = ['12']
  const raw = serializeRoutine(source)
  const imported = parseRoutineFile(raw)
  assert.equal(imported.days.length, 7)
  assert.deepEqual(imported.days[0].order.slice(0, 2), [1, 0])
  assert.deepEqual(imported.days[0].exercises.slice(0, 2), routine().days[0].exercises)
  assert.ok(!raw.includes('private') && !raw.includes('reps'))
  assert.equal(imported.days[0].exercises.length, 15)
  assert.ok(imported.days[0].exercises.slice(2).every((exercise) => exercise.name === ''))
})

test('invalid files cannot silently truncate exercises or inject invalid order indices', () => {
  const wrap = (routine) => JSON.stringify({ format: 'ljh-workout-routine', version: 1, routine })
  for (const mutate of [
    (r) => r.days.pop(),
    (r) => r.days[0].order.push(99),
    (r) => r.days[0].order.push(1),
    (r) => { r.days[0].exercises[0].unit = 'invalid' },
    (r) => { r.days[0].exercises = Array(16).fill(r.days[0].exercises[0]) },
  ]) {
    const source = routine(); mutate(source)
    assert.throws(() => parseRoutineFile(wrap(source)))
  }
  assert.throws(() => parseRoutineFile('{broken'))
  assert.throws(() => parseRoutineFile(JSON.stringify({ version: 1, dailyRecordings: [] })))
  assert.throws(() => parseRoutineFile(JSON.stringify({ format: 'ljh-workout-routine', version: 2, routine: routine() })))
})

test('import adds a separate saved routine even with same source ID/name; existing routine is unchanged', () => {
  const existing = routine()
  const snapshot = structuredClone(existing)
  const incoming = routine(); incoming.days[0].exercises[0].weight = '25'
  const result = addImportedRoutine([existing], incoming, 'receiver-id')
  assert.equal(result.length, 2)
  assert.equal(result[0].id, 'receiver-id')
  assert.equal(result[0].days[0].exercises[0].weight, '25')
  assert.deepEqual(result[1], snapshot)
  assert.deepEqual(existing, snapshot)
  assert.throws(() => addImportedRoutine([existing], incoming, existing.id))
})
