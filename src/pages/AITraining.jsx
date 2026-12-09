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
    if (request && !confirm('Створити нову вибірку? Поточний промпт та імпортовані завдання буде замінено.')) return;
    busyRef.current = true;setBusy(true);setError('');
    try {
      const data = await window.languageTrainer.aiTrainingSource();setSource(metadata(data));
      const next = makeAIRequest(data.words, {language:data.language,type,parts,period,count:Number(count),answerMode,choiceMin:data.mechanics.choiceMin,choiceMax:data.mechanics.choiceMax,requestId:globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`});
      requestRef.current = next;setRequest(next);resetImport();
    } catch (err) {setError(err.message);} finally {busyRef.current = false;setBusy(false);}
  }
  async function copyPrompt() {
    try { await navigator.clipboard.writeText(prompt);setNotice('Промпт скопійовано. Встав його у ChatGPT.'); }
    catch { promptRef.current?.focus();promptRef.current?.select();setNotice('Скопіюй виділений промпт вручну (Ctrl+C).'); }
  }
  function validate(value, current = requestRef.current) {
    setError('');setNotice('');setQuestions(null);
    try {const result = parseAIExercises(value, current);setQuestions(result);setNotice(`Імпортовано ${result.length} завдань. Можна починати тест.`);}
    catch(err){setError(err.message);}
  }
  async function fileImport(e) {
    const file = e.target.files?.[0];e.target.value = '';
    if (!file || busyRef.current) return;
    const current = requestRef.current;
    if (file.size > AI_MAX_IMPORT_BYTES) {setError('Файл завеликий: максимум 2 МБ.');return;}
    busyRef.current = true;setBusy(true);
    try {const value = await file.text();if (requestRef.current !== current) return;setRaw(value);validate(value,current);}
    catch(err){setError('Не вдалося прочитати файл: ' + err.message);}
    finally{busyRef.current = false;setBusy(false);}
  }
  function startRun() {
    try {window.languageTrainer.startAI(request, raw);setError('');}
    catch (err) {setError(err.message);}
  }
  return <section id="aiTraining" role="tabpanel" aria-labelledby="aiTrainingTab" hidden={!active}>
    <>
      <div className="card ai-training"><div className="ai-row"><h2>AI Training</h2>{source && <span className="badge">{source.language.toUpperCase()}</span>}</div>
        <p>Створюй нові завдання зі слів свого словника за допомогою ChatGPT.</p>
        <div className="ai-settings">
          <div className="setting-block"><h3>Тип завдання</h3><Chips options={Object.entries(AI_TYPES)} selected={[type]} onChoose={setType} label="Тип завдання" /></div>
          <div className="setting-block ai-mechanics"><h3>Механіка відповіді</h3>
            <div className="ai-chips" role="group" aria-label="Механіка відповіді">
              {AI_SELECTABLE_MODES.map(id => <button key={id} type="button" disabled={typed || busy} aria-pressed={!typed && answerModes.includes(id)} onClick={() => setAnswerModes(old => old.includes(id) ? old.filter(mode => mode !== id) : [...old,id])}>{AI_MODES[id]}</button>)}
              <button type="button" disabled={busy} aria-pressed={answerMode === 'mixed'} onClick={() => {setTyped(false);setAnswerModes([...AI_SELECTABLE_MODES]);}}>Усі</button>
              <button type="button" disabled={busy || (!typed && !answerModes.length)} onClick={() => {setTyped(false);setAnswerModes([]);}}>Очистити</button>
            </div>
            <label className="sound-toggle"><input type="checkbox" checked={typed} disabled={busy} onChange={e=>setTyped(e.target.checked)} /> Письмове пригадування (100%)</label>
            <p className="hint">{typed ? 'AI створить завдання без варіантів для самостійного введення.' : !answerMode ? 'Обери хоча б одну механіку відповіді.' : 'Можна обрати кілька режимів. При складанні фрази використовуються цілі слова, а для одного слова — частини.'}</p>
          </div>
          <div className="setting-block"><div className="ai-row"><h3>{source?.language === 'de' ? 'Wortart' : 'Part of speech'}</h3><button type="button" className="ai-small" onClick={() => setParts([])}>Усі</button></div><Chips options={options} selected={parts} onChoose={id => setParts(old => old.includes(id) ? old.filter(x => x !== id) : [...old,id])} label="Частини мови"/><p className="hint">{parts.length ? 'Вибрано частин мови: ' + parts.length : 'Усі частини мови, включно з невказаними.'}</p></div>
          <div className="setting-block"><h3>Період додавання слів</h3><Chips options={Object.entries(AI_PERIODS)} selected={[period]} onChoose={setPeriod} label="Період додавання слів"/><p className="hint">За датою створення слова, не запитання.</p></div>
          <div className="setting-block"><h3><label htmlFor="aiCount">Кількість слів</label></h3><div className="ai-count"><input id="aiCount" type="number" min="1" max={AI_MAX_WORDS} step="1" value={count} onChange={e => setCount(e.target.value)} /><Chips options={[5,10,20,30,50,100].map(n=>[String(n),String(n)])} selected={[count]} onChoose={setCount} label="Готова кількість" /></div><p className="hint">Від 1 до {AI_MAX_WORDS}. Якщо слів менше, використаємо всі доступні.</p></div>
        </div>
        <p className="ai-availability" role="status">{source ? `Доступно слів: ${available} · Буде вибрано: ${validCount ? Math.min(Number(count),available) : '—'}` : 'Завантаження словника…'}</p>
        <button type="button" className="primary" onClick={generate} disabled={busy || !source || !validCount || !answerMode || available === 0}>Сформувати промпт</button>
        <p className="hint">Тільки текстові дані вибраних слів. Фото й відео не додаються. Перед надсиланням перевір промпт.</p>
      </div>
      {request && <div className="card ai-training"><h2>Промпт для ChatGPT</h2><p className="muted">{AI_TYPES[request.type]} · {request.answerMode === 'mixed' ? 'Вибір відповіді + Складання з частин' : AI_MODES[request.answerMode]} · {request.language.toUpperCase()} · {request.words.length} слів</p>
        <details><summary>Вибрані слова</summary><div className="ai-wordlist">{request.words.map(w => <span key={w.id} className="badge">{w.term}</span>)}</div></details>
        <label htmlFor="aiPrompt">Підготовлений промпт</label><textarea id="aiPrompt" ref={promptRef} value={prompt} readOnly rows={7} spellCheck={false}/>
        {prompt.length > 80000 && <p className="hint">Промпт великий. Якщо ChatGPT не прийме його, зменш кількість слів.</p>}
        <div className="actions"><button type="button" className="primary" onClick={copyPrompt}>Копіювати промпт</button><a className="ai-link" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Відкрити ChatGPT ↗</a></div>
        <p className="hint">Встав промпт у свій чат, надішли його й повернись сюди з JSON. Зміна налаштувань діє лише після нової генерації. Не оновлюй вкладку до завершення сесії.</p>
      </div>}
      {request && <div className="card ai-training"><h2>Імпорт завдань</h2><label htmlFor="aiJSON">Встав JSON відповіді</label><textarea id="aiJSON" rows={6} value={raw} disabled={busy} onChange={e=>{setRaw(e.target.value);setQuestions(null);setNotice('');setError('');}} spellCheck={false} placeholder="{ ... }" />
        <div className="actions"><button type="button" onClick={()=>validate(raw)} disabled={busy || !raw.trim()}>Перевірити та імпортувати</button><label className="ai-upload">Завантажити JSON<input type="file" accept=".json,application/json,text/plain" disabled={busy} onChange={fileImport}/></label></div>
        {questions && <button type="button" className="primary" disabled={busy} onClick={startRun}>Почати AI-тест · {questions.length}</button>}
        <p className="hint">Імпорт не додає та не змінює слова в основному словнику.</p>
      </div>}
      {error && <p className="bad ai-message" role="alert">{error}</p>}{notice && <p className="ai-message" role="status">{notice}</p>}
    </>
  </section>;
}
