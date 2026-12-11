import { uiText } from "../i18n/index.js";
import React from "react";

import { navigationGroups, settingsPage } from "../services/navigationPages.js";

// React owns the selection state. The compatibility layer owns page visibility.
export default class Navigation extends React.Component {
  state = { activeTab: "dictionary", sessionActive: false };

  handleTabChange = (event) => {
    this.setState({
      activeTab: event.detail,
      sessionActive: document.getElementById("trainingSession")?.hidden === false,
    });
  };

  componentDidMount() {
    window.addEventListener("trainer:tab", this.handleTabChange);
  }

  componentWillUnmount() {
    window.removeEventListener("trainer:tab", this.handleTabChange);
  }

  renderTab = ({ id, label }) => (
    <button
      key={id}
      id={`${id}Tab`}
      type="button"
      role="tab"
      aria-selected={this.state.activeTab === id}
      aria-controls={id === this.state.activeTab && this.state.sessionActive ? "trainingSession" : id}
      onClick={() => window.languageTrainer?.showTab(id)}
    >
      {uiText(label)}
    </button>
  );

  render() {
    return (
      <nav role="tablist" aria-label={uiText("Sections")}>
        {navigationGroups.map(group => (
          <div className="nav-group" role="group" aria-label={uiText(group.label)} key={group.label}>
            <div className="nav-group-title" aria-hidden="true">{uiText(group.label)}</div>
            {group.pages.map(this.renderTab)}
          </div>
        ))}
        {this.renderTab(settingsPage)}
      </nav>
    );
  }
}
