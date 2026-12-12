# AI prompt explorers

Open **AI Prompts** under Preferences. Select AI Training, AI Lessons or
AI Assessments in the category cards. For training, choose Standard Practice
or Written Recall, the purpose (test generation, Gold Challenge, question
regeneration or image vocabulary extraction) and study language.
The numbered reader presents individual blocks; Full prompt and Copy full
prompt expose the unmodified generated string.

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

The same reader displays **AI Lessons** and **AI Assessments** in the dedicated
page. There are no embedded readers on the creation/library or settings screens.
Preview-only context controls select the lesson level and unit count or the
assessment level, topic category and topic. They do not modify actual courses,
assessments or preferences. Training preferences are refreshed on page entry.

- `src/services/lessons/prompts.js`: five course preparation stages. The preview
  (`lessons/promptPreview.js`) uses an illustrative course prepared through the
  curriculum state machine, with the selected level and unit count.
- `src/services/assessments/prompts.js`: eleven exercise generation prompts and
  the shared open-answer grading prompt. The preview (`assessments/promptPreview.js`)
  shows all eleven formats and the six open-answer evaluation contexts with a
  representative synthetic batch, chosen level/topic and interface feedback language.
  Closed exercises use local grading, not an AI grading prompt.
- `src/services/structuredPromptPreview.js`: display-only splitting into instructions,
  output format and input data. JSON panes are indented for reading; the original
  prompt string is used for copying and Full prompt.
- `src/components/prompts/PromptExplorer.jsx`: one shared reader and stylesheet.

The instruction text is never translated by the UI; only reader controls are
localized. No preview reads private saved course or assessment contents or
contacts the AI service. Previewing a grading prompt does not grade any answers.
The sample data is illustrative, not an actual prior AI response.
