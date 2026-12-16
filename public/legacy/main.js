'use strict';
// Bridge for the React navigation. The old engine still owns the page contents.
// Expose the library-aware entry point and the controller methods used by My Tests.
window.languageTrainer = Object.freeze({ showTab, refreshDictionaryWords, startAI: startLibraryAI, saveGeneratedAI, startGeneratedAI, openLibraryTest, readTestLibrary, changeLibraryTest, practiceLibraryTest, reviewLibraryMistakes, readMistakeReview, startMistakeReview, aiRunActive: () => !!aiSession, hasPausedAI: () => !!pausedAI, prepareAIForReload: () => startedAt === null || pauseAIRound(), resumeAI: resumeAIRound, discardPausedAI, async aiTrainingSource() {
  if (!db) throw new Error(uiText("Dictionary is not loaded yet."));
  const state = await dbOperation('dictionary', 'readonly', store => store.get('current'));
  if (!Array.isArray(state?.words)) throw new Error(uiText("Could not read the dictionary."));
  return { language: LANGUAGE, words: state.words.map(({id, term, partOfSpeech, createdAt}) => ({id, term, partOfSpeech, createdAt})), parts: partOfSpeechOptions() };
} });
// Запуск програми після завантаження script.js, audio.js.

initializeStorage().then(() => {
  render();
  restoreWorkspace();
  renderHistory();
  let tab = null;
  try {
    tab = sessionStorage.getItem('language-trainer-switch-tab');
    sessionStorage.removeItem('language-trainer-switch-tab');
  } catch {}
  if (TAB_NAMES.includes(tab)) showTab(tab);
  else if (pausedAI) showTab(pausedAI.globalReview ? 'reviewMistakes' : 'aiTraining');
  setInterval(() => { if (!document.hidden) renderDaily(); }, 30000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) renderDaily();
  });
  document.querySelector('main').inert = false;
  window.addEventListener('pagehide', saveWorkspace);
  window.addEventListener('pagehide', checkpointAIRound);
}).catch(err => {
  $('storageStatus').textContent = uiText("Database unavailable");
  $('storageWarning').textContent = uiText("Could not open or migrate data. Reload the page or check browser storage settings.") + " " + err.message;
  $('storageWarning').hidden = false;
});
