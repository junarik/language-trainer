import React, { useRef, useState } from 'react';
import { BACKUP_VERSION, createBackup, downloadBackup, validateBackup, restoreBackup } from '../services/backup.js';

const summary = (data, selection = 'all') => (selection === 'all' ? ['de','en'] : [selection]).map(lang => {
  const d = data.languages[lang];
  return `${lang.toUpperCase()}: ${d.words.length} слів, ${d.words.reduce((n,w)=>n+w.questions.length,0)} запитань, ${d.testHistory.length} тестів`;
}).join(' · ');

export default function DataManagement() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const [candidate, setCandidate] = useState(null);
  const [scope, setScope] = useState('all');
  const [accepted, setAccepted] = useState(false);
  function begin() {
    if (running.current) return false;
    running.current = true; setBusy(true); setStatus(null); return true;
  }
  function end() { running.current = false; setBusy(false); }
  async function handleExport() {
    if (!begin()) return;
    try {
      const data = await createBackup();
      validateBackup(data);
      downloadBackup(data);
      setStatus({ok:true,text:`Резервну копію підготовлено. ${summary(data)}. Перевір папку завантажень.`});
    } catch (e) { setStatus({ok:false,text:`Експорт не виконано: ${e.message}`}); }
    finally { end(); }
  }
  async function chooseFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !begin()) return;
    setCandidate(null); setAccepted(false);
    try {
      const data = validateBackup(JSON.parse(await file.text()));
      setCandidate({data,name:file.name});
    } catch (e) { setStatus({ok:false,text:`Файл не прийнято: ${e.message}. Дані не змінено.`}); }
    finally { end(); }
  }
  async function handleRestore() {
    if (!candidate || !accepted || !begin()) return;
    let release, reloading = false;
    try {
      if (!window.confirm(`Замінити словник, історію тестів і доступні налаштування для ${scope === 'all' ? 'DE та EN' : scope.toUpperCase()}? Перед відновленням буде підготовлено резервну копію поточних даних.`)) return;
      if (typeof window.languageTrainerBeginBackupRestore !== 'function') throw new Error('Контролер програми ще не готовий.');
      const guard = window.languageTrainerBeginBackupRestore();
      release = guard.release;
      await restoreBackup(candidate.data, scope, guard.schemaVersion);
      window.alert('Дані відновлено. Сторінку буде перезавантажено.');
      reloading = true; window.location.reload();
    } catch (e) {
      setStatus({ok:false,text:`Імпорт не виконано: ${e.message}`});
      if (e.rollbackFailed) {
        window.alert(e.message); reloading = true; window.location.reload();
      }
    } finally { if (!reloading) { release?.(); end(); } }
  }
  return (
    <div className='card'>
      <div className='list-head'><h2>Керування даними</h2><span className='badge'>JSON · v{BACKUP_VERSION}</span></div>
      <p className='muted'>Резервне копіювання та відновлення навчальних даних DE та EN.</p>
      <div className='setting-block'>
        <h3 className='setting-title'>Експорт</h3>
        <p>Словники, запитання, теги, фотографії, власні типи, дати створення, історія тестів та збережені налаштування обох мов.</p>
        <div className='actions'><button className='primary' type='button' disabled={busy} onClick={handleExport}>Експортувати всі дані</button></div>
        <p className='hint'>Рейтинг відновиться з історії тестів. Незбережені чернетки й незавершені тести не включаються. Дані не надсилаються на сервер.</p>
      </div>
      <div className='setting-block' style={{marginTop:12}}>
        <h3 className='setting-title'>Імпорт резервної копії</h3>
        <p className='hint'>Закрий інші вкладки тренажера, заверши тест і збережи чернетки. Імпорт замінює дані вибраних мов, а не об'єднує їх. Формат JSON v1. Раніше створені резервні копії також підтримуються.</p>
        <label htmlFor='fullBackupFile'>Вибрати JSON-файл</label>{' '}
        <input id='fullBackupFile' type='file' accept='.json,application/json' disabled={busy} onChange={chooseFile} />
        {candidate && <div style={{marginTop:12}}>
          <p><strong>{candidate.name}</strong> · v{candidate.data.version}</p>
          <p>{summary(candidate.data)}</p>
          <p className='hint'>Створено: {new Date(candidate.data.exportedAt).toLocaleString('uk-UA')}. {['de','en'].every(lang=>Object.hasOwn(candidate.data.languages[lang], 'settings')) ? 'Збережені налаштування вибраних мов також буде відновлено.' : 'Якщо для мови у файлі немає налаштувань, поточні налаштування цієї мови залишаться.'}</p>
          <label htmlFor='backupScope'>Відновити</label>{' '}
          <select id='backupScope' disabled={busy} value={scope} onChange={e=>{setScope(e.target.value);setAccepted(false);}}>
            <option value='all'>Обидві мови (DE + EN)</option><option value='de'>Тільки DE</option><option value='en'>Тільки EN</option>
          </select>
          <p className='hint'>{summary(candidate.data,scope)}</p>
          <label className='sound-toggle'><input type='checkbox' checked={accepted} disabled={busy} onChange={e=>setAccepted(e.target.checked)} /> {'Я розумію, що поточні дані вибраних мов буде замінено.'}</label>
          <div className='actions'>
            <button type='button' className='primary' disabled={busy || !accepted} onClick={handleRestore}>Відновити дані</button>
            <button type='button' disabled={busy} onClick={()=>{setCandidate(null);setAccepted(false);setStatus(null);}}>Скасувати</button>
          </div>
        </div>}
        <p className='hint'>Перед записом програма підготує копію поточних даних (before-import). За потреби збережи її у безпечному місці. Після імпорту сторінка перезавантажиться.</p>
      </div>
      <p role='status' aria-live='polite' className={status?.ok ? 'good' : 'bad'} hidden={!status}>{status?.text}</p>
      <p role='status' hidden={!busy}>Обробка даних…</p>
    </div>
  );
}
