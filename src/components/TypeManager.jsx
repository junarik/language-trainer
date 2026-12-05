import React from "react";

export default function TypeManager() {
  return (
    <dialog id="typeManager">
      <div className="manager-head">
        <h2>Типи запитань</h2>
        <button type="button" id="closeManager" className="icon-btn" aria-label="Закрити">×</button>
      </div>
      <p className="muted manager-description">Змінюй назви й інструкції, приховуй або видаляй типи. Зміни застосовуються до всього словника.</p>
      <div className="manager-tools">
        <input id="managerSearch" placeholder="Пошук типів…" aria-label="Пошук типів" />
        <button type="button" id="managerAdd" className="primary">+ Новий</button>
      </div>
      <div id="managerList"></div>
      <p id="managerStatus" role="status" className="muted"></p>
    </dialog>
  );
}
