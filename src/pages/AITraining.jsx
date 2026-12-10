import { uiText } from "../i18n/index.js";
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AI_TYPES, AI_MODES, AI_SELECTABLE_MODES, resolveAIAnswerMode, AI_PERIODS, AI_MAX_WORDS, AI_MAX_IMPORT_BYTES, eligibleAIWords, makeAIRequest, buildAIPrompt, parseAIExercises } from '../services/aiTraining.js';
import './AITraining.css';

// Keep only metadata in React state; large photo blobs are never retained by this page.
function metadata(data) {
  return { language: data.language, parts: data.parts, words: data.words.map(({id,term,partOfSpeech,createdAt}) => ({id,term,partOfSpeech,createdAt})) };
}
function Chips({ options, selected, onChoose, label }) {
  return <div className="ai-chips" role="group" aria-label={label}>{options.map(([id, name]) =>
    <button key={id} type="button" aria-pressed={selected.includes(id)} onClick={() => onChoose(id)}>{name}</button>)}</div>;
}
export default function AITraining() {
  const [active, setActive] = useState(false);
  const [source, setSource] = useState(null);
  const [parts, setParts] = useState([]);
  const [period, setPeriod] = useState('all');
  const [count, setCount] = useState('10');
  const [type, setType] = useState('gap');
  const [answerModes, setAnswerModes] = useState(['standard']);
  const [typed, setTyped] = useState(false);
  const answerMode = resolveAIAnswerMode(answerModes, typed);
  const [request, setRequest] = useState(null);
  const [raw, setRaw] = useState('');
  const [questions, setQuestions] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const promptRef = useRef(null);
  const requestRef = useRef(null);
  const busyRef = useRef(false);
  useEffect(() => {
    let alive = true, sequence = 0;
    const refresh = async () => {
      const token = ++sequence;
      try { const data = await window.languageTrainer.aiTrainingSource(); if (alive && token === sequence) setSource(metadata(data)); }
      catch (err) { if (alive && token === sequence) {setSource(null);setError(err.message);} }
    };
    const onTab = event => { const selected = event.detail === 'aiTraining' && !window.languageTrainer?.aiRunActive(); setActive(selected); if (selected) refresh(); else sequence++; };
    window.addEventListener('trainer:tab', onTab);
    // The legacy runtime restores a saved tab after initialization.
    if (!document.getElementById('aiTraining')?.hidden) {setActive(true);refresh();}
    return () => {alive = false;window.removeEventListener('trainer:tab', onTab);};
  }, []);
  const options = source?.parts || [];
  const available = useMemo(() => source ? eligibleAIWords(source.words, { parts, period }).length : 0, [source, parts, period]);
  const validCount = /^\d+$/.test(count) && Number(count) >= 1 && Number(count) <= AI_MAX_WORDS;
  const prompt = useMemo(() => request ? buildAIPrompt(request) : '', [request]);
  function resetImport() { setRaw('');setQuestions(null);setNotice('');setError(''); }
  async function generate() {
    if (busyRef.current || !validCount || !answerMode) return;
    if (request && !confirm(uiText("Create a new selection? The current prompt and imported exercises will be replaced."))) return;
    busyRef.current = true;setBusy(true);setError('');
    try {
      const data = await window.languageTrainer.aiTrainingSource();setSource(metadata(data));
      const next = makeAIRequest(data.words, {language:data.language,type,parts,period,count:Number(count),answerMode,choiceMin:data.mechanics.choiceMin,choiceMax:data.mechanics.choiceMax,requestId:globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`});
      requestRef.current = next;setRequest(next);resetImport();
    } catch (err) {setError(err.message);} finally {busyRef.current = false;setBusy(false);}
  }
  async function copyPrompt() {
    try { await navigator.clipboard.writeText(prompt);setNotice(uiText("Prompt copied. Paste it into ChatGPT.")); }
    catch { promptRef.current?.focus();promptRef.current?.select();setNotice(uiText("Copy the selected prompt manually (Ctrl+C).")); }
  }
  function validate(value, current = requestRef.current) {
    setError('');setNotice('');setQuestions(null);
    try {const result = parseAIExercises(value, current);setQuestions(result);setNotice(uiText("Imported {0} exercises. You can start the test.", result.length));}
    catch(err){setError(err.message);}
  }
  async function fileImport(e) {
    const file = e.target.files?.[0];e.target.value = '';
    if (!file || busyRef.current) return;
    const current = requestRef.current;
    if (file.size > AI_MAX_IMPORT_BYTES) {setError(uiText("File too large: maximum 2 MB."));return;}
    busyRef.current = true;setBusy(true);
    try {const value = await file.text();if (requestRef.current !== current) return;setRaw(value);validate(value,current);}
    catch(err){setError(uiText("Could not read the file:") + " " + err.message);}
    finally{busyRef.current = false;setBusy(false);}
  }
  function startRun() {
    try {window.languageTrainer.startAI(request, raw);setError('');}
    catch (err) {setError(err.message);}
  }
  return <section id="aiTraining" role="tabpanel" aria-labelledby="aiTrainingTab" hidden={!active}>
    <>
      <div className="card ai-training"><div className="ai-row"><h2>{uiText("AI Training")}</h2>{source && <span className="badge">{source.language.toUpperCase()}</span>}</div>
        <p>{uiText("Create exercises from your dictionary with ChatGPT.")}</p>
        <div className="ai-settings">
          <div className="setting-block"><h3>{uiText("Exercise type")}</h3><Chips options={Object.entries(AI_TYPES)} selected={[type]} onChoose={setType} label={uiText("Exercise type")} /></div>
          <div className="setting-block ai-mechanics"><h3>{uiText("Answer mode")}</h3>
            <div className="ai-chips" role="group" aria-label={uiText("Answer mode")}>
              {AI_SELECTABLE_MODES.map(id => <button key={id} type="button" disabled={typed || busy} aria-pressed={!typed && answerModes.includes(id)} onClick={() => setAnswerModes(old => old.includes(id) ? old.filter(mode => mode !== id) : [...old,id])}>{AI_MODES[id]}</button>)}
              <button type="button" disabled={busy} aria-pressed={answerMode === 'mixed'} onClick={() => {setTyped(false);setAnswerModes([...AI_SELECTABLE_MODES]);}}>{uiText("All")}</button>
              <button type="button" disabled={busy || (!typed && !answerModes.length)} onClick={() => {setTyped(false);setAnswerModes([]);}}>{uiText("Clear")}</button>
            </div>
            <label className="sound-toggle"><input type="checkbox" checked={typed} disabled={busy} onChange={e=>setTyped(e.target.checked)} />{" " + uiText("Written recall (100%)")}</label>
            <p className="hint">{typed ? uiText("AI will create exercises without answer options for written recall.") : !answerMode ? uiText("Select at least one answer mode.") : uiText("Select one or more modes. Phrase tiles contain whole words; single-word tiles contain fragments.")}</p>
          </div>
          <div className="setting-block"><div className="ai-row"><h3>{uiText("Part of speech")}</h3><button type="button" className="ai-small" onClick={() => setParts([])}>{uiText("All")}</button></div><Chips options={options} selected={parts} onChoose={id => setParts(old => old.includes(id) ? old.filter(x => x !== id) : [...old,id])} label={uiText("Parts of speech")}/><p className="hint">{parts.length ? uiText("Selected parts of speech:") + " " + parts.length : uiText("All parts of speech, including unspecified.")}</p></div>
          <div className="setting-block"><h3>{uiText("Word creation period")}</h3><Chips options={Object.entries(AI_PERIODS)} selected={[period]} onChoose={setPeriod} label={uiText("Word creation period")}/><p className="hint">{uiText("Based on word creation date, not question date.")}</p></div>
          <div className="setting-block"><h3><label htmlFor="aiCount">{uiText("Number of words")}</label></h3><div className="ai-count"><input id="aiCount" type="number" min="1" max={AI_MAX_WORDS} step="1" value={count} onChange={e => setCount(e.target.value)} /><Chips options={[5,10,20,30,50,100].map(n=>[String(n),String(n)])} selected={[count]} onChoose={setCount} label={uiText("Preset word count")} /></div><p className="hint">{uiText("From 1 to {0}. If there are fewer words, all available words are used.", AI_MAX_WORDS)}</p></div>
        </div>
        <p className="ai-availability" role="status">{source ? uiText("Available words: {0} · Selected: {1}", available, validCount ? Math.min(Number(count),available) : '—') : uiText("Loading dictionary…")}</p>
        <button type="button" className="primary" onClick={generate} disabled={busy || !source || !validCount || !answerMode || available === 0}>{uiText("Generate prompt")}</button>
        <p className="hint">{uiText("Only text from selected words is included, not photos or videos. Review the prompt before sending.")}</p>
      </div>
      {request && <div className="card ai-training"><h2>{uiText("Prompt for ChatGPT")}</h2><p className="muted">{AI_TYPES[request.type]} · {request.answerMode === 'mixed' ? uiText("Multiple choice + answer tiles") : AI_MODES[request.answerMode]} · {request.language.toUpperCase()} · {request.words.length}{" " + uiText("words")}</p>
        <details><summary>{uiText("Selected words")}</summary><div className="ai-wordlist">{request.words.map(w => <span key={w.id} className="badge">{w.term}</span>)}</div></details>
        <label htmlFor="aiPrompt">{uiText("Prepared prompt")}</label><textarea id="aiPrompt" ref={promptRef} value={prompt} readOnly rows={7} spellCheck={false}/>
        {prompt.length > 80000 && <p className="hint">{uiText("The prompt is large. If ChatGPT cannot accept it, reduce the word count.")}</p>}
        <div className="actions"><button type="button" className="primary" onClick={copyPrompt}>{uiText("Copy prompt")}</button><a className="ai-link" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">{uiText("Open ChatGPT ↗")}</a></div>
        <p className="hint">{uiText("Paste the prompt into your chat, send it and return here with the JSON. Settings changes apply after generating a new prompt. Do not reload before finishing the session.")}</p>
      </div>}
      {request && <div className="card ai-training"><h2>{uiText("Import exercises")}</h2><label htmlFor="aiJSON">{uiText("Paste the JSON response")}</label><textarea id="aiJSON" rows={6} value={raw} disabled={busy} onChange={e=>{setRaw(e.target.value);setQuestions(null);setNotice('');setError('');}} spellCheck={false} placeholder="{ ... }" />
        <div className="actions"><button type="button" onClick={()=>validate(raw)} disabled={busy || !raw.trim()}>{uiText("Validate and import")}</button><label className="ai-upload">{uiText("Upload JSON")}<input type="file" accept=".json,application/json,text/plain" disabled={busy} onChange={fileImport}/></label></div>
        {questions && <button type="button" className="primary" disabled={busy} onClick={startRun}>{uiText("Start AI test ·") + " "}{questions.length}</button>}
        <p className="hint">{uiText("Import does not add or modify words in the dictionary.")}</p>
      </div>}
      {error && <p className="bad ai-message" role="alert">{error}</p>}{notice && <p className="ai-message" role="status">{notice}</p>}
    </>
  </section>;
}
