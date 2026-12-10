import { makeAIQueue } from './services/aiTraining.js';
import { getQuestionTypes, migrateStoredWords, questionComponents, promptForType, combinedPrompt, combinationError, questionParts, questionPhotos } from './services/questionTypes.js';
import { saveWordMetadata } from './services/dictionaryWords.js';
// Temporary compatibility layer. Execute classic scripts in their original order.
// This keeps shared state and initialization timing intact during migration.
let loading;

export function loadLegacy() {
  window.languageTrainerDictionary = Object.freeze({ saveWordMetadata });
  window.languageTrainerAI = Object.freeze({ makeAIQueue });
  window.languageTrainerQuestionTypes = Object.freeze({ getQuestionTypes, migrateStoredWords, questionComponents, promptForType, combinedPrompt, combinationError, questionParts, questionPhotos });
  if (!loading) {
    loading = (async () => {
      for (const file of ["script.js", "audio.js", "main.js"]) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          const legacyUrl = new URL(`legacy/${file}`, document.baseURI);
          if (file === 'script.js') legacyUrl.searchParams.set('ui', 'word-info-correct-alternatives-1');
          if (file === 'script.js') legacyUrl.searchParams.set('grammar', 'multi-question-components-2');
          legacyUrl.searchParams.set('trainingSession', '2');
          legacyUrl.searchParams.set('dictionary', 'knowledge-base-1');
          script.src = legacyUrl.href;
          script.async = false;
          script.onload = resolve;
          script.onerror = () => reject(new Error(`Не вдалося завантажити ${file}`));
          document.body.append(script);
        });
      }
    })();
  }
  return loading;
}
