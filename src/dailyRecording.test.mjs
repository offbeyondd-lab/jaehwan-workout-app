import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recordingDate, recordingDateLabel, isRecordingDate, changeDailyRecordingDate, formatDailyExercise, formatDailyRecordings, upsertDailyRecording, assignExerciseSlots, historyMemoFor, recordingCalendarDays, shiftRecordingMonth, recordingsOnDate, recordingCountsByDate } from './dailyRecording.ts'

test('copy scopes include all dates, one date or one session without leaking other records', () => {
  const first = { id: 'a', date: '2026-12-03', savedAt: '2026-12-03T00:00:00Z', week: 'W1', day: 'Day 1', focus: '가슴', exercises: [{ name: '벤치', unit: 'kg', weights: ['75'], reps: ['10'], memo: '오전 메모' }] }
  const second = { ...first, id: 'b', savedAt: '2026-12-03T10:00:00Z', exercises: [{ name: '컬', unit: 'lb', weights: ['20'], reps: ['12'], memo: '오후 메모' }] }
  const third = { ...first, id: 'c', date: '2026-11-30', exercises: [{ name: '스쿼트', unit: 'kg', weights: ['100'], reps: ['8'] }] }
  const records = [first, third, second]
  const original = JSON.stringify(records)
  const all = formatDailyRecordings(records)
  assert.ok(all.indexOf('2026-12-03 (목)') < all.indexOf('2026-11-30 (월)'))
  assert.match(all, /스쿼트 100kg x 8/)
  const date = formatDailyRecordings(recordingsOnDate(records, '2026-12-03'))
  assert.match(date, /벤치 75kg x 10/)
  assert.match(date, /컬 20lb x 12/)
  assert.match(date, /Memo: 오전 메모/)
  assert.match(date, /Memo: 오후 메모/)
  assert.doesNotMatch(date, /스쿼트|2026-11-30/)
  assert.equal(date.match(/2026-12-03/g).length, 1)
  const single = formatDailyRecordings([second])
  assert.match(single, /2026-12-03 \(목\)\nW1 Day 1/)
  assert.match(single, /Memo: 오후 메모/)
  assert.doesNotMatch(single, /벤치|오전 메모|스쿼트/)
  assert.equal(formatDailyRecordings([]), '')
  assert.equal(JSON.stringify(records), original)
})

test('calendar aligns Sundays, covers leap days and six-row months', () => {
  const december = recordingCalendarDays('2026-12')
  assert.deepEqual(december.slice(0, 3), [null, null, '2026-12-01'])
  assert.equal(december.filter(Boolean).length, 31)
  assert.equal(december.length % 7, 0)
  assert.equal(recordingCalendarDays('2024-02').filter(Boolean).at(-1), '2024-02-29')
  assert.equal(recordingCalendarDays('2026-02').filter(Boolean).length, 28)
  assert.equal(recordingCalendarDays('2026-08').length, 42)
  assert.equal(recordingCalendarDays('2026-11')[0], '2026-11-01')
  assert.deepEqual(recordingCalendarDays('2026-13'), [])
})

test('month navigation crosses years and never skips February from the 31st', () => {
  assert.equal(shiftRecordingMonth('2026-12-31', 1), '2027-01-01')
  assert.equal(shiftRecordingMonth('2027-01-31', 1), '2027-02-01')
  assert.equal(shiftRecordingMonth('2026-01-12', -1), '2025-12-01')
  assert.equal(shiftRecordingMonth('0001-01-01', -1), '0001-01-01')
  assert.equal(shiftRecordingMonth('9999-12-01', 1), '9999-12-01')
})

test('calendar marks every saved session and follows edits, deletion and undo without mutating records', () => {
  const first = { id: 'a', date: '2026-12-03', savedAt: '2026-12-03T00:00:00Z', week: 'W1', day: 'Day 1', focus: '가슴', exercises: [{ name: '벤치', unit: 'kg', weights: ['75'], reps: ['10'], memo: 'RIR 2' }] }
  const records = [first, { ...first, id: 'b', savedAt: '2026-12-03T09:00:00Z' }, { ...first, id: 'c', date: '2026-11-30' }]
  const original = JSON.stringify(records)
  assert.equal(recordingCountsByDate(records).get('2026-12-03'), 2)
  assert.deepEqual(recordingsOnDate(records, '2026-12-03').map(r => r.id), ['b', 'a'])
  assert.equal(recordingsOnDate(records, '2026-12-03')[1].exercises[0].memo, 'RIR 2')
  assert.deepEqual(recordingsOnDate(records, '2026-12-04'), [])
  assert.equal(JSON.stringify(records), original)
  const moved = changeDailyRecordingDate(records, 'a', '2026-11-30')
  assert.equal(recordingCountsByDate(moved).get('2026-11-30'), 2)
  assert.equal(recordingCountsByDate(moved).get('2026-12-03'), 1)
  const removed = moved.filter(r => r.id !== 'b')
  assert.equal(recordingCountsByDate(removed).has('2026-12-03'), false)
  assert.equal(recordingCountsByDate(upsertDailyRecording(removed, records[1])).get('2026-12-03'), 1)
})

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

