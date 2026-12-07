import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";
import "./numbered-question-fields.css";

// No StrictMode yet: old controllers register listeners once at startup.
createRoot(document.getElementById("root")).render(<App />);
