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
export const isQuestionType = id => typeof id === 'string' && Object.hasOwn(supported, id);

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
      if (isQuestionType(q.type)) {
        const error = combinationError(q);
        if (error) throw new Error('Некоректна комбінація: ' + w.term + '. ' + error);
        return q;
      }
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

// A question has one answer and up to five independent additional clues.
export const MAX_ADDITIONAL_COMPONENTS = 5;
export function additionalComponents(q) {
  if (Array.isArray(q.components)) return q.components;
  if (isQuestionType(q.secondaryType) && q.secondaryType !== q.type)
    return [{ type: q.secondaryType, prompt: q.secondaryPrompt || '', ...(q.secondaryType === 'photo' ? { photo: q.photo } : {}) }];
  return [];
}
export function questionParts(q) {
  return [{ type: q.type, prompt: q.prompt || '', ...(q.type === 'photo' ? { photo: q.photo } : {}) }, ...additionalComponents(q)];
}
export function questionComponents(q) {
  return questionParts(q).map(part => part.type);
}
export function promptForType(q, type) {
  return questionParts(q).filter(part => part.type === type).map(part => part.prompt || '').filter(Boolean).join('\n\n');
}
export function combinedPrompt(q) {
  if (questionComponents(q).length === 1) return q.prompt;
  return questionParts(q).map(part => part.prompt).filter(value => typeof value === 'string' && value.trim()).join('\n\n');
}
const validPartPhoto = value => typeof value === 'string' && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
export function questionPhotos(q) {
  return questionParts(q).filter(part => part.type === 'photo' && validPartPhoto(part.photo)).map(part => part.photo);
}
export function combinationError(q) {
  if (q.components !== undefined) {
    if (!Array.isArray(q.components) || q.components.length > MAX_ADDITIONAL_COMPONENTS)
      return 'Дозволено максимум п’ять додаткових компонентів.';
    if (q.secondaryType || q.secondaryPrompt) return 'Змішані формати комбінацій.';
  } else if (q.secondaryType == null || q.secondaryType === '') {
    return q.secondaryPrompt != null && q.secondaryPrompt !== '' ? 'Додатковий текст без типу.' : '';
  } else {
    if (!isQuestionType(q.secondaryType) || q.type === q.secondaryType) return 'Некоректний додатковий тип.';
    if (typeof q.secondaryPrompt !== 'string') return 'Некоректний текст компонента.';
  }
  if (!isQuestionType(q.type) || typeof q.prompt !== 'string') return 'Некоректне основне запитання.';
  const parts = questionParts(q);
  for (const [i, part] of parts.entries()) {
    const prefix = `Компонент ${i + 1}: `;
    if (!part || !isQuestionType(part.type) || typeof part.prompt !== 'string') return prefix + 'некоректний тип або текст.';
    if (part.type !== 'photo' && !part.prompt.trim()) return prefix + 'введи текст.';
    if (part.type === 'gap' && !part.prompt.includes('___')) return prefix + 'познач пропуск як ___.';
    if (part.type === 'photo' && !validPartPhoto(part.photo)) return prefix + 'додай фото.';
    if (part.type !== 'photo' && part.photo) return prefix + 'фото без типу Фото.';
  }
  return '';
}
export function changeQuestionTypes(previousPrimary, previousSecondary, primary, secondary) {
  // Choosing the current secondary as primary swaps roles rather than dropping content.
  if (primary !== previousPrimary && primary === previousSecondary) secondary = previousPrimary;
  return { type: primary, secondaryType: isQuestionType(secondary) && secondary !== primary ? secondary : '' };
}
