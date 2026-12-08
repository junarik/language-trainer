import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";
import "./typed-answer.css";
import "./numbered-question-fields.css";
import "./unified-ui.css";
import { mountUnifiedUIWhenReady } from "./unified-ui.js";

// No StrictMode yet: old controllers register listeners once at startup.
createRoot(document.getElementById("root")).render(<App />);
mountUnifiedUIWhenReady(document.getElementById("root"));
