# AI prompt explorers

Open **AI Prompts** under Preferences. Select AI Training, AI Lessons or
AI Assessments in the category cards. In Prompts to AI, choose Standard Practice
or Written Recall from the purpose tiles. Gold Challenge is an extension shown only within the selected exercise mode.
Image extraction and word follow-up have separate illustrated tiles. Select the
study language and, after opening Written Recall, a preview-only question type
(default: saved setting).

AI Training opens in **Prompt Blocks** by default. Review the shared base,
question types, answer mechanics, extensions and independent prompts once.
Module ownership is supplied by `exercisePromptSections` in the actual
production composer; mechanism-specific output clauses belong to that module.
The full response contract is assembled separately and shown in the full
prompt for the selected purpose, not in Base Exercise Prompt. Reusable-block
progress excludes that contract; stored review marks are unchanged.
The tree includes every supported Written Recall question type. Each block
shows the configurations that use it. **Prompts to AI** shows the complete
numbered prompt in a single reader with purpose tiles, a copy button and a
button that jumps to the actual output example in that same text. Word follow-up
uses a plain-text output-format target. Review controls remain in Prompt Blocks;
AI Lessons and AI Assessments retain their section reader. Neither view contacts
the AI service.

Input-dependent rules explicitly name the JSON property they use, such as
`words[].mechanic` or `words[].choiceCount`. Compact, labelled JSON fragments
are part of those **actual prompt blocks**, immediately below their instructions.
They are illustrative, not additional vocabulary or fixed settings. Shared base
blocks use descriptive placeholders instead of particular question types,
mechanics, parts of speech or language codes. Specialized question-type and
mechanic blocks use their own concrete selector IDs. The full
INPUT DATA object remains the source of actual words and settings. The same
rule and fragment are sent to AI, shown in Prompt Blocks, shown in the assembled
prompt, and reviewed together. `trainingPromptModules.js` owns the question-type and mechanic blocks (including their specialized answer/output rules). `trainingPromptReferences.js` formats the small fragments; there is no separate explorer-only example registry. Output-dependent
rules may show a partial output object; the full response example remains in
OUTPUT FORMAT. Image extraction receives an image attachment, not input JSON;
word follow-up receives JSON context and returns plain text.

The section reader for Lessons and Assessments shows the production source
files and related builder links where applicable. `promptReview.js` indexes identical
instruction paragraphs from the actual generated previews in the current
family and context, so shared text links to the other purposes and can be
reviewed once. Mark reviewed instructions to collapse them in every preview
where the exact text occurs, including across categories. Mark unread also
applies to all identical occurrences. At startup, marks for text that is no
longer present in any supported preview are removed. A changed or restored
instruction needs review unless its exact text is already reviewed in another
active preview. Existing valid purpose-specific reviews migrate to shared marks.
The numbered training and word follow-up prompts combine Role and Language
in section 01, with independent review paragraphs. Numbers are assigned in
sequence by `numberedPrompt.js`; section navigation uses semantic headings,
not numbers. Review marks
are stored locally in the browser, separately from training settings and user
data. Full illustrative request JSON is available in Full prompt; the response example also remains in Output Format. Both are excluded from instruction progress. Small JSON references embedded in an instruction are reviewed together with that instruction.
The purpose selector shows unread counts, and Next unread section skips
completed sections. Full prompt and Copy full prompt expose the unmodified
generated string, regardless of review marks.

This is a read-only local preview, not a history of transmitted requests.
Training and Gold use four synthetic vocabulary entries.
Saved exercise-type preferences are applied. Dictionary word counts, dates and
filters are deliberately bypassed for these examples, as with manually entered
words. The preview does not use personal vocabulary or contact the AI service.

Production sources (edit these, not the viewer):

- `src/services/aiPrompts.js`: shared instructions, module selection, numbered composition and complete JSON formats.
- `src/services/trainingPromptModules.js`: reusable question-type and mechanic blocks, with their JSON selectors and specialized answer/output requirements.
- `src/services/aiTraining.js`: request preparation and exercise validation.
- `src/services/aiTestLibrary.js`: additional Gold instructions and manual question editing.
- `src/services/wordImagePrompt.js`: shared text for image extraction, also used
  by `server/chatgpt/wordImage.js` with the actual image attachment. Image
  extraction returns `{"words":[{"word":"...","intendedMeaning":"..."}],"issue":null}`
  on success, or an issue containing a known code and a short observed explanation on incomplete or
  empty extraction. `wordImageImport.js` validates the response, accepts older
  string-list responses, appends readable words and fills empty meaning fields
  from clearly associated source context without overwriting existing meanings.
  Conflicting meanings are reported for manual review. The importer displays the
  reason with a recovery suggestion for known problems. The visible image is the entire source; cropping alone is not a problem. Unknown
  or other reasons are shown briefly without speculative advice. API and
  network failures remain separate from image-reading diagnostics.
- `src/services/trainingPromptPreview.js`: sample inputs, real builder calls and
  display-only section splitting. It does not own production instructions.

## Training generation contract (04O)

Word Meaning & Usage focuses on common meanings, natural usage and spelling correction.
Role & Language contains the input-safety instruction, distinguishing the actual INPUT DATA payload from illustrative fragments. The payload is visible only in Full prompt and Copy full prompt, not as a separate review section or reusable block. The optional intendedMeaning field is explained in the Word Meaning & Usage block.
The request includes `allowedQuestionTypes`, the permitted question-type IDs. The v2 tile response supports an optional explicit separator for flexible assembly.

AI authors new exercises from the target term, optional learner-supplied meaning,
and optional part of speech. Responsibility for exercise selection is split as follows:

- Standard Practice and mixed Written Recall: the app supplies the allowed
  question-type IDs in `allowedQuestionTypes`. AI is asked to randomly choose
  from that list for each target and return its choice in `questionType`. No
  balance or suitability-based selection is required. This is an AI instruction,
  not a statistically guaranteed random generator. The prompt composer includes
  only the permitted type modules, and the response validator enforces the same
  list. Defaults come from the implemented `QUESTION_TYPES` registry; a fixed
  type uses a one-item list. Previously saved requests without the list use the
  same defaults. New question types still require their own exercise support.
- Fixed-type Written Recall: the learner selects the question type in settings.
- Gold Challenge: the app assigns the opposite type of the previous exercise.
- Saved questions can be edited manually in My Tests; edits preserve the original type and mechanic and use local validation.
- Answer mechanics: the app assigns them before the request. Standard Practice
  alternates Multiple Choice and Answer Tiles from a randomly chosen start;
  Written Recall uses typed answers. The current training presets fix the total
  number of multiple-choice options at four. The composer includes only the
  mechanics actually assigned to words, even for a one-word mixed request;
  the rule always uses the actual per-word choiceCount, not the example count.
- AI creates the question, correct answer, incorrect options or tiles as applicable.
  The app validates the returned question type, assigned mechanic and output.

`promptInput` in
`aiPrompts.js` allowlists the actual transmitted fields. AI Training exercise
input contains only `language`, `allowedQuestionTypes` and `words`. The
internal `format`, `version`, `requestId`, `type` and `answerMode` fields
are omitted from INPUT DATA; the output example retains the required
response header exactly, and the parser still checks it against the local
request. Manual import, saved tests and request recovery retain their existing
contract. Legacy questions,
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
Gold Challenge includes only the relevant previous exercise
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
