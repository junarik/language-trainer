# AI Assessments (04I)

Assessments apply learned vocabulary in fresh contexts. They are separate from
AI Training and AI Lessons. They are formative checks of a sample of knowledge,
not CEFR placement tests or standardized examinations.

## Setup and sampling

The learner selects a rolling period (7, 30 or 90 local calendar days), a time
limit (20, 30 or 45 minutes), and an automatic, IELTS-style, gaming or casual
topic. Custom
context is optional. There is no medal, CEFR level or word-count selector.

Words qualify when either Standard Gold or Written Gold was earned within the
period. Duplicated IDs and normalized terms are excluded. The app samples
without replacement from that pool, saves the sampled word IDs and terms and
records the eligible pool size. Only the sampled words have scored assignments.
A new assessment draws a fresh sample; an interrupted assessment keeps its sample.

With **AI chooses**, the app samples first, then sends the sampled terms and
optional context to the topic planning prompt (`prompts.js`). `topic.js` validates
its response and applies the returned original topic and one existing category
to the same sample. Only then is the assessment saved and its sections generated.
The selected topic is visible in the assessment summary before starting the timer.
A failed or cancelled planning request creates no saved assessment; retrying it
starts a new sample. Once saved, continuing preparation never calls topic planning
again. Manual topic selection makes no additional AI request. The actual planning
prompt is also available on AI Prompts, using demonstration vocabulary.

Every new assessment requires at least **60 distinct eligible words** in the
selected period, independently of its duration or topic. The threshold is for
the vocabulary pool, not the number of assessed words. The initial time budgets
are product defaults, not measured completion times:

| Minutes | Sections | Minimum vocabulary pool | Sampled words |
| --- | --- | --- | --- |
| 20 | 4 | 60 | 12 |
| 30 | 6 | 60 | 20 |
| 45 | 8 | 60 | 30 |

Below 60 eligible words, generation is unavailable. The setup shows the number
of additional words needed. Changing duration does not bypass this gate.
`sampling.js` owns the creation threshold, sample budgets and allocation;
`setup.js` owns the period filter. Saved assessments with smaller pools remain
valid and can be resumed; their structural sample limits are unchanged.

## Exercise composition

Every assessment starts with a randomly selected matching, sentence ordering
or error correction section, includes a coherent gap-filling passage and
sentence transformation, and ends with either reading comprehension or guided
writing. A 30-minute assessment also includes collocations and sentence writing;
a 45-minute assessment adds semantic discrimination and situational response.
The final exercise is one short open response, not an essay per word.

The application decides the plan before sending it to AI. AI prepares one section
per request and receives the topic, duration, number of sections and the assigned
target terms. New prompts ask for natural language appropriate to the vocabulary
and task, not a particular CEFR level. They require a meaningful content constraint
for sentence writing, allow grammatical restructuring in transformation, and
specify the minimum answer length for open responses. The validator checks the
request ID, shape, assignment coverage, banks, token inventory and gap markers.

Closed responses use accepted strings (NFC and whitespace normalization, otherwise
exact). Open responses receive AI feedback and 0, 1 or 2 points plus explicit
passed word IDs. Accepted alternatives and linguistic accuracy depend on the AI.
Answer keys and feedback remain hidden until submission. Invalid generation or
grading responses can be retried without losing earlier stages. The prompt
explorer uses the same generation and grading builders with example vocabulary.

## Timing, medals and persistence

The timer starts when the learner starts a prepared assessment. It continues when
the page is closed or the learner switches study language. At the deadline the
assessment is submitted with the available answers; if the app is closed, this
happens on reopening. Early submissions are allowed. Answers are checkpointed
locally and committed on navigation, explicit save or submission. Grading can be
resumed independently after submission.

All newly graded timed assessments award the same Assessment Medal. There is no
minimum overall score or duration requirement for the medal. Only individually
assessed and passed words qualify, even on an early or timed-out submission.
Unanswered, failed or unsampled words do not receive a medal. A passing result on
a sample does not certify the entire eligible vocabulary pool. No duplicate
medals are added, and deleted or renamed dictionary entries are not recreated.

The `ai-assessments-v1` key in each existing IndexedDB dictionary store holds the
assessment library. Revision checks protect the saved sample and reject stale
writes. Final grading and the dictionary awards commit in one transaction.
Backups include the library and medals; there is no database schema upgrade.
Assessment results remain separate from ordinary History and Learning Streak.
The clock is local-client practice logic, not tamper-proof exam proctoring.

## Compatibility with older records

- Untimed 03AD assessments remain readable and do not retroactively receive medals.
- Timed 03AE–04F assessments retain their saved vocabulary, duration, level,
  sections and progress. When newly graded they earn the unified medal, with
  `awardKind` recording that fact; previously graded results are not recalculated.
- Existing Platinum and Diamond medals remain visible on their dictionary words.
  They are no longer options in the creation form or current achievement catalog.
- New assessments use `format: 'sampled-v1'` and `poolCount`, without a CEFR level
  or target medal. Legacy policy constants are retained for backup validation and
  historical results only.
