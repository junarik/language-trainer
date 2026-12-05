import React from "react";

export default function TypeDialog() {
  return (
    <dialog id="typeDialog">
      <form id="typeForm">
        <h2 id="typeDialogTitle">Новий тип запитання</h2>
        <p id="typeDialogHelp" className="muted">Створи власний тег для завдань. Він з’явиться в переліку типів і фільтрах тесту.</p>
        <label htmlFor="typeName">Назва</label>
        <input id="typeName" required maxLength="70" placeholder="Наприклад, відмінювання" />
        <label htmlFor="typeDifficulty">Складність типу</label>
        <select id="typeDifficulty">
          <option value="easy">Легкий</option>
          <option value="hard">Складний</option>
        </select>
        <label htmlFor="typeInstruction">Інструкція під час тесту (необов’язково)</label>
        <input id="typeInstruction" placeholder="Наприклад, напиши форму в Dativ" />
        <div className="actions">
          <button type="button" id="closeType">Скасувати</button>
          <button type="submit" className="primary" id="typeSubmit">Створити</button>
        </div>
        <p id="typeStatus" role="status" className="bad"></p>
      </form>
    </dialog>
  );
}
