# LexiAnki v0.6.1

A personal Chrome Manifest V3 extension for capturing English words and sentences, translating them into Persian, and creating Anki flashcards. The complete user interface and developer documentation are in English. Translation output remains Persian.

LexiAnki is independent of Anki, Google, and Mozilla. It does not require subscriptions or payment cards for its default translation provider.

## Installation and upgrades

1. Extract the release ZIP into its own folder. The folder must contain `manifest.json`.
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode**, choose **Load unpacked**, and select the extracted directory.
4. Open Anki Desktop and make sure AnkiConnect is installed (AnkiWeb add-on code `2055492159`).
5. Open LexiAnki from the extension toolbar, then click **Settings**. Test the connection and choose your deck and note type. Defaults: `English Vocabulary`, `Basic`, `Front`, `Back`.
6. For upgrades, back up your existing extension folder and replace its contents with the new release. Keep the same installation directory and extension entry to retain the ID and settings. Click **Reload** in Chrome and refresh open web pages.

If AnkiConnect rejects the extension origin, open Anki's Tools > Add-ons > AnkiConnect > Config and append only the exact origin shown in LexiAnki Settings to the existing `webCorsOriginList`. Restart Anki. Keep AnkiConnect bound to loopback (`127.0.0.1`); do not expose its port publicly. Custom AnkiConnect API-key authentication is not supported in this release.

## Quick translation on web pages

Select a word or sentence and use one of the shortcuts:

| Shortcut | Action |
| --- | --- |
| Alt+Shift+W | Translate the selected word or text. |
| Alt+Shift+S | Translate the surrounding sentence. |
| Alt+Shift+P | Word preview. |
| Shift+W | Optional page-level shortcut; enable it in Settings and grant website access. |
| Esc | Close the popup. |

You can also right-click selected text and choose **LexiAnki — Translate word/sentence**. Chrome shortcuts are configurable at `chrome://extensions/shortcuts`. Shift+W does not run inside editable fields.

The popup translates text on demand, displays the result and lets you edit it. Use **Google Translate** to open the English text on the official Google Translate website in a new tab; copy the Persian result, return to the original tab and paste it into the popup. Changing tabs does not dismiss the popup. Clicking outside or choosing Cancel closes it. **There is no automatic card creation:** only click **Save to Anki** when you want the card.

Clicking the toolbar icon opens the full card editor, where you can enter your own text, context and translation.

## Local PDFs

Chrome's native PDF viewer is an internal browser UI that regular content scripts cannot access. LexiAnki includes its own local PDF Reader, powered by bundled Mozilla PDF.js 5.6.205 (Apache-2.0).

1. Open LexiAnki from the toolbar and click **Open PDF Reader** (also available from Settings).
2. Choose a PDF from your device or drag it into the reader.
3. Navigate pages, change zoom, or use Fit width.
4. Select visible text. Press **Shift+W** for a word or **Shift+S** for its sentence. You can also use the Translate word/sentence buttons.
5. Review the translation popup and explicitly save the card to Anki.

No file upload or file-URL permission is required for the local picker. Parsing and rendering happen on the device. Only the text requested for translation, not the PDF file itself, is sent to the translation provider. PDF cards may include the selected file's name and page number as source information; the full local filesystem path is not stored.

The reader does not replace Chrome's default PDF viewer. It is a single-page reader with a canvas and selectable text layer. Image-only scanned PDFs need OCR, which is not yet included. Text order and sentence extraction may be imperfect in multi-column or unusual layouts. Password-protected PDFs, annotations, document search, bookmarks, and automatic resume are not implemented. Complex PDF rendering and browser integration need real-world testing.

## Translation providers

- **MyMemory:** default provider. Public anonymous service, documented limit of 5,000 characters/day, max 500 UTF-8 bytes per query. No payment card or API key. Quality varies. See https://mymemory.translated.net/doc/usagelimits.php.
- **Manual / Google Translate:** no automatic provider requests. Open the official Google Translate website and manually copy the translation. No unofficial Google API is used.
- **Custom JSON:** optional HTTPS or HTTP loopback endpoint. Grant the relevant host permission in Settings. Contract: POST with JSON `{"text":"hello","source":"en","target":"fa"}`, response `{"translation":"..."}`. Add a wrapper for any local model or other translation service. Authentication is not currently implemented; do not put secrets in URLs or source files.

Only text selected for translation is sent; on the optional context translation setting, the surrounding sentence may also be sent. Google Translate opens with the selected source text in its URL. The extension stores configuration locally in Chrome; Anki stores the cards and handles sync.

## Architecture / developer handoff

The project uses plain JavaScript (ES modules), CSS, HTML, and Chrome APIs. No build step is required. Install the root folder as an unpacked extension.

