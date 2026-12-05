import React from "react";

export default function Header() {
  return (
    <header className="app-header">
      <div className="language-switch">
        <div className="language-options" role="group" aria-label="Мова навчання">
          <button type="button" id="languageDE" aria-pressed="true" title="Німецька">DE</button>
          <button type="button" id="languageEN" aria-pressed="false" title="Англійська">EN</button>
        </div>
        <span id="languageName">Німецька</span>
      </div>
      <div className="app-brand">
        <h1>Вивчення мов</h1>
        <p className="muted">Власний словник і перевірка знань</p>
      </div>
    </header>
  );
}
