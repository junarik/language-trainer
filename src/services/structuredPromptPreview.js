// A presentation-only view of the existing prompt format. The full prompt is
// retained verbatim for copying; JSON is never reformatted or regenerated here.
export function splitStructuredPrompt(prompt) {
  const output = prompt.indexOf('\nOUTPUT STRUCTURE\n');
  const input = prompt.indexOf('\nINPUT DATA\n', output + 1);
  if (output < 0 || input < 0) return [{ id: 'text', title: 'Prompt text', body: prompt }];
  return [
    { id: 'instructions', title: 'Instructions', body: prompt.slice(0, output).trim() },
    { id: 'output', title: 'Output format', body: prompt.slice(output + '\nOUTPUT STRUCTURE\n'.length, input).trim(), json: true },
    { id: 'input', title: 'Input data', body: prompt.slice(input + '\nINPUT DATA\n'.length).trim(), json: true }
  ];
}

// Readable JSON in the individual panes only; full prompt and clipboard use
// the original string, including the original whitespace.
export function formatPromptSection(section) {
  if (!section.json) return section.body;
  try { return JSON.stringify(JSON.parse(section.body), null, 2); }
  catch { return section.body; }
}
