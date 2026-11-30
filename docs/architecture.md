# Architecture

Profile Signal is a Chrome Manifest V3 extension with no backend and no runtime package dependencies. HTML, CSS, and ES modules are loaded directly from `extension/`.

```mermaid
flowchart LR
    Panel[Side panel] --> Worker[Background service worker]
    Worker --> Access[Optional host permission and tab checks]
    Worker --> Scan[Bounded scan orchestrator]
    Scan --> Cards[Rendered talent card collector]
    Scan --> Next[Visible Next pagination]
    Worker --> Storage[Chrome local and session storage]
    Worker --> Research[Keyword analysis and exports]
    Worker --> Draft[Draft request and validation]
    Draft --> Gemini[Optional Gemini API]
```

## Module map

| File | Responsibility |
| --- | --- |
| `extension/background.js` | Message routing, permission checks, storage, and targeting the panel's Chrome window |
| `extension/lib/tab-access.js` | User-triggered host permission request and read-only tab connection probe |
| `extension/lib/scanner.js` | Cancellation, deduplication, stop conditions, page limits, and scan progress |
| `extension/lib/collector.js` | Read rendered talent cards and field-detection diagnostics |
| `extension/lib/pagination.js` | Validate and follow the visible Next control |
| `extension/lib/research.js` | Normalize terms, count unique profiles, compare wording, and import/export data |
| `extension/lib/gemini.js` | Construct aggregate-only requests and validate generated draft structure |
| `extension/lib/demo.js` | Fictional demonstration records |
| `extension/panel.*`, `extension/scan.css` | Side panel interface and status presentation |

## Data boundaries

The collector reads visible titles, skill tags, truncated overview text, and profile URLs. URLs support deduplication. It does not open individual profiles or retrieve full overviews.

Research, profile inputs, hidden terms, and drafts are stored locally. The Gemini key is stored separately in session storage. The draft request contains the user's saved profile and aggregate keyword statistics, with no individual competitor records.

Sample JSON exports contain research records and source URLs. CSV exports contain the current filtered keyword table. Neither export contains the Gemini key or the user's saved profile inputs.

## Scan lifecycle

A user starts collection from the panel after granting optional Upwork access. The worker binds collection to the selected Upwork tab in that panel's window. A run reads cards, merges unique URLs, follows a validated Next control, and waits for different cards.

Runs stop at 50 unique profiles, 20 pages, three minutes, the last page, cancellation, tab/window changes, repeated pages, verification, access/rate-limit messages, or a loading timeout. Saved records survive an interruption; worker restarts do not silently resume a scan.

## Verification

`tests/*.test.js` exercise pure analysis, provider validation, scan orchestration, and permission behavior with Node's built-in test runner. `tests/browser.mjs` loads the actual extension in Chromium, substitutes synthetic Upwork fixtures, and mocks Gemini responses. Native permission prompts and live website compatibility remain manual checks.
