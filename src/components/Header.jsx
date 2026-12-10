import { STUDY_LANGUAGES, readStudyLanguage } from "../services/studyLanguage.js";
import { uiText } from "../i18n/index.js";
import React from "react";

export default function Header() {
  const selected = readStudyLanguage();
  return (
    <header className="app-header">
      <div className="app-brand">
        <h1>Language Trainer</h1>
      </div>
      <div className="language-switch">
        <div className="language-options" role="group" aria-label={uiText("Study language")}>
          {Object.entries(STUDY_LANGUAGES).map(([id, label]) => (
            <button key={id} type="button" id={`language${id.toUpperCase()}`} aria-pressed={selected === id} title={uiText(label)}>{id.toUpperCase()}</button>
          ))}
        </div>
        <span id="languageName">{uiText(STUDY_LANGUAGES[selected])}</span>
      </div>
    </header>
  );
}
