# AI prompt explorers

Open **AI Prompts** under Preferences. Select AI Training, AI Lessons or
AI Assessments in the category cards. For training, choose Standard Practice
or Written Recall directly under Prompt purpose. Gold Challenge and question
regeneration are grouped by their actual generation variants; image extraction
is a separate purpose. Select the study language and, for Written Recall, a
preview-only question type (default: saved setting).

The reader shows the production source file(s) and direct base-builder links
for Gold Challenge and regeneration. `promptReview.js` indexes identical
instruction paragraphs from the actual generated previews in the current
family and context, so shared text links to the other purposes and can be
reviewed once. Mark reviewed instructions to collapse them in every preview
where the exact text occurs; edited text is automatically unread. Review marks
are stored locally in the browser, separately from training settings and user
data. Sample JSON remains visible but is excluded from instruction progress.
The purpose selector shows unread counts, and Next unread section skips
completed sections. Full prompt and Copy full prompt expose the unmodified
generated string, regardless of review marks.

This is a read-only local preview, not a history of transmitted requests.
Training and Gold use four synthetic vocabulary entries; regeneration uses one.
Saved exercise-type preferences are applied. Dictionary word counts, dates and
filters are deliberately bypassed for these examples, as with manually entered
words. The preview does not use personal vocabulary or contact the AI service.

Production sources (edit these, not the viewer):

- `src/services/aiPrompts.js`: numbered training prompt, including JSON formats.
- `src/services/aiTraining.js`: request preparation and exercise validation.
- `src/services/aiTestLibrary.js`: additional Gold and regeneration instructions.
- `src/services/wordImagePrompt.js`: shared text for image extraction, also used
  by `server/chatgpt/wordImage.js` with the actual image attachment. Image
  extraction returns `{"words":[...],"issue":null}` on success, or an issue
  containing a known code and a short observed explanation on incomplete or
  empty extraction. `wordImageImport.js` validates the response, accepts older
  array responses, appends readable words without overwriting existing entries,
  and displays the reason with a recovery suggestion for known problems. The
  visible image is the entire source; cropping alone is not a problem. Unknown
  or other reasons are shown briefly without speculative advice. API and
  network failures remain separate from image-reading diagnostics.
- `src/services/trainingPromptPreview.js`: sample inputs, real builder calls and
  display-only section splitting. It does not own production instructions.

## Training generation contract (04O)

Section 04 focuses on common meanings, natural usage and spelling correction.
Section 09 places an input-safety instruction immediately before the JSON.
The serialized request data is unchanged. The v2 tile response supports an optional explicit separator for flexible assembly.

AI authors new exercises from the target term, optional part of speech,
answer mechanic and choice count. For mixed training, AI chooses a suitable
question type for each target and returns it in `questionType`. Gold explicitly
requires the opposite type of the earlier exercise. `promptInput` in
`aiPrompts.js` allowlists the actual transmitted fields. Legacy questions,
answers, notes, tags, dates and stored grammar hints are not AI inputs.
`aiTraining.js` retains local queue metadata only; existing dictionary and
backup data are not deleted. The v2 response now supports `questionType` and `tiles`.
The obsolete multiple-choice alternative-answer paragraph is removed; the
existing `acceptedAlternatives` response field and grading remain compatible.
Grammatical-form hints are requested only for Written Recall when necessary.
AI chooses the ordered solution (`tiles.parts`) and any optional extra tiles
(`tiles.extras`), without fixed counts, fragment sizes, or whole-word rules.
`tiles.separator` is either an empty string (concatenation, with spaces
included in pieces if necessary) or a single space (join pieces with spaces).
The local request flag `tileSource: ai` requires the tile object for new
exercises; it is not sent to AI. The app validates exact reconstruction and a
usable tile bank, saves the pieces and separator, and shuffles them for display.
Existing saved AI tiles without a separator retain their earlier joining rule;
legacy exercises without a tile object, including manual edits of the answer,
continue using the older local tile builder. Responses are plain JSON text,
usable by direct generation and the existing manual import fallback.
Gold Challenge and regeneration include only the relevant previous exercise
reference to establish its sense and avoid repetition, not old answer options.

The same reader displays **AI Lessons** and **AI Assessments** in the dedicated
page. There are no embedded readers on the creation/library or settings screens.
Preview-only context controls select the lesson level and unit count or the
assessment duration, topic category and topic. They do not modify actual courses,
assessments or preferences. Training preferences are refreshed on page entry.

- `src/services/lessons/prompts.js`: five course preparation stages. The preview
  (`lessons/promptPreview.js`) uses an illustrative course prepared through the
  curriculum state machine, with the selected level and unit count.
- `src/services/assessments/prompts.js`: eleven exercise generation prompts and
  the shared open-answer grading prompt. The preview (`assessments/promptPreview.js`)
  shows all eleven formats and the six open-answer evaluation contexts with a
  representative synthetic batch, chosen duration/topic and interface feedback language.
  Closed exercises use local grading, not an AI grading prompt.
- `src/services/structuredPromptPreview.js`: display-only splitting into instructions,
  output format and input data. JSON panes are indented for reading; the original
  prompt string is used for copying and Full prompt.
- `src/services/promptReview.js`: exact-text shared-instruction index and
  browser-local review marks. No prompt instructions are stored here.
- `src/components/prompts/PromptExplorer.jsx`: one shared reader and stylesheet.

The instruction text is never translated by the UI; only reader controls are
localized. No preview reads private saved course or assessment contents or
contacts the AI service. Previewing a grading prompt does not grade any answers.
The sample data is illustrative, not an actual prior AI response.
