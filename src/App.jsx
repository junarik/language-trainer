import React from "react";
import Header from "./components/Header.jsx";
import Navigation from "./components/Navigation.jsx";
import DailySidebar from "./components/DailySidebar.jsx";
import TypeManager from "./components/TypeManager.jsx";
import TypeDialog from "./components/TypeDialog.jsx";
import Dictionary from "./pages/Dictionary.jsx";
import Testing from "./pages/Testing.jsx";
import History from "./pages/History.jsx";
import Progress from "./pages/Progress.jsx";
import Events from "./pages/Events.jsx";
import Settings from "./pages/Settings.jsx";
import { loadLegacy } from "./loadLegacy.js";

// During migration, mount these pages once. Legacy controllers still modify
// their DOM. Do not conditionally unmount or re-render them until migrated.
export default class App extends React.Component {
  componentDidMount() {
    document.querySelector("main").inert = true;
    loadLegacy().catch((error) => {
      document.getElementById("storageStatus").textContent = "Помилка запуску";
      const warning = document.getElementById("storageWarning");
      warning.textContent = error.message;
      warning.hidden = false;
    });
  }

  render() {
    return (
      <>
        <main>
          <Header />
          <Navigation />
          <p id="storageStatus" className="muted" role="status">Відкриваємо локальну базу даних…</p>
          <p id="storageWarning" className="bad" role="alert" hidden></p>
          <div className="dashboard-layout">
            <div className="dashboard-panels">
              <Dictionary />
              <Testing />
              <History />
              <Progress />
              <Events />
              <Settings />
            </div>
            <DailySidebar />
          </div>
        </main>
        <TypeManager />
        <TypeDialog />
      </>
    );
  }
}
