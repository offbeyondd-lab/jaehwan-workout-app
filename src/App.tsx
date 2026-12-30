import { useMemo } from 'react'
import { parseDayPlan } from './dayPlan'
import { blankProgram, switchProgram } from './newProgram'
import type { ProgramArchive } from './newProgram'
import { useEffectEvent, useEffect, useRef, useState } from 'react'
import './App.css'
import { memoTargets, fillTargets, restorePullTargets, recordingDate, recordingDateLabel, isRecordingDate, changeDailyRecordingDate, formatDailyExercise, formatDailyRecordings, upsertDailyRecording, assignExerciseSlots, historyMemoFor, recordingCalendarDays, shiftRecordingMonth, recordingsOnDate, recordingCountsByDate } from './dailyRecording'
import type { DailyRecording } from './dailyRecording'
import { readJournal, writeJournal, journalBackups, parseJournalFile, mergeJournal } from './journalStorage'
import { serializeRoutine, parseRoutineFile, addImportedRoutine, syncRoutineTemplates, exerciseIdentity } from './routineSharing'
import type { SavedRoutine } from './routineSharing'
import coachingProgram from './gptCoachingProgram.json'

const lower4Plan = parseDayPlan(`W4 D3 하체
하체|바벨 스쿼트|100/100/100kg|8/8/7|2/2/1~2|210|준비 빈 봉×10, 60×5, 80×3. 깊이와 스탠스 고정. 횟수보다 RIR 우선. 휴식 3~4분.
하체|루마니안 데드리프트|80/80/80kg|8/8/8|3/3/2|180|준비 40×8, 60×5. 본세트부터 스트랩 사용. 바를 몸에 붙이고 햄스트링 긴장 유지. 여유가 부족하면 70kg.
하체|레그프레스|3/3칸|12/10|2/2|120|동일 기구 3칸. 골반이 뜨지 않는 범위까지.
하체|레그 익스텐션|90/90kg|13/13|2/2|90|같은 기구에서 반동 없이 무릎을 펴기.
하체|레그컬|100/100kg|9/8|2/2|90|같은 기구. 골반 고정하고 천천히 돌아오기.
하체|스미스 스탠딩 카프 레이즈|0/0kg|15/12|3/2|90|빈 봉부터 시작. 추가 원판 합계만 기록. 아래에서 1초 정지.`)
const pushAPlan = parseDayPlan(`W4 D1 밀기 A
가슴|바벨 벤치프레스|75/70/70kg|8/8/8|2/2/2|180|준비 20×15, 40×10, 60×5, 70×2. 그립 위치와 가슴 접점 고정. 2회 여유에서 종료. 추가 세트 없이 진행.
가슴|플랫 덤벨 벤치프레스|24/24kg|10/10|2/2|150|한 손 기준 첫 시도. 평벤치에서 가슴이 늘어나는 범위까지 천천히. 8회 전 RIR 2면 다음 세트 22kg.
가슴|푸시업|0kg|12|2|90|맨몸 마무리 1세트. 몸통을 곧게 유지하고 가슴부터 내려가기. 2회 여유가 남은 시점의 실제 횟수로 수정.
삼두|케이블 푸시다운|90/90/80표시|10/10/12|2/2/1~2|90|동일 기구 눈금 기준. 준비 50×10. 팔꿈치 고정, 어깨가 개입하면 감량.
삼두|라트익|20/20kg|12/12|2/2|120|위팔 각도 유지. 프레스처럼 밀기 전에 종료.
어깨|덤벨 레터럴 레이즈|10/8kg|18/16|2/2|90|한 손 기준. 준비 6×10. 반동 없이 같은 높이까지. 8kg 없으면 6kg 23회 이내.
복근|크런치|0/0/0kg|12/11/10|2/2/2|60|맨몸. 숨을 내쉬며 갈비뼈와 골반 사이를 좁히고 수축 지점에서 잠깐 정지.`)
const pullBPlan = parseDayPlan(`W3 D5 당기기 B
등|체스트 서포티드 덤벨 로우|22/22kg|10/10|2/2|120|한 손 기준. 준비 12×10, 16×5. 벤치 30~45도, 가슴 밀착. 반동이 필요하면 20kg.
등|케이블 랫풀다운|100/100/100lb|9/9/8|2/2/2|120|같은 기구 기준. 준비 60lb×6. 상체 고정, 팔꿈치를 아래로. 8회 전 RIR 2면 다음 세트 90lb. 다른 기구에서는 RIR로 재설정.
이두|덤벨컬|10/10kg|13/12|2/2|90|한 손 기준. 손바닥을 위로 돌리고 팔꿈치가 앞으로 밀리기 전에 종료.
이두|덤벨 해머컬|10/10/10kg|12/12/12|2/2/2|90|손목 중립, 몸통 고정. 첫 세트 12회 후 실제 여유 기록. 3회 이상 남으면 다음 세트만 12kg 10회 시도, 실제 중량과 횟수 수정.`)

const pushBPlan = parseDayPlan(`W3 D4 밀기 B
가슴|인클라인 덤벨 프레스|28/26/26kg|7/9/8|2/2/1~2|180|한 손 기준. 준비 12×10, 18×6, 22×3. 벤치 각도 고정. 28kg이 없거나 6회 전 RIR 2면 26kg으로 조정.
가슴|딥스|0/0kg|12/12|2/1~2|150|맨몸. 상체를 살짝 숙이고 편한 깊이까지. 어깨 통증 시 중단.
가슴|케이블 플라이|6/6칸|15/13|2/1~2|90|같은 기구, 팔꿈치 각도 고정. 대기 시 덤벨 플라이 한 손 35lb 10/10회로 대체하고 종목과 단위 수정.
삼두|라트익|25/20/20kg|10/11/10|2/2/1~2|120|준비 20kg×5. 위팔 고정. 몸통 반동이나 프레스 동작이 나오기 전에 종료.
어깨|덤벨 레터럴 레이즈|10/8kg|16/16|2/1~2|90|손목을 꺾지 말고 팔꿈치를 옆으로. 가동범위가 짧아지면 종료. 8kg 없으면 6kg으로 조정.
복근|케이블 크런치|110/110표시|12/10|2/1~2|90|동일 기구 표시값. 준비 90×10. 골반 고정하고 갈비뼈를 골반 쪽으로 당겨 1초 멈춤.`)

const lowerPlan = parseDayPlan(`W3 D3 하체
하체|바벨 스쿼트|100/90/90kg|5/8/7|2/2/2|180|준비 빈 봉×10, 60×5, 80×3. 100kg 첫 세트에서 깊이 유지. 5회 전이라도 RIR 2에서 종료. 이후 90kg 두 세트.
하체|루마니안 데드리프트|70/70/70kg|9/8/8|3/3/2|150|준비 40×8, 60×5. 바를 몸 가까이. 악력이 먼저 지치면 스트랩 사용 여부 기록. 통증 시 중단.
하체|레그프레스|3/3칸|12/10|3/2|120|지난주와 같은 기구 3칸. 골반이 뜨기 전까지만 내리기.
하체|레그 익스텐션|80/80kg|13/13|3/2|90|동일 기구 표시 80kg. 12회 전에 목표 RIR에 닿으면 한 칸 낮추기.
하체|스미스 스탠딩 카프 레이즈|0/0kg|15/12|3/2|90|0kg은 추가 원판 없음. 빈 봉부터 시작해 추가 원판 합계만 기록. 아래 1초 멈춤, 반동 없이.`)

const pullPlan = parseDayPlan(`W3 D2 당기기 A
등|바벨 로우|80/75/75kg|7/9/8|2/2/1~2|180|준비 40×10, 60×6, 70×3. 몸통 각도 고정
등|풀업|0kg|7|2|120|맨몸
등|케이블 랫풀다운|100/90/90lb|9/11/10|2/2/1~2|120|준비 60lb×6. 같은 기구에서만 100lb
등|암풀다운|45/45kg|9/8|2/2|90|동일 기구 기준
이두|바벨컬|25/25/25kg|10/9/8|2/2/1|120|준비 15×8. 반동 없이 8회 미달 시 다음 세트 감량
어깨|덤벨 리버스 플라이|8/8kg|15/15|2/2|90|준비 6×8. 한 손 기준, 반동 없이`)

const builtInCoachingRoutine = parseRoutineFile(JSON.stringify(coachingProgram))
builtInCoachingRoutine.durationWeeks = 12
type ProgramInfo = { name: string; durationWeeks: number; startWeek: number }

type Exercise = { name: string; muscle: string; sets: number; weight?: number; note?: string }
type WorkoutDay = { title: string; focus: string; exercises: Exercise[] }
type RepRecords = Record<string, string[]>
type SetWeightRecords = Record<string, string[]>
type WeightUnit = 'kg' | 'lb' | '칸' | '장' | '표시'
type ExerciseOverrides = Record<string, { setChecks?: boolean[]; editedByHand?: boolean; coach?: {name:string;focus:string;reps:string[];rir:string[]}; sets: string; weight: string; unit?: WeightUnit }>
type HistoryEntry = { id: string; name: string; date: string; week: string; day: string; sets: string | number; weight: string; setWeights?: string[]; unit?: WeightUnit; reps: string[]; rirs?: string[]; completed?: boolean; memo?: string }
type ExerciseUndoSnapshot = {
  week: string
  dayIndex: number
  exerciseIndex: number
  name: string
  muscle: string
  settings: { sets: string; weight: string; unit?: WeightUnit }
  reps: string[]
  rirs: string[]
  setWeights: string[]
  memo: string
  memoHidden: boolean
  completed: boolean
}

type TemplateExercise = {
  id: string
  name: string
  sets: number
  oneRm?: string
  includeInWorkout?: boolean
}

type MuscleTemplate = {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  exercises: TemplateExercise[]
}

const baseWorkoutDays: WorkoutDay[] = [
  { title: 'Day 1', focus: '하체', exercises: [{ name: '레그익스텐션', muscle: '하체', sets: 3 }, { name: '레그컬', muscle: '하체', sets: 3 }, { name: '스쿼트', muscle: '하체', sets: 4, weight: 120 }, { name: '레그프레스', muscle: '하체', sets: 4 }, { name: '블스스', muscle: '하체', sets: 4 }, { name: '재환 종아리 / 효석 힙쓰러스트', muscle: '하체', sets: 4 }] },
  { title: 'Day 2', focus: '가슴 + 삼두 (밀기 운동)', exercises: [{ name: '(덤벨풀오버) (2)', muscle: '가슴', sets: 2 }, { name: '벤치프레스 (기구 or 스미스)', muscle: '가슴', sets: 4, weight: 80 }, { name: '딥스', muscle: '가슴', sets: 4 }, { name: '케이블플라이', muscle: '가슴', sets: 4 }, { name: '밀리터리프레스 or 푸쉬업', muscle: '가슴', sets: 4 }, { name: '케이블 원암 익스텐션', muscle: '삼두', sets: 4 }] },
  { title: 'Day 3', focus: '어깨 + 복근', exercises: [{ name: 'OHP (전면 고립형) (스미스)', muscle: '어깨', sets: 4 }, { name: '덤벨프레스 (전측면)', muscle: '어깨', sets: 4 }, { name: '사레레 (측면)', muscle: '어깨', sets: 4 }, { name: '사레레 (후면)', muscle: '어깨', sets: 4 }, { name: '케이블 플라이 (후면)', muscle: '어깨', sets: 4 }, { name: '업라이트로우 (측면)', muscle: '어깨', sets: 4 }, { name: '복근 루틴', muscle: '복근', sets: 3 }] },
  { title: 'Day 4', focus: '팔 + 복근', exercises: [{ name: '바벨컬', muscle: '이두', sets: 4 }, { name: '익스텐션', muscle: '삼두', sets: 4 }, { name: '케이블컬', muscle: '이두', sets: 4 }, { name: '케이블 푸쉬 다운', muscle: '삼두', sets: 4 }, { name: '해머컬', muscle: '이두', sets: 4 }, { name: '케이블 원암 익스텐션', muscle: '삼두', sets: 4 }, { name: '복근 루틴', muscle: '복근', sets: 3 }] },
  { title: 'Day 5', focus: '등 + 어깨 후면', exercises: [{ name: '렛풀다운', muscle: '등', sets: 4 }, { name: '롱풀', muscle: '등', sets: 4 }, { name: '케이블풀다운', muscle: '등', sets: 4 }, { name: '어시스트풀업 or 바벨로우', muscle: '등', sets: 4 }, { name: '루마니안데드리프트', muscle: '등', sets: 4 }, { name: '케이블 플라이 (후면)', muscle: '어깨', sets: 4 }, { name: '데드리프트', muscle: '등', sets: 4, weight: 140, note: '퇴근 후' }, { name: 'OHP', muscle: '어깨', sets: 4, weight: 60, note: '퇴근 후' }] },
  { title: 'Day 6', focus: '자율 운동', exercises: [] },
  { title: 'Day 7', focus: '자율 운동', exercises: [] },
]

const workoutDays: WorkoutDay[] = baseWorkoutDays.map((workoutDay) => {
  const exercises = [...workoutDay.exercises]
  while (exercises.length < 15) {
    exercises.push({ name: '', muscle: workoutDay.focus.split(' ')[0] || '자율', sets: 0, weight: undefined })
  }
  return { ...workoutDay, exercises }
})

const defaultTemplates: MuscleTemplate[] = [
  {
    id: 'tpl-chest',
    name: '가슴',
    createdAt: '2026.09.09',
    updatedAt: '2026.09.09',
    exercises: [
      { id: 'c1', name: '덤벨플라이', sets: 2 },
      { id: 'c2', name: '벤치프레스', sets: 4 },
      { id: 'c3', name: '딥스', sets: 4 },
      { id: 'c4', name: '케이블플라이', sets: 4 },
      { id: 'c5', name: '밀리터리프레스', sets: 4 },
      { id: 'c6', name: '푸쉬업', sets: 4 },
    ]
  },
  {
    id: 'tpl-back',
    name: '등',
    createdAt: '2026.09.09',
    updatedAt: '2026.09.09',
    exercises: [
      { id: 'b1', name: '렛풀다운', sets: 4 },
      { id: 'b2', name: '롱풀', sets: 4 },
      { id: 'b3', name: '케이블풀다운', sets: 4 },
      { id: 'b4', name: '어시스트풀업', sets: 4 },
      { id: 'b5', name: '루마니안데드리프트', sets: 4 },
      { id: 'b6', name: '데드리프트', sets: 4 },
    ]
  },
  {
    id: 'tpl-legs',
    name: '하체',
    createdAt: '2026.09.09',
    updatedAt: '2026.09.09',
    exercises: [
      { id: 'l1', name: '레그익스텐션', sets: 3 },
      { id: 'l2', name: '레그컬', sets: 3 },
      { id: 'l3', name: '스쿼트', sets: 4 },
      { id: 'l4', name: '레그프레스', sets: 4 },
      { id: 'l5', name: '블스스', sets: 4 },
      { id: 'l6', name: '힙쓰러스트', sets: 4 },
    ]
  },
  {
    id: 'tpl-shoulders',
    name: '어깨',
    createdAt: '2026.09.09',
    updatedAt: '2026.09.09',
    exercises: [
      { id: 's1', name: 'OHP', sets: 4 },
      { id: 's2', name: '덤벨프레스', sets: 4 },
      { id: 's3', name: '사레레(측면)', sets: 4 },
      { id: 's4', name: '사레레(후면)', sets: 4 },
      { id: 's5', name: '케이블플라이(후면)', sets: 4 },
      { id: 's6', name: '업라이트로우', sets: 4 },
    ]
  },
  {
    id: 'tpl-biceps',
    name: '이두',
    createdAt: '2026.09.09',
    updatedAt: '2026.09.09',
    exercises: [
      { id: 'bi1', name: '바벨컬', sets: 4 },
      { id: 'bi2', name: '케이블컬', sets: 4 },
      { id: 'bi3', name: '해머컬', sets: 4 },
      { id: 'bi4', name: '덤벨컬', sets: 4 },
    ]
  },
  {
    id: 'tpl-triceps',
    name: '삼두',
    createdAt: '2026.09.09',
    updatedAt: '2026.09.09',
    exercises: [
      { id: 't1', name: '익스텐션', sets: 4 },
      { id: 't2', name: '케이블 원암 익스텐션', sets: 4 },
      { id: 't3', name: '케이블 푸시다운', sets: 4 },
      { id: 't4', name: '딥스', sets: 4 },
    ]
  },
  {
    id: 'tpl-abs',
    name: '복근',
    createdAt: '2026.09.09',
    updatedAt: '2026.09.09',
    exercises: [
      { id: 'ab1', name: '크런치', sets: 3 },
      { id: 'ab2', name: '레그레이즈', sets: 3 },
      { id: 'ab3', name: '플랭크', sets: 3 },
    ]
  },
  {
    id: 'tpl-cardio',
    name: '유산소',
    createdAt: '2026.09.09',
    updatedAt: '2026.09.09',
    exercises: [
      { id: 'ca1', name: '러닝머신', sets: 1 },
      { id: 'ca2', name: '사이클', sets: 1 },
      { id: 'ca3', name: '천국의 계단', sets: 1 },
    ]
  }
]

const initialDayMuscles: Record<number, string[]> = {
  0: ['하체'],
  1: ['가슴', '삼두'],
  2: ['어깨', '복근'],
  3: ['이두', '삼두', '복근'],
  4: ['등', '어깨'],
  5: [],
  6: []
}

const initialDayFocuses: Record<number, string> = {
  0: '하체',
  1: '가슴 + 삼두 (밀기 운동)',
  2: '어깨 + 복근',
  3: '팔 + 복근',
  4: '등 + 어깨 후면',
  5: '자율 운동',
  6: '자율 운동'
}

const weeks = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8', 'W9', 'W10', 'W11', 'W12']
const weeklyGuidance: Record<string, string> = {
  W1: '시작 중량 설정 · 하한 반복수에서 2~3회 더 할 여유',
  W2: '중량 유지 · 가능한 세트에서 반복수 늘리기',
  W3: '중량 유지 · 반복수 누적, 1~3회 여유 유지',
  W4: '모든 세트 상한 달성 시에만 소폭 증량',
  W5: '증량한 운동은 하한 반복수부터 다시 진행',
  W6: '중량 유지 · 상한까지 반복수 누적',
  W7: '점진 진행 · 피로가 크면 중량 유지',
  W8: '회복 상태가 좋을 때만 반복수 또는 중량 증가',
  W9: '점진 진행 · 실패 반복은 피하기',
  W10: '기록이 정체되면 증량보다 현재 중량 유지',
  W11: '마지막 진행 주 · 1~3회 여유 남기기',
  W12: '디로드 · 세트 절반, 중량 80~85%, 4~5회 여유'
}
const muscleGroups = ['하체', '가슴', '등', '어깨', '이두', '삼두']
const emptyReps = () => ['', '', '', '', '']
const readStorage = <T,>(key: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? JSON.stringify(fallback)) as T } catch { return fallback } }
const formatDate = () => new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\. /g, '.').replace(/\.$/, '')
const inferExerciseMuscle = (exerciseName: string, fallback: string) => {
  const name = exerciseName.replace(/\s+/g, '').toLowerCase()
  if (/(케이블플라이.*후면|후면.*케이블플라이)/.test(name)) return '어깨'
  if (/(레그레이즈|크런치|플랭크|싯업|복근|행잉니레이즈)/.test(name)) return '복근'
  if (/(레그|스쿼트|런지|힙쓰러스트|힙어브덕션|카프레이즈|종아리)/.test(name)) return '하체'
  if (/(사레레|레이즈|ohp|밀리터리프레스|숄더프레스|어깨|후면삼각근)/.test(name)) return '어깨'
  if (/(벤치프레스|덤벨플라이|케이블플라이|체스트|푸쉬업|푸시업|딥스)/.test(name)) return '가슴'
  if (/(렛풀다운|풀다운|롱풀|로우|데드리프트|풀업|풀업)/.test(name)) return '등'
  if (/(바벨컬|덤벨컬|해머컬|케이블컬|이두)/.test(name)) return '이두'
  if (/(푸시다운|푸쉬다운|익스텐션|삼두)/.test(name)) return '삼두'
  return fallback
}
const initialHypertrophyWeight = (exerciseName: string) => {
  const name = exerciseName.replace(/\s+/g, '').toLowerCase()
  if (name.includes('벤치프레스')) return '80'
  if (name.includes('스쿼트')) return '120'
  if (name.includes('데드리프트')) return '140'
  if (name.includes('ohp')) return '60'
  return ''
}
const estimatedStartWeightFromOneRm = (oneRm: string) => {
  const maximum = Number(oneRm)
  if (!Number.isFinite(maximum) || maximum <= 0) return ''
  const estimatedTenRepWeight = maximum / (1 + 10 / 30)
  return (Math.round(estimatedTenRepWeight / 2.5) * 2.5).toString()
}
const templateStartWeight = (exercise: Pick<TemplateExercise, 'name' | 'oneRm'>) =>
  estimatedStartWeightFromOneRm(exercise.oneRm ?? '') || initialHypertrophyWeight(exercise.name)

function DailySetGrid({ exercise, index, templates }: {
  exercise: DailyRecording['exercises'][number]
  index: number
  templates: MuscleTemplate[]
}) {
  const identity = exerciseIdentity(exercise.name)
  const matches = templates.filter(group => group.exercises.some(item => exerciseIdentity(item.name) === identity))
  const muscle = matches.length === 1 ? matches[0].name : ''
  const rows = [
    { label: exercise.unit || '중량', values: exercise.weights },
    { label: '횟수', values: exercise.reps },
    { label: 'RIR', values: exercise.rirs ?? [] },
  ]
  const count = Math.max(5, ...rows.map(row => row.values.length))
  return (
    <section className="daily-set-grid">
      <h4><span>{String(index + 1).padStart(2, '0')}</span>{exercise.name}{muscle && <small>{muscle}</small>}</h4>
      {Array.from({ length: Math.ceil(count / 5) }, (_, group) => {
        const slots = Array.from({ length: 5 }, (_, i) => group * 5 + i)
        return <table key={group} aria-label={exercise.name + ' 세트 기록'}>
          <thead><tr><th scope="col">세트</th>{slots.map(i => <th scope="col" key={i}>S{i + 1}</th>)}</tr></thead>
          <tbody>{rows.map(row => <tr key={row.label}>
            <th scope="row">{row.label}</th>
            {slots.map(i => <td key={i}>{row.values[i]?.trim() || '–'}</td>)}
          </tr>)}</tbody>
        </table>
      })}
      {exercise.memo?.trim() && <p>{exercise.memo.trim()}</p>}
    </section>
  )
}

