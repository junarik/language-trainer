import React from 'react';

// The anchor is reader-only. The transmitted and review-tracked text stays intact.
export function InputDataLinks({ text, onOpenInputData, onOpenOutputExample }) {
  if (!onOpenInputData && !onOpenOutputExample) return text;
  return text.split(/(\bINPUT DATA\b|\bEvery exercise must contain\b|\boutput example\b|\bstructural example\b)/g).map((part, index) => {
    const input = part === 'INPUT DATA';
    const output = /^(Every exercise must contain|output example|structural example)$/.test(part);
    const open = input ? onOpenInputData : output ? onOpenOutputExample : null;
    if (!open) return part;
    return <a key={index} className="prompt-input-data-link" href={input ? '#training-prompt-input-data' : '#training-prompt-output-example'}
      onClick={event => { event.preventDefault(); open(); }}>{part}</a>;
  });
}

// Render the transmitted instruction; navigation links are reader-only.
export default function PromptInstructionText({ text, onOpenInputData, onOpenOutputExample }) {
  return <pre className="prompt-explorer-content"><InputDataLinks text={text} onOpenInputData={onOpenInputData} onOpenOutputExample={onOpenOutputExample} /></pre>;
}
