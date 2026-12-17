import { KEC_FORM4, form4KecUrl } from './form4Kec.js';

// Links are references, not redistributed syllabus text. Status is deliberately conservative.
export const REFERENCE_RESOURCES = [
  ...KEC_FORM4.map(x => ({ subject:x.subject, level:'8-4-4 Form 4', source:'KICD Kenya Education Cloud', status:'Partial lesson index and editable starter; not a complete syllabus or term allocation', url:form4KecUrl(x.category) })),
  { subject:'Multiple subjects', level:'8-4-4 Form 4', source:'KICD Kenya Education Cloud', status:'Interactive resources; coverage and syllabus completeness not established', url:'https://lms.kec.ac.ke/course/index.php?categoryid=144' },
  { subject:'Multiple subjects', level:'CBE PP–Grade 12 and DTE', source:'KICD official curriculum designs', status:'Official source index; compare edition and completeness with the local built-in design', url:'https://kicd.ac.ke/cbc-materials/curriculum-designs/regular-curriculum-designs/' },
  { subject:'Mathematics, Physics, Chemistry, Biology, Agriculture, Home Science', level:'8-4-4 secondary', source:'Third-party syllabus PDF index', status:'Third-party copy: edition, authenticity, coverage and reuse rights unverified; link only', url:'https://kcserevision.com/free-kcse-syllabus/' },
  { subject:'Business Studies', level:'8-4-4 Form 4', source:'Education News Hub (third party)', status:'Transcription; official provenance, accuracy and completeness unverified; link only', url:'https://educationnewshub.co.ke/business-studies-curriculum-syllabus-new/' },
  { subject:'Geography', level:'8-4-4 Form 4', source:'Education News Hub (third party)', status:'Teaching notes, not an official syllabus; coverage and accuracy unverified; link only', url:'https://educationnewshub.co.ke/form-4-geography-notes-new-syllabus-2/' },
];
export function searchResources(items, query) {
  const words = String(query || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  return items.filter(x => { const text = [x.subject,x.level,x.source,x.status].join(' ').toLowerCase(); return words.every(w => text.includes(w)); });
}
export function schemePreflight({source, strands = [], need = 0, have = 0, revision = false, calendarError = '', subject = '', className = '', design = null, starterSubject = ''}) {
  const topics = strands.flatMap(s => s.subs || []);
  const missingOutcomes = topics.filter(t => !(t.slo || []).some(x => String(x).trim())).length;
  const missingActivities = topics.filter(t => !(t.exp || []).some(x => String(x).trim())).length;
  const missingResources = topics.filter(t => !String(t.resources || '').trim()).length;
  const missingAssessment = topics.filter(t => !String(t.assessment || '').trim()).length;
  const placeholderNames = topics.filter(t => /\b(placeholder|todo|tbd|to be added)\b/i.test([t.name,...(t.slo||[]),...(t.exp||[])].join(' '))).length;
  const norm = x => String(x || '').trim().toLowerCase().replace(/\s+/g,' ');
  const mismatchSubject = !!(design?.subject && subject && norm(design.subject) !== norm(subject));
  const mismatchStarter = !!(starterSubject && subject && norm(starterSubject) !== norm(subject));
  const grade = design?.grade != null ? String(design.grade) : '';
  const foundGrade = String(className || '').match(/\b(?:grade|class|form)\s*(\d{1,2})\b/i);
  const mismatchClass = !!(foundGrade && ((grade && grade !== foundGrade[1]) || (starterSubject && /form/i.test(foundGrade[0]) && foundGrade[1] !== "4")));
  return { topics:topics.length, missingOutcomes, missingActivities, missingResources, missingAssessment, placeholderNames, mismatchSubject, mismatchStarter, mismatchClass, calendarError, over:Math.max(0,need-have), remaining:Math.max(0,have-need), revisionSlots:revision ? Math.max(0,have-need) : 0, source };
}
export const previewMatches = (preview, requestedKey, currentKey) => !!preview && requestedKey === currentKey;
