# AI prompt builders

Prompt instructions live with the feature that sends them. The connected and manual training workflows use the same production builder.

| Task | Source | Related contract |
| --- | --- | --- |
| Standard Practice and Visual Clue | [aiPrompts.js](../src/services/aiPrompts.js) | [Question and answer modules](../src/services/trainingPromptModules.js), [response validation](../src/services/aiTraining.js) |
| Gold Challenge | [aiTestLibrary.js](../src/services/aiTestLibrary.js) | `goldPrompt` extends the training builder with the previous exercise and the fresh-context rules. |
| Vocabulary extraction from images | [wordImagePrompt.js](../src/services/wordImagePrompt.js) | [Server request](../server/chatgpt/wordImage.js), [import validation](../src/services/wordImageImport.js) |
| Follow-up after a graded answer | [wordFollowup.js](../src/services/wordFollowup.js) | Uses the current exercise, learner answer and recent conversation. |
| Lesson generation | [lessons/prompts.js](../src/services/lessons/prompts.js) | [Curriculum and response contracts](../src/services/lessons/curriculum.js) |
| Assessment topic, material and grading | [assessments/prompts.js](../src/services/assessments/prompts.js) | [Assessment model](../src/services/assessments/model.js), [topic handling](../src/services/assessments/topic.js) |

## Changing a prompt

Start with a concrete example of the unwanted result. Change the narrowest instruction that owns that behavior. Shared training rules belong in the composer, and rules for a question type or answer mechanic belong in the corresponding module. Record the expected behavior in a test against the production builder or the response validator.

Training prompts separate instructions, a synthetic output example and actual input data. The composer sends the study language, allowed types and mechanics, and the selected words with their IDs and optional intended meaning or part of speech. The validator checks one returned exercise per word against the request. New responses are exercise arrays. Manual imports and saved requests also accept the supported legacy response format.

If a response field or allowed value changes, update the builder, example and validator together. Exercise English and German inputs where the rules depend on study language. Run the focused tests and `node --test tests/*.test.mjs`.
