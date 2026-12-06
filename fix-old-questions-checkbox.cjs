'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const files = ['public/legacy/script.js', 'src/pages/Testing.jsx'];
function syncCreationQuestionOptions() {
  const period = $('creationPeriod');
  const first = $('includeNewQuestions');
  const second = $('includeOldQuestions');
  first.disabled = period.value === 'all';
  second.disabled = first.disabled || !first.checked;
}
function replaceOnce(s, re, replacement, name) {
  const n = [...s.matchAll(new RegExp(re.source, re.flags.replace(/g/g, '') + 'g'))].length;
  if (n !== 1) throw Error(`${name}: знайдено ${n} збігів замість 1. Файли не змінено.`);
  return s.replace(re, replacement);
}
function transform(s, jsx) {
  if (s.includes('function syncCreationQuestionOptions')) throw Error('Виправлення вже встановлено.');
  s = replaceOnce(s, /function updateAvailability\s*\(\)\s*\{\s*\$\('includeNewQuestions'\)\.disabled\s*=\s*\$\('creationPeriod'\)\.value\s*===\s*'all'\s*;?\s*\$\('includeOldQuestions'\)\.disabled\s*=\s*\$\('includeNewQuestions'\)\.disabled\s*\|\|\s*!\$\('includeNewQuestions'\)\.checked\s*;?/, `${syncCreationQuestionOptions.toString()}\nfunction updateAvailability () {\n  syncCreationQuestionOptions()
  `, 'Синхронізація');
  s = replaceOnce(s, /for\s*\(const id of \['creationPeriod',\s*'includeNewQuestions',\s*'includeOldQuestions'\]\)\s*\$\(id\)\.addEventListener\('change',\s*updateAvailability\)/, `for (const id of ['creationPeriod', 'includeNewQuestions', 'includeOldQuestions']) {\n  $(id).addEventListener('input', syncCreationQuestionOptions)\n  $(id).addEventListener('change', updateAvailability)\n}\nsyncCreationQuestionOptions()`, 'Обробники');
  jsx = replaceOnce(jsx, /(<input\b[^>]*\bid="includeOldQuestions"[^>]*?)\s+disabled(?=\s*\/?>)/, '$1', 'JSX disabled');
  new vm.Script(s);
  return [s, jsx];
}
function selfTest() {
  const f = {creationPeriod:{value:'today'}, includeNewQuestions:{checked:false}, includeOldQuestions:{checked:false}};
  const sync = vm.runInNewContext('('+syncCreationQuestionOptions.toString()+')', {$: id => f[id]});
  sync(); assert.equal(f.includeOldQuestions.disabled,true);
  f.includeNewQuestions.checked=true; sync(); assert.equal(f.includeOldQuestions.disabled,false);
  f.creationPeriod.value='all'; sync(); assert.equal(f.includeOldQuestions.disabled,true);
  f.creationPeriod.value='week'; sync(); assert.equal(f.includeOldQuestions.disabled,false);
  f.includeNewQuestions.checked=false; sync(); assert.equal(f.includeOldQuestions.disabled,true);
  const fixture = `function updateAvailability () {\n  $('includeNewQuestions').disabled = $('creationPeriod').value === 'all'\n  $('includeOldQuestions').disabled = $('includeNewQuestions').disabled || !$('includeNewQuestions').checked\n  updateDifficultyButtons()\n}\nfor (const id of ['creationPeriod', 'includeNewQuestions', 'includeOldQuestions'])\n  $(id).addEventListener('change', updateAvailability)`;
  const [s,j] = transform(fixture,'<input id="includeOldQuestions" type="checkbox" defaultChecked={false} disabled />');
  assert.ok(s.includes("addEventListener('input', syncCreationQuestionOptions)")); assert.ok(!j.includes('disabled'));
  console.log('OK: перевірка залежності галочок і точок патча.');
}
try {
  selfTest();
  if (!process.argv.includes('--self-test')) {
    const old = files.map(f => fs.readFileSync(f,'utf8'));
    const result = transform(...old.map(s=>s.replace(/\r\n/g,'\n')));
    if (!process.argv.includes('--check')) {
      const backup=fs.mkdtempSync(path.join(process.cwd(),'.checkbox-backup-'));
      files.forEach((f,i)=>{const dest=path.join(backup,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,old[i]);});
      try {files.forEach((f,i)=>fs.writeFileSync(f,result[i]));} catch(e) {files.forEach((f,i)=>fs.writeFileSync(f,old[i]));throw e;}
      console.log('Виправлення застосовано. Резервна копія: '+backup);
    } else console.log('OK: файли не змінено.');
  }
} catch(e) {console.error(e.message);process.exitCode=1;}
