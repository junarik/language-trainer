import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

// No StrictMode yet: old controllers register listeners once at startup.
createRoot(document.getElementById("root")).render(<App />);
