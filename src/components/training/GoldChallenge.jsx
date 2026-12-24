import React, {useEffect, useRef, useState} from 'react';
import {uiText} from '../../i18n/index.js';
import {cycleStage} from '../../services/learningCycle.js';
import {goldRequest, goldPrompt, goldQueue} from '../../services/aiTestLibrary.js';
import {medalKind, medalLabel} from '../../services/goldMastery.js';
import {chatgptStatus, generateWithChatGPT} from '../../services/chatgptConnection.js';

export function GoldMedal({locked=false}) {
  return <svg viewBox="0 0 64 72" className={`gold-medal-art${locked?' locked':''}`} aria-hidden="true">
    <path d="M20 33L12 67l14-8 7 9 10-35M32 33l8 34 8-8 12 6-10-33" fill="currentColor"/>
    <circle cx="32" cy="26" r="23" fill="#b88b38"/><circle cx="32" cy="26" r="21" fill="#f2cf72"/>
    <circle cx="32" cy="26" r="16" fill="#fff1bd" stroke="#d5ab52" strokeWidth="1.5"/>
    {locked?<g fill="none" stroke="#6e7788" strokeWidth="3" strokeLinecap="round"><rect x="23" y="25" width="18" height="13" rx="3"/><path d="M27 25v-5a5 5 0 0 1 10 0v5"/></g>:<path d="M32 12l4.2 9 10 1.3-7.3 7 1.8 10-8.7-5-8.7 5 1.8-10-7.3-7 10-1.3Z" fill="#b58730"/>}
  </svg>;
}
export function GoldSwitch({item,onOpen,selected=false}) {
  if (item.test.queue?.some(word => word.q.type === 'photo')) return null;
  const unlocked=!!item.test.gold && (!item.test.cycle || cycleStage(item.test)==='gold');
  return <button type="button" className={`gold-switch ${unlocked?'unlocked':'locked'}`} onClick={onOpen} disabled={!unlocked} aria-pressed={unlocked?selected:undefined} title={uiText(unlocked?'Open Gold Challenge':'Get 100% in the original test to unlock Gold Challenge.')}>
    <GoldMedal locked={!unlocked}/><span><strong>{uiText('Gold Challenge')}</strong><small>{uiText(unlocked?'Unlocked':'Locked')}</small></span>
  </button>;
}
export default function GoldChallenge({item,blocked,busy,run,onPractice,onReview,mutate}) {
  const {test}=item;
  const [generating,setGenerating]=useState(false),[manual,setManual]=useState(null),[raw,setRaw]=useState(''),[copied,setCopied]=useState(false);
  const controller=useRef(null);
  useEffect(()=>{
    const leave=e=>{if(e.detail!=='myTests')controller.current?.abort();};
    window.addEventListener('trainer:tab',leave);
    return ()=>{controller.current?.abort();window.removeEventListener('trainer:tab',leave);};
  },[]);
  const createRequest=()=>goldRequest(test,globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`);
  async function generate(){
    const request=createRequest(), prompt=goldPrompt(test,request), abort=new AbortController();
    controller.current=abort;setGenerating(true);setManual(null);
    try {await run(async()=>{
      const state=await chatgptStatus(abort.signal);
      if(abort.signal.aborted)return;
      if(!state.connected){setManual({request,prompt});return;}
      try {
        const response=await generateWithChatGPT(prompt,state.activeId,abort.signal);
        if(abort.signal.aborted)return;
        await mutate({kind:'gold-queue',queue:goldQueue(test,request,response)});
        if(!abort.signal.aborted)await window.languageTrainer.practiceLibraryTest(test.id,'gold');
      } catch(error){if(!abort.signal.aborted){setManual({request,prompt});throw error;}}
    });}finally{controller.current=null;setGenerating(false);}
  }
  function importManual(){run(async()=>{
    await mutate({kind:'gold-queue',queue:goldQueue(test,manual.request,raw)});
    setManual(null);setRaw('');await window.languageTrainer.practiceLibraryTest(test.id,'gold');
  });}
  const locked=!!test.cycle && cycleStage(test)!=='gold';
  const disabled=busy||blocked||test.archived||locked;
  const resume=item.goldPending;
  return <section className="gold-challenge-panel library-enter">
    <div className="gold-challenge-hero"><div><p className="gold-kicker">{uiText('Gold Challenge')}</p><h3>{uiText('Prove your knowledge')}</h3><p>{uiText('Same words. New questions. Earn a medal for every word with a perfect result.')}</p></div><GoldMedal/></div>
    <div className="gold-challenge-stats"><div><strong>{test.queue.length}</strong><span>{uiText('Questions')}</span></div><div><strong>{item.goldAttempts}</strong><span>{uiText('Full attempts')}</span></div><div><strong>{item.goldBest===null?'—':`${item.goldBest}%`}</strong><span>{uiText('Best result')}</span></div></div>
    <p className="gold-reward-note">{uiText('Reward: {0}',uiText(medalLabel(medalKind(test.queue, test.gold?.queue, !!test.cycle && !!test.gold))))}<br/>{uiText('After a perfect Gold Challenge, this test is removed from My Tests. Your medals and history remain.')}</p>
    <div className="library-actions">
      <button type="button" className="gold-primary" disabled={locked||busy||test.archived||(blocked&&!resume)} onClick={test.gold.queue?onPractice:()=>{generate().catch(error=>run(()=>{throw error;}));}}>{uiText(generating?'Generating new questions…':resume?'Resume Gold Challenge':test.gold.queue?'Practice Gold Challenge':'Start Gold Challenge')} →</button>
      {generating&&<button type="button" onClick={()=>controller.current?.abort()}>{uiText('Cancel')}</button>}
      {test.gold.queue&&<button type="button" disabled={disabled||!item.canReviewGold} onClick={onReview}>{uiText('Review mistakes')}</button>}
      {!test.gold.queue&&!manual&&!generating&&<button type="button" disabled={disabled} onClick={()=>run(()=>{const request=createRequest();setManual({request,prompt:goldPrompt(test,request)});})}>{uiText('Use manual generation')}</button>}
    </div>
    {generating&&<div className="gold-loading" role="status" aria-label={uiText('Generating new questions…')}><span/></div>}
    {manual&&!test.gold.queue&&<div className="library-editor"><label>{uiText('Prepared prompt')}<textarea readOnly value={manual.prompt} rows={5}/></label><div className="library-actions"><button type="button" onClick={()=>run(async()=>{await navigator.clipboard.writeText(manual.prompt);setCopied(true);})}>{uiText(copied?'Copied!':'Copy prompt')}</button><a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">{uiText('Open ChatGPT ↗')}</a></div><label>{uiText('Paste the JSON response')}<textarea rows={5} value={raw} onChange={e=>setRaw(e.target.value)}/></label><div className="library-actions"><button type="button" className="gold-primary" disabled={disabled||!raw.trim()} onClick={importManual}>{uiText('Validate and import')}</button><button type="button" disabled={busy} onClick={()=>{setManual(null);setRaw('');}}>{uiText('Cancel')}</button></div></div>}
    {test.gold.queue&&<details className="gold-question-list"><summary>{uiText('Questions')} ({test.gold.queue.length})</summary>{test.gold.queue.map((w,i)=><div key={w.id} className="library-question"><span className="library-number">{i+1}</span><div className="library-question-body"><strong>{w.term}</strong><p>{w.q.prompt}</p><details className="library-answer"><summary>{uiText('Show answer and explanation')}</summary><p>{w.q.answers.join(' · ')}</p><p>{w.q.note}</p></details></div></div>)}</details>}
  </section>;
}
