import PausedTraining from "../components/training/PausedTraining.jsx";
import { uiText } from "../i18n/index.js";
import { createPortal } from 'react-dom';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AI_TYPES, AI_MODES, AI_MAX_WORDS, AI_MAX_IMPORT_BYTES, makeDictionaryTrainingRequest, buildAIPrompt, parseAIExercises } from '../services/aiTraining.js';
import './AITraining.css';
import { chatgptStatus, watchConnection, startGenerationJob, cancelGenerationJob, acknowledgeGenerationJob, connectionMessage, extractWordsWithChatGPT } from '../services/chatgptConnection.js';
import { startVisualGenerationJob } from '../services/chatgptConnection.js';
import TrainingPresetGrid from '../components/training/TrainingPresetGrid.jsx';
import TrainingWordSource from '../components/training/TrainingWordSource.jsx';
import TrainingPresetSettings from '../components/training/TrainingPresetSettings.jsx';
import { parseManualTrainingWords, makeManualTrainingRequest } from '../services/manualTrainingWords.js';
import { readWordImage, mergeExtractedWords, wordImageIssueMessage } from '../services/wordImageImport.js';
import { readPresets, savePreset, normalizePreset, presetRequestOptions } from '../services/trainingPresets.js';
import '../components/training/training-presets.css';
import '../components/training/training-generation.css';
import { readStudyLanguage } from '../services/studyLanguage.js';
import { readPendingGeneration, persistPendingGeneration, clearPendingGeneration, followGeneration, waitForPoll } from '../services/generationManager.js';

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
  const [wordSource, setWordSource] = useState('manual');
  const [dictionaryCount, setDictionaryCount] = useState(() => String(configs.new.count));
  const [settingsError, setSettingsError] = useState('');
  const [dictionaryParts, setDictionaryParts] = useState([]);
  const [manualDraft, setManualDraft] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoNotice, setPhotoNotice] = useState('');
  const manual = wordSource === 'manual';
  const validDictionaryCount = dictionaryCount.trim() !== '' && Number.isInteger(Number(dictionaryCount))
    && Number(dictionaryCount) >= 1 && Number(dictionaryCount) <= AI_MAX_WORDS;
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
  const [readyTest, setReadyTest] = useState(null);
  useEffect(() => {
    let alive = true, sequence = 0;
    const refresh = async () => {
      const token = ++sequence;
      try { const data = await window.languageTrainer.aiTrainingSource(); if (alive && token === sequence) setSource(metadata(data)); }
      catch (err) { if (alive && token === sequence) {setSource(null);setError(err.message);} }
    };
    const onTab = event => { const selected = event.detail === 'aiTraining' && !window.languageTrainer?.aiRunActive(); setActive(selected); setHasPaused(!!window.languageTrainer?.hasPausedAI()); if (selected) {const saved = readPresets();setConfigs(saved);setDictionaryCount(String(saved.new.count));refresh();} else sequence++; };
    window.addEventListener('trainer:tab', onTab);
    // The legacy runtime restores a saved tab after initialization.
    if (!document.getElementById('aiTraining')?.hidden) {setActive(true);setHasPaused(!!window.languageTrainer?.hasPausedAI());refresh();}
    return () => {alive = false;generationRef.current?.abort();generationRef.current = null;window.removeEventListener('trainer:tab', onTab);};
  }, []);
  useEffect(() => {
    const job = readPendingGeneration(readStudyLanguage());
    if (!job) return;
    const controller = new AbortController();
    controller.job = job;
    generationRef.current = controller;
    busyRef.current = true;setBusy(true);setAutomatic(true);
    requestRef.current = job.request;setRequest(job.request);
    setGeneration({id:job.presetId, phase:'loading'});
    finishGeneration(job, controller, false);
  }, []);
  const prompt = useMemo(() => request ? buildAIPrompt(request) : '', [request]);
  useEffect(() => { if (request && !automatic) document.getElementById('aiTraining')?.scrollIntoView?.({ block: 'start' }); }, [request, automatic]);
  function resetImport() { setRaw('');setQuestions(null);setNotice('');setError(''); }
  function clearRequest() {
    requestRef.current = null;setRequest(null);resetImport();
  }
  async function cancelGeneration() {
    const controller = generationRef.current;
    if (!controller || controller.committing || controller.cancelling) return;
    // Do not report cancellation until the server confirms it. If offline,
    // keep the job recoverable and let the user try Cancel again.
    if (controller.job) {
      controller.cancelling = true;
      try { await cancelGenerationJob(controller.job.id); }
      catch (err) { controller.cancelling = false;setError(err.message);return; }
      if (generationRef.current !== controller) return;
      clearPendingGeneration(controller.job);
    }
    generationRef.current = null;controller.abort();
    busyRef.current = false;setBusy(false);setGeneration(null);clearRequest();
  }
  function useManualGeneration() {
    if (busyRef.current || !requestRef.current) return;
    const previous = requestRef.current;
    if (previous.words.some(word => word.questionType !== undefined)) {
      const next = {...previous, words:previous.words.map(({questionType, ...word}) => word)};
      requestRef.current = next;setRequest(next);
    }
    setGeneration(null);setAutomatic(false);resetImport();
  }
  function failGeneration(controller, presetId, err) {
    if (generationRef.current !== controller || controller.signal.aborted) return;
    if (controller.job) {
      clearPendingGeneration(controller.job);
      acknowledgeGenerationJob(controller.job.id).catch(()=>{});
    }
    setGeneration({id:presetId, phase:'error', message:err.message, canUseManual:!!requestRef.current});
  }
  function releaseGeneration(controller) {
    if (generationRef.current === controller) {
      generationRef.current = null;busyRef.current = false;setBusy(false);
    }
  }
  async function finishGeneration(job, controller, autoStart) {
    const current = () => generationRef.current === controller && !controller.signal.aborted;
    try {
      const result = await followGeneration(job.id,controller.signal,{
        onReconnect:()=>{if(current())setGeneration({id:job.presetId,phase:'loading',message:uiText('Waiting for the local server…')});}
      });
      if (!current()) return;
      while (controller.cancelling) await waitForPoll(controller.signal, 100);
      if (result.phase === 'cancelled') { clearPendingGeneration(job);clearRequest();setGeneration(null);return; }
      if (result.phase === 'missing') throw Error(uiText('Generation is no longer available on the local server. Start a new test.'));
      if (result.phase !== 'ready') throw Error(connectionMessage(result.error));
      parseAIExercises(result.text,job.request);
      // A reload can occur before IndexedDB has been opened. Keep the result
      // on the server until it has been saved successfully in My Tests.
      let id;
      for (;;) {
        if (!current()) return;
        while (controller.cancelling) await waitForPoll(controller.signal,100);
        controller.committing = true;
        setGeneration({id:job.presetId, phase:'loading', saving:true});
        try { id = await window.languageTrainer.saveGeneratedAI(job.request,result.text);break; }
        catch (err) {
          controller.committing = false;
          if (!current()) return;
          setGeneration({id:job.presetId, phase:'loading', message:err.message});
          await waitForPoll(controller.signal,2000);
        }
      }
      if (!current()) return;
      clearPendingGeneration(job);
      acknowledgeGenerationJob(job.id).catch(()=>{});
      clearRequest();setGeneration(null);
      let started = false;
      if (autoStart) {try {started = window.languageTrainer.startGeneratedAI(id);} catch { /* the test is already saved */ }}
      if (!started) setReadyTest(id);
    } catch (err) { if (current()) failGeneration(controller,job.presetId,err); }
    finally { releaseGeneration(controller); }
  }
  function updatePreferences(id, changes) {
    try {
      savePreset(id, changes);
      setConfigs(readPresets());
      setSettingsError('');
      return true;
    } catch {
      setSettingsError(uiText('Could not save settings in this browser.'));
      return false;
    }
  }
  function updateDictionaryCount(value) {
    setDictionaryCount(value);
    const count = Number(value);
    if (value.trim() && Number.isInteger(count) && count >= 1 && count <= AI_MAX_WORDS) {
      if (!updatePreferences('new', { count })) setDictionaryCount(String(configs.new.count));
    }
  }
  function resetDictionarySelection() {
    const { count, period } = normalizePreset('new');
    if (updatePreferences('new', { count, period })) {
      setDictionaryCount(String(count));
      setDictionaryParts([]);
    }
  }
  async function generate(presetId) {
    if (busyRef.current || window.languageTrainer?.hasPausedAI() || !source || (!manual && !validDictionaryCount) || (manual && (manualInput.error || !manualInput.words.length))) return;
    if (request && !automatic && !confirm(uiText("Create a new selection? The current prompt and imported exercises will be replaced."))) return;
    const existing = readPendingGeneration(source.language);
    if (existing) {setError(uiText('A generation is already pending. Reload this page to recover it.'));return;}
    const controller = new AbortController();
    generationRef.current = controller;
    const current = () => generationRef.current === controller && !controller.signal.aborted;
    busyRef.current = true;setBusy(true);setAutomatic(true);clearRequest();setReadyTest(null);
    setGeneration({id:presetId, phase:'loading'});
    try {
      const data = await window.languageTrainer.aiTrainingSource();
      if (!current()) return;
      setSource(metadata(data));
      // Use the exact preferences displayed when Start practice was clicked.
      const config = presetRequestOptions(presetId, configs[presetId], dictionaryParts);
      const options = {...config,language:data.language,requestId:globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`};
      const next = manual ? makeManualTrainingRequest(manualInput.words, options) : makeDictionaryTrainingRequest(data.words, options);
      requestRef.current = next;setRequest(next);
      const state=await chatgptStatus(controller.signal);
      if (!current()) return;
      setConnection(state);
      if (!state.connected) {
        if (connection.connected) throw Error(uiText('Connect ChatGPT in Settings first.'));
        setAutomatic(false);setGeneration(null);return;
      }
      const job = {id:next.requestId,presetId,request:next};
      persistPendingGeneration(job);
      controller.job = job;
      try {
        if (presetId === 'illustration') await startVisualGenerationJob(next,state.activeId,controller.signal);
        else await startGenerationJob(job.id,buildAIPrompt(next),state.activeId,controller.signal);
      }
      catch (err) {
        if (!current()) return;
        // The submission response may have been lost. Check the original ID
        // instead of sending a second potentially billable generation.
        const result = await followGeneration(job.id,controller.signal);
        if (result.phase === 'missing') throw err;
      }
      if (!current()) return;
      await finishGeneration(job,controller,true);
    } catch (err) { if (current()) failGeneration(controller,presetId,err); }
    finally { releaseGeneration(controller); }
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
        const meaningsNotice = result.meaningsAdded
          ? uiText('Added meaning or context to {0} words. Review the imported meanings before starting.', result.meaningsAdded)
          : '';
        const conflictNotice = result.conflicts.length
          ? uiText('Different meanings were not applied automatically. Review and edit if needed: {0}',
            result.conflicts.map(({ word, intendedMeaning }) => `${word}: ${intendedMeaning}`).join('; '))
          : '';
        setPhotoNotice([notice, diagnostic, meaningsNotice, conflictNotice].filter(Boolean).join(' '));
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
  const generationTarget = document.getElementById('globalGenerationStatus');
  const openReady = () => {if (readyTest) window.languageTrainer.openLibraryTest(readyTest);setReadyTest(null);};
  return <section id="aiTraining" role="tabpanel" aria-labelledby="aiTrainingTab" hidden={!active}>
    {generationTarget && (generation || readyTest) && createPortal(
      <div className="global-generation-status lt-core-ui" role="status">
        {readyTest ? <><button type="button" onClick={openReady}>{uiText('AI test ready · My Tests')} →</button><button type="button" aria-label={uiText('Dismiss')} onClick={()=>setReadyTest(null)}>×</button></> :
          <button type="button" onClick={()=>window.languageTrainer.showTab('aiTraining')}>{uiText(generation.phase === 'error' ? 'AI generation needs attention' : generation.saving ? 'Saving generated test…' : 'Generating AI test…')} →</button>}
      </div>, generationTarget)}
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
          selectionInvalid={!manual && !validDictionaryCount}>
          {settingsError && <p className="bad" role="alert">{settingsError}</p>}
          <TrainingWordSource mode={wordSource} onMode={setWordSource} draft={manualDraft}
            dictionarySettings={<TrainingPresetSettings count={dictionaryCount} validCount={validDictionaryCount}
              period={configs.new.period} onCount={updateDictionaryCount}
              onPeriod={period => updatePreferences('new', { period })} onReset={resetDictionarySelection}
              busy={busy || photoBusy} />}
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
