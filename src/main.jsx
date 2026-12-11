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
import "./components/training/gold-challenge.css";
import { mountUnifiedUIWhenReady } from "./unified-ui.js";

document.documentElement.lang = uiLocale;

// No StrictMode yet: old controllers register listeners once at startup.
createRoot(document.getElementById("root")).render(<App />);
mountUnifiedUIWhenReady(document.getElementById("root"));
