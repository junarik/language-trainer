// Temporary compatibility layer. Execute classic scripts in their original order.
// This keeps shared state and initialization timing intact during migration.
let loading;

export function loadLegacy() {
  if (!loading) {
    loading = (async () => {
      for (const file of ["script.js", "audio.js", "events.js", "main.js"]) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = new URL(`legacy/${file}`, document.baseURI).href;
          script.async = false;
          script.onload = resolve;
          script.onerror = () => reject(new Error(`Не вдалося завантажити ${file}`));
          document.body.append(script);
        });
      }
    })();
  }
  return loading;
}
