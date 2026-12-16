// Find the real numbered input payload, never an illustrative inline example.
// Section numbering can change as new blocks are added.
export function findPromptInputDataHeading(prompt) {
  const match = /^\[\d{2,}\. INPUT DATA\]\r?$/m.exec(prompt);
  if (!match) return null;
  const afterHeading = match.index + match[0].length;
  const next = /^\[\d{2,}\. [^\r\n\]]+\]\r?$/m.exec(prompt.slice(afterHeading));
  return { index: match.index, text: match[0], end: next ? afterHeading + next.index : prompt.length };
}

// The full reader jumps to the actual response example, not one of the small
// illustrative JSON fragments embedded in earlier instructions. Word follow-up
// has a plain-text response contract instead of JSON.
export function findTrainingPromptOutputTarget(prompt) {
  const heading = /^\[\d{2,}\. OUTPUT FORMAT\]\r?$/m.exec(prompt);
  if (heading) {
    const start = heading.index + heading[0].length;
    const next = /^\[\d{2,}\. [^\r\n\]]+\]\r?$/m.exec(prompt.slice(start));
    const end = next ? start + next.index : prompt.length;
    const body = prompt.slice(start, end);
    // The complete response example is the last standalone JSON object in
    // this section. Inline field references are embedded in instruction text.
    for (const block of body.split(/\r?\n[ \t]*\r?\n+/).reverse()) {
      const text = block.trim();
      if (!text.startsWith('{')) continue;
      try {
        const value = JSON.parse(text);
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          return { index: start + body.lastIndexOf(text), text, json: true };
        }
      } catch { /* Non-JSON instruction text is not the response example. */ }
    }
    return { index: heading.index, text: heading[0], json: false };
  }
  // Image extraction has an unnumbered prompt with success/failure JSON examples.
  const image = /^Example successful response:\r?\n(\{[^\r\n]+\})\r?$/m.exec(prompt);
  if (image) {
    return { index: image.index + image[0].indexOf(image[1]), text: image[1], json: true };
  }
  return null;
}
