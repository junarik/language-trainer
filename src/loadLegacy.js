import { MEDAL_TYPES, summarizeMedals } from "./services/goldMastery.js";
import * as learningStreak from "./services/learningStreak.js";
import { navigationPageIds } from "./services/navigationPages.js";
import * as studyLanguage from "./services/studyLanguage.js";
import { uiText, uiLocale, partOfSpeechOptions, displayExercisePrompt } from "./i18n/index.js";
import * as mistakeReview from "./services/mistakeReview.js";
import * as aiTestLibrary from "./services/aiTestLibrary.js";
import * as savedAITests from "./services/savedAITests.js";
import * as aiSessionProgress from "./services/aiSessionProgress.js";
import { makeAIQueue } from './services/aiTraining.js';
import { cleanExerciseExplanation } from './services/exerciseFeedback.js';
import { getQuestionTypes, migrateStoredWords, questionComponents, combinedPrompt, questionParts, questionPhotos } from './services/questionTypes.js';
// Temporary compatibility layer. Execute classic scripts in their original order.
// This keeps shared state and initialization timing intact during migration.
let loading;

export function loadLegacy() {
  window.languageTrainerPageIds = navigationPageIds;
  window.languageTrainerStudy = studyLanguage;
  window.languageTrainerI18n = Object.freeze({ uiText, uiLocale, partOfSpeechOptions, displayExercisePrompt });
  window.languageTrainerAI = Object.freeze({ makeAIQueue, cleanExerciseExplanation });
  window.languageTrainerAIProgress = aiSessionProgress;
  window.languageTrainerSavedTests = savedAITests;
  window.languageTrainerTestLibrary = aiTestLibrary;
  window.languageTrainerMistakes = mistakeReview;
  window.languageTrainerStreak = learningStreak;
  window.languageTrainerMedals = MEDAL_TYPES;
  window.languageTrainerSummarizeMedals = summarizeMedals;
  window.languageTrainerQuestionTypes = Object.freeze({ getQuestionTypes, migrateStoredWords, questionComponents, combinedPrompt, questionParts, questionPhotos });
  if (!loading) {
    loading = (async () => {
      for (const file of ["script.js", "audio.js", "main.js"]) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          const legacyUrl = new URL(`legacy/${file}`, document.baseURI);
          if (file === 'script.js') legacyUrl.searchParams.set('ui', 'word-info-correct-alternatives-1');
          if (file === 'script.js') legacyUrl.searchParams.set('grammar', 'multi-question-components-2');
          legacyUrl.searchParams.set('trainingSession', '7');
          legacyUrl.searchParams.set('dictionary', 'pagination-4');
          legacyUrl.searchParams.set('i18n', '2');
          legacyUrl.searchParams.set('settingsPages', '4');
          legacyUrl.searchParams.set('testLibrary', '6');
          legacyUrl.searchParams.set('streakUI', '2');
          legacyUrl.searchParams.set('mistakeReview', '1');
          script.src = legacyUrl.href;
          script.async = false;
          script.onload = resolve;
          script.onerror = () => reject(new Error(uiText("Could not load {0}", file)));
          document.body.append(script);
        });
      }
    })();
  }
  return loading;
}
