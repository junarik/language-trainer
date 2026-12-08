// Presentation only: keep native controls and all legacy event handlers intact.
const mounted = new WeakSet();
const make = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
};
function button(cls, text) {
  const el = make('button', cls, text);
  el.type = 'button';
  return el;
}
function renameLabel(input, text) {
  const label = input.closest('label');
  // Retain the original checkbox, with its listeners and current value.
  if (label) for (const n of [...label.childNodes]) {
    if (n.nodeType === Node.TEXT_NODE) n.remove();
  }
  if (label) label.append(document.createTextNode(' ' + text));
  return label;
}
// Keep the help button separate from the label: opening help must never toggle
// the setting, and help remains usable when its checkbox is disabled.
function addModeHelp(input, title, description) {
  const label = input.closest('label');
  const row = make('div', 'lt-test-mode-heading');
  const trigger = button('lt-test-help-button', 'i');
  const tooltip = make('div', 'lt-test-help-tooltip');
  tooltip.id = `${input.id}-mode-help`;
  tooltip.setAttribute('role', 'tooltip');
  tooltip.append(make('strong', 'lt-test-help-title', title), make('p', '', description));
  tooltip.hidden = true;
  trigger.setAttribute('aria-label', `Інформація: ${title}`);
  trigger.setAttribute('aria-describedby', tooltip.id);
  label.before(row);
  row.append(label, trigger, tooltip);
  let pinned = false;
  function show() {
    if (!tooltip.hidden) return;
    tooltip.hidden = false;
    row.removeAttribute('data-help-above');
    const bounds = tooltip.getBoundingClientRect();
    if (bounds.bottom > document.documentElement.clientHeight &&
        row.getBoundingClientRect().top >= bounds.height) {
      row.setAttribute('data-help-above', '');
    }
  }
  function hide() {
    pinned = false;
    tooltip.hidden = true;
  }
  trigger.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') show();
  });
  row.addEventListener('pointerleave', () => {
    if (!pinned && document.activeElement !== trigger) hide();
  });
  trigger.addEventListener('focus', show);
  trigger.addEventListener('blur', hide);
  trigger.addEventListener('click', () => {
    if (pinned) hide();
    else { pinned = true; show(); }
  });
  document.addEventListener('pointerdown', event => {
    if (!row.contains(event.target)) hide();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !tooltip.hidden) hide();
  });
}
function decorateDifficulty(setup) {
  const typed = setup.querySelector('#typedEnabled');
  const rate = setup.querySelector('#typedRate');
  const auto = setup.querySelector('#autoHard');
  const adaptive = setup.querySelector('#adaptiveDifficulty');
  const delay = setup.querySelector('#recallDelay');
  if (!typed || !rate || !auto || !adaptive || !delay) return;
  const block = typed.closest('.setting-block');
  const options = typed.closest('.difficulty-options');
  const card = typed.closest('.lt-typed-settings');
  const rateLabel = rate.closest('label');
  const delayRow = options.querySelector('.delay-row');
  if (!block || !options || !card || !rateLabel || !delayRow) return;
  block.classList.add('lt-test-difficulty');
  block.querySelector('h3').textContent = 'Режим відповіді';
  const autoLabel = renameLabel(auto, 'Автоматичне ускладнення');
  renameLabel(adaptive, 'Адаптивна складність');
  renameLabel(delay, 'Затримка показу варіантів');
  const autoHint = options.querySelector('#autoHardHint');
  const adaptiveHint = options.querySelector('#adaptiveHint');
  // Group each control and its availability message in a compact card.
  const autoCard = make('div', 'lt-test-mode');
  autoLabel.before(autoCard);
  autoCard.append(autoLabel, autoHint);
  const adaptiveLabel = adaptive.closest('label');
  const adaptiveCard = make('div', 'lt-test-mode');
  adaptiveLabel.before(adaptiveCard);
  adaptiveCard.append(adaptiveLabel, adaptiveHint);
  const delayLabel = delay.closest('label');
  const delayCard = make('div', 'lt-test-mode');
  delayLabel.before(delayCard);
  delayCard.append(delayLabel, delayRow);
  // Place writing first, then the mutually exclusive automatic mode.
  options.prepend(card);
  card.classList.add('lt-test-mode');
  addModeHelp(typed, 'Письмове пригадування',
    'Вписуй слово без готових варіантів. 25% — приблизно кожне четверте завдання письмове, решта — звичайний вибір; 100% — усі письмові. Автоматичне ускладнення вимикається.');
  addModeHelp(auto, 'Автоматичне ускладнення',
    'Частину завдань замінює на вибір серед схожих за написанням слів або складання відповіді з частин. Недоступне, коли ввімкнено письмове пригадування.');
  addModeHelp(adaptive, 'Адаптивна складність',
    'Враховує історію відповідей: після двох останніх правильних відповідей надає перевагу складним типам запитань, інакше — легким. Потрібно обрати легкі й складні типи.');
  addModeHelp(delay, 'Затримка показу варіантів',
    'Спочатку видно лише запитання. Варіанти або частини слова з’являться через заданий час, але їх можна відкрити раніше. На письмові завдання затримка не поширюється.');
  for (const p of [...card.querySelectorAll('.hint'), ...options.querySelectorAll(':scope > .hint')]) p.hidden = true;
  const segments = make('div', 'lt-test-segments');
  segments.setAttribute('role', 'group');
  segments.setAttribute('aria-label', 'Частка письмових завдань');
  const rateButtons = [['25', '25% · Мікс'], ['100', '100% · Лише письмово']].map(([value, title]) => {
    const b = button('lt-test-segment', title);
    b.addEventListener('click', () => {
      if (!typed.checked || rate.disabled || rate.value === value) return;
      rate.value = value;
      rate.dispatchEvent(new Event('change', {bubbles: true}));
      sync();
    });
    segments.append(b);
    return [value, b];
  });
  rateLabel.after(segments);
  rateLabel.hidden = true;
  function sync() {
    segments.hidden = !typed.checked;
    delayRow.hidden = !delay.checked;
    for (const [value, b] of rateButtons) {
      if (b.disabled !== rate.disabled) b.disabled = rate.disabled;
      b.setAttribute('aria-pressed', String(rate.value === value));
    }
  }
  options.addEventListener('change', sync);
  // Legacy restore/reset can change checked/value as properties without events.
  // Its availability sync writes disabled/hint DOM, which triggers this observer.
  new MutationObserver(sync).observe(options, {
    subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ['disabled', 'checked', 'value']
  });
  sync();
}
function decorateTags(setup) {
  const tags = setup.querySelector('#tagFilters');
  if (!tags) return;
  const block = tags.closest('.setting-block');
  if (!block) return;
  block.classList.add('lt-test-tags');
  const toolbar = make('div', 'lt-test-tag-toolbar');
  const search = make('input', 'lt-test-tag-search');
  search.type = 'search';
  search.placeholder = 'Знайти тег…';
  search.setAttribute('aria-label', 'Пошук тегів для тесту');
  search.autocomplete = 'off';
  const status = make('span', 'lt-test-tag-status');
  status.setAttribute('role', 'status');
  toolbar.append(search, status);
  tags.before(toolbar);
  const empty = make('p', 'lt-test-tag-empty', 'Тегів не знайдено');
  empty.hidden = true;
  tags.after(empty);
  const more = button('lt-test-tag-more', '…');
  more.setAttribute('aria-controls', 'tagFilters');
  let expanded = false;
  let pending = false;
  let lastWidth = -1;
  const ranks = new Map();
  const normalize = value => value.normalize('NFC').toLocaleLowerCase().trim();
  const items = () => [...tags.querySelectorAll(':scope > label')].filter(l => l.querySelector('input[type="checkbox"]'));
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; layout(); });
  }
  function layout() {
    const labels = items();
    const query = normalize(search.value);
    const selected = labels.filter(l => l.querySelector('input').checked).length;
    status.textContent = selected ? `Обрано: ${selected} / ${labels.length}` : 'Усі слова';
    for (const l of labels) {
      const value = l.querySelector('input').value;
      if (!ranks.has(value)) ranks.set(value, Math.random());
      l.hidden = !!query && !normalize(value).includes(query);
    }
    const matches = labels.filter(l => !l.hidden);
    empty.hidden = !query || matches.length > 0;
    if (more.parentNode !== tags) tags.append(more);
    more.hidden = true;
    if (!tags.getClientRects().length || tags.clientWidth === 0) return;
    // Use actual flex row geometry; no fixed tag counts or viewport assumptions.
    const rowTops = nodes => [...new Set(nodes.map(l => Math.round(l.getBoundingClientRect().top)))].sort((a,b) => a-b);
    if (!query && rowTops(matches).length > 2) {
      // Random once per tag per page. Never reshuffle on selection or resize.
      // DOM order also determines keyboard focus order.
      const order = [...labels].sort((a,b) => ranks.get(a.querySelector('input').value) - ranks.get(b.querySelector('input').value));
      if (order.some((l,i) => l !== labels[i])) for (const l of order) tags.insertBefore(l, more);
      const tops = rowTops(order);
      if (tops.length <= 2) {
        more.setAttribute('aria-expanded', 'false');
        return;
      }
      if (expanded) {
        more.hidden = false;
        more.textContent = 'Згорнути';
      } else {
        const cutoff = tops[1];
        const overflow = order.filter(l => Math.round(l.getBoundingClientRect().top) > cutoff);
        for (const l of overflow) l.hidden = true;
        more.hidden = false;
        const updateMore = () => {
          const count = order.filter(l => l.hidden).length;
          more.textContent = `… +${count}`;
          more.setAttribute('aria-label', `Показати ще ${count} тегів`);
        };
        updateMore();
        // Reserve room for the disclosure on row two, not a third row.
        while (rowTops([...order.filter(l => !l.hidden), more]).length > 2) {
          const last = order.filter(l => !l.hidden).at(-1);
          if (!last) break;
          last.hidden = true;
          updateMore();
        }
      }
    }
    more.setAttribute('aria-expanded', String(expanded && !query));
    if (expanded) more.setAttribute('aria-label', 'Згорнути список тегів');
  }
  more.addEventListener('click', () => { expanded = !expanded; layout(); if (more.hidden) search.focus(); });
  search.addEventListener('input', layout);
  tags.addEventListener('change', schedule);
  for (const id of ['clearTestTags', 'allTestTags']) setup.querySelector('#' + id)?.addEventListener('click', schedule);
  // Legacy rebuilds tag labels in place; hidden inputs must still participate in filtering.
  new MutationObserver(records => {
    if (records.some(r => r.target === tags)) schedule();
  }).observe(tags, {childList: true});
  new ResizeObserver(() => {
    if (tags.clientWidth !== lastWidth) { lastWidth = tags.clientWidth; schedule(); }
  }).observe(tags);
  schedule();
}
export function installTestSetupUI(root) {
  const setup = root.querySelector('#testSetup');
  if (!setup || mounted.has(setup)) return;
  mounted.add(setup);
  decorateDifficulty(setup);
  decorateTags(setup);
}
