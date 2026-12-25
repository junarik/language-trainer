# Portable backups (v2)

Settings → Data management provides two JSON files:

- `language-trainer-data`: learning data only; restore can select DE, EN or both.
- `language-trainer-settings`: preferences only; shared preferences are restored only when both languages are selected.

Each file has `format`, `version`, `exportedAt`. Both contain `languages.de` and `languages.en`. Earlier combined v2 backups can still be imported in two separate steps (learning data and settings); no new combined backups are created.

Learning data is read from the existing IndexedDB databases (`LanguageTrainerDB`, `LanguageTrainerDB-EN`): dictionary words (including old questions/photos, tags, intended meaning and medals), saved AI test library (including deleted/retired entries), test attempts and review rounds, AI courses/lessons, and assessments. The per-language `progress` object stores unfinished AI rounds and recoverable timed-assessment drafts from localStorage. `checkpoint` holds one unfinished round or `null`. Backups with multiple unfinished rounds use `checkpoints` and require a version that supports it. Statistics and streaks are derived from restored records. Timed assessments retain their original deadlines.

Settings use the existing per-language difficulty, mechanics, audio and workspace keys, plus `global` for training presets, study/interface language, cursor, palette, texture, selected model and prompt review marks. The storage inventory is explicit in `backupLocalState.js`. Add new persistent features to the inventory as part of feature development.

Only app-owned learning data/preferences are portable. OAuth credentials, account profiles, server generation jobs, transient tabs/unsaved form state and unrelated browser data are excluded. Sign in again on another machine. Finish/cancel generation before restoring, and close other trainer tabs. Saved data is origin-specific; export from the origin where the data actually lives.

Import validates before writing, creates a before-import backup, replaces data in IndexedDB transactions and restores browser preferences/progress. If a later write fails, it attempts to restore previous IndexedDB and localStorage state. This is not a single cross-database atomic transaction; a crash or rollback failure may require the before-import file. Older learning/settings v1 and legacy combined v1–3 files remain readable through the corresponding separate import panels; older files cannot contain new preferences or progress. When replacing learning data from older files, old local checkpoints are cleared to prevent resuming unrelated attempts. Missing legacy courses/assessments preserve existing libraries, as before.

Learning data import defaults to **Add new words only**, which appends dictionary entries and their medals while skipping matching terms (case and whitespace insensitive). Existing entries, history, tests, courses, assessments, saved progress and settings remain unchanged. Choose **Replace learning data** for a complete restore. Both modes create a learning-data backup before writing.

Tests: `node --test tests/full-backup.test.mjs` and existing compatibility tests. Browser smoke test: export learning data and settings separately, import into a separate test origin, verify both study languages, saved tests, progress, courses, assessments and preferences, and verify that the before-import files can restore the prior data.

Medals are stored as individual award records (`kind`, `earnedAt`, `testId`, `revision`). Multiple awards of the same kind are valid when they come from different test identities or revisions. Repeated records of the same award are rejected. Existing single-award backups are still valid.
