import React, { useMemo } from 'react';
import { Button, Card, SelectField } from '../ui/index.js';
import { createTrainingPromptArchitecture } from '../../services/trainingPromptArchitecture.js';
import { reviewProgress } from '../../services/promptReview.js';
import PromptInstructionText from './PromptInstructionText.jsx';
import './training-prompt-architecture.css';

export default function TrainingPromptArchitecture({ language, onLanguageChange, presets, reviewed, onToggleReviewed, hideReviewed, onHideReviewedChange, selected, onSelect, onOpenInputData, onOpenOutputExample }) {
  const groups = useMemo(() => createTrainingPromptArchitecture(language, presets), [language, presets]);
  const items = groups.flatMap(group => group.items);
  const item = items.find(node => node.id === selected) || items[0];
  const total = reviewProgress([{ blocks: [...new Map(items.flatMap(node => node.blocks).map(block => [block.text, block])).values()] }], reviewed);
  const count = node => reviewProgress([node], reviewed);
  const complete = node => { const progress = count(node); return progress.total > 0 && progress.done === progress.total; };
  function nextUnread() {
    const position = items.indexOf(item);
    const next = [...items.slice(position + 1), ...items.slice(0, position + 1)].find(node => node.blocks.length > 0 && !complete(node));
    if (next) onSelect(next.id);
  }
  function renderGroup(group) {
    const progress = reviewProgress(group.items, reviewed);
    return <details key={group.id} open className="architecture-group">
      <summary><span>{group.label}</span><small>{progress.done}/{progress.total}</small></summary>
      <div className="architecture-group-items">
        {group.subgroups ? group.subgroups.map(renderGroup) : group.items.map(node => <Button key={node.id} variant="selection"
          className={`architecture-node ${complete(node) ? 'prompt-section-reviewed' : ''} ${(node.inputExample !== undefined || node.outputExample !== undefined) ? 'architecture-preview-node' : ''}`}
          aria-pressed={node.id === item.id} onClick={() => onSelect(node.id)}>
          <span>{node.title}</span>{node.inputExample !== undefined ? <small>Preview only</small> : node.outputExample !== undefined ? <small>Included in prompt</small> : <small>{complete(node) ? 'Reviewed' : `${count(node).total - count(node).done} unread`}</small>}
        </Button>)}
      </div>
    </details>;
  }
  return <Card as="section" className="prompt-explorer training-prompt-architecture lt-core-ui">
    <div className="architecture-heading">
      <div><h3 className="prompt-reader-title">Prompt blocks</h3><p>Reusable instructions, input interpretation and output requirements. Input JSON has a local example; the Output JSON example is included in the AI prompt. Full prompts are in Prompts to AI.</p></div>
      <SelectField label="Study language" value={language} onChange={event => onLanguageChange(event.target.value)}>
        <option value="en">English (EN)</option><option value="de">Deutsch (DE)</option>
      </SelectField>
    </div>
    <div className="prompt-review-toolbar architecture-toolbar">
      <div className="prompt-review-controls"><span>Unique instructions reviewed: {total.done}/{total.total}</span>
        <div className="prompt-review-actions">
          <Button size="small" onClick={nextUnread} disabled={total.done === total.total}>Next unread module</Button>
          <Button size="small" aria-pressed={hideReviewed} onClick={() => onHideReviewedChange(!hideReviewed)}>{hideReviewed ? 'Show reviewed text' : 'Collapse reviewed text'}</Button>
        </div>
      </div>
    </div>
    <div className="prompt-explorer-reader architecture-reader">
      <nav className="prompt-explorer-sections architecture-tree" aria-label="Prompt modules">
        <div className="architecture-root">Exercise generation</div>
        <div className="architecture-branch">{groups.slice(0, 4).map(renderGroup)}</div>
        {renderGroup(groups[4])}
      </nav>
      <div className="prompt-explorer-detail">
        <div className="prompt-explorer-detail-header"><strong>{item.title}</strong>{item.inputExample === undefined && item.outputExample === undefined && <span>{count(item).done}/{count(item).total} reviewed</span>}</div>
        {item.inputExample !== undefined ? <article className="architecture-input-example" id="training-prompt-input-data">
          <h4>Illustrative INPUT DATA — Standard Practice</h4>
          <p>Preview only — synthetic vocabulary generated with the real input builder for the selected study language. This example is not added to AI prompts or counted as a reviewable instruction.</p>
          <pre className="prompt-explorer-content prompt-code" tabIndex={0}>{item.inputExample}</pre>
        </article> : item.outputExample !== undefined ? <article className="architecture-input-example" id="training-prompt-output-data">
          <h4>Illustrative OUTPUT JSON — Standard Practice</h4>
          <p>Shows examples of generated test exercises. Included in the AI prompt, adapted to the selected language and test settings. Not counted as a reviewable instruction.</p>
          <pre className="prompt-explorer-content prompt-code" tabIndex={0}>{item.outputExample}</pre>
        </article> : <>
          <div className="architecture-description">{`${groups.find(group => group.items.includes(item)).detail}. Each block below is part of the actual AI prompt.`}</div>
          <div className="prompt-review-blocks">
            {item.blocks.map(block => {
              const done = reviewed.has(block.text);
              return <article className="prompt-review-block" key={block.id}>
                <div className="prompt-review-block-header"><span className="prompt-review-badge">{block.section || 'Instruction'}</span>
                  <Button size="small" aria-pressed={done} onClick={() => onToggleReviewed(block.text)}>{done ? 'Mark unread' : 'Mark reviewed'}</Button>
                </div>
                {done && hideReviewed ? <p className="prompt-review-collapsed">Reviewed — text collapsed</p> : <PromptInstructionText text={block.text} onOpenInputData={item.id === 'base:INPUT PROCESSING' ? () => onSelect('preview:input-data') : onOpenInputData && block.purposes.length ? () => onOpenInputData(block.purposes[0]) : undefined} onOpenOutputExample={item.id === 'base:OUTPUT FORMAT' ? () => onSelect('preview:output-data') : undefined} />}
                <details className="prompt-review-references"><summary>Used by {block.contexts.length} {block.contexts.length === 1 ? 'configuration' : 'configurations'}</summary>
                  <ul className="architecture-contexts">{block.contexts.map(context => <li key={context}>{context}</li>)}</ul>
                </details>
              </article>;
            })}
          </div>
        </>}
      </div>
    </div>
  </Card>;
}
