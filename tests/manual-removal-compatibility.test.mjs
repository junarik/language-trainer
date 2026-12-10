import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { validateBackup, validateSettingsBackup } from '../src/services/backup.js';

const date = '2026-01-02T10:00:00Z';
test('legacy learning-data backup retains historical attempts, modes and IDs', () => {
  const record = { id: 'old-round', startedAt: date, finishedAt: date, durationMs: 2000,
    total: 1, answered: 1, correct: 1, answers: [{term:'Haus', type:'definition', prompt:'Ein Gebäude',
      answer:'Haus', accepted:['Haus'], ok:true, mechanic:'spelling', attempts:[{answer:'Haus',verdict:'exact'}]}] };
  const data = { format:'language-trainer-data', version:1, exportedAt:date, languages:{
    de:{words:[],testHistory:[record]}, en:{words:[],testHistory:[]}
  }};
  assert.deepEqual(validateBackup(data).languages, data.languages);
});

test('old and new settings backup formats remain valid after removing manual controls', () => {
  const old = { workspace:{count:'20',creationDefaultsVersion:2,creationPeriod:'week',includeNewQuestions:true,includeOldQuestions:false,tags:['tag'],dictionarySearch:'alpha'},
    difficulty:{auto:true,adaptive:true,typed:true,typedRate:25,types:{gap:true},hiddenTypes:[],delay:true,seconds:7},
    audio:{answer:true,celebration:false,music:true,effects:40,volume:20}, mechanics:{choiceMin:4,choiceMax:6,tileMin:2,tileMax:3,tileExtras:2} };
  const current = { workspace:{dictionarySearch:'alpha'}, difficulty:{hiddenTypes:[],delay:true,seconds:7},
    audio:{answer:true,celebration:false,effects:40}, mechanics:old.mechanics };
  const data = {format:'language-trainer-settings',version:1,exportedAt:date,languages:{de:old,en:current}};
  assert.deepEqual(validateSettingsBackup(data).languages, data.languages);
});

test('answer and celebration audio initializes without adaptive music controls', () => {
  const handlers = new Map();
  const nodes = new Map(['answerSound','celebrationSound','effectVolume','effectVolumeValue','previewCorrect','previewWrong','previewCelebration'].map(id => [id, {
    checked:true, value:'70', disabled:false, textContent:'', addEventListener(event, callback) { handlers.set(id+':'+event,callback); }
  }]));
  let saved = JSON.stringify({answer:false,celebration:true,music:true,effects:32,volume:25});
  const ctx = vm.createContext({ $: id => nodes.get(id) || null, languageKey:key=>key,
    localStorage:{ getItem:()=>saved, setItem:(_key,value)=>{saved=value;} } });
  vm.runInContext(readFileSync(new URL('../public/legacy/audio.js',import.meta.url),'utf8'),ctx);
  assert.equal(nodes.get('answerSound').checked,false);
  assert.equal(nodes.get('previewCorrect').disabled,true);
  assert.equal(nodes.get('previewCelebration').disabled,false);
  assert.equal(nodes.get('effectVolumeValue').textContent,'32%');
  nodes.get('effectVolume').value='45'; handlers.get('effectVolume:input')();
  assert.deepEqual(JSON.parse(saved),{answer:false,celebration:true,effects:45});
});
