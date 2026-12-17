import assert from 'node:assert/strict';
import {KEC_FORM4,form4KecOutline,form4KecUrl} from '../src/pages/teacherDocs/form4Kec.js';
import {parseOutline,outlineLessons} from '../src/components/profDocs/profDocsUtil.js';
assert.equal(KEC_FORM4.length,8);
assert.equal(new Set(KEC_FORM4.map(x=>x.subject)).size,8);
for(const x of KEC_FORM4){const p=parseOutline(form4KecOutline(x));assert.deepEqual(p.errors,[]);assert.equal(outlineLessons(p.strands),x.topics.length);assert.match(form4KecUrl(x.category),/^https:\/\/lms\.kec\.ac\.ke\//);}
console.log('KICD Form 4 partial prompts: 8 subjects parse and show source links');
