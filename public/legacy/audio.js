'use strict';
// Звукові ефекти та налаштування гучності.
// Використовує спільні $ і languageKey із script.js.

let audioContext=null;
const SOUND_SETTINGS=languageKey('language-trainer-audio-settings-v1');
function primeCelebrationAudio(force=false){if(!force&&!$('celebrationSound').checked&&!$('answerSound').checked)return;try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!audioContext||audioContext.state==='closed'){audioContext=new Audio();}if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});}catch{}}
function effectLevel(){return Number($('effectVolume').value)/100;}
function updateSoundControls(){$('effectVolumeValue').textContent=$('effectVolume').value+'%';$('effectVolume').disabled=!$('answerSound').checked&&!$('celebrationSound').checked;$('previewCorrect').disabled=$('previewWrong').disabled=!$('answerSound').checked;$('previewCelebration').disabled=!$('celebrationSound').checked;}
function saveSoundSettings(){try{localStorage.setItem(SOUND_SETTINGS,JSON.stringify({answer:$('answerSound').checked,celebration:$('celebrationSound').checked,effects:effectLevel()*100}));}catch{}}
function restoreSoundSettings(){try{const p=JSON.parse(localStorage.getItem(SOUND_SETTINGS)||'null');if(p){$('answerSound').checked=p.answer!==false;$('celebrationSound').checked=p.celebration!==false;if(Number.isFinite(p.effects))$('effectVolume').value=Math.max(0,Math.min(100,p.effects));}}catch{}updateSoundControls();}
function playCelebration(){if(!$('celebrationSound').checked||!effectLevel())return;primeCelebrationAudio();if(!audioContext)return;const ctx=audioContext;function play(){try{const t=ctx.currentTime+.03;[523.25,659.25,783.99,1046.5].forEach((freq,i)=>{const osc=ctx.createOscillator(),gain=ctx.createGain(),start=t+i*.105,duration=i===3?.38:.23;osc.type='sine';osc.frequency.value=freq;gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.075*effectLevel(),start+.025);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start(start);osc.stop(start+duration+.01);});}catch{}}if(ctx.state==='running')play();else ctx.resume().then(play).catch(()=>{});}

function playAnswerSound(ok){if(!$('answerSound').checked||!effectLevel())return;primeCelebrationAudio();const ctx=audioContext;if(!ctx)return;const play=()=>{try{const start=ctx.currentTime+.015;const notes=ok?[[659.25,0,.13],[880,.085,.19]]:[[329.63,0,.14],[246.94,.09,.19]];for(const [f,offset,duration] of notes){const t=start+offset,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=ok?'sine':'triangle';osc.frequency.value=f;gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime((ok?.055:.035)*effectLevel(),t+.016);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+duration+.01);}}catch{}};if(ctx.state==='running')play();else ctx.resume().then(play).catch(()=>{});}

// Відновлення налаштувань та обробники кнопок звуку.
restoreSoundSettings();
for(const id of ['answerSound','celebrationSound','effectVolume'])$(id).addEventListener(id.endsWith('Volume')?'input':'change',()=>{updateSoundControls();saveSoundSettings();});
$('previewCorrect').addEventListener('click',()=>playAnswerSound(true));$('previewWrong').addEventListener('click',()=>playAnswerSound(false));$('previewCelebration').addEventListener('click',playCelebration);
