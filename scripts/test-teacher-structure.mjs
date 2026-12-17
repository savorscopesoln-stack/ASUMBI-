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
