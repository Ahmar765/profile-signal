# Profile Signal user guide

A Chrome Manifest V3 extension for Upwork profile keyword research and truthful profile drafting. It opens beside your browser as a side panel.

## Install in Chrome

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the **extension** folder in this project, not the project root or the ZIP.
3. Pin **Profile Signal** to your toolbar. Open an Upwork talent search, then click its toolbar icon to open the panel.
4. Try **Try fictional demo** to explore the interface without visiting Upwork. Start a **New sample** before using real data.

Build the installable ZIP with `npm run package`; it is written to `artifacts/profile-signal-1.1.2.zip`. Extract it and load the extracted folder containing `manifest.json`. No build step, server, or API key is needed for local keyword research. If upgrading an existing unpacked installation, replace its files and click **Reload** on its card in `chrome://extensions`, then reopen the panel. The local project version can be loaded directly from this project's `extension` folder.

Version 1.1.2 makes Chrome tab control explicit. Click **Enable Upwork tab control** and approve Chrome's site-access prompt. After permission is enabled, the button becomes **Check tab connection**. This runs a read-only check in the selected Upwork tab without collecting profiles, clicking Next, or sending a network request. It distinguishes site permission from a successful connection to the correct tab. Permission is scoped to `https://www.upwork.com/*`; the control does not request access to other websites, Chrome's debugger, or your Windows desktop. Chrome approval requires your action and cannot be granted silently by extension code. This permission does not establish Upwork authorization or make automation undetectable.

Version 1.1.1 fixes the "No loaded talent cards were found in time" failure observed in the user's live Upwork session. The collector now finds card boundaries through shared profile links and reads professional title links, skill tokens and clamped overview blocks without depending on older wrapper/test IDs. Ready, Collecting, Complete and Stopped are explicit states. Final scan messages replace the stale "Scan started" banner. **Collection notes · information only** is a disclosure, never a gate or stop condition. **Copy scan details** copies only the version, status/reason, counts and field-detection diagnostics; it excludes names, profile links, snippets and API credentials.

## Research workflow

1. Search Upwork **Talent** for one niche. Apply your desired filters yourself.
2. Read **Collection notes · information only** in the panel. Upwork warns that extensions reading or collecting pages can cause account restrictions. Clicking manually does not make data collection approved. Use only data you are authorized to process; obtain Upwork approval for an API integration where applicable. The actual scan state and any stop reason appear in the status box above the notice.
3. Choose **Enable Upwork tab control** in the panel and accept Chrome's site permission prompt. It grants access to Upwork pages, not your whole Windows desktop. The button then becomes **Check tab connection**; use it to confirm the selected Upwork tab is reachable. The extension targets the active tab in the Chrome window containing that panel, so another focused Chrome window cannot redirect collection.
4. Select **Scan up to 50 across pages**. The extension reads the current cards, clicks the visible **Next** pagination control, waits for different cards to load, and repeats until **50 unique profile URLs** are saved or no enabled Next control remains. Pages with 9–10 talents are supported; duplicates may require an extra page. Keep the target tab and Chrome window active. **Collect this page only** is also available.
5. Inspect the captured text under **Inspect collected profiles**. Filter keywords by title, skill tag, overview snippet, phrase, or missing wording. Hide irrelevant terms and restore them when needed.
6. Export the sample as JSON or export the current filtered keyword table as CSV. JSON exports contain research records and source links, not your profile inputs, API key, or generated draft.

