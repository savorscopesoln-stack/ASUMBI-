/* update 78: the name people know for the fingerprint / face check on this device, for the login button
   ("Sign in with Windows Hello"). Pure, so scripts/test-login-bio.mjs can run it. */
export function bioName(nav = typeof navigator !== "undefined" ? navigator : null) {
  const p = String(nav?.userAgentData?.platform || nav?.platform || "");
  const ua = String(nav?.userAgent || "");
  if (/iPhone|iPad|Android/i.test(ua)) return "fingerprint or face";
  if (/win/i.test(p) || /Windows/i.test(ua)) return "Windows Hello";
  if (/mac/i.test(p)) return "Touch ID";
  return "fingerprint or face";
}
