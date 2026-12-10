import React, { useEffect, useState } from "react";

const verdictLabels = {
  exact: "Правильно",
  alternative: "Допустима відповідь",
  wrong: "Неправильно",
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
    <ol className="session-steps" aria-label="Стан запитань тесту">
      {Array.from({ length: total }, (_, i) => {
        const verdict = verdicts[i] || "pending";
        const label = `${i + 1}: ${verdictLabels[verdict] || "Без відповіді"}`;
        return <li key={i} data-verdict={verdict} aria-current={i === current ? "step" : undefined} aria-label={label} title={label}>{i + 1}</li>;
      })}
    </ol>
  );
}
