// ATTO sahifasida ishlaydi: document.cookie dan tokenni o'qib, uni API da
// tekshiradi. Token eskirgan bo'lsa (sessiya tugagan bo'lsa) login oynasini
// ko'rsatish uchun foydalanuvchini shu tabga o'tkazishni so'raydi.
(() => {
  if (window.top !== window) {
    return;
  }

  let delivered = false;
  let loginRequested = false;
  let lastChecked = null;

  const readToken = () => {
    const match = document.cookie.match(/(?:^|;\s*)token=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  };

  const isLoginPage = () =>
    Boolean(document.querySelector("input[type=password]")) ||
    /\/login/.test(location.pathname);

  const send = (message) =>
    chrome.runtime.sendMessage(message, () => {
      void chrome.runtime.lastError;
    });

  // Cookie bor bo'lsa ham sessiya tugagan bo'lishi mumkin: API dan tekshiramiz.
  const verifyToken = async (token) => {
    try {
      const response = await fetch(
        "https://adminpanel.atto.uz/v1.0/operator/profile",
        {
          headers: { token, language: "uz", Accept: "application/json" },
        },
      );
      return response.ok;
    } catch {
      // Tarmoq xatosi bo'lsa tokenni ayblamaymiz.
      return true;
    }
  };

  const check = async () => {
    if (delivered) {
      return;
    }
    const token = readToken();
    if (isLoginPage() || !token) {
      if (isLoginPage() && !loginRequested) {
        loginRequested = true;
        send({ type: "atto-needs-login" });
      }
      return;
    }
    if (token === lastChecked) {
      return;
    }
    lastChecked = token;
    if (await verifyToken(token)) {
      delivered = true;
      send({ type: "atto-token-found", token });
    } else if (!loginRequested) {
      loginRequested = true;
      send({ type: "atto-needs-login" });
    }
  };

  // SPA login sahifasiga o'tishi uchun biroz kutamiz, keyin har sekundda tekshiramiz.
  window.setTimeout(() => {
    void check();
    window.setInterval(() => void check(), 1000);
  }, 800);
})();