| File | Responsibility |
| --- | --- |
| manifest.json | MV3 permissions, service worker, and Chrome commands. |
| src/background.js | Selected-text capture, command dispatch, Google Translate tab creation, and manual Anki save requests. |
| src/shortkey.js | Optional page-level Shift+W, with editable-field and stale-context guards. |
| src/popup.js | Shared in-page popup, isolated text editor, outside-click dismissal, translation editing, pronunciation and explicit save. The injected functions are self-contained because chrome.scripting.executeScript serializes them. |
| src/core.js | Defaults, sentence segmentation, safe HTML escaping, endpoint validation, and Anki note composition. |
| src/providers.js | Extensible translation provider registry. |
| src/quick.js | Shared translation and save orchestration. |
| src/anki.js | AnkiConnect v6 JSON adapter over loopback HTTP. |
| src/review.js | Full card editor opened by toolbar action. |
| src/settings.js | Provider controls, deck/model configuration, optional shortcut permission management. |
| pdf.html / pdf.css / src/pdf.js | Local PDF reader, canvas rendering, text layer, page navigation, PDF selection and shared popup. |
| vendor/pdfjs/ | Bundled PDF.js 5.6.205 modules, font maps, fonts, decoding resources, and licenses. Upstream: https://github.com/mozilla/pdf.js |
| tests/ | Node unit/mock integration tests. |
| dev/browser-check.mjs | Optional Chromium smoke test with Playwright for the popup. |

### Extending providers

Implement an async provider in `src/providers.js` with `translate(text, settings)` returning a string. Add the option to Settings and declare only necessary host permissions. Preserve source/target language configuration and explicit user consent before sending selected text.

### Card schema and invariants

A card includes the selected word/sentence in the front field and the translation, optional context, and optional source metadata in the back field. `allowDuplicate:false` is used in AnkiConnect. Keep saving behind a trusted click; do not automatically call `addNote` upon translating or opening a popup. Do not send an entire PDF to a translation provider. Keep all displayed user text escaped, and keep AnkiConnect on loopback. Browser pronunciation is a preview only, not a stored audio file.

### Tests

Run `node --test` from the extension root. These tests use mock network and browser interfaces. Use `node --check src/<file>.js` to validate syntax.

The optional browser check requires Playwright and a working Chromium binary at `/usr/bin/chromium`. The PDF parser smoke test (`node dev/pdf-check.mjs`, requires pdf-lib and optional canvas dependencies) passed on a generated text PDF. The real browser test could not run in the build environment (the Chromium executable was missing); local end-to-end testing remains necessary.

## Changelog

- v0.5.0: English UI/docs; bundled local PDF Reader with selectable text and translation.
- v0.4.0: Isolated translation editor, persistent popup on tab changes, Google Translate button, stale extension-context handling.
- v0.3.1: Dismiss popup by clicking outside.
- v0.3.0: Manual save only; optional Shift+W.
- v0.2.0: In-page translation popup and shortcuts.
- v0.1.0: Basic AnkiConnect and provider integration.

## Third-party component

Mozilla PDF.js 5.6.205 is distributed under Apache License 2.0. See `vendor/pdfjs/LICENSE` and licenses included with the resource files. The bundled legacy browser build is unmodified. Other components are original LexiAnki source.

## v0.6: PDF Viewer companion

The separate **PDF Viewer for LexiAnki** (based on the official open-source
PDF.js Chrome extension 4.6.129) provides the full upstream viewer rather than
the simplified built-in reader. The built-in reader is still available.

Upgrade LexiAnki by replacing the files in the exact existing unpacked extension
directory and clicking Reload at `chrome://extensions`. This preserves the
extension ID and stored settings. Copy the LexiAnki ID shown on that page.
Disable the original PDF Viewer extension before loading the companion to avoid
two PDF handlers competing. Enable Developer mode, select Load unpacked,
pick the `PDF-Viewer-LexiAnki` folder, and enable Allow access to file URLs
for it. Open a PDF, click the LexiAnki toolbar button and paste the LexiAnki ID.
Select text and press Shift+W (word) or Shift+S (sentence), or right-click and
choose the LexiAnki translation action. Review or edit the
translation and click Save to Anki when ready. Google Translate and pronunciation
are still available. No card is saved automatically.

The companion communicates through a small, versioned external-message API.
Only the companion's fixed extension ID is allowed, and messages from its
ordinary website content scripts are rejected. Only selected text, nearby text
for sentence context, and a document title/page label are passed to LexiAnki.
The configured translation provider receives the selected word or sentence
(and context only if enabled); the PDF itself is not sent by LexiAnki.
The companion includes the upstream PDF.js license and disables upstream
telemetry initialization. Its standard web/file permissions support PDF routing.
Updates to the modified viewer are manual; do not install unknown copies.
