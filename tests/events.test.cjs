const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=require('node:path');
const root=path.join(__dirname,'..');
const fullSource=fs.readFileSync(path.join(root,'script.js'),'utf8');
const eventStart=fullSource.indexOf('// Event creator: validated');
const eventEnd=fullSource.indexOf("$('addTag').replaceChildren",eventStart);
assert.ok(eventStart>0&&eventEnd>eventStart);
const source=fullSource.slice(eventStart,eventEnd);
function context(language){const nodes=new Map();const ctx=vm.createContext({LANGUAGE:language,IS_EN:language==='en',Blob,console,$:id=>{if(!nodes.has(id))nodes.set(id,{addEventListener(){}});return nodes.get(id);},window:{addEventListener(){}}});vm.runInContext(source,ctx);return ctx;}
let passed=0;
for(const language of ['de','en']){
 const ctx=context(language),run=code=>vm.runInContext(code,ctx);
 run('var sample=eventDemoCourse();');
 run('validateEventCourse(sample)');passed++;
 run('parseEventImport(JSON.stringify(sample))');passed++;
 run('parseEventImport("```json\\n"+JSON.stringify(sample)+"\\n```")');passed++;
 const invalid=[
  ['over 12 units','s.section.units=Array(13).fill(s.section.units[0])'],
  ['no units','s.section.units=[]'],
  ['multiple sections','s.sections=[s.section,s.section]'],
  ['wrong language',`s.language='${language==='de'?'en':'de'}'`],
  ['unknown exercise','s.section.units[0].exercises[0].type="script"'],
  ['two correct choices','s.section.units[0].exercises[0].answers=s.section.units[0].exercises[0].options.slice(0,2)'],
  ['no correct choice','s.section.units[0].exercises[0].answers=["absent"]'],
  ['impossible tiles','s.section.units[0].exercises[3].tokens=["missing","words"]'],
  ['missing repeated tile','s.section.units[0].exercises[3].answers=["one one"];s.section.units[0].exercises[3].tokens=["one","two"]'],
  ['missing gap','s.section.units[0].exercises[2].prompt="no blank"'],
  ['multiple gaps','s.section.units[0].exercises[2].prompt="___ and ___"'],
  ['empty explanation','s.section.units[0].exercises[0].explanation=""'],
  ['unknown version','s.version=2'],
  ['no vocabulary','s.section.units[0].vocabulary=[]'],
  ['invalid object','s.section.units[0]=null'],
 ];
 for(const [name,edit] of invalid){assert.throws(()=>run(`{let s=eventDemoCourse();${edit};validateEventCourse(s);}`),name);passed++;}
 assert.throws(()=>run('parseEventImport("{broken")'));passed++;
 assert.throws(()=>run('parseEventImport("x".repeat(1000001))'));passed++;
 assert.equal(run('eventAnswerKey("  Hello   world! ")'),'hello world');passed++;
 assert.equal(run('eventAnswerKey("schön")===eventAnswerKey("schon")'),false);passed++;
 assert.equal(run('eventUnlocked({progress:{}},1)'),false);passed++;
 assert.equal(run('eventUnlocked({progress:{0:{completedAt:"today"}}},1)'),true);passed++;
 assert.equal(run('eventUnlocked({progress:{}},0)'),true);passed++;
 const prompt=run('buildEventPrompt({topic:"У школі",level:"B1",units:12,exercises:6,context:"Учень"})');assert.ok(prompt.includes('12 юнітів'));assert.ok(prompt.includes('level має бути "B1"'));passed++;
 run('{const s=eventDemoCourse();s.section.units=Array.from({length:12},()=>s.section.units[0]);validateEventCourse(s)}');passed++;
}
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size,'Duplicate IDs');passed++;
for(const match of source.matchAll(/\$\('(event[^']+)'\)/g))assert.ok(ids.includes(match[1]),'Missing HTML ID '+match[1]);passed++;
new vm.Script(fs.readFileSync(path.join(root,'script.js'),'utf8'));passed++;
console.log(`PASS: ${passed} checks — DE/EN imports, limits, malformed answers, tile solvability, unlock rules, prompt, markup, full script syntax.`);

async function checkStorage(){
 const created=[],existing=new Set(['dictionary','testHistory']);
 const fakeDb={objectStoreNames:{contains:name=>existing.has(name)},createObjectStore(name){assert.ok(!existing.has(name));created.push(name);existing.add(name);return {createIndex(){}};}};
 const storageContext=vm.createContext({location:{hash:'#de'},localStorage:{getItem:()=>null},document:{getElementById:()=>({setAttribute(){}})},indexedDB:{open(name,version){assert.equal(name,'LanguageTrainerDB');assert.equal(version,2);const req={result:fakeDb};queueMicrotask(()=>{req.onupgradeneeded();req.onsuccess();});return req;}}});
 vm.runInContext(fullSource.slice(0,fullSource.indexOf('function storageFailure(')),storageContext);
 await vm.runInContext('openDatabase()',storageContext);
 assert.deepEqual(created,['events']);
 console.log('PASS: database upgrade adds only events; existing dictionary and history stores are retained.');

 for(const fail of [false,true]){
  const ctx=context('de');
  vm.runInContext('var record={id:"course",course:eventDemoCourse(),progress:{0:{bestScore:4,attempts:2,completedAt:"before"},1:{bestScore:3,attempts:1,completedAt:"before"}}};learningEvents=[record];eventPendingSave={recordId:"course",unitIndex:0,score:2,total:4,completedAt:"today"};renderEventLibrary=()=>{};',ctx);
  const stored=JSON.parse(vm.runInContext('JSON.stringify(record)',ctx));
  let written;
  ctx.db={transaction(){const tx={error:fail?new Error('QuotaExceededError'):null,objectStore(){return {get(){const req={result:stored};queueMicrotask(()=>{req.onsuccess();if(fail)tx.onabort();else tx.oncomplete();});return req;},put(value){written=value;}};}};return tx;}};
  await vm.runInContext('saveEventProgress()',ctx);
  if(fail){assert.equal(vm.runInContext('eventPendingSave!==null',ctx),true);assert.equal(vm.runInContext('learningEvents[0].progress[0].attempts',ctx),2);}
  else{assert.equal(written.progress[0].bestScore,4);assert.equal(written.progress[0].attempts,3);assert.equal(written.progress[1].bestScore,3);assert.equal(vm.runInContext('eventPendingSave===null',ctx),true);}
 }
 console.log('PASS: progress preserves best scores and other units; failed writes keep retry data and do not claim success.');
}
checkStorage().catch(err=>{console.error(err);process.exitCode=1;});
