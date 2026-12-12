import PausedTraining from "../components/training/PausedTraining.jsx";
import { uiText } from "../i18n/index.js";
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AI_TYPES, AI_MODES, AI_MAX_IMPORT_BYTES, makeAIRequest, buildAIPrompt, parseAIExercises } from '../services/aiTraining.js';
import './AITraining.css';
import { chatgptStatus, watchConnection, generateWithChatGPT, extractWordsWithChatGPT } from '../services/chatgptConnection.js';
import TrainingPresetGrid from '../components/training/TrainingPresetGrid.jsx';
import TrainingWordSource from '../components/training/TrainingWordSource.jsx';
import { parseManualTrainingWords, makeManualTrainingRequest } from '../services/manualTrainingWords.js';
import { readWordImage, mergeExtractedWords, wordImageIssueMessage } from '../services/wordImageImport.js';
import { readPresets, presetRequestOptions } from '../services/trainingPresets.js';
import '../components/training/training-presets.css';
import '../components/training/training-generation.css';

// Keep only metadata in React state; large photo blobs are never retained by this page.
function metadata(data) {
  return { language: data.language, words: data.words.map(({id,term,partOfSpeech,createdAt}) => ({id,term,partOfSpeech,createdAt})) };
}
export default function AITraining() {
  const [connection, setConnection] = useState({connected:false});
  const [automatic, setAutomatic] = useState(false);
  useEffect(() => { let alive=true; const refresh=async()=>{const state=await chatgptStatus();if(alive)setConnection(state);};refresh();const stop=watchConnection(refresh);return()=>{alive=false;stop();}; }, []);
  const [active, setActive] = useState(false);
  const [hasPaused, setHasPaused] = useState(false);
  const [source, setSource] = useState(null);
  const [configs, setConfigs] = useState(readPresets);
  const [wordSource, setWordSource] = useState('dictionary');
  const [dictionaryParts, setDictionaryParts] = useState([]);
  const [manualDraft, setManualDraft] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoNotice, setPhotoNotice] = useState('');
  const manual = wordSource === 'manual';
  const manualInput = useMemo(() => {
    try { return { words: parseManualTrainingWords(manualDraft), error: '' }; }
    catch (err) { return { words: [], error: err.message }; }
  }, [manualDraft]);
  const [request, setRequest] = useState(null);
  const [raw, setRaw] = useState('');
  const [questions, setQuestions] = useState(null);
  const [busy, setBusy] = useState(false);
  const [generation, setGeneration] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const promptRef = useRef(null);
  const promptDetailsRef = useRef(null);
  const requestRef = useRef(null);
  const busyRef = useRef(false);
  const generationRef = useRef(null);
  useEffect(() => {
    let alive = true, sequence = 0;
    const refresh = async () => {
      const token = ++sequence;
      try { const data = await window.languageTrainer.aiTrainingSource(); if (alive && token === sequence) setSource(metadata(data)); }
      catch (err) { if (alive && token === sequence) {setSource(null);setError(err.message);} }
    };
    const onTab = event => { const selected = event.detail === 'aiTraining' && !window.languageTrainer?.aiRunActive(); if (event.detail !== 'aiTraining' && generationRef.current) cancelGeneration(); setActive(selected); setHasPaused(!!window.languageTrainer?.hasPausedAI()); if (selected) {setConfigs(readPresets());refresh();} else sequence++; };
    window.addEventListener('trainer:tab', onTab);
    // The legacy runtime restores a saved tab after initialization.
    if (!document.getElementById('aiTraining')?.hidden) {setActive(true);setHasPaused(!!window.languageTrainer?.hasPausedAI());refresh();}
    return () => {alive = false;generationRef.current?.abort();generationRef.current = null;window.removeEventListener('trainer:tab', onTab);};
  }, []);
  const prompt = useMemo(() => request ? buildAIPrompt(request) : '', [request]);
  useEffect(() => { if (request && !automatic) document.getElementById('aiTraining')?.scrollIntoView?.({ block: 'start' }); }, [request, automatic]);
  function resetImport() { setRaw('');setQuestions(null);setNotice('');setError(''); }
  function clearRequest() {
    requestRef.current = null;setRequest(null);resetImport();
  }
  function cancelGeneration() {
    const controller = generationRef.current;
    if (!controller) return;
    generationRef.current = null;controller.abort();
    busyRef.current = false;setBusy(false);setGeneration(null);clearRequest();
  }
  function useManualGeneration() {
    if (busyRef.current || !requestRef.current) return;
    setGeneration(null);setAutomatic(false);resetImport();
  }
  async function generate(presetId) {
    if (busyRef.current || window.languageTrainer?.hasPausedAI() || !source || (manual && (manualInput.error || !manualInput.words.length))) return;
    if (request && !automatic && !confirm(uiText("Create a new selection? The current prompt and imported exercises will be replaced."))) return;
    const controller = new AbortController();
    generationRef.current = controller;
    const current = () => generationRef.current === controller && !controller.signal.aborted;
    busyRef.current = true;setBusy(true);setAutomatic(true);clearRequest();
    setGeneration({id:presetId, phase:'loading'});
    try {
      const data = await window.languageTrainer.aiTrainingSource();
      if (!current()) return;
      setSource(metadata(data));
      const latest = readPresets();setConfigs(latest);
      const config = presetRequestOptions(presetId, latest[presetId], dictionaryParts);
      const options = {...config,language:data.language,requestId:globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`};
      const next = manual ? makeManualTrainingRequest(manualInput.words, options) : makeAIRequest(data.words, options);
      requestRef.current = next;setRequest(next);
      const state=await chatgptStatus(controller.signal);
      if (!current()) return;
      setConnection(state);
      if (!state.connected) {
        if (connection.connected) throw Error(uiText('Connect ChatGPT in Settings first.'));
        setAutomatic(false);setGeneration(null);return;
      }
      const value=await generateWithChatGPT(buildAIPrompt(next),state.activeId,controller.signal);
      if (!current()) return;
      parseAIExercises(value,next);
      if (document.getElementById('aiTraining')?.hidden) {cancelGeneration();return;}
      // Starting the round owns persistence and validation. No ready screen,
      // duplicate start button or stale generated request remains afterward.
      await window.languageTrainer.startAI(next,value);
      clearRequest();setGeneration(null);
    } catch (err) {
      if (current()) setGeneration({id:presetId, phase:'error', message:err.message, canUseManual:!!requestRef.current});
    } finally {
      if (current()) {generationRef.current = null;busyRef.current = false;setBusy(false);}
    }
  }
  async function importWordImage(file) {
    if (!file || busyRef.current || !manual || !source) return;
    busyRef.current = true;setPhotoBusy(true);setPhotoError('');setPhotoNotice('');
    try {
      const image = await readWordImage(file);
      const state = await chatgptStatus();setConnection(state);
      if (!state.connected) throw Error(uiText('Connect ChatGPT in Settings first.'));
      if (state.activeId !== connection.activeId) throw Error(uiText('The ChatGPT account changed. Start the test again.'));
      const text = await extractWordsWithChatGPT(image, source.language, state.activeId);
      const result = mergeExtractedWords(manualDraft, text);
      setManualDraft(result.draft);
      const diagnostic = wordImageIssueMessage(result.issue);
      if (!result.found) {
        setPhotoError(diagnostic);
      } else {
        const notice = result.added
          ? uiText('Added {0} words from the image. Review and edit the list before starting.', result.added)
          : uiText('All recognized words are already in your list.');
        setPhotoNotice([notice, diagnostic].filter(Boolean).join(' '));
      }
    } catch (err) {setPhotoError(err.message);}
    finally {busyRef.current = false;setPhotoBusy(false);}
  }
  async function copyPrompt() {
    try { await navigator.clipboard.writeText(prompt);setNotice(uiText("Prompt copied. Paste it into ChatGPT.")); }
    catch { if (promptDetailsRef.current) promptDetailsRef.current.open = true; promptRef.current?.focus();promptRef.current?.select();setNotice(uiText("Copy the selected prompt manually (Ctrl+C).")); }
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
  async function startRun() {
    if (busyRef.current) return;
    busyRef.current = true;setBusy(true);
    try {await window.languageTrainer.startAI(request, raw);clearRequest();}
    catch (err) {setError(err.message);}
    finally {busyRef.current = false;setBusy(false);}
  }
  return <section id="aiTraining" role="tabpanel" aria-labelledby="aiTrainingTab" hidden={!active}>
    <>
      <PausedTraining prefix="training" />
      {error && <p className="bad ai-message" role="alert">{error}</p>}{notice && <p className="ai-message" role="status">{notice}</p>}
      {request && !automatic && <div className="card ai-training"><div className="ai-flow-heading"><h2>{uiText("Prompt for ChatGPT")}</h2><div className="actions"><button type="button" className="primary" onClick={copyPrompt}>{uiText("Copy prompt")}</button><a className="ai-link" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">{uiText("Open ChatGPT ↗")}</a></div></div><p className="muted">{AI_TYPES[request.type]} · {request.answerMode === 'mixed' ? uiText("Multiple choice + answer tiles") : AI_MODES[request.answerMode]} · {request.language.toUpperCase()} · {request.words.length}{" " + uiText("words")}</p>
        <details><summary>{uiText("Selected words")}</summary><div className="ai-wordlist">{request.words.map(w => <span key={w.id} className="badge">{w.term}</span>)}</div></details>
        <details ref={promptDetailsRef}><summary>{uiText("Prepared prompt")}</summary><textarea id="aiPrompt" aria-label={uiText("Prepared prompt")} ref={promptRef} value={prompt} readOnly rows={7} spellCheck={false}/></details>
        {prompt.length > 80000 && <p className="hint">{uiText("The prompt is large. If ChatGPT cannot accept it, reduce the word count.")}</p>}
        <p className="hint">{uiText("Paste the prompt into your chat, send it and return here with the JSON. Settings changes apply after generating a new prompt. Import the response before reloading the page.")}</p>
      </div>}
      {request && !automatic && <div className="card ai-training"><div className="ai-flow-heading"><h2>{uiText("Import exercises")}</h2>{questions && <button type="button" className="primary" disabled={busy || photoBusy || hasPaused} onClick={startRun}>{uiText("Start AI test ·") + " "}{questions.length}</button>}</div>
        <div className="actions"><button type="button" onClick={()=>validate(raw)} disabled={busy || photoBusy || !raw.trim()}>{uiText("Validate and import")}</button><label className="ai-upload">{uiText("Upload JSON")}<input type="file" accept=".json,application/json,text/plain" disabled={busy || photoBusy} onChange={fileImport}/></label></div>
        <label htmlFor="aiJSON">{uiText("Paste the JSON response")}</label><textarea id="aiJSON" rows={6} value={raw} disabled={busy || photoBusy} onChange={e=>{setRaw(e.target.value);setQuestions(null);setNotice('');setError('');}} spellCheck={false} placeholder="{ ... }" />
        <p className="hint">{uiText("Complete the Gold Challenge with 100% to add words and medals to your dictionary.")}</p>
      </div>}
      <div className="ai-training training-home">
        <TrainingPresetGrid manualCount={manual ? manualInput.words.length : null}
          connected={connection.connected} onConnect={()=>window.languageTrainer.showTab('settings')}
          source={source} configs={configs} dictionaryParts={dictionaryParts} busy={busy || photoBusy || hasPaused} onGenerate={generate}
          generation={generation} onCancel={cancelGeneration} onManual={useManualGeneration}
          onSettings={() => {window.languageTrainer.showTab('trainingSettings');document.getElementById('trainingSettings')?.scrollIntoView?.({block:'start'});}}>
          <TrainingWordSource mode={wordSource} onMode={setWordSource} draft={manualDraft}
            dictionaryParts={dictionaryParts} onDictionaryParts={setDictionaryParts}
            onDraft={setManualDraft} count={manualInput.words.length} error={manualInput.error}
            busy={busy || photoBusy} language={source?.language}
            connected={connection.connected} photoBusy={photoBusy} photoError={photoError} photoNotice={photoNotice}
            onImage={importWordImage} />
        </TrainingPresetGrid>
      </div>
    </>
  </section>;
}
