import { test } from 'node:test'
import assert from 'node:assert/strict'
import { JOURNAL_KEY, readJournal, writeJournal, journalBackups, parseJournalFile, mergeJournal } from './journalStorage.ts'
const entry = {id:'test-1',date:'2026-12-03',week:'W1',day:'Day 1',focus:'가슴',savedAt:'2026-12-03T00:00:00Z',exercises:[{name:'벤치프레스',unit:'kg',weights:['100'],reps:['10'],memo:'saved'}]}
const storeFor = (value) => {
  const data = new Map(value === undefined ? [] : [[JOURNAL_KEY,value]])
  return {getItem:(key)=>data.get(key) ?? null,setItem:(key,value)=>data.set(key,value)}
}
test('loading existing or malformed journal does not mutate stored data',()=>{
  for (const raw of [JSON.stringify([entry]),'{broken','null']) {
    const store=storeFor(raw); const result=readJournal(store)
    assert.equal(store.getItem(JOURNAL_KEY),raw)
    assert.equal(Boolean(result.error),raw!==JSON.stringify([entry]))
  }
})
test('a stale tab cannot overwrite newer records with its empty journal',()=>{
  const store=storeFor('[]'); const initial=readJournal(store)
  store.setItem(JOURNAL_KEY,JSON.stringify([entry]))
  assert.throws(()=>writeJournal(store,initial.raw,[]),/다른 창/)
  assert.deepEqual(readJournal(store).records,[entry])
})
test('unreadable original is preserved instead of overwritten by fallback',()=>{
  const store=storeFor('{broken'); const initial=readJournal(store)
  assert.throws(()=>writeJournal(store,initial.raw,[]))
  assert.equal(store.getItem(JOURNAL_KEY),'{broken')
})
test('explicit deletion retains a nonempty recoverable backup',()=>{
  const store=storeFor(JSON.stringify([entry]));writeJournal(store,store.getItem(JOURNAL_KEY),[])
  assert.deepEqual(readJournal(store).records,[])
  assert.deepEqual(journalBackups(store)[0].records,[entry])
  writeJournal(store,'[]',[])
  assert.deepEqual(journalBackups(store)[0].records,[entry])
})
test('import validates complete files and merges without replacing existing IDs',()=>{
  const incoming={...entry,id:'test-2'}
  assert.deepEqual(parseJournalFile(JSON.stringify({version:1,dailyRecordings:[incoming]})),[incoming])
  assert.throws(()=>parseJournalFile(JSON.stringify({version:1,dailyRecordings:[{...entry,date:'bad'}]})))
  assert.throws(()=>parseJournalFile(JSON.stringify({version:1,dailyRecordings:[{...entry,exercises:[{name:'bad'}]}]})))
  assert.deepEqual(mergeJournal([entry],[{...entry,focus:'changed'},incoming]),[entry,incoming])
})
test('failed backup write prevents destructive journal write',()=>{
  const raw=JSON.stringify([entry]);const store={getItem:key=>key===JOURNAL_KEY?raw:null,setItem:()=>{throw new Error('quota')}}
  assert.throws(()=>writeJournal(store,raw,[]),/quota/)
  assert.equal(store.getItem(JOURNAL_KEY),raw)
})
