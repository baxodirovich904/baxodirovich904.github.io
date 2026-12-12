// Sayt sahifasida ishlaydi: tokenni background'dan so'rab, sahifaga uzatadi.
(() => {
  const SOURCE = "bm-atto-extension";

  const request = () => {
    chrome.runtime.sendMessage({ type: "get-atto-token" }, (response) => {
      if (chrome.runtime.lastError) {
        return;
      }
      if (response && response.ok && response.token) {
        window.postMessage(
          { source: SOURCE, type: "atto-token", token: response.token },
          window.location.origin,
        );
      }
    });
  };

  // Sahifa kerak bo'lganda so'raydi (masalan, bo'lim ochilganda).
  window.addEventListener("bm-atto-request", request);
  // Sahifa yuklanishida ham bir marta urinadi.
  request();
})();
