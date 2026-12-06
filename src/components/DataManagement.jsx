import React, { useRef, useState } from 'react';
import { createBackup, downloadBackup, validateBackup, restoreBackup, createSettingsBackup, validateSettingsBackup, restoreSettingsBackup } from '../services/backup.js';
import './DataManagement.css';

const GROUPS = { difficulty: 'Складність', mechanics: 'Механіки', audio: 'Звук', workspace: 'Фільтри' };
const PANELS = {
  data: { title: 'Навчальні дані', description: 'Словник, запитання, фото, теги, власні типи та історія тестів.', file: 'language-trainer-data', icon: 'data', note: 'Налаштування програми не входять у цей файл.' },
  settings: { title: 'Налаштування програми', description: 'Складність, кількість відповідей, частини слів, звук і фільтри.', file: 'language-trainer-settings', icon: 'settings', note: 'Словник, фотографії та історія тестів не входять у цей файл.' }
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
          <span><b>{d.words.length}</b> слів</span>
          <span><b>{d.words.reduce((n,w)=>n+w.questions.length,0)}</b> запитань</span>
          <span><b>{d.testHistory.length}</b> тестів</span>
        </div> : <div className='lt-backup-groups'>
          {Object.entries(d).map(([group,value])=><span key={group}>{GROUPS[group]} <small>{value===null?'· стандартні':''}</small></span>)}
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
      notice(kind,true,'Файл підготовлено. Перевір папку завантажень.');
    }catch(e){notice(kind,false,`Експорт не виконано: ${e.message}`);}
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
    }catch(e){notice(kind,false,`Файл не прийнято: ${e.message}. Дані не змінено.`);}
    finally{end();}
  }
  async function handleRestore(){
    if(!candidate || !accepted || !begin())return;
    const {kind,data}=candidate;
    let release,reloading=false;
    try{
      const what=kind==='data'?'навчальні дані':'налаштування';
      if(!window.confirm(`Замінити ${what} для ${scope==='all'?'DE та EN':scope.toUpperCase()}? Перед записом буде підготовлено резервну копію.`))return;
      if(typeof window.languageTrainerBeginBackupRestore!=='function')throw new Error('Контролер програми ще не готовий.');
      const guard=window.languageTrainerBeginBackupRestore();release=guard.release;
      if(kind==='data')await restoreBackup(data,scope,guard.schemaVersion);
      else await restoreSettingsBackup(data,scope);
      try{sessionStorage.setItem('language-trainer-switch-tab','settings');}catch{}
      window.alert('Імпорт завершено. Сторінку буде перезавантажено.');
      reloading=true;window.location.reload();
    }catch(e){
      notice(kind,false,`Імпорт не виконано: ${e.message}`);
      if(e.rollbackFailed){window.alert(e.message);reloading=true;window.location.reload();}
    }finally{if(!reloading){release?.();end();}}
  }
  return <div className='card lt-backup'>
    <div className='list-head'><h2>Керування даними</h2><span className='badge'>JSON · v1</span></div>
    <p className='muted'>Дві незалежні резервні копії. Вибери, що хочеш перенести.</p>
    <div className='lt-backup-grid'>
      {Object.entries(PANELS).map(([kind,panel])=><section className='lt-backup-panel' key={kind} aria-labelledby={`backup-title-${kind}`}>
        <div className='lt-backup-panel-heading'>
          <span className={`lt-backup-icon lt-backup-icon-${kind}`}><BackupIcon kind={kind}/></span>
          <div><h3 id={`backup-title-${kind}`}>{panel.title}</h3><span className='lt-backup-lang'>DE + EN</span></div>
        </div>
        <p>{panel.description}</p>
        <code className='lt-backup-filename'>{panel.file}.json</code>
        <div className='lt-backup-buttons'>
          <button type='button' className='primary' disabled={busy} onClick={()=>handleExport(kind)}>↓ Експортувати</button>
          <button type='button' disabled={busy} onClick={()=> (kind==='data'?dataFile:settingsFile).current?.click()}>↑ Імпортувати</button>
          <input type='file' ref={kind==='data'?dataFile:settingsFile} accept='.json,application/json' disabled={busy} hidden onChange={e=>chooseFile(e,kind)}/>
        </div>
        <p className='hint'>{panel.note}</p>
        {status?.kind===kind && <p role='status' className={`lt-backup-status ${status.ok?'good':'bad'}`}>{status.text}</p>}
      </section>)}
    </div>
    {candidate && <section className='lt-backup-restore' aria-labelledby='lt-backup-restore-title'>
      <div className='list-head'><h3 id='lt-backup-restore-title'>Імпорт · {PANELS[candidate.kind].title}</h3><span className='badge'>Перевірено</span></div>
      <p className='lt-backup-file-name'>{candidate.name}</p>
      <p className='hint'>Створено {new Date(candidate.data.exportedAt).toLocaleString('uk-UA')}</p>
      <fieldset disabled={busy} className='lt-backup-scope'>
        <legend>Відновити для</legend>
        {[['all','DE + EN'],['de','DE'],['en','EN']].map(([value,label])=><label key={value} className={scope===value?'is-selected':''}><input type='radio' name='lt-backup-scope' value={value} checked={scope===value} onChange={()=>{setScope(value);setAccepted(false);}}/>{label}</label>)}
      </fieldset>
      <Preview kind={candidate.kind} data={candidate.data} scope={scope}/>
      <p className='lt-backup-warning'>{candidate.kind==='data'?'Словник та історія вибраних мов будуть замінені. Налаштування залишаться.':'Налаштування вибраних мов будуть замінені. Словник та історія залишаться. Відсутні групи не змінюються; значення null означає стандартні налаштування.'}</p>
      <label className='lt-backup-confirm'><input type='checkbox' checked={accepted} disabled={busy} onChange={e=>setAccepted(e.target.checked)}/> Я підтверджую заміну.</label>
      <div className='actions'><button className='primary' type='button' disabled={busy||!accepted} onClick={handleRestore}>Відновити {candidate.kind==='data'?'дані':'налаштування'}</button><button type='button' disabled={busy} onClick={()=>{setCandidate(null);setAccepted(false);setStatus(null);}}>Скасувати</button></div>
    </section>}
    <p className='lt-backup-foot hint'>Перед імпортом закрий інші вкладки тренажера та заверши тест. Програма підготує копію відповідного типу before-import. Дані обробляються локально.</p>
    {busy && <p role='status' className='hint'>Обробка файлу…</p>}
  </div>;
}