function App() {
  const [activeView, setActiveView] = useState<'workout' | 'summary' | 'template' | 'daily'>(() => readStorage('workout-active-view', 'workout'))
  const [selectedWeek, setSelectedWeek] = useState(() => readStorage('workout-selected-week', 'W1'))
  const [appName, setAppName] = useState<string>(() => readStorage('workout-app-name', 'LJH TRAINING LOG'))
  const [nameDraft, setNameDraft] = useState<string | null>(null)
  const [brandMessage, setBrandMessage] = useState('')
  const [programs, setPrograms] = useState<Record<string, ProgramInfo>>(() => readStorage('workout-program-info', {}))
  const [programDraft, setProgramDraft] = useState<ProgramInfo | null>(null)
  const [routineDuration, setRoutineDuration] = useState(() => String(programs[selectedWeek]?.durationWeeks ?? 12))
  const [routineTargetWeeks, setRoutineTargetWeeks] = useState<string[]>([])
  const [showRoutineWeekPicker, setShowRoutineWeekPicker] = useState(false)
  const [selectedDay, setSelectedDay] = useState(() => readStorage('workout-selected-day', 0))
  const [exerciseOrders, setExerciseOrders] = useState<Record<string, number[]>>(() => readStorage('workout-exercise-orders', {}))
  const [draftSlot, setDraftSlot] = useState<string | null>(null)
  const [savedRoutines, setSavedRoutines] = useState<SavedRoutine[]>(() => readStorage('workout-saved-routines', []))
  const [hiddenRoutineIds, setHiddenRoutineIds] = useState<string[]>(() => readStorage('workout-hidden-routine-ids', []))
  const [deletedRoutine, setDeletedRoutine] = useState<SavedRoutine | null>(() => readStorage('workout-deleted-routine', null))
  const availableSavedRoutines = (savedRoutines.some((routine) => routine.id === builtInCoachingRoutine.id)
    ? savedRoutines : [builtInCoachingRoutine, ...savedRoutines]).filter(routine => !hiddenRoutineIds.includes(routine.id))
  const [selectedSavedRoutineId, setSelectedSavedRoutineId] = useState('')
  const [showRoutineTools, setShowRoutineTools] = useState(false)
  const [showNewProgram, setShowNewProgram] = useState(false)
  const [newProgramName, setNewProgramName] = useState('')
  const [newProgramDuration, setNewProgramDuration] = useState('12')
  const [programActionError, setProgramActionError] = useState('')
  const [programArchives,setProgramArchives] = useState<ProgramArchive[]>(() => readStorage('workout-program-archives', []))
  const [archiveId, setArchiveId] = useState('')
  const [routineNameInput, setRoutineNameInput] = useState('')
  const [routineShareMessage, setRoutineShareMessage] = useState('')
  const [routineImport, setRoutineImport] = useState<SavedRoutine | null>(null)
  const [shareRoutineMemos, setShareRoutineMemos] = useState(false)
  const [routineApplyPreview, setRoutineApplyPreview] = useState<{ routine: SavedRoutine; week: string } | null>(null)
  const [exerciseUndoStack, setExerciseUndoStack] = useState<ExerciseUndoSnapshot[]>([])
  const [draggedExerciseIndex, setDraggedExerciseIndex] = useState<number | null>(null)
  const [draggedExerciseDayIndex, setDraggedExerciseDayIndex] = useState<number | null>(null)
  const [draggedWorkoutDayIndex, setDraggedWorkoutDayIndex] = useState<number | null>(null)
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null)
  const [dropTargetDay, setDropTargetDay] = useState<number | null>(null)

  // Data States
  const [rirs, setRirs] = useState<RepRecords>(() => readStorage('workout-rirs', {}))
  const [reps, setReps] = useState<RepRecords>(() => readStorage('workout-reps', {}))
  const [setWeights, setSetWeights] = useState<SetWeightRecords>(() => readStorage('workout-set-weights', {}))
  const [overrides, setOverrides] = useState<ExerciseOverrides>(() => {
    const storedOverrides = readStorage<ExerciseOverrides>('workout-overrides', {})
    const storedNames = readStorage<Record<string, string>>('workout-names', {})
    const initialOverrides = { ...storedOverrides }

    workoutDays.forEach((workoutDay, dayIndex) => {
      workoutDay.exercises.forEach((exercise, exerciseIndex) => {
        const key = `W1-${dayIndex}-${exerciseIndex}`
        const current = initialOverrides[key]
        if (current?.weight.trim()) return
        const weight = initialHypertrophyWeight(storedNames[key] ?? exercise.name)
        if (weight) {
          initialOverrides[key] = {
            sets: current?.sets ?? (exercise.sets ? exercise.sets.toString() : ''),
            weight,
            unit: current?.unit ?? 'kg'
          }
        }
      })
    })

    return initialOverrides
  })
  const [names, setNames] = useState<Record<string, string>>(() => readStorage('workout-names', {}))
  const [exerciseMuscles, setExerciseMuscles] = useState<Record<string, string>>(() => readStorage('workout-exercise-muscles', {}))
  const [exercisePickerMuscles, setExercisePickerMuscles] = useState<Record<string, string>>({})
  const [activeExercisePickerKey, setActiveExercisePickerKey] = useState<string | null>(null)
  const [composingExerciseKey, setComposingExerciseKey] = useState<string | null>(null)
  const [memos, setMemos] = useState<Record<string, string>>(() => readStorage('workout-memos', {}))
  const [hiddenMemoFields, setHiddenMemoFields] = useState<Record<string, boolean>>(() => readStorage('workout-hidden-memos', {}))
  const [completed, setCompleted] = useState<Record<string, boolean>>(() => readStorage('workout-completed', {}))
  const [history, setHistory] = useState<HistoryEntry[]>(() => readStorage('workout-history', []))
  const [journalLoad] = useState(() => readJournal(localStorage))
  const journalRaw = useRef(journalLoad.raw)
  const saveError = useRef('')
  const [storedDaily, setDailyRecordings] = useState<DailyRecording[]>(journalLoad.records)
  const repaired = useMemo(()=>restorePullTargets(storedDaily,pullPlan?.exercises ?? []),[storedDaily])
  const dailyRecordings = useMemo(()=>repaired ? storedDaily.map(r=>r.id===repaired.id ? repaired : r) : storedDaily,[storedDaily,repaired])
  const [dailySelectedDate, setDailySelectedDate] = useState(() => recordingDate())
  const [journalImport, setJournalImport] = useState<DailyRecording[] | null>(null)
  const [dailyRecordMessage, setDailyRecordMessage] = useState('')
  const [hasSavedWorkout, setHasSavedWorkout] = useState(false)
  const [workoutDate, setWorkoutDate] = useState(() => recordingDate())
  const [sessionTimes, setSessionTimes] = useState<Record<string, { start: string; end: string }>>(() => readStorage('workout-session-times', {}))
  const sessionTimeKey = `${selectedWeek}-${selectedDay}-${workoutDate}`
  const currentSessionTimes = sessionTimes[sessionTimeKey] ?? { start: '', end: '' }
  const setSessionTime = (field: 'start' | 'end', value: string) => {
    value = value.slice(0, 5)
    if (value && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return
    setSessionTimes((current) => ({ ...current, [sessionTimeKey]: { ...(current[sessionTimeKey] ?? { start: '', end: '' }), [field]: value } }))
  }
  const [commentEdit, setCommentEdit] = useState<{ id: string; text: string } | null>(null)
  const [dailyEdit, setDailyEdit] = useState<{ id: string; date: string } | null>(null)
  const [dailyManageMessage, setDailyManageMessage] = useState(journalLoad.error)
  const [deletedDaily, setDeletedDaily] = useState<{ record: DailyRecording; history: HistoryEntry[] } | null>(null)
  const [dailyCopyMessage, setDailyCopyMessage] = useState('')
  const [showDailyCopyOptions, setShowDailyCopyOptions] = useState(false)
  const [dailyCopyFallback, setDailyCopyFallback] = useState('')
  const [historyExercise, setHistoryExercise] = useState<string | null>(null)

  // Day Focus & Selected Muscle Groups State
  const [dayMuscles, setDayMuscles] = useState<Record<number, string[]>>(() => readStorage('workout-day-muscles', initialDayMuscles))
  const [dayFocuses, setDayFocuses] = useState<Record<number, string>>(() => readStorage('workout-day-focuses', initialDayFocuses))
  const [showDayPicker, setShowDayPicker] = useState(true)
  const [applyToAllWeeks, setApplyToAllWeeks] = useState(() => readStorage('workout-apply-to-all-weeks', false))
  const [saveStatus, setSaveStatus] = useState<'saved' | 'error'>('saved')
  const [lastSavedAt, setLastSavedAt] = useState<string>(() => {
    const saved = readStorage<string>('workout-last-saved-at', '')
    return typeof saved === 'string' && !Number.isNaN(Date.parse(saved)) ? saved : ''
  })
  const [exportFile, setExportFile] = useState<File | null>(null)
  const [exportUrl, setExportUrl] = useState('')
  const [exportMessage, setExportMessage] = useState('')
  const [imageExporting, setImageExporting] = useState(false)

  useEffect(() => {
    if (!exportFile) { setExportUrl(''); return }
    const url = URL.createObjectURL(exportFile)
    setExportUrl(url)
    // Keep the URL alive for Safari's preview/download hand-off.
    return () => { window.setTimeout(() => URL.revokeObjectURL(url), 60000) }
  }, [exportFile])

  const shareExportFile = async () => {
    if (!exportFile) return
    setExportMessage('')
    try {
      if (!navigator.canShare?.({ files: [exportFile] }) || !navigator.share) {
        const link = document.createElement('a')
        link.href = exportUrl
        link.download = exportFile.name
        link.click()
        return
      }
      // This call is made directly from a new tap, after encoding is complete.
      await navigator.share({ files: [exportFile] })
    } catch (error) {
      setExportMessage(error instanceof Error && error.name === 'AbortError'
        ? ''
        : '공유 메뉴를 열지 못했습니다. 저장 버튼을 다시 눌러주세요.')
    }
  }

  // Template Management State
  const [templates, setTemplates] = useState<MuscleTemplate[]>(() => readStorage('workout-main-templates', defaultTemplates))
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(() => templates[0]?.id || '')

  // Modal / Search States
  const [showApplyModal, setShowApplyModal] = useState(false)
  const [selectedApplyTemplateIds, setSelectedApplyTemplateIds] = useState<string[]>([])
  const [selectedApplyExerciseKeys, setSelectedApplyExerciseKeys] = useState<Record<string, boolean>>({})
  const [showAddMuscleModal, setShowAddMuscleModal] = useState(false)
  const [newMuscleNameInput, setNewMuscleNameInput] = useState('')
  const [deleteConfirmTemplate, setDeleteConfirmTemplate] = useState<MuscleTemplate | null>(null)
  const [templateSearchFilter, setTemplateSearchFilter] = useState('')

  const day = workoutDays[selectedDay]
  const coachedFocus = (index:number) => overrides[selectedWeek+"-"+index+"-"+(exerciseOrders[selectedWeek+"-"+index]?.[0] ?? 0)]?.coach?.focus
  const currentFocus = coachedFocus(selectedDay) || dayFocuses[selectedDay] || day.focus
  const currentSelectedMuscles = dayMuscles[selectedDay] || []

  const keyFor = (week: string, dayIndex: number, exerciseIndex: number) => `${week}-${dayIndex}-${exerciseIndex}`
  const currentKey = (exerciseIndex: number) => keyFor(selectedWeek, selectedDay, exerciseIndex)

  const muscleFor = (exercise: Exercise, week: string, dayIndex: number, exerciseIndex: number) =>
    inferExerciseMuscle(names[keyFor(week, dayIndex, exerciseIndex)] ?? exercise.name, exerciseMuscles[keyFor(week, dayIndex, exerciseIndex)] ?? exercise.muscle)
  const exerciseOrderFor = (week: string, dayIndex: number) => {
    const slots = workoutDays[dayIndex].exercises.map((_, index) => index)
    const savedOrder = exerciseOrders[`${week}-${dayIndex}`]
    if (!Array.isArray(savedOrder)) return slots
    const validOrder = savedOrder.filter((index, position) =>
      Number.isInteger(index) && slots.includes(index) && savedOrder.indexOf(index) === position
    )
    return [...validOrder, ...slots.filter((index) => !validOrder.includes(index))]
  }
  const currentExerciseOrder = exerciseOrderFor(selectedWeek, selectedDay)

  const settingsFor = (exercise: Exercise, week: string, dayIndex: number, exerciseIndex: number) => {
    const override = overrides[keyFor(week, dayIndex, exerciseIndex)]
    return {
      ...override,
      sets: override?.sets ?? (exercise.sets ? exercise.sets.toString() : ''),
      weight: override?.weight ?? (exercise.weight?.toString() ?? ''),
      unit: override?.unit ?? 'kg'
    }
  }

  const recordsFor = (week: string, dayIndex: number, exerciseIndex: number) => {
    const value = reps[keyFor(week, dayIndex, exerciseIndex)]
    return Array.isArray(value) ? [...value, ...emptyReps()].slice(0, 5) : value ? [String(value), '', '', '', ''] : emptyReps()
  }

  const setWeightsFor = (week: string, dayIndex: number, exerciseIndex: number) => {
    const stored = setWeights[keyFor(week, dayIndex, exerciseIndex)]
    const defaultWeight = settingsFor(workoutDays[dayIndex].exercises[exerciseIndex], week, dayIndex, exerciseIndex).weight
    return Array.from({ length: 5 }, (_, index) => Array.isArray(stored) ? (stored[index] ?? defaultWeight) : defaultWeight)
  }

  const displayName = (exercise: Exercise, index: number) => names[currentKey(index)] ?? exercise.name
  const volumeFor = (_exercise: Exercise, week: string, dayIndex: number, exerciseIndex: number) => {
    const exerciseReps = recordsFor(week, dayIndex, exerciseIndex)
    const exerciseWeights = setWeightsFor(week, dayIndex, exerciseIndex)
    return exerciseReps.reduce((sum, value, setIndex) => sum + Number(value || 0) * Number(exerciseWeights[setIndex] || 0), 0)
  }

  const totalSummary = weeks.map((week) => muscleGroups.map((muscle) => workoutDays.reduce((sum, workoutDay, dayIndex) => sum + workoutDay.exercises.reduce((daySum, exercise, exerciseIndex) => daySum + (muscleFor(exercise, week, dayIndex, exerciseIndex) === muscle ? volumeFor(exercise, week, dayIndex, exerciseIndex) : 0), 0), 0)))
  const summaryTotals = muscleGroups.map((_, index) => totalSummary.reduce((sum, week) => sum + week[index], 0))

  const getHistoryForExercise = (exerciseName: string | null, includeAllWeeks = false) => {
    if (!exerciseName || !exerciseName.trim()) return []
    const targetName = exerciseIdentity(exerciseName)
    const map = new Map<string, HistoryEntry>()
    const currentWeekNum = parseInt(selectedWeek.replace(/\D/g, ''), 10) || 0

    weeks.forEach((w) => {
      workoutDays.forEach((wDay, dayIdx) => {
        wDay.exercises.forEach((ex, exIdx) => {
          const k = keyFor(w, dayIdx, exIdx)
          const name = (names[k] ?? ex.name ?? '').trim()
          if (exerciseIdentity(name) === targetName) {
            const repsArr = recordsFor(w, dayIdx, exIdx)
            const settings = settingsFor(ex, w, dayIdx, exIdx)
            const perSetWeights = setWeightsFor(w, dayIdx, exIdx)
            const isDone = !!completed[k]

            if (isDone) {
              const entryKey = `${w}-${wDay.title}`
              map.set(entryKey, {
                id: k,
                name: exerciseName,
                date: '',
                week: w,
                day: wDay.title,
                sets: settings.sets,
                weight: settings.weight,
                setWeights: perSetWeights,
                unit: settings.unit,
                reps: repsArr, rirs: rirs[k],
                memo: memos[k] ?? '',
                completed: true
              })
            }
          }
        })
      })
    })

    const saved = history.filter(entry => entry.name && exerciseIdentity(entry.name) === targetName)
      .map(entry => ({ ...entry, memo: historyMemoFor(entry, dailyRecordings, map.get(`${entry.week}-${entry.day}`)?.memo) }))
    saved.forEach(entry => map.delete(`${entry.week}-${entry.day}`))
    const list = [...saved, ...map.values()]
    const getWeekNum = (w: string) => parseInt(w.replace(/\D/g, ''), 10) || 0

    const priorEntries = list.filter((e) => getWeekNum(e.week) <= currentWeekNum)
    const candidateList = includeAllWeeks ? list : priorEntries.length > 0 ? priorEntries : list

    candidateList.sort((a, b) => getWeekNum(b.week) - getWeekNum(a.week))
    return includeAllWeeks ? candidateList : candidateList.slice(0, 3)
  }

  const allHistoryForExercise = getHistoryForExercise(historyExercise, true)
  const allExerciseOccurrences = (() => {
    if (!historyExercise) return []
    const occurrences: HistoryEntry[] = []
    const recordedDays = new Set(allHistoryForExercise.map(entry => `${entry.week}-${entry.day}`))
    occurrences.push(...allHistoryForExercise.map(entry => ({ ...entry, completed: true })))
    weeks.forEach((week) => {
      workoutDays.forEach((workoutDay, dayIndex) => {
        workoutDay.exercises.forEach((exercise, exerciseIndex) => {
          const key = keyFor(week, dayIndex, exerciseIndex)
          const name = (names[key] ?? exercise.name).trim()
          if (exerciseIdentity(name) !== exerciseIdentity(historyExercise)) return

          const occurrenceKey = `${week}-${workoutDay.title}`
          if (recordedDays.has(occurrenceKey)) return
          recordedDays.add(occurrenceKey)
          const settings = settingsFor(exercise, week, dayIndex, exerciseIndex)
          occurrences.push({
            id: `planned-${key}`,
            name,
            date: '',
            week,
            day: workoutDay.title,
            sets: settings.sets,
            weight: '',
            setWeights: [],
            unit: settings.unit,
            reps: [],
            memo: memos[key] ?? '',
            completed: false
          })
        })
      })
    })

    const dateKey = (date: string) => {
      const parts = date.match(/^(\d{4})\D+(\d{1,2})\D+(\d{1,2})/)
      return parts ? Number(parts[1]) * 10000 + Number(parts[2]) * 100 + Number(parts[3]) : 0
    }
    return occurrences.sort((left, right) => {
      if (left.completed !== right.completed) return left.completed ? -1 : 1
      if (left.completed) return dateKey(right.date) - dateKey(left.date)
      const weekDifference = Number(right.week.replace(/\D/g, '')) - Number(left.week.replace(/\D/g, ''))
      return weekDifference || right.day.localeCompare(left.day, 'en')
    })
  })()
  const historyVolumeFor = (entry: HistoryEntry) => entry.reps.reduce((total, rep, index) => {
    const weight = entry.setWeights?.[index] ?? entry.weight
    return total + Number(rep || 0) * Number(weight || 0)
  }, 0)
  const historyChartData = weeks.map((week) => {
    const weekEntries = allHistoryForExercise.filter((item) => item.week === week)
    const entry = weekEntries
      .sort((a, b) => Number(b.weight || 0) - Number(a.weight || 0) || Number(b.sets || 0) - Number(a.sets || 0))[0]
    const setWeightValues = entry?.setWeights?.map((weight) => Number(weight || 0)) ?? []
    return {
      week,
      entry,
      weight: Math.max(Number(entry?.weight || 0), ...setWeightValues),
      sets: Number(entry?.sets || 0),
      volume: weekEntries.reduce((total, historyEntry) => total + historyVolumeFor(historyEntry), 0)
    }
  })
  const maxHistoryWeight = Math.max(1, ...historyChartData.map((item) => item.weight))
  const maxHistorySets = Math.max(1, ...historyChartData.map((item) => item.sets))
  const maxHistoryVolume = Math.max(1, ...historyChartData.map((item) => item.volume))
  const savedWeekExerciseCount = workoutDays.reduce((total, workoutDay, dayIndex) => total + workoutDay.exercises.reduce((dayTotal, exercise, exerciseIndex) => {
    const key = keyFor(selectedWeek, dayIndex, exerciseIndex)
    return dayTotal + ((names[key] ?? exercise.name).trim() ? 1 : 0)
  }, 0), 0)
  const configuredIndices = day.exercises
    .map((exercise, index) => ({ exercise, index }))
    .filter(({ exercise, index }) => displayName(exercise, index).trim() !== '')
    .map(({ index }) => index)

  const configuredCount = configuredIndices.length
  const emptyExerciseIndices = currentExerciseOrder.filter((index) => !displayName(day.exercises[index], index).trim())
  const hasDraft = emptyExerciseIndices.some(index => currentKey(index) === draftSlot)
  const displayedExerciseOrder = currentExerciseOrder.filter((index) =>
    displayName(day.exercises[index], index).trim() !== '' || draftSlot === currentKey(index) || activeExercisePickerKey === currentKey(index)
  )
  const totalTargetSets = configuredIndices.reduce((total, index) => {
    const target = Number(settingsFor(day.exercises[index], selectedWeek, selectedDay, index).sets)
    return total + (Number.isFinite(target) ? target : 0)
  }, 0)
  const completedCount = configuredIndices.filter((index) => !!completed[currentKey(index)]).length

  const getSavedValues = (): Record<string, unknown> => ({
      'workout-session-times': sessionTimes,
      'workout-hidden-routine-ids': hiddenRoutineIds,
      'workout-deleted-routine': deletedRoutine,
      'workout-app-name': appName,
      'workout-program-info': programs,
      'workout-reps': reps, 'workout-rirs': rirs,
      'workout-set-weights': setWeights,
      'workout-overrides': overrides,
      'workout-names': names,
      'workout-exercise-muscles': exerciseMuscles,
      'workout-memos': memos,
      'workout-hidden-memos': hiddenMemoFields,
      'workout-completed': completed,
      'workout-history': history,
      'workout-main-templates': templates,
      'workout-day-muscles': dayMuscles,
      'workout-day-focuses': dayFocuses,
      'workout-exercise-orders': exerciseOrders,
      'workout-visible-empty-slots': {},
      'workout-saved-routines': savedRoutines,
      'workout-active-view': activeView,
      'workout-selected-week': selectedWeek,
      'workout-selected-day': selectedDay,
      'workout-apply-to-all-weeks': applyToAllWeeks,
  })

  const persistAppData = (savedValues: Record<string, unknown>, nextJournal?: DailyRecording[]) => {
    try {
      saveError.current = ''
      if (nextJournal) journalRaw.current = writeJournal(localStorage, journalRaw.current, nextJournal)
      Object.entries(savedValues).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value)))
      const savedAt = new Date().toISOString()
      localStorage.setItem('workout-last-saved-at', JSON.stringify(savedAt))
      setLastSavedAt(savedAt)
      setSaveStatus('saved')
      return true
    } catch (error) {
      saveError.current = error instanceof Error ? error.message : '저장 공간을 확인해주세요.'
      setSaveStatus('error')
      return false
    }
  }

  const [updateURL,setUpdateURL]=useState('')
  useEffect(()=>{
    let stopped=false
    const check=async()=>{
      if (document.hidden || stopped) return
      const current=document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src
      if(!current) return
      try {
        const url=new URL(location.href)
        url.searchParams.set('v',String(Date.now()))
        const response=await fetch(url,{cache:'no-store'})
        if(!response.ok) return
        const next=new DOMParser().parseFromString(await response.text(),'text/html').querySelector('script[type="module"][src]')?.getAttribute('src')
        if(!stopped && next && new URL(next,url).href!==current) setUpdateURL(url.href)
      } catch { /* Offline use stays available. */ }
    }
    void check()
    document.addEventListener('visibilitychange',check)
    return ()=>{ stopped=true; document.removeEventListener('visibilitychange',check) }
  },[])
  const saveAppData = () => {
    persistAppData(getSavedValues())
  }

  useEffect(() => {
    persistAppData(getSavedValues())
  }, [reps, rirs, setWeights, overrides, names, exerciseMuscles, memos, hiddenMemoFields, completed, history, dailyRecordings, templates, dayMuscles, dayFocuses, exerciseOrders, savedRoutines, activeView, selectedWeek, selectedDay, applyToAllWeeks, appName, programs, hiddenRoutineIds, deletedRoutine, sessionTimes])

  const saveBrandName = () => {
    const value = nameDraft?.trim()
    if (!value) return
    if (!persistAppData({ ...getSavedValues(), 'workout-app-name': value })) {
      setBrandMessage('이름을 저장하지 못했습니다. 다시 시도해주세요.')
      return
    }
    setAppName(value)
    setNameDraft(null)
    setBrandMessage('이름을 저장했습니다.')
  }

  const buildRoutineForWeek = (week: string, name: string): SavedRoutine => ({
    id: `routine-${Date.now()}`,
    name,
    durationWeeks: programs[week]?.durationWeeks ?? Number(routineDuration),
    createdAt: formatDate(),
    days: workoutDays.map((workoutDay, dayIndex) => ({
      focus: dayFocuses[dayIndex] ?? workoutDay.focus,
      muscles: [...(dayMuscles[dayIndex] ?? initialDayMuscles[dayIndex] ?? [])],
      order: exerciseOrderFor(week, dayIndex),
      exercises: workoutDay.exercises.map((exercise, exerciseIndex) => {
        const key = keyFor(week, dayIndex, exerciseIndex)
        const settings = settingsFor(exercise, week, dayIndex, exerciseIndex)
        return {
          name: names[key] ?? exercise.name,
          muscle: exerciseMuscles[key] ?? exercise.muscle,
          sets: settings.sets,
          weight: settings.weight,
          setWeights: setWeightsFor(week, dayIndex, exerciseIndex),
          unit: settings.unit,
          memo: memos[key] ?? ''
        }
      })
    }))
  })

  // Register existing/custom plans too, without rewriting manually chosen template sets.
  // This only adds missing catalog entries; journal and history snapshots stay untouched.
  useEffect(() => {
    if (activeExercisePickerKey || composingExerciseKey) return
    const allPlans = { ...buildRoutineForWeek(selectedWeek, '현재 프로그램'),
      days: weeks.flatMap((week) => buildRoutineForWeek(week, week).days) }
    const next = syncRoutineTemplates(templates, allPlans, formatDate(), () => crypto.randomUUID(), false)
    if (JSON.stringify(next) !== JSON.stringify(templates)) setTemplates(next)
  }, [names, exerciseMuscles, overrides, templates, activeExercisePickerKey, composingExerciseKey])

  const currentPlan = buildRoutineForWeek(selectedWeek, '')
  const matchedRoutine = availableSavedRoutines.find((routine) => routine.days.every((routineDay, dayIndex) =>
    routineDay.exercises.every((exercise, index) => {
      const current = currentPlan.days[dayIndex]?.exercises[index]
      return current && exerciseIdentity(current.name) === exerciseIdentity(exercise.name) && (!exercise.name.trim() || current.sets === exercise.sets)
    })))
  const currentProgram = programs[selectedWeek]
  const programWeek = currentProgram ? Number(selectedWeek.slice(1)) - currentProgram.startWeek + 1 : 0
  const validProgramDraft = programDraft && programDraft.name.trim() && Number.isInteger(programDraft.durationWeeks)
    && programDraft.durationWeeks >= 1 && programDraft.durationWeeks <= 12 && Number.isInteger(programDraft.startWeek)
    && programDraft.startWeek >= 1 && programDraft.startWeek <= Number(selectedWeek.slice(1))

  const dayHasCompleted = (week: string, dayIndex: number) => workoutDays[dayIndex].exercises.some((_, index) => !!completed[keyFor(week, dayIndex, index)])
  const dayIsCompleted = (week: string, dayIndex: number) => {
    const slots = workoutDays[dayIndex].exercises.map((ex, index) => ({ name: names[keyFor(week, dayIndex, index)] ?? ex.name, index })).filter((ex) => ex.name.trim())
    return slots.length > 0 && slots.every((ex) => completed[keyFor(week, dayIndex, ex.index)])
  }
  const blockCompleted = (targetWeeks: string[], days: number[]) => {
    if (!targetWeeks.some((week) => days.some((d) => dayHasCompleted(week, d)))) return false
    alert('완료한 운동이 있습니다. 해당 DAY에서 완료 표시를 해제한 뒤 수정해주세요.')
    return true
  }
  const saveProgramInfo = () => {
    if (!validProgramDraft || !programDraft) return
    const next = { ...programs, [selectedWeek]: { ...programDraft, name: programDraft.name.trim() } }
    if (!persistAppData({ ...getSavedValues(), 'workout-program-info': next })) return
    setPrograms(next)
    setProgramDraft(null)
  }

  const applyRoutineToWeeks = (routine: SavedRoutine, targetWeeks: string[]) => {
    if (blockCompleted(targetWeeks, workoutDays.map((_, index) => index))) return
    const info = { name: routine.name, durationWeeks: routine.durationWeeks ?? 12, startWeek: Math.min(...targetWeeks.map((week) => Number(week.slice(1)))) }
    setPrograms((current) => ({ ...current, ...Object.fromEntries(targetWeeks.map((week) => [week, info])) }))
    const nextTemplates = syncRoutineTemplates(templates, routine, formatDate(), () => crypto.randomUUID())
    const nextMemos = { ...memos }
    const nextHiddenMemoFields = { ...hiddenMemoFields }
    const nextNames = { ...names }
    const nextExerciseMuscles = { ...exerciseMuscles }
    const nextOverrides = { ...overrides }
    const nextSetWeights = { ...setWeights }
    const nextRoutineRirs = { ...rirs }
    const nextOrders = { ...exerciseOrders }
    const nextDayMuscles = { ...dayMuscles }
    const nextDayFocuses = { ...dayFocuses }

    routine.days.forEach((routineDay, dayIndex) => {
      if (!workoutDays[dayIndex]) return
      nextDayMuscles[dayIndex] = [...routineDay.muscles]
      nextDayFocuses[dayIndex] = routineDay.focus
      targetWeeks.forEach((week) => {
        routineDay.exercises.forEach((routineExercise, exerciseIndex) => {
          if (!workoutDays[dayIndex].exercises[exerciseIndex]) return
          const key = keyFor(week, dayIndex, exerciseIndex)
          const previousName = names[key] ?? workoutDays[dayIndex].exercises[exerciseIndex].name
          const sameExercise = exerciseIdentity(previousName) === exerciseIdentity(routineExercise.name)
          nextMemos[key] = routineExercise.memo?.trim() ? routineExercise.memo : sameExercise ? (memos[key] ?? '') : ''
          if (!sameExercise) delete nextRoutineRirs[key]
          nextNames[key] = routineExercise.name
          nextExerciseMuscles[key] = routineExercise.muscle
          nextOverrides[key] = {
            ...(sameExercise ? {setChecks: overrides[key]?.setChecks} : {}),
            sets: routineExercise.sets,
            weight: routineExercise.weight,
            unit: routineExercise.unit
          }
          nextSetWeights[key] = routineExercise.setWeights ?? emptyReps().map(() => routineExercise.weight)
          if (routineExercise.name.trim() && routineExercise.memo?.trim()) {
            nextHiddenMemoFields[key] = false
          }
        })
        nextOrders[`${week}-${dayIndex}`] = [...routineDay.order]
      })
    })

    setNames(nextNames)
    setExerciseMuscles(nextExerciseMuscles)
    setOverrides(nextOverrides)
    setRirs(nextRoutineRirs)
    setSetWeights(nextSetWeights)
    setExerciseOrders(nextOrders)
    setDayMuscles(nextDayMuscles)
    setDayFocuses(nextDayFocuses)
    setMemos(nextMemos)
    setHiddenMemoFields(nextHiddenMemoFields)
    setTemplates(nextTemplates)
  }

  const changeProgramWorkspace = (next: Record<string, unknown>) => {
    try {
      const label = `${currentProgram?.name ?? matchedRoutine?.name ?? '기존 프로그램'} · ${new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}`
      switchProgram(localStorage, getSavedValues(), next, programArchives, crypto.randomUUID(), label)
      window.location.reload()
    } catch {
      setProgramActionError('프로그램을 전환하지 못했습니다. 저장 공간을 확인해주세요. 기존 작업은 프로그램 보관함에서 복원할 수 있습니다.')
    }
  }

  // Apply only to the corresponding unstarted session. Archive before updating.
  const upgradePullDay = useEffectEvent(() => {
    const lower4 = selectedWeek==='W4' && selectedDay===2
    const pushA = !lower4 && (dailyRecordings.some(r=>r.week==='W3' && r.day==='Day 5' && r.focus.trim()==='당기기 B' &&
      r.exercises.some(e=>exerciseIdentity(e.name)==='덤벨컬') && r.exercises.some(e=>exerciseIdentity(e.name).includes('해머컬'))) ||
      programArchives.some(a=>a.id==='pull-b-w3-d5-v1' && Object.entries(overrides).some(([k,o])=>k.startsWith('W3-4-') && completed[k] && o?.coach?.focus==='당기기 B')))
    const pullB = !lower4 && !pushA && dailyRecordings.some(r=>r.week==='W3' && r.day==='Day 4' && r.focus.trim()==='밀기 B' &&
      r.exercises.some(e=>exerciseIdentity(e.name)==='딥스') && r.exercises.some(e=>exerciseIdentity(e.name)==='라트익'))
    const pushB = !lower4 && !pushA && !pullB && dailyRecordings.some(r=>r.week==='W3' && r.day==='Day 3' && r.date==='2026-12-24' &&
      r.exercises.some(e=>exerciseIdentity(e.name)==='스쿼트') && r.exercises.some(e=>exerciseIdentity(e.name)==='레그컬'))
    const priorLower = programArchives.some(item=>item.id==='lower-w3-d3-v1')
    const lower = !lower4 && !pushA && !pullB && !pushB && (priorLower || dailyRecordings.some(r=>r.week==='W3' && r.day==='Day 2' && r.date==='2026-12-23'
      && r.focus.trim()==='당기기 A' && r.exercises.some(ex=>exerciseIdentity(ex.name)==='바벨로우')))
    const reviseSquat = (!lower4 && !pushA && !pullB && !pushB && priorLower) || (lower && Object.entries(overrides).some(([key,o])=>key.startsWith('W3-2-') && o?.coach?.name==='바벨 스쿼트' && o.coach.reps.join('/')==='8/7/6'))
    const id = lower4 ? 'lower-w4-d3-v2' : pushA ? 'push-a-w4-d1-v1' : pullB ? 'pull-b-w3-d5-v1' : pushB ? 'push-b-w3-d4-v1' : lower ? 'lower-w3-d3-v2' : 'pull-a-w3-d2-v1'
    if (programArchives.some(item => item.id === id)) return
    const week=lower4 || pushA ? 'W4' : 'W3', d=lower4 ? 2 : pushA ? 0 : pullB ? 4 : pushB ? 3 : lower ? 2 : 1
    const slots=exerciseOrderFor(week,d).filter(i => (names[keyFor(week,d,i)] ?? workoutDays[d].exercises[i].name).trim())
    const titles=slots.map(i => exerciseIdentity(names[keyFor(week,d,i)] ?? workoutDays[d].exercises[i].name))
    if (lower4) {
      const rdl=titles.findIndex(n=>/루마니|rdl/.test(n))
      if (rdl<0 || !titles.includes('스쿼트') || !titles.includes('레그프레스')) return
      const oldPlan=setWeightsFor(week,d,slots[rdl]).slice(0,3).join('/')==='95/95/95'
      if (!oldPlan && !programArchives.some(a=>['push-a-w4-d1-v1','pull-b-w3-d5-v1','lower-w4-d3-v1'].includes(a.id)) &&
          !dailyRecordings.some(r=>r.week==='W3' && r.day==='Day 3' && r.date==='2026-12-24')) return
    } else if (pushA) {
      const expected=[/벤치/,/인클라인.*덤벨|덤벨.*인클라인/,/푸시다운|푸쉬다운/,/라트익|라잉.*익스텐/,/사레레|레터럴|래터럴/,/크런치/]
      if (!pushAPlan || (titles.length!==0 && (titles.length<5 || titles.length>6 || titles.some((name,i)=>!expected[i].test(name))))) return
    } else if (pullB) {
      if (!pullBPlan || titles.length!==4 || titles.some((t,i)=>t!==exerciseIdentity(pullBPlan.exercises[i].name))) return
    } else if (pushB) {
      const expected=[/인클라인.*덤벨|덤벨.*인클라인/,/딥스/,/플라이/,/라트익|라잉.*익스텐/,/사레레|레터럴|래터럴/,/크런치/]
      if (titles.length<5 || titles.length>6 || titles.some((name,i)=>!expected[i].test(name))) return
    } else if (lower && !reviseSquat) {
      if (titles.length!==5 || titles[0]!=='스쿼트' || !/루마니|rdl/.test(titles[1]) ||
          !/레그프레스/.test(titles[2]) || !/레그익스텐|레그익스탠/.test(titles[3]) || !/카프/.test(titles[4])) return
    } else if (!lower) {
      if (titles.length!==4 || titles[0]!=='바벨로우' || titles[1]!=='풀업' || titles[2]!=='바벨컬') return
      if (!/플라이|후면|리버스/.test(titles[3])) return
      const row = setWeightsFor(week,d,slots[0])
      if (Number(row[0])!==82.5 || Number(row[1])!==80 || Number(row[2])!==80 ||
          Number(setWeightsFor(week,d,slots[1])[0])!==30) return
    }
    const matches = (entry: {week:string;day:string}) => entry.week===week && entry.day===workoutDays[d].title
    if (reviseSquat) {
      const index = titles.indexOf('스쿼트')
      if(index<0 || titles.lastIndexOf('스쿼트')!==index) return
      const i=slots[index], k=keyFor(week,d,i), prev=overrides[k]
      const ex=lowerPlan?.exercises[0]
      if (!ex || !prev?.coach || prev.coach.name!==names[k] || prev.coach.reps.join('/')!=='8/7/6' ||
          prev.unit!=='kg' || String(prev.sets)!=='3' || completed[k] || prev.setChecks?.some(Boolean) ||
          reps[k]?.some(v=>String(v).trim()) || rirs[k]?.some(v=>String(v).trim()) ||
          !['90/90/90','100/90/90'].includes(setWeightsFor(week,d,i).slice(0,3).join('/')) ||
          dailyRecordings.some(matches) || history.some(h=>matches(h) && exerciseIdentity(h.name)==='스쿼트') ||
          Object.entries(sessionTimes).some(([key,t])=>key.startsWith('W3-2-') && t.end)) return
      if (saveError.current || journalLoad.error || readJournal(localStorage).raw!==journalRaw.current ||
          (localStorage.getItem('workout-program-archives')??'[]')!==JSON.stringify(programArchives)) return
      const oldMemo=memos[k] ?? ''
      const original='목표 8/7/6회 · RIR 3/2/2 · 휴식 180초\n준비 빈 봉×10, 60×5, 80×3. 발 너비와 깊이 고정. 6회 전 목표 RIR에 닿으면 다음 세트 80kg.'
      const extra=oldMemo.startsWith(original) ? oldMemo.slice(original.length) : oldMemo
      const nextMemos={...memos,[k]:ex.memo+(extra.trim()?'\n'+extra.trim():'')}
      const nextOverrides={...overrides,[k]:{...prev,weight:ex.values[0],coach:{...prev.coach,reps:ex.targets,rir:ex.effort}}}
      const nextWeights={...setWeights,[k]:[...ex.values,...setWeightsFor(week,d,i).slice(3)]}
      const current=getSavedValues()
      try {
        const backups=switchProgram(localStorage,current,{...current,'workout-memos':nextMemos,'workout-overrides':nextOverrides,
          'workout-set-weights':nextWeights},programArchives,id,'W3 Day 3 스쿼트 변경 전 · '+formatDate())
        setProgramArchives(backups)
        setMemos(nextMemos); setOverrides(nextOverrides); setSetWeights(nextWeights)
      } catch { setProgramActionError('스쿼트 변경을 저장하지 못했습니다.') }
      return
    }
    const started = (i:number)=>{
      const k=keyFor(week,d,i)
      return completed[k] || overrides[k]?.setChecks?.some(Boolean) || overrides[k]?.editedByHand || reps[k]?.some(v=>String(v).trim()) || rirs[k]?.some(v=>String(v).trim())
    }
    if ((!lower4 && workoutDays[d].exercises.some((_,i)=>started(i))) || (!lower4 && history.some(matches)) || dailyRecordings.some(matches) ||
        Object.entries(sessionTimes).some(([k,t])=>k.startsWith(week+'-'+d+'-') && ((!lower4 && t.start) || t.end))) return
    try {
      if (saveError.current || journalLoad.error || readJournal(localStorage).raw!==journalRaw.current ||
          (localStorage.getItem('workout-program-archives')??'[]')!==JSON.stringify(programArchives)) {
        setProgramActionError('저장 상태를 확인할 수 없어 기존 운동 구성을 유지했습니다.')
        return
      }
      const plan = lower4 ? lower4Plan : pushA ? pushAPlan : pullB ? pullBPlan : pushB ? pushBPlan : lower ? lowerPlan : pullPlan
      if(!plan) return
      const nextNames={...names}, nextMuscles={...exerciseMuscles}, nextMemos={...memos}, nextHidden={...hiddenMemoFields}
      const nextOverrides={...overrides}, nextWeights={...setWeights}
      const order=[...slots,...workoutDays[d].exercises.map((_,i)=>i).filter(i=>!slots.includes(i))]
      if (pushA && slots.length>=5) order.splice(2,0,...order.splice(slots.length,1))
      const nextOrders={...exerciseOrders, [week+'-'+d]:order}
      let changed=false
      plan.exercises.forEach((ex,i)=>{
        let index=order[i]
        if (lower4) {
          // Preserve the entire squat and match the remaining lifts by identity, never by row position.
          if (i===0) return
          const pattern=[/^스쿼트$/, /루마니|rdl/, /^레그프레스$/, /레그익스텐|레그익스탠/, /레그컬/, /카프/][i]
          const rows=slots.filter((_,j)=>pattern.test(titles[j]))
          if (rows.length>1 || history.some(h=>matches(h) && pattern.test(exerciseIdentity(h.name)))) return
          if (rows.length===0) {
            if (i<4 || slots.length!==5 || !titles.some(t=>/카프|레그컬/.test(t))) return
            const free=order.find(j=>!slots.includes(j) && !started(j) && !memos[keyFor(week,d,j)]?.trim())
            if (free===undefined) return
            index=free
          } else index=rows[0]
          const key=keyFor(week,d,index)
          if (started(index) || overrides[key]?.coach) return
          const note=memos[key]?.trim()
          if (note && !/^목표\s*[:\d]/.test(note)) return
        }
        changed=true
        const k=keyFor(week,d,index)
        nextNames[k]=ex.name
        nextMuscles[k]=ex.muscle
        const priorNote = memos[k]?.trim() ?? ''
        nextMemos[k]=(pushB || pullB) && priorNote && !/^목표\s*[:\d]/.test(priorNote) ? ex.memo+'\n'+priorNote : ex.memo
        nextHidden[k]=false
        nextOverrides[k]={sets:String(ex.values.length),weight:ex.values[0],unit:ex.unit as WeightUnit,
          coach:{name:ex.name,focus:plan.focus,reps:ex.targets,rir:ex.effort}}
        nextWeights[k]=emptyReps().map((_,j)=>ex.values[j]??'')
      })

      if (!changed) return
      const current=getSavedValues()
      const next={...current,'workout-names':nextNames,'workout-exercise-muscles':nextMuscles,
        'workout-memos':nextMemos,'workout-hidden-memos':nextHidden,'workout-overrides':nextOverrides,
        'workout-set-weights':nextWeights,'workout-exercise-orders':nextOrders}
      const backups=switchProgram(localStorage,current,next,programArchives,id,week+' Day '+(d+1)+' 변경 전 · '+formatDate())
      setProgramArchives(backups)
      if (pushA && selectedWeek==='W3' && selectedDay===4) { setDraftSlot(null); setSelectedWeek(week); setSelectedDay(d) }
      if ((lower || pushB || pullB) && selectedWeek===week && selectedDay===d-1) { setDraftSlot(null); setSelectedDay(d) }
      setNames(nextNames); setExerciseMuscles(nextMuscles); setMemos(nextMemos); setHiddenMemoFields(nextHidden)
      setOverrides(nextOverrides); setSetWeights(nextWeights); setExerciseOrders(nextOrders)
    } catch {
      setProgramActionError('기존 프로그램 보관 또는 저장 실패 · 저장 공간을 확인해주세요.')
    }
  })
  const checkedPullDay=useRef(false)
  useEffect(()=>{
    if(checkedPullDay.current && !(selectedWeek==='W4' && selectedDay===2)) return
    checkedPullDay.current=true
    upgradePullDay()
  },[selectedWeek,selectedDay])

  const saveCurrentRoutine = () => {
    const name = routineNameInput.trim()
    if (!name) return
    const routine = buildRoutineForWeek(selectedWeek, name)
    routine.durationWeeks = Number(routineDuration)
    setSavedRoutines((current) => [routine, ...current])
    setSelectedSavedRoutineId(routine.id)
    setRoutineNameInput('')
  }

  const copySelectedWeekToChosenWeeks = () => {
    if (routineTargetWeeks.length === 0) return
    const targetLabel = [...routineTargetWeeks].sort((a, b) => weeks.indexOf(a) - weeks.indexOf(b)).join(', ')
    if (!window.confirm(`${selectedWeek} 루틴을 ${targetLabel}에 적용합니다. 선택한 주차의 운동 계획만 바뀌고 반복수와 완료 기록은 유지됩니다. 계속할까요?`)) return
    if (blockCompleted(routineTargetWeeks, workoutDays.map((_, index) => index))) return
    const copiedRoutine = buildRoutineForWeek(selectedWeek, programs[selectedWeek]?.name ?? `${selectedWeek} 루틴`)
    applyRoutineToWeeks(copiedRoutine, routineTargetWeeks)
    if (programs[selectedWeek]) setPrograms((current) => ({ ...current, ...Object.fromEntries(routineTargetWeeks.map((week) => [week, programs[selectedWeek]])) }))
    setShowRoutineWeekPicker(false)
  }

  const toggleRoutineTargetWeek = (week: string) => {
    setRoutineTargetWeeks((current) => current.includes(week)
      ? current.filter((targetWeek) => targetWeek !== week)
      : [...current, week])
  }

  const applySelectedSavedRoutine = () => {
    const routine = availableSavedRoutines.find((item) => item.id === selectedSavedRoutineId)
    if (routine) setRoutineApplyPreview({ routine, week: selectedWeek })
  }

  const deleteSelectedSavedRoutine = () => {
    const routine = availableSavedRoutines.find((item) => item.id === selectedSavedRoutineId)
    if (!routine) return
    const next = savedRoutines.filter(item => item.id !== routine.id)
    const hidden = [...new Set([...hiddenRoutineIds, routine.id])]
    if (!persistAppData({ ...getSavedValues(), 'workout-saved-routines': next, 'workout-hidden-routine-ids': hidden, 'workout-deleted-routine': routine })) return
    setSavedRoutines(next); setHiddenRoutineIds(hidden); setDeletedRoutine(routine); setSelectedSavedRoutineId('')
    setRoutineShareMessage(`'${routine.name}' 루틴을 목록에서 삭제했습니다. 현재 운동과 일지는 유지됩니다.`)
  }
  const restoreDeletedRoutine = () => {
    if (!deletedRoutine) return
    const next = savedRoutines.some(item => item.id === deletedRoutine.id) ? savedRoutines : [deletedRoutine, ...savedRoutines]
    const hidden = hiddenRoutineIds.filter(id => id !== deletedRoutine.id)
    if (!persistAppData({ ...getSavedValues(), 'workout-saved-routines': next, 'workout-hidden-routine-ids': hidden, 'workout-deleted-routine': null })) return
    setSavedRoutines(next); setHiddenRoutineIds(hidden); setSelectedSavedRoutineId(deletedRoutine.id); setDeletedRoutine(null)
    setRoutineShareMessage('삭제한 루틴을 복원했습니다.')
  }
  const exportSelectedRoutine = async (downloadOnly = false) => {
    const routine = availableSavedRoutines.find((item) => item.id === selectedSavedRoutineId)
    if (!routine) return
    setRoutineShareMessage('')
    try {
      const file = new File([serializeRoutine(routine, shareRoutineMemos)], `workout-routine-${recordingDate()}.json`, { type: 'application/json' })
      if (!downloadOnly && navigator.canShare?.({ files: [file] }) && navigator.share) {
        await navigator.share({ files: [file] })
      } else {
        const url = URL.createObjectURL(file)
        const link = document.createElement('a')
        link.href = url; link.download = file.name; link.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 60000)
        setRoutineShareMessage('루틴 파일을 다운로드했습니다. 이 파일을 상대방에게 보내주세요.')
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      setRoutineShareMessage('공유를 열지 못했습니다. 파일로 저장한 뒤 보내주세요.')
    }
  }

  const importRoutineFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setRoutineImport(null)
    try {
      if (file.size > 1024 * 1024) throw new Error('1MB 이하의 루틴 파일을 선택해주세요.')
      setRoutineImport(parseRoutineFile(await file.text()))
      setRoutineShareMessage('내용을 확인하고 저장한 루틴에 추가해주세요.')
    } catch {
      setRoutineShareMessage('루틴 파일을 읽지 못했습니다. 일지 백업이 아닌 루틴 공유 파일을 선택해주세요.')
    }
  }

  const confirmRoutineImport = () => {
    if (!routineImport) return
    const id = `routine-import-${crypto.randomUUID()}`
    const next = addImportedRoutine(savedRoutines, routineImport, id)
    const nextTemplates = syncRoutineTemplates(templates, routineImport, formatDate(), () => crypto.randomUUID())
    // Import only into the routine library; applying to a WEEK remains a separate, confirmed action.
    if (!persistAppData({ 'workout-saved-routines': next, 'workout-main-templates': nextTemplates })) {
      setRoutineShareMessage('저장하지 못했습니다. 저장 공간을 확인하고 다시 시도해주세요.')
      return
    }
    setSavedRoutines(next)
    setTemplates(nextTemplates)
    setSelectedSavedRoutineId(id)
    setRoutineImport(null)
    setRoutineShareMessage(`'${routineImport.name}'을 추가했습니다. 적용할 WEEK를 선택한 뒤 위의 불러오기를 누르세요.`)
  }

  const reorderExerciseSlots = (sourceSlot: number, targetSlot: number) => {
    if (blockCompleted(applyToAllWeeks ? weeks : [selectedWeek], [selectedDay])) return
    if (sourceSlot === targetSlot) return
    const targetWeeks = applyToAllWeeks ? weeks : [selectedWeek]
    setExerciseOrders((current) => {
      const next = { ...current }
      targetWeeks.forEach((week) => {
        const orderKey = `${week}-${selectedDay}`
        const order = [...(current[orderKey] ?? workoutDays[selectedDay].exercises.map((_, index) => index))]
        const sourcePosition = order.indexOf(sourceSlot)
        const targetPosition = order.indexOf(targetSlot)
        if (sourcePosition < 0 || targetPosition < 0) return
        const [movedSlot] = order.splice(sourcePosition, 1)
        order.splice(targetPosition, 0, movedSlot)
        next[orderKey] = order
      })
      return next
    })
  }

  const moveExerciseToDay = (sourceDayIndex: number, sourceSlot: number, targetDayIndex: number, requestedTargetSlot?: number) => {
    if (blockCompleted(applyToAllWeeks ? weeks : [selectedWeek], [sourceDayIndex, targetDayIndex])) return
    if (sourceDayIndex === targetDayIndex) return

    const targetWeeks = applyToAllWeeks ? weeks : [selectedWeek]
    const moves: Array<{ week: string; sourceKey: string; targetKey: string; sourceName: string; muscle: string; targetSlot: number; sets: string; weight: string; unit: WeightUnit }> = []

    for (const week of targetWeeks) {
      const sourceKey = keyFor(week, sourceDayIndex, sourceSlot)
      const sourceName = names[sourceKey] ?? workoutDays[sourceDayIndex].exercises[sourceSlot].name
      if (!sourceName.trim()) continue

      const targetSlots = workoutDays[targetDayIndex].exercises.map((_, index) => index)
      const targetSlot = requestedTargetSlot !== undefined
        ? targetSlots.find((index) => index === requestedTargetSlot && !(names[keyFor(week, targetDayIndex, index)] ?? workoutDays[targetDayIndex].exercises[index].name).trim())
        : targetSlots.find((index) => {
        const key = keyFor(week, targetDayIndex, index)
        const currentName = names[key] ?? workoutDays[targetDayIndex].exercises[index].name
        return currentName.trim() === ''
      })

      if (targetSlot === undefined) {
        alert(`${workoutDays[targetDayIndex].title}에 빈 운동 칸이 부족합니다. 기존 운동은 변경하지 않았습니다.`)
        return
      }

      const settings = settingsFor(workoutDays[sourceDayIndex].exercises[sourceSlot], week, sourceDayIndex, sourceSlot)
      moves.push({
        week,
        sourceKey,
        targetKey: keyFor(week, targetDayIndex, targetSlot),
        sourceName,
        muscle: muscleFor(workoutDays[sourceDayIndex].exercises[sourceSlot], week, sourceDayIndex, sourceSlot),
        targetSlot,
        sets: settings.sets,
        weight: settings.weight,
        unit: settings.unit
      })
    }

    if (moves.length === 0) return

    const nextNames = { ...names }
    const nextExerciseMuscles = { ...exerciseMuscles }
    const nextOverrides = { ...overrides }
    const nextRirs = { ...rirs }
    const nextReps = { ...reps }
    const nextMemos = { ...memos }
    const nextCompleted = { ...completed }
    const nextOrders = { ...exerciseOrders }

    moves.forEach(({ week, sourceKey, targetKey, sourceName, muscle, targetSlot, sets, weight, unit }) => {
      nextNames[sourceKey] = ''
      nextNames[targetKey] = sourceName
      nextExerciseMuscles[sourceKey] = ''
      nextExerciseMuscles[targetKey] = muscle
      nextOverrides[targetKey] = { ...overrides[sourceKey], sets, weight, unit }
      nextOverrides[sourceKey] = { sets: '', weight: '', unit: 'kg' }
      nextReps[targetKey] = Array.isArray(reps[sourceKey]) ? [...reps[sourceKey]] : recordsFor(week, sourceDayIndex, sourceSlot)
      nextReps[sourceKey] = emptyReps()
      nextRirs[targetKey] = rirs[sourceKey] ?? emptyReps()
      delete nextRirs[sourceKey]
      nextMemos[targetKey] = memos[sourceKey] ?? ''
      nextMemos[sourceKey] = ''
      nextCompleted[targetKey] = !!completed[sourceKey]
      nextCompleted[sourceKey] = false

      const targetOrderKey = `${week}-${targetDayIndex}`
      const targetOrder = [...(nextOrders[targetOrderKey] ?? workoutDays[targetDayIndex].exercises.map((_, index) => index))]
      const currentNameForSlot = (slot: number) => {
        const key = keyFor(week, targetDayIndex, slot)
        return slot === targetSlot ? sourceName : (names[key] ?? workoutDays[targetDayIndex].exercises[slot].name)
      }
      const targetPosition = targetOrder.indexOf(targetSlot)
      if (targetPosition >= 0) targetOrder.splice(targetPosition, 1)
      const lastConfiguredPosition = targetOrder.reduce((last, slot, position) => currentNameForSlot(slot).trim() ? position : last, -1)
      targetOrder.splice(lastConfiguredPosition + 1, 0, targetSlot)
      nextOrders[targetOrderKey] = targetOrder
    })

    setNames(nextNames)
    setExerciseMuscles(nextExerciseMuscles)
    setOverrides(nextOverrides)
    setRirs(nextRirs); setReps(nextReps)
    setMemos(nextMemos)
    setCompleted(nextCompleted)
    setExerciseOrders(nextOrders)
  }

  const swapExercisesBetweenDays = (sourceDayIndex: number, sourceSlot: number, targetDayIndex: number, targetSlot: number) => {
    if (blockCompleted(applyToAllWeeks ? weeks : [selectedWeek], [sourceDayIndex, targetDayIndex])) return
    const targetWeeks = applyToAllWeeks ? weeks : [selectedWeek]
    const nextNames = { ...names }
    const nextExerciseMuscles = { ...exerciseMuscles }
    const nextOverrides = { ...overrides }
    const nextRirs = { ...rirs }
    const nextReps = { ...reps }
    const nextMemos = { ...memos }
    const nextCompleted = { ...completed }

    targetWeeks.forEach((week) => {
      const sourceKey = keyFor(week, sourceDayIndex, sourceSlot)
      const targetKey = keyFor(week, targetDayIndex, targetSlot)
      const sourceExercise = workoutDays[sourceDayIndex].exercises[sourceSlot]
      const targetExercise = workoutDays[targetDayIndex].exercises[targetSlot]
      const sourceName = names[sourceKey] ?? sourceExercise.name
      const targetName = names[targetKey] ?? targetExercise.name
      const sourceMuscle = muscleFor(sourceExercise, week, sourceDayIndex, sourceSlot)
      const targetMuscle = muscleFor(targetExercise, week, targetDayIndex, targetSlot)
      const sourceSettings = settingsFor(sourceExercise, week, sourceDayIndex, sourceSlot)
      const targetSettings = settingsFor(targetExercise, week, targetDayIndex, targetSlot)

      nextNames[sourceKey] = targetName
      nextNames[targetKey] = sourceName
      nextExerciseMuscles[sourceKey] = targetMuscle
      nextExerciseMuscles[targetKey] = sourceMuscle
      nextOverrides[sourceKey] = { ...targetSettings }
      nextOverrides[targetKey] = { ...sourceSettings }
      nextRirs[sourceKey] = rirs[targetKey] ?? emptyReps()
      nextRirs[targetKey] = rirs[sourceKey] ?? emptyReps()
      nextReps[sourceKey] = recordsFor(week, targetDayIndex, targetSlot)
      nextReps[targetKey] = recordsFor(week, sourceDayIndex, sourceSlot)
      nextMemos[sourceKey] = memos[targetKey] ?? ''
      nextMemos[targetKey] = memos[sourceKey] ?? ''
      nextCompleted[sourceKey] = !!completed[targetKey]
      nextCompleted[targetKey] = !!completed[sourceKey]
    })

    setNames(nextNames)
    setExerciseMuscles(nextExerciseMuscles)
    setOverrides(nextOverrides)
    setRirs(nextRirs); setReps(nextReps)
    setMemos(nextMemos)
    setCompleted(nextCompleted)
  }

  const swapWorkoutDays = (sourceDayIndex: number, targetDayIndex: number) => {
    if (blockCompleted(applyToAllWeeks ? weeks : [selectedWeek], [sourceDayIndex, targetDayIndex])) return
    if (sourceDayIndex === targetDayIndex || sourceDayIndex > 4 || targetDayIndex > 4) return

    const nextNames = { ...names }
    const nextExerciseMuscles = { ...exerciseMuscles }
    const nextOverrides = { ...overrides }
    const nextRirs = { ...rirs }
    const nextReps = { ...reps }
    const nextWeights = { ...setWeights }
    const nextHidden = { ...hiddenMemoFields }
    const nextMemos = { ...memos }
    const nextCompleted = { ...completed }
    const nextOrders = { ...exerciseOrders }

    weeks.forEach((week) => {
      workoutDays[sourceDayIndex].exercises.forEach((sourceExercise, slot) => {
        const targetExercise = workoutDays[targetDayIndex].exercises[slot]
        const sourceKey = keyFor(week, sourceDayIndex, slot)
        const targetKey = keyFor(week, targetDayIndex, slot)
        const sourceName = names[sourceKey] ?? sourceExercise.name
        const targetName = names[targetKey] ?? targetExercise.name
        const sourceMuscle = muscleFor(sourceExercise, week, sourceDayIndex, slot)
        const targetMuscle = muscleFor(targetExercise, week, targetDayIndex, slot)
        const sourceSettings = settingsFor(sourceExercise, week, sourceDayIndex, slot)
        const targetSettings = settingsFor(targetExercise, week, targetDayIndex, slot)

        nextNames[sourceKey] = targetName
        nextNames[targetKey] = sourceName
        nextExerciseMuscles[sourceKey] = targetMuscle
        nextExerciseMuscles[targetKey] = sourceMuscle
        nextOverrides[sourceKey] = { ...targetSettings }
        nextOverrides[targetKey] = { ...sourceSettings }
        nextRirs[sourceKey] = rirs[targetKey] ?? emptyReps()
      nextRirs[targetKey] = rirs[sourceKey] ?? emptyReps()
      nextReps[sourceKey] = recordsFor(week, targetDayIndex, slot)
        nextReps[targetKey] = recordsFor(week, sourceDayIndex, slot)
        nextWeights[sourceKey] = setWeightsFor(week, targetDayIndex, slot)
        nextWeights[targetKey] = setWeightsFor(week, sourceDayIndex, slot)
        nextHidden[sourceKey] = !!hiddenMemoFields[targetKey]
        nextHidden[targetKey] = !!hiddenMemoFields[sourceKey]
        nextMemos[sourceKey] = memos[targetKey] ?? ''
        nextMemos[targetKey] = memos[sourceKey] ?? ''
        nextCompleted[sourceKey] = !!completed[targetKey]
        nextCompleted[targetKey] = !!completed[sourceKey]
      })

      const sourceOrderKey = `${week}-${sourceDayIndex}`
      const targetOrderKey = `${week}-${targetDayIndex}`
      nextOrders[sourceOrderKey] = exerciseOrderFor(week, targetDayIndex)
      nextOrders[targetOrderKey] = exerciseOrderFor(week, sourceDayIndex)
    })

    const nextDayMuscles = { ...dayMuscles }
    const nextDayFocuses = { ...dayFocuses }
    nextDayMuscles[sourceDayIndex] = dayMuscles[targetDayIndex] ?? initialDayMuscles[targetDayIndex]
    nextDayMuscles[targetDayIndex] = dayMuscles[sourceDayIndex] ?? initialDayMuscles[sourceDayIndex]
    nextDayFocuses[sourceDayIndex] = dayFocuses[targetDayIndex] ?? initialDayFocuses[targetDayIndex]
    nextDayFocuses[targetDayIndex] = dayFocuses[sourceDayIndex] ?? initialDayFocuses[sourceDayIndex]

    setNames(nextNames)
    setExerciseMuscles(nextExerciseMuscles)
    setOverrides(nextOverrides)
    setRirs(nextRirs); setReps(nextReps)
    setSetWeights(nextWeights)
    setHiddenMemoFields(nextHidden)
    setMemos(nextMemos)
    setCompleted(nextCompleted)
    setExerciseOrders(nextOrders)
    setDayMuscles(nextDayMuscles)
    setDayFocuses(nextDayFocuses)
  }

  const handleWorkoutDayDragStart = (event: React.PointerEvent<HTMLElement>, sourceDayIndex: number) => {
    if (sourceDayIndex > 4) return
    event.preventDefault()
    event.stopPropagation()
    setDraggedWorkoutDayIndex(sourceDayIndex)

    const getTargetDay = (pointerEvent: PointerEvent) => {
      const tab = document.elementFromPoint(pointerEvent.clientX, pointerEvent.clientY)?.closest<HTMLElement>('.day-tabs [data-day-index]')
      const targetDay = Number(tab?.dataset.dayIndex)
      return Number.isInteger(targetDay) && targetDay <= 4 ? targetDay : null
    }
    const finishDrag = (pointerEvent: PointerEvent, shouldSwap: boolean) => {
      const targetDay = getTargetDay(pointerEvent)
      if (shouldSwap && targetDay !== null && targetDay !== sourceDayIndex) {
        swapWorkoutDays(sourceDayIndex, targetDay)
        setSelectedDay(targetDay)
      }
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerCancel)
      setDraggedWorkoutDayIndex(null)
      setDropTargetDay(null)
    }
    const handlePointerMove = (pointerEvent: PointerEvent) => setDropTargetDay(getTargetDay(pointerEvent))
    const handlePointerUp = (pointerEvent: PointerEvent) => finishDrag(pointerEvent, true)
    const handlePointerCancel = (pointerEvent: PointerEvent) => finishDrag(pointerEvent, false)

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerCancel)
  }

  const handleExerciseDragStart = (event: React.PointerEvent<HTMLButtonElement>, sourceSlot: number) => {
    event.preventDefault()
    setDraggedExerciseIndex(sourceSlot)
    setDraggedExerciseDayIndex(selectedDay)
    setDropTargetIndex(sourceSlot)

    const getTargetRow = (pointerEvent: PointerEvent) => {
      const row = document.elementFromPoint(pointerEvent.clientX, pointerEvent.clientY)?.closest<HTMLElement>('[data-exercise-index]')
      if (!row) return null
      const dayIndex = Number(row.dataset.dayIndex)
      const slot = Number(row.dataset.exerciseIndex)
      return Number.isInteger(dayIndex) && Number.isInteger(slot) ? { dayIndex, slot } : null
    }
    const getTargetDay = (pointerEvent: PointerEvent) => {
      const target = document.elementFromPoint(pointerEvent.clientX, pointerEvent.clientY)
      const dayElement = target?.closest<HTMLElement>('[data-day-index]')
      const targetDay = Number(dayElement?.dataset.dayIndex)
      return Number.isInteger(targetDay) ? targetDay : null
    }
    const isOverDayTab = (pointerEvent: PointerEvent) =>
      document.elementFromPoint(pointerEvent.clientX, pointerEvent.clientY)?.closest('.day-tabs [data-day-index]') !== null
    const finishDrag = (pointerEvent: PointerEvent, shouldReorder: boolean) => {
      const targetDay = getTargetDay(pointerEvent)
      const targetRow = getTargetRow(pointerEvent)
      if (shouldReorder && targetRow && targetRow.dayIndex !== selectedDay) {
        const targetExercise = workoutDays[targetRow.dayIndex].exercises[targetRow.slot]
        const targetKey = keyFor(selectedWeek, targetRow.dayIndex, targetRow.slot)
        const targetName = names[targetKey] ?? targetExercise.name
        if (targetName.trim()) swapExercisesBetweenDays(selectedDay, sourceSlot, targetRow.dayIndex, targetRow.slot)
        else moveExerciseToDay(selectedDay, sourceSlot, targetRow.dayIndex, targetRow.slot)
      } else if (shouldReorder && targetDay !== null && targetDay !== selectedDay) {
        moveExerciseToDay(selectedDay, sourceSlot, targetDay)
      } else if (shouldReorder && targetRow?.dayIndex === selectedDay) {
        reorderExerciseSlots(sourceSlot, targetRow.slot)
      }
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerCancel)
      setDraggedExerciseIndex(null)
      setDraggedExerciseDayIndex(null)
      setDropTargetIndex(null)
      setDropTargetDay(null)
    }
    const handlePointerMove = (pointerEvent: PointerEvent) => {
      const targetRow = getTargetRow(pointerEvent)
      setDropTargetIndex(targetRow?.slot ?? null)
      setDropTargetDay(getTargetDay(pointerEvent))
      if (isOverDayTab(pointerEvent)) {
        const targetDay = getTargetDay(pointerEvent)
        if (targetDay !== null && targetDay !== selectedDay) setSelectedDay(targetDay)
      }
    }
    const handlePointerUp = (pointerEvent: PointerEvent) => finishDrag(pointerEvent, true)
    const handlePointerCancel = (pointerEvent: PointerEvent) => finishDrag(pointerEvent, false)

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerCancel)
  }

  const handleExerciseDragKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, slot: number, position: number) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    const targetPosition = position + (event.key === 'ArrowUp' ? -1 : 1)
    const targetSlot = currentExerciseOrder[targetPosition]
    if (targetSlot === undefined || !displayName(day.exercises[targetSlot], targetSlot).trim()) return
    event.preventDefault()
    reorderExerciseSlots(slot, targetSlot)
  }

  const updateRep = (index: number, setIndex: number, value: string) => setReps((current) => { const next = [...(current[currentKey(index)] ?? emptyReps())]; next[setIndex] = value; return { ...current, [currentKey(index)]: next } })
  const protectManualInput = (index:number) => {
    const key=currentKey(index)
    setOverrides(old => old[key]?.editedByHand ? old : {...old,[key]:{...(old[key] ?? settingsFor(day.exercises[index],selectedWeek,selectedDay,index)),editedByHand:true}})
  }
  const updateSetWeight = (index: number, setIndex: number, value: string) => {
    const key = currentKey(index)
    protectManualInput(index)
    const nextWeights = setWeightsFor(selectedWeek, selectedDay, index)
    nextWeights[setIndex] = value
    setSetWeights((current) => ({ ...current, [key]: nextWeights }))
  }

  const selectTemplateExerciseForSlot = (key: string, muscle: string, templateExercise: TemplateExercise) => {
    if (completed[key]) return
    if (exerciseIdentity(names[key] ?? '') !== exerciseIdentity(templateExercise.name)) setMemos((current) => ({ ...current, [key]: '' }))
    setDraftSlot(null)
    setNames((current) => ({ ...current, [key]: templateExercise.name }))
    setExerciseMuscles((current) => ({ ...current, [key]: muscle }))
    setOverrides((current) => ({
      ...current,
      [key]: {
        sets: templateExercise.sets.toString(),
        weight: selectedWeek === 'W1' ? templateStartWeight(templateExercise) : '',
        unit: 'kg'
      }
    }))
    setActiveExercisePickerKey(null)
  }

  const deleteDayExercise = (index: number) => {
    if (completed[currentKey(index)]) return
    const key = currentKey(index)
    const exercise = day.exercises[index]
    const settings = settingsFor(exercise, selectedWeek, selectedDay, index)
    setExerciseUndoStack((current) => [...current, {
      week: selectedWeek,
      dayIndex: selectedDay,
      exerciseIndex: index,
      name: displayName(exercise, index),
      muscle: muscleFor(exercise, selectedWeek, selectedDay, index),
      settings,
      reps: recordsFor(selectedWeek, selectedDay, index), rirs: rirs[currentKey(index)] ?? emptyReps(),
      setWeights: setWeightsFor(selectedWeek, selectedDay, index),
      memo: memos[key] ?? '',
      memoHidden: !!hiddenMemoFields[key],
      completed: !!completed[key]
    }].slice(-20))
    setNames((prev) => ({ ...prev, [key]: '' }))
    setOverrides((prev) => ({ ...prev, [key]: { sets: '', weight: '', unit: 'kg' } }))
    setSetWeights((prev) => ({ ...prev, [key]: emptyReps() }))
    setRirs((prev) => ({ ...prev, [key]: emptyReps() }))
    setReps((prev) => ({ ...prev, [key]: emptyReps() }))
    setMemos((prev) => ({ ...prev, [key]: '' }))
    setHiddenMemoFields((prev) => ({ ...prev, [key]: false }))
    setCompleted((prev) => ({ ...prev, [key]: false }))
    setDraftSlot(null)
    setActiveExercisePickerKey(null)
  }

  const undoLastExerciseDelete = () => {
    if (blockCompleted([selectedWeek], [selectedDay])) return
    const snapshot = exerciseUndoStack[exerciseUndoStack.length - 1]
    if (!snapshot) return
    const key = keyFor(snapshot.week, snapshot.dayIndex, snapshot.exerciseIndex)
    setNames((current) => ({ ...current, [key]: snapshot.name }))
    setExerciseMuscles((current) => ({ ...current, [key]: snapshot.muscle }))
    setOverrides((current) => ({ ...current, [key]: { ...snapshot.settings } }))
    setRirs((current) => ({ ...current, [key]: snapshot.rirs }))
    setReps((current) => ({ ...current, [key]: [...snapshot.reps] }))
    setSetWeights((current) => ({ ...current, [key]: [...snapshot.setWeights] }))
    setMemos((current) => ({ ...current, [key]: snapshot.memo }))
    setHiddenMemoFields((current) => ({ ...current, [key]: snapshot.memoHidden }))
    setCompleted((current) => ({ ...current, [key]: snapshot.completed }))
    setSelectedWeek(snapshot.week)
    setSelectedDay(snapshot.dayIndex)
    setActiveView('workout')
    setExerciseUndoStack((current) => current.slice(0, -1))
  }

  const updateSetting = (exercise: Exercise, index: number, field: 'sets' | 'weight' | 'unit', value: string) => setOverrides((current) => {
    const currentSettings = settingsFor(exercise, selectedWeek, selectedDay, index)
    return {
      ...current,
      [currentKey(index)]: {
        ...currentSettings,
        [field]: field === 'sets' ? (value ? Math.max(1, Number(value) || 1).toString() : '') : value
      }
    }
  })

  const toggleSetCheck = (index: number, setIndex: number) => {
    const key = currentKey(index)
    if (completed[key]) return
    const defaults = settingsFor(day.exercises[index], selectedWeek, selectedDay, index)
    setOverrides(old => {
      const prior = old[key] ?? defaults
      const setChecks = [...(prior.setChecks ?? Array(5).fill(false))]
      setChecks[setIndex] = !setChecks[setIndex]
      return { ...old, [key]: { ...prior, setChecks } }
    })
  }

  const toggleComplete = (index: number) => setCompleted((current) => ({ ...current, [currentKey(index)]: !current[currentKey(index)] }))

  const saveInstagramImage = async () => {
    setImageExporting(true)
    setExportMessage('')
    try {
    const now = isRecordingDate(workoutDate) ? new Date(`${workoutDate}T12:00:00+09:00`) : new Date()
    const daysOfWeek = ['일', '월', '화', '수', '목', '금', '토']
    const daysOfWeekEng = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
    const formattedDate = `${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일 (${daysOfWeek[now.getDay()]})`
    const engDate = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')} ${daysOfWeekEng[now.getDay()]}`

    const activeExerciseSlots = currentExerciseOrder.filter((index) => displayName(day.exercises[index], index).trim() !== '')
    const displayExerciseSlots = activeExerciseSlots.length > 0 ? activeExerciseSlots : currentExerciseOrder.slice(0, 5)
    const displayExercises = displayExerciseSlots.map((index) => day.exercises[index])

    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) throw new Error('이미지를 만들 수 없습니다. 다시 시도해주세요.')

    const width = 1080
    const cardPadding = 60
    const headerHeight = 260
    const statBarHeight = 90
    const footerHeight = 80
    const rowGap = 12
    const totalRows = displayExercises.length

    const minContentHeight = headerHeight + statBarHeight + (totalRows * 102) + footerHeight + 80
    const height = Math.max(1350, minContentHeight)

    canvas.width = width
    canvas.height = height

    // Background - Dark luxury aesthetic
    context.fillStyle = '#171816'
    context.fillRect(0, 0, width, height)

    // Top Coral Accent Bar
    context.fillStyle = '#e85f48'
    context.fillRect(0, 0, width, 8)

    // Brand Eyebrow
    context.fillStyle = '#8a8b82'
    context.font = '800 16px "Trebuchet MS", sans-serif'
    context.fillText('LJH TRAINING LOG · WORKOUT REPORT', cardPadding, 55)

    // Date & Day of Week
    context.fillStyle = '#ffffff'
    context.font = '800 36px "Malgun Gothic", sans-serif'
    context.fillText(formattedDate, cardPadding, 105)

    // Session Title (Week / Day & Focus)
    context.fillStyle = '#e85f48'
    context.font = '800 48px "Malgun Gothic", sans-serif'
    context.fillText(`${selectedWeek} ${day.title} — ${currentFocus}`, cardPadding, 175)

    // Stat Summary Bar Box
    context.fillStyle = '#d3d5cd'
    context.font = '600 22px "Malgun Gothic", sans-serif'
    const nextDay = currentSessionTimes.start && currentSessionTimes.end && currentSessionTimes.end < currentSessionTimes.start ? ' (다음 날)' : ''
    context.fillText(`시작 ${currentSessionTimes.start || '미입력'}   ·   완료 ${currentSessionTimes.end || '미입력'}${nextDay}`, cardPadding, 215)

    const statY = 250
    const statBoxWidth = width - (cardPadding * 2)
    context.fillStyle = '#222420'
    if (typeof context.roundRect === 'function') {
      context.beginPath()
      context.roundRect(cardPadding, statY, statBoxWidth, statBarHeight, 10)
      context.fill()
    } else {
      context.fillRect(cardPadding, statY, statBoxWidth, statBarHeight)
    }
    context.strokeStyle = '#343630'
    context.lineWidth = 1
    context.stroke()

    // Stat Values
    const totalVol = displayExercises.reduce((sum, ex) => {
      const idx = day.exercises.indexOf(ex)
      return sum + volumeFor(ex, selectedWeek, selectedDay, idx)
    }, 0)

    const totalCompletedSets = displayExercises.reduce((sum, ex) => {
      const idx = day.exercises.indexOf(ex)
      const isDone = !!completed[currentKey(idx)]
      const sets = Number(settingsFor(ex, selectedWeek, selectedDay, idx).sets) || 0
      return sum + (isDone ? sets : 0)
    }, 0)

    const colWidth = statBoxWidth / 3
    const stats = [
      { label: '완료 운동', value: `${completedCount} / ${configuredCount}` },
      { label: '총 세션 볼륨', value: `${totalVol.toLocaleString()} kg` },
      { label: '달성 세트 수', value: `${totalCompletedSets} SETS` }
    ]

    stats.forEach((stat, i) => {
      const x = cardPadding + (i * colWidth) + 30
      context.fillStyle = '#8a8b82'
      context.font = '700 14px "Malgun Gothic", sans-serif'
      context.fillText(stat.label, x, statY + 35)

      context.fillStyle = '#ffffff'
      context.font = '800 22px "Malgun Gothic", sans-serif'
      context.fillText(stat.value, x, statY + 68)
    })

    // Exercises Cards
    let currentY = statY + statBarHeight + 40

    displayExercises.forEach((exercise) => {
      const idx = day.exercises.indexOf(exercise)
      const name = displayName(exercise, idx) || '운동 종목'
      const settings = settingsFor(exercise, selectedWeek, selectedDay, idx)
      const record = recordsFor(selectedWeek, selectedDay, idx)
      const vol = volumeFor(exercise, selectedWeek, selectedDay, idx)
      const isDone = !!completed[currentKey(idx)]

      const rowHeight = 90
      context.fillStyle = isDone ? '#252922' : '#222320'
      if (typeof context.roundRect === 'function') {
        context.beginPath()
        context.roundRect(cardPadding, currentY, statBoxWidth, rowHeight, 8)
        context.fill()
      } else {
        context.fillRect(cardPadding, currentY, statBoxWidth, rowHeight)
      }
      context.strokeStyle = isDone ? '#4a5b35' : '#2f312c'
      context.lineWidth = 1
      context.stroke()

      // Indicator circle
      const checkX = cardPadding + 20
      const checkY = currentY + (rowHeight / 2)
      context.fillStyle = isDone ? '#afd844' : '#4a4c45'
      context.beginPath()
      context.arc(checkX + 12, checkY, 14, 0, Math.PI * 2)
      context.fill()

      context.fillStyle = isDone ? '#171816' : '#ffffff'
      context.font = '800 14px sans-serif'
      context.textAlign = 'center'
      context.fillText(isDone ? '✓' : String(idx + 1).padStart(2, '0'), checkX + 12, checkY + 5)
      context.textAlign = 'left'

      // Name & details
      context.fillStyle = isDone ? '#ffffff' : '#e0e1dc'
      context.font = '800 20px "Malgun Gothic", sans-serif'
      context.fillText(name, cardPadding + 60, currentY + 34, 335)

      context.fillStyle = '#8a8b82'
      context.font = '600 13px "Malgun Gothic", sans-serif'
      context.fillText(`${muscleFor(exercise, selectedWeek, selectedDay, idx) || '일반'} · ${settings.sets || '-'}세트 @ ${settings.weight || '-'} ${settings.unit}`, cardPadding + 60, currentY + 56)

      const actualWeights = setWeightsFor(selectedWeek, selectedDay, idx)
      // Actual set weights and reps
      record.forEach((rep, setIndex) => {
        const x = cardPadding + 445 + setIndex * 62
        context.textAlign = 'center'
        context.fillStyle = '#aeb0a6'
        context.font = '700 14px "Trebuchet MS", sans-serif'
        context.fillText(`S${setIndex + 1}`, x, currentY + 22)
        context.fillStyle = '#ffffff'
        context.font = '700 18px "Trebuchet MS", sans-serif'
        context.font = '700 14px "Malgun Gothic", sans-serif'
        context.fillText(actualWeights[setIndex]?.trim() ? `${actualWeights[setIndex]}${settings.unit}` : '—', x, currentY + 44, 58)
        context.font = '700 17px "Malgun Gothic", sans-serif'
        context.fillText(rep.trim() ? `${rep}회` : '—', x, currentY + 68, 58)
      })
      context.textAlign = 'left'

      // Volume
      context.fillStyle = '#e85f48'
      context.font = '800 20px "Trebuchet MS", sans-serif'
      context.textAlign = 'right'
      context.fillText(`${vol.toLocaleString()} ${settings.unit}`, cardPadding + statBoxWidth - 20, currentY + 44)
      context.textAlign = 'left'

      currentY += rowHeight + rowGap
    })

    // Footer
    const footerY = height - 40
    context.fillStyle = '#4a4c45'
    context.fillRect(cardPadding, footerY - 25, statBoxWidth, 1)

    context.fillStyle = '#8a8b82'
    context.font = '700 14px "Trebuchet MS", sans-serif'
    context.fillText('INSTAGRAM @LJH_TRAINING_LOG', cardPadding, footerY)

    context.textAlign = 'right'
    context.fillText(engDate, cardPadding + statBoxWidth, footerY)
    context.textAlign = 'left'

    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
      (result) => result ? resolve(result) : reject(new Error('이미지를 만들지 못했습니다. 다시 시도해주세요.')), 'image/png'
    ))
    setExportFile(new File([blob], `INSTA-${selectedWeek}-${day.title}-${now.toISOString().slice(0, 10)}.png`, { type: 'image/png' }))
    } catch (error) {
      setExportMessage(error instanceof Error ? error.message : '이미지 저장을 준비하지 못했습니다.')
    } finally { setImageExporting(false) }
  }

  const repairedPull = useRef<DailyRecording[]>(null)
  const repairPull = useEffectEvent(() => {
    if (journalLoad.error) return

    if (!repaired) return
    const nextDaily = dailyRecordings.map(r=>r.id===repaired.id ? repaired : r)
    const nextRirs = {...rirs}, nextReps = {...reps}
    const nextHistory = history.map(h => {
      const prefix = 'daily-'+repaired.id+'-'
      if (!h.id.startsWith(prefix)) return h
      const ex = repaired.exercises.find(e=>e.name===h.name)
      if (!ex) return h
      const key = keyFor('W3',1,Number(h.id.slice(prefix.length)))
      if(completed[key] && names[key]===ex.name && overrides[key]?.coach?.name===ex.name &&
          !history.some(other=>other.id!==h.id && other.week===h.week && other.day===h.day && other.name===h.name)){
        nextReps[key] = fillTargets(reps[key],ex.reps,()=>true)
        nextRirs[key] = fillTargets(rirs[key],ex.rirs ?? [],()=>true)
      }
      return {...h,reps:fillTargets(h.reps,ex.reps,()=>true),rirs:fillTargets(h.rirs,ex.rirs ?? [],()=>true)}
    })
    if (!persistAppData({'workout-history':nextHistory,'workout-reps':nextReps,'workout-rirs':nextRirs}, nextDaily)) {
      setDailyManageMessage(saveError.current || '횟수·RIR 복구 저장 실패')
      return
    }
    setDailyRecordings(nextDaily)
    setHistory(nextHistory)
    setReps(nextReps)
    setRirs(nextRirs)
  })
  useEffect(()=>{
    if(!repaired || repairedPull.current===storedDaily) return
    repairedPull.current=storedDaily
    repairPull()
  },[storedDaily,repaired])

  const finishWorkout = () => {
    if (!configuredCount) return
    const now = new Date()
    const date = workoutDate
    if (!isRecordingDate(date)) {
      setDailyRecordMessage('올바른 운동 날짜를 선택해주세요.')
      return
    }
    const orderedIndices = currentExerciseOrder.filter((index) => displayName(day.exercises[index], index).trim())
    const nextRirs = { ...rirs }, nextReps = { ...reps }
    orderedIndices.forEach(index => {
      const key = currentKey(index)
      const settings = overrides[key]
      const goal = settings?.coach
      const same = goal && goal.name === displayName(day.exercises[index],index)
      const fallback = !goal ? memoTargets(memos[key]) : undefined
      const inPlan = (i:number) => i < Number(settings?.sets ?? fallback?.targets.length)
      nextReps[key] = fillTargets(recordsFor(selectedWeek,selectedDay,index),same ? goal.reps : fallback?.targets ?? [],inPlan)
      nextRirs[key] = fillTargets(rirs[key],same ? goal.rir : fallback?.effort ?? [],i=>inPlan(i) && Number(nextReps[key][i])>0)
    })
    const entry: DailyRecording = {
      id: crypto.randomUUID(), date, week: selectedWeek,
      day: day.title, focus: currentFocus, savedAt: now.toISOString(),
      exercises: orderedIndices.map((index) => ({
        name: displayName(day.exercises[index], index),
        unit: settingsFor(day.exercises[index], selectedWeek, selectedDay, index).unit,
        reps: nextReps[currentKey(index)], rirs: nextRirs[currentKey(index)],
        weights: setWeightsFor(selectedWeek, selectedDay, index),
        memo: memos[currentKey(index)] ?? '',
      })),
    }
    const nextDaily = upsertDailyRecording(dailyRecordings, entry)
    const nextCompleted = { ...completed }
    orderedIndices.forEach((index) => { nextCompleted[currentKey(index)] = true })
    const entries = orderedIndices.map((index) => {
      const settings = settingsFor(day.exercises[index], selectedWeek, selectedDay, index)
      return {
        id: `daily-${entry.id}-${index}`, name: displayName(day.exercises[index], index),
        date: recordingDateLabel(date), week: selectedWeek, day: day.title,
        sets: settings.sets, weight: settings.weight, unit: settings.unit,
        setWeights: setWeightsFor(selectedWeek, selectedDay, index),
        reps: nextReps[currentKey(index)], rirs: nextRirs[currentKey(index)],
        memo: memos[currentKey(index)] ?? '', completed: true,
      }
    })
    const nextHistory = [...entries, ...history.filter((item) => !item.id.startsWith(`daily-${entry.id}-`))]
    if (!persistAppData({ ...getSavedValues(), 'workout-reps': nextReps, 'workout-rirs': nextRirs, 'workout-completed': nextCompleted, 'workout-history': nextHistory }, nextDaily)) {
      setDailyRecordMessage(saveError.current || '기록을 저장하지 못했습니다.')
      return
    }
    setDailyRecordings(nextDaily)
    setReps(nextReps)
    setRirs(nextRirs)
    setHistory(nextHistory)
    setCompleted(nextCompleted)
    setHasSavedWorkout(true)
    setDailySelectedDate(date)
    setDailyRecordMessage(`${recordingDateLabel(date)} · ${day.title} 기록 저장됨`)
  }

  const saveDailyChanges = (nextDaily: DailyRecording[], nextHistory: HistoryEntry[]) => {
    if (!persistAppData({ ...getSavedValues(), 'workout-history': nextHistory }, nextDaily)) {
      setDailyManageMessage(saveError.current || '변경 내용을 저장하지 못했습니다.')
      return false
    }
    setDailyRecordings(nextDaily)
    setHistory(nextHistory)
    return true
  }

  const exportJournal = async () => {
    try {
      const raw = localStorage.getItem('workout-daily-recordings')
      const data = { version: 1, exportedAt: new Date().toISOString(), dailyRecordings,
        ...(journalLoad.error ? { unreadableOriginal: raw } : {}) }
      const file = new File([JSON.stringify(data, null, 2)], `workout-journal-${recordingDate()}.json`, { type: 'application/json' })
      if (navigator.canShare?.({ files: [file] }) && navigator.share) {
        await navigator.share({ files: [file] })
      } else {
        const url = URL.createObjectURL(file)
        const link = document.createElement('a')
        link.href = url; link.download = file.name; link.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 60000)
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) setDailyManageMessage('백업 파일을 열지 못했습니다. 다시 시도해주세요.')
    }
  }

  const importJournalFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('10MB 이하의 일지 백업 파일을 선택해주세요.')
      setJournalImport(parseJournalFile(await file.text()))
      setDailyManageMessage('아래 내용을 확인한 뒤 추가해주세요. 같은 ID의 기존 기록은 유지됩니다.')
    } catch (error) { setDailyManageMessage(error instanceof Error ? error.message : '백업 파일을 읽지 못했습니다.') }
  }

  const previewJournalBackup = () => {
    const backup = journalBackups(localStorage)[0]
    if (!backup) { setDailyManageMessage('이 저장 공간에는 자동 백업이 없습니다. 다른 브라우저나 홈 화면 앱의 데이터는 여기서 불러올 수 없습니다.'); return }
    setJournalImport(backup.records)
    setDailyManageMessage('최근 변경 전 백업입니다. 아래 기록을 확인한 뒤 추가해주세요.')
  }

  const confirmJournalImport = () => {
    if (!journalImport) return
    const existingIds = new Set(dailyRecordings.map((record) => record.id))
    const added = journalImport.filter((record) => !existingIds.has(record.id))
    const importedHistory: HistoryEntry[] = added.flatMap((record) => record.exercises.map((exercise, index) => ({
      id: `daily-${record.id}-${index}`, name: exercise.name, date: recordingDateLabel(record.date),
      week: record.week, day: record.day, sets: exercise.reps.filter((rep) => rep.trim()).length,
      weight: exercise.weights.find((weight) => weight.trim()) ?? '', setWeights: exercise.weights,
      reps: exercise.reps, rirs: exercise.rirs, unit: exercise.unit as WeightUnit, memo: exercise.memo, completed: true,
    })))
    if (!saveDailyChanges(mergeJournal(dailyRecordings, journalImport), [...importedHistory, ...history])) return
    setJournalImport(null)
    setDailyManageMessage(`${added.length}개 운동 기록을 추가했습니다.`)
  }

  const saveDailyDate = () => {
    if (!dailyEdit) return
    try {
      const nextDaily = changeDailyRecordingDate(dailyRecordings, dailyEdit.id, dailyEdit.date)
      const nextHistory = history.map((item) => item.id.startsWith(`daily-${dailyEdit.id}-`)
        ? { ...item, date: recordingDateLabel(dailyEdit.date) } : item)
      if (!saveDailyChanges(nextDaily, nextHistory)) return
      setDailySelectedDate(dailyEdit.date)
      setDailyManageMessage(`${recordingDateLabel(dailyEdit.date)}로 날짜를 변경했습니다.`)
      setDailyEdit(null)
    } catch (error) {
      setDailyManageMessage(error instanceof Error ? error.message : '날짜를 변경하지 못했습니다.')
    }
  }

  const deleteDailyRecording = (record: DailyRecording) => {
    const linkedHistory = history.filter((item) => item.id.startsWith(`daily-${record.id}-`))
    if (!saveDailyChanges(dailyRecordings.filter((item) => item.id !== record.id),
      history.filter((item) => !item.id.startsWith(`daily-${record.id}-`)))) return
    setDeletedDaily({ record, history: linkedHistory })
    if (dailyEdit?.id === record.id) setDailyEdit(null)
    setDailyManageMessage(`${recordingDateLabel(record.date)} · ${record.week} ${record.day} 기록을 삭제했습니다.`)
  }

  const undoDeleteDailyRecording = () => {
    if (!deletedDaily) return
    const { record, history: removedHistory } = deletedDaily
    if (dailyRecordings.some((item) => item.id === record.id)) {
      setDailyManageMessage('이미 복구된 기록입니다.')
      return
    }
    if (!saveDailyChanges(upsertDailyRecording(dailyRecordings, record), [...removedHistory, ...history])) return
    setDailySelectedDate(record.date)
    setDeletedDaily(null)
    setDailyManageMessage('삭제한 기록을 되돌렸습니다.')
  }

  const clearWorkoutCompletion = () => {
    setCompleted((current) => {
      const next = { ...current }
      configuredIndices.forEach((index) => { next[currentKey(index)] = false })
      return next
    })
    setDailyRecordMessage('완료 표시를 해제했습니다. Daily Recording 기록은 유지됩니다.')
  }

  const dailyDates = [...new Set(dailyRecordings.map((record) => record.date))].sort((a, b) => b.localeCompare(a))
  const dailyMonth = dailySelectedDate.slice(0, 7)
  const dailyCalendarDays = recordingCalendarDays(dailyMonth)
  const dailyCounts = recordingCountsByDate(dailyRecordings)
  const selectedDailyRecords = recordingsOnDate(dailyRecordings, dailySelectedDate)
  const monthWorkoutDays = dailyDates.filter((date) => date.startsWith(dailyMonth)).length
  const selectDailyDate = (date: string) => {
    if (!isRecordingDate(date)) return
    setDailySelectedDate(date)
    setDailyEdit(null)
    setDailyCopyMessage('')
    setDailyCopyFallback('')
  }
  const copyDailyRecordings = async (records: DailyRecording[], label: string) => {
    if (!records.length) return
    const text = formatDailyRecordings(records)
    setDailyCopyMessage('')
    setDailyCopyFallback('')
    try {
      await navigator.clipboard.writeText(text)
      setDailyCopyMessage(`${label} ${records.length}개 기록을 복사했습니다.`)
    } catch {
      setDailyCopyFallback(text)
      setDailyCopyMessage('자동 복사를 사용할 수 없습니다. 아래 텍스트를 길게 눌러 복사해주세요.')
    }
  }

  // --- Day Main Muscle Chip Toggle Handler ---
  const handleToggleDayMuscle = (muscleName: string) => {
    const currentList = dayMuscles[selectedDay] || []
    let nextList: string[] = []
    if (currentList.includes(muscleName)) {
      nextList = currentList.filter((m) => m !== muscleName)
    } else {
      nextList = [...currentList, muscleName]
    }

    const nextFocus = nextList.length > 0 ? nextList.join(' + ') : '자율 운동'

    setDayMuscles((prev) => ({ ...prev, [selectedDay]: nextList }))
    setDayFocuses((prev) => ({ ...prev, [selectedDay]: nextFocus }))
  }

  // --- Apply Selected Muscles to Exercises & Open Detail Template Modal ---
  const handleApplyDayPicker = () => {
    const currentList = dayMuscles[selectedDay] || []
    handleOpenApplyModal(currentList)

  }

  // --- Select Day Handler ---
  const handleSelectDay = (dayIndex: number) => {
    setDraftSlot(null)
    setSelectedDay(dayIndex)
    setShowDayPicker(true)
  }

  // --- Template Management Functions ---
  const activeTemplate = templates.find((t) => t.id === selectedTemplateId) || templates[0]

  const handleAddMuscleGroup = () => {
    const trimmed = newMuscleNameInput.trim()
    if (!trimmed) return
    if (templates.some((t) => t.name === trimmed)) {
      alert('이미 존재하는 부위명입니다.')
      return
    }
    const newTpl: MuscleTemplate = {
      id: `tpl-${Date.now()}`,
      name: trimmed,
      createdAt: formatDate(),
      updatedAt: formatDate(),
      exercises: []
    }
    setTemplates((current) => [...current, newTpl])
    setSelectedTemplateId(newTpl.id)
    setNewMuscleNameInput('')
    setShowAddMuscleModal(false)
  }

  const handleDeleteMuscleGroup = (tpl: MuscleTemplate) => {
    setTemplates((current) => current.filter((t) => t.id !== tpl.id))
    if (selectedTemplateId === tpl.id) {
      const remaining = templates.filter((t) => t.id !== tpl.id)
      setSelectedTemplateId(remaining[0]?.id || '')
    }
    setDeleteConfirmTemplate(null)
  }

  const handleAddExerciseToTemplate = (templateId: string) => {
    setTemplates((current) => current.map((tpl) => {
      if (tpl.id !== templateId) return tpl
      if (tpl.exercises.length >= 15) {
        alert('부위당 최대 15개 운동까지 등록 가능합니다.')
        return tpl
      }
      const newEx: TemplateExercise = {
        id: `ex-${Date.now()}`,
        name: '',
        sets: 4
      }
      return {
        ...tpl,
        updatedAt: formatDate(),
        exercises: [...tpl.exercises, newEx]
      }
    }))
  }

  const handleUpdateTemplateExercise = (templateId: string, exerciseId: string, field: 'name' | 'sets' | 'oneRm', value: string | number) => {
    setTemplates((current) => current.map((tpl) => {
      if (tpl.id !== templateId) return tpl
      return {
        ...tpl,
        updatedAt: formatDate(),
        exercises: tpl.exercises.map((ex) => {
          if (ex.id !== exerciseId) return ex
          return {
            ...ex,
            [field]: field === 'sets' ? Math.max(1, Number(value) || 1) : value
          }
        })
      }
    }))
  }

  const handleDeleteTemplateExercise = (templateId: string, exerciseId: string) => {
    setTemplates((current) => current.map((tpl) => {
      if (tpl.id !== templateId) return tpl
      return {
        ...tpl,
        updatedAt: formatDate(),
        exercises: tpl.exercises.filter((ex) => ex.id !== exerciseId)
      }
    }))
  }

  const handleReorderTemplateExercise = (templateId: string, index: number, direction: 'up' | 'down') => {
    setTemplates((current) => current.map((tpl) => {
      if (tpl.id !== templateId) return tpl
      const targetIndex = direction === 'up' ? index - 1 : index + 1
      if (targetIndex < 0 || targetIndex >= tpl.exercises.length) return tpl
      const nextEx = [...tpl.exercises]
      const temp = nextEx[index]
      nextEx[index] = nextEx[targetIndex]
      nextEx[targetIndex] = temp
      return {
        ...tpl,
        updatedAt: formatDate(),
        exercises: nextEx
      }
    }))
  }

  const handleSetTemplateExercisesIncluded = (include: boolean) => {
    if (!activeTemplate) return
    setTemplates((current) => current.map((template) => template.id !== activeTemplate.id ? template : {
      ...template,
      updatedAt: formatDate(),
      exercises: template.exercises.map((exercise) => ({ ...exercise, includeInWorkout: include }))
    }))
  }

  const handleToggleTemplateExerciseIncluded = (exerciseId: string) => {
    if (!activeTemplate) return
    setTemplates((current) => current.map((template) => template.id !== activeTemplate.id ? template : {
      ...template,
      updatedAt: formatDate(),
      exercises: template.exercises.map((exercise) => exercise.id !== exerciseId ? exercise : {
        ...exercise,
        includeInWorkout: exercise.includeInWorkout === false
      })
    }))
  }

  type ApplyExercise = { key: string; tplName: string; name: string; sets: number; oneRm?: string; sourceIndex?: number }
  const currentApplyExercises: ApplyExercise[] = currentExerciseOrder
    .filter((index) => displayName(day.exercises[index], index).trim())
    .map((index) => ({
      key: `current-${index}`, sourceIndex: index,
      tplName: muscleFor(day.exercises[index], selectedWeek, selectedDay, index),
      name: displayName(day.exercises[index], index),
      sets: Number(settingsFor(day.exercises[index], selectedWeek, selectedDay, index).sets) || 0,
    }))
  const candidateApplyExercises: ApplyExercise[] = [...currentApplyExercises]
  selectedApplyTemplateIds.forEach((tplId) => {
    const tpl = templates.find((item) => item.id === tplId)
    tpl?.exercises.filter((ex) => ex.name.trim() && ex.includeInWorkout !== false).forEach((ex) => {
      if (!candidateApplyExercises.some((item) => item.name.trim() === ex.name.trim())) {
        candidateApplyExercises.push({ key: `${tpl!.id}-${ex.id}-${ex.name}`, tplName: tpl!.name, name: ex.name, sets: ex.sets, oneRm: ex.oneRm })
      }
    })
  })
  const includedApplyExercises = candidateApplyExercises.filter((ex) => selectedApplyExerciseKeys[ex.key])

  const handleOpenApplyModal = (additionalMuscles: string[] = []) => {
    const muscles = new Set([...currentApplyExercises.map((ex) => ex.tplName), ...additionalMuscles])
    setSelectedApplyTemplateIds(templates.filter((tpl) => muscles.has(tpl.name)).map((tpl) => tpl.id))
    setSelectedApplyExerciseKeys(Object.fromEntries(currentApplyExercises.map((ex) => [ex.key, true])))
    setShowApplyModal(true)
  }

  const handleToggleApplyTemplate = (templateId: string) => {
    const isSelected = selectedApplyTemplateIds.includes(templateId)
    const template = templates.find((item) => item.id === templateId)
    if (!template) return
    setSelectedApplyTemplateIds((current) => isSelected ? current.filter((id) => id !== templateId) : [...current, templateId])
    setSelectedApplyExerciseKeys((current) => {
      const next = { ...current }
      currentApplyExercises.filter((ex) => ex.tplName === template.name).forEach((ex) => { next[ex.key] = !isSelected })
      template.exercises.filter((ex) => ex.name.trim() && ex.includeInWorkout !== false).forEach((ex) => {
        const existing = currentApplyExercises.find((item) => item.name.trim() === ex.name.trim())
        next[existing?.key ?? `${template.id}-${ex.id}-${ex.name}`] = !isSelected
      })
      return next
    })
  }

  const handleApplyTemplatesToDay = () => {
    if (blockCompleted(applyToAllWeeks ? weeks : [selectedWeek], [selectedDay])) return
    if (includedApplyExercises.length > 15) { alert('한 DAY에는 최대 15개 운동까지 설정할 수 있습니다.'); return }
    const targetWeeks = applyToAllWeeks ? weeks : [selectedWeek]
    const nextNames = { ...names }, nextMuscles = { ...exerciseMuscles }, nextOverrides = { ...overrides }
    const nextRirs = { ...rirs }
    const nextReps = { ...reps }, nextWeights = { ...setWeights }, nextMemos = { ...memos }
    const nextCompleted = { ...completed }, nextHidden = { ...hiddenMemoFields }, nextOrders = { ...exerciseOrders }
    targetWeeks.forEach((week) => {
      const previousNames = day.exercises.map((ex, index) => names[keyFor(week, selectedDay, index)] ?? ex.name)
      const slots = assignExerciseSlots(previousNames, includedApplyExercises.map((ex) => ex.name),
        includedApplyExercises.map((ex) => week === selectedWeek ? ex.sourceIndex : undefined))
      const selectedBySlot = new Map(slots.map((slot, index) => [slot, includedApplyExercises[index]]))
      day.exercises.forEach((baseExercise, slot) => {
        const key = keyFor(week, selectedDay, slot)
        const item = selectedBySlot.get(slot)
        const retained = !!item && previousNames[slot] === item.name
        nextNames[key] = item?.name ?? ''
        nextMuscles[key] = item?.tplName ?? ''
        const previousSettings = settingsFor(baseExercise, week, selectedDay, slot)
        nextOverrides[key] = item
          ? retained ? previousSettings : { sets: String(item.sets), weight: week === 'W1' ? templateStartWeight(item) : '', unit: 'kg' }
          : { sets: '', weight: '', unit: 'kg' }
        if (!retained) {
          delete nextRirs[key]; delete nextReps[key]; delete nextWeights[key]; delete nextMemos[key]; delete nextHidden[key]; delete nextCompleted[key]
        }
      })
      nextOrders[`${week}-${selectedDay}`] = [...slots, ...day.exercises.map((_, i) => i).filter((i) => !slots.includes(i))]
    })
    const muscles = [...new Set(includedApplyExercises.map((ex) => ex.tplName))]
    const nextDayMuscles = { ...dayMuscles, [selectedDay]: muscles }
    const nextFocuses = { ...dayFocuses, [selectedDay]: muscles.join(' + ') || '자율 운동' }
    if (!persistAppData({ ...getSavedValues(), 'workout-names': nextNames, 'workout-exercise-muscles': nextMuscles,
      'workout-overrides': nextOverrides, 'workout-reps': nextReps, 'workout-rirs': nextRirs, 'workout-set-weights': nextWeights,
      'workout-memos': nextMemos, 'workout-hidden-memos': nextHidden, 'workout-completed': nextCompleted,
      'workout-exercise-orders': nextOrders, 'workout-day-muscles': nextDayMuscles, 'workout-day-focuses': nextFocuses })) return
    setNames(nextNames); setExerciseMuscles(nextMuscles); setOverrides(nextOverrides)
    setRirs(nextRirs); setReps(nextReps); setSetWeights(nextWeights); setMemos(nextMemos); setHiddenMemoFields(nextHidden)
    setCompleted(nextCompleted); setExerciseOrders(nextOrders); setDayMuscles(nextDayMuscles); setDayFocuses(nextFocuses)
    setShowApplyModal(false); setShowDayPicker(false)
  }

  // Filter templates for search/chip bar in Template Setting
  const filteredTemplates = templates.filter((tpl) =>
    templateSearchFilter.trim() === '' || tpl.name.includes(templateSearchFilter) || tpl.exercises.some((e) => e.name.includes(templateSearchFilter))
  )

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-controls">
        <button type="button" className="brand-mark" aria-label="홈: 운동 기록 화면" onClick={() => setActiveView('workout')}>
          {appName}
        </button>
        <button type="button" className="brand-edit" aria-label="앱 이름 수정" onClick={() => { setNameDraft(appName); setBrandMessage('') }}>✎</button>
        </div>
        <div className="topbar-actions">
          <span className={`save-status ${saveStatus}`} role="status">
            {saveStatus === 'saved' ? '저장됨' : '저장 오류'}
            {lastSavedAt ? <time className="last-saved-time" dateTime={lastSavedAt} title="마지막 저장 성공 시각 (한국 시간)">
              {new Date(lastSavedAt).toLocaleString('sv-SE', { timeZone: 'Asia/Seoul', hour12: false }).split(' ').map((part, index) => <span key={index}>{part}</span>)}
            </time> : null}
          </span>
          <button type="button" className="save-data-button" onClick={saveAppData}>
            저장
          </button>
          <div className="topbar-meta"><span className="status-dot" /> 점심 운동 기록</div>
        </div>
      </header>
      {updateURL && <button type="button" className="save-data-button" onClick={()=>{
        if (persistAppData(getSavedValues())) window.location.replace(updateURL)
      }}>새 버전 적용 · 저장 후 다시 열기</button>}
      {nameDraft !== null ? <form className="settings-inline" aria-label="앱 이름 편집" onSubmit={(event) => { event.preventDefault(); saveBrandName() }}>
        <label>앱 이름<input autoFocus aria-label="앱 이름" maxLength={40} value={nameDraft} onChange={(event) => setNameDraft(event.target.value)} /></label>
        <button disabled={!nameDraft.trim()} type="submit">이름 저장</button>
        <button type="button" onClick={() => setNameDraft(null)}>취소</button>
      </form> : null}
      {brandMessage ? <p role="status">{brandMessage}</p> : null}

      <section className="intro">
        <div className="week-selector">
          <button
            className={activeView === 'template' ? 'template-active' : ''}
            onClick={() => setActiveView('template')}
          >
            MAIN WORKOUT SETTING
          </button>
          <button
            className={activeView === 'summary' ? 'total-active' : ''}
            onClick={() => setActiveView('summary')}
          >
            TOTAL SUMMARY
          </button>
          <button className={activeView === 'daily' ? 'total-active' : ''} onClick={() => setActiveView('daily')}>
            Daily Recording
          </button>
          <select
            aria-label="운동 주차 선택"
            style={activeView === 'workout' ? { gridColumn: '1 / 3' } : undefined}
            className={activeView === 'workout' ? 'week-select active' : 'week-select'}
            value={selectedWeek}
            onChange={(event) => { setDraftSlot(null); setSelectedWeek(event.target.value); setShowRoutineTools(false); setProgramDraft(null); setActiveView('workout') }}
          >
            {weeks.map((week) => <option key={week} value={week}>{week}</option>)}
          </select>
          {activeView === 'workout' && (
            <button type="button" aria-expanded={showRoutineTools} aria-controls="routine-tools"
              style={{height: 48, borderRadius: 6, gap: 6, fontSize: 13}}
              onClick={() => { setShowRoutineTools(!showRoutineTools); setProgramDraft(null) }}>
              루틴 관리 <span aria-hidden="true">{showRoutineTools ? '▴' : '▾'}</span>
            </button>
          )}
        </div>
      </section>

      {activeView !== 'workout' ? <section className="program-banner" aria-label="사용 중인 프로그램">
        <div><small>{selectedWeek} · 사용 중인 루틴</small>
          <strong>{currentProgram?.name ?? matchedRoutine?.name ?? '루틴 정보 미설정'}</strong>
          <p>{currentProgram ? `총 ${currentProgram.durationWeeks}주 · ${programWeek > currentProgram.durationWeeks ? '설정 기간 이후' : `현재 ${programWeek}주차`}` : matchedRoutine?.durationWeeks ? `총 ${matchedRoutine.durationWeeks}주 · 시작 주차를 설정해주세요` : '프로그램 이름과 기간을 설정해주세요'}</p>
          <small>루틴을 불러온 뒤 수정한 운동도 포함됩니다.</small>
        </div>
        <button onClick={() => setProgramDraft(currentProgram ?? { name: matchedRoutine?.name ?? '', durationWeeks: matchedRoutine?.durationWeeks ?? 12, startWeek: Number(selectedWeek.slice(1)) })}>루틴 정보 설정</button>
      </section> : null}
      {programDraft ? <form className="settings-inline" aria-label="프로그램 정보 편집" onSubmit={(event) => { event.preventDefault(); saveProgramInfo() }}>
        <label>루틴 이름<input maxLength={100} value={programDraft.name} onChange={(event) => setProgramDraft({ ...programDraft, name: event.target.value })} /></label>
        <label>전체 기간 (주)<input type="number" min={1} max={12} value={programDraft.durationWeeks} onChange={(event) => setProgramDraft({ ...programDraft, durationWeeks: Number(event.target.value) })} /></label>
        <label>시작 WEEK<select value={programDraft.startWeek} onChange={(event) => setProgramDraft({ ...programDraft, startWeek: Number(event.target.value) })}>{weeks.slice(0, Number(selectedWeek.slice(1))).map((week) => <option key={week} value={Number(week.slice(1))}>{week}</option>)}</select></label>
        <p>선택한 {selectedWeek}의 표시 정보를 저장합니다. 운동 계획과 기록은 그대로 유지됩니다.</p>
        <button type="submit" disabled={!validProgramDraft}>정보 저장</button>
        <button type="button" onClick={() => setProgramDraft(null)}>취소</button>
      </form> : null}

      {activeView === 'daily' ? (
        <section className="daily-recording" aria-label="Daily Recording">
          <div className="daily-recording-header">
            <div><p className="eyebrow">운동 일지</p><h2>Daily Recording</h2></div>
            <button aria-expanded={showDailyCopyOptions} aria-controls="daily-copy-options" onClick={() => setShowDailyCopyOptions((current) => !current)}>기록 복사</button>
            <button onClick={() => setActiveView('workout')}>운동 기록으로</button>
          </div>
          {showDailyCopyOptions ? <div className="daily-copy-options" id="daily-copy-options" role="group" aria-label="기록 복사 범위">
            <button disabled={!dailyRecordings.length} onClick={() => void copyDailyRecordings(dailyRecordings, '전체 기간')}>전체 복사 ({dailyRecordings.length}개)</button>
            <button disabled={!selectedDailyRecords.length} onClick={() => void copyDailyRecordings(selectedDailyRecords, recordingDateLabel(dailySelectedDate))}>선택 날짜 복사 ({selectedDailyRecords.length}개)</button>
            <p>선택 날짜: {recordingDateLabel(dailySelectedDate)} · 달력에서 복사할 날짜를 선택하세요.</p>
          </div> : null}
          <section className="daily-calendar" aria-label="운동 기록 달력">
            <div className="daily-calendar-nav">
              <button aria-label="이전 달" disabled={dailyMonth === '0001-01'} onClick={() => selectDailyDate(shiftRecordingMonth(dailySelectedDate, -1))}>‹</button>
              <label className="daily-month-picker">조회 월
                <input type="month" aria-label="달력 조회 월" min="0001-01" max="9999-12" value={dailyMonth} onChange={(event) => selectDailyDate(`${event.target.value}-01`)} />
              </label>
              <button aria-label="다음 달" disabled={dailyMonth === '9999-12'} onClick={() => selectDailyDate(shiftRecordingMonth(dailySelectedDate, 1))}>›</button>
              <button className="daily-today" onClick={() => selectDailyDate(recordingDate())}>오늘</button>
            </div>
            <div className="daily-calendar-summary">
              <p aria-live="polite">{Number(dailyMonth.slice(0, 4))}년 {Number(dailyMonth.slice(5))}월 · 운동한 날 <strong>{monthWorkoutDays}일</strong></p>
              <span><i aria-hidden="true" /> 운동 기록 있음</span>
            </div>
            <table className="daily-calendar-grid" aria-label={`${dailyMonth} 운동 달력`}>
              <thead><tr>{['일', '월', '화', '수', '목', '금', '토'].map((weekday) => <th scope="col" key={weekday}>{weekday}</th>)}</tr></thead>
              <tbody>{Array.from({ length: dailyCalendarDays.length / 7 }, (_, weekIndex) => (
                <tr key={weekIndex}>{dailyCalendarDays.slice(weekIndex * 7, weekIndex * 7 + 7).map((date, dayIndex) => {
                  const count = date ? dailyCounts.get(date) ?? 0 : 0
                  return <td key={date ?? `empty-${dayIndex}`}>
                    {date ? <button
                      className={`daily-calendar-day${count ? ' has-record' : ''}${date === dailySelectedDate ? ' selected' : ''}`}
                      aria-label={`${recordingDateLabel(date)} · ${count ? `운동 기록 ${count}개` : '운동 기록 없음'}`}
                      aria-pressed={date === dailySelectedDate}
                      aria-current={date === recordingDate() ? 'date' : undefined}
                      onClick={() => selectDailyDate(date)}
                    >
                      <span>{Number(date.slice(8))}</span>
                      <span className="daily-calendar-mark" aria-hidden="true">{count ? <><i />{count}개</> : '\u00a0'}</span>
                    </button> : null}
                  </td>
                })}</tr>
              ))}</tbody>
            </table>
          </section>
          <div className="journal-backup-actions">
            <button onClick={() => void exportJournal()} disabled={!dailyRecordings.length && !journalLoad.error}>일지 백업</button>
            <label>백업 불러오기<input type="file" accept=".json,application/json" onChange={(event) => void importJournalFile(event)} /></label>
            <button onClick={previewJournalBackup}>최근 자동 백업 확인</button>
          </div>
          {journalImport ? <div className="journal-import-preview">
            <h3>불러올 기록 확인 ({journalImport.length}개)</h3>
            <div>{journalImport.map((record) => <section key={record.id}>
              <strong>{recordingDateLabel(record.date)} · {record.week} {record.day}</strong>
              {record.exercises.map((exercise, index) => <p className="daily-exercise" key={index}>{formatDailyExercise(exercise, index)}</p>)}
            </section>)}</div>
            <button onClick={confirmJournalImport}>기존 기록에 추가</button>
            <button onClick={() => setJournalImport(null)}>취소</button>
          </div> : null}
          {dailyCopyMessage ? <p role="status">{dailyCopyMessage}</p> : null}
          {dailyCopyFallback ? <textarea className="daily-copy-fallback" aria-label="복사할 운동 기록" readOnly value={dailyCopyFallback} onFocus={(event) => event.currentTarget.select()} /> : null}
          {dailyManageMessage || deletedDaily ? <div className="daily-manage-status">
            <p role="status">{dailyManageMessage}</p>
            {deletedDaily ? <button onClick={undoDeleteDailyRecording}>최근 삭제 되돌리기</button> : null}
          </div> : null}
            <article className="daily-date" aria-label="선택한 날짜의 운동 기록">
              <div className="daily-date-heading">
                <h3>{recordingDateLabel(dailySelectedDate)} <small>· {selectedDailyRecords.length}개 기록</small></h3>
                <button disabled={!selectedDailyRecords.length} onClick={() => void copyDailyRecordings(selectedDailyRecords, recordingDateLabel(dailySelectedDate))}>이 날짜 복사</button>
              </div>
              {!selectedDailyRecords.length ? <p className="daily-empty">{dailyRecordings.length ? '이 날짜에는 저장된 운동 기록이 없습니다. 표시된 날짜를 눌러 기록을 확인하세요.' : '운동 완료를 누르면 달력에 표시되고, 날짜를 눌러 기록을 볼 수 있습니다.'}</p> : null}
              {selectedDailyRecords.map((record) => (
                <div className="daily-session" key={record.id}>
                  <div className="daily-session-header">
                    <p className="daily-session-title">{record.week} {record.day} · {record.focus}</p>
                    <div className="daily-session-actions">
                      <button aria-label={`${record.date} ${record.week} ${record.day} 기록 복사`} onClick={() => void copyDailyRecordings([record], `${recordingDateLabel(record.date)} · ${record.week} ${record.day}`)}>복사</button>
                      <button aria-label={`${record.date} ${record.week} ${record.day} 날짜 수정`} onClick={() => { setDailyEdit({ id: record.id, date: record.date }); setDailyManageMessage('') }}>날짜 수정</button>
                      <button className="daily-delete" aria-label={`${record.date} ${record.week} ${record.day} 기록 삭제`} onClick={() => deleteDailyRecording(record)}>삭제</button>
                    </div>
                  </div>
                  {dailyEdit?.id === record.id ? <div className="daily-date-editor">
                    <label>운동 날짜 수정<input type="date" value={dailyEdit.date} onChange={(event) => setDailyEdit({ id: record.id, date: event.target.value })} /></label>
                    <button onClick={saveDailyDate} disabled={!isRecordingDate(dailyEdit.date)}>날짜 저장</button>
                    <button onClick={() => setDailyEdit(null)}>취소</button>
                  </div> : null}
                  {record.exercises.map((exercise, index) => (
                    <DailySetGrid key={index} exercise={exercise} index={index} templates={templates} />
                  ))}
                  <div className="daily-comment">
                    {record.comment?.trim() ? <p className="saved-comment"><strong>Comment</strong>{'\n'}{record.comment}</p> : null}
                    {commentEdit?.id === record.id ? <form onSubmit={event => {
                      event.preventDefault()
                      const next = dailyRecordings.map(item => item.id === record.id ? { ...item, comment: commentEdit.text.trim() } : item)
                      if (saveDailyChanges(next, history)) { setCommentEdit(null); setDailyManageMessage('Comment를 저장했습니다.') }
                    }}>
                      <label>GPT Comment<textarea aria-label="GPT Comment" rows={5} maxLength={10000} value={commentEdit.text} onChange={event => setCommentEdit({ id: record.id, text: event.target.value })} placeholder="다음 운동 전에 볼 GPT 코멘트를 붙여넣으세요." /></label>
                      <button type="submit">Comment 저장</button><button type="button" onClick={() => setCommentEdit(null)}>취소</button>
                    </form> : <button aria-label={`${record.date} ${record.week} ${record.day} Comment 편집`} onClick={() => setCommentEdit({ id: record.id, text: record.comment ?? '' })}>{record.comment?.trim() ? 'Comment 수정' : '+ Comment'}</button>}
                  </div>
                </div>
              ))}
            </article>
        </section>
      ) : null}

      {/* --- VIEW 1: TEMPLATE SETTING VIEW --- */}
      {activeView === 'template' ? (
        <section className="template-setting-container">
          <div className="section-heading">
            <div>
              <p className="eyebrow">TEMPLATE MANAGEMENT</p>
              <h2>Main Workout Setting</h2>
            </div>
            <div className="template-header-actions">
              <button className="template-done-btn" onClick={() => setActiveView('workout')}>
                완료
              </button>
              <button className="add-muscle-btn" onClick={() => setShowAddMuscleModal(true)}>
                + 새로운 부위 추가
              </button>
            </div>
          </div>

          <div className="template-search-bar">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              placeholder="Main 운동 추가 하세요."
              value={templateSearchFilter}
              onChange={(e) => setTemplateSearchFilter(e.target.value)}
            />
          </div>

          <div className="muscle-chips-row">
            {filteredTemplates.map((tpl) => (
              <button
                key={tpl.id}
                className={`muscle-chip ${selectedTemplateId === tpl.id ? 'active' : ''}`}
                onClick={() => setSelectedTemplateId(tpl.id)}
              >
                {tpl.name}
              </button>
            ))}
          </div>

          {activeTemplate ? (
            <div className="template-editor-card">
              <div className="template-card-header">
                <div>
                  <h3>{activeTemplate.name} 템플릿</h3>
                  <p className="template-dates">
                    <span>생성일: {activeTemplate.createdAt}</span>
                    <span>수정일: {activeTemplate.updatedAt}</span>
                  </p>
                </div>
                <div className="template-card-actions">
                  <button
                    className="add-ex-btn"
                    disabled={activeTemplate.exercises.length >= 15}
                    onClick={() => handleAddExerciseToTemplate(activeTemplate.id)}
                  >
                    + 운동 추가 ({activeTemplate.exercises.length}/15)
                  </button>
                  <button
                    className="delete-tpl-btn"
                    onClick={() => setDeleteConfirmTemplate(activeTemplate)}
                  >
                    부위 삭제
                  </button>
                </div>
              </div>

              <div className="template-table-wrap">
                <table className="template-table">
                  <thead>
                    <tr>
                      <th style={{ width: '84px' }}>
                        <span className="template-selection-heading">선택</span>
                        <button
                          type="button"
                          className="template-select-all-btn"
                          onClick={() => handleSetTemplateExercisesIncluded(true)}
                        >
                          전체 선택
                        </button>
                      </th>
                      <th style={{ width: '60px' }}>순서</th>
                      <th style={{ width: '80px' }}>이동</th>
                      <th style={{ width: '120px' }}>1RM (kg)</th>
                      <th>운동명</th>
                          <th style={{ width: '190px' }}>목표 세트 / 히스토리</th>
                      <th style={{ width: '80px' }}>관리</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeTemplate.exercises.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="empty-row">
                          등록된 운동이 없습니다. '+ 운동 추가' 버튼을 눌러 운동을 등록하세요.
                        </td>
                      </tr>
                    ) : (
                      activeTemplate.exercises.map((ex, idx) => (
                        <tr key={ex.id}>
                          <td className="center-text">
                            <input
                              className="template-ex-select"
                              type="checkbox"
                              aria-label={`${ex.name || '이름 없는 운동'} 선택`}
                              checked={ex.includeInWorkout !== false}
                              onChange={() => handleToggleTemplateExerciseIncluded(ex.id)}
                            />
                          </td>
                          <td className="center-text">{idx + 1}.</td>
                          <td className="center-text">
                            <button
                              className="order-btn"
                              disabled={idx === 0}
                              onClick={() => handleReorderTemplateExercise(activeTemplate.id, idx, 'up')}
                            >
                              ▲
                            </button>
                            <button
                              className="order-btn"
                              disabled={idx === activeTemplate.exercises.length - 1}
                              onClick={() => handleReorderTemplateExercise(activeTemplate.id, idx, 'down')}
                            >
                              ▼
                            </button>
                          </td>
                          <td>
                            <input
                              className="template-onerm-input"
                              type="number"
                              min="0"
                              step="0.5"
                              inputMode="decimal"
                              aria-label={`${ex.name || '운동'} 1RM kg`}
                              placeholder="kg 입력"
                              value={ex.oneRm ?? ''}
                              onChange={(event) => handleUpdateTemplateExercise(activeTemplate.id, ex.id, 'oneRm', event.target.value)}
                            />
                            {estimatedStartWeightFromOneRm(ex.oneRm ?? '') ? (
                              <small className="template-onerm-hint">W1 시작 약 {estimatedStartWeightFromOneRm(ex.oneRm ?? '')}kg</small>
                            ) : null}
                          </td>
                          <td>
                            <input
                              className={`template-ex-name-input ${ex.name.trim() ? 'has-value' : ''}`}
                              type="text"
                              placeholder="운동명 입력 (예: 벤치프레스)"
                              value={ex.name}
                              onChange={(e) => handleUpdateTemplateExercise(activeTemplate.id, ex.id, 'name', e.target.value)}
                            />
                          </td>
                          <td>
                            <div className="sets-input-wrap">
                              <input
                                className="template-sets-input"
                                type="number"
                                min="1"
                                value={ex.sets}
                                onChange={(e) => handleUpdateTemplateExercise(activeTemplate.id, ex.id, 'sets', e.target.value)}
                              />
                              <span>세트</span>
                              <button
                                type="button"
                                className="template-history-btn"
                                disabled={!ex.name.trim()}
                                aria-label={`${ex.name || '운동'} 히스토리 그래프 보기`}
                                onClick={() => setHistoryExercise(ex.name.trim())}
                              >
                                그래프
                              </button>
                            </div>
                          </td>
                          <td className="center-text">
                            <button
                              className="delete-ex-row-btn"
                              onClick={() => handleDeleteTemplateExercise(activeTemplate.id, ex.id)}
                            >
                              삭제
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="template-guide-box">
                <p>💡 <strong>템플릿 사용 안내</strong></p>
                <ul>
                  <li>부위당 최대 15개 운동까지 등록할 수 있습니다.</li>
                  <li>운동명 왼쪽에 1RM(kg)을 입력하면 W1 시작 중량을 약 75%(8회 + 2 RIR 기준)로 계산합니다. 운동 기록 화면의 선택 부위 운동 반영에서 적용됩니다.</li>
                  <li>여기서 편집한 템플릿은 원본으로 안전하게 보존됩니다.</li>
                  <li>Day에서 템플릿을 불러오더라도, Day의 개별 수정이 원본 템플릿을 변경하지 않습니다.</li>
                </ul>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* --- VIEW 2: TOTAL SUMMARY VIEW --- */}
      {activeView === 'summary' ? (
        <section className="total-summary">
          <div className="section-heading">
            <div>
              <p className="eyebrow">VOLUME SHEET</p>
              <h2>TOTAL VOLUME SUMMARY</h2>
            </div>
            <span className="progress-label">W1 - W12</span>
          </div>
          <div className="summary-table-wrap">
            <table className="summary-table">
              <thead>
                <tr>
                  <th>WEEK</th>
                  {muscleGroups.map((muscle) => <th key={muscle}>{muscle}</th>)}
                  <th>TOTAL</th>
                </tr>
              </thead>
              <tbody>
                {totalSummary.map((values, index) => (
                  <tr key={weeks[index]}>
                    <th>{weeks[index]}</th>
                    {values.map((value, valueIndex) => (
                      <td key={muscleGroups[valueIndex]}>{value.toLocaleString()}</td>
                    ))}
                    <td className="row-total">{values.reduce((sum, value) => sum + value, 0).toLocaleString()}</td>
                  </tr>
                ))}
                <tr className="grand-total">
                  <th>TOTAL</th>
                  {summaryTotals.map((value, index) => (
                    <td key={muscleGroups[index]}>{value.toLocaleString()}</td>
                  ))}
                  <td>{summaryTotals.reduce((sum, value) => sum + value, 0).toLocaleString()}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="summary-note">각 주차 운동 기록의 중량 × 5세트 반복 합계를 부위별로 집계합니다.</p>
        </section>
      ) : null}

      {/* --- VIEW 3: WORKOUT LOG DAY VIEW --- */}
      {activeView === 'workout' ? (
        <>
          <section id="routine-tools" className="routine-toolbar" aria-label="주차 루틴 관리" style={showRoutineTools ? undefined : { display: 'none' }}>
            <div className="routine-toolbar-heading">
              <strong className="current-routine-name">{currentProgram?.name ?? matchedRoutine?.name ?? '새 루틴 작성'}</strong>
              <span>{currentProgram ? `${programWeek} / ${currentProgram.durationWeeks}주차` : `${selectedWeek} · 기간 미설정`} · 7일 · {savedWeekExerciseCount}종목</span>
              <button className="routine-info-edit" onClick={() => setProgramDraft(currentProgram ?? { name: matchedRoutine?.name ?? '', durationWeeks: matchedRoutine?.durationWeeks ?? 12, startWeek: Number(selectedWeek.slice(1)) })}>정보 수정</button>
            </div>
            <div className="new-program-controls">
              <button type="button" onClick={() => { setShowNewProgram(!showNewProgram); setProgramActionError('') }}>+ 새 프로그램</button>
            </div>
            {showNewProgram ? <form className="settings-inline" aria-label="새 프로그램 만들기" onSubmit={(event) => {
              event.preventDefault()
              changeProgramWorkspace(blankProgram(newProgramName, Number(newProgramDuration), weeks, workoutDays.map(day => day.exercises.length)))
            }}>
              <p>현재 프로그램 전체를 자동 보관하고, W1~W12의 운동·중량·횟수·메모·완료 표시를 비운 뒤 W1부터 시작합니다. Daily Recording, History, Main Workout Setting, 저장된 루틴은 유지됩니다.</p>
              <label>새 프로그램 이름<input maxLength={40} value={newProgramName} onChange={event => setNewProgramName(event.target.value)} required /></label>
              <label>새 프로그램 기간 (주)<input type="number" min={1} max={12} step={1} value={newProgramDuration} onChange={event => setNewProgramDuration(event.target.value)} required /></label>
              <button type="submit" disabled={!newProgramName.trim() || !Number.isInteger(Number(newProgramDuration)) || Number(newProgramDuration) < 1 || Number(newProgramDuration) > 12}>보관하고 새로 시작</button>
              <button type="button" onClick={() => setShowNewProgram(false)}>취소</button>
            </form> : null}
            {programArchives.length > 0 ? <details className="program-archives"><summary>이전 프로그램 보관함 ({programArchives.length})</summary>
              <p>운동 구성과 입력값을 복원합니다. 현재 작업도 자동 보관되며 운동 일지와 History는 유지됩니다.</p>
              <label>보관한 프로그램<select value={archiveId} onChange={event => setArchiveId(event.target.value)}><option value="">프로그램 선택</option>{[...programArchives].reverse().map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
              <button disabled={!archiveId} onClick={() => { const archive = programArchives.find(item => item.id === archiveId); if (archive) changeProgramWorkspace(archive.values) }}>선택 프로그램 복원</button>
            </details> : null}
            {programActionError ? <p role="alert">{programActionError}</p> : null}
            <div className="routine-target-controls">
              <details
                className="routine-week-picker"
                open={showRoutineWeekPicker}
                onToggle={(event) => setShowRoutineWeekPicker(event.currentTarget.open)}
              >
                <summary>적용 WEEK 선택 ({routineTargetWeeks.length})</summary>
                <div className="routine-week-menu">
                  <button
                    type="button"
                    className="routine-week-menu-close"
                    aria-label="WEEK 선택 닫기"
                    title="닫기"
                    onClick={() => setShowRoutineWeekPicker(false)}
                  >
                    ×
                  </button>
                  <div className="routine-week-menu-actions">
                    <button type="button" onClick={() => setRoutineTargetWeeks([...weeks])}>전체 선택</button>
                    <button type="button" onClick={() => setRoutineTargetWeeks([])}>선택 해제</button>
                    <button
                      type="button"
                      className="routine-apply-selected-btn"
                      disabled={routineTargetWeeks.length === 0}
                      onClick={copySelectedWeekToChosenWeeks}
                    >
                      선택 WEEK에 적용
                    </button>
                  </div>
                  <div className="routine-week-options">
                    {weeks.map((week) => (
                      <label key={week}>
                        <input
                          type="checkbox"
                          checked={routineTargetWeeks.includes(week)}
                          onChange={() => toggleRoutineTargetWeek(week)}
                        />
                        {week}
                      </label>
                    ))}
                  </div>
                </div>
              </details>
            </div>
            <form className="routine-save-form" onSubmit={(event) => { event.preventDefault(); saveCurrentRoutine() }}>
              <label className="routine-duration">전체 기간 (주)<input aria-label="저장할 루틴 전체 기간" type="number" min={1} max={12} value={routineDuration} onChange={(event) => setRoutineDuration(event.target.value)} /></label>
              <input
                aria-label="저장할 루틴 이름"
                type="text"
                maxLength={40}
                placeholder="저장할 루틴 이름"
                value={routineNameInput}
                onChange={(event) => setRoutineNameInput(event.target.value)}
              />
              <button type="submit" className="routine-save-btn" disabled={!routineNameInput.trim() || !Number.isInteger(Number(routineDuration)) || Number(routineDuration) < 1 || Number(routineDuration) > 12}>
                루틴 저장
              </button>
            </form>
            {deletedRoutine ? <button type="button" onClick={restoreDeletedRoutine}>최근 삭제한 루틴 되돌리기</button> : null}<div className="routine-load-controls">
              <select
                aria-label="저장한 루틴 선택"
                value={selectedSavedRoutineId}
                onChange={(event) => setSelectedSavedRoutineId(event.target.value)}
              >
                <option value="">저장한 루틴 선택</option>
                {availableSavedRoutines.map((routine) => {
                  const exerciseCount = routine.days.reduce((total, routineDay) => total + routineDay.exercises.filter((exercise) => exercise.name.trim()).length, 0)
                  return <option key={routine.id} value={routine.id}>{routine.name} · 7일 / {exerciseCount}종목 · {routine.createdAt}</option>
                })}
              </select>
              <button type="button" onClick={applySelectedSavedRoutine} disabled={!selectedSavedRoutineId}>불러오기</button>
              <button type="button" onClick={deleteSelectedSavedRoutine} aria-label="선택한 저장 루틴 삭제" disabled={!availableSavedRoutines.some((routine) => routine.id === selectedSavedRoutineId)}>삭제</button>
            </div>
            <div className="routine-share-controls">
              <button type="button" disabled={!selectedSavedRoutineId} onClick={() => void exportSelectedRoutine()}>선택 루틴 공유</button>
              <button type="button" disabled={!selectedSavedRoutineId} onClick={() => void exportSelectedRoutine(true)}>파일로 저장</button>
              <label>루틴 파일 가져오기<input type="file" accept=".json,application/json" aria-label="루틴 파일 가져오기" onChange={(event) => void importRoutineFile(event)} /></label>
              <label className="routine-memo-option"><input type="checkbox" checked={shareRoutineMemos} onChange={(event) => setShareRoutineMemos(event.target.checked)} />메모 포함하여 공유</label>
              <p>현재 WEEK를 이름을 붙여 루틴 저장한 뒤 공유하세요. 7일치 운동·순서·목표 세트·설정 중량이 포함됩니다. 메모는 선택 시 포함되며, 운동 일지는 제외됩니다.</p>
            </div>
            {routineShareMessage && <p className="routine-share-status" role="status">{routineShareMessage}</p>}
            {routineApplyPreview && <section className="routine-import-preview" role="region" aria-label="루틴 적용 확인">
              <h3>{routineApplyPreview.routine.name} → {routineApplyPreview.week}</h3>
              <label className="routine-duration">프로그램 전체 기간 (주)<input aria-label="불러올 프로그램 기간" type="number" min={1} max={12} value={routineApplyPreview.routine.durationWeeks ?? 12} onChange={(event) => setRoutineApplyPreview({ ...routineApplyPreview, routine: { ...routineApplyPreview.routine, durationWeeks: Number(event.target.value) } })} /></label>
              <p>해당 WEEK의 Day 1~7 운동 계획과 설정 중량을 바꿉니다. 반복수·완료 기록·Daily Recording은 유지하며, 루틴에 메모가 있으면 해당 운동 메모로 교체합니다. 다른 운동의 메모는 이어붙이지 않습니다. Main Workout Setting에는 없는 운동을 추가하고, 있는 운동은 세트 수만 맞춥니다.</p>
              <button type="button" disabled={!Number.isInteger(routineApplyPreview.routine.durationWeeks ?? 12) || (routineApplyPreview.routine.durationWeeks ?? 12) < 1 || (routineApplyPreview.routine.durationWeeks ?? 12) > 12} onClick={() => {
                if (blockCompleted([routineApplyPreview.week], workoutDays.map((_, index) => index))) return
                applyRoutineToWeeks(routineApplyPreview.routine, [routineApplyPreview.week])
                setRoutineShareMessage(`${routineApplyPreview.week}에 '${routineApplyPreview.routine.name}'을 적용했습니다.`)
                setRoutineApplyPreview(null)
              }}>이 WEEK에 적용</button>
              <button type="button" onClick={() => setRoutineApplyPreview(null)}>적용 취소</button>
            </section>}
            {routineImport && <section className="routine-import-preview" aria-label="가져올 루틴 확인">
              <h3>{routineImport.name} · 7일 루틴</h3>
              <div>{routineImport.days.map((routineDay, dayIndex) => <section key={dayIndex}>
                <h4>Day {dayIndex + 1} · {routineDay.focus || '자율 운동'}</h4>
                <ol>{routineDay.order.filter((index) => routineDay.exercises[index].name.trim()).map((index) => {
                  const exercise = routineDay.exercises[index]
                  return <li key={index}>{exercise.name} · {exercise.sets || '-'}세트 · 기준 {exercise.weight ? `${exercise.weight}${exercise.unit}` : '중량 미설정'}
                    {exercise.setWeights?.some((weight) => weight.trim()) && <span> · {exercise.setWeights.map((weight, setIndex) => `S${setIndex + 1} ${weight ? `${weight}${exercise.unit}` : '-'}`).join(', ')}</span>}
                    {exercise.memo && <p className="routine-exercise-memo">{exercise.memo}</p>}
                  </li>
                })}</ol>
              </section>)}</div>
              <p>저장한 루틴 목록에 추가됩니다. Main Workout Setting에도 없는 운동을 추가하고, 기존 운동은 세트 수만 변경합니다. 요일별 세트가 다르면 공통 설정에는 큰 값을 사용합니다. 현재 운동 계획에 적용하려면 추가 후 ‘불러오기’를 누르세요.</p>
              <button type="button" onClick={confirmRoutineImport}>저장한 루틴에 추가</button>
              <button type="button" onClick={() => { setRoutineImport(null); setRoutineShareMessage('') }}>취소</button>
            </section>}
          </section>
          <nav className="day-tabs">
            {workoutDays.map((workout, index) => (
              <button
                className={[
                  selectedDay === index ? 'active' : '',
                  dayIsCompleted(selectedWeek, index) ? 'day-complete' : '',
                  dropTargetDay === index && (
                    (draggedExerciseDayIndex !== null && draggedExerciseDayIndex !== index) ||
                    (draggedWorkoutDayIndex !== null && draggedWorkoutDayIndex !== index)
                  ) ? 'drag-over' : ''
                ].filter(Boolean).join(' ')}
                key={workout.title}
                data-day-index={index}
                title={index < 5 ? '손잡이를 드래그해 이 DAY와 루틴 및 기록을 교환' : '운동을 이 DAY로 드래그하여 이동'}
                onClick={() => handleSelectDay(index)}
              >
                {index < 5 ? <span className="day-drag-grip" aria-hidden="true" onPointerDown={(event) => handleWorkoutDayDragStart(event, index)} onClick={(event) => event.stopPropagation()}>⠿</span> : null}
                <span className="day-title">{workout.title}{dayIsCompleted(selectedWeek, index) && <span className="day-complete-badge" role="img" aria-label="완료">✓</span>}</span>
                <strong>{coachedFocus(index) || dayFocuses[index] || workout.focus}</strong>
              </button>
            ))}
          </nav>

          {/* Main muscle group picker */}
          {showDayPicker ? (
            <section className="day-main-picker-card">
              <div className="muscle-chips-row">
                {templates.map((tpl) => {
                  const isSelected = currentSelectedMuscles.includes(tpl.name)
                  return (
                    <button
                      key={tpl.id}
                      className={`muscle-chip ${isSelected ? 'active' : ''}`}
                      onClick={() => handleToggleDayMuscle(tpl.name)}
                    >
                      {tpl.name}
                    </button>
                  )
                })}
                <button type="button" className="day-picker-reflect-btn" onClick={handleApplyDayPicker}>
                  선택 부위 운동 반영
                </button>
                <label className="apply-all-weeks-checkbox-label">
                  <input
                    type="checkbox"
                    checked={applyToAllWeeks}
                    onChange={(e) => setApplyToAllWeeks(e.target.checked)}
                  />
                  <span>모든 WEEK에 적용</span>
                </label>
              </div>
            </section>
          ) : null}

          <section className="workout-layout">
            <div className="workout-main">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">{selectedWeek} / {day.title}</p>
                  <div className="focus-heading-row">
                    <h2>{currentFocus}</h2>
                    <span className="total-target-sets">TOTAL <strong>{totalTargetSets}</strong> SETS</span>
                    <div className="week-guidance" aria-label={`${selectedWeek} 주차 운동 가이드`}>
                      <strong>{selectedWeek} 가이드</strong>
                      <span>{weeklyGuidance[selectedWeek]}</span>
                    </div>
                  </div>
                </div>
                <div className="heading-right-group">
                  <button
                    type="button"
                    className="undo-exercise-btn"
                    onClick={undoLastExerciseDelete}
                    disabled={exerciseUndoStack.length === 0}
                    aria-label="최근 삭제한 운동 되돌리기"
                    title="최근 삭제한 운동과 기록 되돌리기"
                  >
                    ← 되돌리기
                  </button>
                  <span className="progress-label">{completedCount} / {configuredCount} 완료</span>
                  {completedCount > 0 ? <small>완료한 운동은 잠겨 있습니다. 체크를 해제하면 수정할 수 있습니다.</small> : null}
                </div>
              </div>

              <div className="exercise-list">
                {displayedExerciseOrder.map((index, position) => {
                  const exercise = day.exercises[index]
                  const key = currentKey(index)
                  const name = displayName(exercise, index)
                  const hasName = name.trim() !== ''
                  const locked = !!completed[key]
                  const settings = settingsFor(exercise, selectedWeek, selectedDay, index)
                  const goal = overrides[key]?.coach?.name === name ? overrides[key].coach : undefined
                  const record = recordsFor(selectedWeek, selectedDay, index)
                  const volume = volumeFor(exercise, selectedWeek, selectedDay, index)
                  const rowClassName = [
                    'exercise-row',
                    hasName ? 'has-exercise' : 'is-empty-slot',
                    completed[key] ? 'is-complete' : '',
                    draggedExerciseDayIndex === selectedDay && draggedExerciseIndex === index ? 'is-dragging' : '',
                    dropTargetDay === selectedDay && dropTargetIndex === index && !(draggedExerciseDayIndex === selectedDay && draggedExerciseIndex === index) ? 'is-drop-target' : ''
                  ].filter(Boolean).join(' ')
                  return (
                    <article className={rowClassName} data-day-index={selectedDay} data-exercise-index={index} data-has-exercise={hasName} key={key}>
                      <div className="exercise-row-controls">
                        <button
                          type="button"
                          className="drag-handle"
                          aria-label={`${position + 1}번 운동 순서 변경`}
                          title="드래그하여 위치 변경. 키보드에서는 위·아래 화살표를 사용하세요."
                          disabled={!hasName || locked}
                          onPointerDown={(event) => handleExerciseDragStart(event, index)}
                          onKeyDown={(event) => handleExerciseDragKeyDown(event, index, position)}
                        >
                          ⋮⋮
                        </button>
                        <button aria-label={`${name} ${locked ? '완료 해제' : '완료 표시'}`} className="check-button" onClick={() => toggleComplete(index)}>
                          {completed[key] ? '✓' : String(position + 1).padStart(2, '0')}
                        </button>
                      </div>

                      <div className="exercise-info">
                        <div className="exercise-title-line">
                          {(() => {
                            const pickerMuscle = exercisePickerMuscles[key] ?? exerciseMuscles[key] ?? (hasName ? muscleFor(exercise, selectedWeek, selectedDay, index) : templates[0]?.name) ?? ''
                            const query = name.trim().toLowerCase()
                            const suggestions = templates.find((template) => template.name === pickerMuscle)?.exercises
                              .filter((item) => item.name.trim() && (!query || item.name.toLowerCase().includes(query))) ?? []
                            return (
                              <div className="exercise-autocomplete" onBlur={(event) => {
                                if (!event.currentTarget.contains(event.relatedTarget)) {
                                  setActiveExercisePickerKey((current) => current === key ? null : current)
                                  setComposingExerciseKey(null)
                                }
                              }}>
                                {(!hasName || activeExercisePickerKey === key) && (
                                  <select disabled={locked} key="category" className="exercise-category-picker" aria-label="운동 부위 선택"
                                    value={pickerMuscle} onChange={(event) => {
                                      const muscle = event.target.value
                                      setExercisePickerMuscles((current) => ({ ...current, [key]: muscle }))
                                      setExerciseMuscles((current) => ({ ...current, [key]: muscle }))
                                      setActiveExercisePickerKey(key)
                                    }}>
                                    {templates.map((template) => <option key={template.id} value={template.name}>{template.name}</option>)}
                                  </select>
                                )}
                                <input disabled={locked} key="name" className="exercise-name-input" placeholder="운동 검색 또는 입력"
                                  aria-label={`${position + 1}번 운동 이름`} title={name} value={name}
                                  autoComplete="off" autoCorrect="off" spellCheck={false}
                                  onFocus={() => setActiveExercisePickerKey(key)}
                                  onCompositionStart={() => setComposingExerciseKey(key)}
                                  onCompositionEnd={() => setComposingExerciseKey(null)}
                                  onChange={(event) => {
                                    const value = event.target.value
                                    if (value.trim()) setDraftSlot(null)
                                    if (exerciseIdentity(name) !== exerciseIdentity(value)) {
                                      const oldMemo=memos[key] ?? ''
                                      const generated=[pullPlan,lowerPlan,pushBPlan,pullBPlan,pushAPlan,lower4Plan].flatMap(plan=>plan?.exercises ?? [])
                                        .find(ex=>ex.name===name && oldMemo.startsWith(ex.memo))
                                      const known=builtInCoachingRoutine.days.some(day=>day.exercises.some(ex=>ex.name===name && ex.memo && oldMemo===ex.memo))
                                      if(generated || known) setMemos(old=>({...old,[key]:generated ? oldMemo.slice(generated.memo.length).trim() : ''}))
                                      if(overrides[key]?.coach || overrides[key]?.setChecks) setOverrides(old=>({...old,[key]:{...old[key],coach:undefined,setChecks:undefined}}))
                                    }
                                    setNames((current) => ({ ...current, [key]: value }))
                                    setExerciseMuscles((current) => ({ ...current, [key]: pickerMuscle }))
                                  }}
                                />
                                {activeExercisePickerKey === key && composingExerciseKey !== key && query && suggestions.length > 0 ? (
                                  <div className="exercise-suggestion-list" role="listbox" aria-label={`${pickerMuscle} 운동 검색 결과`}>
                                    {suggestions.map((suggestion) => (
                                      <button type="button" role="option" aria-selected="false" key={suggestion.id}
                                        onPointerDown={(event) => event.preventDefault()}
                                        onClick={() => selectTemplateExerciseForSlot(key, pickerMuscle, suggestion)}>
                                        <span>{suggestion.name}</span><small>{suggestion.sets}세트</small>
                                      </button>
                                    ))}
                                  </div>
                                ) : null}
                              </div>
                            )
                          })()}
                          {name ? (
                            <button className="history-button" onClick={() => setHistoryExercise(name)}>
                              History
                            </button>
                          ) : null}
                          <button
                            type="button"
                            disabled={locked} className="slot-delete-btn"
                            title="이 운동 삭제"
                            onClick={() => deleteDayExercise(index)}
                          >
                            ✕
                          </button>
                        </div>
                        <span>{muscleFor(exercise, selectedWeek, selectedDay, index)}{exercise.note ? ` · ${exercise.note}` : ''}</span>
                      </div>

                      <label className="target editable-field">
                        <small>목표 세트</small>
                        <input disabled={locked}
                          type="number"
                          min="1"
                          placeholder="-"
                          value={settings.sets}
                          onChange={(event) => updateSetting(exercise, index, 'sets', event.target.value)}
                        />
                      </label>

                      <label className="target weight editable-field">
                        <small>기준 중량</small>
                        <div className="weight-input-wrap">
                          <input disabled={locked}
                            inputMode="decimal"
                            value={settings.weight}
                            placeholder="-"
                            onChange={(event) => updateSetting(exercise, index, 'weight', event.target.value)}
                          />
                          <span className="weight-unit-label">{settings.unit}</span>
                        </div>
                      </label>

                      <div className="reps-input">
                        <div className="reps-header-line">
                          <small>중량 / Reps Record</small>
                          <button type="button" disabled={locked} className="unit-toggle-btn" aria-label={`${name || '운동'} 무게 단위 변경 (현재 ${settings.unit})`} title="눌러서 kg / lb / 칸 / 장 / 표시 선택"
                            onClick={() => {
                              const units: WeightUnit[] = ['kg', 'lb', '칸', '장', '표시']
                              updateSetting(exercise, index, 'unit', units[(units.indexOf(settings.unit) + 1) % units.length])
                            }}>{settings.unit} ↻</button>
                        </div>
                        <div className="set-record-grid">
                          {record.map((value, setIndex) => {
                            const checked = !!settings.setChecks?.[setIndex] || (locked && Number(value) > 0)
                            return <div className="set-record-column" key={setIndex}>
                              <button type="button" className="set-check" disabled={locked || !hasName}
                                aria-label={`${name} ${setIndex + 1}세트 완료`} aria-pressed={checked}
                                onClick={() => toggleSetCheck(index, setIndex)}>
                                <span aria-hidden="true">{checked ? '✓' : setIndex + 1}</span>
                              </button>
                              <input disabled={locked}
                                className="set-weight-input"
                                aria-label={`${name} S${setIndex + 1} 중량`}
                                inputMode="decimal"
                                placeholder={settings.unit}
                                value={setWeightsFor(selectedWeek, selectedDay, index)[setIndex]}
                                onChange={(event) => updateSetWeight(index, setIndex, event.target.value)}
                              />
                              <input disabled={locked}
                                className="set-rep-input"
                                aria-label={`${name} S${setIndex + 1} 반복 수`}
                                placeholder={goal?.reps[setIndex] ?? `S${setIndex + 1}`}
                                value={value}
                                onChange={(event) => updateRep(index, setIndex, event.target.value)}
                              />
                              <input disabled={locked} className="set-rir-input" inputMode="decimal" placeholder={goal?.rir[setIndex] ?? "RIR"}
                                aria-label={`${name} S${setIndex + 1} RIR`} value={rirs[key]?.[setIndex] ?? ''}
                                onChange={event => {
                                  const value = event.target.value.replace(',', '.')
                                  if (value && !/^\d{1,2}(?:\.\d)?$/.test(value) && !/^\d{1,2}\.$/.test(value)) return
                                  setRirs(current => {
                                    const next = [...(current[key] ?? emptyReps())]
                                    next[setIndex] = value
                                    return { ...current, [key]: next }
                                  })
                                }} />
                            </div>
                          })}
                        </div>
                      </div>

                      <div className="volume-cell">
                        <small>볼륨</small>
                        <strong>{volume.toLocaleString()}<b> {settings.unit}</b></strong>
                      </div>

                      {hiddenMemoFields[key] ? (
                        <button
                          type="button"
                          disabled={locked} className="restore-memo-btn"
                          aria-label={`${name || '운동'} 메모 추가`}
                          onClick={() => setHiddenMemoFields((current) => ({ ...current, [key]: false }))}
                        >
                          + Memo
                        </button>
                      ) : (
                        <label className="memo-field">
                          <span className="memo-field-heading">
                            <button
                              type="button"
                              disabled={locked} className="remove-memo-btn"
                              aria-label={`${name || '운동'} 메모 항목 제거`}
                              title="메모 항목 제거"
                              onClick={() => {
                                setMemos((current) => ({ ...current, [key]: '' }))
                                setHiddenMemoFields((current) => ({ ...current, [key]: true }))
                              }}
                            >
                              −
                            </button>
                            <small>Memo</small>
                          </span>
                          <input disabled={locked}
                            placeholder="특이 사항"
                            value={memos[key] ?? ''}
                            onChange={(event) => { protectManualInput(index); const text=event.target.value; setMemos(current => ({ ...current, [key]: text })) }}
                          />
                        </label>
                      )}
                    </article>
                  )
                })}
                {!hasDraft && emptyExerciseIndices.length > 0 ? (
                  <button type="button" className="add-empty-exercise-btn" onClick={() => setDraftSlot(currentKey(emptyExerciseIndices[0]))}>
                    + 빈 운동 칸 추가
                  </button>
                ) : null}
              </div>
            </div>

            <aside className="summary-panel">
              <div className="workout-date-picker">
                <label>운동 날짜<input type="date" value={workoutDate} onChange={(event) => { setWorkoutDate(event.target.value); setDailyRecordMessage('') }} /></label>
                <button type="button" onClick={() => { setWorkoutDate(recordingDate()); setDailyRecordMessage('') }}>오늘</button>
                <p>{isRecordingDate(workoutDate) ? `${recordingDateLabel(workoutDate)} 기록으로 저장됩니다.` : '운동한 날짜를 선택해주세요.'}</p>
              </div>
              <button className="finish-button" disabled={!configuredCount} onClick={finishWorkout}>
                운동 완료 · 기록 저장 <span>→</span>
              </button>
              {dailyRecordMessage || hasSavedWorkout ? <div className="workout-save-result">
                {dailyRecordMessage ? <p className="daily-save-status" role="status">{dailyRecordMessage}</p> : null}
                {hasSavedWorkout ? <button type="button" className="open-daily-recording" onClick={() => { setActiveView('daily'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Daily Recording에서 보기 →</button> : null}
              </div> : null}
              {completedCount > 0 ? <button className="clear-unused-btn" onClick={clearWorkoutCompletion}>운동 완료 표시 해제</button> : null}
              <div className="session-time-inputs" role="group" aria-label="이미지에 표시할 운동 시간">
                <label>시작 시간<input type="time" aria-label="운동 시작 시간" value={currentSessionTimes.start} onChange={(event) => setSessionTime('start', event.target.value)} /></label>
                <label>완료 시간<input type="time" aria-label="운동 완료 시간" value={currentSessionTimes.end} onChange={(event) => setSessionTime('end', event.target.value)} /></label>
                <small>입력한 시간이 저장 이미지에 표시됩니다. 완료 시간이 시작보다 빠르면 다음 날로 표시합니다.</small>
              </div>
              <button className="save-insta-btn" disabled={imageExporting} onClick={() => void saveInstagramImage()}>
                {imageExporting ? '이미지 준비 중…' : '📸 이미지 저장하기'} <span>↓</span>
              </button>
              {!exportFile && exportMessage ? <p role="status">{exportMessage}</p> : null}
            </aside>
          </section>
        </>
      ) : null}

      <footer>
        <span>LJH TRAINING LOG · v1.0.53</span>
        <span>입력 내용은 이 브라우저에 자동 저장됩니다.</span>
      </footer>

      {/* --- MODAL 1: EXERCISE HISTORY MODAL --- */}
      {historyExercise ? (
        <div className="history-backdrop" onClick={() => setHistoryExercise(null)}>
          <section className="history-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <button className="history-close" onClick={() => setHistoryExercise(null)}>×</button>
            <div className="history-modal-head">
              <p className="eyebrow">EXERCISE HISTORY</p>
              <h2>{historyExercise}</h2>
              <div className="history-tabs">
                <strong>History</strong>
              </div>
            </div>
            {allExerciseOccurrences.length === 0 ? (
              <p className="history-empty">
                아직 저장된 이전 기록이 없습니다.<br />
                운동 완료 처리 후 기록이 여기에 표시됩니다.
              </p>
            ) : (
              <>
                <section className="history-chart-section" aria-label="주차별 세트와 중량 그래프">
                  <div className="history-chart-legend">
                    <span><i className="history-chart-weight-key" /> 중량</span>
                    <span><i className="history-chart-sets-key" /> 세트</span>
                    <span><i className="history-chart-volume-key" /> 볼륨</span>
                  </div>
                  <div className="history-chart-scroll">
                    <div className="history-chart-grid">
                      {historyChartData.map((item) => (
                        <div className={`history-chart-week ${item.entry ? 'has-record' : ''}`} key={item.week}>
                          <div className="history-chart-values">
                            <span>{item.entry && item.weight ? `${item.weight}${item.entry.unit || 'kg'}` : '-'}</span>
                            <span>{item.entry ? `${item.sets}세트` : '-'}</span>
                            <span>{item.volume ? `${item.volume.toLocaleString()}kg` : '-'}</span>
                          </div>
                          <div className="history-chart-bars">
                            <i
                              className="history-chart-weight-bar"
                              style={{ height: `${item.weight ? Math.max(5, item.weight / maxHistoryWeight * 100) : 0}%` }}
                            />
                            <i
                              className="history-chart-sets-bar"
                              style={{ height: `${item.sets ? Math.max(5, item.sets / maxHistorySets * 100) : 0}%` }}
                            />
                            <i
                              className="history-chart-volume-bar"
                              style={{ height: `${item.volume ? Math.max(5, item.volume / maxHistoryVolume * 100) : 0}%` }}
                            />
                          </div>
                          <strong>{item.week}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
                <div className="history-list">
                  {allExerciseOccurrences.map((entry) => (
                    <article className={`history-card ${entry.completed ? '' : 'history-card-pending'}`} key={entry.id}>
                      <div className="history-card-top">
                        <strong>{entry.week} {entry.day}</strong>
                        <span>{entry.completed ? entry.date || '완료' : '미완료'}</span>
                      </div>
                      <div className="history-meta">
                        <span>목표 세트 <strong>{entry.sets || '-'}</strong></span>
                        <span>중량 <strong>{entry.completed ? entry.weight ? `${entry.weight} ${entry.unit || 'kg'}` : '-' : '완료 후 기록'}</strong></span>
                        {entry.completed ? <span>총 볼륨 <strong>{historyVolumeFor(entry).toLocaleString()} {entry.unit || 'kg'}</strong></span> : null}
                      </div>
                      <div className="history-labels">
                        <span>세트</span>
                        <span>중량</span>
                        <span>반복</span><span>RIR</span>
                      </div>
                      {(entry.completed ? entry.reps : []).map((rep, index) => (
                        <div className="history-set" key={index}>
                          <span>{index + 1}</span>
                          <strong>{entry.setWeights?.[index] ? `${entry.setWeights[index]} ${entry.unit || 'kg'}` : entry.weight ? `${entry.weight} ${entry.unit || 'kg'}` : '-'}</strong>
                          <span>{rep ? `${rep}회` : '-'}</span><span>{entry.rirs?.[index] || '-'}</span>
                        </div>
                      ))}
                      {entry.memo?.trim() ? <div className="history-memo"><strong>Memo</strong><p>{entry.memo}</p></div> : null}
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      ) : null}

      {/* --- MODAL 2: APPLY TEMPLATES MODAL --- */}
      {showApplyModal ? (
        <div className="history-backdrop" onClick={() => setShowApplyModal(false)}>
          <section className="history-modal template-apply-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <button className="history-close" onClick={() => setShowApplyModal(false)}>×</button>
            <div className="history-modal-head">
              <p className="eyebrow">TEMPLATE LOADER</p>
              <h2>{day.title} 운동 설정</h2>
            </div>
            <div className="apply-modal-body">
              <p className="apply-desc">
                <strong>{selectedWeek} / {day.title}</strong>에 저장된 운동이 체크되어 있습니다.<br />
                선택을 변경하고 저장하면 이 DAY의 운동 목록에 반영됩니다. 최대 15개까지 설정할 수 있습니다.
              </p>

              <div className="template-checkbox-grid">
                {templates.map((tpl) => (
                  <label key={tpl.id} className={`tpl-checkbox-card ${selectedApplyTemplateIds.includes(tpl.id) ? 'checked' : ''}`}>
                    <input
                      type="checkbox"
                      checked={selectedApplyTemplateIds.includes(tpl.id)}
                      onChange={() => handleToggleApplyTemplate(tpl.id)}
                    />
                    <div className="tpl-card-info">
                      <strong>{tpl.name}</strong>
                      <span>({tpl.exercises.filter((e) => e.name.trim()).length}개 운동)</span>
                    </div>
                  </label>
                ))}
              </div>

              <div className="apply-preview-box">
                <div className="preview-box-header">
                  <p className="eyebrow">
                    DAY에 설정할 운동 ({includedApplyExercises.length}개 선택됨)
                  </p>
                  {candidateApplyExercises.length > 0 && (
                    <button
                      type="button"
                      className="preview-reset-btn"
                      onClick={() => {
                        const selectAll = includedApplyExercises.length !== candidateApplyExercises.length
                        setSelectedApplyExerciseKeys(Object.fromEntries(candidateApplyExercises.map((exercise) => [exercise.key, selectAll])))
                      }}
                    >
                      {includedApplyExercises.length === candidateApplyExercises.length ? '전체 해제' : '전체 선택'}
                    </button>
                  )}
                </div>

                {candidateApplyExercises.length === 0 ? (
                  <p className="preview-empty">선택된 템플릿이 없습니다. 위에서 부위를 선택하세요.</p>
                ) : (
                  <div className="preview-items-grid">
                    {candidateApplyExercises.map((ex) => {
                      const isSelected = !!selectedApplyExerciseKeys[ex.key]
                      const activeIndex = includedApplyExercises.findIndex((item) => item.key === ex.key)

                      return (
                        <div
                          key={ex.key}
                          className={`preview-item-card ${isSelected ? 'included' : 'excluded'}`}
                        >
                          <label className="preview-item-label">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {
                                setSelectedApplyExerciseKeys((prev) => ({
                                  ...prev,
                                  [ex.key]: !prev[ex.key]
                                }))
                              }}
                            />
                            <span className="preview-ex-num">
                              {isSelected ? `${activeIndex + 1}.` : '•'}
                            </span>
                            <span className="preview-tpl-tag">[{ex.tplName}]</span>
                            <strong className="preview-ex-name">{ex.name}</strong>
                            <span className="preview-ex-sets">({ex.sets}세트)</span>
                          </label>

                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="modal-btn-row">
                <button className="apply-action-btn" onClick={handleApplyTemplatesToDay}>
                  DAY 운동 저장
                </button>
                <button className="cancel-action-btn" onClick={() => setShowApplyModal(false)}>
                  취소
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {/* --- MODAL 3: ADD MUSCLE GROUP MODAL --- */}
      {showAddMuscleModal ? (
        <div className="history-backdrop" onClick={() => setShowAddMuscleModal(false)}>
          <section className="history-modal small-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <button className="history-close" onClick={() => setShowAddMuscleModal(false)}>×</button>
            <div className="history-modal-head">
              <p className="eyebrow">NEW MUSCLE GROUP</p>
              <h2>새로운 운동 부위 추가</h2>
            </div>
            <div className="apply-modal-body">
              <p className="apply-desc">템플릿으로 관리할 부위명을 입력하세요 (예: 복근, 전완, 둔근, 약점보완).</p>
              <input
                type="text"
                className="modal-text-input"
                placeholder="부위명 입력"
                value={newMuscleNameInput}
                onChange={(e) => setNewMuscleNameInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleAddMuscleGroup() }}
              />
              <div className="modal-btn-row">
                <button className="apply-action-btn" onClick={handleAddMuscleGroup}>
                  부위 추가하기
                </button>
                <button className="cancel-action-btn" onClick={() => setShowAddMuscleModal(false)}>
                  취소
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {/* --- MODAL 4: DELETE CONFIRMATION MODAL --- */}
      {deleteConfirmTemplate ? (
        <div className="history-backdrop" onClick={() => setDeleteConfirmTemplate(null)}>
          <section className="history-modal small-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <button className="history-close" onClick={() => setDeleteConfirmTemplate(null)}>×</button>
            <div className="history-modal-head">
              <p className="eyebrow">DELETE CONFIRMATION</p>
              <h2>부위 템플릿 삭제</h2>
            </div>
            <div className="apply-modal-body">
              <p className="apply-desc">
                정말 <strong>'{deleteConfirmTemplate.name}'</strong> 템플릿을 삭제하시겠습니까?<br />
                삭제하면 해당 원본 템플릿 정보가 제거됩니다.
              </p>
              <div className="modal-btn-row">
                <button className="danger-action-btn" onClick={() => handleDeleteMuscleGroup(deleteConfirmTemplate)}>
                  삭제하기
                </button>
                <button className="cancel-action-btn" onClick={() => setDeleteConfirmTemplate(null)}>
                  취소
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {exportFile && exportUrl ? (
        <div className="media-export-backdrop">
          <section className="media-export-dialog" role="dialog" aria-modal="true" aria-labelledby="media-export-title">
            <div className="media-export-header">
              <h2 id="media-export-title">오늘 운동 이미지</h2>
              <button type="button" onClick={() => { setExportFile(null); setExportMessage('') }} aria-label="저장 미리보기 닫기">닫기</button>
            </div>
            <img src={exportUrl} alt="오늘 운동 루틴과 기록" />
            <button type="button" className="media-export-share" onClick={() => void shareExportFile()}>사진 앱에 저장 / 공유</button>
            {exportMessage ? <p role="status">{exportMessage}</p> : null}
          </section>
        </div>
      ) : null}
    </main>
  )
}

export default App
