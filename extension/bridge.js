// Bizning saytimizda ishlaydi: sahifa so'raganda ATTO tekshiruvini boshlaydi
// va topilgan tokenni sahifaga uzatadi.
(() => {
  const SOURCE = "bm-atto-extension";

  // Sahifa «Qöllaş» bosilganda shu hodisani yuboradi.
  window.addEventListener("bm-atto-open-login", () => {
    chrome.runtime.sendMessage({ type: "open-atto-check" }, () => {
      void chrome.runtime.lastError;
    });
  });

  // Background ATTO dan token olgach shu yerga yuboradi.
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "atto-token" && message.token) {
      window.postMessage(
        { source: SOURCE, type: "atto-token", token: message.token },
        window.location.origin,
      );
    }
  });
})();
