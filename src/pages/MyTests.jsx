import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { uiText, uiLocale, displayExercisePrompt } from '../i18n/index.js';
import { AI_TYPES, AI_MODES } from '../services/aiTraining.js';
import { cycleStage } from '../services/learningCycle.js';
import { editQuestion } from '../services/aiTestLibrary.js';
import { Button, Card } from '../components/ui/index.js';
import GoldChallenge, {GoldSwitch, GoldMedal} from '../components/training/GoldChallenge.jsx';
import './my-tests.css';

const date = value => new Date(value).toLocaleDateString(uiLocale,{day:'numeric',month:'short',year:'numeric'});
const lines = value => value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const statusClass = status => ({'In progress':'progress','Archived':'archived','Needs practice':'practice','New':'new'}[status]);
const modes = test => [...new Set(test.queue.map(w=>w.q.autoMechanic))];
const testType = test => test.queue.every(w=>w.q.type==='photo') ? uiText('Visual Clue') : modes(test).length>1 ? uiText('Multiple choice + answer tiles') : AI_MODES[modes(test)[0]];
function LibraryArt({empty=false}) {
  return <svg className={empty?'library-art empty-art':'library-art'} viewBox="0 0 124 102" fill="none" aria-hidden="true">
    <ellipse cx="62" cy="92" rx="42" ry="6" fill="#cfe7e2"/><rect x="26" y="18" width="64" height="70" rx="12" transform="rotate(-10 26 18)" fill="#92d5c9"/>
    <rect x="38" y="12" width="65" height="76" rx="11" fill="#fafffe" stroke="#78bcb1" strokeWidth="2"/><rect x="47" y="23" width="22" height="5" rx="2.5" fill="#b5ded7"/>
    {[39,55,71].map(y=><g key={y}><path d={`M48 ${y}l4 4 7-8`} stroke="#13897b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><path d={`M66 ${y}h26`} stroke="#c2dad5" strokeWidth="4" strokeLinecap="round"/></g>)}
    <path d="M109 14v12m-6-6h12M16 58v10m-5-5h10" stroke="#13897b" strokeWidth="2.5" strokeLinecap="round"/>
  </svg>;
}
function Status({item}) {return <span className={`library-status ${statusClass(item.status)}`}>{uiText(item.status)}</span>;}
function StageInfo({label, description}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef(null);
  const tooltip = useRef(null);
  const hideTimer = useRef(null);

  function show() {
    clearTimeout(hideTimer.current);
    setOpen(true);
  }

  function hideAfterLeaving(event) {
    if (event.pointerType === 'touch') return;
    clearTimeout(hideTimer.current);
    if (!trigger.current.matches(':focus-visible')) {
      hideTimer.current = setTimeout(() => setOpen(false), 120);
    }
  }

  useLayoutEffect(() => {
    if (!open) return;
    const bubble = tooltip.current;
    function place() {
      const anchor = trigger.current.getBoundingClientRect();
      const {width, height} = bubble.getBoundingClientRect();
      const center = anchor.left + anchor.width / 2;
      const above = anchor.top >= height + 8 || anchor.top > window.innerHeight - anchor.bottom;
      const left = Math.max(8, Math.min(center - width / 2, window.innerWidth - width - 8));
      const top = above ? anchor.top - height : anchor.bottom;
      bubble.dataset.side = above ? 'above' : 'below';
      bubble.style.left = `${left}px`;
      bubble.style.top = `${Math.max(8, Math.min(top, window.innerHeight - height - 8))}px`;
      bubble.style.setProperty('--tooltip-arrow', `${Math.max(12, Math.min(center - left, width - 12))}px`);
    }
    function dismissOutside(event) {
      if (!trigger.current.contains(event.target) && !bubble.contains(event.target)) setOpen(false);
    }
    function dismissOnEscape(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('keydown', dismissOnEscape);
    return () => {
      clearTimeout(hideTimer.current);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('keydown', dismissOnEscape);
    };
  }, [open]);

  return <>
    <Button ref={trigger} size="small" className="cycle-stage-info"
      aria-label={uiText('About {0}', uiText(label))} aria-describedby={id}
      onPointerEnter={event => { if (event.pointerType !== 'touch') show(); }}
      onPointerLeave={hideAfterLeaving}
      onFocus={event => { if (event.currentTarget.matches(':focus-visible')) show(); }}
      onBlur={() => setOpen(false)}
      onClick={() => setOpen(previous => !previous)}>
      <span aria-hidden="true">i</span>
    </Button>
    {open ? createPortal(
      <div id={id} ref={tooltip} role="tooltip" className="library-stage-tooltip lt-core-ui"
        onPointerEnter={show} onPointerLeave={hideAfterLeaving}>
        <p><strong>{uiText(label)}</strong>{uiText(description)}</p>
      </div>, document.body
    ) : <span id={id} hidden>{uiText(description)}</span>}
  </>;
}
function CycleStatus({test}) {
  if (!test.cycle) return null;
  const stage = cycleStage(test);
  const rows = [
    {
      label: 'Recognition Test', complete: !!test.cycle.recallAt, available: stage === 'standard',
      description: 'Practice recognizing the target words in the original questions. Answer every question exactly right to unlock Recall at 6:00 a.m. the next day.'
    },
    {
      label: 'Recall Test', complete: !!test.gold, available: stage === 'recall', unlock: test.cycle.recallAt,
      description: 'Type the answers to the original questions from memory. Answer every question exactly right to unlock the Golden Test at 6:00 a.m. the next day.'
    },
    {
      label: 'Golden Test', complete: false, available: stage === 'gold', unlock: test.gold?.unlockedAt,
      description: 'Type the same target words in fresh questions. Answer every question exactly right to earn a medal for each word.'
    }
  ];
  return <div className="library-cycle lt-core-ui">
    <ol className="library-cycle-stages" aria-label={uiText('Learning stages')}>
    {rows.map(({label,complete,available,unlock,description},index)=>{
      const state=complete?'complete':available?'available':unlock?'scheduled':'locked';
      const status=complete?uiText('Completed'):available?uiText('Available'):unlock?`${uiText('Unlocks')} · ${new Date(unlock).toLocaleString(uiLocale)}`:uiText('Locked');
      return <li key={label} className={`cycle-stage ${state}${index===2?' golden':''}`}>
        <div className="cycle-stage-icon" aria-hidden="true">
          {index===2?<GoldMedal locked={!available}/>:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            {complete?<path d="m5 12 4 4L19 6"/>:!available?<><rect x="6" y="10" width="12" height="10" rx="2"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/></>:index===0?<><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/></>:<><path d="m5 19 4-1 10-10-3-3L6 15zM14 7l3 3"/><path d="M12 19h7"/></>}
          </svg>}
        </div>
        <div className="cycle-stage-copy"><strong>{uiText(label)}</strong><small>{status}</small></div>
        <StageInfo label={label} description={description} />
      </li>;
    })}
    </ol>
  </div>;
}
function practiceLabel(item) {
  if (item.goldPending) return 'Resume Gold Challenge';
  if (item.pending) return 'Resume test';
  const stage=cycleStage(item.test);
  return ({recall:'Start Recall Test',gold:'Start Golden Test','waiting-recall':'Recall Test locked','waiting-gold':'Golden Test locked'})[stage] || 'Practice';
}
function SavedRoundActions({round, label, onResume, onDiscard, disabled}) {
  return <div className="lt-core-ui">
    <p className="muted library-caption">{uiText('{0} of {1} questions answered', round.answered, round.total)}</p>
    <div className="library-card-actions">
      <Button variant="primary" disabled={disabled} onClick={() => onResume(round.id)}>{uiText(label)}</Button>
      <Button disabled={disabled} onClick={() => onDiscard(round.id)}>{uiText('Discard unfinished test')}</Button>
    </div>
  </div>;
}
function TestCard({item,onOpen,onGold,onPractice,onResume,onDiscard,disabled,busy}) {
  const {test}=item;
  return <article className={`library-card${test.gold?' gold-unlocked':''}`}>
    <div className="library-gold-header"><div><div className="library-card-top"><Status item={item}/><span className="library-date">{date(test.createdAt)}</span></div>
    <button className="library-title" type="button" onClick={onOpen}>{test.title}</button>
    <p className="muted library-caption">{uiText('{0} questions',test.queue.length)} · {testType(test)}</p></div>{!test.cycle&&<GoldSwitch item={item} onOpen={onGold}/>}</div>
    <CycleStatus test={test}/>
    {test.tags.length>0&&<div className="library-tags">{test.tags.map(tag=><span key={tag}>{tag}</span>)}</div>}
    <div className="library-metrics"><div><strong>{item.attempts.length}</strong><span>{uiText('Attempts')}</span></div><div><strong>{item.best===null?'—':`${item.best}%`}</strong><span>{uiText('Best result')}</span></div></div>
    <div className="library-progress" role="progressbar" aria-label={uiText('Best result')} aria-valuenow={item.best??0} aria-valuemin={0} aria-valuemax={100}><span style={{width:`${item.best??0}%`}}/></div>
    {item.pausedRound ? <SavedRoundActions round={item.pausedRound} label={practiceLabel(item)}
      disabled={busy || disabled} onResume={onResume} onDiscard={onDiscard} /> :
      <div className="library-card-actions"><button type="button" className="primary" disabled={busy||disabled||cycleStage(test).startsWith('waiting')} onClick={onPractice}>{uiText(practiceLabel(item))} <span aria-hidden="true">→</span></button><button type="button" onClick={onOpen}>{uiText('View')}</button></div>}
  </article>;
}
function MetadataForm({test,onSave,onCancel,busy}) {
  const [title,setTitle]=useState(test.title),[tags,setTags]=useState(test.tags.join(', '));
  return <form className="library-editor" onSubmit={e=>{e.preventDefault();onSave({kind:'metadata',title,tags:tags.split(',')});}}>
    <label>{uiText('Test name')}<input value={title} onChange={e=>setTitle(e.target.value)} required maxLength={120}/></label>
    <label>{uiText('Tags (comma separated)')}<input value={tags} onChange={e=>setTags(e.target.value)} maxLength={1020}/></label>
    <div className="library-actions"><button type="submit" className="primary" disabled={busy}>{uiText('Save')}</button><button type="button" onClick={onCancel} disabled={busy}>{uiText('Cancel')}</button></div>
  </form>;
}
function QuestionEditor({word,onSave,onCancel,busy}) {
  const q=word.q;
  const [fields,setFields]=useState({prompt:q.prompt,expectedAnswer:q.answers[0],distractors:q.distractors.join('\n'),note:q.note});
  const field=(name,label,multiline,max,required=false)=><label>{uiText(label)}{multiline?<textarea rows={name==='distractors'?4:2} value={fields[name]} onChange={e=>setFields({...fields,[name]:e.target.value})} required={required} maxLength={max}/>:<input value={fields[name]} onChange={e=>setFields({...fields,[name]:e.target.value})} required={required} maxLength={max}/>}</label>;
  return <form className="library-editor" onSubmit={e=>{e.preventDefault();onSave({...fields,distractors:lines(fields.distractors)});}}>
    {field('prompt','Question',true,4000,true)}{field('expectedAnswer','Expected answer',false,300,true)}
    {q.autoMechanic==='standard'&&field('distractors','Incorrect options (one per line)',true,3010,true)}{field('note','Explanation',true,4000)}
    <p className="hint">{uiText('Editing questions starts a new test version. Previous attempts stay unchanged.')}</p>
    <div className="library-actions"><button type="submit" className="primary" disabled={busy}>{uiText('Save')}</button><button type="button" onClick={onCancel} disabled={busy}>{uiText('Cancel')}</button></div>
  </form>;
}
function QuestionList({item,mutate,busy,run}) {
  const [editing,setEditing]=useState(null);
  const {test}=item;
  return <div className="library-question-list">
    {test.queue.map((word,index)=><article key={`${test.revision}-${index}`} className="library-question">
      <span className="library-number">{String(index+1).padStart(2,'0')}</span><div className="library-question-body">
      <div className="library-question-head"><div><h3>{word.term}</h3><span className="muted">{AI_TYPES[word.q.type === 'photo' ? 'illustration' : word.q.type]} · {AI_MODES[word.q.autoMechanic]}</span></div>
      <div className="library-actions compact"><button type="button" disabled={busy||item.pending} onClick={()=>setEditing(editing===index?null:index)}>{uiText('Edit')}</button><button type="button" className="library-danger" disabled={busy||item.pending||test.queue.length===1} onClick={()=>{if(confirm(uiText('Remove this question from the test? Previous attempts and dictionary entries will stay unchanged.'))) run(()=>mutate({kind:'queue',queue:test.queue.filter((_,i)=>i!==index)}));}} aria-label={uiText('Delete question')}>×</button></div></div>
      {word.q.photo && <img className="library-visual-clue" src={word.q.photo} alt={uiText("Question image")} loading="lazy"/>}
      {editing===index?<QuestionEditor word={word} busy={busy} onCancel={()=>setEditing(null)} onSave={fields=>run(async()=>{await mutate({kind:'queue',queue:editQuestion(test,index,fields)});setEditing(null);})}/>:<><p className="library-prompt">{displayExercisePrompt(word.q.prompt)}</p><details className="library-answer"><summary>{uiText('Show answer and explanation')}</summary><p><strong>{uiText('Expected answer')}: </strong>{word.q.answers[0]}</p>{word.q.distractors.length>0&&<p>{uiText('Saved incorrect options:')} {word.q.distractors.join(' · ')}</p>}<p>{word.q.note}</p></details></>}
      </div></article>)}
  </div>;
}
function TestDetail({item,back,onPractice,onReview,onGoldPractice,onGoldReview,mode,onMode,mutate,run,busy,blocked}) {
  const {test}=item; const [tab,setTab]=useState('questions'),[metadata,setMetadata]=useState(false);
  return <div className="library-detail library-enter">
    <button type="button" className="library-back" onClick={back} disabled={busy}>← {uiText('My Tests')}</button>
    <div className={`card library-detail-header${test.gold?' gold-unlocked':''}`}><div className="library-gold-header"><div><div className="library-card-top"><Status item={item}/><span className="muted">{uiText('Version {0}',test.revision)} · {date(test.createdAt)}</span></div><h2>{test.title}</h2></div>{!test.cycle&&<GoldSwitch item={item} selected={mode==='gold'} onOpen={()=>onMode(mode==='gold'?'standard':'gold')}/>}</div>
      <CycleStatus test={test}/>
    {test.tags.length>0&&<div className="library-tags">{test.tags.map(tag=><span key={tag}>{tag}</span>)}</div>}
      {mode==='gold'&&test.gold?<div className="library-actions"><button type="button" onClick={()=>onMode('standard')} disabled={busy}>← {uiText('Original test')}</button></div>:<div className="library-actions">{!item.pending&&<button type="button" className="primary" onClick={onPractice} disabled={busy||blocked||cycleStage(test).startsWith('waiting')}>{uiText(practiceLabel(item))} →</button>}<button type="button" onClick={onReview} disabled={busy||blocked||item.pending||!item.canReview}>{uiText('Review mistakes')}</button><button type="button" onClick={()=>setMetadata(!metadata)} disabled={busy}>{uiText('Rename / tags')}</button><button type="button" disabled={busy} onClick={()=>run(()=>mutate({kind:'archive',value:!test.archived}))}>{uiText(test.archived?'Unarchive':'Archive')}</button><button type="button" className="library-danger" disabled={busy||item.pending} onClick={()=>{if(confirm(uiText('Delete this test? Its previous attempts and mastered dictionary words will remain.')))run(()=>mutate({kind:'delete'}));}}>{uiText('Delete test')}</button></div>}
      {metadata&&<MetadataForm test={test} busy={busy} onCancel={()=>setMetadata(false)} onSave={action=>run(async()=>{await mutate(action);setMetadata(false);})}/>}</div>
    {mode==='gold'&&test.gold?<GoldChallenge key={`${test.id}-${test.revision}`} item={item} busy={busy} blocked={blocked} run={run} onPractice={onGoldPractice} onReview={onGoldReview} mutate={mutate}/>:<>
    <div className="library-detail-stats"><div className="card"><strong>{test.queue.length}</strong><span>{uiText('Questions')}</span></div><div className="card"><strong>{item.attempts.length}</strong><span>{uiText('Attempts')}</span></div><div className="card"><strong>{item.best===null?'—':item.best+'%'}</strong><span>{uiText('Best result')}</span></div></div>
    <div className="card library-detail-content"><div className="library-tabs" role="tablist" aria-label={uiText('Test details')}>{[['questions',uiText('Questions')+` (${test.queue.length})`],['attempts',uiText('Attempts')+` (${item.attempts.length})`],['statistics',uiText('Statistics')]].map(([id,label])=><button type="button" key={id} role="tab" aria-selected={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</div>
    {tab==='questions'&&<QuestionList key={test.revision} item={item} mutate={mutate} busy={busy} run={run}/>}
    {tab==='attempts'&&<div className="library-attempts library-enter">{item.attempts.length===0?<p className="muted">{uiText('No attempts yet.')}</p>:item.attempts.map(r=><details key={r.id} className="library-attempt"><summary><span>{date(r.startedAt)} · {new Date(r.startedAt).toLocaleTimeString(uiLocale,{hour:'2-digit',minute:'2-digit'})} · {uiText('Version {0}',r.savedTest.revision||1)}{r.savedTest.stage==='gold'&&` · ${uiText('Gold Challenge')}`}</span><strong>{r.correct}/{r.answered} · {r.answered ? `${Math.round(r.correct/r.answered*100)}%` : '—'}{r.answered!==r.total ? ` · ${uiText('Ended early')}` : ''}</strong></summary>{r.answers.map((a,i)=><div className="library-attempt-answer" key={i}><strong>{a.term}</strong><span>{displayExercisePrompt(a.prompt)}</span><span className={a.verdict==='alternative'?'lt-alternative-text':a.ok?'good':'bad'}>{uiText('Your answer:')} {a.answer||'—'}</span><span>{uiText('Expected:')} {a.accepted[0]}</span></div>)}{!!r.reviewRounds?.length&&<div className="library-review-rounds"><h4>{uiText('Mistake review rounds ({0})',r.reviewRounds.length)}</h4>{r.reviewRounds.map(round=><p key={round.id}>{date(round.finishedAt)} · {round.correct}/{round.total}</p>)}</div>}</details>)}</div>}
    {tab==='statistics'&&<div className="library-enter library-stats"><p>{uiText('Complete the original test with 100% exact answers, then earn Gold with a perfect result on new questions.')}</p><div className="library-metrics"><div><strong>{item.completed}</strong><span>{uiText('Full attempts on this version')}</span></div><div><strong>{item.best===null?'—':item.best+'%'}</strong><span>{uiText('Best result')}</span></div></div><Status item={item}/></div>}
    </div></>}
  </div>;
}
export default function MyTests() {
  const [data,setData]=useState(null),[selected,setSelected]=useState(null),[mode,setMode]=useState('standard'),[search,setSearch]=useState(''),[status,setStatus]=useState('active'),[type,setType]=useState('all'),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const busyRef=useRef(false),seq=useRef(0);
  const [,tick]=useState(0);
  useEffect(()=>{const timer=setInterval(()=>tick(n=>n+1),15000);return()=>clearInterval(timer);},[]);
  async function refresh() {
    const token = ++seq.current;
    setError('');
    try {
      const result = await window.languageTrainer.readTestLibrary();
      if (token === seq.current) { setData(result); setError(''); }
    } catch (e) {
      if (token === seq.current) setError(e.message);
    }
  }
  useEffect(() => {
    const updated = () => { if (!document.getElementById('myTests')?.hidden) refresh(); };
    const tab = event => { if (event.detail === 'myTests') refresh(); };
    const open = event => {
      setSelected(typeof event.detail === 'string' ? event.detail : event.detail?.id);
      setMode(event.detail?.stage === 'gold' ? 'gold' : 'standard');
    };
    const saved = () => { setSelected(null); setMode('standard'); };
    window.addEventListener('trainer:library-updated', updated);
    window.addEventListener('trainer:tab', tab);
    window.addEventListener('trainer:open-test', open);
    window.addEventListener('trainer:round-saved', saved);
    updated();
    return () => {
      seq.current++;
      window.removeEventListener('trainer:library-updated', updated);
      window.removeEventListener('trainer:tab', tab);
      window.removeEventListener('trainer:open-test', open);
      window.removeEventListener('trainer:round-saved', saved);
    };
  }, []);
  const [,setClock]=useState(0);
  useEffect(()=>{const timer=setInterval(()=>setClock(n=>n+1),1000);return ()=>clearInterval(timer);},[]);
  async function run(action) {if(busyRef.current)return;busyRef.current=true;setBusy(true);setError('');try{await action();}catch(e){setError(e.message);}finally{busyRef.current=false;setBusy(false);}}
  const selectedItem=data?.items.find(i=>i.test.id===selected);
  useEffect(()=>{if(selectedItem)document.getElementById('myTests')?.scrollIntoView?.({block:'start'});},[selectedItem?.test.id]);
  async function mutate(action) {const result=await window.languageTrainer.changeLibraryTest(selectedItem.test.id,selectedItem.test.change,action);seq.current++;setData(result);if(action.kind==='delete')setSelected(null);}
  const practice=(item,stage='standard')=>run(async()=>{if(stage==='standard'&&cycleStage(item.test)==='gold'){setSelected(item.test.id);setMode('gold');}else await window.languageTrainer.practiceLibraryTest(item.test.id,stage);});
  const resume = id => run(async () => { if (!await window.languageTrainer.resumeAI(id)) await refresh(); });
  const discard = id => run(async () => { if (window.languageTrainer.discardPausedAI(id)) await refresh(); });
  const blocked=!!data?.active;
  const standaloneRounds = data?.standaloneRounds ?? [];
  const items=(data?.items||[]).filter(i=>{const t=i.test;return (status==='all'||(status==='active'?i.pending||!t.archived:status==='Archived'?t.archived:i.status===status))&&(type==='all'||(t.queue.every(w=>w.q.type==='photo') ? type==='illustration' : type==='mixed'?modes(t).length>1:modes(t).length===1&&modes(t)[0]===type))&&[t.title,...t.tags,...t.queue.map(w=>w.term)].join(' ').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());}).sort((a,b)=>Number(b.pending)-Number(a.pending)||b.test.updatedAt.localeCompare(a.test.updatedAt));
  return <section id="myTests" role="tabpanel" aria-labelledby="myTestsTab" hidden className="test-library">
    {error&&<div role="alert" className="library-error">{error}<button type="button" onClick={()=>{setError('');refresh();}}>{uiText('Try again')}</button></div>}
    {selectedItem?<TestDetail key={selectedItem.test.id} item={selectedItem} mode={mode} onMode={setMode} back={()=>{setSelected(null);setMode('standard');setError('');}} onPractice={()=>practice(selectedItem)} onReview={()=>run(()=>window.languageTrainer.reviewLibraryMistakes(selectedItem.test.id))} onGoldPractice={()=>practice(selectedItem,'gold')} onGoldReview={()=>run(()=>window.languageTrainer.reviewLibraryMistakes(selectedItem.test.id,'gold'))} mutate={mutate} run={run} busy={busy} blocked={blocked}/>:<>
      <header className="library-hero"><div><h2 className="workspace-page-title">{uiText('My Tests')}</h2><p>{uiText('Manage and practice your saved tests.')}</p><button className="primary" type="button" disabled={busy} onClick={()=>window.languageTrainer.showTab('aiTraining')}>+ {uiText('Create AI test')}</button></div><LibraryArt/></header>
      <div className="library-filters"><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={uiText('Search tests…')} aria-label={uiText('Search tests…')}/><select value={type} onChange={e=>setType(e.target.value)} aria-label={uiText('Test type')}>{[['all',uiText('All types')],['standard',AI_MODES.standard],['tiles',AI_MODES.tiles],['illustration',AI_TYPES.illustration],['mixed',uiText('Multiple choice + answer tiles')]].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><select value={status} onChange={e=>setStatus(e.target.value)} aria-label={uiText('Test status')}>{[['active',uiText('Active tests')],['all',uiText('All statuses')],...['New','In progress','Needs practice','Archived'].map(s=>[s,uiText(s)])].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>
      {!data?(!error&&<p role="status" className="muted">{uiText('Loading tests…')}</p>):items.length||standaloneRounds.length?<div className="library-grid">
        {standaloneRounds.map(round => <Card as="article" className="library-card lt-core-ui" key={round.id}>
          <h3>{uiText(round.globalReview ? 'Review Mistakes' : 'Saved test')}</h3>
          <SavedRoundActions round={round} label="Resume test" disabled={busy || blocked} onResume={resume} onDiscard={discard} />
        </Card>)}
        {items.map(item=><TestCard key={item.test.id} item={item} onOpen={()=>{setSelected(item.test.id);setMode('standard');}} onGold={()=>{setSelected(item.test.id);setMode('gold');}} onPractice={()=>practice(item)} onResume={resume} onDiscard={discard} disabled={blocked} busy={busy}/>)}
      </div>:<div className="card library-empty"><LibraryArt empty/><h2>{uiText(data.items.length?'No matching tests.':'Your test library is empty.')}</h2><p className="muted">{uiText(data.items.length?'Try changing your search or filters.':'Create an AI test to start building your library.')}</p><button type="button" onClick={()=>{if(data.items.length){setSearch('');setStatus('all');setType('all');}else window.languageTrainer.showTab('aiTraining');}}>{uiText(data.items.length?'Clear filters':'Create AI test')} →</button></div>}
    </>}
  </section>;
}
