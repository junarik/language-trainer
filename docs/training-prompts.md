# Training prompt explorer

In **Training settings**, select Standard Practice or Written Recall, then open
**Prompt explorer**. Select the purpose (test generation, Gold Challenge,
question regeneration or image vocabulary extraction) and study language.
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
  by `server/chatgpt/wordImage.js` with the actual image attachment.
- `src/services/trainingPromptPreview.js`: sample inputs, real builder calls and
  display-only section splitting. It does not own production instructions.

Lesson and assessment prompts remain in their own modules and are not part of
this training-specific explorer. The English instruction text is never translated
by the UI; only reader controls are localized.
