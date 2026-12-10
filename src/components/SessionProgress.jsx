import { uiText } from "../i18n/index.js";
import React, { useEffect, useState } from "react";

const verdictLabels = {
  exact: uiText("Correct"),
  alternative: uiText("Acceptable answer"),
  wrong: uiText("Incorrect"),
};

// A read-only view of the existing linear session. The engine is authoritative.
export default function SessionProgress() {
  const [progress, setProgress] = useState({ current: 0, total: 0, verdicts: [] });
  useEffect(() => {
    const update = event => setProgress(event.detail);
    window.addEventListener("trainer:round-progress", update);
    return () => window.removeEventListener("trainer:round-progress", update);
  }, []);
  const { current, total, verdicts } = progress;
  return (
    <ol className="session-steps" aria-label={uiText("Question progress")}>
      {Array.from({ length: total }, (_, i) => {
        const verdict = verdicts[i] || "pending";
        const label = `${i + 1}: ${verdictLabels[verdict] || uiText("Unanswered")}`;
        return <li key={i} data-verdict={verdict} aria-current={i === current ? "step" : undefined} aria-label={label} title={label}>{i + 1}</li>;
      })}
    </ol>
  );
}
