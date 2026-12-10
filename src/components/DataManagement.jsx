import { uiText, uiLocale } from "../i18n/index.js";
import React, { useRef, useState } from 'react';
import { createBackup, downloadBackup, validateBackup, restoreBackup, createSettingsBackup, validateSettingsBackup, restoreSettingsBackup } from '../services/backup.js';
import './DataManagement.css';

const GROUPS = { difficulty: uiText("Difficulty"), mechanics: uiText("Answer modes"), audio: uiText("Sound"), workspace: uiText("Filters") };
const PANELS = {
  data: { title: uiText("Learning data"), description: uiText("Dictionary, questions, photos, tags and test history."), file: 'language-trainer-data', icon: 'data', note: uiText("App settings are not included in this file.") },
  settings: { title: uiText("App settings"), description: uiText("Difficulty, answer counts, tiles, sound and filters."), file: 'language-trainer-settings', icon: 'settings', note: uiText("Dictionary, photos and test history are not included in this file.") }
};
function BackupIcon({kind}) {
  return <svg viewBox='0 0 24 24' width='24' height='24' fill='none' stroke='currentColor' strokeWidth='1.7' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
    {kind === 'data' ? <><ellipse cx='12' cy='5' rx='8' ry='3'/><path d='M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7'/></> : <><path d='M4 6h16M4 12h16M4 18h16'/><circle cx='9' cy='6' r='2.5' fill='currentColor'/><circle cx='15' cy='12' r='2.5' fill='currentColor'/><circle cx='8' cy='18' r='2.5' fill='currentColor'/></>}
  </svg>;
}
function Preview({kind, data, scope}) {
  return <div className='lt-backup-preview-grid'>
    {(scope==='all'?['de','en']:[scope]).map(lang=>{
      const d=data.languages[lang];
      return <div className='lt-backup-preview-lang' key={lang}>
        <strong>{lang.toUpperCase()}</strong>
        {kind==='data' ? <div className='lt-backup-metrics'>
          <span><b>{d.words.length}</b>{" " + uiText("words")}</span>
          <span><b>{d.words.reduce((n,w)=>n+w.questions.length,0)}</b>{" " + uiText("questions")}</span>
          <span><b>{d.testHistory.length}</b>{" " + uiText("tests")}</span>
        </div> : <div className='lt-backup-groups'>
          {Object.entries(d).map(([group,value])=><span key={group}>{GROUPS[group]} <small>{value===null?uiText("· defaults"):''}</small></span>)}
        </div>}
      </div>;
    })}
  </div>;
}
export default function DataManagement() {
  const running=useRef(false), dataFile=useRef(null), settingsFile=useRef(null);
  const [busy,setBusy]=useState(false), [status,setStatus]=useState(null);
  const [candidate,setCandidate]=useState(null), [scope,setScope]=useState('all'), [accepted,setAccepted]=useState(false);
  function begin() {
    if(running.current)return false;
    running.current=true;setBusy(true);setStatus(null);return true;
  }
  function end(){running.current=false;setBusy(false);}
  function notice(kind,ok,text){setStatus({kind,ok,text});}
  async function handleExport(kind){
    if(!begin())return;
    try{
      const data=kind==='data'?validateBackup(await createBackup()):validateSettingsBackup(createSettingsBackup());
      downloadBackup(data);
      notice(kind,true,uiText("File prepared. Check your downloads folder."));
    }catch(e){notice(kind,false,uiText("Export failed: {0}", e.message));}
    finally{end();}
  }
  async function chooseFile(event,kind){
    const file=event.target.files?.[0];event.target.value='';
    if(!file || !begin())return;
    setCandidate(null);setScope('all');setAccepted(false);
    try{
      const raw=JSON.parse(await file.text());
      const data=kind==='data'?validateBackup(raw):validateSettingsBackup(raw);
      setCandidate({kind,data,name:file.name});
    }catch(e){notice(kind,false,uiText("File rejected: {0}. Data was not changed.", e.message));}
    finally{end();}
  }
  async function handleRestore(){
    if(!candidate || !accepted || !begin())return;
    const {kind,data}=candidate;
    let release,reloading=false;
    try{
      const what=kind==='data'?uiText("learning data"):uiText("preferences");
      if(!window.confirm(uiText("Replace {0} for {1}? A backup will be prepared before writing.", what, scope==='all'?'DE + EN':scope.toUpperCase())))return;
      if(typeof window.languageTrainerBeginBackupRestore!=='function')throw new Error(uiText("The app is not ready yet."));
      const guard=window.languageTrainerBeginBackupRestore();release=guard.release;
      if(kind==='data')await restoreBackup(data,scope,guard.schemaVersion);
      else await restoreSettingsBackup(data,scope);
      try{sessionStorage.setItem('language-trainer-switch-tab','settings');}catch{}
      window.alert(uiText("Import completed. The page will reload."));
      reloading=true;window.location.reload();
    }catch(e){
      notice(kind,false,uiText("Import failed: {0}", e.message));
      if(e.rollbackFailed){window.alert(e.message);reloading=true;window.location.reload();}
    }finally{if(!reloading){release?.();end();}}
  }
  return <div className='card lt-backup'>
    <div className='list-head'><h2>{uiText("Data management")}</h2><span className='badge'>JSON · v1</span></div>
    <p className='muted'>{uiText("Two independent backups. Choose what to transfer.")}</p>
    <div className='lt-backup-grid'>
      {Object.entries(PANELS).map(([kind,panel])=><section className='lt-backup-panel' key={kind} aria-labelledby={`backup-title-${kind}`}>
        <div className='lt-backup-panel-heading'>
          <span className={`lt-backup-icon lt-backup-icon-${kind}`}><BackupIcon kind={kind}/></span>
          <div><h3 id={`backup-title-${kind}`}>{panel.title}</h3><span className='lt-backup-lang'>DE + EN</span></div>
        </div>
        <p>{panel.description}</p>
        <code className='lt-backup-filename'>{panel.file}.json</code>
        <div className='lt-backup-buttons'>
          <button type='button' className='primary' disabled={busy} onClick={()=>handleExport(kind)}>{uiText("↓ Export")}</button>
          <button type='button' disabled={busy} onClick={()=> (kind==='data'?dataFile:settingsFile).current?.click()}>{uiText("↑ Import")}</button>
          <input type='file' ref={kind==='data'?dataFile:settingsFile} accept='.json,application/json' disabled={busy} hidden onChange={e=>chooseFile(e,kind)}/>
        </div>
        <p className='hint'>{panel.note}</p>
        {status?.kind===kind && <p role='status' className={`lt-backup-status ${status.ok?'good':'bad'}`}>{status.text}</p>}
      </section>)}
    </div>
    {candidate && <section className='lt-backup-restore' aria-labelledby='lt-backup-restore-title'>
      <div className='list-head'><h3 id='lt-backup-restore-title'>{uiText("Import ·") + " "}{PANELS[candidate.kind].title}</h3><span className='badge'>{uiText("Validated")}</span></div>
      <p className='lt-backup-file-name'>{candidate.name}</p>
      <p className='hint'>{uiText("Created") + " "}{new Date(candidate.data.exportedAt).toLocaleString(uiLocale)}</p>
      <fieldset disabled={busy} className='lt-backup-scope'>
        <legend>{uiText("Restore for")}</legend>
        {[['all','DE + EN'],['de','DE'],['en','EN']].map(([value,label])=><label key={value} className={scope===value?'is-selected':''}><input type='radio' name='lt-backup-scope' value={value} checked={scope===value} onChange={()=>{setScope(value);setAccepted(false);}}/>{label}</label>)}
      </fieldset>
      <Preview kind={candidate.kind} data={candidate.data} scope={scope}/>
      <p className='lt-backup-warning'>{candidate.kind==='data'?uiText("Dictionary and history for selected languages will be replaced. Settings will remain."):uiText("Settings for selected languages will be replaced. Dictionary and history will remain. Missing groups are unchanged; null means defaults.")}</p>
      <label className='lt-backup-confirm'><input type='checkbox' checked={accepted} disabled={busy} onChange={e=>setAccepted(e.target.checked)}/>{" " + uiText("I confirm the replacement.")}</label>
      <div className='actions'><button className='primary' type='button' disabled={busy||!accepted} onClick={handleRestore}>{uiText("Restore") + " "}{candidate.kind==='data'?uiText("data"):uiText("preferences")}</button><button type='button' disabled={busy} onClick={()=>{setCandidate(null);setAccepted(false);setStatus(null);}}>{uiText("Cancel")}</button></div>
    </section>}
    <p className='lt-backup-foot hint'>{uiText("Before importing, close other trainer tabs and finish the test. A before-import backup will be prepared. Data is processed locally.")}</p>
    {busy && <p role='status' className='hint'>{uiText("Processing file…")}</p>}
  </div>;
}
