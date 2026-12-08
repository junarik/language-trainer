// Presentation bridge for the legacy DOM controllers. Native controls remain
// the source of truth; never write storage or change the learning algorithm.
import { installLanguageMotion } from "./language-motion.js";
import { installTestSetupUI } from "./test-setup-ui.js";
import "./test-setup-ui.css";

const progressSelector = 'progress.q-answer-progress, #testProgress, #delayProgress';
const installed = new WeakSet();
const node = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
};
function button(cls, text) {
  const el = node('button', cls, text);
  el.type = 'button';
  return el;
}
function decorateProgress(root) {
  const bars = new WeakMap();
  function sync(bar) {
    const data = bars.get(bar);
    if (!data) return;
    const fraction = Math.max(0, Math.min(1, bar.value / bar.max || 0));
    if (fraction === data.fraction) return;
    // Reset new rounds/timers without showing stale progress from the last run.
    data.track.toggleAttribute('data-reset', data.kind !== 'budget' && fraction < data.fraction);
    data.fill.style.width = `${fraction * 100}%`;
    data.fraction = fraction;
  }
  function mount(bar) {
    if (bars.has(bar) || !root.contains(bar)) return;
    const kind = bar.id === 'testProgress' ? 'test' : bar.id === 'delayProgress' ? 'delay' : 'budget';
    const track = node('div', 'lt-progress');
    track.dataset.kind = kind;
    const fill = node('span', 'lt-progress-fill');
    fill.setAttribute('aria-hidden', 'true');
    const fraction = Math.max(0, Math.min(1, bar.value / bar.max || 0));
    fill.style.width = `${fraction * 100}%`;
    bars.set(bar, {track, fill, kind, fraction});
    if (!bar.hasAttribute('aria-label') && !bar.hasAttribute('aria-labelledby')) {
      bar.setAttribute('aria-label', kind === 'test' ? 'Прогрес тесту' : kind === 'delay' ? 'Час до показу відповіді' : 'Використано місць для відповідей');
    }
    bar.before(track);
    track.append(bar, fill);
  }
  root.querySelectorAll(progressSelector).forEach(mount);
  // The legacy script changes native value/max attributes, including on newly
  // created question editors. One observer, no animation loops or timers.
  const observer = new MutationObserver(records => {
    const changed = new Set();
    for (const record of records) {
      if (record.type === 'attributes') {
        if (bars.has(record.target)) changed.add(record.target);
        continue;
      }
      for (const el of record.addedNodes) {
        if (el.nodeType !== 1) continue;
        if (el.matches(progressSelector)) mount(el);
        el.querySelectorAll(progressSelector).forEach(mount);
      }
    }
    changed.forEach(sync);
  });
  observer.observe(root, {subtree: true, childList: true, attributes: true, attributeFilter: ['value', 'max']});
}
function decorateDictionaryTags(select) {
  if (!select) return;
  const picker = node('div', 'lt-tag-picker');
  const trigger = button('lt-tag-trigger');
  const icon = node('span', 'lt-tag-icon');
  icon.setAttribute('aria-hidden', 'true');
  const caption = node('span', 'lt-tag-caption', 'Усі теги');
  const arrow = node('span', 'lt-chevron');
  arrow.setAttribute('aria-hidden', 'true');
  trigger.append(icon, caption, arrow);
  trigger.setAttribute('aria-controls', 'ltDictionaryTagPanel');
  trigger.setAttribute('aria-expanded', 'false');
  const panel = node('div', 'lt-tag-panel');
  panel.id = 'ltDictionaryTagPanel';
  panel.hidden = true;
  const head = node('div', 'lt-tag-head');
  const title = node('strong', '', 'Фільтр за тегом');
  const count = node('span', 'lt-tag-count');
  head.append(title, count);
  const search = node('input', 'lt-tag-search');
  search.type = 'search';
  search.placeholder = 'Знайти тег…';
  search.autocomplete = 'off';
  search.setAttribute('aria-label', 'Пошук тегів словника');
  const choices = node('div', 'lt-tag-choices');
  choices.setAttribute('role', 'group');
  choices.setAttribute('aria-label', 'Доступні теги');
  const empty = node('p', 'lt-tag-empty', 'Нічого не знайдено');
  empty.setAttribute('role', 'status');
  empty.hidden = true;
  const clear = button('lt-tag-clear', 'Скинути фільтр');
  panel.append(head, search, choices, empty, clear);
  picker.append(trigger, panel);
  select.after(picker);
  let signature = '';
  let entries = [];
  function filter() {
    const query = search.value.trim().normalize('NFC').toLocaleLowerCase();
    let found = 0;
    entries.forEach(({option, chip}) => {
      const match = !query || (option.value !== '' && option.label.normalize('NFC').toLocaleLowerCase().includes(query));
      chip.hidden = !match;
      if (match) found++;
    });
    empty.hidden = found > 0;
  }
  function close(focus = false) {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (focus) trigger.focus({preventScroll: true});
  }
  function choose(value) {
    const option = Array.from(select.options).find(o => o.value === value && !o.disabled);
    if (!option) return;
    close(true);
    if (select.value !== value) {
      select.value = value;
      // Existing dictionary rendering and workspace persistence listen here.
      select.dispatchEvent(new Event('change', {bubbles: true}));
    }
    sync();
  }
  function sync() {
    const options = Array.from(select.options);
    const next = JSON.stringify(options.map(o => [o.value, o.label, o.disabled]));
    if (next !== signature) {
      const focused = entries.find(e => e.chip === document.activeElement)?.option.value;
      signature = next;
      entries = options.map(option => {
        const chip = button('lt-tag-chip', option.label);
        chip.disabled = option.disabled;
        chip.addEventListener('click', () => choose(option.value));
        return {option, chip};
      });
      choices.replaceChildren(...entries.map(e => e.chip));
      filter();
      if (focused !== undefined && !panel.hidden) {
        const target = entries.find(e => e.option.value === focused && !e.chip.hidden && !e.chip.disabled)?.chip || search;
        target.focus({preventScroll: true});
      }
    }
    const selected = select.selectedOptions[0];
    caption.textContent = selected?.label || 'Усі теги';
    trigger.title = caption.textContent;
    trigger.setAttribute('aria-label', `Фільтр словника: ${caption.textContent}`);
    trigger.toggleAttribute('data-filtered', Boolean(select.value));
    entries.forEach(({option, chip}) => chip.setAttribute('aria-pressed', String(option.value === select.value)));
    count.textContent = String(options.filter(o => o.value !== '').length);
    clear.disabled = !select.value;
  }
  trigger.addEventListener('click', () => {
    if (!panel.hidden) return close();
    sync();
    search.value = '';
    filter();
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    search.focus({preventScroll: true});
  });
  search.addEventListener('input', filter);
  search.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') {
      const first = entries.find(({chip}) => !chip.hidden && !chip.disabled);
      if (first) { e.preventDefault(); first.chip.focus(); }
    } else if (e.key === 'Enter') {
      const matches = entries.filter(({chip}) => !chip.hidden && !chip.disabled);
      if (matches.length === 1) { e.preventDefault(); choose(matches[0].option.value); }
    }
  });
  clear.addEventListener('click', () => choose(''));
  picker.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !panel.hidden) {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    }
  });
  document.addEventListener('pointerdown', e => {
    if (!picker.contains(e.target)) close();
  });
  document.addEventListener('focusin', e => {
    if (!picker.contains(e.target)) close();
  });
  select.addEventListener('change', sync);
  // Legacy render rebuilds the option list, then restores select.value.
  new MutationObserver(sync).observe(select, {childList: true, subtree: true, characterData: true, attributes: true});
  sync();
  select.hidden = true;
}
export function installUnifiedUI(root) {
  if (!root || installed.has(root)) return;
  installed.add(root);
  root.classList.add('lt-ui');
  decorateProgress(root);
  decorateDictionaryTags(root.querySelector('#dictionaryTag'));
  installLanguageMotion(root);
  installTestSetupUI(root);
}

// React can commit asynchronously after createRoot().render(). Wait for the
// first mounted main, then stop observing; the legacy controllers own its DOM.
export function mountUnifiedUIWhenReady(container) {
  if (!container) return;
  const mount = () => {
    const main = container.querySelector('main');
    if (!main) return false;
    installUnifiedUI(main);
    return true;
  };
  if (mount()) return;
  const observer = new MutationObserver(() => {
    if (mount()) observer.disconnect();
  });
  observer.observe(container, {childList: true, subtree: true});
}
