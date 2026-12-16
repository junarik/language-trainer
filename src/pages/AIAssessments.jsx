import React,{useEffect,useRef,useState} from 'react';
import {uiLocale,uiText} from '../i18n/index.js';
import {readStudyLanguage} from '../services/studyLanguage.js';
import {chatgptStatus,generateWithChatGPT} from '../services/chatgptConnection.js';
import {TYPES,OPEN,shuffled,createSampledAssessment,nextMaterial,nextGrade,validMaterial,validGrades,parseResponse,updateAssessment,closedGrades,answerReady,assessmentScore,missedGrade} from '../services/assessments/model.js';
import {deadline,secondsLeft} from '../services/assessments/policy.js';
import {materialPrompt,gradePrompt} from '../services/assessments/prompts.js';
import {readAssessments,saveAssessment,removeAssessment} from '../services/assessments/storage.js';
import AssessmentSection from '../components/assessments/AssessmentSection.jsx';
import AssessmentSetup from '../components/assessments/AssessmentSetup.jsx';
import AssessmentResult from '../components/assessments/AssessmentResult.jsx';
import {isSampled} from '../services/assessments/sampling.js';
import {AUTO_TOPIC,defaultSetup,assessmentSetupPlan} from '../services/assessments/setup.js';
import {resolveAssessmentTopic} from '../services/assessments/topic.js';
import './ai-assessments.css';

