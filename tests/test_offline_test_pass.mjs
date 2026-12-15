// What the 2.9.159 pass through TESTING.md found without a phone.
//
// Every check here failed on 2.9.158. Each was seen in WebKitGTK (the
// engine the Linux app uses) against a fake Spotify and Last.fm; the
// device checks are still Joseph's.
import { readFileSync } from 'node:fs';
import { wireBackupImport, UNREADABLE_BACKUP } from '../docs/js/backup-import.js';
import * as lastfm from '../docs/js/lastfm.js';

let pass = 0, fail = 0;
const check = (label, ok) => { if (ok) pass++; else { fail++; console.log('FAIL:', label); } };
const src = readFileSync(new URL('../docs/js/app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../docs/app/index.html', import.meta.url), 'utf8');

// Pull one plain function out of app.js and run it. app.js touches the
// DOM when imported, so the pure helpers are tested this way.
function fn(name) {
  const start = src.search(new RegExp(`(export )?function ${name}\\(`));
  if (start < 0) return null;
  let i = src.indexOf('{', start), depth = 0;
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    if (src[i] === '}' && --depth === 0) break;
  }
  const body = src.slice(start, i + 1).replace(/^export /, '');
  return new Function(`${body}; return ${name};`)();
}

// ---- Onboarding: a reload stays on the step you were on ------------
// It used to send step 2 back to step 1, and step 3 on to step 4.
check('the current step is remembered for the session', /sessionStorage\.setItem\(ONBOARD_STEP_KEY, step\)/.test(src));
check('no Client ID resumes the step you were on', /renderSetupResume\(\)/.test(src) && /=== "client" \? renderClientStep\(\) : renderSetup\(\)/.test(src));
check('signed out resumes the Last.fm step when no key is saved', /=== "lastfm" && !lastfm\.getKey\(\)\) \? renderLastfmStep\(\) : renderConnect\(\)/.test(src));

// ---- Key checks say what is actually wrong --------------------------
const hexKeyProblem = fn('hexKeyProblem');
check('a 32-character key with other letters is not told its length is wrong',
  hexKeyProblem && !/This one is 32/.test(hexKeyProblem('A Client ID', 'z'.repeat(32))) && /0 to 9/.test(hexKeyProblem('A Client ID', 'z'.repeat(32))));
check('a short key is still told its length', hexKeyProblem && /This one is 5\./.test(hexKeyProblem('A Client ID', 'abcde')));

// ---- A failed sign-in reads as words, not a code ---------------------
const connectErrorText = fn('connectErrorText');
check('a mismatched sign-in is explained, not shown as "Spotify said: state_mismatch"',
  connectErrorText && !/state_mismatch/.test(connectErrorText('state_mismatch')));
check('a refused permission is explained', connectErrorText && /wasn't given access/.test(connectErrorText('access_denied')));
check('a wrong Client ID points back to step 1',
  connectErrorText && /step 1/.test(connectErrorText('token_exchange_failed: {"error":"invalid_client"}')));
check('no raw JSON reaches the screen', connectErrorText && !/[{}]/.test(connectErrorText('token_exchange_failed: {"error":"invalid_grant"}')));

// ---- A damaged backup gets a sentence, not the parser's words --------
const events = {};
const input = { files: [], value: '', click() {}, addEventListener: (n, f) => events['i:' + n] = f };
const button = { textContent: 'Import', disabled: false, addEventListener: (n, f) => events['b:' + n] = f };
const said = [];
let imported = false;
wireBackupImport(input, button, { importData: () => { imported = true; return {}; }, feedback: (...a) => said.push(a) });
input.files = [{ text: async () => '{"format":"deepdive-backup","ver' }];
await events['i:change']();
check('a cut-off backup is called damaged', said.at(-1)?.[0] === UNREADABLE_BACKUP && said.at(-1)?.[1] === true);
check('and nothing was imported from it', !imported);

// ---- A Last.fm key is checked before it is kept ----------------------
const realFetch = globalThis.fetch;
const respond = (status, body) => async () => ({ ok: status < 400, status, json: async () => body });
globalThis.fetch = respond(403, { error: 10, message: 'Invalid API key' });
check('a key Last.fm refuses is "invalid"', await lastfm.checkKey('f'.repeat(32)) === 'invalid');
globalThis.fetch = respond(403, { error: 26, message: 'Suspended' });
check('a suspended key is "invalid"', await lastfm.checkKey('f'.repeat(32)) === 'invalid');
globalThis.fetch = respond(503, null);
check('an outage keeps the key but says it was not checked', await lastfm.checkKey('a'.repeat(32)) === 'unchecked');
globalThis.fetch = async () => { throw new TypeError('offline'); };
check('offline is "unchecked", not "invalid"', await lastfm.checkKey('a'.repeat(32)) === 'unchecked');
globalThis.fetch = respond(200, { artist: { name: 'Cher' } });
check('a working key is "ok"', await lastfm.checkKey('a'.repeat(32)) === 'ok');
check('a malformed key is never sent', await lastfm.checkKey('abc') === 'format');
globalThis.fetch = realFetch;
check('Settings checks the key before saving it', /const result = await lastfm\.checkKey\(v\);\s*\n[\s\S]{0,200}if \(result === "invalid"\) \{ flash\(LASTFM_KEY_REFUSED, true\); return; \}\s*\n\s*lastfm\.setKey\(v\);/.test(src));
check('onboarding checks it too', /note\.textContent = LASTFM_KEY_REFUSED;/.test(src));

// ---- Genres say when Last.fm didn't answer ---------------------------
const genreFailureNote = fn('genreFailureNote');
check('nothing to say when every artist answered', genreFailureNote && genreFailureNote({ done: 4, failed: 0 }) === '');
check('an outage is named', genreFailureNote && /couldn't be reached/.test(genreFailureNote({ done: 4, failed: 4 })));
check('a partial failure says how many', genreFailureNote && /1 of 4 artists/.test(genreFailureNote({ done: 4, failed: 1 })));
check('the redraw finishes before the note is written', /await renderGenreSection\(\);\s*\n\s*const note = genreFailureNote\(result\);/.test(src));

// ---- Dialogs hold keyboard focus -------------------------------------
check('there is one focus helper', /function holdFocus\(backdrop, first\)/.test(src));
check('the Dip or Dive chooser uses it', (src.match(/const releaseFocus = holdFocus\(modal\);/g) || []).length === 2);
check('the confirm dialog uses it', /releaseFocus = holdFocus\(wrap,/.test(src));
check('closing gives focus back', /before\.focus\(\)/.test(src));

// ---- Dropdowns are drawn by the page ---------------------------------
// WebKitGTK painted its own white box, so dark mode showed white on white.
check('dropdowns drop the system look', /\.sort-select \{ -webkit-appearance:none; appearance:none;/.test(html));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
