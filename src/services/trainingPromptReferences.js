// Real prompt text, not explorer annotations. A small illustrative JSON
// fragment lives with the rule it explains. The full request remains the
// authority for actual field values, counts and vocabulary.
function reference(text, direction, example) {
  const json = JSON.stringify(example, null, 2).replace(/\n\s*/g, ' ');
  return `${text}\n${direction} JSON example (partial, illustrative only):\n${json}`;
}
export const inputReference = (text, example) => reference(text, 'Input', example);
export const outputReference = (text, example) => reference(text, 'Output', example);
