/* global RakshakEngine */
// UPI Rakshak browser extension - background service worker (Manifest V3).
// Analysis runs locally with the bundled engine. No browsing data is collected.
importScripts("rakshak-engine.js");

const DEFAULT_WEB_URL = "http://127.0.0.1:8787";
const MENU_ID = "rakshak-check-selection";
const MAX_TEXT_LENGTH = 2000;

function createMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: "Check with UPI Rakshak",
      contexts: ["selection"],
    });
  });
}

chrome.runtime.onInstalled.addListener(createMenu);

async function getWebBase() {
  try {
    const stored = await chrome.storage.sync.get({ webBaseUrl: DEFAULT_WEB_URL });
    const value = String(stored.webBaseUrl || DEFAULT_WEB_URL)
      .trim()
      .replace(/\/+$/, "");
    return /^https?:\/\//i.test(value) ? value : DEFAULT_WEB_URL;
  } catch {
    return DEFAULT_WEB_URL;
  }
}

function openFullAnalysis(text, webBase) {
  chrome.tabs.create({
    url: `${webBase}/#/check/message?text=${encodeURIComponent(text.slice(0, MAX_TEXT_LENGTH))}`,
  });
}

function levelKey(level) {
  return "level." + level;
}

async function buildPayload(text) {
  const result = RakshakEngine.analyzeMessage(text);
  return {
    text,
    score: result.score,
    level: result.level,
    levelLabel: RakshakEngine.label(levelKey(result.level)),
    summary: RakshakEngine.label("result.summary." + result.level),
    category: RakshakEngine.label("scamType." + result.primaryScamType),
    flags: result.findings.map((finding) => ({
      title: RakshakEngine.label("rules." + finding.ruleId + ".title"),
      points: finding.points,
    })),
    actions: result.recommendationKeys.slice(0, 2).map((key) => RakshakEngine.label(key)),
    webBase: await getWebBase(),
  };
}

async function handleSelectionCheck(text, tab) {
  let payload;
  try {
    payload = await buildPayload(text);
  } catch (error) {
    console.warn("UPI Rakshak could not analyse the selection:", error);
    return;
  }
  if (!tab || typeof tab.id !== "number") {
    openFullAnalysis(text, payload.webBase);
    return;
  }
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"],
    });
    await chrome.tabs.sendMessage(tab.id, { type: "RAKSHAK_SHOW_RESULT", payload });
  } catch (error) {
    // Restricted pages such as chrome:// pages cannot show the panel.
    openFullAnalysis(text, payload.webBase);
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID) return;
  const text = String(info.selectionText || "").trim().slice(0, MAX_TEXT_LENGTH);
  if (!text) return;
  handleSelectionCheck(text, tab);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message && message.type === "RAKSHAK_OPEN_FULL" && typeof message.text === "string") {
    getWebBase().then((webBase) => {
      openFullAnalysis(message.text, webBase);
      sendResponse({ ok: true });
    });
    return true;
  }
  if (message && message.type === "RAKSHAK_GET_WEB_BASE") {
    getWebBase().then((webBase) => sendResponse({ ok: true, webBase }));
    return true;
  }
  return undefined;
});
