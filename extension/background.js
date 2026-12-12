// ATTO cookie'sidagi tokenni o'qiydi va sahifaga so'rov kelganda qaytaradi.
chrome.runtime.onMessage.addListener((message, _sender, respond) => {
  if (message?.type !== "get-atto-token") {
    return false;
  }
  chrome.cookies.get({ url: "https://dashboard.atto.uz/", name: "token" }, (cookie) => {
    if (chrome.runtime.lastError) {
      respond({ ok: false, token: null });
      return;
    }
    respond({
      ok: Boolean(cookie && cookie.value),
      token: cookie && cookie.value ? cookie.value : null,
    });
  });
  // Javob asinxron bo'lgani uchun kanalni ochiq qoldiramiz.
  return true;
});
