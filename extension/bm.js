// bm.dtransport.uz sahifasida ishlaydi: OneID tokenini localStorage dan o'qib,
// uni API da tekshiradi va bizning saytga uzatish uchun background'ga xabar beradi.
(() => {
  if (window.top !== window) {
    return;
  }

  let delivered = false;
  let loginRequested = false;
  let lastChecked = null;

  const readToken = () => {
    try {
      return window.localStorage.getItem("access_token");
    } catch {
      return null;
    }
  };

  const isLoginPage = () =>
    Boolean(document.querySelector("input[type=password]")) ||
    /sign-in|\/login|\/auth/i.test(location.pathname);

  const send = (message) =>
    chrome.runtime.sendMessage(message, () => {
      void chrome.runtime.lastError;
    });

  const verifyToken = async (token) => {
    try {
      const response = await fetch(
        "https://bmapi.dtransport.uz/user-management/api/v1/user-profile/account-authorities",
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        },
      );
      return response.ok;
    } catch {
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
        send({ type: "bm-needs-login" });
      }
      return;
    }
    if (token === lastChecked) {
      return;
    }
    lastChecked = token;
    if (await verifyToken(token)) {
      delivered = true;
      send({ type: "bm-token-found", token });
    } else if (!loginRequested) {
      loginRequested = true;
      send({ type: "bm-needs-login" });
    }
  };

  window.setTimeout(() => {
    void check();
    window.setInterval(() => void check(), 1000);
  }, 800);
})();
