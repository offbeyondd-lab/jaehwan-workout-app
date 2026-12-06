import { test } from 'node:test'
import assert from 'node:assert/strict'
import { serializeRoutine, parseRoutineFile, addImportedRoutine, mergeRoutineMemo, syncRoutineTemplates, exerciseIdentity } from './routineSharing.ts'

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

test('memo sharing is opt-in and preserves coaching instructions when enabled', () => {
  const source = routine()
  source.days[0].exercises[0].memo = '6~10회\nRIR 3 → 2 → 2. 가슴에 닿는 위치 일정하게.'
  assert.equal(parseRoutineFile(serializeRoutine(source)).days[0].exercises[0].memo, undefined)
  assert.equal(parseRoutineFile(serializeRoutine(source, true)).days[0].exercises[0].memo, source.days[0].exercises[0].memo)
  assert.ok(source.days[0].exercises[0].memo)
  source.days[0].exercises[0].memo = { invalid: true }
  assert.throws(() => serializeRoutine(source, true))
})

test('applying routine notes preserves existing notes and does not duplicate repeated imports', () => {
  const current = '기존 운동 메모'
  const note = 'RIR 3 → 2'
  assert.equal(mergeRoutineMemo(current, undefined), current)
  assert.equal(mergeRoutineMemo(current, ''), current)
  assert.equal(mergeRoutineMemo('', note), note)
  const merged = mergeRoutineMemo(current, note)
  assert.equal(merged, `${current}\n\n${note}`)
  assert.equal(mergeRoutineMemo(merged, note), merged)
})

test('template sync adds missing exercises, only updates sets of matches and keeps maximum across days', () => {
  const templates = [{id:'chest',name:'가슴',createdAt:'old',updatedAt:'old',exercises:[
    {id:'bench',name:'벤치프레스',sets:4,oneRm:'120',includeInWorkout:false},
    {id:'unrelated',name:'푸쉬업',sets:4},
  ]}]
  const before = structuredClone(templates)
  const source = routine()
  source.days[0].exercises[0].name = '바벨 벤치프레스'
  source.days[0].exercises[1].sets = '2'
  source.days[1].exercises[1].sets = '3'
  source.days.slice(2).forEach((day) => { day.exercises = [] })
  source.days[1].exercises.push({name:'바벨 로우',muscle:'등',sets:'3',weight:'80',unit:'kg'})
  let sequence = 0
  const next = syncRoutineTemplates(templates,source,'today',()=>`new-${++sequence}`)
  assert.deepEqual(next[0].exercises[0], {...before[0].exercises[0],sets:3})
  assert.deepEqual(next[0].exercises[1],before[0].exercises[1])
  assert.equal(next[0].exercises.filter((ex)=>ex.name.includes('벤치')).length,1)
  assert.equal(next[0].exercises.find((ex)=>ex.name==='프레스').sets,3)
  assert.equal(next[1].name,'등')
  assert.equal(next[1].exercises[0].name,'바벨 로우')
  assert.deepEqual(syncRoutineTemplates(next,source,'today',()=>`new-${++sequence}`),next)
  assert.deepEqual(templates,before)
  assert.equal(source.days[0].exercises[1].sets,'2')
  assert.equal(source.days[1].exercises[1].sets,'3')
})

test('program duration survives sharing and rejects invalid periods', () => {
  const source = routine()
  source.durationWeeks = 8
  assert.equal(parseRoutineFile(serializeRoutine(source)).durationWeeks, 8)
  assert.equal(parseRoutineFile(serializeRoutine(routine())).durationWeeks, undefined)
  for (const value of [0, 13, 2.5]) {
    source.durationWeeks = value
    assert.throws(() => serializeRoutine(source))
  }
})

test('background registry sync preserves existing settings and adds manual exercises idempotently', () => {
  const existing = [{ id:'chest', name:'가슴', createdAt:'old', updatedAt:'old', exercises:[{id:'bench',name:'벤치프레스',sets:5,oneRm:'120'}] }]
  const snapshot = structuredClone(existing)
  const source = routine()
  source.days[0].exercises[0].name = '바벨 벤치프레스'
  source.days[0].exercises.push({name:'새 운동',muscle:'등',sets:'',weight:'',unit:'kg'})
  let id=0
  const next=syncRoutineTemplates(existing,source,'today',()=>`id-${++id}`,false)
  assert.deepEqual(next[0].exercises[0],snapshot[0].exercises[0])
  assert.equal(next.flatMap(t=>t.exercises).filter(e=>exerciseIdentity(e.name)==='벤치프레스').length,1)
  assert.equal(next.find(t=>t.name==='등').exercises[0].sets,3)
  assert.deepEqual(syncRoutineTemplates(next,source,'tomorrow',()=>`id-${++id}`,false),next)
  assert.deepEqual(existing,snapshot)
  assert.equal(exerciseIdentity('케이블 렛풀다운'),exerciseIdentity('랫풀다운'))
  assert.notEqual(exerciseIdentity('인클라인 덤벨 프레스'),exerciseIdentity('벤치프레스'))
})