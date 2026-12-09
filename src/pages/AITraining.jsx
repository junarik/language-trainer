import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AI_TYPES, AI_PERIODS, AI_MAX_WORDS, AI_MAX_IMPORT_BYTES, eligibleAIWords, makeAIRequest, buildAIPrompt, parseAIExercises, isAIAnswerCorrect } from '../services/aiTraining.js';
import './AITraining.css';

// Keep only metadata in React state; large photo blobs are never retained by this page.
function metadata(data) {
  return { language: data.language, parts: data.parts, words: data.words.map(({id,term,partOfSpeech,createdAt}) => ({id,term,partOfSpeech,createdAt})) };
}
function Chips({ options, selected, onChoose, label }) {
  return <div className="ai-chips" role="group" aria-label={label}>{options.map(([id, name]) =>
    <button key={id} type="button" aria-pressed={selected.includes(id)} onClick={() => onChoose(id)}>{name}</button>)}</div>;
}
function ExerciseRun({ questions, request, onExit }) {
  const [results, setResults] = useState([]);
  const [answer, setAnswer] = useState('');
  const [index, setIndex] = useState(0);
  const q = questions[index];
  const feedback = results[index];
  const finished = index >= questions.length;
  function check(skip = false) {
    if (!q || feedback || (!skip && !answer.trim())) return;
    setResults(old => old.length !== index ? old : [...old, { answer: skip ? '' : answer.trim(), correct: !skip && isAIAnswerCorrect(q, answer) }]);
  }
  function next() { if (!feedback) return; setIndex(index + 1); setAnswer(''); }
  return <div className="card ai-run">
    {finished ? <><h2>Результат AI Training</h2><p className="ai-score">{results.filter(r => r.correct).length} / {questions.length}</p><p className="hint">Результати цієї сесії не змінюють основну статистику словника.</p>
      <details><summary>Переглянути відповіді</summary>{questions.map((item, i) => <div key={item.wordId} className="ai-review"><p>{i + 1}. {item.prompt}</p><p className={results[i].correct ? 'good' : 'bad'}>Твоя відповідь: {results[i].answer || '—'}</p><p>Правильна відповідь: <strong>{item.expectedAnswer}</strong></p><p className="hint">{item.explanation}</p></div>)}</details>
      <div className="actions"><button type="button" className="primary" onClick={() => {setIndex(0);setResults([]);setAnswer('');}}>Повторити тест</button><button type="button" onClick={onExit}>До налаштувань</button></div></> : <>
      <div className="ai-row"><span className="badge">{AI_TYPES[request.type]}</span><span className="muted">{index + 1} / {questions.length}</span></div>
      <progress value={results.length} max={questions.length} aria-label="Прогрес AI-тесту" />
      <p className="ai-question" lang={request.language}>{q.prompt}</p>
      <form onSubmit={e => { e.preventDefault(); check(); }}>
        <label htmlFor="aiAnswer">Твоя відповідь</label><input id="aiAnswer" key={q.wordId} lang={request.language} autoComplete="off" autoCapitalize="off" spellCheck={false} value={answer} disabled={!!feedback} onChange={e => setAnswer(e.target.value)} />
        <div className="actions">{feedback ? <button type="button" className="primary" onClick={next}>{index + 1 === questions.length ? 'Результат' : 'Далі'}</button> : <><button type="submit" className="primary" disabled={!answer.trim()}>Перевірити</button><button type="button" onClick={() => check(true)}>Не знаю</button></>}</div>
      </form>
      {feedback && <div className="ai-feedback" role="status"><p className={feedback.correct ? 'good' : 'bad'}>{feedback.correct ? 'Правильно!' : 'Неправильно'}</p><p>Відповідь: <strong>{q.expectedAnswer}</strong></p>{q.acceptedAlternatives.length > 0 && <p className="hint">Альтернативи: {q.acceptedAlternatives.join(', ')}</p>}<p lang={request.language}>{q.explanation}</p></div>}
      <button type="button" onClick={() => { if (confirm('Завершити AI-тест без збереження результатів?')) onExit(); }}>Завершити тест</button>
    </>}
  </div>;
}
export default function AITraining() {
  const [active, setActive] = useState(false);
  const [source, setSource] = useState(null);
  const [parts, setParts] = useState([]);
  const [period, setPeriod] = useState('all');
  const [count, setCount] = useState('10');
  const [type, setType] = useState('gap');
  const [request, setRequest] = useState(null);
  const [raw, setRaw] = useState('');
  const [questions, setQuestions] = useState(null);
  const [running, setRunning] = useState(false);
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
    const onTab = event => { const selected = event.detail === 'aiTraining'; setActive(selected); if (selected) refresh(); else sequence++; };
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
    if (busyRef.current || !validCount) return;
    if (request && !confirm('Створити нову вибірку? Поточний промпт та імпортовані завдання буде замінено.')) return;
    busyRef.current = true;setBusy(true);setError('');
    try {
      const data = await window.languageTrainer.aiTrainingSource();setSource(metadata(data));
      const next = makeAIRequest(data.words, {language:data.language,type,parts,period,count:Number(count),requestId:globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`});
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
  return <section id="aiTraining" role="tabpanel" aria-labelledby="aiTrainingTab" hidden={!active}>
    {running && request && questions ? <ExerciseRun key={request.requestId} questions={questions} request={request} onExit={() => setRunning(false)} /> : <>
      <div className="card ai-training"><div className="ai-row"><h2>AI Training</h2>{source && <span className="badge">{source.language.toUpperCase()}</span>}</div>
        <p>Створюй нові завдання зі слів свого словника за допомогою ChatGPT.</p>
        <div className="ai-settings">
          <div className="setting-block"><h3>Тип завдання</h3><Chips options={Object.entries(AI_TYPES)} selected={[type]} onChoose={setType} label="Тип завдання" /></div>
          <div className="setting-block"><div className="ai-row"><h3>{source?.language === 'de' ? 'Wortart' : 'Part of speech'}</h3><button type="button" className="ai-small" onClick={() => setParts([])}>Усі</button></div><Chips options={options} selected={parts} onChoose={id => setParts(old => old.includes(id) ? old.filter(x => x !== id) : [...old,id])} label="Частини мови"/><p className="hint">{parts.length ? 'Вибрано частин мови: ' + parts.length : 'Усі частини мови, включно з невказаними.'}</p></div>
          <div className="setting-block"><h3>Період додавання слів</h3><Chips options={Object.entries(AI_PERIODS)} selected={[period]} onChoose={setPeriod} label="Період додавання слів"/><p className="hint">За датою створення слова, не запитання.</p></div>
          <div className="setting-block"><h3><label htmlFor="aiCount">Кількість слів</label></h3><div className="ai-count"><input id="aiCount" type="number" min="1" max={AI_MAX_WORDS} step="1" value={count} onChange={e => setCount(e.target.value)} /><Chips options={[5,10,20,30,50,100].map(n=>[String(n),String(n)])} selected={[count]} onChoose={setCount} label="Готова кількість" /></div><p className="hint">Від 1 до {AI_MAX_WORDS}. Якщо слів менше, використаємо всі доступні.</p></div>
        </div>
        <p className="ai-availability" role="status">{source ? `Доступно слів: ${available} · Буде вибрано: ${validCount ? Math.min(Number(count),available) : '—'}` : 'Завантаження словника…'}</p>
        <button type="button" className="primary" onClick={generate} disabled={busy || !source || !validCount || available === 0}>Сформувати промпт</button>
        <p className="hint">Тільки текстові дані вибраних слів. Фото й відео не додаються. Перед надсиланням перевір промпт.</p>
      </div>
      {request && <div className="card ai-training"><h2>Промпт для ChatGPT</h2><p className="muted">{AI_TYPES[request.type]} · {request.language.toUpperCase()} · {request.words.length} слів</p>
        <details><summary>Вибрані слова</summary><div className="ai-wordlist">{request.words.map(w => <span key={w.id} className="badge">{w.term}</span>)}</div></details>
        <label htmlFor="aiPrompt">Підготовлений промпт</label><textarea id="aiPrompt" ref={promptRef} value={prompt} readOnly rows={7} spellCheck={false}/>
        {prompt.length > 80000 && <p className="hint">Промпт великий. Якщо ChatGPT не прийме його, зменш кількість слів.</p>}
        <div className="actions"><button type="button" className="primary" onClick={copyPrompt}>Копіювати промпт</button><a className="ai-link" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Відкрити ChatGPT ↗</a></div>
        <p className="hint">Встав промпт у свій чат, надішли його й повернись сюди з JSON. Не оновлюй вкладку до завершення сесії.</p>
      </div>}
      {request && <div className="card ai-training"><h2>Імпорт завдань</h2><label htmlFor="aiJSON">Встав JSON відповіді</label><textarea id="aiJSON" rows={6} value={raw} disabled={busy} onChange={e=>{setRaw(e.target.value);setQuestions(null);setNotice('');setError('');}} spellCheck={false} placeholder="{ ... }" />
        <div className="actions"><button type="button" onClick={()=>validate(raw)} disabled={busy || !raw.trim()}>Перевірити та імпортувати</button><label className="ai-upload">Завантажити JSON<input type="file" accept=".json,application/json,text/plain" disabled={busy} onChange={fileImport}/></label></div>
        {questions && <button type="button" className="primary" disabled={busy} onClick={()=>setRunning(true)}>Почати AI-тест · {questions.length}</button>}
        <p className="hint">Імпорт не додає та не змінює слова в основному словнику.</p>
      </div>}
      {error && <p className="bad ai-message" role="alert">{error}</p>}{notice && <p className="ai-message" role="status">{notice}</p>}
    </>}
  </section>;
}
