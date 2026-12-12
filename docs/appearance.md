# Appearance preferences

The Settings → Appearance panel has three independent browser-local preferences:
cursor, workspace palette, and background texture. They are shared across study
languages and are restored before React mounts. They do not modify learning data,
AI prompts, or test settings. Each group can be reset independently.

- `src/services/appearance.js` owns the option IDs and storage validation.
- `src/design/core.css` owns reference palette and feedback tokens.
- `src/design/extensions/palettes.css` and `textures.css` own optional adaptations.
- `src/workspace-appearance.css` applies the background. The previews and the
  application use the same definitions.
- `src/components/WorkspaceAppearanceSettings.jsx` renders the two new selectors.

When adding a palette, define its tokens for both the root and preview selectors,
register its ID, and check contrast. Translations are a separate adaptation pass. Existing `--green*`
tokens are used as brand accents; `--lt-success*`, red and alternative tokens
are semantic feedback and must not be changed by themes. Medal art, learning-mode
card colors and other instructional illustrations deliberately keep their identity.

Textures use local CSS gradients. They decorate only the workspace background,
not individual cards, text fields, or active assessments. Forced-colors mode
removes textures; reduced-motion mode disables the background transition.

New UI may use the `.lt-core-ui` reference-token scope until its optional palette
adaptation is requested. The outer background and cursor preferences stay global.
See `architecture.md` and `AGENTS.md` for the core-first workflow.
