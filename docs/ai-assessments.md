# AI Assessments (03AD)

Independent, vocabulary-based assessment: not a saved practice test or an AI Lesson checkpoint. Select 6–30 unique dictionary words with Standard Gold and/or Written Gold, filtered by each selected medal's local acquisition date (inclusive). The selected vocabulary is snapshotted. Each word must have a scored assignment; small selections reuse terms across contexts.

## Sections

1. One random introductory section: Word-to-Context Matching, Sentence Ordering or Error Correction.
2. Contextual Gap Filling (one passage with a word bank and typed answers).
3. Collocations.
4. Sentence Transformation (marked source expression, explicit replacement target, flexible syntax).
5. Sentence Writing (specific communicative/content constraint; minimum 7 words A1–A2, 12 B1–C2).
6. Semantic Discrimination.
7. Situational Response.
8. One random final section: Reading Comprehension or Guided Writing (minimum 25 words A1–A2, 60 B1–C2).

The application decides the section plan, not the AI. AI prepares one section per request; the validator checks the request ID, shape, assignment coverage, banks, token inventory and gap markers. Closed responses use accepted strings (NFC and whitespace normalization, otherwise exact). Open responses are scored by AI using item-specific rubrics: 0, 1 or 2 points. This is formative AI feedback, not a standardized proficiency score. Grammar/meaning validation and the completeness of accepted alternatives still depend on the model. No answer key or rubric is displayed until submission; answers are then frozen. Invalid responses can be retried without losing earlier stages. The topic and answers are transmitted to the existing ChatGPT connection; no new API connection is introduced.

## Persistence and boundaries

The `ai-assessments-v1` key in each existing IndexedDB dictionary store holds the assessment library. Revision checks prevent concurrent stale writes. Preparation and grading commit one section at a time; answers commit on section navigation, explicit save, or ordinary sidebar departure. Save before closing/reloading to keep the current unsaved input. Backups include assessments; importing a legacy backup without this field preserves local assessments. No database upgrade is required. Assessments do not award medals, create My Tests entries, change streaks or write ordinary test history in this foundation version. Results stay on AI Assessments. No existing mastery logic changes.

## Timed assessments (03AE)

New assessments use exactly 60, 120 or 180 eligible dictionary words and a 20, 30, 45 or 60 minute time limit. Choose an IELTS-style, gaming or casual topic with optional details. The eight logical exercise groups remain in order; large groups are split into bounded generation batches (at most ten closed items, six open items, or three target words in one scenario/essay). Every selected word has exactly one scored assignment. Old 6–30 word assessments are still playable and do not receive retroactive medals.

The clock starts only at Start assessment, after generation is finished. The stored start timestamp determines an absolute deadline, even when the page is closed or the learner switches study language. Answers are checkpointed locally while typing and saved to IndexedDB on navigation, Save progress or submission. At the deadline the assessment is submitted with the available answers; if the app was closed, this happens on reopening the assessment. No AI request is needed to freeze answers, and grading may be resumed independently. Incomplete answers score zero. New assessments allow early submission, including unfinished work.

Diamond requires both at least 120 selected words and at least 45 selected minutes, and all required answers submitted before the deadline. Other submissions qualify for Platinum. There is no minimum elapsed time. Only words that pass their individual scored assignment receive the qualifying medal. Open grouped items return explicit validated passed word IDs; an incomplete response cannot award medals. The existing Gold medals remain unchanged. Rewards update existing matching dictionary entries and do not recreate deleted words. Each kind is awarded at most once per word. The final grade and medals commit in a single IndexedDB transaction. Timing is local-client practice logic, not tamper-proof exam proctoring. Assessment results still live in their own library, outside standard History/Streak.
