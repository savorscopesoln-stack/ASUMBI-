/* Structured editing uses the same outline format and backend schema as Teacher Docs. */
export function outlineToTopicDraft(strands = []) {
  return strands.map(s => ({name:s.name, subs:(s.subs || []).map(t => ({
    name:t.name, lessons:String(t.lessons), slo:(t.slo || []).join('\n'), exp:(t.exp || []).join('\n'),
    kiq:(t.kiq || []).join('\n'), resources:t.resources || '', assessment:t.assessment || '',
  }))}));
}
export const newTopic = () => ({name:'', lessons:'1', slo:'', exp:'', kiq:'', resources:'', assessment:''});
export function draftToOutline(strands = []) {
  const out = [];
  for (const s of strands) {
    out.push(`## ${s.name}`);
    for (const t of s.subs) {
      const lessons = /^\d+$/.test(String(t.lessons)) ? String(t.lessons) : '0';
      out.push(`- ${t.name} (${lessons})`);
      for (const [key, mark] of [['slo','*'],['exp','+'],['kiq','?']])
        for (const line of String(t[key] || '').split(/\r?\n/)) if (line.trim()) out.push(`  ${mark} ${line.trim()}`);
      if (String(t.resources || '').trim()) out.push(`  @ ${String(t.resources).trim()}`);
      if (String(t.assessment || '').trim()) out.push(`  % ${String(t.assessment).trim()}`);
    }
  }
  return out.join('\n');
}
// The parser numbers topics by their array positions. Remap explicit term selections on deletion.
export function removeTopicSelection(chosen, strandIndex, topicIndex) {
  if (chosen === null) return null;
  const out = new Set();
  for (const key of chosen) {
    const m = /^(\d+)\.(\d+)$/.exec(String(key)); if (!m) continue;
    const s=Number(m[1])-1, t=Number(m[2])-1;
    if (s === strandIndex && t === topicIndex) continue;
    out.add(`${s+1}.${s === strandIndex && t > topicIndex ? t : t+1}`);
  }
  return out;
}
export function removeStrandSelection(chosen, strandIndex) {
  if (chosen === null) return null;
  const out = new Set();
  for (const key of chosen) {
    const m = /^(\d+)\.(\d+)$/.exec(String(key)); if (!m) continue;
    const s=Number(m[1])-1;
    if (s === strandIndex) continue;
    out.add(`${s > strandIndex ? s : s+1}.${m[2]}`);
  }
  return out;
}
export const hasInvalidLessonInput = draft => draft.some(s => s.subs.some(t => !/^\d+$/.test(String(t.lessons))));
