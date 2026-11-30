# Contributing to Profile Signal

Profile Signal is a small Chrome side panel built with plain JavaScript. Keep changes focused, describe the user-visible outcome, and include the checks relevant to your change.

## Set up

Use Node.js 22 or newer, Python 3, and Chrome 116 or newer.

```sh
git clone https://github.com/Ahmar765/profile-signal.git
cd profile-signal
npm ci
npx playwright install chromium
npm test
npm run check
npm run test:browser
```

Load `extension/` as an unpacked Chrome extension. Runtime code has no dependency installation or build step. Reload the extension in `chrome://extensions` after editing files.

## Verify a change

Unit tests cover keyword analysis, draft validation, tab permissions, and scan orchestration. The browser suite loads a test copy of the extension into an isolated Chromium profile, intercepts Upwork URLs with synthetic fixtures, and mocks Gemini. It does not need an Upwork account or a Gemini key.

Run `npm run package` to verify and create the installable ZIP under `artifacts/`. Set `CAPTURE_UI=1` when running browser tests to capture demo screenshots. Generated files stay outside Git.

Native Chrome permission prompts and current live Upwork markup require manual checking; a passing fixture suite does not verify either. Document what you actually checked.

## Design constraints

- Keep website permissions optional and limited to the existing Upwork and Gemini origins.
- Keep credentials in session storage and out of URLs, exports, logs, fixtures, and issues.
- Never introduce remote scripts, telemetry, hidden Upwork endpoints, or verification bypasses.
- Keep profile drafting grounded in the user's confirmed skills and proof.
- Preserve deduplication, cancellation, scan limits, and inert text rendering for imported content.
- Use fictional data in tests and screenshots. Do not submit real talent records.

See [the architecture](docs/architecture.md) for module boundaries and [the guide](docs/guide.md) for product behavior. Report vulnerabilities through [the security policy](SECURITY.md).

## Pull requests

Explain the concrete problem, the resulting behavior, and how you tested it. Include screenshots for visible changes and identify any checks you could not complete. Keep unrelated refactors in separate pull requests.
