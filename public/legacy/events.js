'use strict';
// Завантажується після script.js: використовує спільний стан, DOM та IndexedDB.

// Event creator: validated ChatGPT imports and independent lesson progress.
const EVENT_LIMITS = Object.freeze({units:12, exercises:20, vocabulary:20, bytes:1000000});
const EVENT_TYPES = Object.freeze({choice:'Обери відповідь',translate:'Переклади',gap:'Заповни пропуск',order:'Склади речення'});
const EVENT_LEVELS = ['A1','A2','B1','B2','C1','C2'];
let learningEvents=[], eventsReady=false, eventImportDraft=null, eventSession=null, eventPendingSave=null, eventSaving=false;
function eventText(value,label,max=1000){
 if(typeof value!=='string'||!value.trim()||value.trim().length>max)throw new Error(`${label}: потрібен текст від 1 до ${max} символів.`);
 return value.trim();
}
function eventArray(value,label,min,max){
 if(!Array.isArray(value)||value.length<min||value.length>max)throw new Error(`${label}: потрібно від ${min} до ${max} елементів.`);
 return value;
}
function eventObject(value,label){if(!value||typeof value!=='object'||Array.isArray(value))throw new Error(`${label}: очікується об’єкт.`);return value;}
function eventAnswerKey(text){return text.normalize('NFC').trim().replace(/[’‘]/g,"'").replace(/\s+/g,' ').replace(/[.!?…]+$/u,'').trim().toLocaleLowerCase(LANGUAGE);}
function validateEventCourse(input){
 const data=eventObject(input,'Event');
 if(data.version!==1)throw new Error('Потрібен формат Event version: 1. Використай промпт із цієї вкладки.');
 if(data.language!==LANGUAGE)throw new Error(`Цей Event має бути мовою ${LANGUAGE.toUpperCase()}. Перемкни DE / EN для іншої мови.`);
 if(!EVENT_LEVELS.includes(data.level))throw new Error('Рівень має бути від A1 до C2.');
 if(Object.hasOwn(data,'sections'))throw new Error('Event містить рівно один розділ: section, а не sections.');
 const section=eventObject(data.section,'Розділ');
 const units=eventArray(section.units,'Юніти',1,EVENT_LIMITS.units).map((value,index)=>{
  const u=eventObject(value,`Юніт ${index+1}`),label=`Юніт ${index+1}`;
  const vocabulary=eventArray(u.vocabulary,label+' · слова',1,EVENT_LIMITS.vocabulary).map(v=>{eventObject(v,label+' · слово');return {term:eventText(v.term,label+' · слово',160),translation:eventText(v.translation,label+' · переклад',300)};});
  const exercises=eventArray(u.exercises,label+' · вправи',3,EVENT_LIMITS.exercises).map((value,i)=>{
   const e=eventObject(value,label+' · вправа'),at=`${label}, вправа ${i+1}`;
   if(!Object.hasOwn(EVENT_TYPES,e.type))throw new Error(at+': невідомий тип. Доступні choice, translate, gap, order.');
   const answers=eventArray(e.answers,at+' · відповіді',1,5).map(a=>eventText(a,at+' · відповідь',500));
   if(answers.some(a=>!eventAnswerKey(a)))throw new Error(at+': відповідь не може складатися лише з пунктуації.');
   if(new Set(answers.map(eventAnswerKey)).size!==answers.length)throw new Error(at+': варіанти правильної відповіді повторюються.');
   const result={type:e.type,prompt:eventText(e.prompt,at+' · запитання'),answers,explanation:eventText(e.explanation,at+' · пояснення')};
   if(e.type==='gap'&&(result.prompt.match(/___/g)||[]).length!==1)throw new Error(at+': познач рівно один пропуск у запитанні як ___.');
   if(e.type==='choice'){
    result.options=eventArray(e.options,at+' · варіанти',2,6).map(a=>eventText(a,at+' · варіант',500));
    if(new Set(result.options.map(eventAnswerKey)).size!==result.options.length)throw new Error(at+': варіанти вибору мають бути різними.');
    if(result.options.filter(o=>answers.some(a=>eventAnswerKey(a)===eventAnswerKey(o))).length!==1)throw new Error(at+': серед варіантів має бути рівно одна правильна відповідь.');
   }
   if(e.type==='order'){
    result.tokens=eventArray(e.tokens,at+' · плитки',2,24).map(t=>eventText(t,at+' · плитка',100));
    if(result.tokens.some(t=>/\s/.test(t)))throw new Error(at+': кожна плитка tokens має містити одне слово; пунктуацію приєднай до слова.');
    const bank=result.tokens.map(eventAnswerKey);
    const possible=answers.some(a=>{const available=[...bank];return a.split(/\s+/).every(token=>{const j=available.indexOf(eventAnswerKey(token));if(j<0)return false;available.splice(j,1);return true;});});
    if(!possible)throw new Error(at+': правильну відповідь неможливо скласти з наданих плиток.');
   }
   return result;
  });
  return {title:eventText(u.title,label+' · назва',120),goal:eventText(u.goal,label+' · мета',500),vocabulary,exercises};
 });
 return {version:1,language:LANGUAGE,title:eventText(data.title,'Назва Event',120),description:eventText(data.description,'Опис Event',800),level:data.level,section:{title:eventText(section.title,'Назва розділу',120),units}};
}
function parseEventImport(text){
 if(new Blob([text]).size>EVENT_LIMITS.bytes)throw new Error('Файл завеликий. Максимум — 1 МБ.');
 let clean=text.trim();
 if(/^```/.test(clean)){const fenced=clean.match(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i);if(!fenced)throw new Error('Скопіюй повний JSON-блок, разом із початком та кінцем.');clean=fenced[1].trim();}
 let value;try{value=JSON.parse(clean);}catch{throw new Error('Не вдалося прочитати JSON. Встав повну відповідь без додаткового тексту. Якщо вона обірвалася, попроси ChatGPT створити готовий JSON-файл.');}
 return validateEventCourse(value);
}
function eventStatus(id,message,error=false){$(id).textContent=message;$(id).className='event-status '+(error?'bad':'good');}
function eventDemoCourse(){
 const en=IS_EN;
 return {version:1,language:LANGUAGE,title:'Перший день у школі',description:'Невеликий приклад: привітайся та запитай, де клас.',level:'A1',section:{title:'Знайомство зі школою',units:[
  {title:'Привітання',goal:'Привітайся з учителем і назви своє ім’я.',vocabulary:en?[{term:'Good morning',translation:'Доброго ранку'},{term:'My name is Anna.',translation:'Мене звати Анна.'}]:[{term:'Guten Morgen',translation:'Доброго ранку'},{term:'Ich heiße Anna.',translation:'Мене звати Анна.'}],exercises:[
   {type:'choice',prompt:'Як сказати «Доброго ранку»?',options:en?['Good morning','Good night','Thank you']:['Guten Morgen','Gute Nacht','Danke'],answers:[en?'Good morning':'Guten Morgen'],explanation:'Так вітаються вранці.'},
   {type:'translate',prompt:'Переклади: «Мене звати Анна.»',answers:en?['My name is Anna.']:['Ich heiße Anna.','Mein Name ist Anna.'],explanation:en?'My name is… — Мене звати…':'Ich heiße… — Мене звати…'},
   {type:'gap',prompt:en?'Good ___! (Доброго ранку!)':'Guten ___! (Доброго ранку!)',answers:[en?'morning':'Morgen'],explanation:'Встав слово «ранок».'},
   {type:'order',prompt:'Склади: «Мене звати Анна.»',tokens:en?['My','name','is','Anna.']:['Ich','heiße','Anna.'],answers:[en?'My name is Anna.':'Ich heiße Anna.'],explanation:en?'My name is + ім’я.':'Ich heiße + ім’я.'}
  ]},
  {title:'Де мій клас?',goal:'Запитай дорогу до класу та подякуй.',vocabulary:en?[{term:'the classroom',translation:'класна кімната'},{term:'Thank you',translation:'Дякую'}]:[{term:'das Klassenzimmer',translation:'класна кімната'},{term:'Danke',translation:'Дякую'}],exercises:[
   {type:'choice',prompt:'Обери переклад «класна кімната».',options:en?['the classroom','the library','the playground']:['das Klassenzimmer','die Bibliothek','der Schulhof'],answers:[en?'the classroom':'das Klassenzimmer'],explanation:'У класній кімнаті проводять уроки.'},
   {type:'translate',prompt:'Переклади: «Дякую».',answers:en?['Thank you','Thanks']:['Danke','Danke schön'],explanation:'Коротка ввічлива подяка.'},
   {type:'gap',prompt:en?'Where is the ___? (Де класна кімната?)':'Wo ist das ___? (Де класна кімната?)',answers:[en?'classroom':'Klassenzimmer'],explanation:'Назва приміщення без артикля, бо він уже є у реченні.'},
   {type:'order',prompt:'Склади: «Де класна кімната?»',tokens:en?['Where','is','the','classroom?']:['Wo','ist','das','Klassenzimmer?'],answers:[en?'Where is the classroom?':'Wo ist das Klassenzimmer?'],explanation:en?'Where is…? — Де…?':'Wo ist…? — Де…?'}
  ]}
 ]}};
}
function buildEventPrompt(brief){
 const sample=eventDemoCourse();sample.section.units=sample.section.units.slice(0,1);
 return `Створи оригінальний тематичний мовний Event для тренажера з короткими інтерактивними уроками.
Мова навчання: ${LANGUAGE==='de'?'німецька':'англійська'} (${LANGUAGE}). Мова інструкцій, перекладів і пояснень: українська.
Тема: ${brief.topic}
Рівень: ${brief.level}. Рівно один розділ, ${brief.units} юнітів; рівно ${brief.exercises} вправ у кожному.
Контекст учня: ${brief.context||'Дорослий учень; практичне щоденне спілкування.'}

Побудуй послідовний маршрут від простого до складного: кожен юніт має одну конкретну комунікативну мету. Навчай слів, сталих фраз і коротких діалогів за темою. Повертай лексику попередніх юнітів у нових ситуаціях. Не копіюй уроків інших застосунків.
Поверни лише один повний JSON-об’єкт або готовий .json файл, без вступу. Формат version: 1. Використай section (один об’єкт), не sections. Не додавай службові id або прогрес.
Обмеження: 1–12 юнітів; 3–20 вправ і 1–20 слів/фраз vocabulary у кожному. Короткі назви до 120 символів; опис до 800; мета до 500. Запитання та пояснення до 1000 символів. Дай 1–5 допустимих відповідей у answers, кожна до 500 символів. Не додавай порожні поля.
У кожному юніті чергуй ці механіки:
• choice: prompt, 2–6 різних options, рівно один із варіантів правильний; answers містить правильну відповідь. Відволікальні варіанти мають бути однозначно хибними.
• translate: prompt з фразою для перекладу; answers містить усі природні прийнятні переклади. Уточнюй контекст для однозначності.
• gap: у prompt рівно один пропуск ___; answers містить лише пропущене слово/фразу.
• order: prompt українською; 2–24 tokens (по одному слову на плитку, пунктуація разом зі словом), answers — повне речення з цих плиток через пробіл. Повторювані слова потребують повторюваних плиток.
До кожної вправи додай коротке пояснення explanation українською. Регістр і кінцева крапка/знак питання не враховуються при перевірці. Зберігай діакритику. Не дублюй відповіді, що відрізняються тільки регістром чи кінцевою пунктуацією. Не вставляй HTML, зображення або зовнішні посилання. Перевір правильність мови, усі відповіді та можливість скласти кожне речення з tokens.

Нижче лише приклад структури з 1 юнітом. Створи НОВИЙ зміст за моєю темою, рівнем і запитаною кількістю юнітів та вправ:
${JSON.stringify(sample,null,2)}

У твоїй відповіді level має бути "${brief.level}", language — "${LANGUAGE}". Заверши весь JSON; не скорочуй масиви й не використовуй «…» замість даних.`;
}
function setEventView(view){const library=view==='library';$('eventCreator').hidden=library;$('eventLibrary').hidden=!library;$('eventShowLibrary').setAttribute('aria-pressed',String(library));$('eventShowCreator').setAttribute('aria-pressed',String(!library));}
function renderEventVocabulary(target,items){target.replaceChildren();for(const v of items){const row=element('div');row.append(element('dt',v.term),element('dd',v.translation));target.append(row);}}
function renderEventPreview(course){
 const out=$('eventPreviewContent');out.replaceChildren();out.append(element('h3',course.title),element('p',course.description,'muted'),element('span',`${course.level} · ${course.language.toUpperCase()} · 1 розділ · ${course.section.units.length} юнітів`,'badge'),element('p',course.section.title));
 course.section.units.forEach((unit,i)=>{const details=element('details','','event-preview-unit');details.append(element('summary',`${i+1}. ${unit.title} · ${unit.exercises.length} вправ`),element('p',unit.goal,'muted'));const vocab=element('dl','','event-vocabulary');renderEventVocabulary(vocab,unit.vocabulary);details.append(vocab);const list=element('ol','','event-preview-exercises');for(const e of unit.exercises){const li=element('li');li.append(element('strong',EVENT_TYPES[e.type]+': '+e.prompt));if(e.options)li.append(element('p','Варіанти: '+e.options.join(' / ')));if(e.tokens)li.append(element('p','Плитки: '+e.tokens.join(' · ')));li.append(element('p','Відповідь: '+e.answers.join(' / '),'good'),element('p',e.explanation,'muted'));list.append(li);}details.append(list);out.append(details);});
 $('eventPreview').hidden=false;
}
function invalidateEventPreview(){eventImportDraft=null;$('eventPreview').hidden=true;eventStatus('eventImportStatus','');}
function previewEventImport(){
 invalidateEventPreview();
 try{eventImportDraft=parseEventImport($('eventImportText').value);renderEventPreview(eventImportDraft);eventStatus('eventImportStatus','Формат перевірено. Переглянь юніти та збережи Event.');}
 catch(err){eventStatus('eventImportStatus',err.message,true);}
}
async function initializeEvents(){
 $('eventLanguageHint').textContent='Мова уроків: '+(IS_EN?'англійська':'німецька');$('eventLibraryLanguage').textContent=LANGUAGE.toUpperCase();$('eventAnswer').lang=LANGUAGE;
 try{learningEvents=await dbOperation('events','readonly',store=>store.getAll());learningEvents.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));eventsReady=true;renderEventLibrary();setEventView(learningEvents.length?'library':'creator');}
 catch(err){eventsReady=false;eventStatus('eventLibraryStatus','Не вдалося відкрити Events. Онови сторінку. '+err.message,true);}
}
function eventCompleted(record,index){return !!record.progress?.[index]?.completedAt;}
function eventUnlocked(record,index){return index===0||eventCompleted(record,index-1);}
function eventNodeIcon(kind){
 const paths={book:'M4 5h6c1 0 2 1 2 2 0-1 1-2 2-2h6v14h-6c-1 0-2 1-2 2 0-1-1-2-2-2H4z M12 7v14',star:'m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z',check:'m5 12 4 4L19 6',lock:'M6 10h12v10H6z M8 10V7a4 4 0 0 1 8 0v3',trophy:'M7 3h10v8a5 5 0 0 1-10 0z M7 5H3v3a5 5 0 0 0 4 5 M17 5h4v3a5 5 0 0 1-4 5 M12 16v5 M7 21h10'};
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[kind]);svg.append(path);return svg;
}
function renderEventTrail(record){
 const viewport=element('div','','event-trail-viewport'),trail=element('div','','event-trail');const units=record.course.section.units,height=units.length*132;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox',`0 0 400 ${height}`);svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');svg.classList.add('event-trail-lines');
 const positions=[200,260,200,140];
 for(let i=1;i<units.length;i++){const x1=positions[(i-1)%4],x2=positions[i%4],y1=(i-1)*132+42,y2=i*132+42;const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',`M${x1} ${y1} C${x1} ${y1+66},${x2} ${y2-66},${x2} ${y2}`);p.setAttribute('class',eventCompleted(record,i-1)?'is-connected':'');svg.append(p);}trail.append(svg);
 const firstNext=units.findIndex((u,i)=>!eventCompleted(record,i));
 units.forEach((unit,i)=>{const done=eventCompleted(record,i),open=eventUnlocked(record,i),next=i===firstNext;const row=element('div','','event-trail-row');row.style.setProperty('--event-node-x',positions[i%4]/4+'%');const button=makeButton('',()=>openEventUnit(record.id,i),'event-level'+(done?' is-done':'')+(next?' is-next':'')+(!open?' is-locked':'')+(i===units.length-1?' is-finale':''));button.disabled=!open;button.setAttribute('aria-label',`Юніт ${i+1}: ${unit.title}. ${done?'Пройдено':open?'Почати':'Спочатку пройди попередній юніт'}`);if(next)button.setAttribute('aria-current','step');button.append(eventNodeIcon(!open?'lock':i===units.length-1?'trophy':done?'check':i%2?'book':'star'),element('span',String(i+1),'event-level-number'));const name=element('div','','event-level-label');name.append(element('strong',unit.title),element('small',done?`${record.progress[i].bestScore}/${unit.exercises.length} · повторити`:next?'ПОЧАТИ':!open?'ЗАКРИТО':`${unit.exercises.length} вправ`));row.append(button,name);trail.append(row);});viewport.append(trail);return viewport;
}
function renderEventLibrary(){
 $('eventCount').textContent=`(${learningEvents.length})`;$('eventEmpty').hidden=!!learningEvents.length;const list=$('eventList');list.replaceChildren();
 for(const record of learningEvents){const c=record.course,done=c.section.units.filter((u,i)=>eventCompleted(record,i)).length,card=element('article','','event-course');const header=element('div','','event-course-header');const line=element('div','','list-head'),title=element('div');title.append(element('span',`${c.level} · ${c.language.toUpperCase()} · РОЗДІЛ 1`,'event-eyebrow'),element('h3',c.title));const actions=element('div','','actions');actions.append(makeButton('Експорт JSON',()=>exportEvent(record)),makeButton('Видалити',()=>deleteEvent(record.id),'danger'));line.append(title,actions);header.append(line,element('p',c.section.title),element('p',c.description,'muted'));const status=element('div','','event-course-progress');const bar=element('progress');bar.max=c.section.units.length;bar.value=done;bar.setAttribute('aria-label',`Пройдено ${done} з ${c.section.units.length} юнітів`);status.append(bar,element('span',`${done} / ${c.section.units.length}`));header.append(status);if(done===c.section.units.length)header.append(element('p','Розділ завершено! Можна повторити будь-який юніт.','good'));card.append(header,renderEventTrail(record));list.append(card);}
}
async function saveImportedEvent(){
 if(eventSaving||!eventImportDraft)return;
 if(!eventsReady){eventStatus('eventImportStatus','Сховище Events недоступне. Онови сторінку й повтори.',true);return;}
 const course=eventImportDraft;
 if(learningEvents.some(r=>JSON.stringify(r.course)===JSON.stringify(course))){eventStatus('eventImportStatus','Цей Event уже збережено. Відкрий «Мої Events».',true);return;}
 const record={id:globalThis.crypto?.randomUUID?.()||'event-'+Date.now().toString(36)+Math.random().toString(36).slice(2),createdAt:new Date().toISOString(),course,progress:{}};
 eventSaving=true;$('eventSave').disabled=true;
 try{await dbOperation('events','readwrite',store=>store.add(record));learningEvents.unshift(record);invalidateEventPreview();$('eventImportText').value='';$('eventImportFile').value='';renderEventLibrary();setEventView('library');eventStatus('eventLibraryStatus','Event збережено. Натисни перший рівень на доріжці.');$('eventLibrary').scrollIntoView({behavior:'smooth',block:'start'});}
 catch(err){eventStatus('eventImportStatus','Не вдалося зберегти Event. JSON залишився у формі. '+err.message,true);}
 finally{eventSaving=false;$('eventSave').disabled=false;}
}
function exportEvent(record){const url=URL.createObjectURL(new Blob([JSON.stringify(record.course,null,2)],{type:'application/json;charset=utf-8'}));const link=element('a');link.href=url;link.download=`event-${record.course.language}-${record.id}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);eventStatus('eventLibraryStatus','Експортовано урок. Особистий прогрес залишається в цьому браузері.');}
async function deleteEvent(id){
 if(eventSaving)return;const record=learningEvents.find(r=>r.id===id);if(!record||!confirm(`Видалити Event «${record.course.title}» і його прогрес?`))return;
 eventSaving=true;try{await dbOperation('events','readwrite',store=>store.delete(id));learningEvents=learningEvents.filter(r=>r.id!==id);renderEventLibrary();eventStatus('eventLibraryStatus','Event видалено.');}catch(err){eventStatus('eventLibraryStatus','Не вдалося видалити Event. '+err.message,true);}finally{eventSaving=false;}
}
function openEventUnit(id,unitIndex){
 if(eventSaving||eventPendingSave)return;const record=learningEvents.find(r=>r.id===id);if(!record||!eventUnlocked(record,unitIndex))return;const unit=record.course.section.units[unitIndex];if(!unit)return;
 eventSession={recordId:id,unitIndex,index:0,answers:[],checked:false,phase:'intro',selected:'',tileIds:[],tiles:[]};
 $('eventWorkspace').hidden=true;$('eventPlayer').hidden=false;$('eventLessonIntro').hidden=false;$('eventExercisePanel').hidden=true;$('eventResult').hidden=true;
 $('eventPlayerCourse').textContent=record.course.title;$('eventPlayerTitle').textContent=unit.title;$('eventPlayerMeta').textContent=`Юніт ${unitIndex+1} / ${record.course.section.units.length}`;$('eventUnitGoal').textContent=unit.goal;renderEventVocabulary($('eventVocabulary'),unit.vocabulary);$('eventPlayerTitle').focus();$('eventPlayer').scrollIntoView({behavior:'smooth',block:'start'});
}
function currentEventUnit(){const record=learningEvents.find(r=>r.id===eventSession?.recordId);return record?.course.section.units[eventSession.unitIndex];}
function currentEventExercise(){return currentEventUnit()?.exercises[eventSession.index];}
function beginEventLesson(){if(!eventSession||eventSession.phase!=='intro')return;eventSession.phase='exercise';$('eventLessonIntro').hidden=true;$('eventExercisePanel').hidden=false;showEventExercise();}
function showEventExercise(){
 const e=currentEventExercise(),s=eventSession;if(!e)return;s.checked=false;s.selected='';s.tileIds=[];s.tiles=shuffled((e.tokens||[]).map((text,id)=>({text,id})));
 $('eventExerciseProgress').textContent=`Вправа ${s.index+1} з ${currentEventUnit().exercises.length}`;$('eventLessonProgress').max=currentEventUnit().exercises.length;$('eventLessonProgress').value=s.index;$('eventExerciseType').textContent=EVENT_TYPES[e.type];$('eventExercisePrompt').textContent=e.prompt;
 $('eventAnswer').value='';$('eventAnswer').disabled=false;$('eventTextAnswer').hidden=!['translate','gap'].includes(e.type);$('eventOrderAnswer').hidden=e.type!=='order';$('eventChoices').hidden=e.type!=='choice';$('eventChoices').replaceChildren();$('eventFeedback').replaceChildren();$('eventFeedback').hidden=true;
 $('eventCheck').hidden=false;$('eventCheck').disabled=true;$('eventSkip').hidden=false;$('eventNext').hidden=true;
 if(e.type==='choice'){for(const option of shuffled(e.options)){const button=makeButton(option,()=>{if(s.checked)return;s.selected=option;for(const b of $('eventChoices').children)b.setAttribute('aria-pressed',String(b===button));$('eventCheck').disabled=false;},'gap-choice');button.setAttribute('aria-pressed','false');$('eventChoices').append(button);}}
 if(e.type==='order')renderEventTiles();
 if(['translate','gap'].includes(e.type))$('eventAnswer').focus();else $('eventExercisePrompt').focus();
}
function renderEventTiles(){
 const s=eventSession,built=$('eventBuilt'),bank=$('eventBank');built.replaceChildren();bank.replaceChildren();
 for(const id of s.tileIds){const tile=s.tiles.find(t=>t.id===id),button=makeButton(tile.text,()=>{if(s.checked)return;s.tileIds=s.tileIds.filter(x=>x!==id);renderEventTiles();},'tile-btn');button.disabled=s.checked;built.append(button);}
 if(!s.tileIds.length)built.append(element('span','Склади речення тут…','muted'));
 for(const tile of s.tiles){const button=makeButton(tile.text,()=>{if(s.checked||s.tileIds.includes(tile.id))return;s.tileIds.push(tile.id);renderEventTiles();},'tile-btn');button.disabled=s.checked||s.tileIds.includes(tile.id);bank.append(button);}
 s.selected=s.tileIds.map(id=>s.tiles.find(t=>t.id===id).text).join(' ');$('eventCheck').disabled=s.checked||!s.selected;$('eventClearTiles').disabled=s.checked;
}
function checkEventAnswer(skip=false){
 const s=eventSession;if(!s||s.phase!=='exercise'||s.checked)return;const e=currentEventExercise();const answer=skip?'':['choice','order'].includes(e.type)?s.selected:$('eventAnswer').value.trim();if(!skip&&!answer)return;
 s.checked=true;const ok=!skip&&e.answers.some(a=>eventAnswerKey(a)===eventAnswerKey(answer));s.answers.push({index:s.index,answer,ok});playAnswerSound(ok);$('eventAnswer').disabled=true;
 if(e.type==='order')renderEventTiles();
 for(const b of $('eventChoices').children){b.disabled=true;if(e.answers.some(a=>eventAnswerKey(a)===eventAnswerKey(b.textContent)))b.classList.add('is-correct');else if(b.getAttribute('aria-pressed')==='true')b.classList.add('is-wrong');}
 const feedback=$('eventFeedback');feedback.replaceChildren(element('strong',ok?'Правильно!':'Запам’ятай відповідь'),element('p','Відповідь: '+e.answers.join(' / ')),element('p',e.explanation));feedback.className='event-feedback '+(ok?'good':'bad');feedback.hidden=false;$('eventLessonProgress').value=s.index+1;$('eventCheck').hidden=true;$('eventSkip').hidden=true;$('eventNext').hidden=false;$('eventNext').textContent=s.index+1===currentEventUnit().exercises.length?'Завершити юніт':'Далі';$('eventNext').focus();
}
async function nextEventExercise(){if(!eventSession?.checked||eventSession.phase!=='exercise')return;eventSession.index++;if(eventSession.index===currentEventUnit().exercises.length)await finishEventLesson();else showEventExercise();}
async function finishEventLesson(){
 const s=eventSession,unit=currentEventUnit();s.phase='result';const score=s.answers.filter(a=>a.ok).length;$('eventExercisePanel').hidden=true;$('eventResult').hidden=false;$('eventScore').textContent=`${score} з ${unit.exercises.length} правильних відповідей · ${Math.round(score/unit.exercises.length*100)}%`;
 const mistakes=$('eventMistakes');mistakes.replaceChildren();for(const a of s.answers.filter(a=>!a.ok)){const e=unit.exercises[a.index],card=element('div','','event-mistake');card.append(element('strong',e.prompt),element('p','Твоя відповідь: '+(a.answer||'—')),element('p','Правильно: '+e.answers.join(' / '),'good'),element('p',e.explanation));mistakes.append(card);}
 eventPendingSave={recordId:s.recordId,unitIndex:s.unitIndex,score,total:unit.exercises.length,completedAt:new Date().toISOString()};await saveEventProgress();
}
async function saveEventProgress(){
 if(!eventPendingSave||eventSaving)return;eventSaving=true;$('eventRetrySave').hidden=true;$('eventNextUnit').disabled=true;$('eventRepeat').disabled=true;$('eventReturn').disabled=true;$('eventExit').disabled=true;eventStatus('eventProgressStatus','Зберігаємо прогрес…');
 const pending=eventPendingSave;
 try{
  // Read and update in one transaction so another tab cannot erase other unit results.
  const updated=await new Promise((resolve,reject)=>{const tx=db.transaction('events','readwrite'),store=tx.objectStore('events'),get=store.get(pending.recordId);let record;get.onsuccess=()=>{record=get.result;if(!record){tx.abort();return;}const old=record.progress?.[pending.unitIndex];record.progress={...record.progress,[pending.unitIndex]:{completedAt:pending.completedAt,lastScore:pending.score,bestScore:Math.max(old?.bestScore||0,pending.score),total:pending.total,attempts:(old?.attempts||0)+1}};store.put(record);};tx.oncomplete=()=>resolve(record);tx.onabort=()=>reject(tx.error||new Error('Event був видалений або збереження перервано.'));tx.onerror=()=>reject(tx.error||new Error('Не вдалося записати результат.'));});
  learningEvents=learningEvents.map(r=>r.id===updated.id?updated:r);eventPendingSave=null;renderEventLibrary();eventStatus('eventProgressStatus','Прогрес збережено. '+(pending.unitIndex+1===updated.course.section.units.length?'Усі юніти розділу пройдено!':'Наступний рівень відкрито.'));$('eventNextUnit').hidden=pending.unitIndex+1>=updated.course.section.units.length;$('eventNextUnit').disabled=false;$('eventRepeat').disabled=false;
 }catch(err){eventStatus('eventProgressStatus','Прогрес не збережено. Натисни «Повторити збереження». '+err.message,true);$('eventRetrySave').hidden=false;$('eventNextUnit').hidden=true;}
 finally{eventSaving=false;$('eventReturn').disabled=false;$('eventExit').disabled=false;}
}
function eventHasUnfinishedWork(){return eventSaving||!!eventPendingSave||eventSession?.phase==='exercise';}
function exitEventLesson(){
 if(eventSaving)return;if(eventHasUnfinishedWork()&&!confirm('Повернутися до Events? Незбережений результат цього юніту буде втрачено.'))return;
 eventSession=null;eventPendingSave=null;$('eventPlayer').hidden=true;$('eventWorkspace').hidden=false;setEventView('library');renderEventLibrary();$('eventShowLibrary').focus();
}
$('eventBriefForm').addEventListener('submit',e=>{e.preventDefault();const count=Number($('eventUnitCount').value);if(!Number.isInteger(count)||count<1||count>12){eventStatus('eventPromptStatus','Обери від 1 до 12 юнітів.',true);return;}const brief={topic:$('eventTopic').value.trim(),level:$('eventLevel').value,units:count,exercises:Number($('eventExerciseCount').value),context:$('eventContext').value.trim()};if(!brief.topic){eventStatus('eventPromptStatus','Вкажи тему розділу.',true);return;}$('eventPrompt').value=buildEventPrompt(brief);$('eventPromptPanel').hidden=false;eventStatus('eventPromptStatus','Промпт готовий. Скопіюй його в ChatGPT, потім повернись із JSON.');});
$('eventCopyPrompt').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('eventPrompt').value);eventStatus('eventPromptStatus','Промпт скопійовано. Встав його у ChatGPT.');}catch{$('eventPrompt').focus();$('eventPrompt').select();eventStatus('eventPromptStatus','Автоматичне копіювання недоступне. Текст виділено — натисни Ctrl+C або скористайся меню копіювання.');}});
$('eventImportText').addEventListener('input',invalidateEventPreview);
$('eventValidate').addEventListener('click',previewEventImport);
$('eventImportFile').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;invalidateEventPreview();try{if(file.size>EVENT_LIMITS.bytes)throw new Error('Файл завеликий. Максимум — 1 МБ.');$('eventImportText').value=await file.text();previewEventImport();}catch(err){eventStatus('eventImportStatus',err.message,true);}finally{e.target.value='';}});
$('eventDemo').addEventListener('click',()=>{if($('eventImportText').value.trim()&&!confirm('Замінити текст імпорту навчальним прикладом?'))return;$('eventImportText').value=JSON.stringify(eventDemoCourse(),null,2);previewEventImport();});
$('eventSave').addEventListener('click',saveImportedEvent);
$('eventShowLibrary').addEventListener('click',()=>setEventView('library'));
$('eventShowCreator').addEventListener('click',()=>setEventView('creator'));
$('eventBegin').addEventListener('click',beginEventLesson);
$('eventAnswerForm').addEventListener('submit',e=>{e.preventDefault();checkEventAnswer();});
$('eventAnswer').addEventListener('input',()=>{if(eventSession&&!eventSession.checked)$('eventCheck').disabled=!$('eventAnswer').value.trim();});
$('eventSkip').addEventListener('click',()=>checkEventAnswer(true));
$('eventNext').addEventListener('click',nextEventExercise);
$('eventClearTiles').addEventListener('click',()=>{if(eventSession&&!eventSession.checked){eventSession.tileIds=[];renderEventTiles();}});
$('eventExit').addEventListener('click',exitEventLesson);$('eventReturn').addEventListener('click',exitEventLesson);
$('eventRepeat').addEventListener('click',()=>{if(eventSession&&!eventPendingSave)openEventUnit(eventSession.recordId,eventSession.unitIndex);});
$('eventNextUnit').addEventListener('click',()=>{if(eventSession&&!eventPendingSave)openEventUnit(eventSession.recordId,eventSession.unitIndex+1);});
$('eventRetrySave').addEventListener('click',saveEventProgress);
window.addEventListener('beforeunload',e=>{if(eventHasUnfinishedWork()){e.preventDefault();e.returnValue='';}});
