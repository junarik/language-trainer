import React from "react";
import { uiText } from "../i18n/index.js";

export default function DevelopmentPage({ page }) {
  return (
    <section id={page.id} role="tabpanel" aria-labelledby={`${page.id}Tab`} hidden>
      <div className="card development-page">
        <h2>{uiText(page.label)}</h2>
        <div className="development-art" aria-hidden="true">
          <svg viewBox="0 0 120 96" fill="none">
            <rect x="15" y="17" width="90" height="65" rx="12" fill="#dff3ef" />
            <rect x="26" y="27" width="68" height="45" rx="6" fill="white" stroke="#77b9b0" strokeWidth="2" />
            <path d="M26 39h68M35 33h2m5 0h2" stroke="#77b9b0" strokeWidth="2" strokeLinecap="round" />
            <path d="m45 54 7 7 17-17" stroke="#087e72" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="5 5" />
            <path d="M102 8v14m-7-7h14M11 70v10m-5-5h10" stroke="#087e72" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
        <span className="development-badge">{uiText("Under development")}</span>
        <h3>{uiText("Coming soon")}</h3>
        <p className="muted">{uiText("This page is under development. In the meantime, you can continue practising in AI Training.")}</p>
        <button type="button" className="development-action" onClick={() => window.languageTrainer?.showTab('aiTraining')}>{uiText("Go to AI Training")}</button>
      </div>
    </section>
  );
}
