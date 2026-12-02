import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recordingDate, recordingDateLabel, formatDailyExercise, upsertDailyRecording, assignExerciseSlots } from './dailyRecording.ts'

test('Korean calendar date handles UTC day boundary', () => {
  assert.equal(recordingDate(new Date('2026-12-01T15:01:00Z')), '2026-12-02')
  assert.equal(recordingDateLabel('2026-12-02'), '2026-12-02 (수)')
})
test('daily text counts entered reps, preserves per-set weights and gaps', () => {
  assert.equal(formatDailyExercise({name:'벤치프레스',unit:'kg',weights:['100','100','100'],reps:['12','10','8','','']},0),
    '1. 벤치프레스 100kg x 12, 100kg x 10, 100kg x 8 (3 set)')
  assert.equal(formatDailyExercise({name:'스쿼트',unit:'kg',weights:['150','','130'],reps:['10','','2']},1),
    '2. 스쿼트 150kg x 10, 130kg x 2 (2 set)')
  assert.match(formatDailyExercise({name:'컬',unit:'lb',weights:['0','','20'],reps:['12','10','8']},0), /0lb x 12, 중량 미입력 x 10, 20lb x 8 \(3 set\)/)
  assert.match(formatDailyExercise({name:'컬',unit:'kg',weights:['20'],reps:[]},0), /세트 기록 없음 \(0 set\)/)
})
test('same session updates, other days remain immutable after routine edits', () => {
  const entry={id:'2026-12-02-W1-0',date:'2026-12-02',week:'W1',day:'Day 1',focus:'가슴',savedAt:'2026-12-02T12:00:00Z',exercises:[{name:'벤치프레스',unit:'kg',weights:['100'],reps:['12']}]}
  const first=upsertDailyRecording([],entry)
  entry.exercises[0].reps[0]='10'
  assert.equal(first[0].exercises[0].reps[0],'12')
  const updated=upsertDailyRecording(first,entry)
  assert.equal(updated.length,1)
  assert.equal(updated[0].exercises[0].reps[0],'10')
  const second=upsertDailyRecording(updated,{...entry,id:'2026-12-03-W1-0',date:'2026-12-03'})
  assert.equal(second.length,2)
  assert.equal(second[0].date,'2026-12-03')
  assert.equal(upsertDailyRecording(second,{...entry,id:'2026-12-02-W1-1',day:'Day 2'}).length,3)
})
test('template selection reserves existing slots before adding or reordering', () => {
  assert.deepEqual(assignExerciseSlots(['벤치','스쿼트','',''],['새 운동','스쿼트','벤치']),[2,1,0])
  assert.deepEqual(assignExerciseSlots(['벤치','스쿼트','',''],['스쿼트','새 운동']),[1,0])
  assert.deepEqual(assignExerciseSlots(['컬','컬','',''],['컬','컬'],[1,0]),[1,0])
  assert.deepEqual(assignExerciseSlots(['벤치','스쿼트'],[]),[])
  assert.throws(()=>assignExerciseSlots(['벤치'],['벤치','스쿼트']))
})
