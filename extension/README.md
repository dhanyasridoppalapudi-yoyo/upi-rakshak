# UPI Rakshak browser extension (Chrome, Manifest V3)

Check suspicious text while you browse. Select text on a webpage, right-click,
and choose **Check with UPI Rakshak**.

## What it does

1. Adds a context-menu item **Check with UPI Rakshak** when text is selected.
2. Sends only the selected text (up to 2000 characters) to the extension's
   background service worker after you click the menu item.
3. Analyses the text on your device with the **same fraud detection engine**
   that the website uses (`extension/rakshak-engine.js` is built from
   `src/engine`).
4. Shows a compact panel on the page with:
   - risk score out of 100,
   - risk classification (Low risk, Caution, Suspicious, High risk),
   - detected red flags with their points,
   - the top recommended action.
5. Has an **Open full analysis** button that opens the UPI Rakshak website,
   prefills the selected text, runs the full analysis and shows the result page.

## Install (developer mode)

1. Build the engine bundle if you changed the engine source:

   ```bash
   npm run build:extension
   ```

   The built file `extension/rakshak-engine.js` is already included.

2. Start the UPI Rakshak website (`npm run dev` or `npm run build && npm start`).
   The default website address is `http://127.0.0.1:8787`.
   To use a different address, click the extension icon and update
   **UPI Rakshak website address**, then click **Save address**.

3. Open `chrome://extensions` (or `edge://extensions` in Microsoft Edge).
4. Turn on **Developer mode**.
5. Click **Load unpacked** and select this `extension` folder.
6. On any webpage, select a suspicious message, right-click, and choose
   **Check with UPI Rakshak**.

If the current page blocks content scripts (for example `chrome://` pages or
the Chrome Web Store), the extension opens the selected text on the website
instead.

## Permissions and privacy

| Permission | Why it is needed |
| --- | --- |
| `contextMenus` | Adds the "Check with UPI Rakshak" menu item |
| `activeTab` | Temporary access to the current tab only after you click the menu item |
| `scripting` | Injects the result panel into the current tab after you click the menu item |
| `storage` | Saves the optional website address you enter in the popup |

- No host permissions are requested.
- Browsing history is not collected or stored.
- Passwords and form fields are not read. The extension only receives the text
  you explicitly selected and chose to check.
- No page content is sent anywhere unless you click the context-menu item.
- Analysis happens locally in the extension. Nothing is uploaded or sent to a
  third-party service.
- The extension does not store checked messages. The website only stores a
  message if you submit it as community report, feedback, or open it there.

## Files

| File | Purpose |
| --- | --- |
| `manifest.json` | Manifest V3 definition |
| `background.js` | Context menu, local analysis, opening the full analysis |
| `content.js` | Compact result panel in an isolated shadow DOM |
| `rakshak-engine.js` | Built fraud engine bundle from `src/engine` (do not edit by hand) |
| `popup.html`, `popup.js` | Optional website address setting |
| `icons/` | Generated icon PNGs |

Rebuild the engine bundle after changing `src/engine`:

```bash
npm run build:extension
```
