import {test} from 'node:test'
import assert from 'node:assert/strict'
import {formatDailyRecordings,changeDailyRecordingDate} from './dailyRecording.ts'
import {validateJournal,parseJournalFile} from './journalStorage.ts'
test('comments remain session-specific through date edits, backup and text copy',()=>{
 const entry={id:'a',date:'2026-12-06',week:'W1',day:'Day 1',focus:'밀기',savedAt:'2026-12-06T12:00:00Z',exercises:[],comment:'벤치 다음에는 80kg\nRIR 2 유지'}
 const other={...entry,id:'b',comment:undefined}
 assert.equal(validateJournal([entry,other])[0].comment,entry.comment)
 assert.ok(formatDailyRecordings([entry]).includes('Comment: 벤치 다음에는 80kg'))
 assert.ok(!formatDailyRecordings([other]).includes('Comment:'))
 const copy=JSON.parse(JSON.stringify({version:1,dailyRecordings:[entry,other]}))
 assert.equal(parseJournalFile(JSON.stringify(copy))[0].comment,entry.comment)
 assert.throws(()=>validateJournal([{...entry,comment:123}]))
})
