/* global chrome */
// UPI Rakshak - content script that shows a compact result panel.
// The panel is isolated in a shadow DOM so the host page styles cannot break it,
// and all text is inserted with textContent to avoid HTML injection.
(() => {
  const HOST_ID = "upi-rakshak-extension-panel";
  const LEVEL_COLORS = {
    low: { bg: "#ecfdf5", border: "#a7e3c9", text: "#0b7a55" },
    caution: { bg: "#fff8e8", border: "#f4d28c", text: "#a15c07" },
    suspicious: { bg: "#fff4ec", border: "#f7c3a4", text: "#b93f0c" },
    high: { bg: "#fef3f2", border: "#f4b5ae", text: "#b42318" },
  };

  function el(tag, styles, text) {
    const node = document.createElement(tag);
    if (styles) Object.assign(node.style, styles);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function closePanel() {
    const existing = document.getElementById(HOST_ID);
    if (existing) existing.remove();
  }

  function renderPanel(payload) {
    closePanel();

    const host = document.createElement("div");
    host.id = HOST_ID;
    host.style.position = "fixed";
    host.style.zIndex = "2147483647";
    host.style.inset = "auto";
    const shadow = host.attachShadow({ mode: "closed" });

    const levels = LEVEL_COLORS[payload.level] || LEVEL_COLORS.caution;
    const wrap = el("div", {
      position: "fixed",
      right: "12px",
      bottom: "12px",
      width: "min(380px, calc(100vw - 24px))",
      maxHeight: "calc(100vh - 24px)",
      overflowY: "auto",
      background: "#ffffff",
      color: "#142033",
      border: "1px solid #e2e8f0",
      borderRadius: "16px",
      boxShadow: "0 18px 50px rgba(11, 31, 58, 0.28)",
      fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
      fontSize: "14px",
      lineHeight: "1.5",
      textAlign: "left",
    });
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-label", "UPI Rakshak result");
    wrap.setAttribute("aria-modal", "false");
    wrap.tabIndex = -1;

    const header = el("div", {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "8px",
      padding: "12px 14px",
      borderBottom: "1px solid #e2e8f0",
      background: "#0b1f3a",
      color: "#ffffff",
      borderRadius: "16px 16px 0 0",
    });
    header.appendChild(
      el("strong", { fontSize: "14px", letterSpacing: "0.04em" }, "UPI RAKSHAK"),
    );
    const closeButton = el(
      "button",
      {
        minWidth: "32px",
        minHeight: "32px",
        border: "1px solid rgba(255,255,255,0.4)",
        borderRadius: "8px",
        background: "transparent",
        color: "#ffffff",
        fontSize: "18px",
        lineHeight: "1",
        cursor: "pointer",
      },
      "×",
    );
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", "Close UPI Rakshak result");
    closeButton.addEventListener("click", closePanel);
    header.appendChild(closeButton);
    wrap.appendChild(header);

    const body = el("div", { padding: "14px", display: "grid", gap: "10px" });

    const scoreRow = el("div", {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "10px",
    });
    const scoreBlock = el("div", {});
    scoreBlock.appendChild(
      el("div", { fontSize: "11px", fontWeight: "700", color: "#5a677a", letterSpacing: "0.08em" }, "RISK SCORE"),
    );
    const scoreLine = el("div", { display: "flex", alignItems: "baseline", gap: "4px" });
    scoreLine.appendChild(
      el("span", { fontSize: "30px", fontWeight: "800", color: "#0b1f3a", lineHeight: "1.1" }, String(payload.score)),
    );
    scoreLine.appendChild(el("span", { fontSize: "13px", color: "#5a677a" }, "/ 100"));
    scoreBlock.appendChild(scoreLine);
    scoreRow.appendChild(scoreBlock);

    const levelBadge = el(
      "span",
      {
        display: "inline-block",
        padding: "5px 10px",
        borderRadius: "999px",
        border: `1px solid ${levels.border}`,
        background: levels.bg,
        color: levels.text,
        fontSize: "13px",
        fontWeight: "700",
        whiteSpace: "nowrap",
      },
      payload.levelLabel,
    );
    scoreRow.appendChild(levelBadge);
    body.appendChild(scoreRow);

    if (payload.category) {
      body.appendChild(
        el("div", { fontSize: "13px", color: "#5a677a" }, `Category: ${payload.category}`),
      );
    }
    if (payload.summary) {
      body.appendChild(el("p", { margin: "0", fontSize: "13px", color: "#334155" }, payload.summary));
    }

    const flagsTitle = el(
      "div",
      { fontSize: "12px", fontWeight: "700", color: "#5a677a", letterSpacing: "0.05em" },
      "DETECTED RED FLAGS",
    );
    body.appendChild(flagsTitle);

    if (!payload.flags || payload.flags.length === 0) {
      body.appendChild(
        el(
          "p",
          { margin: "0", fontSize: "13px", color: "#475569" },
          "No known scam patterns were found. This does not prove the message is safe.",
        ),
      );
    } else {
      const list = el("ul", { margin: "0", padding: "0", listStyle: "none", display: "grid", gap: "6px" });
      payload.flags.slice(0, 6).forEach((flag) => {
        const item = el("li", {
          display: "flex",
          justifyContent: "space-between",
          gap: "8px",
          padding: "7px 9px",
          borderRadius: "8px",
          background: "#f8fafc",
          border: "1px solid #e2e8f0",
          fontSize: "13px",
        });
        item.appendChild(el("span", { color: "#1e293b" }, flag.title));
        item.appendChild(el("span", { fontWeight: "700", color: "#0b1f3a", whiteSpace: "nowrap" }, `+${flag.points}`));
        list.appendChild(item);
      });
      body.appendChild(list);
      if (payload.flags.length > 6) {
        body.appendChild(
          el("div", { fontSize: "12px", color: "#5a677a" }, `+${payload.flags.length - 6} more in the full analysis`),
        );
      }
    }

    if (payload.actions && payload.actions.length > 0) {
      body.appendChild(
        el("div", { fontSize: "12px", fontWeight: "700", color: "#5a677a", letterSpacing: "0.05em" }, "RECOMMENDED ACTION"),
      );
      const actionBox = el(
        "div",
        {
          padding: "9px 10px",
          borderRadius: "8px",
          background: "#f2f6fb",
          border: "1px solid #c6d8ee",
          fontSize: "13px",
          color: "#0b1f3a",
        },
        payload.actions[0],
      );
      body.appendChild(actionBox);
    }

    const actionsRow = el("div", { display: "grid", gap: "8px", marginTop: "2px" });
    const openButton = el(
      "button",
      {
        minHeight: "44px",
        padding: "10px 14px",
        borderRadius: "10px",
        border: "1px solid #0b1f3a",
        background: "#0b1f3a",
        color: "#ffffff",
        fontSize: "14px",
        fontWeight: "700",
        cursor: "pointer",
      },
      "Open full analysis",
    );
    openButton.type = "button";
    openButton.addEventListener("click", () => {
      chrome.runtime.sendMessage({ type: "RAKSHAK_OPEN_FULL", text: payload.text });
    });
    actionsRow.appendChild(openButton);
    body.appendChild(actionsRow);

    body.appendChild(
      el(
        "div",
        { fontSize: "11px", color: "#64748b" },
        "Rule-based check only. A low score does not guarantee safety.",
      ),
    );

    wrap.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closePanel();
    });

    wrap.appendChild(body);
    shadow.appendChild(wrap);
    (document.body || document.documentElement).appendChild(host);
    wrap.focus();
  }

  if (!globalThis.__rakshakListenerAdded) {
    globalThis.__rakshakListenerAdded = true;
    chrome.runtime.onMessage.addListener((message) => {
      if (message && message.type === "RAKSHAK_SHOW_RESULT" && message.payload) {
        renderPanel(message.payload);
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closePanel();
    });
  }
})();
