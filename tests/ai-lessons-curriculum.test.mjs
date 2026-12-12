import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyCourseStage, createCourse, makeCourseSpec, nextCourseStage, parseStageResponse, validCourse, validCourseLibrary} from '../src/services/lessons/curriculum.js';
import {buildLessonPrompt} from '../src/services/lessons/prompts.js';
import {updateCourseLibrary} from '../src/services/lessons/storage.js';
import {validateBackup} from '../src/services/backup.js';
const spec = makeCourseSpec({topic:'Restaurant', language:'de', level:'A2', unitCount:3, explanationLanguage:'uk'});
const unit = title => ({title, objective:'Order food', focus:['polite requests']});
const plan = {title:'Restaurant',summary:'Practical German',units:[unit('Arrival'),unit('Ordering'),unit('Payment')],finalObjective:'Complete an interaction'};
const outline = {lessons:[unit('First'),unit('Second')],checkpointObjective:'Speak politely'};
const question = i => ({prompt:`Question ${i}`,choices:['one','two','three','four'],correctIndex:1,explanation:'Feedback'});
const material = {explanation:'Polite requests',examples:[{target:'Bitte',meaning:'Please'},{target:'Danke',meaning:'Thanks'}],practice:[0,1,2].map(question)};
const fresh = () => createCourse('course-1',spec,plan);
const prepareOutlines = () => {
 let course = fresh();
 for (let u=0;u<3;u++) course=applyCourseStage(course,{kind:'outline',unit:u},outline);
 return course;
};
const assessment = (ids,n) => ({questions:Array.from({length:n},(_,i)=>({sourceId:ids[i%ids.length],question:question(i)}))});
const prepareLessons = () => {
 let course=prepareOutlines();
 for(let u=0;u<3;u++) {
  for(let l=0;l<2;l++) course=applyCourseStage(course,{kind:'lesson',unit:u,lesson:l},material);
  course=applyCourseStage(course,{kind:'checkpoint',unit:u},assessment([`u${u+1}-l1`,`u${u+1}-l2`],5));
 }
 return course;
};
test('plan requires exactly the requested unit count',()=>{
 assert.throws(()=>createCourse('x',spec,{...plan,units:plan.units.slice(0,2)}));
 assert.throws(()=>makeCourseSpec({...spec,unitCount:9}));
 assert.equal(fresh().units.length,3);
});
test('outlines precede any lesson and cannot be skipped',()=>{
 const course=fresh();
 assert.deepEqual(nextCourseStage(course),{kind:'outline',unit:0});
 assert.throws(()=>applyCourseStage(course,{kind:'lesson',unit:0,lesson:0},material));
 assert.deepEqual(nextCourseStage(prepareOutlines()),{kind:'lesson',unit:0,lesson:0});
 assert.equal(course.revision,1);
});
test('invalid response cannot overwrite a valid course',()=>{
 const stage={kind:'plan'};
 const raw=JSON.stringify({requestId:'a',stage:'plan',data:plan});
 assert.deepEqual(parseStageResponse(raw,'a',stage,spec),plan);
 assert.throws(()=>parseStageResponse(raw,'b',stage,spec));
 assert.throws(()=>parseStageResponse(raw.replace('"plan"','"final"'),'a',stage,spec));
 assert.throws(()=>parseStageResponse('not JSON','a',stage,spec));
});
test('lesson questions require unique options and valid answer index',()=>{
 const course=prepareOutlines();
 const bad=structuredClone(material);bad.practice[0].choices[1]='one';
 assert.throws(()=>applyCourseStage(course,nextCourseStage(course),bad));
 bad.practice[0]= {...question(0),correctIndex:4};
 assert.throws(()=>applyCourseStage(course,nextCourseStage(course),bad));
});
test('checkpoints cover every lesson; final covers every unit',()=>{
 let course=prepareOutlines();
 for(let l=0;l<2;l++) course=applyCourseStage(course,nextCourseStage(course),material);
 assert.throws(()=>applyCourseStage(course,nextCourseStage(course),assessment(['u1-l1'],5)));
 course=prepareLessons();
 assert.deepEqual(nextCourseStage(course),{kind:'final'});
 assert.throws(()=>applyCourseStage(course,nextCourseStage(course),assessment(['u1','u2'],8)));
 course=applyCourseStage(course,nextCourseStage(course),assessment(['u1','u2','u3'],8));
 assert.equal(nextCourseStage(course),null);
 assert.equal(validCourse(course,'de'),true);
});
test('course snapshots remain independent by language and revisions',()=>{
 const course=prepareOutlines();
 const snapshot=JSON.parse(JSON.stringify(course));
 assert.equal(validCourse(snapshot,'de'),true);
 assert.equal(validCourse(snapshot,'en'),false);
 snapshot.units[1].outline=null;snapshot.units[1].lessons=[];
 assert.equal(validCourse(snapshot,'de'),false);
 assert.equal(validCourseLibrary({version:1,courses:[course,course]},'de'),false);
});
test('stale tab cannot overwrite a newer saved step',()=>{
 const course=fresh();
 const library=updateCourseLibrary({version:1,courses:[]},course,0,'de');
 const next=applyCourseStage(course,nextCourseStage(course),outline);
 const saved=updateCourseLibrary(library,next,1,'de');
 assert.equal(saved.courses[0].revision,2);
 assert.throws(()=>updateCourseLibrary(saved,next,1,'de'));
});
test('stage prompts use the actual preceding material and study language',()=>{
 const course=prepareLessons();
 const prompt=buildLessonPrompt({kind:'final'},course,'final-1');
 assert.match(prompt,/German at CEFR level A2/);assert.match(prompt,/Ukrainian/);
 assert.match(prompt,/Danke/);assert.match(prompt,/"id":"u3"/);assert.match(prompt,/checkpointPrompts/);
 assert.match(buildLessonPrompt({kind:'plan'},spec,'plan-1'),/exactly 3/);
});
test('backups preserve and validate the course library without requiring it in older files',()=>{
 const backup={format:'language-trainer-data',version:1,exportedAt:new Date().toISOString(),languages:{en:{words:[],testHistory:[]},de:{words:[],testHistory:[],courseLibrary:{version:1,courses:[fresh()]}}}};
 assert.deepEqual(validateBackup(backup).languages.de.courseLibrary,backup.languages.de.courseLibrary);
 assert.equal(validateBackup(backup).languages.en.courseLibrary,undefined);
 backup.languages.en.courseLibrary=backup.languages.de.courseLibrary;
 assert.throws(()=>validateBackup(backup));
});
