// ATTO sahifasida ishlaydi: document.cookie dan tokenni o'qiydi.
// Login qilinmagan bo'lsa, foydalanuvchi shu tabda kirishi uchun xabar yuboradi.
(() => {
  if (window.top !== window) {
    return;
  }

  let finished = false;
  let loginRequested = false;

  const readToken = () => {
    const match = document.cookie.match(/(?:^|;\s*)token=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  };

  const isLoginPage = () =>
    Boolean(document.querySelector("input[type=password]")) ||
    /\/login/.test(location.pathname);

  const check = () => {
    if (finished) {
      return;
    }
    const token = readToken();
    if (token && !isLoginPage()) {
      finished = true;
      chrome.runtime.sendMessage({ type: "atto-token-found", token }, () => {
        void chrome.runtime.lastError;
      });
      return;
    }
    if (isLoginPage() && !loginRequested) {
      loginRequested = true;
      chrome.runtime.sendMessage({ type: "atto-needs-login" }, () => {
        void chrome.runtime.lastError;
      });
    }
  };

  // Sahifa yuklanganda va keyin har sekundda tekshiradi (login tugagach
  // token paydo bo'ladi yoki sahifa o'zgaradi).
  check();
  const timer = window.setInterval(() => {
    if (finished) {
      window.clearInterval(timer);
      return;
    }
    check();
  }, 1000);
})();
