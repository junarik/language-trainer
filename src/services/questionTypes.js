// The only source of truth for supported question types.
export function getQuestionTypes(isEn = false) {
  const types = Object.assign(Object.create(null), {
    definition: {
      label: 'Пояснення слова',
      instruction: 'Обери слово, яке підпадає під пояснення.',
      placeholder: isEn ? 'to successfully deal with a problem or difficulty' : 'einen Fehler oder ein Problem beseitigen',
      difficulty: 'hard'
    },
    photo: {
      label: 'Фото → слово або вираз',
      instruction: 'Обери слово або вираз, який відповідає зображенню.',
      placeholder: 'Необов’язкова підказка або контекст…',
      difficulty: 'easy'
    },
    gap: {
      label: 'Пропущене слово',
      instruction: 'Обери слово або вираз, який підходить до пропуску.',
      placeholder: isEn ? 'She managed to ___ her fear.' : 'Wir müssen den Fehler ___.',
      difficulty: 'easy'
    }
  });
  for (const type of Object.values(types)) Object.freeze(type);
  return Object.freeze(types);
}
const supported = getQuestionTypes();
export const isQuestionType = id => Object.hasOwn(supported, id);

// Compatibility only: preserve old questions without recreating their types.
// Unknown old questions are disabled for review, not deleted.
export function migrateStoredWords(words) {
  if (!Array.isArray(words)) throw new Error('Некоректний словник.');
  let changed = false;
  const next = words.map(w => {
    if (!w || !Array.isArray(w.questions)) throw new Error('Некоректні запитання у словнику.');
    let wordChanged = false;
    const questions = w.questions.map(q => {
      if (!q || typeof q !== 'object') throw new Error('Некоректне запитання.');
      if (isQuestionType(q.type)) return q;
      if (typeof q.prompt !== 'string' || !Array.isArray(q.answers)) throw new Error('Старе запитання потребує ручного відновлення: ' + w.term);
      const photo = typeof q.photo === 'string' && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(q.photo);
      if (!photo && !q.prompt.trim()) throw new Error('Старе запитання не має тексту або фото: ' + w.term);
      const type = photo ? 'photo' : q.prompt.includes('___') ? 'gap' : 'definition';
      changed = wordChanged = true;
      return { ...q, type, enabled: false };
    });
    return wordChanged ? { ...w, questions } : w;
  });
  return { words: changed ? next : words, changed };
}
