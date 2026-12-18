import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { parseOutline, toOutline } from '../src/components/profDocs/profDocsUtil.js';
import { outlineToTopicDraft, draftToOutline, removeTopicSelection, removeStrandSelection, hasInvalidLessonInput, newTopic } from '../src/pages/teacherDocs/topicEditorUtil.js';
import { KEC_FORM4, form4KecOutline } from '../src/pages/teacherDocs/form4Kec.js';
const require=createRequire(import.meta.url), S=require('../../backend/utils/docShop/service.js');

for (const item of KEC_FORM4) {
  const original=parseOutline(form4KecOutline(item));
  const output=parseOutline(draftToOutline(outlineToTopicDraft(original.strands)));
  assert.deepEqual(output,original,`${item.subject} roundtrip`);
}
const input='## Group one\n- First (2)\n* Outcome A\n* Outcome B\n+ Activity\n? Why?\n@ Book; chart\n% Quiz\n- Second (1)\n## Group two\n- Third (1)';
const original=parseOutline(input); assert.deepEqual(original.errors,[]);
const draft=outlineToTopicDraft(original.strands); assert.deepEqual(parseOutline(draftToOutline(draft)),original);
// A textarea can contain trailing and blank lines in the draft while a teacher types.
draft[0].subs[0].slo='First outcome\n\nSecond outcome\n';
draft[0].subs[0].exp='Discuss\nPractise\n';
draft[0].subs[0].resources='Charts and models';draft[0].subs[0].assessment='Written exercise';
let parsed=parseOutline(draftToOutline(draft));
assert.deepEqual(parsed.errors,[]);assert.deepEqual(parsed.strands[0].subs[0].slo,['First outcome','Second outcome']);
assert.deepEqual(parsed.strands[0].subs[0].exp,['Discuss','Practise']);
assert.equal(draft[0].subs[0].slo,'First outcome\n\nSecond outcome\n');
assert.deepEqual([...removeTopicSelection(new Set(['1.1','1.2','2.1']),0,0)],['1.1','2.1']);
assert.deepEqual([...removeStrandSelection(new Set(['1.1','1.2','2.1']),0)],['1.1']);
assert.equal(removeTopicSelection(null,0,0),null);assert.equal(removeStrandSelection(null,0),null);
assert.equal(newTopic().lessons,'1');
for (const invalid of ['', '1.5','-2','words']) {draft[0].subs[0].lessons=invalid;assert.equal(hasInvalidLessonInput(draft),true);assert.ok(parseOutline(draftToOutline(draft)).errors.length);}
draft[0].subs[0].lessons='61';assert.ok(parseOutline(draftToOutline(draft)).errors.length);
draft[0].subs[0].lessons='2';parsed=parseOutline(draftToOutline(draft));
const LIB=require('../../backend/utils/curriculumLibrary.js');
const math=LIB.builtinDesign('g7-mathematics');
const first=math.strands[0].subs[0];
const libraryCopy=toOutline({strands:[{...math.strands[0],subs:[{...first,lessons:3}]}]});
const copied=parseOutline(libraryCopy);assert.deepEqual(copied.errors,[]);
assert.equal(copied.strands[0].subs[0].lessons,3);assert.equal(copied.strands[0].subs[0].name,first.name);
assert.deepEqual(outlineToTopicDraft(copied.strands)[0].subs[0].slo,first.slo.join('\n'));
const body={type:'eight44',subject:'Biology',className:'Form 4',term:1,year:2027,weeks:1,lessonsPerWeek:4,startWeek:1,startLesson:1,endWeek:1,endLesson:4,breaks:[],doubleLessons:[],design:{subject:'Biology',strands:parsed.strands},save:false};
const customer={id:7,name:'Teacher',school_name:'School',school_type:'eight44'};let stored;
const store={insertDoc:async d=>(stored=d,55),audit:async()=>{}};
const preview=await S.generateScheme(store,customer,body,{}); assert.equal(preview.summary.totalLessons,4);
await S.generateScheme(store,customer,{...body,save:true},{});
assert.equal(stored.design.strands[0].subs[0].resources,'Charts and models');
assert.equal(stored.design.strands[0].subs[0].assessment,'Written exercise');
assert.deepEqual(stored.rows[0].slo,['First outcome']);assert.equal(stored.rows[1].slo[0],'Second outcome');
assert.equal(stored.rows[0].resources,'Charts and models');assert.equal(stored.rows[0].assessment,'Written exercise');
console.log('update 105 structured editor conversions, selection remapping and mock save: passed');
