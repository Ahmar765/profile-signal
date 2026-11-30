# Privacy and data handling

Profile Signal operates locally except for optional Gemini generation requests and ordinary Upwork navigation initiated by collection.

| Data | Storage or destination | When |
| --- | --- | --- |
| Collected titles, skill tags, overview snippets, and source URLs | Chrome local extension storage | Collection or import |
| Your profile inputs and generated drafts | Chrome local extension storage | Save or draft |
| Gemini API key | Chrome session extension storage | Enable Gemini |
| Your saved profile and aggregate keyword counts | Google's Gemini API | Draft with Gemini |
| Research records or filtered keyword counts | A downloaded JSON or CSV file | Export |

No telemetry, remote code, backend, or automatic profile publishing is included. The collector does not intentionally capture talent names, photos, rates, earnings, or contact details. Source text may nevertheless contain personal information; inspect your sample before exporting or sharing it.

## Permissions

`activeTab` and `scripting` support the selected Upwork page. `sidePanel` opens the interface beside the page. `storage` saves local research and session credentials. There are no always-on content scripts.

Optional access to `https://www.upwork.com/*` supports collection across page navigation. Optional access to `https://generativelanguage.googleapis.com/*` supports user-requested drafts. These permissions do not grant access to the Windows desktop or other websites, and do not establish authorization from Upwork.

## Clear your data

Use **Forget API key** to remove the session key. Browser restart, extension reload/update/disable also clears that key. Use **Delete all local data & key** to clear extension storage. Downloaded exports remain on disk and must be deleted separately. Revoke optional website access in Chrome's extension settings.

Chrome storage is not encrypted storage. This personal-installation design should be reviewed before a broader distribution, including provider credential handling and any required privacy disclosures.
