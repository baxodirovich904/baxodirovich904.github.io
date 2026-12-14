// ATTO va bm.dtransport.uz tablarini boshqaradi: ochadi, tekshiradi,
// tokenni bizning sahifaga uzatadi.
let attoTabId = null;
let attoTargetTabId = null;
let bmTabId = null;
let bmTargetTabId = null;

const closeTab = (id) => {
  if (id !== null) {
    chrome.tabs.remove(id);
  }
};

const deliver = (target, type, token) => {
  if (!target || !token) {
    return;
  }
  chrome.tabs.sendMessage(target, { type, token }, () => chrome.runtime.lastError);
};

// Tab mavjud bo'lmasa qayta ochadi.
const openTab = (current, url, set) => {
  if (current !== null) {
    chrome.tabs.get(current, () => {
      if (chrome.runtime.lastError) {
        set(null);
        openTab(null, url, set);
      }
    });
    return;
  }
  chrome.tabs.create({ url, active: false }, (tab) => set(tab.id));
};

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const senderTab = sender.tab && sender.tab.id;

  // ---- ATTO ----
  if (message?.type === "open-atto-check") {
    attoTargetTabId = senderTab;
    openTab(attoTabId, "https://dashboard.atto.uz/", (id) => {
      attoTabId = id;
    });
    respond({ ok: true });
    return false;
  }
  if (message?.type === "atto-token-found") {
    deliver(attoTargetTabId, "atto-token", message.token);
    closeTab(attoTabId);
    attoTabId = null;
    respond({ ok: true });
    return false;
  }
  if (message?.type === "atto-needs-login") {
    if (senderTab) {
      attoTabId = senderTab;
      chrome.tabs.update(senderTab, { active: true });
    }
    respond({ ok: true });
    return false;
  }

  // ---- bm.dtransport.uz ----
  if (message?.type === "open-bm-check") {
    bmTargetTabId = senderTab;
    openTab(bmTabId, "https://bm.dtransport.uz/", (id) => {
      bmTabId = id;
    });
    respond({ ok: true });
    return false;
  }
  if (message?.type === "bm-token-found") {
    deliver(bmTargetTabId, "bm-token", message.token);
    closeTab(bmTabId);
    bmTabId = null;
    respond({ ok: true });
    return false;
  }
  if (message?.type === "bm-needs-login") {
    if (senderTab) {
      bmTabId = senderTab;
      chrome.tabs.update(senderTab, { active: true });
    }
    respond({ ok: true });
    return false;
  }

  return false;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === attoTabId) {
    attoTabId = null;
  }
  if (tabId === bmTabId) {
    bmTabId = null;
  }
});
