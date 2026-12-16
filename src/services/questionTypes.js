import { uiText } from "../i18n/index.js";
import { validSvgIllustrationPhoto } from './svgIllustration.js';
// The only source of truth for supported question types.
export function getQuestionTypes(isEn = false) {
  const types = Object.assign(Object.create(null), {
    definition: {
      label: uiText("Word definition"),
      instruction: uiText("Choose the word matching the definition."),
      placeholder: isEn ? 'to successfully deal with a problem or difficulty' : 'einen Fehler oder ein Problem beseitigen',
      difficulty: 'hard'
    },
    photo: {
      label: uiText("Photo → word or expression"),
      instruction: uiText("Choose the word or expression matching the image."),
      placeholder: uiText("Optional hint or context…"),
      difficulty: 'easy'
    },
    gap: {
      label: uiText("Missing word"),
      instruction: uiText("Choose the word or expression that fits the blank."),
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
  if (!Array.isArray(words)) throw new Error(uiText("Invalid dictionary."));
  let changed = false;
  const next = words.map(w => {
    if (!w || !Array.isArray(w.questions)) throw new Error(uiText("Invalid questions in the dictionary."));
    let wordChanged = false;
    const questions = w.questions.map(q => {
      if (!q || typeof q !== 'object') throw new Error(uiText("Invalid question."));
      if (isQuestionType(q.type)) {
        const error = combinationError(q);
        if (error) throw new Error(uiText("Invalid combination:") + " " + w.term + '. ' + error);
        return q;
      }
      if (typeof q.prompt !== 'string' || !Array.isArray(q.answers)) throw new Error(uiText("An old question needs manual recovery:") + " " + w.term);
      const photo = validPartPhoto(q.photo);
      if (!photo && !q.prompt.trim()) throw new Error(uiText("An old question has no text or photo:") + " " + w.term);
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
const validPartPhoto = value => validSvgIllustrationPhoto(value) || (typeof value === 'string' && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value));
export function questionPhotos(q) {
  return questionParts(q).filter(part => part.type === 'photo' && validPartPhoto(part.photo)).map(part => part.photo);
}
export function combinationError(q) {
  if (q.components !== undefined) {
    if (!Array.isArray(q.components) || q.components.length > MAX_ADDITIONAL_COMPONENTS)
      return uiText("At most five additional components are allowed.");
    if (q.secondaryType || q.secondaryPrompt) return uiText("Mixed combination formats.");
  } else if (q.secondaryType == null || q.secondaryType === '') {
    return q.secondaryPrompt != null && q.secondaryPrompt !== '' ? uiText("Additional text without a type.") : '';
  } else {
    if (!isQuestionType(q.secondaryType) || q.type === q.secondaryType) return uiText("Invalid additional type.");
    if (typeof q.secondaryPrompt !== 'string') return uiText("Invalid component text.");
  }
  if (!isQuestionType(q.type) || typeof q.prompt !== 'string') return uiText("Invalid primary question.");
  const parts = questionParts(q);
  for (const [i, part] of parts.entries()) {
    const prefix = uiText("Component {0}:", i + 1) + " ";
    if (!part || !isQuestionType(part.type) || typeof part.prompt !== 'string') return prefix + uiText("invalid type or text.");
    if (part.type !== 'photo' && !part.prompt.trim()) return prefix + uiText("enter text.");
    if (part.type === 'gap' && !part.prompt.includes('___')) return prefix + uiText("mark the blank as ___.");
    if (part.type === 'photo' && !validPartPhoto(part.photo)) return prefix + uiText("add a photo.");
    if (part.type !== 'photo' && part.photo) return prefix + uiText("photo without photo type.");
  }
  return '';
}
