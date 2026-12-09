import React from "react";

const tabs = [
  ["dictionary", "Словник"],
  ["test", "Тестування"],
  ["aiTraining", "AI Training"],
  ["history", "Історія"],
  ["settings", "Налаштування"],
];

// React owns the selection state. The compatibility layer owns page visibility.
export default class Navigation extends React.Component {
  state = { activeTab: "dictionary", sessionOwner: null };

  handleTabChange = (event) => {
    this.setState({
      activeTab: event.detail,
      sessionOwner: document.getElementById("trainingSession")?.dataset.owner || null,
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
      <nav role="tablist" aria-label="Розділи">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            id={`${id}Tab`}
            role="tab"
            aria-selected={this.state.activeTab === id}
            aria-controls={this.state.sessionOwner === id ? "trainingSession" : id}
            onClick={() => window.languageTrainer?.showTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>
    );
  }
}
