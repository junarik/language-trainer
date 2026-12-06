'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const file = 'public/legacy/script.js';
function replaceOnce(s, re, replacement, label) {
  const matches = [...s.matchAll(new RegExp(re.source, re.flags + 'g'))];
  if (matches.length !== 1) throw Error(`${label}: знайдено ${matches.length} збігів замість 1. Файл не змінено.`);
  return s.replace(re, replacement);
}
function transform(s) {
  if (s.includes('if (second.disabled) second.checked = false')) return s;
  // The preceding fix introduced this helper, called on input and on availability updates.
  s = replaceOnce(s, /(function syncCreationQuestionOptions\s*\(\)\s*\{\s*const period = \$\('creationPeriod'\);?\s*const first = \$\('includeNewQuestions'\);?\s*const second = \$\('includeOldQuestions'\);?\s*first\.disabled = period\.value === 'all';?\s*second\.disabled = first\.disabled \|\| !first\.checked;?)(\s*\})/, '$1\n  if (second.disabled) second.checked = false;$2', 'Синхронізація галочок');
  // Never save or restore an active child option when its parent is off or period is all.
  s = replaceOnce(s, /includeOldQuestions:\s*\$\('includeOldQuestions'\)\.checked\s*,/, "includeOldQuestions: $('creationPeriod').value !== 'all' && $('includeNewQuestions').checked && $('includeOldQuestions').checked,", 'Збереження налаштувань');
  s = replaceOnce(s, /\$\('includeOldQuestions'\)\.checked\s*=\s*p\.includeOldQuestions\s*===\s*true/, "$('includeOldQuestions').checked = $('creationPeriod').value !== 'all' && $('includeNewQuestions').checked && p.includeOldQuestions === true", 'Відновлення налаштувань');
  new vm.Script(s, {filename:file});
  return s;
}
function selfTest() {
  const fixture = `function syncCreationQuestionOptions() {
  const period = $('creationPeriod');
  const first = $('includeNewQuestions');
  const second = $('includeOldQuestions');
  first.disabled = period.value === 'all';
  second.disabled = first.disabled || !first.checked;
}
function save(){return {includeOldQuestions: $('includeOldQuestions').checked,}}
function restore(p){$('includeNewQuestions').checked = p.includeNewQuestions === true; $('includeOldQuestions').checked = p.includeOldQuestions === true;}`;
  const result = transform(fixture);
  assert.equal(transform(result),result);
  const fields = {creationPeriod:{value:'today'},includeNewQuestions:{checked:true},includeOldQuestions:{checked:true}};
  const ctx=vm.createContext({$:id=>fields[id]});
  vm.runInContext(result,ctx);
  const a=fields.includeNewQuestions,b=fields.includeOldQuestions,p=fields.creationPeriod;
  ctx.syncCreationQuestionOptions(); assert.equal(b.checked,true);assert.equal(b.disabled,false);
  a.checked=false; assert.equal(ctx.save().includeOldQuestions,false);
  ctx.syncCreationQuestionOptions(); assert.equal(b.checked,false);assert.equal(b.disabled,true);
  a.checked=true;ctx.syncCreationQuestionOptions();assert.equal(b.disabled,false);assert.equal(b.checked,false);
  b.checked=true;p.value='all';ctx.syncCreationQuestionOptions();assert.equal(b.checked,false);assert.equal(b.disabled,true);
  p.value='today';ctx.restore({includeNewQuestions:false,includeOldQuestions:true});assert.equal(b.checked,false);
  ctx.restore({includeNewQuestions:true,includeOldQuestions:true});assert.equal(b.checked,true);
  p.value='all';ctx.restore({includeNewQuestions:true,includeOldQuestions:true});assert.equal(b.checked,false);
  console.log('OK: скидання, повторне ввімкнення, період та збереження/відновлення.');
}
function main(){
  selfTest();
  if(process.argv.includes('--self-test'))return;
  const original=fs.readFileSync(file,'utf8');
  const updated=transform(original);
  if(updated===original){console.log('Патч уже застосовано.');return;}
  if(process.argv.includes('--check')){console.log('OK: точки патча знайдені. Файл не змінено.');return;}
  const backup=fs.mkdtempSync(path.join(process.cwd(),'.reset-checkbox-backup-'));
  const dest=path.join(backup,file);
  fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,original);
  try{fs.writeFileSync(file,updated);}catch(e){fs.writeFileSync(file,original);throw e;}
  console.log('Патч застосовано. Резервна копія: '+backup);
}
try{main();}catch(e){console.error(e.message);process.exitCode=1;}
