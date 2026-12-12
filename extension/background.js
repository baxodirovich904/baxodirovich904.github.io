// ATTO tabini boshqaradi: ochadi, tekshiradi, tokenni bizning sahifaga uzatadi.
let attoTabId = null;
let targetTabId = null;

const closeAttoTab = () => {
  if (attoTabId !== null) {
    const closing = attoTabId;
    attoTabId = null;
    chrome.tabs.remove(closing);
  }
};

const deliver = (token) => {
  if (!targetTabId || !token) {
    return;
  }
  chrome.tabs.sendMessage(
    targetTabId,
    { type: "atto-token", token },
    () => chrome.runtime.lastError,
  );
};

const openAttoTab = () => {
  if (attoTabId !== null) {
    chrome.tabs.get(attoTabId, () => {
      if (chrome.runtime.lastError) {
        attoTabId = null;
        openAttoTab();
      }
    });
    return;
  }
  chrome.tabs.create(
    { url: "https://dashboard.atto.uz/", active: false },
    (tab) => {
      attoTabId = tab.id;
    },
  );
};

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  // Saytimizdagi «Qöllaş» tekshirishni so'raydi.
  if (message?.type === "open-atto-check") {
    targetTabId = sender.tab && sender.tab.id;
    openAttoTab();
    respond({ ok: true });
    return false;
  }

  // ATTO sahifasidagi skript token topdi.
  if (message?.type === "atto-token-found") {
    deliver(message.token);
    closeAttoTab();
    respond({ ok: true });
    return false;
  }

  // ATTO ga kirish kerak: foydalanuvchini shu tabga o'tkazamiz.
  if (message?.type === "atto-needs-login") {
    if (sender.tab && sender.tab.id) {
      attoTabId = sender.tab.id;
      chrome.tabs.update(sender.tab.id, { active: true });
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
});
