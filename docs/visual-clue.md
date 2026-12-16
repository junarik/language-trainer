# Visual Clue — AI Training

Visual Clue is a dedicated illustration-only test with four multiple-choice options. Standard Practice and Written Recall stay text-only. It shares the usual word sources, filters and 1–100 word limit.

## Setup

Connect ChatGPT in Settings and run `npm run dev:chatgpt` as usual. Visual Clue uses text generation through the existing connection; there is no separate API key, paid image API, or payment confirmation. Without a connection, the usual manual prompt/JSON workflow can be used.

## Flow and responsibilities

- The application assigns the illustration question type, answer mechanic and option count. The model draws the scene as compact SVG markup (`questions[].svg`) as part of the exercise JSON.
- The same reusable Visual Clue prompt block appears in the prompt explorer. The model receives explicit limits on allowed elements and attributes. Larger automatic tests are generated in sequential batches of six words; every batch and the final merged result must validate before saving. Cancellation or an invalid response produces no partial test.
- `svgIllustration.js` validates a restricted static SVG dialect in the browser and server. No scripts, styles, external resources, text, animation or arbitrary XML are allowed. The application stores the validated markup as a base64 image URL and renders it using `img`, never as inline DOM markup. A 6000-character per-image limit keeps assets small; the normal overall JSON and browser storage limits still apply.
- Generated images use the existing saved-question photo field, including history, mistake review, checkpoints and learning-data backups. Previously saved WebP illustrations remain readable. Replay reuses the saved asset; manual question editing preserves it. Gold Challenge and medal rules are unchanged.

SVG quality depends on the text model and its ability to depict the requested vocabulary. Structural validation does not guarantee linguistic quality or that the picture is sufficiently distinctive. Long tests consume more ChatGPT usage and can take longer or encounter browser storage limits. There is no separate image API billing.
