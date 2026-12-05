import React from "react";

const tabs = [
  ["dictionary", "Словник"],
  ["test", "Тестування"],
  ["history", "Історія"],
  ["learned", "Прогрес"],
  ["events", "Event creator"],
  ["settings", "Налаштування"],
];

// React owns the selection state. The compatibility layer owns page visibility.
export default class Navigation extends React.Component {
  state = { activeTab: "dictionary" };

  handleTabChange = (event) => {
    this.setState({ activeTab: event.detail });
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
            aria-controls={id}
            onClick={() => window.languageTrainer?.showTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>
    );
  }
}
