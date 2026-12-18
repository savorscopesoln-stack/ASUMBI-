import assert from 'node:assert/strict';
import {curriculumGradeLabel,designGroups,designGrades} from '../src/utils/designGroups.js';
for (const [g,label] of [[-1,'PP1'],[0,'PP2'],[1,'Grade 1'],[null,'']]) assert.equal(curriculumGradeLabel(g),label);
const list=[{grade:1,subject:'Maths'},{grade:0,subject:'Maths'},{grade:-1,subject:'Maths'}];
assert.deepEqual(designGroups(list).map(x=>x.label),['PP1','PP2','Grade 1']);
assert.deepEqual(designGrades(list),[-1,0,1]);
console.log('PP1 and PP2 design groups and grade filters: passed');
