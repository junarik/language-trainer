import React from "react";
import ActivityCalendar from "../components/ActivityCalendar.jsx";

export default function History() {
  return (
    <section id="history" role="tabpanel" aria-labelledby="historyTab" hidden>
      <ActivityCalendar />
    </section>
  );
}
