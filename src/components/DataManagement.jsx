import React, { useRef, useState } from "react";
import { BACKUP_VERSION, createBackup, downloadBackup } from "../services/backup.js";

export default function DataManagement() {
  const exporting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);

  async function handleExport() {
    if (exporting.current) return;
    exporting.current = true;
    setBusy(true);
    setStatus(null);
    try {
      const backup = await createBackup();
      downloadBackup(backup);
      const { de, en } = backup.languages;
      setStatus({
        ok: true,
        text: `Файл підготовлено до завантаження. DE: ${de.words.length} слів, EN: ${en.words.length} слів; тестів: ${de.testHistory.length + en.testHistory.length}; Events: ${de.events.length + en.events.length}. Перевір папку завантажень.`,
      });
    } catch (error) {
      setStatus({ ok: false, text: `Експорт не виконано. ${error?.message || "Невідома помилка."}` });
    } finally {
      exporting.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <div className="list-head">
        <h2>Керування даними</h2>
        <span className="badge">JSON · v{BACKUP_VERSION}</span>
      </div>
      <p className="muted">Створи резервну копію збережених навчальних даних для обох мов (DE та EN).</p>
      <div className="setting-block">
        <h3 className="setting-title">Резервна копія</h3>
        <ul>
          <li>Словник, теги, запитання, фотографії та власні типи.</li>
          <li>Історія тестування та прогрес навчання.</li>
          <li>Events разом зі збереженим прогресом.</li>
          <li>Налаштування звуку, тестування та робочого простору.</li>
        </ul>
        <div className="actions">
          <button type="button" className="primary" disabled={busy} onClick={handleExport}>
            {busy ? "Експортуємо…" : "Експортувати всі дані"}
          </button>
        </div>
        <p className="hint">Експорт не змінює даних і не надсилає їх на сервер. Незбережені чернетки та незавершені тести не включаються. Імпорт ще не реалізовано.</p>
        <p role="status" aria-live="polite" className={status?.ok ? "good" : "bad"} hidden={!status}>{status?.text}</p>
      </div>
    </div>
  );
}
