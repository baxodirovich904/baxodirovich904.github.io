// ATTO va bm.dtransport.uz tablarini boshqaradi: ochadi, tekshiradi,
// tokenni bizning sahifaga uzatadi.
let attoTabId = null;
let attoTargetTabId = null;
const bmTabs = new Set();
const bmTargets = new Set();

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
  // Bir vaqtda bir necha bo'lim so'rasa ham faqat BITTA tab ochiladi va
  // token topilgach hamma so'ragan bo'limga uzatilib, tab(lar) yopiladi.
  if (message?.type === "open-bm-check") {
    if (senderTab) {
      bmTargets.add(senderTab);
    }
    if (bmTabs.size === 0) {
      chrome.tabs.create({ url: "https://bm.dtransport.uz/", active: false }, (tab) => {
        bmTabs.add(tab.id);
      });
    }
    respond({ ok: true });
    return false;
  }
  if (message?.type === "bm-token-found") {
    bmTargets.forEach((target) => deliver(target, "bm-token", message.token));
    bmTargets.clear();
    bmTabs.forEach((tabId) => closeTab(tabId));
    bmTabs.clear();
    respond({ ok: true });
    return false;
  }
  if (message?.type === "bm-needs-login") {
    if (senderTab) {
      bmTabs.add(senderTab);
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
  bmTabs.delete(tabId);
});
