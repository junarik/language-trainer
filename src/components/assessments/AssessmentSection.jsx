import React from 'react';
import {uiText} from '../../i18n/index.js';
import {OPEN, TYPES, minimumWords, wordCount} from '../../services/assessments/model.js';

// Only the explicit ** emphasis syntax is supported; AI text is never HTML.
function Emphasis({text}) {return text.split(/(\*\*[^*]+\*\*)/g).map((part,i)=>part.startsWith('**')&&part.endsWith('**')?<mark key={i}>{part.slice(2,-2)}</mark>:<React.Fragment key={i}>{part}</React.Fragment>);}
function Ordering({tokens,value,onChange,disabled}) {
  // Store token indices, not labels, to allow repeated words .
  const [picked,setPicked]=React.useState(()=>{
    const result=[];let rest=value;
    while(rest){const i=tokens.findIndex((t,j)=>!result.includes(j)&&(rest===t||rest.startsWith(t+' ')));if(i<0)return [];result.push(i);rest=rest.slice(tokens[i].length).trimStart();}return result;
  });
  function update(next){setPicked(next);onChange(next.map(i=>tokens[i]).join(' '));}
  return <div className="assessment-order"><div className="assessment-built" aria-label={uiText('Your sentence')}>{picked.length?picked.map(i=><button type="button" key={i} disabled={disabled} onClick={()=>update(picked.filter(j=>j!==i))}>{tokens[i]}</button>):<span className="muted">{uiText('Select words in order.')}</span>}</div><div className="assessment-chips">{tokens.map((t,i)=><button type="button" key={i} disabled={disabled||picked.includes(i)} onClick={()=>update([...picked,i])}>{t}</button>)}</div><button type="button" disabled={disabled||!picked.length} onClick={()=>update([])}>{uiText('Clear sentence')}</button></div>;
}
function BankAnswer({value,change,bank,disabled,label}) {return <div className="assessment-bank-answer"><input aria-label={label} maxLength={500} value={value} disabled={disabled} onChange={e=>change(e.target.value)} placeholder={uiText('Type your answer')}/><select aria-label={uiText('Choose an answer')+' '+label} disabled={disabled} value={bank.includes(value)?value:''} onChange={e=>change(e.target.value)}><option value="">{uiText('Choose from the word bank')}</option>{bank.map(v=><option key={v}>{v}</option>)}</select></div>;}
export default function AssessmentSection({assessment,index,answers,onChange,disabled=false,result=false}) {
  const section=assessment.sections[index],{kind,material}=section,open=OPEN.includes(kind),min=minimumWords(kind,assessment.level);
  const label=i=>uiText('Answer {0}',i+1), value=i=>answers[i]||'', change=(i,v)=>onChange(i,v);
  return <article className="card assessment-section" key={index}><div className="assessment-section-heading"><span className="assessment-kicker">{uiText('Section {0} of {1}',index+1,assessment.sections.length)}</span><h3>{uiText(TYPES[kind])}</h3></div>
    {kind==='gaps'&&<><p>{uiText('Fill each numbered gap. Type your answer or use the word bank.')}</p><div className="assessment-passage">{material.passage.split(/(\[\[\d+\]\])/g).map((part,i)=>{const match=part.match(/^\[\[(\d+)\]\]$/);return match?<span key={i} className="assessment-inline-gap" title={label(Number(match[1])-1)}>{match[1]}. {value(Number(match[1])-1)||'_______'}</span>:<React.Fragment key={i}>{part}</React.Fragment>;})}</div></>}
    {kind==='reading'&&<div className="assessment-passage">{material.passage}</div>}
    {!result&&material.bank.length>0&&<div className="assessment-chips assessment-bank" aria-label={uiText('Word bank')}>{material.bank.map(word=><span key={word}>{word}</span>)}</div>}
    {material.items.map((item,i)=><div className="assessment-item" key={i}><div className="assessment-question"><span className="assessment-number">{i+1}</span><div><p><Emphasis text={item.prompt}/></p>{open&&<div className="assessment-targets">{uiText('Target vocabulary')}: {item.wordIds.map(id=>assessment.words.find(w=>w.id===id).term).join(' · ')}</div>}</div></div>
      {result?<div className="assessment-feedback"><p><strong>{uiText('Your answer')}: </strong>{value(i)}</p><p><strong>{section.grades[i].points}/2 · </strong>{section.grades[i].feedback}</p></div>:kind==='ordering'?<Ordering key={`${assessment.id}:${index}:${i}`} tokens={item.tokens} value={value(i)} onChange={v=>change(i,v)} disabled={disabled}/>:open?<><textarea aria-label={label(i)} rows={['reading','writing','situation'].includes(kind)?6:3} maxLength={12000} value={value(i)} disabled={disabled} onChange={e=>change(i,e.target.value)}/><small className="muted">{uiText('{0} words · minimum {1}',wordCount(value(i)),min)}</small></>:material.bank.length?<BankAnswer label={label(i)} value={value(i)} change={v=>change(i,v)} bank={material.bank} disabled={disabled}/>:<input aria-label={label(i)} maxLength={500} value={value(i)} disabled={disabled} onChange={e=>change(i,e.target.value)} placeholder={uiText('Type your answer')}/>}
    </div>)}
  </article>;
}
