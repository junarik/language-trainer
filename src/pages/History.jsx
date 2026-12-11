import { uiText } from "../i18n/index.js";
import React from "react";
import PausedTraining from "../components/training/PausedTraining.jsx";

export default function History() {
  return (
    <section id="history" role="tabpanel" aria-labelledby="historyTab" hidden>
      <PausedTraining prefix="history" />
      <div className="card">
        <div className="list-head">
          <h2>{uiText("Test history")}</h2>
          <span className="badge">{uiText("IndexedDB · local")}</span>
        </div>
        <p className="muted">{uiText("Retake a saved AI test at any time. Newest attempts first.")}</p>
        <div className="history-summary">
          <div className="history-stat">
            <strong id="historyCount">0</strong>
            <span>{uiText("Attempts")}</span>
          </div>
          <div className="history-stat">
            <strong id="historyWords">0</strong>
            <span>{uiText("Words tested")}</span>
          </div>
          <div className="history-stat">
            <strong id="historyAccuracy">—</strong>
            <span>{uiText("Overall accuracy")}</span>
          </div>
        </div>
        <p id="historyEmpty" className="muted">{uiText("No saved tests yet.")}</p>
        <div id="historyTableWrap" className="history-scroll" hidden>
          <table className="history-table">
            <thead>
              <tr>
                <th>{uiText("Test")}</th>
                <th>{uiText("Start date and time")}</th>
                <th>{uiText("Duration")}</th>
                <th>{uiText("Words")}</th>
                <th>{uiText("Correct")}</th>
                <th>{uiText("Mistakes")}</th>
                <th>{uiText("Result")}</th>
                <th>{uiText("Details")}</th>
                <th className="history-actions" scope="col" aria-label={uiText("Actions")}></th>
              </tr>
            </thead>
            <tbody id="historyRows"></tbody>
          </table>
        </div>
        <p className="hint">{uiText("Paused time is excluded for new AI tests. Words shows tested / planned words. History may include attempts ended early.")}</p>
      </div>
      <div className="card">
        <div className="list-head learned-list-head">
          <h2>
            {uiText("Word ranking") + " "}
            <span id="learnedCount" className="muted"></span>
          </h2>
          <div className="learned-tools">
            <input id="learnedSearch" type="search" placeholder={uiText("Search word or tag…")} aria-label={uiText("Search ranked words")} />
            <select id="learnedSort" aria-label={uiText("Sort word ranking")} defaultValue="attempts">
              <option value="attempts">{uiText("Most answers")}</option>
              <option value="correct">{uiText("Most correct answers")}</option>
              <option value="errors">{uiText("Most mistakes")}</option>
              <option value="recent">{uiText("Last tested")}</option>
              <option value="first">{uiText("First tested (newest)")}</option>
              <option value="az">A → Z</option>
              <option value="accuracy">{uiText("Lowest accuracy")}</option>
            </select>
          </div>
        </div>
        <p className="muted">{uiText("Ranked by attempts, including correct, incorrect and skipped answers. The number is the word’s rank.")}</p>
        <p id="learnedEmpty" className="muted">{uiText("No answers yet.")}</p>
        <div id="learnedTableWrap" className="history-scroll" hidden>
          <table className="history-table learned-table">
            <thead>
              <tr>
                <th>{uiText("Rank · Word / tags")}</th>
                <th>{uiText("First attempt")}</th>
                <th>{uiText("Last tested")}</th>
                <th>{uiText("Attempts")}</th>
                <th>{uiText("Correct")}</th>
                <th>{uiText("Mistakes / skips")}</th>
                <th>{uiText("Accuracy")}</th>
                <th>{uiText("Details")}</th>
              </tr>
            </thead>
            <tbody id="learnedRows"></tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
