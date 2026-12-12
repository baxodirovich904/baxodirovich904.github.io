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

  // Token yo'q bo'lsa, sahifa ATTO login panelini ochishni so'raydi.
  window.addEventListener("bm-atto-open-login", () => {
    chrome.runtime.sendMessage({ type: "open-atto-login" }, () => {
      void chrome.runtime.lastError;
    });
  });

  // Kengaytma tokenni topgach shu yerga yuboradi.
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "atto-token" && message.token) {
      window.postMessage(
        { source: SOURCE, type: "atto-token", token: message.token },
        window.location.origin,
      );
    }
  });

  // Sahifa yuklanishida ham bir marta urinadi.
  request();
})();