const statusLabels={preparing:'Preparing assessment',ready:'Ready / in progress',submitted:'Awaiting grading',graded:'Assessment complete'};
const checkpointKey=a=>`assessment-draft:${a.language}:${a.id}`;
const answersFrom=a=>Object.fromEntries(a.sections.map((s,i)=>[i,{...s.answers}]));
function isDirty(a,draft){return a?.status==='ready'&&a.sections.some((s,i)=>JSON.stringify(s.answers)!==JSON.stringify(draft[i]||{}));}
function readDraft(a){
  const saved=answersFrom(a);
  if(a.status!=='ready'||!a.timing?.startedAt)return saved;
  try{
    const cached=JSON.parse(localStorage.getItem(checkpointKey(a))||'null');
    if(cached?.revision===a.revision&&cached.startedAt===a.timing.startedAt){
      // Validate recovered input using the same schema as durable progress.
      updateAssessment(a,{kind:'draft',answers:cached.answers});
      return cached.answers;
    }
  }catch{}
  return saved;
}
function clearCheckpoint(a){try{localStorage.removeItem(checkpointKey(a));}catch{}}
function vocabularySummary(a){return isSampled(a)?uiText('{0} sampled from {1} learned words',a.words.length,a.poolCount):uiText('{0} selected words',a.words.length);}
function clockText(seconds){return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;}
function Artwork(){return <svg className="assessment-art" viewBox="0 0 160 110" aria-hidden="true"><ellipse cx="82" cy="99" rx="54" ry="6" fill="#d5e5e5"/><rect x="39" y="12" width="84" height="84" rx="15" fill="#d9eee9" transform="rotate(7 81 54)"/><rect x="29" y="11" width="86" height="84" rx="13" fill="#fff" stroke="#80c0b4" strokeWidth="2"/><rect x="48" y="5" width="48" height="15" rx="7" fill="#197f78"/><g fill="none" stroke="#168b80" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="m42 36 5 5 9-11m-14 28 5 5 9-11m-14 28 5 5 9-11"/><path d="M66 36h34M66 58h25M66 80h34" stroke="#bddbd5"/></g><path d="m111 78 21-45 10 5-21 45-10 7z" fill="#e6b44d"/><path d="m111 78 10 5-10 7z" fill="#7d6843"/><path d="M135 12v16m-8-8h16M15 68v12m-6-6h12" stroke="#d5a540" strokeWidth="2.5" strokeLinecap="round"/></svg>;}
export default function AIAssessments(){
  const language=readStudyLanguage();
  const [data,setData]=useState(null),[selected,setSelected]=useState(null),[settings,setSettings]=useState(defaultSetup);
  const [index,setIndex]=useState(0),[draft,setDraft]=useState({}),[busy,setBusy]=useState(''),[error,setError]=useState(''),[now,setNow]=useState(Date.now);
  const operation=useRef(null),readToken=useRef(0),draftRef=useRef({}),currentRef=useRef(null),expiryAttempt=useRef(null);
  const current=data?.assessments.find(a=>a.id===selected);
  currentRef.current=current;
  const setupPlan=assessmentSetupPlan(data?.words||[],settings);
  const dirty=isDirty(current,draft);
  const waitingToStart=current?.status==='ready'&&current.timing&&!current.timing.startedAt;
  const timeLeft=current?.status==='ready'?secondsLeft(current,now):null;
  const timedOut=timeLeft===0;
  const total=current?.sections.length||0;
  function setAnswers(value){draftRef.current=value;setDraft(value);}
  function select(a){setSelected(a?.id??null);currentRef.current=a;setIndex(0);setAnswers(a?readDraft(a):{});setError('');setNow(Date.now());}
  async function refresh(){
    const token=++readToken.current;
    try{
      const next=await readAssessments(language);
      if(token!==readToken.current||operation.current)return;
      const old=currentRef.current,updated=next.assessments.find(a=>a.id===old?.id);
      if(old&&updated?.revision!==old.revision){
        if(isDirty(old,draftRef.current)){setError('Assessment changed in another tab. Save a copy of your answers before reopening.');return;}
        select(updated);
      }
      setData(next);setError('');
    }catch(e){if(token===readToken.current)setError(e.message);}
  }
  async function persist(a,expected){
    const list=await saveAssessment(a,expected);
    currentRef.current=a;
    setData(d=>({...d,assessments:list}));
    return a;
  }
  async function run(label,fn){
    if(operation.current)return;
    const ctrl=new AbortController();operation.current=ctrl;setBusy(label);setError('');
    try{await fn(ctrl.signal);}catch(e){if(!ctrl.signal.aborted)setError(e.message);}
    finally{if(operation.current===ctrl){operation.current=null;setBusy('');}}
  }
  async function connectedProfile(signal){
    const status=await chatgptStatus(signal);signal.throwIfAborted();
    if(!status.connected)throw new Error('Connect ChatGPT in Settings first.');
    return status.activeId;
  }
  async function prepare(a,signal,profileId){
    const activeId=profileId??await connectedProfile(signal);
    let n;
    while((n=nextMaterial(a))!==-1){
      signal.throwIfAborted();setBusy(uiText('Preparing section {0} of {1}',n+1,a.sections.length));
      const requestId=crypto.randomUUID();
      const raw=await generateWithChatGPT(materialPrompt(a,n,requestId),activeId,signal);
      signal.throwIfAborted();
      const material=parseResponse(raw,requestId,n,v=>validMaterial(v,a.sections[n]));
      material.bank=shuffled(material.bank);
      if(a.sections[n].kind==='ordering')material.items.forEach(item=>{item.tokens=shuffled(item.tokens);});
      a=await persist(updateAssessment(a,{kind:'material',index:n,data:material}),a.revision);
    }
  }
  function create(e){
    e.preventDefault();
    run(uiText('Preparing assessment'),async signal=>{
      const {category,topic,detail}=settings;
      const {eligible,minutes,canGenerate}=assessmentSetupPlan(data?.words||[],settings);
      if(!canGenerate)throw new Error('Choose a longer period or learn more words, and select a valid topic.');
      const automatic=category===AUTO_TOPIC;
      // The temporary topic is never saved or used for exercise generation.
      let a=createSampledAssessment({
        id:crypto.randomUUID(),language,minutes,words:eligible,
        topic:automatic?'Vocabulary practice':[topic,detail.trim()].filter(Boolean).join(' — '),
        topicCategory:automatic?'casual':category,
      });
      let profileId;
      if(automatic){
        setBusy(uiText('Choosing a topic for your vocabulary…'));
        profileId=await connectedProfile(signal);
        a=await resolveAssessmentTopic(a,detail,crypto.randomUUID(),
          (prompt,requestSignal)=>generateWithChatGPT(prompt,profileId,requestSignal),signal);
      }
      signal.throwIfAborted();
      await persist(a,0);select(a);await prepare(a,signal,profileId);
    });
  }
  async function saveDraft(a){
    if(!isDirty(a,draftRef.current))return a;
    const answers=structuredClone(draftRef.current);
    const next=await persist(updateAssessment(a,{kind:'draft',answers}),a.revision);
    clearCheckpoint(a);return next;
  }
  function changeAnswer(i,value){
    const a=currentRef.current;
    if(operation.current||a?.status!=='ready'||a.timing&&(!a.timing.startedAt||Date.now()>=deadline(a)))return;
    const next={...draftRef.current,[index]:{...draftRef.current[index],[i]:value}};
    setAnswers(next);
    if(a.timing)try{localStorage.setItem(checkpointKey(a),JSON.stringify({revision:a.revision,startedAt:a.timing.startedAt,answers:next}));}catch{setError('Could not save the local draft. Use Save progress before leaving.');}
  }
  function jump(n){run(uiText('Saving progress…'),async()=>{if(current.status==='ready')await saveDraft(current);setIndex(n);});}
  async function grade(a,signal){
    let status,n;
    while((n=nextGrade(a))!==-1){
      signal.throwIfAborted();setBusy(uiText('Grading section {0} of {1}',n+1,a.sections.length));
      const s=a.sections[n];let grades;
      if(OPEN.includes(s.kind)){
        if(a.timing&&s.material.items.every((_,i)=>!answerReady(s,i,a.level)))grades=s.material.items.map(()=>missedGrade(s,true));
        else{
          if(!status){status=await chatgptStatus(signal);signal.throwIfAborted();if(!status.connected)throw new Error('Connect ChatGPT in Settings first.');}
          const id=crypto.randomUUID();
          const raw=await generateWithChatGPT(gradePrompt(a,n,id,uiLocale),status.activeId,signal);
          signal.throwIfAborted();grades=parseResponse(raw,id,n,v=>validGrades(v,s,!!a.timing));
        }
      }else grades=closedGrades(s);
      a=await persist(updateAssessment(a,{kind:'grade',index:n,data:grades}),a.revision);
    }
    if(a.timing){
      // The durable award and final grade have already committed atomically.
      try{await window.languageTrainer?.refreshDictionaryWords();const latest=await readAssessments(language);setData(latest);}catch(e){setError(e.message);}
    }
  }
  function submit(automatic=false){
    const original=currentRef.current;
    if(operation.current||original?.status!=='ready'||original.timing&&!original.timing.startedAt)return;
    const incomplete=original.sections.findIndex((s,i)=>s.material.items.some((_,j)=>!answerReady({...s,answers:draftRef.current[i]||{}},j,original.level)));
    if(!original.timing&&incomplete>=0){setIndex(incomplete);setError('Complete every answer and meet the minimum word counts before submitting.');return;}
    if(!automatic&&!(original.timing&&Date.now()>=deadline(original))&&!window.confirm(uiText(incomplete>=0?'Submit unfinished work? Unanswered tasks receive no points.':'Submit for grading? Answers can no longer be changed.')))return;
    const submittedAt=Date.now();
    run(uiText('Submitting assessment…'),async signal=>{
      let a=await saveDraft(original);
      a=await persist(updateAssessment(a,{kind:'submit',now:submittedAt}),a.revision);
      clearCheckpoint(a);
      if(!signal.aborted&&!document.getElementById('aiAssessments')?.hidden)await grade(a,signal);
    });
  }
  // The clock is wall time, not component lifetime. Closing a tab does not reset it.
  useEffect(()=>{
    if(current?.status!=='ready'||!current.timing?.startedAt)return;
    const tick=()=>setNow(Date.now());tick();
    const timer=setInterval(tick,1000);window.addEventListener('focus',tick);
    return()=>{clearInterval(timer);window.removeEventListener('focus',tick);};
  },[current?.id,current?.status,current?.timing?.startedAt]);
  useEffect(()=>{if(timedOut&&!busy&&current?.status==='ready'&&expiryAttempt.current!==current.id){expiryAttempt.current=current.id;submit(true);}},[timedOut,busy,current?.id,current?.status]);
  useEffect(()=>{
    const onTab=e=>{
      if(e.detail==='aiAssessments')refresh();
      else{
        readToken.current++;operation.current?.abort();
        const a=currentRef.current;
        if(isDirty(a,draftRef.current)&&!operation.current)run(uiText('Saving progress…'),()=>saveDraft(a));
      }
    };
    // The timer can auto-submit even when this page is hidden. Do not let a
    // stale in-memory assessment write during a backup replacement.
    const beforeRestore=e=>{
      const a=currentRef.current;
      if(operation.current||isDirty(a,draftRef.current)||(a?.status==='ready'&&a.timing?.startedAt))e.preventDefault();
    };
    window.addEventListener('trainer:tab',onTab);
    window.addEventListener('trainer:before-backup-restore',beforeRestore);
    if(!document.getElementById('aiAssessments')?.hidden)refresh();
    return()=>{readToken.current++;operation.current?.abort();window.removeEventListener('trainer:tab',onTab);window.removeEventListener('trainer:before-backup-restore',beforeRestore);};
  },[language]);
  useEffect(()=>{
    if(!dirty)return;
    const warn=e=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);
    return()=>window.removeEventListener('beforeunload',warn);
  },[dirty]);
  function back(){if(dirty)run(uiText('Saving progress…'),async()=>{await saveDraft(current);select(null);});else select(null);}
  function start(){run(uiText('Saving progress…'),async()=>{await persist(updateAssessment(current,{kind:'start'}),current.revision);setNow(Date.now());});}
  const readyCount=current?.sections.filter(s=>s.material).length||0,gradedCount=current?.sections.filter(s=>s.grades).length||0;
  const answeredCount=current?.status==='ready'?current.sections.filter((s,i)=>s.material.items.every((_,j)=>answerReady({...s,answers:draft[i]||{}},j,current.level))).length:0;
  const progress=current?.status==='submitted'||current?.status==='graded'?gradedCount:current?.status==='ready'?answeredCount:readyCount;
  return <section id="aiAssessments" role="tabpanel" aria-labelledby="aiAssessmentsTab" hidden>
    <header className="assessment-hero"><div><span className="assessment-kicker">{language.toUpperCase()} · {uiText('Apply your knowledge')}</span><h2 className="workspace-page-title">{uiText('AI Assessments')}</h2><p>{uiText('Put your earned vocabulary to work in real contexts.')}</p></div><Artwork/></header>
    {error&&<div className="library-error" role="alert">{uiText(error)} <button type="button" disabled={!!busy} onClick={refresh}>{uiText('Refresh')}</button></div>}
    {busy&&<div className="card assessment-busy" role="status"><span className="assessment-spinner" aria-hidden="true"/>{busy}<button type="button" disabled={busy===uiText('Saving progress…')||busy===uiText('Submitting assessment…')} onClick={()=>operation.current?.abort()}>{uiText('Cancel')}</button></div>}
    {!data?(!error&&<p role="status">{uiText('Loading assessments…')}</p>):!current?<>
      <AssessmentSetup settings={settings} onChange={setSettings} plan={setupPlan} busy={!!busy} onSubmit={create}/>
      <h3 className="assessment-library-title">{uiText('Saved assessments')}</h3>
      <div className="assessment-grid">{data.assessments.map(a=><button type="button" disabled={!!busy} className="card assessment-library-card" key={a.id} onClick={()=>select(a)}>
        <span className="assessment-kicker">{uiText(a.status==='ready'&&a.timing&&!a.timing.startedAt?'Ready to start':statusLabels[a.status])}</span><strong>{a.topic}</strong>
        <span>{vocabularySummary(a)}{a.level?` · ${a.level}`:''}{a.timing?` · ${uiText('{0} minutes',a.timing.minutes)}`:''} · {a.status==='graded'?`${assessmentScore(a).points}/${assessmentScore(a).max}`:`${a.sections.filter(s=>s.material).length}/${a.sections.length}`}</span><span>{uiText('Open assessment')} →</span>
      </button>)}</div>
    </>:<>
      <div className="assessment-controls"><button type="button" disabled={!!busy} onClick={back}>← {uiText('Saved assessments')}</button><button type="button" disabled={!!busy} onClick={()=>{if(window.confirm(uiText('Delete this assessment and its progress?')))run(uiText('Saving progress…'),async()=>{const list=await removeAssessment(current);clearCheckpoint(current);setData(d=>({...d,assessments:list}));select(null);});}}>{uiText('Delete assessment')}</button></div>
      <div className="card assessment-summary"><span className="assessment-kicker">{uiText(waitingToStart?'Ready to start':statusLabels[current.status])}{current.level?` · ${current.level}`:''}</span><h3>{current.topic}</h3><p>{vocabularySummary(current)}{current.timing?` · ${uiText('{0} minutes',current.timing.minutes)}`:''}</p>
        <progress max={total} value={progress}/>
        {current.status==='preparing'&&<><p>{uiText('{0} of {1} sections prepared',readyCount,total)}</p><button className="primary" disabled={!!busy} onClick={()=>run(uiText('Preparing assessment'),signal=>prepare(current,signal))}>{uiText('Continue preparation')} →</button></>}
        {waitingToStart&&<><p>{uiText('The timer starts when you begin. It continues when you leave or close the page.')}</p><div className="assessment-reward-preview"><strong>{uiText('Earn an Assessment Medal for each word you successfully demonstrate.')}</strong></div><button className="primary" disabled={!!busy} onClick={start}>{uiText('Start assessment')} →</button></>}
        {current.status==='submitted'&&<><p>{uiText('{0} of {1} sections graded',gradedCount,total)}</p><button className="primary" disabled={!!busy} onClick={()=>run(uiText('Awaiting grading'),signal=>grade(current,signal))}>{uiText('Continue grading')} →</button></>}
        {current.status==='graded'&&<AssessmentResult assessment={current}/>}
      </div>
      {current.status==='preparing'||current.status==='submitted'?<div className="card assessment-roadmap">{current.sections.map((s,i)=><div key={i}><span className={((current.status==='preparing'?s.material:s.grades)?'done':'')}>{(current.status==='preparing'?s.material:s.grades)?'✓':i+1}</span>{uiText(TYPES[s.kind])}</div>)}</div>:!waitingToStart&&<>
        <div className="assessment-test-toolbar"><div className="assessment-test-meta"><span>{uiText('Section {0} of {1}',index+1,total)}</span>{timeLeft!==null&&<span className={`assessment-clock ${timeLeft<=60?'urgent':''}`} role="timer" aria-label={uiText('Time remaining')}>{clockText(timeLeft)}</span>}</div>
          {current.status==='ready'&&<button type="button" className="primary" disabled={!!busy} onClick={()=>submit()}>{uiText(timedOut?'Submit expired assessment':'Submit assessment')} →</button>}
          <nav className="assessment-steps" aria-label={uiText('Assessment sections')}>{current.sections.map((s,i)=><button key={i} type="button" disabled={!!busy||timedOut} aria-current={index===i?'step':undefined} data-completed={current.status==='graded'||s.material.items.every((_,j)=>answerReady({...s,answers:draft[i]||{}},j,current.level))} title={`${i+1}. ${uiText(TYPES[s.kind])}`} aria-label={`${i+1}. ${uiText(TYPES[s.kind])}`} onClick={()=>jump(i)}>{i+1}</button>)}</nav>
        </div>
        <AssessmentSection key={`${current.id}:${index}:${current.status}`} assessment={current} index={index} answers={current.status==='graded'?current.sections[index].answers:draft[index]||{}} disabled={!!busy||timedOut} result={current.status==='graded'} onChange={changeAnswer}/>
        <div className="assessment-controls"><button type="button" disabled={!!busy||index===0||timedOut} onClick={()=>jump(index-1)}>← {uiText('Previous')}</button>{current.status==='ready'&&<button type="button" disabled={!!busy||!dirty||timedOut} onClick={()=>run(uiText('Saving progress…'),()=>saveDraft(current))}>{uiText('Save progress')}</button>}{index<total-1?<button type="button" className="primary" disabled={!!busy||timedOut} onClick={()=>jump(index+1)}>{uiText('Next')} →</button>:current.status==='ready'&&<button type="button" className="primary" disabled={!!busy} onClick={()=>submit()}>{uiText(timedOut?'Submit expired assessment':'Submit assessment')} →</button>}</div>
        {current.status==='ready'&&<p className="muted">{uiText('Answers are saved when you change sections or save progress. Feedback is available after submission.')}</p>}
      </>}
    </>}
  </section>;
}
