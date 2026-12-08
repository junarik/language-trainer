// Cross-document handoff: keep the previous rendered page until the new
// language's isolated legacy runtime has actually finished initializing.
const key = 'language-trainer-handoff-v2';
const html = document.documentElement;

export function installLanguageMotion(main) {
  let recoveryTimer;
  let originalInert;
  let pending = false;
  function cancel() {
    clearTimeout(recoveryTimer);
    if (!pending) return;
    pending = false;
    window.ltLanguageNavigationPending = false;
    main.inert = originalInert;
    try { sessionStorage.removeItem(key); } catch {}
  }
  window.ltCancelLanguageSwitch = cancel;
  window.ltNavigateLanguage = target => {
    if (pending || !['de', 'en'].includes(target)) return;
    const url = new URL(location.href);
    // Change the query as well as the hash so this is a document navigation,
    // not a hash-only update or a reload (neither supports cross-page motion).
    url.searchParams.set('lt-lang', target);
    url.hash = target;
    originalInert = main.inert;
    pending = true;
    window.ltLanguageNavigationPending = true;
    main.inert = true;
    try {
      sessionStorage.setItem(key, JSON.stringify({ url: url.href, at: Date.now() }));
    } catch { /* Navigation still works if session storage is disabled. */ }
    recoveryTimer = setTimeout(cancel, 10000);
    try {
      location.replace(url.href);
    } catch (error) {
      cancel();
      throw error;
    }
  };
  window.addEventListener('pageshow', event => { if (event.persisted) cancel(); });

  if (html.dataset.ltLanguageHandoff !== 'waiting') return;
  const status = main.querySelector('#storageStatus');
  const observer = new MutationObserver(ready);
  function ready() {
    if (html.dataset.ltLanguageHandoff !== 'waiting') {
      observer.disconnect();
      return;
    }
    // The legacy controller clears inert only AFTER render(), restoreWorkspace()
    // and renderHistory(); storageStatus.hidden alone would be too early.
    if (!main.inert && status?.hidden) {
      observer.disconnect();
      html.dataset.ltLanguageHandoff = 'ready';
    }
  }
  observer.observe(main, { attributes: true, subtree: true, attributeFilter: ['inert', 'hidden'] });
  observer.observe(html, { attributes: true, attributeFilter: ['data-lt-language-handoff'] });
  ready();
}
