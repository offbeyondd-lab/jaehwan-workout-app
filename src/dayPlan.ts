export function parseDayPlan(raw: string) {
  const [title, ...lines] = raw.trim().split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const match = /^(W(?:[1-9]|1[0-2])) D([1-7]) (.{1,50})$/.exec(title ?? '')
  if (!match || !lines.length || lines.length > 15) return null
  const exercises = []
  for (const line of lines) {
    const fields = line.split('|').map(s => s.trim())
    const [muscle, name, load, reps, rir, rest, note] = fields
    if (fields.length !== 7 || !muscle || !name || !/^\d+$/.test(rest)) return null
    const weights = /^(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?){0,4})(kg|lb|칸|장|표시)$/.exec(load)
    if (!weights) return null
    const values = weights[1].split('/')
    if (![reps,rir].every(s => s.split('/').length === values.length && s.split('/').every(n => /^\d+(?:~\d+)?$/.test(n)))) return null
    exercises.push({ muscle, name, unit: weights[2], values, targets: reps.split('/'), effort: rir.split('/'), memo: '목표 ' + reps + '회 · RIR ' + rir + ' · 휴식 ' + rest + '초\n' + note })
  }
  return { week: match[1], dayIndex: Number(match[2])-1, focus: match[3], exercises }
}


