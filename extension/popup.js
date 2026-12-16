// UPI Rakshak extension popup: stores the website base URL used by
// "Open full analysis". Selected text is never sent anywhere else.
const DEFAULT_WEB_URL = "http://127.0.0.1:8787";

const input = document.getElementById("web-base");
const status = document.getElementById("status");
const saveButton = document.getElementById("save");
const openButton = document.getElementById("open");

function normaliseUrl(value) {
  const trimmed = String(value || "").trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(trimmed)) return "";
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? trimmed : "";
  } catch {
    return "";
  }
}

chrome.storage.sync.get({ webBaseUrl: DEFAULT_WEB_URL }).then((stored) => {
  input.value = stored.webBaseUrl || DEFAULT_WEB_URL;
});

saveButton.addEventListener("click", async () => {
  const url = normaliseUrl(input.value);
  if (!url) {
    status.textContent = "Enter a valid http(s) address.";
    return;
  }
  await chrome.storage.sync.set({ webBaseUrl: url });
  input.value = url;
  status.textContent = "Address saved.";
});

openButton.addEventListener("click", async () => {
  const stored = await chrome.storage.sync.get({ webBaseUrl: DEFAULT_WEB_URL });
  const url = normaliseUrl(stored.webBaseUrl) || DEFAULT_WEB_URL;
  chrome.tabs.create({ url });
});
