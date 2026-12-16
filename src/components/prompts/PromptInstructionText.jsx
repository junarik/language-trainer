import React from 'react';

// The anchor is reader-only. The transmitted and review-tracked text stays intact.
export function InputDataLinks({ text, onOpenInputData, onOpenOutputExample }) {
  if (!onOpenInputData && !onOpenOutputExample) return text;
  return text.split(/(\bINPUT DATA\b|\bfollowing keys\b|\boutput example\b|\bstructural example\b)/g).map((part, index) => {
    const input = part === 'INPUT DATA';
    const output = /^(following keys|output example|structural example)$/.test(part);
    const open = input ? onOpenInputData : output ? onOpenOutputExample : null;
    if (!open) return part;
    return <a key={index} className="prompt-input-data-link" href={input ? '#training-prompt-input-data' : '#training-prompt-output-example'}
      onClick={event => { event.preventDefault(); open(); }}>{part}</a>;
  });
}

// Render exactly the transmitted instruction. The example is embedded in the
// same text (and reviewed with it), never fetched from another preview.
export default function PromptInstructionText({ text, onOpenInputData, onOpenOutputExample }) {
  const match = /\n((?:Input|Output) JSON example \(partial, illustrative only\):)\n([^\n]+)$/.exec(text);
  if (!match) return <pre className="prompt-explorer-content"><InputDataLinks text={text} onOpenInputData={onOpenInputData} onOpenOutputExample={onOpenOutputExample} /></pre>;
  return <pre className="prompt-explorer-content"><InputDataLinks text={text.slice(0, match.index)} onOpenInputData={onOpenInputData} onOpenOutputExample={onOpenOutputExample} />{'\n'}<span className="prompt-inline-json-label">{match[1]}</span>{'\n'}<code className="prompt-inline-json">{match[2]}</code></pre>;
}
