import { uiText } from "../i18n/index.js";
import React from "react";
import SessionProgress from "./SessionProgress.jsx";
import WordFollowup from "./training/WordFollowup.jsx";

// The legacy round engine owns these nodes. Mount exactly once, independently
// of AI setup. The imported session stays mounted while navigating.
export default function TrainingSession() {
  return (
    <section id="trainingSession" role="tabpanel" aria-labelledby="aiTrainingTab" hidden>
      <div id="testRound" hidden>
        <header className="session-topbar">
          <div className="session-heading">
            <button id="pauseTest" type="button" title={uiText("Save and exit")}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
              {uiText("Save and exit")}
            </button>
            <span id="sessionName" className="session-name">{uiText("AI Training")}</span>
          </div>
          <button id="stopTest" type="button" className="session-leave">{uiText("End test")}</button>
        </header>
        <p id="roundSaveStatus" role="status" className="bad session-save-status" />
        <form id="answerForm">
          <div className="session-grid">
            <div className="session-panel session-question">
              <div className="session-progress">
                <p id="progress" className="muted"></p>
                <progress id="testProgress" value="0" max="1"></progress>
                <SessionProgress />
              </div>
              <p id="questionType" className="badge"></p>
              <p id="prompt"></p>
              <img id="questionPhoto" className="photo-question" alt={uiText("Question image")} hidden />
            </div>
            <div className="session-panel session-answer">
              <div className="session-answer-head">
                <h2>{uiText("Answer")}</h2>
                <div className="lt-answer-mode-row">
                  <button id="toggleAnswerMode" type="button" className="lt-answer-mode" aria-pressed="false" hidden>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="3"/><path d="M7 10h.01M10 10h.01M14 10h.01M17 10h.01M7 14h10"/></svg>
                    <span id="answerModeLabel">{uiText("Type answer")}</span>
                  </button>
                </div>
              </div>
              <p id="instruction" className="muted"></p>
              <p id="ltAnswerFormHint" className="badge lt-answer-form-hint" hidden></p>
              <div id="delayPanel" hidden>
                <p id="delayMessage" role="status">{uiText("Try to recall the answer")}</p>
                <progress id="delayProgress" value="0" max="5"></progress>
                <button id="revealChoices" type="button">{uiText("Show now")}</button>
              </div>
              <label id="answerLabel" htmlFor="answer" hidden>{uiText("Your answer")}</label>
              <input id="answer" type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} hidden />
              <div id="tilePanel" hidden>
                <p className="hint">{uiText("Spaces are added automatically. Tap a line between tiles to join or separate them. Drag tiles to reorder, or Shift-click a line to insert there. Tap a tile to return it.")}</p>
                <div id="tileBuilt" className="tile-built" aria-label={uiText("Assembled answer")}></div>
                <div id="tileBank" className="tile-bank" aria-label={uiText("Available tiles")}></div>
                <button id="clearTiles" type="button">{uiText("Clear")}</button>
              </div>
              <div id="gapChoices" className="gap-choices" role="group" aria-label={uiText("Answer options")} hidden></div>
              <div id="review" className="review" hidden></div>
              <WordFollowup />
            </div>
          </div>
          <footer className="session-feedback-bar">
            <div className="session-feedback-copy">
              <div id="feedback" role="status"></div>
              <p className="session-awaiting muted">{uiText("Select or enter an answer to continue.")}</p>
            </div>
            <div className="actions session-actions">
              <button id="checkAnswer" className="primary" type="submit">{uiText("Check")}</button>
              <button id="skipAnswer" type="button">{uiText("I don't know")}</button>
              <button id="retryAlternative" type="button" className="lt-alt-retry" hidden>{uiText("Try again")}</button>
              <button id="acceptAlternative" type="button" className="lt-alt-accept" hidden>{uiText("Accept and show word")}</button>
              <button id="nextAnswer" type="button" className="primary" hidden>{uiText("Continue")}</button>
            </div>
          </footer>
        </form>
      </div>
      <div className="card" id="testResult" hidden>
        <div id="perfectBanner" hidden>
          <div id="confettiLayer" aria-hidden="true"></div>
          <div className="perfect-trophy" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 5h12v10a6 6 0 0 1-12 0zM10 8H5v3a6 6 0 0 0 5 6m12-9h5v3a6 6 0 0 1-5 6M16 21v6m-6 0h12"></path>
              <path d="m16 8 1.3 2.5 2.7.4-2 2 .5 2.8-2.5-1.3-2.5 1.3.5-2.8-2-2 2.7-.4z" fill="currentColor" stroke="none"></path>
            </svg>
          </div>
          <strong>{uiText("100% — perfect!")}</strong>
          <p>{uiText("All answers are correct.")}</p>
        </div>
        <h2 id="sessionResultTitle">{uiText("AI Training results")}</h2>
        <p id="score"></p>
        <p id="resultMeta" className="muted"></p>
        <p id="resultSaveStatus" role="status" className="muted"></p>
        <div id="goldReward" className="gold-reward" hidden>
          <span id="rewardMedal" className="reward-medal word-medal word-medal-standard" aria-hidden="true"><span id="rewardMedalFace" className="word-medal-face">★</span></span>
          <p className="gold-kicker">{uiText('Achievement unlocked')}</p>
          <h3 id="goldRewardTitle"></h3><p id="goldRewardCount"></p>
          <button id="rewardDictionary" type="button">{uiText('View my dictionary')} →</button>
        </div>
        <div id="mistakes"></div>
        <div className="actions">
          <button id="resultGoldAction" type="button" className="gold-result-action" hidden>{uiText("Open Gold Challenge")} →</button>
          <button id="restartTest" className="primary">{uiText("Retake test")}</button>
          <button id="retryMistakes">{uiText("Review mistakes")}</button>
          <button id="backToSetup">{uiText("Test setup")}</button>
        </div>
      </div>
    </section>
  );
}
