import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blankProgram, switchProgram, workspaceKeys } from './newProgram.ts'
const weeks=Array.from({length:12},(_,i)=>`W${i+1}`)
const makeStorage=()=>{const data=new Map();return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}}
test('new program explicitly blanks every slot and keeps protected data outside transition',()=>{
 const blank=blankProgram('새 루틴',8,weeks,Array(7).fill(15))
 assert.equal(Object.keys(blank['workout-names']).length,1260)
 assert.ok(Object.values(blank['workout-names']).every(v=>v===''))
 assert.equal(blank['workout-program-info'].W8.durationWeeks,8)
 assert.equal(blank['workout-selected-week'],'W1')
 const storage=makeStorage()
 for(const key of ['workout-history','workout-daily-recordings','workout-main-templates','workout-saved-routines'])storage.setItem(key,'preserved')
 const previous={...blank,'workout-reps':{'W1-0-0':['12']},'workout-memos':{'W1-0-0':'기존 메모'}}
 const archives=switchProgram(storage,previous,blank,[],'first','이전 프로그램')
 assert.deepEqual(archives[0].values['workout-reps'],previous['workout-reps'])
 for(const key of ['workout-history','workout-daily-recordings','workout-main-templates','workout-saved-routines'])assert.equal(storage.getItem(key),'preserved')
 switchProgram(storage,blank,archives[0].values,archives,'second','새 프로그램')
 assert.deepEqual(JSON.parse(storage.getItem('workout-memos')),previous['workout-memos'])
 assert.equal(JSON.parse(storage.getItem('workout-program-archives')).length,2)
})
test('failed archive write never touches workspace; failed workspace write rolls back',()=>{
 const blank=blankProgram('새 루틴',12,weeks,Array(7).fill(15))
 const storage=makeStorage()
 for(const key of workspaceKeys)storage.setItem(key,JSON.stringify(blank[key]))
 const before=new Map(storage.data)
 assert.throws(()=>switchProgram({...storage,setItem:()=>{throw Error('quota')}},blank,blank,[],'x','x'))
 assert.deepEqual(storage.data,before)
 let failed=false
 assert.throws(()=>switchProgram({...storage,setItem:(k,v)=>{if(k==='workout-names'&&!failed){failed=true;throw Error('quota')}storage.setItem(k,v)}},blank,{...blank,'workout-reps':{test:['9']}},[],'x','x'))
 for(const [key,value]of before)assert.equal(storage.getItem(key),value)
 assert.ok(storage.getItem('workout-program-archives'))
})
