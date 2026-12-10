import { uiText } from "../i18n/index.js";
import React from "react";

const tabs = [
  ["dictionary", uiText("Dictionary")],
  ["aiTraining", uiText("AI Training")],
  ["trainingSettings", uiText("Training settings")],
  ["history", uiText("History")],
  ["settings", uiText("Settings")],
];

// React owns the selection state. The compatibility layer owns page visibility.
export default class Navigation extends React.Component {
  state = { activeTab: "dictionary", sessionActive: false };

  handleTabChange = (event) => {
    this.setState({
      activeTab: event.detail,
      sessionActive: !!window.languageTrainer?.aiRunActive(),
    });
  };

  componentDidMount() {
    window.addEventListener("trainer:tab", this.handleTabChange);
  }

  componentWillUnmount() {
    window.removeEventListener("trainer:tab", this.handleTabChange);
  }

  render() {
    return (
      <nav role="tablist" aria-label={uiText("Sections")}>
        {tabs.map(([id, label]) => (
          <button
            key={id}
            id={`${id}Tab`}
            role="tab"
            aria-selected={this.state.activeTab === id}
            aria-controls={id === "aiTraining" && this.state.sessionActive ? "trainingSession" : id}
            onClick={() => window.languageTrainer?.showTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>
    );
  }
}
