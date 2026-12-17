import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { scheduleInfo } from '../src/pages/teacherDocs/scheduleUtil.js';
const require = createRequire(import.meta.url);
const {makeSchedule}=require('../../backend/utils/docShop/schedule.js');
let checked=0;
for(let weeks=1;weeks<=5;weeks++) for(let perWeek=1;perWeek<=6;perWeek++) {
  for(let sw=1;sw<=weeks;sw++) for(let ew=sw;ew<=weeks;ew++) {
    const o={weeks,perWeek,startWeek:sw,startLesson:1,endWeek:ew,endLesson:perWeek,breaks:[],doubleLessons:[]};
    for(const breaks of [[],[{week:sw,label:'Break',startDate:'',endDate:''}],[{mode:'range',week:sw,fromLesson:perWeek,toWeek:ew,toLesson:perWeek,label:'Exam',startDate:'',endDate:''}]]) {
      const b={...o,breaks};
      const front=scheduleInfo(b), back=makeSchedule(b);
      assert.equal(front.error,''); assert.equal(front.capacity,back.capacity); checked++;
    }
  }
}
console.log(`teacher schedule capacity parity: ${checked} cases passed`);
const dated={weeks:3,perWeek:4,startWeek:1,startLesson:1,endWeek:3,endLesson:4,weekOneMonday:'2027-01-04',lessonDays:[0,1,1,4],doubleLessons:[]};
for (const breaks of [
 [{basis:'date',label:'Exam',startDate:'2027-01-12',endDate:'2027-01-12'}],
 [{basis:'both',label:'Exam',week:2,fromLesson:2,toWeek:2,toLesson:3,startDate:'2027-01-12',endDate:'2027-01-12'}],
 [{basis:'date',label:'Holiday',startDate:'2027-01-06',endDate:'2027-01-06'}],
]) {const b={...dated,breaks};const f=scheduleInfo(b), v=makeSchedule(b);assert.equal(f.error,'');assert.equal(f.capacity,v.capacity);}
for(const b of [
 {...dated,weekOneMonday:'2027-01-05',breaks:[{basis:'date',startDate:'2027-01-06',endDate:'2027-01-06'}]},
 {...dated,lessonDays:[0,2,1,4],breaks:[{basis:'date',startDate:'2027-01-06',endDate:'2027-01-06'}]},
 {...dated,breaks:[{basis:'both',week:1,fromLesson:1,toWeek:1,toLesson:1,startDate:'2027-01-12',endDate:'2027-01-12'}]},
]) {assert.ok(scheduleInfo(b).error);assert.throws(()=>makeSchedule(b));}
console.log('teacher date-break parity: 6 cases passed');
