// ATTO login sahifasida kapcha paneli: kapcha kattalashtirib ko'rsatiladi,
// kiritilgan qiymat sahifadagi maydonga qo'yiladi va «Kirish» bosiladi.
(() => {
  if (window.top !== window || !/\/login/.test(location.pathname)) {
    return;
  }

  const findCaptchaInput = () =>
    [...document.querySelectorAll("input")].find(
      (input) =>
        /apcha|капча|captcha/i.test(
          `${input.placeholder} ${input.name} ${input.id} ${input.className}`,
        ),
    ) ||
    [...document.querySelectorAll("form input[type='text'], form input:not([type])")]
      .filter((input) => input.type !== "password" && !/login|user|name/i.test(input.placeholder))
      .pop();

  const findCaptchaImage = () =>
    [...document.querySelectorAll("img, canvas")].find(
      (el) =>
        /captcha|капча/i.test(el.getAttribute("src") || "") ||
        (el.closest("form") &&
          !/logo/i.test(el.getAttribute("alt") || "") &&
          el.tagName === "IMG"),
    );

  const findSubmit = () =>
    [...document.querySelectorAll("button[type='submit'], button")].find((button) =>
      /kirish|войти|login|sign in/i.test(button.textContent || ""),
    );

  const fill = (input, value) => {
    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    ).set;
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const panel = document.createElement("div");
  panel.style.cssText = [
    "position:fixed", "right:16px", "bottom:16px", "z-index:2147483647",
    "width:300px", "padding:12px", "border-radius:16px",
    "background:rgba(8,12,18,0.96)", "color:#fff",
    "box-shadow:0 20px 60px rgba(0,0,0,0.6)",
    "font:12px/1.4 system-ui,sans-serif", "backdrop-filter:blur(8px)",
  ].join(";");
  panel.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
      <strong style="font-size:12px">ATTO kirish</strong>
      <button data-close style="background:none;border:0;color:#aaa;cursor:pointer;font-size:14px">✕</button>
    </div>
    <div data-shot style="display:grid;place-items:center;min-height:54px;margin-bottom:8px;border-radius:10px;background:#fff"></div>
    <div style="display:flex;gap:6px">
      <input data-code placeholder="Kapchani kiriting" style="flex:1;min-width:0;padding:8px;border-radius:8px;border:1px solid #333;background:#111;color:#fff" />
      <button data-go style="padding:8px 12px;border-radius:8px;border:0;background:#2a6df4;color:#fff;cursor:pointer">Kirish</button>
    </div>
    <button data-reload style="margin-top:8px;background:none;border:0;color:#8ab4ff;cursor:pointer;font-size:11px">Kapchani yangilash</button>
    <div data-msg style="margin-top:6px;color:#fbbf24;font-size:11px"></div>
  `;
  document.body.appendChild(panel);

  const shot = panel.querySelector("[data-shot]");
  const code = panel.querySelector("[data-code]");
  const msg = panel.querySelector("[data-msg]");

  const refreshImage = () => {
    const source = findCaptchaImage();
    shot.replaceChildren();
    if (source) {
      const clone =
        source.tagName === "CANVAS"
          ? (() => {
              const img = new Image();
              img.src = source.toDataURL();
              return img;
            })()
          : source.cloneNode(true);
      clone.style.cssText = "max-width:100%;max-height:80px;image-rendering:auto";
      shot.appendChild(clone);
    } else {
      shot.textContent = "Kapcha topilmadi";
      shot.style.color = "#333";
    }
  };

  panel.querySelector("[data-close]").addEventListener("click", () => panel.remove());
  panel.querySelector("[data-reload]").addEventListener("click", () => {
    const reload = [...document.querySelectorAll("button")].find(
      (button) => /reload/i.test(button.textContent || button.className),
    );
    if (reload) reload.click();
    window.setTimeout(refreshImage, 900);
  });
  panel.querySelector("[data-go]").addEventListener("click", () => {
    const input = findCaptchaInput();
    if (!input) {
      msg.textContent = "Kapcha maydoni topilmadi";
      return;
    }
    fill(input, code.value.trim());
    const submit = findSubmit();
    if (submit) {
      msg.textContent = "Kirish...";
      submit.click();
      let tries = 0;
      const timer = window.setInterval(() => {
        tries += 1;
        chrome.runtime.sendMessage({ type: "complete-atto-login" }, (response) => {
          void chrome.runtime.lastError;
          if (response && response.ok) {
            window.clearInterval(timer);
          } else if (tries > 15) {
            window.clearInterval(timer);
            msg.textContent = "Kirilmadi. Kapchani qayta kiriting.";
            refreshImage();
          }
        });
      }, 1000);
    } else {
      msg.textContent = "Kirish tugmasi topilmadi";
    }
  });

  window.setTimeout(refreshImage, 800);
})();
