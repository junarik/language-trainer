import { migrateStoredWords } from './questionTypes.js';
// Dictionary-only export, independent of the full backup service.
const DATABASES = { de: 'LanguageTrainerDB', en: 'LanguageTrainerDB-EN' };

function openExisting(name) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    let cancelled = false;
    request.onupgradeneeded = () => {
      request.transaction.abort(); // Do not create a missing database.
    };
    request.onblocked = () => {
      cancelled = true;
      reject(new Error('Закрий інші вкладки тренажера та повтори експорт.'));
    };
    request.onerror = () => reject(new Error('Не вдалося відкрити словник.'));
    request.onsuccess = () => {
      if (cancelled) request.result.close();
      else resolve(request.result);
    };
  });
}

export async function createDictionaryExport(language) {
  if (!Object.hasOwn(DATABASES, language)) throw new Error('Невідома мова словника.');
  const db = await openExisting(DATABASES[language]);
  try {
    const state = await new Promise((resolve, reject) => {
      const tx = db.transaction('dictionary', 'readonly');
      const request = tx.objectStore('dictionary').get('current');
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = tx.onerror = () => reject(tx.error || new Error('Не вдалося прочитати словник.'));
    });
    if (!Array.isArray(state?.words)) {
      throw new Error('Словник ще не завантажено або його структура не підтримується.');
    }
    if (!state.words.length) throw new Error('Словник порожній. Немає слів для експорту.');
    return {
      format: 'language-trainer-dictionary',
      version: 1,
      exportedAt: new Date().toISOString(),
      language,

      words: migrateStoredWords(state.words).words,
    };
  } finally {
    db.close();
  }
}

export function downloadDictionary(data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `dictionary-${data.language}-${data.exportedAt.replace(/[:.]/g, '-')}.json`;
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}
