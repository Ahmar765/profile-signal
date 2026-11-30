# Security policy

## Reporting a vulnerability

Use this repository's **Security → Report a vulnerability** option if private reporting is enabled. If that option is unavailable, contact [Ahmar765](https://github.com/Ahmar765) through a contact method listed on the profile. Do not post credentials, exploit details, or personal records in a public issue. A public issue asking for a private contact route is appropriate if it contains no sensitive details.

Include the affected version, a concise impact description, and reproduction steps using fictional data. Do not attach browser profiles, cookies, signing keys, or API credentials. No response-time commitment is currently published.

## Security model

- The shipped extension has no always-on content scripts or required host permissions. Upwork and Gemini host access are optional.
- Research and profile inputs are stored locally in Chrome. API credentials use `chrome.storage.session` and clear on restart or extension reload.
- Gemini receives saved profile inputs and aggregate keyword counts when a user requests a draft. Individual talent records, cookies, and page HTML are not included.
- Browser storage is not encrypted. Treat exports as potentially sensitive files and remove them separately when no longer needed.
- The extension loads local code only and restricts network connections to the Gemini API through its extension-page content security policy.

The current release is 1.1.2. There is no commitment to maintain older releases. Review [the privacy documentation](docs/privacy.md) before using real data.
