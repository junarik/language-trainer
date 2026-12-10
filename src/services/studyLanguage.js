// Study language selects learning data, never interface translations or layout.
// Keep the original German/English storage names for existing installations.
export const STUDY_LANGUAGES = Object.freeze({ de: 'German', en: 'English' });
export const STUDY_LANGUAGE_KEY = 'language-trainer-active-language-v1';
export const STUDY_DATABASES = Object.freeze({ de: 'LanguageTrainerDB', en: 'LanguageTrainerDB-EN' });
export function readStudyLanguage(hash = globalThis.location?.hash, storage) {
  const fromHash = String(hash || '').toLowerCase().slice(1);
  if (Object.hasOwn(STUDY_LANGUAGES, fromHash)) return fromHash;
  try { return (storage ?? globalThis.localStorage)?.getItem(STUDY_LANGUAGE_KEY) === 'en' ? 'en' : 'de'; }
  catch { return 'de'; }
}
export function studyStorageKey(base, language) {
  return base + (language === 'en' ? '-en' : '');
}
