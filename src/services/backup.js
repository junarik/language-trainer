// Full backup format v1. This service reads saved data only; it never writes to
// IndexedDB or LocalStorage and does not depend on the legacy page controller.
export const BACKUP_VERSION = 1;

const DATABASES = {
  de: "LanguageTrainerDB",
  en: "LanguageTrainerDB-EN",
};
const STORES = ["dictionary", "testHistory", "events"];
const SETTINGS_KEYS = {
  audio: "language-trainer-audio-settings-v1",
  difficulty: "language-trainer-difficulty-settings-v1",
  workspace: "language-trainer-workspace-v1",
};

// Opening a nonexistent DB normally creates it. Abort that upgrade so an
// unused language remains unused and no empty database is left behind.
function openExistingDatabase(name) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    let missing = false;
    let blocked = false;
    request.onupgradeneeded = (event) => {
      missing = event.oldVersion === 0;
      request.transaction.abort();
    };
    request.onsuccess = () => {
      if (blocked) request.result.close();
      else resolve(request.result);
    };
    request.onerror = () => {
      if (missing && request.error?.name === "AbortError") resolve(null);
      else reject(request.error || new Error(`Не вдалося відкрити ${name}.`));
    };
    request.onblocked = () => {
      blocked = true;
      reject(new Error(`Закрий інші вкладки тренажера та повтори експорт (${name}).`));
    };
  });
}

// Read all existing stores in one readonly transaction per language.
function readDatabase(db) {
  return new Promise((resolve, reject) => {
    const names = Array.from(db.objectStoreNames);
    const required = db.version === 1 ? STORES.slice(0, 2) : STORES;
    if (![1, 2].includes(db.version) || names.some((name) => !STORES.includes(name)) || required.some((name) => !names.includes(name))) {
      reject(new Error(`Непідтримувана структура бази ${db.name}. Експорт скасовано.`));
      return;
    }
    const transaction = db.transaction(names, "readonly");
    const dictionary = transaction.objectStore("dictionary").get("current");
    const history = transaction.objectStore("testHistory").getAll();
    const events = names.includes("events") ? transaction.objectStore("events").getAll() : null;
    transaction.oncomplete = () => {
      const state = dictionary.result;
      if (state !== undefined && (!state || !Array.isArray(state.words) || !Array.isArray(state.types))) {
        reject(new Error(`Некоректний словник у базі ${db.name}. Експорт скасовано.`));
        return;
      }
      resolve({ dictionary: state, testHistory: history.result, events: events?.result ?? [] });
    };
    transaction.onabort = transaction.onerror = () => reject(transaction.error || new Error(`Не вдалося прочитати ${db.name}.`));
  });
}

function readSettings(language) {
  const suffix = language === "en" ? "-en" : "";
  return Object.fromEntries(Object.entries(SETTINGS_KEYS).map(([field, key]) => {
    // Preserve the saved JSON exactly, including unfamiliar fields.
    const raw = localStorage.getItem(key + suffix);
    return [field, raw === null ? null : JSON.parse(raw)];
  }));
}

async function readLanguage(language) {
  const db = await openExistingDatabase(DATABASES[language]);
  try {
    const saved = db ? await readDatabase(db) : null;
    // If an old German dictionary hasn't been migrated yet, don't silently
    // export an empty dictionary. The existing app performs this migration.
    if (language === "de" && !saved?.dictionary &&
      ["language-trainer-words-v1", "language-trainer-words-v1-custom-types-v1"].some((key) => localStorage.getItem(key) !== null)) {
      throw new Error("Спочатку відкрий режим DE, щоб перенести старий словник, потім повтори експорт.");
    }
    return {
      databaseVersion: db?.version ?? null,
      words: saved?.dictionary?.words ?? [],
      types: saved?.dictionary?.types ?? [],
      testHistory: saved?.testHistory ?? [],
      events: saved?.events ?? [],
      settings: readSettings(language),
    };
  } finally {
    db?.close();
  }
}

export async function createBackup() {
  const de = await readLanguage("de");
  const en = await readLanguage("en");
  const hash = location.hash.toLowerCase();
  const activeLanguage = hash === "#en" || hash === "#de"
    ? hash.slice(1)
    : localStorage.getItem("language-trainer-active-language-v1") === "en" ? "en" : "de";
  return {
    format: "language-trainer-backup",
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    activeLanguage,
    languages: { de, en },
  };
}

export function downloadBackup(backup) {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `language-trainer-backup-${backup.exportedAt.replace(/[:.]/g, "-")}.json`;
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}