The scan follows search-result pagination inside your active Upwork tab. It does not open individual profiles, control other Windows applications, or retrieve full competitor overviews. Only rendered card text is analyzed, including any truncated overview snippets. It uses ordinary Next controls, without hidden Upwork endpoints or direct Upwork API calls. Automated pagination and data collection still carry platform risk. See [Upwork's guidance](https://support.upwork.com/hc/en-us/articles/43342677368467-Use-bots-and-other-automation-properly).

Use **Stop scan** at any time. Switching tabs or Chrome windows, encountering verification/access/rate-limit messages, a repeated page, or a loading timeout stops the run and keeps saved profiles. Limits of 20 pages and three minutes bound each run. The extension never solves or bypasses human-verification checks. After an interruption, return to the same search and start again to continue from the current page; duplicates are ignored. A browser/worker restart does not silently resume a run. Starting a new sample or importing records is blocked until the active run stops. Native permission prompts and live Upwork markup still require checking in your installation.

## Optimize your profile

In **My profile**, enter your service/niche, target client, actual skills, current title/overview, and verified experience. Niche is an input for each user rather than a hardcoded profession. Save to compare your wording with the sample. Keyword coverage only compares sample terms matching your confirmed skills; it is not an Upwork optimization or ranking score.

**Make local starter** uses your inputs without an external API. It makes concise title options and a basic overview using only your own skills and supplied proof. Review repeated wording when supplying an existing overview.

**Draft with Gemini** asks Google for three titles, an overview, suggested keywords, and editorial notes. You review and copy the result yourself. The extension never changes or publishes your Upwork profile. No keyword, title, or AI model guarantees rankings, client invitations, or earnings.

## Gemini setup

1. Get a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).
2. In the panel's **Gemini** tab, paste the key and choose **Enable Gemini & save settings**. Accept Chrome's Google API host permission if prompted.
3. The model ID defaults to `gemini-3.8-flash`. Change it to a model available to your key that supports `generateContent` with structured JSON. Model access, quota, and pricing can change.
4. Return to **My profile**, save your inputs, then select **Draft with Gemini**.

During development, live Gemini draft requests returned **503 UNAVAILABLE / high demand**. A live successful draft could not be verified; request construction, output validation, and the extension generation route were tested using mocked provider responses. Retrying later or selecting another available model may resolve provider availability. Model-list access alone does not prove generation quota or model access.

Gemini receives your saved profile details and aggregate keyword counts. It does not receive talent names, individual competitor snippets, profile URLs, cookies, or page HTML. The prompt requires original copy based on your actual skills and proof. Its claims still need your review. Calls can consume your Google quota and incur charges. See Google's [generation API](https://aistudio.google.com/api-reference/generate-content/generate-content) and [structured output documentation](https://aistudio.google.com/docs/structured-output).

## Keyword methodology

- Counts represent **unique sampled profiles** containing each normalized term. A profile repeating a term ten times still counts as one profile.
- The table shows total profile frequency, sample share, field counts (**T** title, **S** skill tags, **O** overview snippets), and phrases of one to three tokens. Selecting a field sorts by its field count; total profile frequency remains visible.
- Common aliases such as React.js/ReactJS, NodeJS/Node.js, and search engine optimization/SEO are combined. English stopwords and common Upwork boilerplate are removed.
- For samples of five or more profiles, terms must appear in at least two profiles. Smaller samples show individual terms so you can inspect extraction.
- Results initially sort by profile frequency. Ties use `5 × profile count + 3 × title count + 2 × skill-tag count`, then phrase length and alphabetical order. These are transparent editorial weights, not inferred Upwork ranking factors.
- The saved-profile wording check uses the first 20 ranked sample terms that match your confirmed skills, with whole-token matching.
- Different grammatical forms (automation/automations) are not universally stemmed, and English-centric phrase filtering can underperform in other languages. Inspect terms rather than treating the output as semantic search volume.
- Search position can reflect personalization, ads, and your filters. This tool does not establish the actual top 50 talents, keyword demand, causation, or hiring probability.

## Import format

Import a JSON array or an object with a `profiles` array. Every profile needs a valid Upwork `/freelancers/…` or `/fl/…` URL and at least a title, overview, or skill tag. Only import content you are authorized to process and keep one niche per sample. Imports merge into the current sample; they cannot automatically verify search filters or ranking. Maximum file size is 2 MB, maximum input is 500 records, and only the first 50 unique profiles are retained.

