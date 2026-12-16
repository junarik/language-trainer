import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { localDay, qualifiesForStreak, summarizeStreak, readExistingHistory, readLearningStreak } from '../src/services/learningStreak.js';
import { translate } from '../src/i18n/index.js';
const date = day => new Date(2026,11,day,12);
const attempt = (day, extra={}) => ({mode:'ai-training',fullAttempt:true,total:10,answered:10,correct:0,finishedAt:date(day).toISOString(),...extra});

test('seven consecutive days count once each, including zero scores and both languages',()=>{
  const de=[attempt(5),attempt(7),attempt(9),attempt(11),attempt(11)];
  const en=[attempt(6),attempt(8),attempt(10),attempt(11)];
  const result=summarizeStreak([de,en],date(11));
  assert.equal(result.length,7);assert.equal(result.completedToday,true);
  assert.equal(result.activeDays,7);assert.equal(result.days.length,30);
  assert.equal(result.days.at(-1).tests,3);
});
test('yesterday is alive until midnight; one missed local day breaks the streak',()=>{
  const history=Array.from({length:6},(_,i)=>attempt(i+5));
  assert.equal(summarizeStreak([history],date(11)).length,6);
  assert.equal(summarizeStreak([history],date(11)).completedToday,false);
  assert.equal(summarizeStreak([history],date(12)).length,0);
  assert.equal(summarizeStreak([[...history,attempt(12)]],date(12)).length,1);
});
test('incomplete, empty, global and per-test reviews do not qualify; full Gold does',()=>{
  for(const record of [attempt(11,{answered:9}),attempt(11,{total:0,answered:0}),attempt(11,{fullAttempt:false}),attempt(11,{mode:'ai-mistake-practice'}),attempt(11,{mode:'ai-c1'}),attempt(11,{finishedAt:'invalid'}),null]) assert.equal(qualifiesForStreak(record),false);
  assert.equal(qualifiesForStreak(attempt(11,{savedTest:{stage:'gold'}})),true);
  assert.equal(qualifiesForStreak(attempt(11,{mode:'standard',fullAttempt:undefined})),true);
  assert.equal(summarizeStreak([[attempt(12)]],date(11)).length,0);
});
test('streak can exceed the 30-day calendar and calendar crosses month boundaries',()=>{
  const history=Array.from({length:45},(_,i)=>attempt(11-i));
  const data=summarizeStreak([history],date(11));
  assert.equal(data.length,45);assert.equal(data.activeDays,30);
  assert.equal(data.days[0].key,'2026-11-12');assert.equal(data.days[29].key,'2026-12-11');
  assert.equal(localDay(new Date(2026,2,29,23,59)),'2026-03-29');
});
test('missing database is not created and existing history is read without writing',async()=>{
  let aborted=0,closed=0,reads=0;
  const factory={open(name){
    const request={};
    queueMicrotask(()=>{
      if(name.endsWith('-EN')){
        request.transaction={abort(){aborted++;request.error={name:'AbortError'};request.onerror();}};
        request.onupgradeneeded({oldVersion:0});
      }else{
        request.result={close(){closed++;},transaction(store,mode){
          assert.equal(store,'testHistory');assert.equal(mode,'readonly');
          const tx={objectStore(){return {getAll(){reads++;return {result:[attempt(11)]};}};}};
          queueMicrotask(()=>tx.oncomplete());return tx;
        }};request.onsuccess();
      }
    });return request;
  }};
  const result=await readLearningStreak(factory);
  assert.equal(result.days.length,30);assert.equal(aborted,1);assert.equal(closed,1);assert.equal(reads,1);
  await assert.rejects(readExistingHistory('missing',{open(){const r={};queueMicrotask(()=>{r.error=Error('read failed');r.onerror();});return r;}}),/read failed/);
});
test('calendar lives only in History; neither history table renders answer details',()=>{
  const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
  const page=read('src/pages/History.jsx'), app=read('src/App.jsx'), legacy=read('public/legacy/script.js');
  assert.match(page,/<ActivityCalendar \/>/);assert.doesNotMatch(page,/uiText\("Details"\)/);
  assert.match(app,/<StreakPopover \/>/);assert.doesNotMatch(app,/<ActivityCalendar/);
  assert.doesNotMatch(legacy,/function (appendAttemptDetails|historyPhotos|dayStats) \(/);
  assert.doesNotMatch(read('src/components/StreakPopover.jsx'),/weekChart|dailyWords/);
  assert.match(legacy,/window.languageTrainerStreak.readLearningStreak\(\)/);
  assert.match(legacy,/if \(request !== activityRequest\) return/);
  for(const locale of ['de','uk']) for(const key of ['Learning streak','Consecutive days','Today completed!','{0} · Completed tests: {1}']) assert.notEqual(translate(locale,key),key);
});

test('controller updates the counter and calendar from one snapshot and ignores stale reads', async()=>{
  const {default:vm}=await import('node:vm');
  const source=readFileSync(new URL('../public/legacy/script.js',import.meta.url),'utf8');
  const code=source.slice(source.indexOf('let activityRequest'),source.indexOf('function renderHistory ()'));
  const node=()=>({dataset:{},children:[],textContent:'',classList:{add(){},remove(){}},attrs:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(){},append(child){this.children.push(child);},replaceChildren(){this.children=[];},contains(){return false;},focus(){}});
  const ids=['streakCard','streakCount','streakPanelCount','streakMessage','streakCountdown','streakWeek','monthActivitySummary','monthActivityDetail','weekChart'];
  const nodes=Object.fromEntries(ids.map(id=>[id,node()]));
  nodes.streakCount.textContent='6';
  const pending=[];
  const ctx=vm.createContext({$:id=>nodes[id],uiLocale:'en',uiText:(key,...values)=>translate('en',key,...values),document:{activeElement:null},element:(tag,label)=>Object.assign(node(),{tag,textContent:label}),window:{languageTrainerStreak:{localDay,readLearningStreak:()=>new Promise(resolve=>pending.push(resolve))}}});
  vm.runInContext(code,ctx);
  const first=vm.runInContext('renderDaily()',ctx),second=vm.runInContext('renderDaily()',ctx);
  const history=Array.from({length:7},(_,i)=>attempt(5+i));
  pending[1](summarizeStreak([history],date(11)));await second;
  pending[0](summarizeStreak([[]],date(11)));await first;
  assert.equal(nodes.streakCount.textContent,'7');assert.equal(nodes.streakCard.dataset.state,'complete');
  assert.equal(nodes.monthActivitySummary.textContent,'7 / 30 active days');
  const buttons=nodes.weekChart.children.filter(child=>child.tag==='button');
  assert.equal(buttons.length,30);assert.equal(buttons.filter(c=>c.dataset.active==='true').length,7);
  assert.equal(buttons.at(-1).attrs['aria-current'],'date');
  assert.equal(nodes.streakPanelCount.textContent,'7');
  assert.equal(nodes.streakCountdown.hidden,true);
  assert.equal(nodes.streakWeek.children.length,7);
  assert.equal(nodes.streakWeek.children.filter(c=>c.dataset.active==='true').length,5);
  assert.equal(nodes.streakWeek.children.filter(c=>c.dataset.future==='true').length,2);
  assert.equal(nodes.streakWeek.children[4].attrs['aria-current'],'date');
  const third=vm.runInContext('renderDaily()',ctx);
  pending[2](summarizeStreak([history.slice(0,-1)],date(11)));await third;
  assert.equal(nodes.streakPanelCount.textContent,'6');
  assert.equal(nodes.streakCountdown.hidden,false);
  assert.equal(nodes.streakCountdown.textContent,'12 h 0 min left today');
  assert.equal(nodes.streakWeek.children[4].dataset.active,'false');
});


test('history is read-only for attempt deletion; library still owns test deletion',()=>{
  const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
  const legacy=read('public/legacy/script.js');
  const history=legacy.slice(legacy.indexOf('function renderHistory ()'),legacy.indexOf('function makeButton'));
  assert.doesNotMatch(history,/iconButton|deleteHistoryRecord|Delete attempt/);
  assert.doesNotMatch(legacy,/function deleteHistoryRecord/);
  assert.match(history,/retakeSavedTest/);
  assert.match(read('src/pages/MyTests.jsx'),/Delete test/);
  const app=read('src/App.jsx'), popover=read('src/components/StreakPopover.jsx');
  assert.match(app,/workspace-topbar[\s\S]*?<StreakPopover/);
  assert.doesNotMatch(app,/StreakSidebar|daily-sidebar/);
  assert.match(popover,/aria-expanded=\{open\}/);
  assert.match(popover,/showTab\('history'\)/);
  assert.match(popover,/Escape/);
  assert.match(popover,/pointerdown/);
  for(const locale of ['de','uk']) for(const key of ['This week','Upcoming day','How to earn a streak','View calendar','{0} h {1} min left today']) assert.notEqual(translate(locale,key),key);
});
test('countdown uses the next local midnight, including a date rollover',()=>{
  assert.equal(summarizeStreak([[]],new Date(2026,11,11,23,59,30)).minutesRemaining,1);
  assert.equal(summarizeStreak([[]],new Date(2026,11,12,0,0)).minutesRemaining,1440);
});


test('streak toolbar is inside the same centered container as the pages',()=>{
  const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
  const app=read('src/App.jsx'), dashboard=read('src/dashboard.css'), streak=read('src/streak.css');
  assert.match(app,/<div className="dashboard-panels">\s*<header className="workspace-topbar">\s*<div className="workspace-actions"><div id="globalGenerationStatus" \/><StreakPopover \/><\/div>\s*<\/header>/);
  assert.equal((app.match(/<StreakPopover \/>/g)||[]).length,1);
  assert.match(dashboard,/\.trainer-shell \.dashboard-panels \{[^}]*width: 100%;[^}]*max-width: 1180px;[^}]*margin-inline: auto;/);
  assert.match(streak,/\.workspace-topbar \{[^}]*justify-content:flex-end;[^}]*width:100%;/);
  assert.match(streak,/\.streak-popover \{[^}]*right:0;/);
  assert.match(dashboard,/\.trainer-shell:has\(#trainingSession:not\(\[hidden\]\) #testRound:not\(\[hidden\]\)\) \.workspace-topbar \{ display: none; \}/);
});
