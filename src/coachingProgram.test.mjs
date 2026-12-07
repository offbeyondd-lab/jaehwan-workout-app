import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseRoutineFile, serializeRoutine } from './routineSharing.ts'
test('December coaching update preserves all 23 prescriptions, units and notes',()=>{
 const routine=parseRoutineFile(readFileSync(new URL('./gptCoachingProgram.json',import.meta.url),'utf8'))
 const days=routine.days.map(d=>d.exercises.filter(e=>e.name))
 assert.deepEqual(days.map(d=>d.length),[5,4,5,5,4,0,0])
 assert.equal(days.flat().reduce((n,e)=>n+Number(e.sets),0),57)
 assert.deepEqual(days.map(d=>d.map(e=>e.weight)),[['80','22','50','30','6'],['80','30','30','5'],['100','90','4','','12'],['22','','5','30','6'],['18','30','','10'],[],[]])
 assert.equal(days[0][2].unit,'표시'); assert.equal(days[2][2].unit,'장')
 assert.equal(days[0][3].sets,'2'); assert.equal(days[3][3].sets,'3')
 for(const e of days.flat()){assert.ok(e.memo.includes('RIR'));assert.ok(e.memo.includes('휴식'));assert.equal(e.setWeights[0],e.weight)}
 assert.ok(days[2][1].memo.includes('본세트도 80kg'))
 assert.ok(days[2][2].memo.includes('2세트는 5장'))
 assert.ok(days[0][0].memo.includes('다음 세트 70kg'))
 const shared=parseRoutineFile(serializeRoutine(routine,true))
 assert.deepEqual(shared.days,routine.days)
})
