// ATTO cookie'sidagi tokenni o'qiydi va sahifaga so'rov kelganda qaytaradi.
const readToken = (respond) => {
  chrome.cookies.get({ url: "https://dashboard.atto.uz/", name: "token" }, (cookie) => {
    respond({
      ok: Boolean(cookie && cookie.value),
      token: cookie && cookie.value ? cookie.value : null,
    });
  });
};

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type === "get-atto-token") {
    readToken(respond);
    return true;
  }

  // Saytdagi «Qöllaş» ATTO loginini ochishni so'raydi.
  if (message?.type === "open-atto-login") {
    const target = sender.tab && sender.tab.id;
    if (target) {
      chrome.storage.local.set({ bmTargetTab: target });
    }
    chrome.tabs.create({ url: "https://dashboard.atto.uz/login" });
    respond({ ok: true });
    return false;
  }

  // ATTO panelida kapcha kiritilib, kirish bosilgandan keyin token tekshiriladi.
  if (message?.type === "complete-atto-login") {
    chrome.storage.local.get({ bmTargetTab: null }, (data) => {
      chrome.cookies.get({ url: "https://dashboard.atto.uz/", name: "token" }, (cookie) => {
        if (!cookie || !cookie.value) {
          respond({ ok: false });
          return;
        }
        if (data.bmTargetTab) {
          chrome.tabs.sendMessage(
            data.bmTargetTab,
            { type: "atto-token", token: cookie.value },
            () => chrome.runtime.lastError,
          );
        }
        chrome.storage.local.remove("bmTargetTab");
        respond({ ok: true });
        if (sender.tab && sender.tab.id) {
          chrome.tabs.remove(sender.tab.id);
        }
      });
    });
    return true;
  }

  return false;
});
