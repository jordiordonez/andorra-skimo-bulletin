let libraryPromise;
export function loadLeaflet() {
  if (libraryPromise) return libraryPromise;
  libraryPromise = new Promise((resolve, reject) => {
    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css";
    style.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
    style.crossOrigin = "";
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js";
    script.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";
    script.crossOrigin = "";
    let scriptReady = false,
      styleReady = false;
    const finish = () => {
      if (scriptReady && styleReady) {
        clearTimeout(timer);
        resolve(window.L);
      }
    };
    const fail = () => {
      clearTimeout(timer);
      style.remove();
      script.remove();
      libraryPromise = null;
      reject(new Error("No s’ha pogut carregar el mapa."));
    };
    const timer = setTimeout(fail, 15000);
    style.onload = () => {
      styleReady = true;
      finish();
    };
    script.onload = () => {
      scriptReady = true;
      finish();
    };
    style.onerror = fail;
    script.onerror = fail;
    document.head.append(style, script);
  });
  return libraryPromise;
}
