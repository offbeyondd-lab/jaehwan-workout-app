import { parseDayPlan } from './dayPlan.ts'
import { switchProgram, workspaceKeys } from './newProgram.ts'
import type { ProgramArchive } from './newProgram.ts'
import { readJournal } from './journalStorage.ts'

type Plan = NonNullable<ReturnType<typeof parseDayPlan>>
export type Delivery = {version:number; plans:Plan[]}
export const deviceKey = 'ljh-private-coach-key'
const appliedKey = 'ljh-last-coaching-version'
export function deviceCode(raw:string) { return raw.replace(/[\s-]/g,'').toLowerCase() }
export async function decodePlans(raw:string, envelope:{iv:string;body:string}):Promise<Delivery> {
  const code = deviceCode(raw)
  if(!/^[a-f0-9]{32}$/.test(code)) throw Error('code')
  const bytes = (s:string) => Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  const key = await crypto.subtle.importKey('raw',Uint8Array.from(code.match(/../g)!,s=>parseInt(s,16)),'AES-GCM',false,['decrypt'])
  const data = await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(envelope.iv)},key,bytes(envelope.body))
  const {version,plans} = JSON.parse(new TextDecoder().decode(data))
  if(!Number.isSafeInteger(version)||version<=0||!Array.isArray(plans)||!plans.length||plans.length>84)throw Error('format')
  const parsed = plans.map((s:string)=>parseDayPlan(s))
  if(parsed.some(p=>!p)||new Set(parsed.map(p=>p!.week+'-'+p!.dayIndex)).size!==parsed.length)throw Error('format')
  return {version,plans:parsed as Plan[]}
}

type Values = Record<string,unknown>
export function installPlans(store:Storage, current:Values, archives:ProgramArchive[], delivery:Delivery) {
  const {version,plans}=delivery
  if(Number(store.getItem(appliedKey) || 0)>=version) return ''
  const journal=readJournal(store)
  const stale = [...workspaceKeys,'workout-history','workout-session-times','workout-program-archives'].some(k=>{
    const raw=store.getItem(k)
    return k==='workout-program-archives' ? (raw??'[]')!==JSON.stringify(archives) : raw!==JSON.stringify(current[k])
  })
  if(journal.error || stale) return '기록 확인 필요 · 앱을 다시 열어주세요. 계획은 변경하지 않았습니다.'
  const next={...current}
  const copy = <T,>(field:string) => {
    const k='workout-'+field
    const items={...current[k] as Record<string,T>}
    next[k]=items
    return items
  }
  const names=copy<string>('names'), muscles=copy<string>('exercise-muscles'), memos=copy<string>('memos')
  const hidden=copy<boolean>('hidden-memos'), overrides=copy<{editedByHand?:boolean;sets:string;weight:string;unit:string;coach?:unknown}>('overrides'), weights=copy<string[]>('set-weights'), orders=copy<number[]>('exercise-orders')
  const completed=current['workout-completed'] as Record<string,boolean>
  const history=current['workout-history'] as {week:string;day:string}[]
  const times=current['workout-session-times'] as Record<string,{start:string;end:string}>
  const updated:string[]=[], skipped:string[]=[]
  for(const {week,dayIndex,focus,exercises} of plans){
    const day='Day '+(dayIndex+1), label=week+' '+day
    const root=week+'-'+dayIndex, prefix=root+'-'
    const occupied=Object.entries(overrides).some(([k,o])=>k.startsWith(prefix)&&o?.editedByHand)
      || [...history,...journal.records].some(r=>r.week===week && r.day===day)
      || Object.entries(times).some(([k,t])=>k.startsWith(prefix)&&(t.start||t.end))
      || Object.keys(completed).some(k=>k.startsWith(prefix)&&completed[k])
      || ['workout-reps','workout-rirs'].some(field=>Object.entries(current[field] as Record<string,string[]>).some(([k,row])=>k.startsWith(prefix)&&row.some(v=>String(v).trim())))
    if(occupied){skipped.push(label);continue}
    orders[root]=Array.from({length:15},(_,i)=>i)
    orders[root].forEach(i=>{
      const k=prefix+i, ex=exercises[i]
      names[k]=ex?.name??''
      muscles[k]=ex?.muscle??''
      memos[k]=ex?.memo??''
      hidden[k]=false
      overrides[k]={sets:ex?String(ex.values.length):'',weight:ex?.values[0]??'',unit:ex?.unit??'kg',
        ...(ex?{coach:{name:ex.name,focus,reps:ex.targets,rir:ex.effort}}:{})}
      weights[k]=Array.from({length:5},(_,j)=>ex?.values[j]??'')
    })
    if(!updated.length){
      next['workout-selected-week']=week
      next['workout-selected-day']=dayIndex
    }
    updated.push(label)
  }
  const message=[updated.length?updated.join(', ')+' 코칭 적용':'',skipped.length?skipped.join(', ')+' 기존 기록 보호':''].filter(Boolean).join(' · ')
  if(updated.length){
    switchProgram(store,current,next,archives,crypto.randomUUID(),'코칭 전 · '+updated.join(', ')+' · '+new Date().toLocaleString('ko-KR'))
  }
  store.setItem(appliedKey,String(version))
  store.setItem('ljh-coach-status',JSON.stringify(message))
  if(updated.length) return 'reload'
  return message
}

