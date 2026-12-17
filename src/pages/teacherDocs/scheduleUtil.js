export function scheduleInfo({weeks, perWeek, startWeek, startLesson, endWeek, endLesson, breaks, doubleLessons, firstLastWeekDate, lastLastWeekDate}) {
  const W=Number(weeks), P=Number(perWeek), sw=Number(startWeek), sl=Number(startLesson), ew=Number(endWeek), el=Number(endLesson);
  const pos=(w,l)=>(w-1)*P+l;
  const error=(message)=>({error:message,capacity:0});
  if (![W,P,sw,sl,ew,el].every(Number.isInteger) || sw<1 || ew>W || sw>ew || sl<1 || sl>P || el<1 || el>P || pos(sw,sl)>pos(ew,el)) return error('Choose a valid first and last lesson.');
  const first=pos(sw,sl), last=pos(ew,el), used=new Set();
  for (const b of breaks) {
    const w=Number(b.week), l=b.mode==='range'?Number(b.fromLesson):1, w2=b.mode==='range'?Number(b.toWeek):w, l2=b.mode==='range'?Number(b.toLesson):P;
    if (![w,l,w2,l2].every(Number.isInteger) || w<1 || w2>W || l<1 || l>P || l2<1 || l2>P || pos(w,l)>pos(w2,l2) || pos(w,l)<first || pos(w2,l2)>last || !b.label.trim()) return error('Set each break label and a valid range within the first and last lessons.');
    if ((b.startDate || b.endDate) && (!b.startDate || !b.endDate || b.startDate>b.endDate)) return error('Enter both break dates in order, or leave both empty.');
    for(let k=pos(w,l);k<=pos(w2,l2);k++) { if(used.has(k)) return error('Breaks cannot overlap.'); used.add(k); }
  }
  const pairs=new Set();
  for(const n of doubleLessons) { if(n<1 || n>=P || pairs.has(n-1) || pairs.has(n+1)) return error('Double lesson pairs must not overlap.'); pairs.add(n); }
  if(firstLastWeekDate && lastLastWeekDate && firstLastWeekDate>lastLastWeekDate) return error('First lesson date must be on or before the last lesson date.');
  if ((firstLastWeekDate || lastLastWeekDate) && !Array.from({length:el},(_,i)=>pos(ew,i+1)).some(k=>k>=first && k<=last && !used.has(k))) return error('The last week has no lessons for these dates.');
  return {error:'', capacity:last-first+1-used.size};
}
