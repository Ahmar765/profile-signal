<div align="center">

<img src="docs/images/icon.png" width="72" height="72" alt="Profile Signal icon">

# Profile Signal

**Find the words your market uses. Write a profile you can stand behind.**

A Chrome side panel for Upwork keyword research, profile comparison, and optional Gemini drafting.

[![CI](https://github.com/Ahmar765/profile-signal/actions/workflows/ci.yml/badge.svg)](https://github.com/Ahmar765/profile-signal/actions/workflows/ci.yml)
![Version](https://img.shields.io/badge/version-1.1.2-176743)
![Chrome](https://img.shields.io/badge/Chrome-116%2B-176743?logo=googlechrome&logoColor=white)
![Manifest V3](https://img.shields.io/badge/extension-Manifest_V3-176743)

[Get started](#get-started) · [User guide](docs/guide.md) · [Architecture](docs/architecture.md) · [Privacy](docs/privacy.md) · [Contribute](CONTRIBUTING.md)

</div>

---

Profile Signal turns a small, user-selected sample of talent search results into understandable keyword evidence. See which terms appear in titles, skill tags, and overview snippets; compare them with your confirmed skills; then draft original copy based on your own experience.

Local research needs **no server, API key, dependency installation, or build step**. Try the fictional demo before working with real data.

## What you can do

| Capability | How it helps |
| --- | --- |
| Research up to 50 unique profiles | Collect rendered talent cards from one search, with bounded pagination and a Stop control. |
| Inspect the evidence | View profile frequency, sample share, title/skill/overview counts, and one-to-three-word phrases. |
| Clean your keyword table | Filter by field, find phrases, hide irrelevant terms, and restore them later. |
| Compare your profile | Check sample wording against your confirmed skills and current title/overview. |
| Draft original copy | Make a local starter or request three titles and an overview through optional Gemini integration. |
| Keep a portable sample | Import authorized JSON records and export research JSON or the filtered keyword table as CSV. |

<details>
<summary><strong>See the interface</strong> — screenshots use fictional demo data</summary>

| Research and keyword evidence | Profile inputs and drafting |
| :---: | :---: |
| <img src="docs/images/research.png" alt="Research side panel with eight fictional profiles and field-level keyword frequencies" width="320"> | <img src="docs/images/profile.png" alt="Profile form for confirmed skills, verified experience, comparison, and drafting" width="320"> |

</details>

## Get started

1. [Download the source ZIP](https://github.com/Ahmar765/profile-signal/archive/refs/heads/main.zip) and extract it, or clone this repository.
2. Open `chrome://extensions` in Chrome 116 or newer and turn on **Developer mode**.
3. Choose **Load unpacked** and select the `extension/` folder containing `manifest.json`.
4. Click the **Profile Signal** toolbar icon to open the side panel.
5. Select **Try fictional demo** to explore keyword analysis without visiting Upwork.

For an upgrade, replace the extension files, click **Reload** on its Chrome extension card, and reopen the panel. A Chrome Web Store installation is not currently provided.

If using the ZIP produced by `npm run package`, load the extracted folder containing `manifest.json` directly.

### Research a niche

Open an Upwork **Talent** search and apply your own filters. Start a **New sample**, choose **Enable Upwork tab control**, and approve the optional site permission. **Check tab connection** confirms that the intended tab is reachable without collecting data.

Use **Collect this page only** or **Scan up to 50 across pages**. Keep the target tab and Chrome window active. Inspect the sample before using its keywords, and use **Stop scan** whenever needed.

Collection reads visible search-card text, including truncated overview snippets. It follows ordinary Next controls and stops for verification, access errors, tab changes, repeated pages, timeouts, and bounded run limits. It does not open individual profiles.

### Write from your own experience

In **My profile**, enter your niche, target client, confirmed skills, and verified proof. Save to compare your wording with relevant sample terms. **Make local starter** works without an external provider.

For optional AI drafting, open **Gemini**, enter your own API key, select a model available to that key, and enable the optional Google host permission. Return to **My profile** and choose **Draft with Gemini**. Review the result and copy it yourself; the extension does not publish profile changes.

## How keyword evidence works

- Each term counts once per sampled profile, even when repeated within that profile.
- Counts distinguish titles, skill tags, and overview snippets. Common aliases are normalized and English stopwords are filtered.
- Samples of five or more profiles require a term to appear in at least two profiles.
- Results sort by profile frequency, with documented editorial weights for ties.
- Profile comparison uses sample terms that match the user's confirmed skills.

These are sample frequencies. They do not measure search volume, establish Upwork ranking factors, identify a verified top 50, or guarantee invitations or earnings. [Read the full methodology and import format](docs/guide.md#keyword-methodology).

## Privacy at a glance

Research, profile inputs, and drafts stay in local Chrome extension storage. The Gemini key stays in session storage and clears on restart or extension reload. When you request an AI draft, Google receives your saved profile details and aggregate keyword counts; individual talent records, source URLs, cookies, and page HTML are excluded.

The extension has no telemetry, backend, remote scripts, or always-on content scripts. Website permissions are optional. **Delete all local data & key** clears extension storage; downloaded exports are separate files. [Data handling and permissions](docs/privacy.md) · [Security policy](SECURITY.md).

## Development

Use **Node.js 22+** and **Python 3**. Runtime code is plain JavaScript, HTML, and CSS; Playwright is a development dependency only.

```sh
git clone https://github.com/Ahmar765/profile-signal.git
cd profile-signal
npm ci
npx playwright install chromium
npm test
npm run check
npm run test:browser
npm run package
```

| Command | Purpose |
| --- | --- |
| `npm test` | Run 24 Node unit tests for research, drafting, scanning, and tab permissions. |
| `npm run check` | Verify manifest references, JavaScript syntax, and credential/dynamic-code checks in extension source. |
| `npm run test:browser` | Run 30 Chromium integration checks with synthetic Upwork pages and mocked Gemini responses. |
| `npm run package` | Validate and create `artifacts/profile-signal-1.1.2.zip`. |

The browser suite exercises collection, pagination, cancellation, exports, persistence, inert imported markup, and all three views at widths from 320 to 1440 pixels. It does not contact live Upwork or need real credentials. CI is configured to verify Node 22/24 on Linux and Windows, run Chromium integration checks, and upload an installable ZIP.

### Project map

```text
extension/          Installable Chrome extension and local runtime modules
tests/              Unit tests, browser integration harness, and synthetic fixtures
scripts/            Static checks, ZIP packaging, and icon generation
docs/               Product guide, architecture, privacy details, and demo screenshots
.github/            CI workflow, issue forms, and pull request template
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and pull request guidance, [the architecture](docs/architecture.md) for module boundaries, and [CHANGELOG.md](CHANGELOG.md) for release notes.

## Current verification limits

Native Chrome permission prompts require a manual installation check. Live Upwork collection after the latest patch remains unverified and may need updates as page markup changes. Gemini generation is covered with mocked responses; development requests to the live provider returned HTTP 503, so a successful live draft remains unverified.

Upwork may restrict automated collection even when initiated manually. Use data you are authorized to process and review [Upwork's automation guidance](https://support.upwork.com/hc/en-us/articles/43342677368467-Use-bots-and-other-automation-properly) before collecting real records.

---

Built by [Ahmar765](https://github.com/Ahmar765). Independent project; not affiliated with or endorsed by Upwork or Google.
