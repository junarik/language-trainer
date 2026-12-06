'use strict';
// Run from the React/Vite project root, after exporting a data backup.
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const os = require('node:os');
const root = process.cwd();
const edits = new Map(), removals = new Set();
function read(file) { return edits.get(file) ?? fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n'); }
function replace(file, pattern, replacement) {
  const old = read(file);
  if (!pattern.test(old)) throw Error(`Не знайдено очікуваний код: ${file} (${pattern})`);
  edits.set(file, old.replace(pattern,replacement));
}
function remove(file) { if (fs.existsSync(path.join(root,file))) removals.add(file); }
function plan() {
  if (!/\/src\/main\.jsx/.test(read('index.html'))) throw Error('Очікується React/Vite версія проєкту.');
  const engine = 'public/legacy/script.js';
  replace(engine, /\bDB_VERSION\s*=\s*2\b/, 'DB_VERSION = 3');
  replace(engine, /if\s*\(!d\.objectStoreNames\.contains\(['"]events['"]\)\)\s*d\.createObjectStore\(['"]events['"],\s*\{\s*keyPath:\s*['"]id['"]\s*\}\)/, "if (d.objectStoreNames.contains('events'))\n        d.deleteObjectStore('events')");
  // The two navigation arrays list Events on a separate line.
  const tabLines = read(engine).match(/^\s*['"]events['"],\s*$/gm) || [];
  if (tabLines.length !== 2) throw Error('Очікуються два списки вкладок у script.js.');
  replace(engine, /^[ \t]*['"]events['"],[ \t]*\n/gm, '');
  replace(engine, /\s*\|\|\s*eventSaving\b/, '');
  replace(engine, /[ \t]*if\s*\(\s*eventHasUnfinishedWork\(\)\s*&&\s*!confirm\([^\n]*\)\s*\)\s*return\s*\n/, '');
  replace(engine, /\(hasDraft\(\)\s*\|\|\s*\$\(['"]eventImportText['"]\)\.value\.trim\(\)\s*\|\|\s*\$\(['"]eventTopic['"]\)\.value\.trim\(\)\)/, 'hasDraft()');
  replace(engine, /^[ \t]*eventSession\s*=\s*null[; ]*\n/m, '');
  replace(engine, /^[ \t]*eventPendingSave\s*=\s*null[; ]*\n/m, '');
  if (/\bevent(?:Saving|Session|PendingSave|HasUnfinishedWork|ImportText|Topic)\b|\binitializeEvents\b/.test(read(engine))) throw Error('Залишились залежності від Events у script.js.');
  replace('src/App.jsx', /^[ \t]*import Events from [^\n]+\n/m, '');
  replace('src/App.jsx', /^[ \t]*<Events\s*\/>[ \t]*\n/m, '');
  replace('src/components/Navigation.jsx', /^[ \t]*\[['"]events['"],\s*['"][^'"\n]*['"]\],?[ \t]*\n/m, '');
  replace('src/loadLegacy.js', /['"]events\.js['"]\s*,\s*/, '');
  replace('public/legacy/main.js', /await\s+initializeEvents\(\)\s*;\s*/, '');
  const main = 'public/legacy/main.js';
  if (/audio\.js та events\.js/.test(read(main))) replace(main,/audio\.js та events\.js/,'audio.js');
  const service = 'src/services/backup.js';
  replace(service, /BACKUP_VERSION\s*=\s*1\b/, 'BACKUP_VERSION = 2');
  replace(service, /const STORES\s*=\s*\[\s*['"]dictionary['"],\s*['"]testHistory['"],\s*['"]events['"]\s*\]/, 'const STORES = ["dictionary", "testHistory"]');
  replace(service, /const required\s*=\s*db\.version\s*===\s*1\s*\?\s*STORES\.slice\(0,\s*2\)\s*:\s*STORES;/, 'const required = STORES;');
  replace(service, /!\[1,\s*2\]\.includes\(db\.version\)\s*\|\|\s*names\.some\(\(name\)\s*=>\s*!STORES\.includes\(name\)\)/, '!\u005b1, 2, 3\u005d.includes(db.version) || names.some((name) => !STORES.includes(name) && !(db.version < 3 && name === "events"))');
  replace(service, /db\.transaction\(names,\s*['"]readonly['"]\)/, 'db.transaction(STORES, "readonly")');
  replace(service, /^[ \t]*const events\s*=\s*names\.includes\(['"]events['"]\)[^\n]*\n/m, '');
  replace(service, /,\s*events:\s*events\?\.result\s*\?\?\s*\[\]/, '');
  replace(service, /^[ \t]*events:\s*saved\?\.events\s*\?\?\s*\[\],?[ \t]*\n/m, '');
  const ui='src/components/DataManagement.jsx';
  replace(ui, /; Events: \$\{de\.events\.length\s*\+\s*en\.events\.length\}/, '');
  replace(ui, /^[ \t]*<li>Events[^\n]*<\/li>[ \t]*\n/m, '');
  // Only remove the known Events stylesheet block, leaving any later additions intact.
  const css='src/styles.css';
  replace(css, /\/\* Event creator and thematic lessons\. \*\/[\s\S]*?@media\s*\(max-width:\s*480px\)\s*\{\s*\.event-trail-viewport\s*\{[^}]*\}\s*\.event-view-switch button\s*\{[^}]*\}\s*\.event-level-label\s*\{[^}]*\}\s*\}/, '');
  remove('src/pages/Events.jsx'); remove('public/legacy/events.js'); remove('events.js');
  // The root pre-React duplicates are not loaded by index.html or loadLegacy.js.
  // Archive only copies containing the obsolete feature; preserve unrelated audio.
  for (const f of ['script.js','main.js','styles.css']) {
    if (!fs.existsSync(path.join(root,f))) continue;
    if (/eventSaving|initializeEvents|#eventsTab|Event creator and thematic lessons/.test(read(f))) remove(f);
  }
  if (fs.existsSync(path.join(root,'README.md'))) {
    const f='README.md'; let s=read(f);
    s=s.replace(/^.*\|\s*`(?:src\/pages\/Events\.jsx|public\/legacy\/events\.js)`\s*\|.*\n/gm,'');
    s=s.replace(/,\s*Progress, Events/g, '').replace(/, імпорт і проходження Event/g,'');
    s=s.replace(/`audio\.js`, `events\.js` і CSS/g,'`audio.js` і CSS');
    const heading=s.indexOf('## Event creator (документація початкового застосунку)');
    if(heading>=0){ const next=s.indexOf('\n## ',heading+1); s=s.slice(0,heading)+(next<0?'':s.slice(next+1)); }
    s=s.replace('Назви баз IndexedDB, версія, схеми та ключі локального сховища не змінені.', 'IndexedDB: версія 3 видаляє застаріле сховище Events; словник, історія тестів і ключі налаштувань збережені.');
    edits.set(f,s);
  }
}
function run() {
  plan();
  // Validate all changed JS before modifying any project files.
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'lt-no-events-'));
  try { for(const [f,s] of edits) if(f.endsWith('.js')) {const tmp=path.join(temp,f.replaceAll('/','_')+'.mjs'); fs.writeFileSync(tmp,s); cp.execFileSync(process.execPath,['--check',tmp],{stdio:'pipe'}); } }
  finally {fs.rmSync(temp,{recursive:true,force:true});}
  if(process.argv.includes('--dry-run')) {console.log('Змінити:',[...edits.keys()]);console.log('Видалити:',[...removals]);return;}
  const backup=fs.mkdtempSync(path.join(os.tmpdir(),'language-trainer-before-remove-events-'));
  const files=new Set([...edits.keys(),...removals]);
  for(const f of files){ const dest=path.join(backup,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,f),dest); }
  try { for(const [f,s] of edits)fs.writeFileSync(path.join(root,f),s);for(const f of removals)fs.unlinkSync(path.join(root,f)); }
  catch(e){ for(const f of files)fs.copyFileSync(path.join(backup,f),path.join(root,f));throw e; }
  console.log('Готово. Копії вихідних файлів:',backup);
  console.log('Виконай npm run build, потім npm run dev. Відкрий обидва режими DE і EN для міграції IndexedDB.');
}
try {run();} catch(e){console.error(e.message);process.exitCode=1;}
