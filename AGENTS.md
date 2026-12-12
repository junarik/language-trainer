# Language Trainer — development rules

## Scope and priorities

- Maintain one product and one implementation of learning rules, AI requests,
  validation, persistence and navigation. Never fork a feature by UI locale,
  study language, palette, texture or cursor.
- Core first: implement the requested feature in English and the reference design
  (Signature Teal, Plain background, Signature Teal cursor). Validate it there.
- Localization and alternative appearance are independent follow-up work. Do not
  add translations, tune alternate palettes or redesign extensions unless the
  user explicitly requests that adaptation. Preserve existing adaptations.
- Missing translations fall back to the English message via `uiText`. Do not
  require translation coverage for new features. Validate existing translations
  and their placeholders individually.
- Use reference design tokens from `src/design/core.css`. For a new, not-yet-
  adapted UI subtree, use `.lt-core-ui` to retain reference palette tokens;
  remove the boundary when adapting it deliberately. Existing components keep
  their current theme behavior. User-selected cursors and the outer workspace
  background remain global appearance preferences.
- Alternative palettes and textures live in `src/design/extensions/`. Do not
  copy components to implement visual variants. Shared layout and functional
  fixes may naturally benefit all variants; do not make separate variant-specific
  changes in a core-only task. Changes to reference-only presentation must not
  require rewriting every alternative.
- Interface locale and study language are different. EN/DE study datasets,
  grammar and learning behavior must continue to work regardless of UI locale.
- Keep semantic feedback colors and earned medal identities independent of themes.

## Implementation workflow

1. Inspect the existing implementation and its dependencies before editing.
2. Make one focused change. Reuse an existing module or component when suitable.
   Do not reorganize unrelated files or introduce premature abstractions.
3. Keep business logic out of locale catalogs and presentation styles. Keep AI
   prompt previews connected to their actual builders.
4. Remove code made obsolete by the change only after checking its consumers.
   Preserve user data, storage identifiers, history and backup compatibility.
5. Test the reference experience, add focused regression tests and run the
   existing automated suite. Check fallback and compatibility boundaries without
   requiring full visual adaptation of every optional variant.
6. Deliver one standard Git patch for the current stage. Check `git diff --check`
   and verify application with `git apply --check --whitespace=error` against
   the pre-change baseline; do not suppress whitespace warnings.
7. Report verified results, failures, untested behavior and design decisions.
   Never claim a browser or production build was verified unless it actually ran.

See `docs/architecture.md` for the current boundaries and migration sequence.

## Shared UI (04B)

- Start at `docs/code-map.md` to locate the owning page, component and service.
- Reuse the native `Button`, `Card` and `SelectField` exports from
  `src/components/ui/index.js` for new React UI. Pass labels and callbacks from
  the feature; shared controls must not import services or translation catalogs.
- Component styles live next to their component. Feature styles are scoped to
  their own root. Do not add generic `button`, `label`, `nav` or `.card` rules
  in feature CSS. Do not remove legacy selectors while unmigrated pages use them.
- Keep existing palette behavior in migrations; use the 04A reference-token
  boundary for new reference-only sections. No automatic adaptation pass.
- Prefer clear names and formatted JSX over dense one-line markup. Extract a
  component when it has a clear responsibility, not merely to shorten a file.
