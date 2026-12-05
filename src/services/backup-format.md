# Backup format v1

`backup.js` exports the committed data for both DE and EN, from the current browser and origin. It uses readonly transactions, without updating the storage schema or changing records.

Top-level fields: `format` (`language-trainer-backup`), `version` (1), `exportedAt` (ISO timestamp), `activeLanguage` (`de` or `en`), `languages` (`de`, `en`).

Each language contains `databaseVersion` (1, 2 or null for a nonexistent DB), `words` (including tags, questions and photo data), `types` (all saved question types), `testHistory`, `events` (including progress), and `settings` (`audio`, `difficulty`, `workspace`; null for unsaved preferences). Records retain their original fields and IDs. Learning statistics are derived from history. No unsaved drafts or ongoing test/lesson sessions are included.

An uninitialized German database with legacy dictionary data requires switching to DE to run the existing migration before export. Unknown DB structures and invalid dictionaries/settings cause an export error instead of silently returning a partial backup. Each language is read in its own transaction, so finish edits and close other trainer tabs before exporting.

This update implements export only. A future importer should check `format` and `version`, validate every record and handle backward-compatible migrations; it must not overwrite data silently.

Test: `node --test tests/backup.test.mjs` (mock storage). For browser verification: save a word, open Settings, export, and check the downloaded JSON. Repeat on the same origin as the actual learning data, not localhost.
