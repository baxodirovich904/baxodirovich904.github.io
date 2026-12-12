// ATTO cookie'sidagi tokenni o'qiydi va sahifaga so'rov kelganda qaytaradi.
const readToken = (respond) => {
  chrome.cookies.get({ url: "https://dashboard.atto.uz/", name: "token" }, (cookie) => {
    respond({
      ok: Boolean(cookie && cookie.value),
      token: cookie && cookie.value ? cookie.value : null,
    });
  });
};

let attoTabId = null;

// ATTO tabi ochilganda/yangilanganda tokenni tekshiradi: topilsa, uni
// bizning sahifaga yuborib, ATTO tabini yopadi.
const finishIfLoggedIn = (tabId) => {
  if (tabId !== attoTabId) {
    return;
  }
  chrome.cookies.get({ url: "https://dashboard.atto.uz/", name: "token" }, (cookie) => {
    if (!cookie || !cookie.value) {
      return;
    }
    chrome.storage.local.get({ bmTargetTab: null }, (data) => {
      if (data.bmTargetTab) {
        chrome.tabs.sendMessage(
          data.bmTargetTab,
          { type: "atto-token", token: cookie.value },
          () => chrome.runtime.lastError,
        );
      }
      chrome.storage.local.remove("bmTargetTab");
      const closing = attoTabId;
      attoTabId = null;
      chrome.tabs.remove(closing);
    });
  });
};

chrome.tabs.onUpdated.addListener((tabId) => finishIfLoggedIn(tabId));
chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === attoTabId) {
    attoTabId = null;
  }
});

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
    const open = (tabId) => {
      attoTabId = tabId;
      chrome.tabs.update(tabId, { active: true }, () => {
        void chrome.runtime.lastError;
        // Allaqachon kirilgan bo'lsa, darhol yakunlanadi.
        finishIfLoggedIn(tabId);
      });
    };
    if (attoTabId !== null) {
      open(attoTabId);
    } else {
      chrome.tabs.create({ url: "https://dashboard.atto.uz/login" }, (created) => {
        open(created.id);
      });
    }
    respond({ ok: true });
    return false;
  }

  return false;
});
