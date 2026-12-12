# AI Lessons: curriculum preparation (03AC)

AI Lessons creates a durable course draft, not an ordinary vocabulary test. It uses the existing local ChatGPT connection and a separate prompt builder.

## Generation pipeline

1. The learner supplies a topic, CEFR level and unit count (default 3, range 1–8). Study language is the existing DE/EN selection; explanation language is the interface language at creation.
2. Generate the course plan with precisely the requested number of units and a final assessment objective.
3. Generate one unit outline per request (2–5 lessons and a checkpoint objective). Finish all outlines before drafting lessons.
4. Generate one lesson per request: explanation, examples and practice questions. Include its outline and preceding objectives in the request.
5. Generate each unit checkpoint from the actual prepared lessons and require coverage of every lesson.
6. Generate a cumulative final assessment from the actual prepared course; require coverage of every unit.

Each step has a request ID, a strict response format and local validation. Only a validated step is committed; cancel or retry a failed request without rebuilding earlier steps. A saved revision prevents a stale tab from overwriting newer material. The learner may prepare one step at a time or run the remaining steps sequentially (each is saved separately). The current interface exposes the next step and material previews, not interactive grading or lesson completion. Prepared is not the same as learned.

Course drafts use `ai-lesson-courses-v1` in the existing language-specific IndexedDB dictionary store, separate from vocabulary and saved tests. Data backups include drafts and their generated materials; restoring older backups without the course field preserves local courses. No database version upgrade is required.

## Next implementation stages

- A lesson player with contextual instruction, guided discovery, hints, feedback and persistent learner progress.
- A checkpoint and final assessment player with progression rules (separate from content preparation state).
- Course library management, lesson settings, adaptive lesson generation, and any separate achievement or streak rules.

Do not put course assessments into My Tests or grant vocabulary medals implicitly. Those integrations need explicit learning rules first.
