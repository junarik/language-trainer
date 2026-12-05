'use strict';
// Bridge for the React navigation. The old engine still owns the page contents.
window.languageTrainer = Object.freeze({ showTab });
// Запуск програми після завантаження script.js, audio.js та events.js.

$('addTag').replaceChildren(icon('plus'));$('addQuestion').replaceChildren(icon('plus'),document.createTextNode('Додати запитання'));initializeStorage().then(async()=>{await initializeEvents();drawTypeFilters();resetForm();render();restoreWorkspace();renderHistory();let tab=null;try{tab=sessionStorage.getItem('language-trainer-switch-tab');sessionStorage.removeItem('language-trainer-switch-tab');}catch{}if(TAB_NAMES.includes(tab))showTab(tab);lastDailyDay=localDay(new Date());setInterval(refreshDailyDate,30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDailyDate();});document.querySelector('main').inert=false;window.addEventListener('pagehide',saveWorkspace);}).catch(err=>{$('storageStatus').textContent='База даних недоступна';$('storageWarning').textContent='Не вдалося відкрити або перенести дані. Онови сторінку або перевір налаштування сховища браузера. '+err.message;$('storageWarning').hidden=false;});
