import React from 'react';
import {uiText} from '../../i18n/index.js';
import {GOLD_MEDAL_TYPES} from '../../services/goldMastery.js';
import {LEVELS,dateKey} from '../../services/assessments/model.js';
import {WORD_COUNTS,DURATIONS,TOPICS,TOPIC_LABELS,medalCeiling} from '../../services/assessments/policy.js';

export const defaultSetup = {medals:GOLD_MEDAL_TYPES.map(m=>m.kind),from:'',to:'',count:60,minutes:45,level:'B1',category:'ielts',topic:TOPICS.ielts[0],detail:''};
export const rewardName = kind => kind === 'diamond' ? 'Diamond' : 'Platinum';
export default function AssessmentSetup({settings,onChange,eligible,busy,onSubmit}) {
  const {medals,from,to,count,minutes,level,category,topic,detail}=settings;
  const change=(key,value)=>onChange({...settings,[key]:value});
  const ceiling=medalCeiling(count,minutes);
  return <form className="card assessment-form" onSubmit={onSubmit}>
    <h3>{uiText('Create an assessment')}</h3>
    <p className="muted">{uiText('Choose vocabulary by the date its medal was earned.')}</p>
    <fieldset><legend>{uiText('Achievements')}</legend><div className="assessment-chips">
      {GOLD_MEDAL_TYPES.map(m=><button type="button" key={m.kind} aria-pressed={medals.includes(m.kind)} disabled={busy} onClick={()=>change('medals',medals.includes(m.kind)?medals.filter(x=>x!==m.kind):[...medals,m.kind])}>{m.symbol} {uiText(m.label)}</button>)}
    </div></fieldset>
    <div className="assessment-grid">
      <label>{uiText('From date')}<input type="date" value={from} max={to||dateKey(Date.now())} disabled={busy} onChange={e=>change('from',e.target.value)}/></label>
      <label>{uiText('To date')}<input type="date" value={to} min={from||undefined} max={dateKey(Date.now())} disabled={busy} onChange={e=>change('to',e.target.value)}/></label>
    </div>
    <div className="assessment-available" role="status">{uiText('{0} eligible words',eligible.length)} · {uiText('At least 60 words are required for new assessments.')}</div>
    <fieldset><legend>{uiText('Number of words')}</legend><div className="assessment-option-grid">
      {WORD_COUNTS.map(n=><button key={n} type="button" aria-pressed={count===n} disabled={busy||eligible.length<n} onClick={()=>change('count',n)}><strong>{n}</strong><small>{uiText('words')}</small></button>)}
    </div></fieldset>
    <fieldset><legend>{uiText('Time limit')}</legend><div className="assessment-option-grid assessment-duration-grid">
      {DURATIONS.map(n=><button key={n} type="button" aria-pressed={minutes===n} disabled={busy} onClick={()=>change('minutes',n)}><strong>{n}</strong><small>{uiText('minutes')}</small></button>)}
    </div></fieldset>
    {count>=120&&minutes<45&&<p className="assessment-time-note">{uiText('Choose a larger time limit for long assessments.')}</p>}
    <div className={`assessment-reward-preview ${ceiling}`}>
      <span className={`word-medal word-medal-${ceiling}`} aria-hidden="true"><span className="word-medal-face">{ceiling==='diamond'?'◆':'✧'}</span></span>
      <div><strong>{uiText('Available reward: {0}',uiText(rewardName(ceiling)))}</strong><p>{uiText(ceiling==='diamond'?'Submit all required answers before the deadline to qualify for Diamond.':'Diamond requires at least 120 words and 45 minutes.')}</p><small>{uiText('Only successfully assessed words receive a medal. Early or timed-out submissions qualify for Platinum only.')}</small></div>
    </div>
    <fieldset><legend>{uiText('Assessment topic')}</legend><div className="assessment-option-grid assessment-topic-grid">
      {Object.entries(TOPIC_LABELS).map(([k,label])=><button key={k} type="button" aria-pressed={category===k} disabled={busy} onClick={()=>onChange({...settings,category:k,topic:TOPICS[k][0]})}><span aria-hidden="true">{({ielts:'▤',gaming:'◇',casual:'☕'})[k]}</span><strong>{uiText(label)}</strong></button>)}
    </div></fieldset>
    <div className="assessment-grid"><label>{uiText('Topic')}
      <select value={topic} disabled={busy} onChange={e=>change('topic',e.target.value)}>{TOPICS[category].map(t=><option key={t} value={t}>{uiText(t)}</option>)}</select></label>
      <label>{uiText('Language level')}<select value={level} disabled={busy} onChange={e=>change('level',e.target.value)}>{LEVELS.map(l=><option key={l}>{l}</option>)}</select></label></div>
    <label>{uiText('Additional topic details (optional)')}<textarea value={detail} maxLength={500} rows={2} disabled={busy} placeholder={uiText('For example: The Witcher 3')} onChange={e=>change('detail',e.target.value)}/></label>
    <button className="primary" disabled={busy||count>eligible.length||!medals.length||!!(from&&to&&from>to)}>{uiText('Generate assessment')} →</button>
  </form>;
}