```json
{
  "profiles": [
    {
      "url": "https://www.upwork.com/freelancers/~example",
      "title": "Python Developer | API Integration",
      "overview": "Your authorized research excerpt.",
      "skills": ["Python", "API Integration"]
    }
  ]
}
```

## Privacy and permissions

- `activeTab` and `scripting` support reading the selected Upwork talent search. There are no always-on content scripts.
- Optional `https://www.upwork.com/*` access is requested when you choose **Enable Upwork tab control**, **Scan up to 50 across pages**, or **Collect this page only**. Chrome requires your permission for persistent access across page navigation. No desktop screen-capture or full Windows control permission is requested. The request is made synchronously inside your click handler, as Chrome requires for optional permission prompts.
- `sidePanel` opens the workspace alongside the page. `storage` saves the research, profile inputs, and draft locally in your Chrome profile, not Chrome sync.
- Optional `https://generativelanguage.googleapis.com/*` permission is requested only when enabling Gemini. The extension's own fetch code sends only explicitly requested Gemini generations. A user-started pagination run also triggers normal Upwork page navigation and loading when clicking Next; it does not send profile data to Google.
- The key is stored in `chrome.storage.session`, restricted to trusted extension contexts. It is never hardcoded, included in exports, or stored persistently. A browser restart, extension reload/update/disable, **Forget API key**, or **Delete all local data & key** clears it.
- Local research/profile storage is restricted to trusted extension contexts. Records retain profile URLs for deduplication, but the collector does not intentionally capture names, photos, rates, earnings, contact details, or entire cards.
- There is no telemetry, remote code, backend, credential collection for Upwork, or automatic publishing. Network requests omit credentials, use a fixed Google origin, and put the Gemini key in a header rather than the URL.
- Browser storage is not encrypted storage. This is a personal-installation design. A public multi-user release should use an authenticated backend for provider credentials, implement the store's privacy/data disclosures, and independently resolve Upwork permission requirements.
- **Delete all local data & key** clears extension storage. Previously downloaded exports are separate files. Optional host access can be revoked in Chrome's extension settings.

## Development and verification

Runtime code is plain local JavaScript, HTML and CSS. Node 20+ runs the dependency-free unit tests and static checks. Python 3 packages the extension and can regenerate its PNG icons without image libraries.

```powershell
npm test
npm run check
npm install
npx playwright install chromium
npm run test:browser
npm run package
```

The browser harness uses Playwright and an isolated Chromium profile. It creates a test-only extension copy with the optional host permissions pregranted, intercepts every Upwork URL with synthetic HTML, and mocks Google for the extension generation test. **It never contacts live Upwork.** The shipped manifest retains optional permissions; native permission prompts require a manual installation check. Set `CAPTURE_UI=1` to save fresh screenshots under `artifacts/`.

Offline environments can set `PLAYWRIGHT_MODULE` to an installed `playwright-core/index.mjs` and `CHROMIUM_PATH` to an existing Chromium executable. The UI was checked at widths 320, 400, 768, 1024 and 1440 pixels, including empty, populated, error, and draft states. Regression fixtures exercise the current semantic card structure, with name headings, professional title links, skill tokens and clamped overview blocks. End-to-end collection on live Upwork after installing this patch remains unverified, and markup may change again.

Source map: `background.js` handles Chrome permissions, window targeting, storage and messages; `lib/tab-access.js` requests Upwork control and checks tab connectivity; `lib/collector.js` reads rendered cards; `lib/pagination.js` follows the visible Next control; `lib/scanner.js` orchestrates bounded, cancellable scans; `lib/research.js` implements extraction statistics/import/export; `lib/gemini.js` builds and validates drafts; `panel.*` and `scan.css` implement the side panel.

Independent tool, not affiliated with or endorsed by Upwork or Google.
