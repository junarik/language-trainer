import React, { useEffect, useRef, useState } from 'react';
import { uiText } from '../../i18n/index.js';
import { askWordWithChatGPT, chatgptStatus, connectionMessage } from '../../services/chatgptConnection.js';
import { WORD_QUESTION_LIMIT, WORD_CHAT_HISTORY_LIMIT } from '../../services/wordFollowup.js';
import { Button } from '../ui/index.js';
import './word-followup.css';

const suggestions = [
  ['Meaning & usage', 'Explain this word’s meaning and typical usage in more depth.', 'Erkläre die Bedeutung und den typischen Gebrauch dieses Wortes genauer.'],
  ['More examples', 'Give me some new natural example sentences.', 'Gib mir neue, natürliche Beispielsätze.'],
  ['Similar words', 'How does this word differ from similar words?', 'Wie unterscheidet sich dieses Wort von ähnlichen Wörtern?'],
  ['Why was my answer wrong?', 'Explain why my answer does not fit this exercise.', 'Erkläre, warum meine Antwort nicht zu dieser Aufgabe passt.']
];

// The round engine publishes the context only after grading. Follow-ups are
// separate from grading and never modify the saved answers or the score.
export default function WordFollowup() {
  const [context, setContext] = useState(null);
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [model, setModel] = useState('');
  const conversationRef = useRef(null);
  const active = useRef(null);
  const account = useRef(null);
  const cancel = () => {
    const request = active.current;
    active.current = null;
    request?.abort();
    setPending('');
  };
  useEffect(() => {
    const reset = event => {
      cancel();
      account.current = null;
      setContext(event.detail);
      setOpen(false);
      setTurns([]);
      setDraft('');
      setError('');
      setModel('');
    };
    const onTab = () => {
      if (document.getElementById('trainingSession')?.hidden) cancel();
    };
    window.addEventListener('trainer:word-followup', reset);
    window.addEventListener('trainer:tab', onTab);
    return () => {
      window.removeEventListener('trainer:word-followup', reset);
      window.removeEventListener('trainer:tab', onTab);
      active.current?.abort();
      active.current = null;
    };
  }, []);

  useEffect(() => {
    const conversation = conversationRef.current;
    if (conversation) conversation.scrollTop = conversation.scrollHeight;
  }, [open, turns, pending]);

  async function ask(value) {
    const question = value.trim().slice(0, WORD_QUESTION_LIMIT);
    if (!question || !context || active.current) return;
    const request = new AbortController();
    active.current = request;
    setOpen(true);
    setDraft(question);
    setPending(question);
    setError('');
    const next = [...turns, {role: 'user', text: question}];
    try {
      const status = await chatgptStatus(request.signal);
      request.signal.throwIfAborted();
      if (!status.connected || !status.activeId) throw Error(connectionMessage('not_connected'));
      if (account.current && account.current !== status.activeId) throw Error(connectionMessage('account_changed'));
      const result = await askWordWithChatGPT(context, next.slice(-(WORD_CHAT_HISTORY_LIMIT + 1)), status.activeId, request.signal);
      if (active.current !== request || request.signal.aborted) return;
      if (typeof result.text !== 'string' || !result.text.trim()) throw Error(uiText('ChatGPT returned an empty answer.'));
      account.current = status.activeId;
      setTurns([...next, {role: 'assistant', text: result.text}]);
      setModel(result.model || '');
      setDraft('');
    } catch (failure) {
      if (active.current === request && !request.signal.aborted) setError(failure.message || uiText('Could not answer the word question.'));
    } finally {
      if (active.current === request) {
        active.current = null;
        setPending('');
      }
    }
  }

  if (!context) return null;
  const busy = Boolean(pending);
  return <section className="lt-core-ui word-followup" aria-label={uiText('Ask about this word')}>
    <div className="word-followup-heading">
      <Button size="small" aria-expanded={open} aria-controls="wordFollowupBody" onClick={() => setOpen(previous => !previous)}>
        {uiText('Ask ChatGPT about this word')} <span aria-hidden="true">{open ? '▾' : '▸'}</span>
      </Button>
      {model && <span className="word-followup-model">{model}</span>}
    </div>
    {open && <div id="wordFollowupBody" className="word-followup-body">
      <p className="word-followup-hint">{uiText('Uses a fast model and the context of this exercise.')}</p>
      <div className="word-followup-suggestions">
        {suggestions.filter((_, i) => i !== 3 || (context.verdict === 'wrong' && context.learnerAnswer)).map(([label, en, de]) =>
          <Button size="small" key={label} disabled={busy} onClick={() => ask(context.language === 'de' ? de : en)}>{uiText(label)}</Button>)}
      </div>
      {(turns.length > 0 || busy) && <div className="word-followup-conversation" ref={conversationRef} role="log" aria-live="polite">
        {[...turns, ...(pending ? [{role: 'user', text: pending}] : [])].map((turn, i) =>
          <div className={`word-followup-message word-followup-${turn.role}`} key={i}>
            <strong>{uiText(turn.role === 'user' ? 'You' : 'ChatGPT')}</strong>
            <div>{turn.text}</div>
          </div>)}
        {busy && <p role="status">{uiText('Asking ChatGPT…')}</p>}
      </div>}
      {error && <p role="alert" className="word-followup-error">{error}</p>}
      <label htmlFor="wordFollowupInput">{uiText('Your question')}</label>
      <textarea id="wordFollowupInput" rows={2} maxLength={WORD_QUESTION_LIMIT} value={draft} disabled={busy}
        placeholder={uiText('Ask about meaning, grammar or usage…')}
        onChange={event => setDraft(event.target.value)} onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.stopPropagation();
            ask(draft);
          }
        }} />
      <div className="word-followup-actions">
        {busy ? <Button size="small" onClick={cancel}>{uiText('Cancel')}</Button>
          : <Button size="small" variant="primary" disabled={!draft.trim()} onClick={() => ask(draft)}>{uiText('Ask')}</Button>}
      </div>
    </div>}
  </section>;
}
