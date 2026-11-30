export const UPWORK_CONTROL_SCOPE=Object.freeze({origins:Object.freeze(['https://www.upwork.com/*'])});

// Chrome must receive this request synchronously inside the user's click.
export function requestUpworkControl(permissions=chrome.permissions) {
  return permissions.request(UPWORK_CONTROL_SCOPE);
}
export function hasUpworkControl(permissions=chrome.permissions) {
  return permissions.contains(UPWORK_CONTROL_SCOPE);
}

// Self-contained, read-only connection probe for scripting.executeScript.
export function inspectUpworkTab() {
  if(location.protocol!=='https:' || location.hostname!=='www.upwork.com') throw new Error('Select an Upwork tab to check its connection.');
  return {connected:!!document.body,readyState:document.readyState,talentSearch:/^\/(?:nx\/search\/talent|search\/profiles)(?:\/|$)/.test(location.pathname)};
}
