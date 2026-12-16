// Numbers describe the order of the sections in this prompt, not their identity.
// Adding, removing or reordering a section automatically updates every heading.
export function formatNumberedPrompt(sections) {
  return sections.map(([title, body], index) =>
    `[${String(index + 1).padStart(2, '0')}. ${title}]\n\n${body}`
  ).join('\n\n');
}
