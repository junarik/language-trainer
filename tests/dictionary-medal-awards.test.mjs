import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summarizeMedals,validMedals} from '../src/services/goldMastery.js';
import {validateBackup} from '../src/services/backup.js';

const award=(kind,testId,day,revision=1)=>({kind,testId,revision,earnedAt:`2026-12-${String(day).padStart(2,'0')}T12:00:00Z`});
test('medal summaries count all distinct awards and sort by newest award per kind',()=>{
  const medals=[award('standard','a',12),award('written','b',8),award('standard','c',2),award('assessment','d',11),award('diamond','e',10),award('written','f',9),award('platinum','g',1),award('standard','h',3)];
  const snapshot=structuredClone(medals);
  assert.deepEqual(summarizeMedals(medals).map(({kind,count})=>[kind,count]),[['standard',3],['assessment',1],['diamond',1],['written',2],['platinum',1]]);
  assert.deepEqual(summarizeMedals(medals)[0].earnedDates,[medals[0].earnedAt,medals[7].earnedAt,medals[2].earnedAt]);
  assert.deepEqual(summarizeMedals(medals)[3].earnedDates,[medals[5].earnedAt,medals[1].earnedAt]);
  assert.deepEqual(summarizeMedals([medals[0],medals[0]])[0].earnedDates,[medals[0].earnedAt]);
  assert.deepEqual(medals,snapshot);
  assert.deepEqual(summarizeMedals(undefined),[]);
  assert.deepEqual(summarizeMedals([medals[0],medals[0]]).map(m=>m.count),[1]);
});
test('backup permits repeated medal kinds but rejects repeated award identities',()=>{
  const medals=Array.from({length:8},(_,i)=>award('standard',`test-${i}`,i+1));
  medals.push(award('standard','test-0',10,2));
  assert.equal(validMedals(medals),true);
  assert.equal(validMedals([...medals,{...medals[0],earnedAt:medals[1].earnedAt}]),false);
  const word={id:'w',term:'resilient',tags:[],partOfSpeech:'adjective',questions:[],medals};
  const backup={format:'language-trainer-data',version:1,exportedAt:medals[0].earnedAt,languages:{en:{words:[word],testHistory:[]},de:{words:[],testHistory:[]}}};
  assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(backup))).languages.en.words[0].medals,medals);
  backup.languages.en.words[0].medals.push(medals[0]);
  assert.throws(()=>validateBackup(backup));
});

test('separate awards with the same timestamp are retained',()=>{
  const medals=[award('written','one',3),award('written','two',3)];
  assert.deepEqual(summarizeMedals(medals)[0].earnedDates,[medals[0].earnedAt,medals[1].earnedAt]);
});