test('recording dates reject invalid dates and accept real leap days', () => {
  for (const date of ['', '2026-2-02', '2026-02-29', '2026-04-31', '2026-13-01', '0000-01-01']) assert.equal(isRecordingDate(date), false)
  for (const date of ['2024-02-29', '2026-12-01', '2027-01-01']) assert.equal(isRecordingDate(date), true)
})

test('backdated entries and date corrections sort chronologically without replacing another session', () => {
  const base={id:'legacy-date-W1-0',date:'2026-12-03',week:'W1',day:'Day 1',focus:'가슴',savedAt:'2026-12-03T12:00:00Z',exercises:[{name:'벤치프레스',unit:'kg',weights:['100'],reps:['12']}]}
  const records=upsertDailyRecording([base],{...base,id:'past',date:'2026-12-01'})
  assert.deepEqual(records.map(r=>r.date),['2026-12-03','2026-12-01'])
  const moved=changeDailyRecordingDate(records,base.id,'2026-11-30')
  assert.deepEqual(moved.map(r=>r.date),['2026-12-01','2026-11-30'])
  assert.equal(moved[1].id,base.id)
  assert.deepEqual(moved[1].exercises,base.exercises)
  assert.equal(records[0].date,'2026-12-03')
  assert.equal(changeDailyRecordingDate(records,base.id,'2026-12-01').length,2)
  assert.throws(()=>changeDailyRecordingDate(records,base.id,'2026-02-30'),/올바른/)
  assert.equal(moved.find(r=>r.date==='2026-11-30').id,base.id)
  assert.equal(moved.find(r=>r.date==='2026-12-03'),undefined)
  const originalDate=upsertDailyRecording(moved,{...base,id:'new-unique-id'})
  assert.equal(originalDate.length,3)
  assert.equal(originalDate.find(r=>r.date==='2026-11-30').id,base.id)
})

test('every completion can accumulate and preserve its own memo snapshot', () => {
  const base={id:'first',date:'2026-12-03',week:'W1',day:'Day 1',focus:'가슴',savedAt:'2026-12-03T01:00:00Z',exercises:[{name:'벤치',unit:'kg',weights:['100'],reps:['12'],memo:'첫 운동 메모'}]}
  const first=upsertDailyRecording([],base)
  base.exercises[0].memo='두 번째 운동 메모'
  const next=upsertDailyRecording(first,{...base,id:'second',savedAt:'2026-12-03T02:00:00Z'})
  assert.equal(next.length,2)
  assert.equal(next[0].exercises[0].memo,'두 번째 운동 메모')
  assert.equal(next[1].exercises[0].memo,'첫 운동 메모')
  assert.match(formatDailyExercise(next[1].exercises[0],0),/Memo: 첫 운동 메모/)
  const removed=next.filter(r=>r.id!=='second')
  assert.equal(removed[0].id,'first')
  assert.equal(upsertDailyRecording(removed,next[0]).length,2)
})

test('fifteen slots retain old indices and accept the added five exercises', () => {
  const old=Array.from({length:15},(_,i)=>i<10?`old-${i}`:'')
  const selection=Array.from({length:15},(_,i)=>i<10?`old-${i}`:`new-${i}`)
  assert.deepEqual(assignExerciseSlots(old,selection),Array.from({length:15},(_,i)=>i))
  assert.throws(()=>assignExerciseSlots(old,[...selection,'extra']))
})

test('history memos preserve saved sessions and recover older journal snapshots', () => {
  const records = [{id:'session-1', exercises:[{name:'벤치프레스',memo:'첫날 메모'}]}]
  assert.equal(historyMemoFor({id:'daily-session-1-0',name:'벤치프레스'},records,'현재 메모'),'첫날 메모')
  assert.equal(historyMemoFor({id:'daily-session-1-0',name:'벤치프레스',memo:''},records,'현재 메모'),'')
  assert.equal(historyMemoFor({id:'daily-missing-0',name:'벤치프레스'},records,'현재 메모'),undefined)
  assert.equal(historyMemoFor({id:'W1-0-0',name:'벤치프레스'},records,'현재 메모'),'현재 메모')
})
