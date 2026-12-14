// Bizning saytimizda ishlaydi: sahifa so'raganda ATTO/bm tekshiruvini
// boshlaydi va topilgan tokenni sahifaga uzatadi.
(() => {
  const post = (source, type, token) =>
    window.postMessage({ source, type, token }, window.location.origin);

  // ATTO tekshiruvi.
  window.addEventListener("bm-atto-open-login", () => {
    chrome.runtime.sendMessage({ type: "open-atto-check" }, () => {
      void chrome.runtime.lastError;
    });
  });

  // bm.dtransport.uz (OneID) tekshiruvi.
  window.addEventListener("bm-dtransport-open-login", () => {
    chrome.runtime.sendMessage({ type: "open-bm-check" }, () => {
      void chrome.runtime.lastError;
    });
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "atto-token" && message.token) {
      post("bm-atto-extension", "atto-token", message.token);
    }
    if (message?.type === "bm-token" && message.token) {
      post("bm-dtransport-extension", "bm-token", message.token);
    }
  });
})();
