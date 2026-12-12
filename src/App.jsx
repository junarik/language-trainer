import { uiText } from "./i18n/index.js";
import React from "react";
import Header from "./components/Header.jsx";
import Navigation from "./components/Navigation.jsx";
import StreakPopover from "./components/StreakPopover.jsx";


import Achievements from "./pages/Achievements.jsx";
import Dictionary from "./pages/Dictionary.jsx";
import TrainingSession from "./components/TrainingSession.jsx";
import AITraining from "./pages/AITraining.jsx";
import AILessons from "./pages/AILessons.jsx";
import AIAssessments from "./pages/AIAssessments.jsx";
import AIPrompts from "./pages/AIPrompts.jsx";
import MyTests from "./pages/MyTests.jsx";
import ReviewMistakes from "./pages/ReviewMistakes.jsx";
import History from "./pages/History.jsx";
import Settings from "./pages/Settings.jsx";
import TrainingSettings from "./pages/TrainingSettings.jsx";
import DevelopmentPage from "./components/DevelopmentPage.jsx";
import { navigationPages } from "./services/navigationPages.js";
import { loadLegacy } from "./loadLegacy.js";

// During migration, mount these pages once. Legacy controllers still modify
// their DOM. Do not conditionally unmount or re-render them until migrated.
export default class App extends React.Component {
  componentDidMount() {
    document.querySelector("main").inert = true;
    loadLegacy().catch((error) => {
      document.getElementById("storageStatus").textContent = uiText("Startup error");
      const warning = document.getElementById("storageWarning");
      warning.textContent = error.message;
      warning.hidden = false;
    });
  }

  render() {
    return (
      <>
        <main className="trainer-shell">
          <aside className="app-rail" aria-label={uiText("App navigation")}>
            <Header />
            <Navigation />
          </aside>
          <div className="app-workspace">
            <p id="storageStatus" className="muted" role="status">{uiText("Opening local database…")}</p>
            <p id="storageWarning" className="bad" role="alert" hidden></p>
            <div className="dashboard-layout">
              <div className="dashboard-panels">
                <header className="workspace-topbar">
                  <div className="workspace-actions"><StreakPopover /></div>
                </header>
                {navigationPages.filter(page => page.placeholder).map(page => <DevelopmentPage key={page.id} page={page} />)}
                <Dictionary />
                <Achievements />
                <AILessons />
                <AIAssessments />
                <AIPrompts />
                <AITraining />
                <TrainingSession />
                <MyTests />
                <ReviewMistakes />
                <History />
                <TrainingSettings />
                <Settings />
              </div>
            </div>
          </div>
        </main>
      </>
    );
  }
}
