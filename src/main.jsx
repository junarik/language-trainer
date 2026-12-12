import React from "react";
import { createRoot } from "react-dom/client";
import { uiLocale } from "./i18n/index.js";
import App from "./App.jsx";
import "./styles.css";
import "./typed-answer.css";
import "./learning-context.css";
import "./unified-ui.css";
import "./dashboard.css";
import "./streak.css";
import "./cursors.css";
import "./design/core.css";
import "./design/extensions/palettes.css";
import "./design/extensions/textures.css";
import "./workspace-appearance.css";
import { applyCursorTheme, readCursorTheme, WORKSPACE_APPEARANCE, applyWorkspaceAppearance, readWorkspaceAppearance } from "./services/appearance.js";
import "./components/training/gold-challenge.css";
import { mountUnifiedUIWhenReady } from "./unified-ui.js";

document.documentElement.lang = uiLocale;
applyCursorTheme(readCursorTheme());
for (const kind of Object.keys(WORKSPACE_APPEARANCE)) {
  applyWorkspaceAppearance(kind, readWorkspaceAppearance(kind));
}

// No StrictMode yet: old controllers register listeners once at startup.
createRoot(document.getElementById("root")).render(<App />);
mountUnifiedUIWhenReady(document.getElementById("root"));
