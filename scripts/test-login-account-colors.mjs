/* Sign-in colours: each account type carries its own colour into the
   username and password fields of the login form (the tones the picker
   cards already use for their icons). Behavioural checks on the theme
   helper + structural checks on the Login wiring. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const fe = path.join(here, "..");
const read = (p) => fs.readFileSync(path.join(fe, p), "utf8");
let passed = 0;
const ok = (name, cond) => { assert.ok(cond, name); passed += 1; console.log(`  ✓ ${name}`); };

const LA = await import("../src/utils/loginAccounts.js");

/* ---- every account type has its own distinct colour ---- */
const themes = LA.LOGIN_ACCOUNTS.map((a) => [a.id, LA.loginAccountTheme(a.id)]);
const accents = themes.map(([, t]) => t.accent);
ok("six account types, six different field colours", themes.length === 6 && accents.every(Boolean) && new Set(accents).size === 6);
ok("colours match the picker tones (student blue, teacher green, parent rose, admin purple, staff amber, professional teal)",
  LA.loginAccountTheme("student").accent === "#2457a6"
  && LA.loginAccountTheme("teacher").accent === "#23734a"
  && LA.loginAccountTheme("parent").accent === "#a33b58"
  && LA.loginAccountTheme("admin").accent === "#6545a3"
  && LA.loginAccountTheme("staff").accent === "#8b5a12"
  && LA.loginAccountTheme("professional").accent === "#14746e");
ok("theme follows the account's tone", themes.every(([id, t]) => t.tone === LA.LOGIN_ACCOUNTS.find((a) => a.id === id).tone && t.account === id));
ok("unknown/no account falls back to the student blue", LA.loginAccountTheme(null).accent === "#2457a6" && LA.loginAccountTheme("docs").accent === "#2457a6" && LA.loginAccountTheme("").account === null);

/* ---- wiring: the login form carries the colour into both fields ---- */
const login = read("src/pages/Login.jsx");
ok("Login imports the theme helper", login.includes("loginAccountTheme"));
ok("the form is accented with the account type's colour", login.includes('className="lg-accent"') && login.includes('"--login-accent": accountTheme.accent') && login.includes("data-account={account}"));
ok("field CSS uses the accent for border, tint, focus ring and show-password toggle",
  login.includes(".lg-accent .dc-input") && login.includes("var(--login-accent) 65%") && login.includes("var(--login-accent) 7%")
  && login.includes(".dc-input:focus") && login.includes(".lg-accent .dc-pw-toggle"));
ok("username and password fields sit inside the accented form",
  login.indexOf('className="lg-accent"') < login.indexOf('id="username"') && login.indexOf('id="username"') < login.indexOf('id="password"'));

console.log(`\n${passed} checks passed`);
