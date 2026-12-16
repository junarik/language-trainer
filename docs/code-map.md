# Language Trainer — where to change things

Start here when working on the project. This map describes the current code,
not a hypothetical future directory structure.

## Find the owner of a feature

| What you want to change | Start here | Related logic / styles |
| --- | --- | --- |
| Navigation labels and groups | `src/services/navigationPages.js` | `src/components/Navigation.jsx`, `src/dashboard.css` |
| Page layout | `src/App.jsx` | `src/dashboard.css` |
| Generate a vocabulary test | `src/pages/AITraining.jsx` | `src/services/aiTraining.js`, `src/services/trainingPresets.js` |
| AI Training inline dictionary preferences | `src/pages/AITraining.jsx` | `src/components/training/TrainingPresetSettings.jsx`, `src/services/trainingPresets.js` |
| Test-taking interface | `src/components/TrainingSession.jsx` | `src/dashboard.css`, `src/typed-answer.css`, legacy controller, `src/services/exerciseFeedback.js` |
| Word follow-up after grading | `src/components/training/WordFollowup.jsx` | `src/services/wordFollowup.js`, `src/services/chatgptConnection.js`, `server/chatgpt/connection.js` |
| Test library | `src/pages/MyTests.jsx` | `src/services/aiTestLibrary.js`, `src/pages/my-tests.css` |
| Saved attempts and session progress | `src/services/savedAITests.js` | `src/services/aiSessionProgress.js`, legacy controller |
| Gold Challenge and word medals | `src/services/goldMastery.js` | `src/components/training/GoldChallenge.jsx`, `src/pages/Achievements.jsx` |
| Mistake review | `src/pages/ReviewMistakes.jsx` | `src/services/mistakeReview.js` |
| Dictionary and history | `src/pages/Dictionary.jsx`, `src/pages/History.jsx` | `public/legacy/script.js`, `src/styles.css` |
| Learning streak | `src/components/StreakPopover.jsx` | `src/services/learningStreak.js`, `src/streak.css` |
| AI Lessons | `src/pages/AILessons.jsx` | `src/services/lessons/`, `src/components/lessons/` |
| AI Assessments | `src/pages/AIAssessments.jsx` | `src/services/assessments/`, `src/components/assessments/` |
| AI Prompts page | `src/pages/AIPrompts.jsx` | `src/pages/ai-prompts.css`, `src/components/prompts/` |
| Actual AI instructions | `src/services/aiPrompts.js` | `src/services/lessons/prompts.js`, `src/services/assessments/prompts.js` |
| AI connection | `src/services/chatgptConnection.js` | `server/`, `src/components/ChatGPTConnectionSettings.jsx` |
| Backup and restoration | `src/services/backup.js` | `src/services/backup-format.md`, `src/components/DataManagement.jsx` |
| Appearance | `src/components/AppearanceSettings.jsx` | `src/services/appearance.js`, `src/design/`, `src/cursors.css` |
| Interface text | `src/i18n/index.js` | `src/i18n/de.js`, `src/i18n/uk.js` (optional translations) |

## Vocabulary generation boundary

AI Training uses the learner's entered or image-imported meaning, if provided.
The dictionary is an achievement record and an optional source of target terms;
its dates and parts of speech can filter the selection, but its saved meanings,
questions, notes and other context do not enter new training requests. Gold
Challenge may use the previous exercise from My Tests,
not dictionary records. Keep historical dictionary and backup data readable.

## Shared UI: one control, one source

```text
src/components/ui/
  index.js          Public imports
  Button.jsx        Native button, actions and selection states
  button.css        Shared button styling
  Card.jsx          Semantic surface wrapper
  card.css          Shared surface styling
  SelectField.jsx   Labeled native select, including optgroups
  select-field.css  Shared select styling
```

Import from the public entry point and keep the feature's own callbacks and
messages in the feature. These controls forward native properties; `Button`
defaults to `type="button"` so it does not accidentally submit a surrounding form.
Use `type="submit"` when that behavior is intended. Use `aria-pressed` for
selection buttons. `Card` accepts `as="section"` (or another suitable element).

```jsx
import { Button, Card, SelectField } from '../components/ui/index.js';
import { uiText } from '../i18n/index.js';

<Card as="section" className="lt-core-ui example-panel">
  <SelectField label={uiText('Language level')} value={level}
    onChange={event => setLevel(event.target.value)}>
    <option value="B1">B1</option>
    <option value="B2">B2</option>
  </SelectField>
  <Button variant="primary" disabled={busy} onClick={createTest}>
    {uiText('Create test')}
  </Button>
</Card>
```

The example assumes the feature defines `level`, `setLevel`, `busy` and
`createTest`. `Button` supports `secondary`, `primary`, `selection`, and sizes
`regular` / `small`. For a card layout override, set `--lt-card-padding`,
`--lt-card-radius` or `--lt-card-margin` in the feature's stylesheet. Feature
styles can add named classes for layout or artwork without copying the control.
Do not put business rules or language/theme branching into shared UI.

### First migrated example: AI Prompts

- `AIPrompts.jsx`: owns the selected family, language and preview parameters.
- `PromptExplorer.jsx`: owns reader controls, section navigation and clipboard.
- `services/*PromptPreview.js` and domain `promptPreview.js`: build example data
  and call the actual production prompt builders.
- `ai-prompts.css`: owns the page header and family picker.
- `prompt-explorer.css`: owns the reader grid, text and section-specific layout.
- `components/ui/`: owns the native button, card and select styles.

A change to the reader layout should not touch `styles.css`, translations or
other learning pages. A change to a real prompt belongs in its service, not in
this preview component. Existing pages still use their legacy styles; migrate
one coherent feature at a time rather than making an application-wide change.

## Before delivering a patch

Run `node --test tests/*.test.mjs` and `git diff --check`. Run `npm run build`
when dependencies are installed. For a UI migration, check keyboard focus,
selection, disabled controls, narrow screens and reduced motion. Verify the
reference experience first; preserve existing adaptations without redesigning
them. See `AGENTS.md` for the full development rules.
