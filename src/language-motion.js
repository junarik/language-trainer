// A presentation-only handoff across the legacy full document reload.
const key = 'language-trainer-motion-v1';
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const html = document.documentElement;
try {
  const marker = JSON.parse(sessionStorage.getItem(key) || 'null');
  sessionStorage.removeItem(key);
  const age = Date.now() - marker?.at;
  if (marker && ['de', 'en'].includes(marker.target) && age >= 0 && age < 15000 &&
      location.hash.toLowerCase() === `#${marker.target}` && !reduced()) {
    html.dataset.ltLanguageArrival = marker.target;
  }
} catch { /* Storage restrictions must not prevent startup. */ }

export function installLanguageMotion(main) {
  let recoveryTimer;
  let originalInert;
  function cancel() {
    clearTimeout(recoveryTimer);
    if (!main.hasAttribute('data-lt-switch-to')) return;
    delete main.dataset.ltSwitchTo;
    if (originalInert !== undefined) main.inert = originalInert;
    originalInert = undefined;
    try { sessionStorage.removeItem(key); } catch {}
  }
  window.ltCancelLanguageSwitch = cancel;
  window.ltAnimateLanguageSwitch = async target => {
    if (reduced() || !['de', 'en'].includes(target)) return;
    try {
      sessionStorage.setItem(key, JSON.stringify({ target, at: Date.now() }));
    } catch { /* Outgoing animation still works without sessionStorage. */ }
    originalInert = main.inert;
    main.inert = true;
    main.dataset.ltSwitchTo = target;
    // Unlock if the browser blocks or cancels navigation.
    recoveryTimer = setTimeout(cancel, 2500);
    await new Promise(resolve => setTimeout(resolve, 245));
  };
  window.addEventListener('pageshow', event => { if (event.persisted) cancel(); });

  if (!html.dataset.ltLanguageArrival) return;
  const status = main.querySelector('#storageStatus');
  let fallback;
  let observer;
  function reveal() {
    observer?.disconnect();
    clearTimeout(fallback);
    if (!html.dataset.ltLanguageArrival) return;
    delete html.dataset.ltLanguageArrival;
    if (reduced()) return;
    main.classList.add('lt-language-enter');
    // Remove animation styles when complete so layout and later transitions
    // behave normally (including sticky and fixed-position descendants).
    setTimeout(() => main.classList.remove('lt-language-enter'), 400);
  }
  function ready() {
    if (!main.inert && (!status || status.hidden)) reveal();
  }
  observer = new MutationObserver(ready);
  observer.observe(main, { attributes: true, subtree: true, attributeFilter: ['inert', 'hidden'] });
  // Fail open on slow or failed initialization; the existing loading/error
  // status remains visible and the app still controls whether input is allowed.
  fallback = setTimeout(reveal, 1200);
  ready();
}
