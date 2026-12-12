# Core-first architecture (04A)

## Reference experience and extensions

One application, one learning engine. English is the canonical interface copy;
Signature Teal and Plain are the reference palette and texture. The current
cursor preference defaults to Signature Teal. German and Ukrainian localization,
alternative palettes, textures and cursor variants are optional presentation
adaptations, not alternative implementations of the product.

| Responsibility | Current source of truth |
| --- | --- |
| UI messages and English fallback | `src/i18n/index.js` (`uiText`) |
| Optional translated messages | `src/i18n/de.js`, `src/i18n/uk.js` |
| Study datasets and storage names | `src/services/studyLanguage.js` |
| Reference palette and feedback tokens | `src/design/core.css` |
| Alternative palette tokens | `src/design/extensions/palettes.css` |
| Alternative background textures | `src/design/extensions/textures.css` |
| Background rendering and accessibility | `src/workspace-appearance.css` |
| Cursor rendering and assets | `src/cursors.css`, `src/assets/cursors/` |
| Appearance preference validation/persistence | `src/services/appearance.js` |
| Shell and navigation | `src/App.jsx`, `src/services/navigationPages.js` |
| Learning rules and AI builders | `src/services/` and its domain modules |

Use a new English source message with `uiText('Create example')` and implement
its behavior once. If a translation does not exist, the runtime already displays
English. New or changed copy may therefore appear in English inside German or
Ukrainian UI until a separate localization pass. Never use UI locale to choose
learning content.

For a new visual feature, use `.lt-core-ui` on its component or section wrapper
(not on the document root) until its palette adaptation is requested. This scope
restores reference palette and texture tokens for descendants and resolves the
shared chip colors within the scope. It does not duplicate markup or functionality.
For example, `<div className='lt-core-ui'><button className='primary'>...</button></div>`
uses the reference button colors even when the workspace uses Ocean Blue. Use
shared controls and tokens inside it, not theme-specific selectors. When the
feature is ready for alternative palettes, remove the boundary and verify the
existing inherited palette tokens; add explicit extension styling only if needed.
The outer background and user-selected cursor remain global. This boundary is
not a general CSS isolation mechanism: hard-coded styles, layout, global selectors
and shared component behavior still apply. Existing pages are intentionally not
wrapped or redesigned in this stage.

## Findings from the 03AK source

- The existing locale resolver already falls back to English. However, the old
  general localization test scanned source code and required every static UI
  string in both translation catalogs. It also required identical catalog key
  sets. 04A replaces that constraint with independent validation of supplied
  translations and a regression check for missing-message fallback.
- The active palette was defined together with its alternatives in
  `workspace-appearance.css`, while obsolete default palette declarations were
  still present in `styles.css`. The last-loaded defaults won. 04A separates
  reference tokens, extensions and rendering, and removes shadowed definitions.
- Several modules already separate study data from locale and appearance.
  Preserve these boundaries; no database or AI logic changes are needed for 04A.
- `public/legacy/script.js` is still a large controller (over 2,100 lines).
  `loadLegacy.js` exposes the service bridge and `App.jsx` deliberately keeps
  legacy-controlled DOM mounted. Conditional mounting or aggressive page-level
  lazy loading is unsafe until ownership of those elements is migrated.
- `styles.css` (over 1,800 lines before this stage) and `dashboard.css` still
  contain broad rules. Token separation does not remove all selector conflicts.
  Extract controls one at a time; do not replace the entire stylesheet at once.

## Next stages (separate patches)

| Stage | Focus | Completion condition |
| --- | --- | --- |
| 04A | Core-first boundaries and development rules | Independent localization fallback and reference tokens |
| 04B | Shared controls and local CSS scope | One pilot feature using shared buttons/cards; no mass conversion |
| 04C | Shell and page conventions | Shared headings and layout without breaking legacy DOM |
| 04D | Legacy ownership migration | Move one controller responsibility at a time into domain modules |
| 04E | AI and persistence review | Consolidate only verified duplication; keep backups compatible |
| 04F | Performance and browser verification | Measure before optimizing; test real user flows |

These are proposed milestones, not a commitment to rewrite every subsystem.
Optional translation and appearance adaptations are separate user-requested work,
not prerequisites for every core patch.

## 04B: shared UI pilot

`src/components/ui/` contains the first opt-in shared React controls. AI Prompts
is the first migrated page; its reader and category picker use those controls.
Each control owns its styles and exposes ordinary native element props. The
page owns prompt selection, the reader owns reading/copying, and the existing
services own prompt creation. No learning or storage behavior is moved here.

Feature styles are scoped to the feature root; shared controls use `lt-` classes
rather than changing the default styling of every HTML button or card. This is
class-based scoping, not CSS Modules or complete cascade isolation. Existing
legacy styling remains in place for unmigrated consumers. The existing AI
Prompts palette inheritance is preserved; new features can opt into `.lt-core-ui`
when their alternative appearances are not yet adapted.

See [code-map.md](code-map.md) for a practical guide to finding and changing UI.
