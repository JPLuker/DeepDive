import { supportsUpdates, mountUpdates, autoCheckUpdates } from "./updates.js";

import { progressArtwork } from "./progress-artwork.js";

import { wireBackupImport } from "./backup-import.js";

import { beginBackgroundWork } from "./background-work.js";

/**
 * app.js — the DeepDive client controller.
 *
 * Ties the verified logic modules (auth, spotify, matching, search,
 * watchlist) to the DOM. This is the browser-only orchestration + view
 * layer — the client-side equivalent of app.py's routes + Jinja
 * templates. Views are rendered into #view-root; there's no server, so
 * "navigation" is just swapping what's rendered there.
 */

import * as auth from "./auth.js";
import { openNativeUrl, watchNativeCallbacks } from "./native.js";
import { SpotifyClient, limitedUntil, normaliseArtist } from "./spotify.js";
import * as search from "./search.js";
import * as watchlist from "./watchlist.js";
import { LibraryCache } from "./library-cache.js";
import * as insights from "./insights.js";
import * as matching from "./matching.js";
import { bestStore } from "./storage.js";
import * as history from "./history.js";
// Version the demo module independently. Mobile browsers were reloading
// app.js while continuing to execute an older cached demo.js.
import * as demo from "./demo.js?v=2.9.106";
import * as lastfm from "./lastfm.js";
import * as cover from "./cover.js";
import * as refresh from "./refresh.js";
import * as ddPlaylists from "./playlists.js";
import * as likedExport from "./liked-export.js";
import { saveFile, savedLine } from "./files.js";

// Build marker. Twice now, diagnosing a problem has meant reasoning
// about which version was actually loaded from indirect evidence — slow
// and easy to get wrong. Showing it removes the guesswork.
export const BUILD = "2.9.159";

// The public site. Needed only where a relative link cannot work: in a
// native shell "../" is the bundle root, which has no landing page in
// it and never will, since the native builds deliberately ship the app
// and nothing else.
export const SITE_URL = "https://jpluker.github.io/DeepDive/";

const client = new SpotifyClient(auth.getToken);
const appStore = bestStore();
// Incremental liked-songs cache: read the whole library once, then only
// fetch changes on later searches. Persisted in IndexedDB. See
// library-cache.js for the correctness (checksum) design.
const libraryCache = new LibraryCache(client, appStore);
let _libraryRead = null;
// Last.fm's terms require caching similar-artist and chart data for at
// least a week, so it shares the same persistent store rather than
// living in memory and being re-fetched on every reload.
lastfm.attachStore(appStore);

// Last catalogue read, for diagnostics. Whether credit filtering
// engaged was previously invisible, which is how it stayed broken.
let _catalogLog = [];
client.onCatalogAlbum = (entry) => {
  _catalogLog.push(entry);
  if (_catalogLog.length > 400) _catalogLog.shift();
};

// When Spotify rate-limits us the client waits and retries, which can be
// anywhere from fifteen to ninety seconds. Without saying so the dive
// simply appears to freeze.
//
// Note this writes to the dive screen's stage line. It previously
// targeted the old card-based progress element, which the full-screen
// rewrite removed — so the warnings were going nowhere at all.
client.onRateLimit = (waitMs, attempt) => {
  const secs = Math.max(1, Math.round(waitMs / 1000));
  const el = document.getElementById("dive-stage");
  const msg = `Spotify is rate-limiting. Waiting ${secs}s, then carrying on…`
    + (attempt > 1 ? ` (attempt ${attempt})` : "");
  if (el) updateDiveScreen(_diveProgress.current, msg);
  // Also surface it outside a dive, where there's no stage line to write
  // to — a stalled search from the home screen otherwise says nothing.
  else flash(msg);
};

const root = document.getElementById("view-root");
const flashSlot = document.getElementById("flash-slot");

// A place to hold the most recent search/scrub result for the results view.
let lastResult = null;
let scrubCancel = { cancelled: false };

// ---- helpers ----
function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function fmtDur(ms) {
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms / 1000) % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
function flash(msg, isError = false) {
  flashSlot.innerHTML = `<div class="flash${isError ? " error" : ""}">${esc(msg)}</div>`;
  // Restart the timer each time so a second toast isn't cut short by the
  // first one's expiry.
  clearTimeout(flash._t);
  flash._t = setTimeout(() => { flashSlot.innerHTML = ""; }, 4500);
}
function importFeedback(id, text, error, toast) {
  const status = document.getElementById(id);
  if (status) {
    status.textContent = text;
    status.classList.remove("hidden");
    status.classList.toggle("error", !!error);
  }
  if (toast) flash(text, error);
}
function setTitle(t) { document.title = t; }

// Sort a list of track objects by the chosen mode. Returns a new array;
// does not mutate. "album" = discography order: albums chronologically,
// tracks in disc/track order within each; non-album releases (singles,
// comps) after, by date. "found" preserves original order.
function sortTracks(tracks, mode) {
  const withIdx = tracks.map((t, i) => ({ t, i }));
  const rd = (t) => (t.album && t.album.release_date) || "";
  const title = (t) => (t.name || "").toLowerCase();
  const isAlbum = (t) => t.album && t.album.album_type === "album";
  const artist = (t) => (((t.artists || [])[0] || {}).name || "").toLowerCase();

  withIdx.sort((a, b) => {
    if (mode === "date-desc") return rd(b.t).localeCompare(rd(a.t)) || a.i - b.i;
    if (mode === "date-asc") return rd(a.t).localeCompare(rd(b.t)) || a.i - b.i;
    if (mode === "title") return title(a.t).localeCompare(title(b.t)) || a.i - b.i;
    if (mode === "artist") {
      // Group an artist's tracks together, then order sensibly within
      // each: by album release, then album, then track number. Sorting
      // by artist alone would leave their tracks in arbitrary order,
      // which defeats the point of grouping them.
      const byArtist = artist(a.t).localeCompare(artist(b.t));
      if (byArtist) return byArtist;
      const byDate = rd(a.t).localeCompare(rd(b.t));
      if (byDate) return byDate;
      const byAlbum = ((a.t.album && a.t.album.name) || "").localeCompare((b.t.album && b.t.album.name) || "");
      if (byAlbum) return byAlbum;
      const byTrack = (a.t.track_number || 0) - (b.t.track_number || 0);
      if (byTrack) return byTrack;
      return a.i - b.i;
    }
    if (mode === "album") {
      // Album-first tracks grouped and ordered; everything else after.
      const aAlb = isAlbum(a.t), bAlb = isAlbum(b.t);
      if (aAlb !== bAlb) return aAlb ? -1 : 1;           // album tracks first
      if (aAlb && bAlb) {
        // chronological by album release, then album name (stable tie),
        // then disc, then track number.
        const byDate = rd(a.t).localeCompare(rd(b.t));
        if (byDate) return byDate;
        const byName = ((a.t.album.name || "")).localeCompare(b.t.album.name || "");
        if (byName) return byName;
        const byDisc = (a.t.disc_number || 1) - (b.t.disc_number || 1);
        if (byDisc) return byDisc;
        const byTrack = (a.t.track_number || 0) - (b.t.track_number || 0);
        if (byTrack) return byTrack;
        return a.i - b.i;
      }
      // both non-album: by date, then original order
      return rd(a.t).localeCompare(rd(b.t)) || a.i - b.i;
    }
    return a.i - b.i; // "found"
  });
  return withIdx.map((x) => x.t);
}

// ---- nav drawer ----

// ---- theme toggle (light / dark / system) ----
(function initTheme() {
  const KEY = "deepdive_theme";
  const mql = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function resolve(pref) {
    if (pref === "dark") return true;
    if (pref === "light") return false;
    return !!(mql && mql.matches); // system
  }
  function current() { try { return localStorage.getItem(KEY) || "system"; } catch (e) { return "system"; } }
  function apply(pref) {
    if (resolve(pref)) document.documentElement.setAttribute("data-theme", "dark");
    else document.documentElement.removeAttribute("data-theme");
    document.querySelectorAll("[data-theme-choice]").forEach((b) =>
      b.classList.toggle("active", b.dataset.themeChoice === pref));
  }

  // Event delegation: one listener on the document, so it works no matter
  // when the theme buttons were added to the DOM (avoids any load-order
  // race between this and the buttons existing).
  document.addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest("[data-theme-choice]");
    if (!btn) return;
    const pref = btn.dataset.themeChoice;
    try { localStorage.setItem(KEY, pref); } catch (err) {}
    apply(pref);
  });

  if (mql) mql.addEventListener("change", () => { if (current() === "system") apply("system"); });
  // A restored backup can bring a theme with it; show it now, not on
  // the next reload.
  document.addEventListener("deepdive-settings-restored", () => apply(current()));

  apply(current());
})();

async function refreshLibrary() {
  if (!auth.isLoggedIn()) { flash("Connect Spotify first.", true); return; }
  // Also clear any learned rate-limit pacing. This is the natural place
  // for it: the throttle persists across reloads, so without a way to
  // clear it one bad session would slow every later search permanently.
  if (typeof client.resetPacing === "function") client.resetPacing();
  flash("Refreshing your library…");
  try {
    const tracks = await readLibraryFullScreen({ forceFull: true });
    flash(`Library refreshed. ${tracks.length} liked songs synced.`);
  } catch (e) {
    if (e.name !== "AbortError") flash(`Couldn't refresh library: ${e.message || e}`, true);
  }
}

function navigate(view) {
  if (_libraryRead && !_libraryRead.controller.signal.aborted) return;
  if (!auth.getClientId()) return renderSetupResume();
  if (!auth.isLoggedIn()) return renderConnectResume();
  if (view === "home") return renderHome();
  if (view === "scrub") return renderScrubForm();
  if (view === "watchlist") return renderCrate();
  if (view === "blocked") return renderBlocked();
  if (view === "history") return renderHistory();
  if (view === "settings") return renderSettings();
  if (view === "about") return renderLanding();
  if (view === "setup") return renderSetup();
  return renderHome();
}

// ============================================================
// Setup (credentials)
// ============================================================
// ============================================================
// Onboarding
// ============================================================
//
// One step per screen, one main button each, in the order the work
// happens: create the Spotify app, paste its Client ID, optionally add
// Last.fm, connect. The old version was one long page of numbered
// instructions and two fields, with the reasoning for each written out.
//
// No artist photographs here: there is no Spotify connection yet to
// fetch them with, and the ones shipped with the site may only appear
// inside device frames on the landing page. The header already carries
// the wordmark, so the steps don't repeat it.

const ONBOARD_STEPS = ["spotify", "client", "lastfm", "connect"];
const CLIENT_ID_RE = /^[0-9a-f]{32}$/i;

/**
 * Onboarding hides the app's navigation: every tab leads somewhere that
 * needs a connection that doesn't exist yet. Any screen that sets a tab
 * (every screen of the app proper does) takes the class off again.
 */
function setOnboarding(on) {
  document.body.classList.toggle("onboarding", !!on);
}

// Which setup screen this tab is on, so a reload lands back on it. Two
// steps keep nothing until their button is pressed (the Client ID, and
// the optional Last.fm key), so without this a reload on step 2 went
// back to step 1 and a reload on step 3 skipped ahead to step 4.
// sessionStorage: it belongs to this tab's setup and nothing else.
const ONBOARD_STEP_KEY = "deepdive_onboard_step";
function onboardStepSaved() {
  try { return sessionStorage.getItem(ONBOARD_STEP_KEY) || ""; } catch { return ""; }
}

/** Step 1, or step 2 if this tab was on it when it reloaded. */
function renderSetupResume() {
  return onboardStepSaved() === "client" ? renderClientStep() : renderSetup();
}

/** Step 4, or the optional step 3 if this tab was on it when it reloaded. */
function renderConnectResume() {
  return (onboardStepSaved() === "lastfm" && !lastfm.getKey()) ? renderLastfmStep() : renderConnect();
}

/** What's wrong with a 32-character hex value, in words. */
// Last.fm answered and said no. The shared secret is the usual mix-up:
// it sits right under the key on Last.fm's page and looks the same.
const LASTFM_KEY_REFUSED = "Last.fm doesn't recognise that key, so it wasn't saved. Check you copied the API key, not the shared secret.";
function hexKeyProblem(what, v) {
  return v.length === 32
    ? `${what} uses only the numbers 0 to 9 and the letters a to f.`
    : `${what} is 32 letters and numbers. This one is ${v.length}.`;
}

function onboardShell(step, body) {
  setOnboarding(true);
  try { sessionStorage.setItem(ONBOARD_STEP_KEY, step); } catch { /* storage blocked: a reload starts the step over */ }
  const n = ONBOARD_STEPS.indexOf(step) + 1;
  return `
    <div class="onboard">
      <div class="onboard-top">
        <span class="onboard-step">Step ${n} of ${ONBOARD_STEPS.length}</span>
      </div>
      <div class="onboard-dots" aria-hidden="true">${ONBOARD_STEPS.map((s, i) =>
        `<i class="${i < n ? "on" : ""}"></i>`).join("")}</div>
      ${body}
    </div>`;
}

// ---- restore during setup ----
//
// Joseph, 15 Nov: "why can't I use my export import tool first thing
// to not set everything up?" Offered on the first screen and on step 1.
// A backup from 2.9.155 on carries the Client ID and Last.fm key, so a
// restore skips the rest of setup. The Spotify app still needs this
// shell's redirect URI (deepdive://callback in the native app); Connect
// says what to do if Spotify refuses it.
function restoreBlockHtml() {
  return `
    <div class="onboard-restore">
      <p class="onboard-hint">Set up DeepDive before? Restore your backup to skip this.</p>
      <button class="btn btn-secondary" id="onboard-restore">Restore from a backup</button>
      <p class="onboard-check" id="onboard-restore-status" aria-live="polite"></p>
      <input type="file" id="onboard-restore-file" accept="application/json,.json" class="hidden">
    </div>`;
}

function wireRestore() {
  wireBackupImport(document.getElementById("onboard-restore-file"), document.getElementById("onboard-restore"), {
    importData: history.importData,
    feedback: (text, error) => {
      const note = document.getElementById("onboard-restore-status");
      if (!note) return;
      note.className = "onboard-check" + (error ? " bad" : "");
      note.textContent = text;
    },
    onImported: () => {
      document.dispatchEvent(new Event("deepdive-settings-restored"));
      markLandingSeen();
      if (!auth.getClientId()) {
        // A backup from before 2.9.155 has the crate and history but no
        // Client ID: keep them and carry on with setup.
        renderSetup();
        flash("Backup restored. It has no Client ID, so set up Spotify below.");
        return;
      }
      if (lastfm.getKey()) renderConnect(); else renderLastfmStep();
      flash("Backup restored. Connect Spotify to finish.");
    },
  });
}

/** Step 1: create the Spotify app. */
function renderSetup() {
  setTitle("DeepDive · Set up");
  const rUri = auth.redirectUri();
  root.innerHTML = onboardShell("spotify", `
    <h1 class="onboard-title">Make a Spotify app</h1>
    <p class="onboard-lede">DeepDive runs on an app of your own, so your listening is never pooled with anyone else's. It's a short form, and you only fill it in once.</p>
    <ol class="onboard-list">
      <li>Open the dashboard and choose <strong>Create app</strong>. Any name will do.</li>
      <li>Under <strong>Redirect URIs</strong>, paste this address, then save.</li>
    </ol>
    <div class="onboard-copy">
      <code id="onboard-uri">${esc(rUri)}</code>
      <button class="btn btn-ghost btn-small" id="onboard-copy-btn">Copy</button>
    </div>
    <p class="onboard-hint">It has to match exactly, down to the slash at the end.</p>
    <div class="onboard-actions">
      <a class="btn btn-ghost" href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener">Open the dashboard</a>
      <button class="btn btn-primary" id="onboard-next">I've done this</button>
    </div>
    ${restoreBlockHtml()}`);
  wireRestore();
  document.getElementById("onboard-copy-btn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    try { await navigator.clipboard.writeText(rUri); btn.textContent = "Copied"; }
    catch (err) {
      // No clipboard access: select it so a long-press copies it.
      const r = document.createRange(); r.selectNodeContents(document.getElementById("onboard-uri"));
      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
      btn.textContent = "Selected";
    }
    setTimeout(() => { btn.textContent = "Copy"; }, 1800);
  });
  document.getElementById("onboard-next").addEventListener("click", () => renderClientStep());
}

/** Step 2: the Client ID, checked as it's typed. */
function renderClientStep() {
  setTitle("DeepDive · Set up");
  root.innerHTML = onboardShell("client", `
    <h1 class="onboard-title">Paste your Client ID</h1>
    <p class="onboard-lede">It's on your app's page in the dashboard, under Basic Information. You don't need the client secret.</p>
    <label class="onboard-field">
      <span>Client ID</span>
      <input type="text" id="client-id-input" value="${esc(auth.getClientId() || "")}" placeholder="32 letters and numbers" autocomplete="off" spellcheck="false" autocapitalize="off">
    </label>
    <p class="onboard-check" id="client-id-check" aria-live="polite"></p>
    <div class="onboard-actions">
      <button class="btn btn-ghost" id="onboard-back">Back</button>
      <button class="btn btn-primary" id="save-creds-btn" disabled>Continue</button>
    </div>`);
  const input = document.getElementById("client-id-input");
  const note = document.getElementById("client-id-check");
  const go = document.getElementById("save-creds-btn");
  const check = () => {
    const v = input.value.trim();
    const ok = CLIENT_ID_RE.test(v);
    go.disabled = !ok;
    note.className = "onboard-check" + (v && !ok ? " bad" : ok ? " good" : "");
    note.textContent = !v ? "" : ok ? "That looks right."
      : hexKeyProblem("A Client ID", v);
  };
  input.addEventListener("input", check);
  check();
  document.getElementById("onboard-back").addEventListener("click", () => renderSetup());
  go.addEventListener("click", () => {
    const v = input.value.trim();
    if (!CLIENT_ID_RE.test(v)) return;
    auth.setClientId(v);
    renderLastfmStep();
  });
}

/** Step 3: Last.fm, optional, with skipping as good an answer as saving. */
function renderLastfmStep() {
  setTitle("DeepDive · Set up");
  root.innerHTML = onboardShell("lastfm", `
    <h1 class="onboard-title">Add Last.fm <span class="onboard-optional">optional</span></h1>
    <p class="onboard-lede">Spotify no longer says what's popular or who sounds like whom. Last.fm does, and with a key you get Dips, Multi-Dips, recommendations and genre mixes.</p>
    <p class="onboard-hint">Create an API account at <a href="https://www.last.fm/api/account/create" target="_blank" rel="noopener">last.fm/api</a> and copy the API key. It's approved straight away. You can add it later in Settings.</p>
    <label class="onboard-field">
      <span>Last.fm API key</span>
      <input type="text" id="lastfm-key-input" value="${esc(lastfm.getKey() || "")}" placeholder="32 letters and numbers" autocomplete="off" spellcheck="false" autocapitalize="off">
    </label>
    <p class="onboard-check" id="lastfm-key-check" aria-live="polite"></p>
    <div class="onboard-actions">
      <button class="btn btn-ghost" id="onboard-skip">Skip for now</button>
      <button class="btn btn-primary" id="onboard-save-lastfm" disabled>Save key</button>
    </div>`);
  const input = document.getElementById("lastfm-key-input");
  const note = document.getElementById("lastfm-key-check");
  const save = document.getElementById("onboard-save-lastfm");
  const check = () => {
    const v = input.value.trim();
    const ok = CLIENT_ID_RE.test(v);
    save.disabled = !ok;
    note.className = "onboard-check" + (v && !ok ? " bad" : ok ? " good" : "");
    note.textContent = !v ? "" : ok ? "That looks right."
      : hexKeyProblem("A Last.fm key", v);
  };
  input.addEventListener("input", check);
  check();
  // Wrapped: handed straight to addEventListener, renderConnect would
  // take the click event as an error message.
  document.getElementById("onboard-skip").addEventListener("click", () => renderConnect());
  save.addEventListener("click", async () => {
    const v = input.value.trim();
    if (!CLIENT_ID_RE.test(v)) return;
    save.disabled = true;
    note.className = "onboard-check";
    note.textContent = "Checking the key with Last.fm…";
    const result = await lastfm.checkKey(v);
    if (result === "invalid") {
      save.disabled = false;
      note.className = "onboard-check bad";
      note.textContent = LASTFM_KEY_REFUSED;
      return;
    }
    lastfm.setKey(v);
    renderConnect();
  });
}

/**
 * What a failed sign-in means, in words. The codes come from Spotify's
 * redirect (access_denied), from our own state check, or from the token
 * exchange. Until 2.9.159 the raw code was shown after "Spotify said:",
 * so a mismatched state read "Spotify said: state_mismatch" (Spotify
 * said no such thing) and a refused exchange showed a line of JSON.
 */
export function connectErrorText(code) {
  const c = String(code || "");
  if (c === "access_denied") return "Spotify wasn't given access. Connect again when you're ready.";
  if (c === "state_mismatch") return "That sign-in didn't match the one DeepDive started, so it wasn't used. Connect again.";
  if (c === "connect_failed") return "DeepDive couldn't finish connecting. Connect again.";
  if (c.startsWith("token_exchange_failed")) {
    if (/invalid_client/.test(c)) return "Spotify doesn't recognise this Client ID. Go back to step 1 and check it.";
    return "Spotify didn't accept the sign-in. Connect again, and if it happens twice, check the steps before this one.";
  }
  return `Spotify said: ${c}. Connect again, or check the steps before this one.`;
}

/**
 * Step 4: connect.
 *
 * A wrong redirect address never comes back here: Spotify stops on its
 * own page with "Invalid redirect URI". So the likely problem is named
 * before the button, not after it.
 */
function renderConnect(error = "") {
  setTitle("DeepDive");
  const hasId = !!auth.getClientId();
  root.innerHTML = onboardShell("connect", `
    <div class="onboard-connect">
      <h1 class="onboard-title">Connect Spotify</h1>
      <p class="onboard-lede">Spotify will ask you to allow DeepDive into your library and playlists. Nothing is changed without you choosing it.</p>
      ${error ? `<p class="onboard-check bad">${esc(connectErrorText(error))}</p>` : ""}
      <div class="onboard-actions onboard-actions-center">
        <button class="btn btn-primary" id="connect-btn">Connect Spotify</button>
      </div>
      <p class="onboard-hint">If Spotify says <em>Invalid redirect URI</em>, the address from step 1 wasn't saved exactly. ${hasId ? `<button class="btn-link" id="onboard-restart">Go back to step 1</button>` : ""}</p>
    </div>`);
  document.getElementById("connect-btn").addEventListener("click", async () => {
    try { await auth.beginLogin(); }
    catch (e) { flash(`Couldn't start login: ${e.message}`, true); }
  });
  document.getElementById("onboard-restart")?.addEventListener("click", () => renderSetup());
}

// ============================================================
// Home (search + autofill + recommendations + To-Dive)
// ============================================================
/**
 * How many tiles fit in a row at this width.
 *
 * Home shows one row of each thing, so it has to agree with the CSS or
 * it leaves a half-empty row. The grid is `auto-fill` with a 230px
 * minimum inside a measure of `clamp(860px, 88vw, 1440px)`, so this
 * mirrors that rather than guessing at breakpoints — which is what left
 * every width between the old steps either cramped or sparse.
 */
function columnsAtWidth() {
  if (typeof window === "undefined") return 2;
  const vw = window.innerWidth;
  if (vw < 900) return 2;
  const measure = Math.min(1440, Math.max(860, vw * 0.88));
  const gutters = 56;
  return Math.max(2, Math.floor((measure - gutters) / 240));
}

/**
 * The search field, shared by Home and Dives.
 *
 * Home keeps one because searching an artist is what people open
 * DeepDive to do, and burying it a tab deep would be perverse. Dives
 * keeps the same one because that's where you land when you came
 * specifically to dive.
 */
/**
 * @param options  Show the dive-options gear. Multi-Dip has its own
 *                 settings on the page, so the gear there would open a
 *                 dialog about a dive that isn't about to happen —
 *                 which is why it appeared to do nothing.
 */
function searchShellHtml({ options = true } = {}) {
  return `
    <div class="search-shell">
      <div class="search-pill-form">
        <input type="text" id="artist-input" placeholder="Search for an artist" autocomplete="off" autofocus>
        ${options ? `<button type="button" class="settings-icon-btn" id="settings-toggle-btn" aria-label="Search options" title="Search options">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>
        </button>` : ""}
        <button type="button" class="search-icon-btn" id="search-go-btn" aria-label="Search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        </button>
      </div>
      <div class="autofill-list" id="autofill-list"></div>
    </div>`;
}

/**
 * A destination row: what it is, what it does, and a chevron.
 *
 * These were three identical pills with a single warning floating above
 * all of them — so a full library scan, which is the most expensive
 * thing in the app, looked exactly like opening a list of pins. Each
 * row carries its own description now, which is where the cost belongs.
 *
 * Same shape as the settings rows; the classes are shared deliberately
 * so the two pages don't drift apart.
 *
 * The id arrives as a literal attribute string rather than a value to
 * interpolate, so `id="go-scrub"` still appears in the source and the
 * getElementById orphan audit can see it.
 */
function navRow(idAttr, title, detail, { disabled = false, tone = "" } = {}) {
  return `
    <button class="set-row set-row-nav${tone ? ` dive-option dive-${tone}` : ""}" ${idAttr}${disabled ? " disabled" : ""}>
      <span class="set-row-text">
        <span class="set-row-title">${title}</span>
        <span class="set-row-detail">${esc(detail)}</span>
      </span>
      <span class="set-row-chevron" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>
      </span>
    </button>`;
}

/** A row heading that links through to the destination owning it. */
function sectionHead(title, qual, tab, linkText) {
  return `
    <div class="row-head">
      <h2>${esc(title)}</h2>
      ${qual ? `<span class="qual">${esc(qual)}</span>` : ""}
      <button class="row-more" data-tab="${esc(tab)}">${esc(linkText)}</button>
    </div>`;
}

/**
 * Home is a summary now: a search field and a taste of each
 * destination. It had become the entire app on one page, which is why
 * everything else was hard to find — there was nowhere else to look.
 */
async function renderHome() {
  setTitle("DeepDive");
  setActiveTab("home");
  root.innerHTML = `
    ${rateLimitBanner()}
    ${scopeBanner()}
    <div id="api-banner">${apiBannerHtml()}</div>
    ${searchShellHtml({ options: false })}
    <div id="suggestions-row"></div>
    <div id="home-mixes"></div>`;

  wireSearchBar();
  wireApiBanner();
  wireScopeBanner();
  if (demo.demoActive()) return;
  loadSuggestions({ compact: true });
  // One row of cards, whatever a row holds at this width — the sampler
  // card takes the first slot.
  const perRow = columnsAtWidth();
  loadPlaylistCards({ into: "home-mixes", limit: perRow, headHtml: sectionHead("Mixes", "made from what you've saved", "mixes", "All mixes") });
}

/**
 * Everything about diving in one place. The things that start listening
 * come first: one artist through search, then a whole bill through
 * Multi-Dip, then the artists waiting in the suggestion list. Crate and
 * history are places to resume or look back; the hours-long library scan
 * is deliberately last rather than presented as the first alternative.
 */
async function renderDives() {
  setTitle("DeepDive · Dives");
  setActiveTab("dives");
  root.innerHTML = `
    ${rateLimitBanner()}
    ${scopeBanner()}
    <div id="api-banner">${apiBannerHtml()}</div>
    ${searchShellHtml({ options: false })}
    <div class="set-group dive-feature-group">
      <div class="set-group-label">For the whole bill</div>
      ${lastfm.hasKey() || demo.demoActive()
        ? navRow('id="go-show"', "Multi-Dip", "Build one playlist in show order, with more time for the acts you care about.", { tone: "blue" })
        : navRow('id="go-show"', "Multi-Dip", NEEDS_LASTFM_FULL, { disabled: true, tone: "blue" })}
    </div>
    <div id="suggestions-row"></div>
    <div class="set-group set-group-spaced">
      <div class="set-group-label">Your dives</div>
      ${navRow('id="go-pins"', "Crate", "Everyone you've put aside to get to, with Up next at the top.", { tone: "teal" })}
      ${navRow('id="go-history"', "Dive history", "What you've dived, what DeepDive built, and how to undo it.", { tone: "purple" })}
      ${navRow('id="go-refresh"', "Refresh dive playlists", "Take out songs you've liked since, and add anything new.", { tone: "gold" })}
    </div>
    ${showIncomplete() ? `
    <div class="set-group">
      <div class="set-group-label">Unfinished</div>
      ${navRow('id="go-scrub"', "Duplicate scan", "Find alternate releases of songs you already like, then mark those copies as liked too. Costs roughly one request per release across every artist you've liked.", { tone: "gold" })}
    </div>` : ""}`;

  wireSearchBar();
  wireApiBanner();
  wireScopeBanner();
  document.getElementById("go-scrub")?.addEventListener("click", () => demo.demoActive() ? renderDemo("scan") : renderScrubForm());
  document.getElementById("go-show")?.addEventListener("click", () => demo.demoActive() ? renderDemo("multidip") : renderShow());
  document.getElementById("go-history")?.addEventListener("click", () => renderHistory());
  document.getElementById("go-refresh")?.addEventListener("click", () => renderRefresh({ from: "dives" }));
  document.getElementById("go-pins")?.addEventListener("click", () => demo.demoActive() ? renderDemo("crate") : renderCrate());
  if (demo.demoActive()) return;
  loadSuggestions({ showAllPins: true });
}

// ---- refresh dive playlists ----
//
// Joseph, 15 Nov: a refresh for full-dive playlists that runs over all
// of them, or the ones picked, using the likes pulled in since. The
// rules live in refresh.js; this is the screen, the job view and the
// confirmation. Nothing changes on Spotify until the plan is accepted.

// Kept across redraws of the picker, so a slow playlist read can't
// reset what was ticked.
let _refreshFound = null;
let _refreshPicked = new Set();
let _refreshCheckNew = false;
let _refreshCancelled = false;
// Where a refresh goes back to: the picker (from Dives), or the
// DeepDive playlists screen when one row's Refresh started it.
let _refreshFrom = "dives";

async function renderRefresh({ from = null } = {}) {
  if (from) _refreshFrom = from;
  setTitle("DeepDive · Refresh dive playlists");
  setActiveTab(_refreshFrom === "playlists" ? "settings" : "dives");
  root.innerHTML = `
    <div class="card">
      <h1>Refresh dive playlists</h1>
      <p class="muted">Takes out songs you've liked since the dive.</p>
      <div class="set-group" style="margin-top:20px;">
        ${settingRow({
          title: "Add new releases",
          detail: "Dives the artist again. Pick one playlist to use it.",
          control: setSwitch('id="refresh-new"', _refreshCheckNew),
        })}
      </div>
      <div class="crate-header"><span class="label">Playlists</span>
        <button class="btn-link hidden" id="refresh-all">Select all</button></div>
      <div id="refresh-list"><p class="empty-note">Finding your dive playlists…</p></div>
      <div class="flash hidden" id="refresh-msg"></div>
      <div class="actions">
        <button class="btn btn-primary" id="refresh-go" disabled>Refresh</button>
        <button class="btn btn-ghost" id="refresh-out">Back</button>
      </div>
    </div>`;

  document.getElementById("refresh-new")?.addEventListener("change", (e) => { _refreshCheckNew = e.target.checked; });
  const list = document.getElementById("refresh-list");
  const go = document.getElementById("refresh-go");
  const allBtn = document.getElementById("refresh-all");
  const sync = () => {
    const n = _refreshPicked.size;
    // The count lives in the ticks; in the label it wrapped on a phone.
    go.disabled = !n;
    // New releases only for a single playlist (Joseph, 15 Nov).
    const newBox = document.getElementById("refresh-new");
    if (newBox) {
      const allowed = refresh.canAddNewReleases(n);
      newBox.disabled = !allowed;
      newBox.closest(".set-row")?.classList.toggle("is-disabled", !allowed);
      if (!allowed && newBox.checked) { newBox.checked = false; _refreshCheckNew = false; }
    }
    if (allBtn && _refreshFound) {
      allBtn.textContent = n === _refreshFound.length ? "Select none" : "Select all";
    }
  };
  // Delegated once from the list, which is rebuilt rather than patched.
  list.addEventListener("change", (e) => {
    const box = e.target.closest("[data-refresh-pl]");
    if (!box) return;
    if (box.checked) _refreshPicked.add(box.dataset.refreshPl);
    else _refreshPicked.delete(box.dataset.refreshPl);
    sync();
  });
  allBtn?.addEventListener("click", () => {
    if (!_refreshFound) return;
    const all = _refreshPicked.size !== _refreshFound.length;
    _refreshPicked = new Set(all ? _refreshFound.map((p) => p.id) : []);
    list.querySelectorAll("[data-refresh-pl]").forEach((b) => { b.checked = all; });
    sync();
  });
  go.addEventListener("click", () => startRefresh());
  document.getElementById("refresh-out").addEventListener("click", () => {
    if (_refreshFrom === "playlists") renderPlaylists();
    else renderDives();
  });

  if (demo.demoActive()) {
    list.innerHTML = `<p class="empty-note">Dive playlists show here with a Spotify connection.</p>`;
    return;
  }
  try {
    const own = await client.listOwnPlaylists();
    const divedNames = history.listDives().map((d) => d.artistName);
    const found = refresh.pickDivePlaylists(own, divedNames);
    // A previous visit's selection survives only for playlists still there.
    const ids = new Set(found.map((p) => p.id));
    _refreshPicked = _refreshFound
      ? new Set([..._refreshPicked].filter((id) => ids.has(id)))
      : new Set(ids);
    _refreshFound = found;
    if (!document.body.contains(list)) return;
    if (!found.length) {
      list.innerHTML = `<p class="empty-note">No dive playlists yet. Make one from a dive's results.</p>`;
      sync();
      return;
    }
    list.innerHTML = found.map((p) => trackRow(
      { id: p.id, name: p.artistName, album: { image_url: p.image, name: `${p.tracks} song${p.tracks === 1 ? "" : "s"}` } },
      { cls: "refresh-row", attr: "data-refresh-pl" })).join("");
    list.querySelectorAll("[data-refresh-pl]").forEach((b) => { b.checked = _refreshPicked.has(b.dataset.refreshPl); });
    allBtn?.classList.remove("hidden");
    sync();
  } catch (e) {
    const info = explainError(e);
    list.innerHTML = `<p class="empty-note">Couldn't read your playlists. ${esc(info.headline)}.</p>`;
  }
}

/** After a refresh, or a cancelled one: back to where it started. */
function refreshDone() {
  if (_refreshFrom === "playlists") renderPlaylists();
  else renderRefresh();
}

/**
 * One playlist, straight from the DeepDive playlists screen. Joseph,
 * 23 Nov: opening the picker with one ticked "didn't just do the
 * playlist I said". The review still comes before anything changes.
 */
function refreshOne(p) {
  _refreshFrom = "playlists";
  startRefresh([{ id: p.id, name: p.name, artistName: p.dive.artistName, url: p.url, tracks: p.tracks, image: p.image }], { checkNew: false });
}

async function startRefresh(only = null, { checkNew: forceNew = null } = {}) {
  const chosen = only || (_refreshFound || []).filter((p) => _refreshPicked.has(p.id));
  if (!chosen.length || blockedByRateLimit()) return;
  const checkNew = (forceNew === null ? _refreshCheckNew : forceNew) && refresh.canAddNewReleases(chosen.length);
  _refreshCancelled = false;
  showDiveScreen("Refreshing dive playlists…", () => { _refreshCancelled = true; refreshDone(); });
  setDiveHeading("Refreshing dive playlists");
  const dives = history.listDives();
  const opts = optionsForIntent(savedIntentId(), savedCustomOpts());
  // Each playlist is one slice of the bar; a re-dive fills its slice
  // with the dive's own progress.
  const slice = (i, frac) => Math.min(99, Math.round(5 + ((i + frac) / chosen.length) * 94));
  let result;
  try {
    await preflight();
    result = await refresh.planRefresh(client, chosen, {
      checkNew,
      isCancelled: () => _refreshCancelled,
      getLiked: () => libraryCache.getLikedTracks({
        onProgress: (done, total) => updateDiveScreen(total ? Math.min(5, Math.floor(done / total * 5)) : 0,
          total ? `Syncing your Liked Songs… ${done} of ${total}` : "Syncing your Liked Songs…"),
      }),
      dive: async (p) => {
        const i = chosen.indexOf(p);
        const known = dives.find((d) => d.artistId && (d.artistName || "").toLowerCase() === p.artistName.toLowerCase());
        if (known) rememberArtistChoice(p.artistName, { id: known.artistId });
        const artist = await lookupArtist(p.artistName);
        if (!artist) throw new Error(`Spotify couldn't find ${p.artistName}.`);
        if (artist.closestMatch) throw new Error(`Spotify has no artist called ${p.artistName}.`);
        const photo = largestImage(artist.images);
        if (photo) showOnlyDiveImage(photo);
        return search.runSearch(client, p.artistName, {
          ...opts,
          libraryCache,
          resolvedArtist: artist,
          isCancelled: () => _refreshCancelled,
          onProgress: (pct, stage) => updateDiveScreen(slice(i, pct / 100), `${p.artistName} · ${stage}`),
        });
      },
      onProgress: ({ step, done, total, playlist }) => {
        if (step === "playlist") updateDiveScreen(slice(done, 0), `Checking ${playlist.artistName} · ${done + 1} of ${total}`);
      },
    });
  } catch (e) {
    hideDiveScreen();
    if (!_refreshCancelled) renderProgressError(e.message || String(e), e);
    return;
  }
  hideDiveScreen();
  if (_refreshCancelled && !result.plans.length) return;
  renderRefreshReview(result, { checkNew });
}

function renderRefreshReview({ plans, cancelled }, { checkNew }) {
  setTitle("DeepDive · Refresh dive playlists");
  const changing = plans.filter((p) => !p.error && (p.remove.length || p.add.length));
  const removes = changing.reduce((n, p) => n + p.remove.length, 0);
  const adds = changing.reduce((n, p) => n + p.add.length, 0);
  const failed = plans.filter((p) => p.error);
  const line = (p) => {
    if (p.error) return `Couldn't check: ${p.error}`;
    const parts = [];
    if (p.remove.length) parts.push(`take out ${p.remove.length} you've liked`);
    if (p.add.length) parts.push(`add ${p.add.length} new`);
    return parts.length ? parts.join(", ").replace(/^./, (c) => c.toUpperCase()) : "Nothing to change";
  };
  const summary = [
    removes ? `${removes} song${removes === 1 ? "" : "s"} to take out` : "",
    adds ? `${adds} to add` : "",
  ].filter(Boolean).join(", ");
  root.innerHTML = `
    <div class="card">
      <h1>${changing.length ? summary : "Already up to date"}</h1>
      <p class="muted">${cancelled ? `Stopped after ${plans.length} playlist${plans.length === 1 ? "" : "s"}. ` : ""}${changing.length
        ? `${changing.length} of ${plans.length} playlist${plans.length === 1 ? "" : "s"} will change. Nothing changes until you apply it.`
        : checkNew ? "No liked songs to take out and nothing new to add." : "No liked songs to take out."}</p>
      <div id="refresh-plan">
        ${plans.filter((p) => p.error || p.remove.length || p.add.length).map((p) => trackRow(
          { id: p.playlist.id, name: p.playlist.artistName, album: { image_url: p.playlist.image, name: line(p) } },
          { checkbox: false, cls: p.error ? "refresh-row is-error" : "refresh-row" })).join("")}
      </div>
      <div class="actions">
        ${changing.length ? `<button class="btn btn-primary" id="refresh-apply">Apply</button>` : ""}
        <button class="btn btn-ghost" id="refresh-back">Back</button>
      </div>
    </div>`;
  document.getElementById("refresh-back").addEventListener("click", () => refreshDone());
  document.getElementById("refresh-apply")?.addEventListener("click", async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    btn.textContent = "Applying…";
    const results = await refresh.applyRefresh(client, changing, {
      onProgress: ({ done, total }) => { btn.textContent = `Applying ${Math.min(done + 1, total)} of ${total}…`; },
    });
    const ok = results.filter((r) => !r.error);
    const bad = results.filter((r) => r.error);
    const out = ok.reduce((n, r) => n + r.removed, 0);
    const added = ok.reduce((n, r) => n + r.added, 0);
    if (ok.length) {
      history.recordAction({
        type: "refresh",
        label: `Refreshed ${ok.length} dive playlist${ok.length === 1 ? "" : "s"}: ${out} out, ${added} in`,
        undoable: false,
      });
    }
    showActionResult({
      headline: bad.length ? `${ok.length} of ${results.length} updated` : "Playlists updated",
      detail: [`Took out ${out}`, added ? `added ${added}` : "",
        bad.length ? `${bad.map((r) => r.playlist.artistName).join(", ")} failed: ${bad[0].error}` : ""]
        .filter(Boolean).join(", ") + ".",
      ok: !bad.length,
    });
    refreshDone();
  });
  if (failed.length && !changing.length) flash(`${failed.length} playlist${failed.length === 1 ? "" : "s"} couldn't be checked.`, true);
}

// ---- DeepDive playlists ----
//
// Joseph, 23 Nov: "I pressed the button and they appeared below, I
// would want it to be a different screen", plus a refresh for dives and
// a way to drop ones older than 30 days. Rules in playlists.js.

let _plDating = null;  // the running date lookup, so a redraw doesn't start a second

// Songs and age only. The name says dip or mix, and the refresh
// button marks a dive; a kind label pushed the date off a phone.
function playlistSub(p, dates) {
  return [`${p.tracks} song${p.tracks === 1 ? "" : "s"}`, ddPlaylists.ageLabel(dates[p.id])].filter(Boolean).join(" · ");
}

const ICON_REFRESH = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/></svg>`;
const ICON_REMOVE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>`;

function playlistRowHtml(p, dates) {
  const shown = p.name.replace(/^deepdive\s*·\s*/i, "") || p.name;
  const sub = playlistSub(p, dates);
  const art = p.image
    ? `<img src="${esc(p.image)}" alt="" class="track-art" loading="lazy">`
    : `<span class="track-art-fallback"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg></span>`;
  const open = p.url ? `href="${esc(p.url)}" data-spotify` : "";
  return `
    <div class="ddpl-row" data-pl-row="${esc(p.id)}">
      <a class="ddpl-open" ${open} aria-label="Open ${esc(shown)} in Spotify">
        ${art}
        <span class="track-meta">
          <span class="track-name">${esc(shown)}</span>
          <span class="track-sub" data-pl-sub>${esc(sub)}</span>
        </span>
      </a>
      <div class="ddpl-actions">
        ${p.dive ? `<button class="ddpl-icon" data-pl-refresh="${esc(p.id)}" aria-label="Refresh ${esc(shown)}" title="Refresh">${ICON_REFRESH}</button>` : ""}
        <button class="ddpl-icon" data-pl-remove="${esc(p.id)}" aria-label="Remove ${esc(shown)}" title="Remove">${ICON_REMOVE}</button>
      </div>
    </div>`;
}

async function renderPlaylists() {
  setTitle("DeepDive · Playlists");
  setActiveTab("settings");
  root.innerHTML = `
    <div class="card">
      <h1>DeepDive playlists</h1>
      <p class="muted" id="pl-count">Finding them…</p>
      <div class="actions hidden" id="pl-bulk">
        <button class="btn btn-ghost btn-small hidden" id="pl-rm-old"></button>
        <button class="btn btn-ghost btn-small" id="pl-rm-all"></button>
      </div>
      <div id="pl-list"></div>
      <div class="actions"><button class="btn btn-ghost" data-tab="settings">Back to settings</button></div>
    </div>`;
  const list = document.getElementById("pl-list");
  const count = document.getElementById("pl-count");
  if (demo.demoActive()) {
    count.textContent = "Your DeepDive playlists show here with a Spotify connection.";
    return;
  }

  let found;
  try {
    const own = await client.listOwnPlaylists();
    found = ddPlaylists.deepdivePlaylists(own, history.listDives().map((d) => d.artistName));
  } catch (e) {
    const info = explainError(e);
    if (document.body.contains(count)) count.textContent = `Couldn't read your playlists. ${info.headline}.`;
    return;
  }
  if (!document.body.contains(list)) return;

  const dates = ddPlaylists.knownDates(found, ddPlaylists.loadDates(), history.listCreatedPlaylists());
  let shown = ddPlaylists.sortByDate(found, dates);

  const paint = () => {
    count.textContent = shown.length
      ? `${shown.length} playlist${shown.length === 1 ? "" : "s"}`
      : "No DeepDive playlists.";
    list.innerHTML = shown.map((p) => playlistRowHtml(p, dates)).join("");
    paintBulk();
  };
  const paintBulk = () => {
    const bulk = document.getElementById("pl-bulk");
    const oldBtn = document.getElementById("pl-rm-old");
    const allBtn = document.getElementById("pl-rm-all");
    if (!bulk || bulk.dataset.busy) return;
    bulk.classList.toggle("hidden", shown.length < 2);
    allBtn.textContent = `Remove all ${shown.length}`;
    const old = ddPlaylists.oldPlaylists(shown, dates);
    const pending = ddPlaylists.needsDate(shown, dates).length;
    oldBtn.classList.toggle("hidden", !old.length && !pending);
    oldBtn.disabled = !old.length;
    oldBtn.textContent = old.length
      ? `Remove ${old.length} older than ${ddPlaylists.OLD_DAYS} days`
      : `Checking dates… ${shown.length - pending} of ${shown.length}`;
  };
  paint();

  const removeMany = async (targets, btn, label) => {
    const bulk = document.getElementById("pl-bulk");
    bulk.dataset.busy = "1";
    bulk.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    let done = 0, failed = 0;
    for (const p of targets) {
      btn.textContent = `Removing ${done + failed + 1} of ${targets.length}…`;
      try {
        await client.deletePlaylist(p.id);
        done++;
        shown = shown.filter((x) => x.id !== p.id);
        document.querySelector(`[data-pl-row="${CSS.escape(p.id)}"]`)?.remove();
      } catch (e) {
        failed++;
        console.warn("[DeepDive] couldn't remove playlist", p.id, e);
        if (e && e.status === 429) break;
      }
    }
    delete bulk.dataset.busy;
    if (!document.body.contains(list)) return;
    paint();
    flash(failed
      ? `Removed ${done}. ${failed} couldn't be removed.`
      : `Removed ${done} ${label}${done === 1 ? "" : "s"}.`, !!failed);
  };

  // currentTarget is null once the handler awaits, so take the button first.
  document.getElementById("pl-rm-all").addEventListener("click", async (ev) => {
    const btn = ev.currentTarget;
    const targets = [...shown];
    const ok = await confirmDialog({
      title: `Remove all ${targets.length} playlists?`,
      body: "They'll be removed from your Spotify library. This can't be undone from here.",
      confirmLabel: "Remove all", danger: true,
    });
    if (ok) removeMany(targets, btn, "playlist");
  });
  document.getElementById("pl-rm-old").addEventListener("click", async (ev) => {
    const btn = ev.currentTarget;
    const targets = ddPlaylists.oldPlaylists(shown, dates);
    if (!targets.length) return;
    const ok = await confirmDialog({
      title: `Remove ${targets.length} older than ${ddPlaylists.OLD_DAYS} days?`,
      body: "They'll be removed from your Spotify library. This can't be undone from here.",
      confirmLabel: "Remove", danger: true,
    });
    if (ok) removeMany(targets, btn, "playlist");
  });

  // Delegated once: the list is repainted as dates arrive.
  list.addEventListener("click", async (e) => {
    const ref = e.target.closest("[data-pl-refresh]");
    if (ref) {
      const p = shown.find((x) => x.id === ref.dataset.plRefresh);
      if (p && p.dive) refreshOne(p);
      return;
    }
    const rm = e.target.closest("[data-pl-remove]");
    if (!rm) return;
    rm.disabled = true;
    try {
      await client.deletePlaylist(rm.dataset.plRemove);
      shown = shown.filter((x) => x.id !== rm.dataset.plRemove);
      rm.closest(".ddpl-row")?.remove();
      count.textContent = `${shown.length} playlist${shown.length === 1 ? "" : "s"}`;
      paintBulk();
      flash("Playlist removed.");
    } catch (err) {
      const info = explainError(err);
      flash(`${info.headline}. ${info.detail}`, true);
      rm.disabled = false;
    }
  });

  // Dates nobody has looked up yet: one small request each, kept after.
  const missing = ddPlaylists.needsDate(shown, dates);
  if (!missing.length || _plDating || limitedUntil() > Date.now()) return;
  _plDating = (async () => {
    const stored = ddPlaylists.loadDates();
    for (const p of missing) {
      if (!document.body.contains(list)) break;
      try {
        const at = await client.playlistFirstAddedAt(p.id);
        dates[p.id] = at || "";
        stored[p.id] = at || "";
        ddPlaylists.saveDates(stored);
      } catch (e) {
        console.warn("[DeepDive] couldn't date playlist", p.id, e);
        if (e && e.status === 429) break;
        continue;
      }
      const sub = list.querySelector(`[data-pl-row="${CSS.escape(p.id)}"] [data-pl-sub]`);
      if (sub) sub.textContent = playlistSub(p, dates);
      paintBulk();
    }
  })().finally(() => {
    _plDating = null;
    if (!document.body.contains(list)) return;
    // Newest first once everything has a date.
    shown = ddPlaylists.sortByDate(shown, dates);
    paint();
  });
}

// ---- export Liked Songs ----
//
// Joseph, 23 Nov: Exportify didn't work, and he wants the list to sort
// into radio stations. Layout and the Genres column: liked-export.js.

async function exportLikedSongs(btn, say) {
  if (!auth.isLoggedIn()) { flash("Connect Spotify first.", true); return; }
  btn.disabled = true;
  const label = btn.textContent;
  btn.textContent = "Exporting…";
  try {
    await readLibraryFullScreen();
    const tracks = (await libraryCache.peek()).filter((t) => t && t.id);
    if (!tracks.length) { say("No liked songs to export.", true); return; }
    if (lastfm.hasKey()) {
      await hydrateFromCache("tags", _genreTags);
      const missing = likedExport.untaggedArtists(tracks, _genreTags);
      let lookUp = missing.length > 0 && missing.length <= GENRE_AUTO_TOPUP;
      if (missing.length > GENRE_AUTO_TOPUP) {
        lookUp = await confirmDialog({
          title: `Look up genres for ${missing.length} artists?`,
          body: "Last.fm fills in the Genres column. It takes a few minutes.",
          confirmLabel: "Look them up",
          cancelLabel: "Export without",
        });
      }
      if (lookUp && !_genreFetching) {
        showDiveScreen("Finding your genres…", cancelGenreFetch);
        setDiveHeading("Finding your genres");
        try {
          await fetchGenreTags(missing, (done, total) => updateDiveScreen(
            Math.round((done / total) * 100), `Asking Last.fm about ${total} artists… ${done} done`));
        } catch (e) {
          flash(e.suspended ? "Last.fm rejected the key. Exporting without genres."
            : `Last.fm couldn't be reached. Exporting what it had.`, true);
        } finally {
          hideDiveScreen();
        }
      }
    }
    const res = await downloadFile(likedExport.likedFileName(),
      likedExport.likedSongsCsv(tracks, _genreTags), "text/csv;charset=utf-8");
    // A toast as well: Settings' own message line is at the bottom of
    // the page, out of sight from this row (Joseph: "it didn't tell me").
    const line = savedLine(res, `${tracks.length} liked songs`);
    say(line, !res.ok && !res.cancelled);
    flash(line, !res.ok && !res.cancelled);
  } catch (e) {
    if (e.name !== "AbortError") say(`Couldn't export: ${e.message || e}`, true);
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
}

/** Mixes — what Playlists were called — with the sampler alongside. */
async function renderMixes() {
  setTitle("DeepDive · Mixes");
  setActiveTab("mixes");
  root.innerHTML = `
    ${rateLimitBanner()}
    ${scopeBanner()}
    <div id="featured-mixes"></div>
    <div id="rec-section"></div>
    <div id="playlist-cards"></div>
    <div id="genre-section"></div>`;

  wireScopeBanner();
  renderFeaturedMixes();
  loadPlaylistCards();
  renderRecommendations();
  renderGenreSection();
}

// ---- playlist suggestion cards (2.3) ----
// Built entirely from the cached library: no API calls, instant, and
// available offline. A card is an offer rather than a playlist — nothing
// is created until it's confirmed, because silently adding playlists to
// someone's Spotify account on a single click would be presumptuous.
let _cards = [];
let _allCards = [];
const _featuredMixSeed = (Date.now() >>> 0) ^ Math.floor(Math.random() * 0xffffffff);

// Shown per load. Small enough to scan, with a much larger pool behind
// it so refreshing is worth doing.
// Ten, because the generated set is now 40-odd and six was a thin
// glimpse of it. These are the "random picks" below the two things you
// build yourself.
const CARDS_PER_LOAD = 10;

/**
 * @param into     Element id to render into; Mixes owns "playlist-cards",
 *                 Home borrows a different one for its short preview.
 * @param limit    How many cards to show. Home shows a taste, Mixes all.
 * @param headHtml Optional heading, so Home's preview can say where the
 *                 rest live rather than looking like the whole set.
 */
/**
 * One card of each kind, for the short row on Home.
 *
 * Drawing four from the one pool meant four variations on the same
 * idea — usually "everything you added in autumn" next to "their
 * tracks you own, oldest first". A sampler, something similar to what
 * you play, something from your library and a genre covers the whole
 * app in the same four tiles.
 *
 * Every kind is optional: no Last.fm key means no recommendation and no
 * genre, and the row fills from the library instead rather than showing
 * a gap.
 */
/**
 * The library as mixes should see it: without anything blocked from mixes.
 *
 * The filter used to live inside the Home/Mixes card loader only, so the
 * recommendations, genres, "If you like…" and Build your own all read the
 * raw library and put blocked artists straight back. Every mix source
 * goes through here instead. A track is dropped if any of its artists is
 * blocked, features included.
 */
function withoutMixBlocked(tracks) {
  const blocked = watchlist.blockedNameSet("mixes");
  if (!blocked.size || !tracks) return tracks || [];
  return tracks.filter((t) => !(t.artists || []).some(
    (a) => blocked.has((a.name || "").trim().toLowerCase())));
}

async function mixedRow(allCards, tracks, seed, limit) {
  const picked = [];
  const taken = new Set();
  const take = (card) => {
    if (!card || taken.has(card.id)) return false;
    taken.add(card.id);
    picked.push(card);
    return true;
  };
  const oneOf = (list) => (list && list.length
    ? list[Math.abs(seed + list.length) % list.length] : null);

  // Recommendations and genres are only there once Last.fm has been
  // asked, and asking here would turn opening Home into a fetch.
  try {
    if (_similarBySeed.size) {
      take(oneOf(insights.recommendationCards(tracks, _similarBySeed)));
    }
  } catch (e) { /* the row is still worth drawing */ }

  take(oneOf(allCards.filter((c) => !taken.has(c.id) && !c.isRecommendation
    && c.id !== "custom" && !String(c.id).startsWith("genre-"))));

  try {
    if (_genreTags.size) {
      take(oneOf(insights.genreCards(tracks, _genreTags, { limit: 40 })));
    }
  } catch (e) { /* as above */ }

  // Whatever is missing — no key, no cache — is filled from the pool, so
  // the row is always the width it should be.
  for (const c of insights.seededPick(allCards, allCards.length, seed)) {
    if (picked.length >= limit) break;
    take(c);
  }
  return picked.slice(0, limit);
}

/**
 * The first shelf on Mixes is the page's actual recommendation surface:
 * one place to sample the different ways DeepDive can build something.
 * The sections below remain complete catalogues of their own kind.
 *
 * It uses cached Last.fm data only. Opening Mixes must never quietly
 * launch the hundreds of requests needed to create that data.
 */
async function renderFeaturedMixes() {
  const el = document.getElementById("featured-mixes");
  if (!el) return;
  // Without Last.fm there is only one category to draw from, so a
  // cross-section shelf would merely repeat the Mix ideas directly below.
  if (!lastfm.hasKey()) { el.innerHTML = ""; return; }

  let cached = [];
  try { cached = await libraryCache.peek(); } catch (e) { cached = []; }
  if (!cached || !cached.length) { el.innerHTML = ""; return; }
  cached = withoutMixBlocked(cached);

  try {
    await hydrateFromCache("similar", _similarBySeed);
    await hydrateFromCache("tags", _genreTags);
  } catch (e) { /* available categories can still make the shelf */ }

  if (!_samplerPool.length) {
    try {
      const mixBlocked = watchlist.blockedNameSet("mixes");
      _samplerPool = insights.artistsBarelyExplored(cached, { maxTracks: 3, limit: 500 })
        .filter((a) => !mixBlocked.has((a.name || "").trim().toLowerCase()));
    } catch (e) { /* sampler is optional */ }
  }

  const libraryCards = insights.playlistCards(cached, { seed: _featuredMixSeed });
  const cards = await mixedRow(libraryCards, cached, _featuredMixSeed, 3);
  const sampler = _samplerPool.length >= 2 ? `
    <button class="pcard is-sampler" data-featured-sampler>
      <span class="pcard-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg></span>
      <span class="pcard-text">
        <span class="pcard-title">Sampler</span>
      <span class="pcard-sub">a few tracks each from artists you've barely heard</span>
      </span>
    </button>` : "";

  if (!sampler && !cards.length) { el.innerHTML = ""; return; }
  el.innerHTML = `
    <div class="row-head"><h2>Recommended</h2><span class="qual">from across your mixes</span></div>
    <div class="card-row featured-mix-row">
      ${sampler}
      ${cards.map((c, i) => `
        <button class="pcard" data-featured-card="${esc(c.id)}">
          ${cardArtBlock(c)}
          <span class="pcard-text">
            <span class="pcard-title">${esc(c.title)}</span>
            <span class="pcard-sub">${esc(c.subtitle)}</span>
          </span>
        </button>`).join("")}
    </div>`;

  el.querySelector("[data-featured-sampler]")?.addEventListener("click", () => openSampler(samplerSourceArtists()));
  el.querySelectorAll("[data-featured-card]").forEach((btn) =>
    btn.addEventListener("click", () =>
      openCardModal(cards.find((c) => c.id === btn.dataset.featuredCard))));
}

async function loadPlaylistCards({ into = "playlist-cards", limit = 0, headHtml = "" } = {}) {
  const el = document.getElementById(into);
  if (!el) return;
  el._cardLimit = limit;
  el._cardHead = headHtml;
  try {
    const cached = await Promise.race([
      libraryCache.peek(),
      new Promise((resolve) => setTimeout(() => resolve([]), 2500)),
    ]);
    if (!cached || !cached.length) {
      // Mixes are built entirely from the cached library, so with no
      // cache there is nothing to build from — which is a state worth
      // naming rather than showing a blank page.
      el.innerHTML = `
        <p class="empty-note">Mixes are built from your Liked Songs, and they haven't been read yet.</p>
        <div class="actions"><button class="btn btn-primary btn-small" data-read-library>Read my library</button></div>`;
      wireReadLibrary(el, () => loadPlaylistCards({ into, limit, headHtml }));
      return;
    }
    // The sampler is a card now, so its pool has to exist wherever
    // cards are drawn. It was only built while loading suggestions,
    // which Mixes doesn't do — so the card would never have appeared
    // there. Same cached read, no extra cost.
    if (!_samplerPool.length) {
      try {
        const mixBlocked = watchlist.blockedNameSet("mixes");
        _samplerPool = insights.artistsBarelyExplored(cached, { maxTracks: 3, limit: 500 })
          .filter((a) => !mixBlocked.has((a.name || "").trim().toLowerCase()));
      } catch (poolErr) { /* the other cards are still worth showing */ }
    }
    // A fresh seed each load, so a refresh brings different ideas. The
    // artist suggestions above are deliberately session-stable — you
    // should be able to come back to one you spotted — but playlists are
    // a browsing surface where repetition is the bigger risk.
    const seed = (Date.now() >>> 0) ^ Math.floor(Math.random() * 0xffffffff);
    // Mix blocks apply to the cards too. They never did — the filter
    // only existed on the suggestion row and the sampler pool, so a
    // blocked artist was barred from one kind of mix and left in all
    // the rest. Filtering the source is simpler than teaching fifteen
    // card builders about it.
    const forMixes = withoutMixBlocked(cached);
    _allCards = insights.playlistCards(forMixes, { seed });
    if (!_allCards.length) {
      el.innerHTML = `<p class="empty-note">Nothing to build a mix from yet. Your cached library is probably too small.</p>`;
      return;
    }
    _cards = insights.seededPick(_allCards, CARDS_PER_LOAD, seed);

    // Only the short row on Home is curated this way. The full Mixes
    // page wants everything, in no particular arrangement.
    if (limit > 0) {
      // Recommendations and genres live in session maps that only the
      // Mixes page filled, so on Home they were always empty and the row
      // fell back to library mixes every time. Reading the cache costs
      // no requests.
      try {
        await hydrateFromCache("similar", _similarBySeed);
        await hydrateFromCache("tags", _genreTags);
      } catch (e) { /* the row still draws */ }
      // One fewer than the row holds: the sampler is its own tile.
      _cards = await mixedRow(_allCards, forMixes, seed, Math.max(1, limit - 1));
    }

    renderCardRow(el);
  } catch (e) {
    // An empty page with a console line nobody opens is indistinguishable
    // from "you have no mixes". Say what happened on screen.
    console.error("[DeepDive] playlist cards failed:", e);
    el.innerHTML = `<p class="empty-note">Couldn't build your mixes: ${esc(e.message || String(e))}</p>`;
  }
}

/**
 * All cards, always. This row sits at the bottom of the page, so length
 * costs nothing here — and hiding ideas behind a "more" click means
 * people never find the ones below the fold.
 *
 * The card face carries the title and what it is; the exact track count
 * belongs in the dialog where the length is actually chosen. Printing a
 * total here implied the card was a fixed playlist rather than a
 * starting point.
 */
/**
 * Up to four distinct album covers from a mix's own tracks.
 *
 * The cards used to carry a gradient keyed to a rotating hue, which was
 * standing in for artwork they didn't have. They do have artwork: these
 * are the user's liked songs, already fetched, so the covers cost
 * nothing extra — no request, no cache, just the urls already on the
 * track objects.
 *
 * Deduped by album, because "Albums that landed" is by definition
 * several tracks from the same record and four identical covers reads
 * as a bug. Returns fewer than four, or none, rather than padding.
 */
function cardArt(card, want = 4) {
  const seen = new Set();
  const out = [];
  for (const t of card.tracks || []) {
    const album = t && t.album;
    // Two album shapes exist in this codebase: the library cache keeps
    // Spotify's raw object with images[], while the demo and catalogue
    // paths normalise to a single album.image_url. A field present on
    // one shape and absent on the other fails silently and is how
    // Multi-Dip lost its artist photos, so read both.
    const url = album && (insights.tileImage(album.images) || album.image_url || null);
    const key = (album && album.id) || url;
    if (!url || seen.has(key)) continue;
    seen.add(key);
    out.push(url);
    if (out.length === want) break;
  }
  return out;
}

/**
 * The art block for a card, or "" when there is nothing to show.
 *
 * One cover fills the square; two or three stack; four make the mosaic.
 * A count that isn't a clean grid would leave a hole, so anything
 * between is laid out to fill. `loading="lazy"` because a full Mixes
 * page is a few dozen covers and none of them are above the fold.
 */
function cardArtBlock(card) {
  const art = cardArt(card);
  if (!art.length) return `<span class="pcard-art is-blank" aria-hidden="true"></span>`;
  return `<span class="pcard-art pcard-art-${art.length}" aria-hidden="true">${
    art.map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join("")
  }</span>`;
}

function renderCardRow(el) {
  // Mixes shows the lot; Home shows a few with a way through to the
  // rest, so its preview doesn't read as the whole set.
  const limit = el._cardLimit || 0;
  const shown = limit ? _cards.slice(0, Math.max(0, limit - (_samplerPool.length >= 2 ? 1 : 0))) : _cards;
  // With no Last.fm key this grid is the whole page, so a heading only
  // repeats what the Mixes tab already says. Once Recommended and Genres
  // are present, name the grid by the kinds of patterns it uses rather
  // than "From your library" — every section on this page comes from the
  // user's library in one way or another.
  const defaultHead = lastfm.hasKey()
    ? `<div class="row-head"><h2>Mix ideas</h2><span class="qual">dates, artists and albums</span></div>`
    : "";
  const head = el._cardHead || defaultHead;
  // The sampler leads. It is a mix like the rest — a few tracks each
  // from artists you've barely heard — and it used to sit below the
  // suggestion row as a full-width strip of its own, which made it look
  // like a different kind of thing entirely.
  // Custom sits beside the sampler at the head of the row: both are
  // things you start rather than recipes already decided.
  const customCard = `
    <button class="pcard is-custom" data-custom>
      <span class="pcard-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg></span>
      <span class="pcard-text">
        <span class="pcard-title">Build your own</span>
      <span class="pcard-sub">pick an era, a length, an artist, any combination</span>
      </span>
    </button>`;
  const samplerCard = _samplerPool.length >= 2 ? `
    <button class="pcard is-sampler" data-sampler>
      <span class="pcard-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg></span>
      <span class="pcard-text">
        <span class="pcard-title">Sampler</span>
      <span class="pcard-sub">a few tracks each from artists you've barely heard</span>
      </span>
    </button>` : "";
  el.innerHTML = `
    ${head}
    <div class="card-row">
      ${limit ? "" : customCard}
      ${samplerCard}
      ${shown.map((c, i) => `
        <button class="pcard" data-card="${esc(c.id)}">
          ${cardArtBlock(c)}
          <span class="pcard-text">
            <span class="pcard-title">${esc(c.title)}</span>
            <span class="pcard-sub">${esc(c.subtitle)}</span>
          </span>
        </button>`).join("")}
    </div>`;
  el.querySelector("[data-sampler]")?.addEventListener("click", () => openSampler(samplerSourceArtists()));
  el.querySelector("[data-custom]")?.addEventListener("click", () => renderCustomMix());
  el.querySelectorAll("[data-card]").forEach((b) =>
    b.addEventListener("click", () => {
      const id = b.dataset.card;
      // Capture the row's own cards. Demo mode deliberately paints two
      // rows from different pools; consulting the later global pool made
      // every card in the first row stop opening once the second drew.
      const card = shown.find((c) => c.id === id) || _allCards.find((c) => c.id === id);
      if (card) openCardModal(card);
    }));
}

/**
 * Artists the sampler draws from: ones you've barely explored.
 *
 * Sampling artists you already play constantly is pointless — you know
 * what they sound like. The useful case is an artist you liked once or
 * twice and never followed up on, which is also exactly the group the
 * home page's "1 song liked" prompt surfaces.
 *
 * Populated from the cache when suggestions load, so building the row
 * costs nothing extra.
 */
let _samplerPool = [];
// Album artwork keyed by artist, built when suggestions load. Kept at
// module scope so the dive screen can borrow it without another read.
let _cachedArt = null;
// Artwork handed over by whatever started the dive.

/**
 * A fresh handful each time. Drawing the top twelve by recency meant the
 * same artists appeared in every sampler — one of them turned up in
 * every playlist in a row — which defeats the purpose of sampling.
 */
function samplerSourceArtists() {
  if (_samplerPool.length <= SAMPLER_MAX_ARTISTS) return _samplerPool.slice();
  const seed = (Date.now() >>> 0) ^ Math.floor(Math.random() * 0xffffffff);
  return insights.seededPick(_samplerPool, SAMPLER_MAX_ARTISTS, seed);
}

/**
 * Two steps, because tapping the button used to begin twelve requests
 * immediately with no way back — a look became a commitment. This asks
 * first, and the fetch can be abandoned while it runs.
 */
function openSampler(artists) {
  // A page, not a modal. Watching progress inside a dialog reads as an
  // error state; a dive gets a full screen and so should this.
  renderSamplerIntro(artists);
}

function renderSamplerIntro(artists) {
  setTitle("DeepDive · Sampler");
  root.innerHTML = `
    <div class="card">
      <h1>Sampler</h1>
      <p class="muted">A few tracks each from ${artists.length} artists you've barely heard. One song you already liked, then two you haven't.</p>
      <div class="sampler-faces" id="sampler-faces">
        ${artists.slice(0, 8).map((a) => a.image_url
          ? `<img src="${esc(a.image_url)}" alt="" class="sampler-face">`
          : `<span class="sampler-face sampler-face-blank">${esc((a.name || "?").charAt(0).toUpperCase())}</span>`).join("")}
      </div>
      <p class="nav-hint">This takes a moment, one request per artist.</p>
      <div class="actions">
        <button class="btn btn-primary" id="sampler-start">Build sampler</button>
        <button class="btn btn-ghost" id="sampler-cancel">Back</button>
      </div>
    </div>`;
  document.getElementById("sampler-cancel")?.addEventListener("click", () => renderHome());
  document.getElementById("sampler-start")?.addEventListener("click", () => runSampler(artists));
}

async function runSampler(artists) {
  // Reuses the dive progress screen, so building a sampler looks like
  // any other search rather than a dialog reporting at you.
  // Cancelling has to set the flag the fetch loop checks between
  // artists, or the run continues invisibly after the screen closes.
  if (blockedByRateLimit()) return;

  // Same rule as a single dive: the full screen doesn't open until there
  // is a photo on it. A sampler can't preload all 8-12 without a long
  // spinner, so it waits for the first two — enough that the first
  // rotation has somewhere to go — and streams the rest in as they
  // load. These URLs are already in hand from the suggestion row, so
  // this costs downloads, not requests.
  const photoFor = (a) => (a && (a.image_url_large || a.image_url)) || null;
  const seeds = artists.map(photoFor).filter(Boolean).slice(0, 2);
  showDiveSpinner();
  await Promise.all(seeds.map((u) => preloadPhoto(u)));
  hideDiveSpinner();

  showDiveScreen("Building your sampler…", () => {
    _samplerCancelled = true;
    renderHome();
  });
  // The intro is a page in `root`, and the dive screen is a fixed
  // overlay on top of it — so the intro was still sitting underneath for
  // the whole run, and reappeared the moment the overlay went away, on
  // cancel or on finish. Clear it now rather than rendering home behind
  // it, which would spend requests reloading suggestions mid-sampler.
  root.innerHTML = "";
  // Seeds first, so the two that are already decoded are the two that
  // show while the rest arrive.
  seeds.forEach((u) => addDiveImage(u));
  artists.forEach((a) => addDiveImage(photoFor(a)));
  _samplerCancelled = false;

  // Cancelling is handled by the dive screen's own button, wired in
  // showDiveScreen.


  let tracks = [];
  try {
    tracks = await buildSampler(artists, 3, (done, total) => {
      // Show whose tracks are being fetched, using the same artwork
      // component the dive screen uses.
      const a = artists[Math.min(done, artists.length - 1)];
      updateDiveScreen(Math.round((done / total) * 100), `${a ? a.name : "Fetching"}… (${done}/${total})`);
      if (a) addDiveImage(photoFor(a));
    });
    if (_samplerCancelled) return;
  } catch (e) {
    renderProgressError(e.message || String(e), e);
    return;
  }

  if (!tracks.length) {
    const first = (tracks.failures || [])[0];
    renderProgressError(first ? (first.error && first.error.message) : "No tracks came back for these artists.", first && first.error);
    return;
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const card = {
    id: "sampler",
    title: "Sampler",
    // Twenty was always a sampler decision — a few tracks each from a
    // dozen artists — not a property of every built mix.
    defaultLength: 20,
    subtitle: `a few tracks each from ${artists.length} artists you've barely heard`,
    count: tracks.length,
    tracks,
    simple: true,
    name: `DeepDive · Sampler ${stamp}`,
  };
  _cards = _cards.filter((c) => c.id !== "sampler").concat(card);
  // Results in the dialog, where the preview and the name field belong —
  // by this point there is something real to show. The dive screen comes
  // down first and home goes back underneath, so the dialog opens over
  // the app rather than over a blank page or a stale sampler intro.
  hideDiveScreen();
  await renderHome();
  document.querySelector("#card-modal details")?.classList.remove("hidden");
  openCardModal(card);
}




// ---------------------------------------------------------------------
// Playlist tooling (2.4)
// ---------------------------------------------------------------------
// Length, ordering and destination were previously decided in three
// different places with three different sets of options. These are the
// shared pieces, so every playlist in the app offers the same controls.

const PLAYLIST_LENGTHS = [10, 20, 30, 40, 50, 100];

const PLAYLIST_ORDERS = [
  { id: "album", label: "Album order" },
  { id: "date-desc", label: "Newest first" },
  { id: "date-asc", label: "Oldest first" },
  { id: "artist", label: "By artist" },
  { id: "title", label: "Title A–Z" },
  { id: "shuffle", label: "Shuffle" },
];

/**
 * Apply length and ordering to a track list. Ordering runs first so the
 * length trims from a meaningfully ordered set — cutting first and then
 * sorting would give you an arbitrary subset in a tidy order, which is
 * not the same thing.
 */
function applyPlaylistOptions(tracks, { order = "shuffle", length = "all" } = {}) {
  let out = order === "shuffle"
    // Seeded per call so a shuffle is genuinely different each time,
    // unlike the daily-stable "Surprise me" card.
    ? insights.seededPick(tracks, tracks.length, (Date.now() ^ tracks.length) >>> 0)
    : sortTracks(tracks, order);
  if (length !== "all") out = out.slice(0, length);
  return out;
}

/** Renders the shared length + order controls into a container. */
function renderPlaylistOptions(el, state, onChange, total, { order = true } = {}) {
  // "All" used to sit at the end of this list. A generated card can
  // hold 1,400 tracks and every hundred is a request at creation, so an
  // open-ended option was the wrong thing to leave lying around. The
  // whole mix is still reachable — as its actual count, which says what
  // you are about to make.
  const lengths = PLAYLIST_LENGTHS.filter((n) => n < total);
  if (!lengths.length && total > 0) lengths.push(total);
  el.innerHTML = `
    <div class="settings-panel-title">How many tracks</div>
    <div class="card-len" data-group="length">
      ${lengths.map((n) => `<button type="button" class="len-opt${n === state.length ? " active" : ""}" data-len="${n}">${n === "all" ? `All ${total}` : n}</button>`).join("")}
    </div>
    ${order ? `<div class="settings-panel-title" style="margin-top:14px;">Order</div>
    <div class="card-len" data-group="order">
      ${PLAYLIST_ORDERS.map((o) => `<button type="button" class="len-opt${o.id === state.order ? " active" : ""}" data-order="${o.id}">${esc(o.label)}</button>`).join("")}
    </div>` : ""}`;
  el.querySelectorAll("[data-len]").forEach((b) => b.addEventListener("click", () => {
    const v = b.dataset.len;
    state.length = parseInt(v, 10);
    onChange();
  }));
  el.querySelectorAll("[data-order]").forEach((b) => b.addEventListener("click", () => {
    state.order = b.dataset.order;
    onChange();
  }));
}

/** Plain-text export. Kept simple so it pastes anywhere useful. */
function tracksToText(tracks) {
  return tracks.map((t, i) => {
    const artist = (t.artists && t.artists[0] && t.artists[0].name) || "";
    const album = (t.album && t.album.name) || "";
    return `${i + 1}. ${t.name}${artist ? ` — ${artist}` : ""}${album ? ` (${album})` : ""}`;
  }).join("\n");
}

/** CSV export, quoted properly so commas in titles don't break it. */
function tracksToCsv(tracks) {
  const q = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
  const rows = [["#", "Track", "Artist", "Album", "Spotify URL"].map(q).join(",")];
  tracks.forEach((t, i) => {
    rows.push([
      i + 1,
      t.name,
      (t.artists && t.artists[0] && t.artists[0].name) || "",
      (t.album && t.album.name) || "",
      t.id ? `https://open.spotify.com/track/${t.id}` : "",
    ].map(q).join(","));
  });
  return rows.join("\n");
}

/**
 * Save an export. On the web a download; in the Android app a file in
 * Downloads (files.js says why the link alone did nothing there).
 */
function downloadFile(filename, contents, mime) {
  return saveFile(filename, contents, mime);
}

const CARD_LENGTHS = PLAYLIST_LENGTHS;
// Same choices the other mixes offer, without "all" — an unbounded
// custom mix can be thousands of tracks, and every hundred is a request
// when it's created.
const CUSTOM_LENGTHS = PLAYLIST_LENGTHS.filter((n) => n !== "all");

/**
 * Sampler: a few top tracks from each of several artists. The first
 * generator that needs the network, which is why it isn't one of the
 * cache-derived cards — those are instant and cannot be rate-limited,
 * and mixing a network-dependent card in among them would make that
 * property untrue without it being visible.
 *
 * Requests are per artist, so the count is capped and the artists are
 * fetched sequentially through the client's existing pacing rather than
 * in parallel.
 */
const SAMPLER_MAX_ARTISTS = 12;

let _samplerCancelled = false;
// Set the first time /artists/{id}/top-tracks is refused. Deprecated
// endpoints 403 for the whole app, so one refusal answers for the rest
// of the session.
let _topTracksBlocked = false;
// So a failure screen can offer to retry the thing that failed.
let _lastDiveArtist = null;

/**
 * Three tracks per artist: the one you already liked, then two you
 * haven't. The familiar one leads so each artist opens with a reason to
 * keep listening — a sampler of nothing but strangers is easy to skip.
 *
 * Tracks stay grouped by artist for the same reason. Interleaving or
 * shuffling would scatter the anchors and the structure would be lost.
 */
async function buildSampler(artists, perArtist, onProgress) {
  const picked = artists.slice(0, SAMPLER_MAX_ARTISTS);
  const out = [];
  const failures = [];
  const seenTrackIds = new Set();
  // key -> index in out, so a later uncensored cut can replace an
  // earlier censored one in place rather than being dropped.
  const seenRecordings = new Map();
  for (let i = 0; i < picked.length; i++) {
    // Checked between artists rather than mid-request: a run is a dozen
    // separate calls, so stopping at the next boundary is quick enough
    // and avoids aborting a request that's already in flight.
    if (_samplerCancelled) break;
    const a = picked[i];
    if (!a || !a.id) continue;
    try {
      // Two routes, because /artists/{id}/top-tracks is refused for this
      // app — consistent with the other endpoints Spotify restricted for
      // Dev Mode in Feb 2026. Search returns tracks for an artist in
      // roughly popularity order and costs the same single request, so
      // it serves the same purpose.
      //
      // No market parameter anywhere: "from_token" is deprecated and
      // fails outright, while omitting it uses the token's own market.
      let tracks = [];
      try {
        // Once it has been refused once, it will be refused for every
        // artist in the run — it's an app-level restriction, not a
        // per-artist one. Asking anyway cost a guaranteed-failing
        // request per artist, eight to twelve per sampler, each one
        // spending quota to learn something already known.
        if (_topTracksBlocked) throw new Error("top-tracks unavailable");
        const res = await client.get(`artists/${a.id}/top-tracks`);
        tracks = (res && res.tracks) || [];
      } catch (topErr) {
        if (topErr && topErr.status === 403) _topTracksBlocked = true;
        const res = await client.get("search", {
          q: `artist:"${a.name}"`, type: "track", limit: 10,
        });
        tracks = ((res && res.tracks && res.tracks.items) || [])
          // Search matches loosely, so keep only tracks actually by this
          // artist rather than ones merely mentioning the name.
          .filter((t) => (t.artists || []).some((ar) => ar.id === a.id));
      }
      // Collapse cross-release duplicates first. Search happily returns
      // the same recording several times — album, single, compilation —
      // each with its own track id, which is how the sampler ended up
      // with three copies of one song. The searches already do this;
      // the sampler didn't.
      tracks = matching.collapseDuplicateRecordings(tracks).tracks;
      // A clean edit survives that collapse — different ISRC, different
      // title by one annotation — so a mix could carry both cuts of the
      // same song back to back. Correct for a dive, wrong for a mix.
      tracks = matching.preferUncensored(tracks);

      // Split what came back into the already-liked and the rest.
      const liked = new Set(a.likedTrackIds || []);
      const known = tracks.filter((t) => liked.has(t.id));
      const unknown = tracks.filter((t) => !liked.has(t.id));

      // One familiar track, then fill with unfamiliar ones. If nothing
      // familiar comes back — the liked track may not be in the top
      // results — just use unfamiliar ones rather than dropping the
      // artist entirely.
      const forArtist = [];
      if (known.length) forArtist.push(known[0]);
      for (const t of unknown) {
        if (forArtist.length >= perArtist) break;
        forArtist.push(t);
      }
      // Also guard across artists. Ids alone weren't enough: a
      // collaboration comes back for both parties, and the two copies
      // can be different cuts of the same recording with different ids
      // and different ISRCs, which is how a censored version of a song
      // already in the mix got through. Compare by song and artists,
      // and keep the uncensored cut whichever order they arrive in.
      for (const t of forArtist) {
        if (seenTrackIds.has(t.id)) continue;
        seenTrackIds.add(t.id);
        const key = matching.mixDedupeKey(t);
        const at = seenRecordings.get(key);
        if (at === undefined) { seenRecordings.set(key, out.length); out.push(t); continue; }
        if (matching.isRadioEditOrCensored(out[at]) && !matching.isRadioEditOrCensored(t)) out[at] = t;
      }
    } catch (e) {
      // One artist failing shouldn't sink the sampler — a missing act is
      // better than no playlist. But the reason has to be recoverable,
      // or a total failure reports nothing useful.
      failures.push({ name: a.name, error: e });
      console.warn("[DeepDive] sampler: skipped", a.name, e && e.message);
    }
    if (onProgress) onProgress(i + 1, picked.length);
  }
  // Surface the first failure so the caller can explain a total wipeout
  // rather than shrugging.
  out.failures = failures;
  return out;
}


/**
 * Build your own mix.
 *
 * The generated cards are fixed recipes. This is the same filtering
 * with the controls exposed, so combinations nobody wrote a card for —
 * one artist in one decade under three minutes — are reachable without
 * waiting for a card that happens to ask that question.
 */
async function renderCustomMix() {
  setTitle("DeepDive · Build a mix");
  setActiveTab("mixes");
  root.innerHTML = `
    <div class="row-head"><h2>Build your own</h2></div>
    <p class="nav-hint" style="margin-top:0;">Everything comes from tracks already in your library. Nothing is created until you confirm it.</p>
    <div id="custom-form"><p class="nav-hint">Scanning your library…</p></div>`;

  let cached = [];
  try {
    cached = await libraryCache.peek();
  } catch (e) { /* handled below */ }
  if (!cached || !cached.length) {
    document.getElementById("custom-form").innerHTML =
      `<p class="empty-note">Your library hasn't been read yet. Open Home once and it'll cache in the background.</p>`;
    return;
  }
  cached = withoutMixBlocked(cached);

  // Only offer years and artists that exist, so no combination can come
  // back empty for a reason the form didn't show.
  const years = [...new Set(cached.map((t) => (t.added_at || "").slice(0, 4)).filter(Boolean))].sort().reverse();
  const relYears = cached.map((t) => parseInt(((t.album && t.album.release_date) || "").slice(0, 4), 10)).filter((n) => n);
  const minRel = Math.min(...relYears), maxRel = Math.max(...relYears);
  const decades = [...new Set(relYears.map((y) => Math.floor(y / 10) * 10))].sort((a, b) => b - a);
  const artists = [...new Map(cached.flatMap((t) => (t.artists || []).map((a) => [a.id, a.name]))).entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  document.getElementById("custom-form").innerHTML = `
    <div class="set-group">
      <div class="set-group-label">When it came out</div>
      <div class="set-row set-row-block">
        <div class="set-row-text"><div class="set-row-title">Decade</div></div>
        <select id="cm-decade" class="sort-select">
          <option value="">Any</option>
          ${decades.map((d) => `<option value="${d}">${d}s</option>`).join("")}
        </select>
      </div>
      <div class="set-row set-row-block">
        <div class="set-row-text"><div class="set-row-title">Or a range of years</div></div>
        <div class="cm-range">
          <input type="number" id="cm-from" class="nav-input" placeholder="${minRel}" min="${minRel}" max="${maxRel}">
          <span class="cm-dash">to</span>
          <input type="number" id="cm-to" class="nav-input" placeholder="${maxRel}" min="${minRel}" max="${maxRel}">
        </div>
      </div>
    </div>

    <div class="set-group">
      <div class="set-group-label">When you liked it</div>
      <div class="set-row set-row-block">
        <div class="set-row-text"><div class="set-row-title">Year added</div></div>
        <select id="cm-added" class="sort-select">
          <option value="">Any</option>
          ${years.map((y) => `<option value="${y}">${y}</option>`).join("")}
        </select>
      </div>
    </div>

    <div class="set-group">
      <div class="set-group-label">Who</div>
      <div class="set-row set-row-block">
        <div class="set-row-text"><div class="set-row-title">Artist</div>
          <div class="set-row-detail">${artists.length} in your library. Leave blank for anyone.</div></div>
        <div class="search-shell cm-search">
          <div class="search-pill-form">
            <input type="text" id="cm-artist" placeholder="Search for an artist" autocomplete="off" spellcheck="false">
            <button type="button" class="search-icon-btn" id="cm-artist-clear" aria-label="Clear artist">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
          <div class="autofill-list" id="cm-artist-list"></div>
        </div>
      </div>
      <div class="set-row">
        <div class="set-row-text"><div class="set-row-title">Collaborations only</div>
          <div class="set-row-detail">Tracks credited to more than one artist.</div></div>
        <div class="set-row-control"><label class="set-switch"><input type="checkbox" id="cm-collabs"><span class="switch-track"><span class="switch-thumb"></span></span></label></div>
      </div>
      <div class="set-row">
        <div class="set-row-text"><div class="set-row-title">One track per artist</div>
          <div class="set-row-detail">A tour, not a deep dive.</div></div>
        <div class="set-row-control"><label class="set-switch"><input type="checkbox" id="cm-oneeach"><span class="switch-track"><span class="switch-thumb"></span></span></label></div>
      </div>
    </div>

    <div class="set-group">
      <div class="set-group-label">How long</div>
      <div class="set-row set-row-block">
        <div class="set-row-text"><div class="set-row-title">Track length, in seconds</div></div>
        <div class="cm-range">
          <input type="number" id="cm-min" class="nav-input" placeholder="any" min="0">
          <span class="cm-dash">to</span>
          <input type="number" id="cm-max" class="nav-input" placeholder="any" min="0">
        </div>
      </div>
      <div class="set-row set-row-block">
        <div class="set-row-text"><div class="set-row-title">Order</div></div>
        <select id="cm-sort" class="sort-select">
          <option value="random" selected>Shuffled</option>
          <option value="oldest-release">Oldest release first</option>
          <option value="newest-release">Newest release first</option>
          <option value="oldest-added">Longest in your library</option>
          <option value="newest-added">Most recently liked</option>
          <option value="shortest">Shortest first</option>
          <option value="longest">Longest first</option>
        </select>
      </div>
      <div class="set-row set-row-block">
        <div class="set-row-text"><div class="set-row-title">How many tracks</div>
          <div class="set-row-detail">The same choices the other mixes offer. This one is built from your cached library, not from Spotify.</div></div>
        <select id="cm-limit" class="sort-select">
          ${CUSTOM_LENGTHS.map((n, i) => `<option value="${n}"${i === CUSTOM_LENGTHS.length - 1 ? " selected" : ""}>${n} tracks</option>`).join("")}
        </select>
      </div>
    </div>

    <div class="custom-preview" id="cm-preview"></div>
    <div class="actions">
      <button class="btn btn-primary" id="cm-build">Preview mix</button>
      <button class="btn btn-ghost" data-tab="mixes">Back to mixes</button>
    </div>`;

  const readFilters = () => {
    const num = (id) => { const v = parseInt(document.getElementById(id).value, 10); return Number.isNaN(v) ? 0 : v; };
    // The shared artist search sets `chosenArtist` when a result is
    // picked. A typed string that matches nothing leaves it null, and
    // the rest of the filters still apply.
    const typed = document.getElementById("cm-artist").value.trim().toLowerCase();
    const hit = chosenArtist && chosenArtist.name.trim().toLowerCase() === typed
      ? chosenArtist
      : (typed ? artists.find((a) => a.name.trim().toLowerCase() === typed) : null);
    return {
      decade: num("cm-decade"),
      releaseFrom: num("cm-from"),
      releaseTo: num("cm-to"),
      addedYear: num("cm-added"),
      artistId: hit ? hit.id : null,
      artistName: hit ? hit.name : null,
      artistTyped: typed,
      minSeconds: num("cm-min"),
      maxSeconds: num("cm-max"),
      collabsOnly: document.getElementById("cm-collabs").checked,
      oneEachArtist: document.getElementById("cm-oneeach").checked,
      limit: num("cm-limit"),
      sort: document.getElementById("cm-sort").value,
    };
  };

  // Live count, so an over-narrow combination is obvious before you
  // commit to it rather than after.
  const update = () => {
    const f = readFilters();
    const n = insights.customMix(cached, f, Date.now()).length;
    // Filtering is free — it runs against the cached library and makes
    // no requests. Creating the playlist is what costs, at one request
    // per hundred tracks, so say that rather than leaving the cap
    // looking like it might fetch something.
    const typedMiss = f.artistTyped && !f.artistId;
    const reqs = Math.ceil(n / 100);
    document.getElementById("cm-preview").innerHTML = typedMiss
      ? `<p class="empty-note">No artist called “${esc(document.getElementById("cm-artist").value.trim())}” in your library. The rest of the filters still apply.</p>`
      : n
      ? `<p class="nav-hint"><strong>${n}</strong> track${n === 1 ? "" : "s"} match. ${esc(insights.describeCustom(f))}.
         ${n > 300 ? `<br>Creating this would take about ${reqs} requests, one per hundred tracks. Building the list costs nothing; only creating the playlist talks to Spotify.` : ""}</p>`
      : `<p class="empty-note">Nothing matches that combination. Try loosening one of the filters.</p>`;
  };
  // Same component as the dive search — the app should not have two
  // artist searches that look different. Only the source differs: this
  // one filters the library already in hand rather than asking Spotify,
  // so it costs nothing and can't be rate-limited.
  let chosenArtist = null;
  wireArtistSearch({
    inputId: "cm-artist",
    listId: "cm-artist-list",
    source: async (q) => {
      const needle = q.toLowerCase();
      return artists.filter((a) => a.name.toLowerCase().includes(needle)).slice(0, 6);
    },
    onChoose: (it) => { chosenArtist = it; update(); },
  });
  document.getElementById("cm-artist-clear").addEventListener("click", () => {
    document.getElementById("cm-artist").value = "";
    chosenArtist = null;
    update();
  });

  root.querySelectorAll("#custom-form select, #custom-form input").forEach((c) => {
    c.addEventListener("change", update);
    c.addEventListener("input", update);
  });
  update();

  document.getElementById("cm-build").addEventListener("click", () => {
    const f = readFilters();
    const tracks = insights.customMix(cached, f, Date.now());
    if (!tracks.length) return flash("Nothing matches that combination.");
    openCardModal({
      id: "custom",
      title: "Your mix",
      subtitle: insights.describeCustom(f),
      simple: true,
      name: `DeepDive · ${insights.describeCustom(f)}`,
      count: tracks.length,
      tracks,
    });
  });
}

function openCardModal(card) {
  // A card that names a seed artist gets their art, not the first album
  // in the mix — "If you like Oliver Tree" was showing blackbear, who
  // is one of the *similar* artists rather than the one it's named for.
  if (!card.art && card.seedName) {
    card.art = {
      // A sleeve to fall back on; the photograph is fetched when the
      // playlist is actually made.
      images: [card.seedImage].filter(Boolean),
      title: card.seedName,
      kind: "Similar",
      lookupPhoto: true,
    };
  }
  if (!card) return;
  const modal = document.getElementById("card-modal");
  const title = document.getElementById("card-title");
  const sub = document.getElementById("card-sub");
  const playlistName = card.name || `DeepDive · ${card.title}`;
  const lenRow = document.getElementById("card-len");
  const msg = document.getElementById("card-msg");
  if (!modal) return;

  title.textContent = card.title;
  sub.textContent = card.subtitle;
  msg.classList.add("hidden");
  msg.textContent = "";

  // Default to everything for small sets, otherwise a sensible slice.
  // Cards arrive already ordered meaningfully (chronological years,
  // longest-first epics), so "as found" is the right default order.
  // The sampler is a "just give me something" action, so it takes no
  // options: twenty tracks, shuffled, in a dated playlist. Offering
  // length, order and a reuse toggle for a throwaway mix was friction
  // for no gain.
  const simple = !!card.simple;
  // `simple` was doing three jobs: create a new playlist rather than
  // reusing one, keep the order the card was built in, and cap the
  // result at twenty tracks. Only the first two are true of every
  // caller. The cap belonged to the sampler alone, and applying it to a
  // Multi-Dip turned a three-hour bill into the first twenty tracks —
  // which, in openers-first order, were all one artist.
  //
  // A card that has already decided its own length says so.
  const opts = simple
    ? { length: card.defaultLength || "all", order: card.defaultOrder || "found" }
    : { length: card.count <= 50 ? "all" : 50, order: "shuffle" };

  const tracksFor = () => applyPlaylistOptions(card.tracks, opts);

  const paint = () => {
    if (simple) lenRow.innerHTML = "";
    else renderPlaylistOptions(lenRow, opts, paint, card.count, { order: false });
  };
  paint();

  const exportBtnEl = document.getElementById("card-export");
  if (exportBtnEl) exportBtnEl.classList.toggle("hidden", simple);

  modal.classList.remove("hidden");
  const releaseFocus = holdFocus(modal);
  const close = () => { modal.classList.add("hidden"); releaseFocus(); };

  // Rebind cleanly so handlers don't accumulate across openings.
  const goEl = document.getElementById("card-go");
  const cancelEl = document.getElementById("card-cancel");
  const freshGo = goEl.cloneNode(true); goEl.replaceWith(freshGo);
  const freshCancel = cancelEl.cloneNode(true); cancelEl.replaceWith(freshCancel);
  // cloneNode copies the live state, so a button left reading "Building…"
  // and disabled by an earlier step arrives here still stuck. Reset it
  // explicitly rather than inheriting whatever the previous phase left.
  freshGo.textContent = "Create playlist";
  freshGo.disabled = false;
  freshCancel.textContent = "Cancel";
  freshCancel.disabled = false;

  freshCancel.addEventListener("click", close);
  modal.addEventListener("click", (e) => { if (e.target === modal) close(); });

  // Export needs no Spotify call at all, so it works even when the API
  // is rate-limited or the account can't write playlists.
  // One export. CSV opens in a spreadsheet and still reads acceptably as
  // plain text, so offering both formats bought little and cost a
  // cluttered row.
  const oldExport = document.getElementById("card-export");
  if (oldExport) {
    const btn = oldExport.cloneNode(true); oldExport.replaceWith(btn);
    btn.addEventListener("click", async () => {
      const list = tracksFor();
      if (!list.length) return;
      const safe = ((playlistName || card.title) + "").replace(/[^\w\d\- ]+/g, "").trim() || "deepdive";
      const done = await downloadFile(`${safe}.csv`, tracksToCsv(list), "text/csv;charset=utf-8");
      btn.textContent = done.ok ? (done.place === "downloads" ? "In Downloads" : "Saved") : done.cancelled ? "Export" : "Failed";
      setTimeout(() => { btn.textContent = "Export"; }, 1600);
    });
  }

  freshGo.addEventListener("click", async () => {
    const list = tracksFor();
    if (!list.length) { msg.textContent = "Nothing to add."; msg.classList.remove("hidden"); return; }
    freshGo.disabled = true;
    freshGo.textContent = "Creating…";
    try {
      const res = await client.addTracksToPlaylistDeduped(
        (playlistName || "").trim() || `DeepDive · ${card.title}`,
        `${card.subtitle}, built by DeepDive.`,
        list.map((t) => t.id),
        // Reuse by name is the behaviour: running the same mix again
        // updates the playlist rather than leaving a pile of duplicates.
        // A throwaway mix built from ad-hoc filters has no earlier
        // playlist to reuse, so it creates one either way.
        { forceNew: simple }
      );
      await maybeSetCover(res, list, (playlistName || "").trim() || card.title, card.art);
      close();
      showActionResult({
        headline: res.reused ? "Playlist updated" : "Playlist created",
        detail: `Added ${res.added_count} track${res.added_count === 1 ? "" : "s"}`
          + (res.already_present_count ? ` · ${res.already_present_count} already there` : ""),
        url: res.url,
        artists: card.forArtists || [],
      });
      // Recorded so it can be removed from History. Only newly created
      // playlists are offered for removal — taking away one that already
      // existed and was merely updated would delete something the user
      // built themselves.
      if (!res.reused && res.id) {
        history.recordAction({
          type: "playlist",
          label: `Created "${(playlistName || card.title).trim()}"`,
          playlistId: res.id,
          playlistUrl: res.url,
          undoable: false,
        });
      }
    } catch (e) {
      const info = explainError(e);
      msg.textContent = `${info.headline}. ${info.detail}`;
      msg.classList.remove("hidden");
      msg.classList.add("error");
    } finally {
      freshGo.disabled = false;
      freshGo.textContent = "Create playlist";
    }
  });
}

// ============================================================
// Intent chooser (2.1)
// ============================================================
// Replaces the old hidden settings panel. The filters were always there
// but lived behind an icon almost nobody clicked, so in practice every
// search ran on defaults. Asking "what are you after?" makes the same
// options discoverable, and presets mean most people never touch the
// individual toggles.
//
// IMPORTANT: "standard" reproduces the previous default behaviour
// exactly (albums + singles, no exclusions). Changing what a default
// search returns would silently alter results for anyone already using
// DeepDive, so the presets add options rather than moving the baseline.

const INTENTS = [
  {
    id: "standard",
    name: "Standard dive",
    desc: "Albums and singles, nothing filtered out. The usual.",
    opts: {},
  },
  {
    id: "studio",
    name: "Studio recordings only",
    desc: "Skips live takes, radio edits, instrumentals and a cappellas. Studio versions only.",
    opts: { excludeLive: true, excludeCensored: true, excludeInstrumental: true, excludeAcappella: true },
  },
  {
    id: "compilations",
    name: "Include compilations",
    desc: "Adds the artist's own compilations and greatest-hits records. Usually only a handful of extra releases, so barely slower.",
    opts: { includeCompilations: true },
  },
  {
    id: "everything",
    name: "Everything they've touched",
    desc: "Adds compilations plus records they only guest on. Much slower for prolific artists, and it may pause when Spotify asks it to. Only tracks they're credited on are kept.",
    opts: { includeCompilations: true, includeAppearsOn: true },
  },
  {
    id: "custom",
    name: "Custom",
    desc: "Set the filters yourself.",
    opts: null, // read from the checkboxes
  },
];

const INTENT_KEY = "deepdive_intent";
const INTENT_SKIP_KEY = "deepdive_intent_skip";
const INTENT_CUSTOM_KEY = "deepdive_intent_custom";

function savedIntentId() {
  try { return localStorage.getItem(INTENT_KEY) || "standard"; } catch (e) { return "standard"; }
}
function savedCustomOpts() {
  try { return JSON.parse(localStorage.getItem(INTENT_CUSTOM_KEY) || "{}"); } catch (e) { return {}; }
}

/** Turn an intent id into the option flags runSearch expects. */
function optionsForIntent(id, customOpts) {
  const intent = INTENTS.find((i) => i.id === id) || INTENTS[0];
  const base = {
    excludeLive: false, excludeCensored: false, excludeInstrumental: false,
    excludeAcappella: false, matchRemasters: false,
    includeCompilations: false, includeAppearsOn: false,
  };
  if (intent.id === "custom") return { ...base, ...(customOpts || savedCustomOpts()) };
  return { ...base, ...intent.opts };
}

let _pendingArtist = null;

/** Whether the chooser is on its second step, the dive options. */
function diveStepShowing() {
  const el = document.getElementById("intent-adjust");
  return !!el && !el.classList.contains("hidden");
}

// One artist lookup per name per session. The chooser starts it so the
// photo can show, and the dive picks up the same answer instead of
// searching again. A failed lookup isn't kept, so a retry really retries.
const _artistLookups = new Map();
function lookupArtist(name) {
  const key = (name || "").trim().toLowerCase();
  if (!_artistLookups.has(key)) {
    const p = Promise.resolve().then(() => client.findArtist(name));
    p.catch(() => _artistLookups.delete(key));
    _artistLookups.set(key, p);
  }
  return _artistLookups.get(key);
}

/**
 * Pin a name to the artist the user actually picked.
 *
 * Every dive entry point used to hand over a bare name, and the dive
 * then searched Spotify for it again. For a short or common name that
 * second search can return someone else: picking "idk" from the search
 * list produced a dip for "Artist Unknown" (#18). When the pick carries
 * a Spotify id, that id is the identity and the name is only a label.
 */
function rememberArtistChoice(name, { id = null, artist = null } = {}) {
  const key = (name || "").trim().toLowerCase();
  if (!key) return;
  if (artist && artist.id) {
    _artistLookups.set(key, Promise.resolve(normaliseArtist(artist)));
    return;
  }
  if (!id || demo.demoActive()) return;
  const known = _artistLookups.get(key);
  const p = (known || Promise.resolve(null)).catch(() => null).then((a) => {
    if (a && a.id === id) return a;
    return client.get(`artists/${id}`).then(normaliseArtist);
  });
  // A failed id lookup falls back to the name, so a deleted artist id
  // in an old crate entry still dives rather than erroring.
  p.catch(() => { if (_artistLookups.get(key) === p) _artistLookups.delete(key); });
  _artistLookups.set(key, p);
}

/**
 * The artist's photo across the top of the chooser.
 *
 * The chooser is the first thing you see after naming someone, and it
 * was a panel of text. The dive needs this lookup anyway, so starting
 * it here costs nothing extra; the photo fades in when it arrives. If
 * there is no photo, or the lookup fails, the plain chooser remains.
 */
/**
 * When Spotify had no artist by the typed name, the chooser names who
 * it found instead, so a dive never quietly becomes someone else's.
 */
function showClosestMatch(a) {
  if (!a || !a.closestMatch) return;
  const titleEl = document.getElementById("intent-title");
  const sub = document.getElementById("intent-artist");
  if (titleEl) titleEl.textContent = a.name;
  if (sub) sub.textContent = `Closest match on Spotify for "${a.searchedFor}".`;
}

function paintIntentHero(artistName) {
  const hero = document.getElementById("intent-hero");
  const img = document.getElementById("intent-photo");
  const box = hero && hero.closest(".modal");
  if (!hero || !img || !box) return;
  const plain = () => {
    hero.classList.add("hidden");
    box.classList.remove("has-hero");
    img.removeAttribute("src");
  };
  img.classList.remove("loaded");
  img.onload = img.onerror = null;
  if (!artistName) { plain(); return; }
  hero.classList.remove("hidden");
  box.classList.add("has-hero");
  // Only for the artist still being asked about: a slow answer for the
  // previous search must not land on this one.
  const current = () => _pendingArtist === artistName;
  lookupArtist(artistName).then((a) => {
    if (!current()) return;
    showClosestMatch(a);
    const url = a && (a.image_url_large || a.image_url);
    if (!url) { plain(); return; }
    img.onload = () => { if (current()) img.classList.add("loaded"); };
    img.onerror = () => { if (current()) plain(); };
    img.src = url;
  }).catch(() => { if (current()) plain(); });
}

// What a feature that needs Last.fm says instead of what it does.
const DIP_SUB = "their most popular tracks first";
const NEEDS_LASTFM = "needs a Last.fm key, added in Settings";
const NEEDS_LASTFM_FULL = "Needs a Last.fm key, added in Settings.";

function openIntentModal(artistName, { force = false, chroma = false } = {}) {
  // "Don't ask again" used to make sense: this dialog only chose how
  // deep a dive went, so skipping it meant accepting a default. Now it
  // chooses *what to do* — dip or dive — and skipping it removed Dip
  // from the app entirely, with no other route to it.
  //
  // A choice you can't skip is the right trade here: it is one tap, and
  // the alternative is a feature that silently doesn't exist for anyone
  // who ever ticked the box.

  _pendingArtist = artistName;
  const modal = document.getElementById("intent-modal");
  const list = document.getElementById("intent-list");
  const sub = document.getElementById("intent-artist");
  const custom = document.getElementById("intent-custom");
  if (!modal || !list) return;

  // Demo capture mode keeps the real chooser intact and changes only
  // the pixels behind it. Exact #00ff00 makes the backdrop a clean key
  // rather than a themed approximation of green.
  document.body.classList.toggle("demo-chroma-chooser", !!chroma);

  const adjust = document.getElementById("intent-adjust");
  const dipBtn = document.getElementById("intent-dip");

  // Populated here rather than in markup so the options and the saved
  // choice stay in one place.
  const famSel = document.getElementById("opt-familiar");
  if (famSel && !famSel.options.length) {
    famSel.innerHTML = FAMILIAR_LABELS
      .map(([v, label]) => `<option value="${v}">${label}</option>`).join("");
  }
  if (famSel) {
    famSel.value = savedFamiliar();
    famSel.onchange = () => setFamiliar(famSel.value);
  }

  // The heading says what you're choosing about; the subtitle says who.
  const titleEl = document.getElementById("intent-title");
  if (titleEl) titleEl.textContent = artistName || "How should DeepDive search?";
  paintIntentHero(artistName);
  sub.textContent = artistName
    ? "A few songs, or everything they've released."
    : "Pick what a dive does by default. You can change it any time.";

  let selected = savedIntentId();

  const paint = () => {
    list.innerHTML = `
      <label class="intent-mode-label" for="intent-mode">How deep</label>
      <select class="sort-select" id="intent-mode">
        ${INTENTS.map((i) => `<option value="${i.id}"${i.id === selected ? " selected" : ""}>${esc(i.name)}</option>`).join("")}
      </select>
      <p class="intent-mode-desc" id="intent-mode-desc"></p>`;
    custom.classList.toggle("hidden", selected !== "custom");
    // Only warn when the slow option is actually chosen — a warning
    // that's always on screen stops being read.
    const warn = document.getElementById("intent-warning");
    if (warn) {
      const heavy = selected === "everything" ||
        (selected === "custom" && !!document.getElementById("opt-appears-on")?.checked);
      warn.classList.toggle("hidden", !heavy || !diveStepShowing());
    }
    const modeSel = document.getElementById("intent-mode");
    const modeDesc = document.getElementById("intent-mode-desc");
    const current = INTENTS.find((i) => i.id === selected);
    if (modeDesc) modeDesc.textContent = current ? current.desc : "";
    if (modeSel) modeSel.onchange = () => { selected = modeSel.value; paint(); };
  };
  paint();

  // Prefill the custom checkboxes from whatever was last used.
  const c = savedCustomOpts();
  const setBox = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
  setBox("opt-live", c.excludeLive);
  setBox("opt-censored", c.excludeCensored);
  setBox("opt-instrumental", c.excludeInstrumental);
  setBox("opt-acappella", c.excludeAcappella);
  setBox("opt-remaster", c.matchRemasters);
  setBox("opt-compilations", c.includeCompilations);
  setBox("opt-appears-on", c.includeAppearsOn);

  // In Custom, ticking the appeared-on box should raise the same warning.
  const appearsBox = document.getElementById("opt-appears-on");
  if (appearsBox) appearsBox.addEventListener("change", () => {
    const warn = document.getElementById("intent-warning");
    if (warn && selected === "custom") warn.classList.toggle("hidden", !appearsBox.checked || !diveStepShowing());
  });


  modal.classList.remove("hidden");
  const releaseFocus = holdFocus(modal);

  const close = () => {
    modal.classList.add("hidden");
    releaseFocus();
    document.body.classList.remove("demo-chroma-chooser");
  };
  const confirm = ({ dip = false } = {}) => {
    const customOpts = readCustomOptions();
    try {
      localStorage.setItem(INTENT_KEY, selected);
      localStorage.setItem(INTENT_CUSTOM_KEY, JSON.stringify(customOpts));
      // Clear any skip stored before 2.8.51, or anyone who ticked the
      // old box would keep bypassing the choice they now need.
      localStorage.removeItem(INTENT_SKIP_KEY);
    } catch (e) {}
    close();
    if (_pendingArtist) {
      const artist = _pendingArtist;
      _pendingArtist = null;
      if (demo.demoActive()) {
        if (dip) return renderDemoResults(artist);
        return renderDemoDiveProgress(artist);
      }
      runSearchWithOptions(artist, { ...optionsForIntent(selected, customOpts), dip });
    }
  };

  // Rebind cleanly each time so handlers don't stack across opens.
  const goEl = document.getElementById("intent-go");
  const cancelEl = document.getElementById("intent-cancel");
  const freshGo = goEl.cloneNode(true); goEl.replaceWith(freshGo);
  const freshCancel = cancelEl.cloneNode(true); cancelEl.replaceWith(freshCancel);
  freshGo.addEventListener("click", () => showDiveStep(true));

  const backEl = document.getElementById("intent-back");
  if (backEl) {
    const freshBack = backEl.cloneNode(true);
    backEl.replaceWith(freshBack);
    freshBack.addEventListener("click", () => showDiveStep(false));
  }

  const startEl = document.getElementById("intent-start");
  if (startEl) {
    const freshStart = startEl.cloneNode(true);
    startEl.replaceWith(freshStart);
    freshStart.addEventListener("click", () => confirm());
  }

  // Which half of the dialog is showing: the three choices, or how a
  // dive should read.
  function showDiveStep(on) {
    document.getElementById("intent-choices")?.classList.toggle("hidden", on);
    document.getElementById("intent-adjust")?.classList.toggle("hidden", !on);
    if (!on) document.getElementById("intent-warning")?.classList.add("hidden");
    else paint();
    document.getElementById("intent-back")?.classList.toggle("hidden", !on || !artistName);
    document.getElementById("intent-start")?.classList.toggle("hidden", !on);
    // Only on the first step, and only with someone to start the bill.
    document.getElementById("intent-multi")?.classList.toggle("hidden", on || !artistName);
    const t = document.getElementById("intent-title");
    if (t) t.textContent = on ? "How deep?" : (artistName || "How should DeepDive search?");
    if (sub) {
      sub.textContent = on
        ? `Reading ${artistName || "their catalogue"} against your library.`
        : (artistName
          ? "A few songs, or everything they've released."
          : "Pick what a dive does by default. You can change it any time.");
    }
  }
  // Opened from Settings there is no artist, so the options are the
  // whole point and the choices would be an empty step.
  showDiveStep(!artistName);

  // A dip is a dive that stops early and keeps only the best hour, so
  // it takes the same options and the same route in — the difference is
  // what comes out, not how it is asked for.
  // Multi-Dip starts from whoever you just searched, since that's almost
  // always someone on the bill — usually the one you're going for.
  const multiEl = document.getElementById("intent-multi");
  if (multiEl) {
    const freshMulti = multiEl.cloneNode(true);
    multiEl.replaceWith(freshMulti);
    freshMulti.classList.toggle("hidden", !artistName || diveStepShowing());
    const multiOn = demo.demoActive() || lastfm.hasKey();
    freshMulti.disabled = !multiOn;
    freshMulti.title = multiOn ? "" : NEEDS_LASTFM_FULL;
    freshMulti.addEventListener("click", () => {
      const artist = _pendingArtist;
      close();
      _pendingArtist = null;
      if (demo.demoActive()) return renderDemo("multidip");
      _showBill = artist ? [{ id: null, name: artist }] : [];
      renderShow();
    });
  }

  const dipEl = document.getElementById("intent-dip");
  if (dipEl) {
    const freshDip = dipEl.cloneNode(true);
    dipEl.replaceWith(freshDip);
    // A Dip is Last.fm's idea of an artist's best hour. Without a key it
    // quietly became a catalogue read in catalogue order, which isn't a
    // Dip. Shown, but off, with the reason in place of the description.
    const dipOn = demo.demoActive() || lastfm.hasKey();
    freshDip.disabled = !dipOn;
    const dipSub = freshDip.querySelector(".intent-choice-sub");
    if (dipSub) dipSub.textContent = dipOn ? DIP_SUB : NEEDS_LASTFM;
    freshDip.addEventListener("click", () => confirm({ dip: true }));
  }
  freshCancel.addEventListener("click", () => { _pendingArtist = null; close(); });
  modal.addEventListener("click", (e) => { if (e.target === modal) { _pendingArtist = null; close(); } });
  document.addEventListener("keydown", function onKey(e) {
    if (modal.classList.contains("hidden")) { document.removeEventListener("keydown", onKey); return; }
    if (e.key === "Escape") { _pendingArtist = null; close(); document.removeEventListener("keydown", onKey); }
    if (e.key === "Enter") { confirm(); document.removeEventListener("keydown", onKey); }
  });
}

function readCustomOptions() {
  return {
    excludeLive: !!document.getElementById("opt-live")?.checked,
    excludeCensored: !!document.getElementById("opt-censored")?.checked,
    excludeInstrumental: !!document.getElementById("opt-instrumental")?.checked,
    excludeAcappella: !!document.getElementById("opt-acappella")?.checked,
    matchRemasters: !!document.getElementById("opt-remaster")?.checked,
    includeCompilations: !!document.getElementById("opt-compilations")?.checked,
    includeAppearsOn: !!document.getElementById("opt-appears-on")?.checked,
  };
}

/**
 * The one artist search.
 *
 * Every artist search in the app is this: same field, same dropdown,
 * same keyboard handling. Only where the names come from and what
 * happens on choosing one differ. Custom mixes had a `<select>` of
 * several hundred artists, which was unusable and looked like a
 * different feature entirely.
 *
 * @param source    async (query) => [{ id, name, image_url }]
 * @param onChoose  called with the chosen item
 * @param allowPin  show the pin button — only meaningful where the
 *                  result is a real Spotify artist rather than a name
 *                  already in the library
 */
function wireArtistSearch({ inputId, listId, source, onChoose, allowPin = false }) {
  const input = document.getElementById(inputId);
  const list = document.getElementById(listId);
  if (!input || !list) return null;

  let timer = null, items = [], active = -1;
  const close = () => { list.classList.remove("open"); list.innerHTML = ""; items = []; active = -1; };
  const choose = (it) => {
    if (!it) return;
    input.value = it.name;
    close();
    input.blur();
    onChoose(it);
  };

  input.addEventListener("input", () => {
    const q = input.value.trim();
    clearTimeout(timer);
    if (q.length < 2) return close();
    timer = setTimeout(async () => {
      try {
        items = await source(q);
        if (!items || !items.length) return close();
        list.innerHTML = items.map((it, i) => `
          <div class="autofill-item" data-i="${i}">
            ${it.image_url ? `<img src="${esc(it.image_url)}" alt="">` : ""}
            <span class="autofill-name">${esc(it.name)}</span>
            ${allowPin ? `<button type="button" class="autofill-pin" data-pin-i="${i}" title="Add to your crate" aria-label="Pin ${esc(it.name)}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            </button>` : ""}
          </div>`).join("");
        list.classList.add("open");
        active = -1;
        list.querySelectorAll(".autofill-item").forEach((el) => {
          el.addEventListener("mousedown", (ev) => {
            if (ev.target.closest(".autofill-pin")) return;
            ev.preventDefault();
            choose(items[+el.dataset.i]);
          });
        });
        list.querySelectorAll("[data-pin-i]").forEach((btn) => {
          btn.addEventListener("mousedown", (ev) => { ev.preventDefault(); ev.stopPropagation(); });
          btn.addEventListener("click", (ev) => {
            ev.preventDefault(); ev.stopPropagation();
            const it = items[+btn.dataset.pinI];
            if (!it) return;
            watchlist.pin(it.name, { spotifyId: it.id, imageUrl: it.image_url || null, imageUrlLarge: it.image_url_large || null });
            flash(`${it.name} is in your crate.`);
            close();
            input.value = "";
            addPinToRow(it.name);
          });
        });
      } catch (e) { close(); }
    }, 250);
  });

  input.addEventListener("keydown", (e) => {
    if (!list.classList.contains("open")) return;
    const els = Array.from(list.querySelectorAll(".autofill-item"));
    if (e.key === "ArrowDown") { e.preventDefault(); active = Math.min(active + 1, els.length - 1); els.forEach((el, i) => el.classList.toggle("active", i === active)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); active = Math.max(active - 1, 0); els.forEach((el, i) => el.classList.toggle("active", i === active)); }
    else if (e.key === "Enter" && active >= 0) { e.preventDefault(); choose(items[active]); }
    else if (e.key === "Escape") close();
  });
  input.addEventListener("blur", () => setTimeout(close, 120));

  return { close, isOpen: () => list.classList.contains("open") };
}

function wireSearchBar() {
  const input = document.getElementById("artist-input");
  const goBtn = document.getElementById("search-go-btn");
  const list = document.getElementById("autofill-list");
  const settingsBtn = document.getElementById("settings-toggle-btn");

  // Kept guarded rather than deleted: the shell can still be asked for
  // the icon, and a screen that does will want this behaviour.
  settingsBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const n = input.value.trim();
    openIntentModal(n || null, { force: true });
  });

  // Dismiss the keyboard on submit. On a phone it otherwise stays up
  // over the dive screen that just opened, covering the thing the
  // search was for.
  const go = () => {
    const n = input.value.trim();
    if (!n) return;
    input.blur();
    startSearch(n);
  };
  goBtn.addEventListener("click", go);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !list.classList.contains("open")) go(); });

  wireArtistSearch({
    inputId: "artist-input",
    listId: "autofill-list",
    source: (q) => demo.demoActive() ? demoSearchArtists(q, 6) : client.searchArtists(q, 6),
    onChoose: (it) => startSearch(it.name, { artist: it }),
    allowPin: true,
  });
}


/**
 * A number fixed for the browser session.
 *
 * Anything drawn at random on a page someone returns to — suggestions,
 * the pins shown on Home — should still be there when they come back,
 * and only change when they ask it to.
 */
function sessionSeed() {
  try {
    let seed = parseInt(sessionStorage.getItem("deepdive_sugg_seed") || "0", 10);
    if (!seed) { seed = Date.now() >>> 0; sessionStorage.setItem("deepdive_sugg_seed", String(seed)); }
    return seed;
  } catch (e) {
    return 12345;
  }
}

/**
 * @param compact     Home shows a short row with a way through to Dives.
 * @param showAllPins Dives is where the full pin list belongs.
 */
async function loadSuggestions({ compact = false, showAllPins = false } = {}) {
  _suggestOpts = { compact, showAllPins };
  document.getElementById("rl-recheck")?.addEventListener("click", async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    btn.textContent = "Checking…";
    const stillLimited = await verifyRateLimit();
    if (stillLimited) {
      btn.disabled = false;
      btn.textContent = "Still paused, check again";
    } else {
      flash("Spotify is responding again.");
      renderHome();
    }
  });

  const el = document.getElementById("suggestions-row");
  if (!el) return;

  try {
    await buildSuggestionRow(el);
  } catch (err) {
    // Never fail silently. An empty row with no explanation is
    // indistinguishable from a broken app, which is exactly how the
    // last one presented.
    el.innerHTML = `<p class="crate-note row-label">Couldn't build suggestions: ${esc(err && err.message ? err.message : String(err))}</p>`;
    console.error("[DeepDive] suggestion row failed:", err);
  }
}

async function buildSuggestionRow(el) {
  // Two halves. The listening half needs API calls; the library half is
  // computed from the cache and costs nothing — so if Spotify is slow,
  // rate-limited, or the token is stale, the row still populates.
  const blocked = watchlist.blockedNameSet("dives");
  const pins = watchlist.pinned();
  const pinNames = new Set(pins.map((e) => (e.name || "").trim().toLowerCase()));
  const doneNames = new Set(watchlist.listDone().map((e) => (e.name || "").trim().toLowerCase()));
  const exclude = new Set([...blocked, ...pinNames, ...doneNames]);

  // Paint pins IMMEDIATELY, before anything async.
  //
  // Pins live in localStorage and are synchronously available. They need
  // no network and no IndexedDB, so making them wait on either is simply
  // wrong — and it's why this looked broken for three rounds: the row
  // awaited both halves before rendering even once, which meant up to
  // sixteen seconds of blank page whenever Spotify was slow.
  //
  // Anything the user explicitly asked for should appear at once, and
  // generated suggestions should fill in around it.
  renderSuggestionRow(el, pins, [], false, { pending: true });

  // Stable for the session: something that caught your eye should still
  // be there when you come back to the page.
  const seed = sessionSeed();

  // Tiles render at 56px, which is ~168 device pixels on a 3x phone.
  // Spotify's smallest artist image is 160px and its smallest album
  // image is only 64px, so the small variant visibly pixelates. Use the
  // middle one (320/300) for tiles and keep the 640px for full screen.
  const smallest = (imgs) => (imgs && imgs.length
    ? (imgs.length >= 2 ? imgs[1].url : imgs[0].url)
    : null);
  // Spotify returns one photo at three sizes, widest first. Tiles want
  // the small copy; the full-screen dive wants the 640px original, and
  // upscaling the small one is what made dive photos look soft.
  const biggest = (imgs) => (imgs && imgs.length ? imgs[0].url : null);

  // --- library half (free) ---
  // Bounded: storage that hangs rather than fails would otherwise stall
  // the whole row with nothing to show and nothing to report. A missed
  // suggestion is a far better outcome than a blank page.
  let libraryPicks = [];
  let cachedArt = { byId: new Map(), byName: new Map(), largeById: new Map(), largeByName: new Map() };
  try {
    const cached = await Promise.race([
      libraryCache.peek(),
      new Promise((resolve) => setTimeout(() => resolve([]), 2500)),
    ]);
    if (cached && cached.length) {
      libraryPicks = insights.librarySuggestions(cached, { exclude, limit: 6, seed: _suggestSeed });
      // Artwork for anything already in the library, free of charge.
      cachedArt = insights.artworkFromCache(cached);
      _cachedArt = cachedArt;
      // Sampler candidates come from the same read — no extra cost.
      // Keep the full pool rather than a trimmed twelve, so each run can
      // draw a different handful from it.
      // The sampler is a mix, so it honours the mix block rather than
      // the dive one. It used to filter on the dive block — so blocking
      // an artist from suggestions silently barred them from samplers
      // while leaving them in every other mix.
      const mixBlocked = watchlist.blockedNameSet("mixes");
      _samplerPool = insights.artistsBarelyExplored(cached, {
        maxTracks: 3, limit: 500,
      }).filter((a) => !mixBlocked.has((a.name || "").trim().toLowerCase()));
    }
  } catch (e) { /* cache unavailable — listening half still works */ }

  // --- listening half (API) ---
  let listeningPicks = [];
  let listeningFailed = false;
  // Your top artists and recently-played move over days, not seconds,
  // so re-reading them on every tab switch spends two requests to
  // rebuild the same answer — and reshuffles the row while you're
  // looking at it. Held for the session unless the refresh control asks
  // for a different draw.
  if (_listeningCache && _listeningCache.seed === seed) {
    listeningPicks = _listeningCache.picks.filter((s2) => {
      const k = (s2.name || "").trim().toLowerCase();
      return !exclude.has(k) && !libraryPicks.some((l) => l.id === s2.id);
    });
  } else try {
    // Also bounded. If Spotify is rate-limited these retry with backoff
    // for minutes; the row should appear regardless.
    const [top, recent] = await Promise.race([
      Promise.all([
        client.getTopArtists("medium_term", 10),
        client.getRecentlyPlayedArtists(50),
      ]),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timed out")), 8000)),
    ]);
    const seen = new Map();
    for (const a of top) if (!seen.has(a.id)) seen.set(a.id, { id: a.id, name: a.name, image_url: smallest(a.images), image_url_large: biggest(a.images), reason: "you've been playing them" });
    for (const a of recent) if (!seen.has(a.id)) seen.set(a.id, { id: a.id, name: a.name, image_url: null, reason: "played recently" });
    listeningPicks = Array.from(seen.values()).filter((s2) => {
      const k = (s2.name || "").trim().toLowerCase();
      return !exclude.has(k) && !libraryPicks.some((l) => l.id === s2.id);
    });
    listeningPicks = insights.seededPick(listeningPicks, 6, seed);
    _listeningCache = { seed, picks: listeningPicks };
  } catch (e) {
    listeningFailed = true; // library half still works
    // The suggestion row is the app's canary: it touches Spotify on
    // every load and is the first thing to go quiet when something is
    // wrong. Rather than leaving a silently short row, raise a banner
    // that says which problem it is.
    raiseApiBanner(e);
  }

  if (!listeningFailed) clearApiBanner();
  const suggestions = [...listeningPicks, ...libraryPicks];

  // Borrow cached artwork before considering any network request. Most
  // suggested artists are in the library already, so this covers the
  // majority for nothing — and per-artist photo requests were exactly
  // what was silently failing under rate limiting.
  for (const x of suggestions) {
    if (x.image_url) continue;
    const key = (x.name || "").trim().toLowerCase();
    x.image_url = cachedArt.byId.get(x.id)
      || cachedArt.byName.get(key)
      || null;
    // The cache keeps a large variant of everything it keeps a small one
    // of. Borrowing only the small copy is what left sampler slideshows
    // and tile-launched dives pixelated: nothing downstream had anything
    // better to reach for.
    x.image_url_large = (cachedArt.largeById && cachedArt.largeById.get(x.id))
      || (cachedArt.largeByName && cachedArt.largeByName.get(key))
      || x.image_url_large
      || null;
  }

  // Render NOW, before fetching any artwork.
  //
  // Artwork is one API request per artist. When the app is rate-limited
  // each of those retries with backoff, so awaiting them before the
  // first render can block the entire row — pins included — for minutes,
  // or forever. Pins are the user's own deliberate choices and must
  // never wait on a decorative lookup.
  try {
    renderSuggestionRow(el, pins, suggestions, _suggestOpts.showAllPins, { listeningFailed, hasCache: libraryPicks.length > 0 });
  } catch (e) {
    el.innerHTML = `<p class="crate-note row-label">Couldn't build suggestions.</p>`;
  }

  // Then enrich in the background and re-render if anything arrives.
  const missing = suggestions.filter((x) => !x.image_url).map((x) => x.id).filter(Boolean);
  if (missing.length) {
    try {
      const details = await client.getArtistsByIds(missing.slice(0, 12));
      const byId = new Map(details.map((a) => [a.id, smallest(a.images)]));
      const bigById = new Map(details.map((a) => [a.id, biggest(a.images)]));
      let changed = false;
      for (const x of suggestions) {
        if (!x.image_url && byId.get(x.id)) {
          x.image_url = byId.get(x.id);
          x.image_url_large = bigById.get(x.id) || null;
          changed = true;
        }
      }
      // Only redraw if the row is still on screen and something changed;
      // the user may have navigated away while this was in flight.
      if (changed && document.getElementById("suggestions-row") === el) {
        renderSuggestionRow(el, pins, suggestions, _suggestOpts.showAllPins);
      }
    } catch (e) { /* photos are optional; the row is already up */ }
  }
}

/**
 * Renders pins first (higher intent — you asked for these by name), then
 * the generated suggestions, each labelled with why it's being shown.
 * An unexplained recommendation is clutter; a reason makes it a prompt.
 */
/**
 * Add a pin to the already-rendered row without rebuilding it. Used when
 * pinning from the autofill dropdown: that artist usually isn't in the
 * suggestions at all, so nothing about the suggestions needs to change.
 * Falls back to a full load only if the row hasn't been rendered yet.
 */
function addPinToRow(name) {
  if (!_row || !_row.el || !document.getElementById("suggestions-row")) {
    loadSuggestions();
    return;
  }
  _row.pins = watchlist.pinned();
  const key = (name || "").trim().toLowerCase();
  // If they happened to be suggested too, drop the duplicate.
  _row.suggestions = _row.suggestions.filter((x) => (x.name || "").trim().toLowerCase() !== key);
  renderSuggestionRow(_row.el, _row.pins, _row.suggestions, _row.showAllPins, _row.state);
}

// The last rendered row. Pinning, unpinning and blocking all change only
// which items belong where — none of them need fresh data — so they
// adjust this and redraw rather than re-running the whole build, which
// would fire API calls again and visibly flash the row.
let _row = null;
let _suggestOpts = { compact: false, showAllPins: false };
// Bumped by the refresh control so a re-draw picks a different set from
// the same pool rather than returning the same faces.
let _suggestSeed = 0;
// The listening half of the suggestion row, held for the session. It
// costs two Spotify requests and the answer barely moves.
let _listeningCache = null;

function renderSuggestionRow(el, pins, suggestions, showAllPins = false, state = {}) {
  _row = { el, pins, suggestions, showAllPins, state };
  // Home shows a taste and points at Dives; Dives shows everything.
  //
  // The counts are per row rather than absolute. Four items is a full
  // row on a phone and half an empty one on a desktop grid four across,
  // which made Home look unfinished at width rather than deliberately
  // short.
  const compact = _suggestOpts.compact;
  const perRow = columnsAtWidth();
  if (compact) suggestions = suggestions.slice(0, perRow * 2);
  let pinHeading = "From your crate";
  let shownPins;
  if (compact) {
    const upNext = watchlist.listUpNext();
    if (upNext.length) {
      pinHeading = "Up next";
      shownPins = upNext;
    } else {
      shownPins = insights.seededPick(pins, 4, (_suggestSeed || 0) ^ sessionSeed());
    }
  } else {
    shownPins = [];
  }
  const extraPins = 0;

  // Tiles lead with artwork. The reason line stays — an unexplained
  // suggestion is clutter — but it's secondary text now rather than a
  // mono badge competing with the name.
  const initial = (n) => esc((n || "?").trim().charAt(0).toUpperCase());
  const art = (name, imageUrl) => imageUrl
    ? `<img src="${esc(imageUrl)}" alt="" class="tile-art" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'tile-art-fallback',textContent:'${initial(name)}'}))">`
    : `<span class="tile-art-fallback">${initial(name)}</span>`;

  const tile = (name, imageUrl, sub, actions, isPin, artistId = "") => `
    <div class="tile-wrap${isPin ? " is-pin" : ""}">
      <button class="tile" data-search="${esc(name)}" data-artist-id="${esc(artistId || "")}">
        ${art(name, imageUrl)}
        <span class="tile-text">
          <span class="tile-title">${esc(name)}</span>
          ${sub ? `<span class="tile-sub">${esc(sub)}</span>` : ""}
        </span>
      </button>
      ${actions ? `
        <button class="tile-more" data-more aria-label="More for ${esc(name)}" aria-expanded="false">
          <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>
        </button>
        <span class="tile-actions">${actions}</span>` : ""}
    </div>`;

  const pinsHtml = shownPins.length ? `
    <div class="row-head"><h2>${pinHeading}</h2></div>
    <div class="tile-grid">
      ${shownPins.map((p) => tile(p.name, p.image_url, null,
        `<button class="tile-btn${watchlist.isUpNext(p.name) ? " is-on" : ""}" data-upnext="${esc(p.name)}" title="${watchlist.isUpNext(p.name) ? "Remove from Up next" : "Add to Up next"}">${STAR_SVG}</button>
         <button class="tile-btn" data-block="${esc(p.name)}" data-sid="${esc(p.spotify_id || "")}" title="Never suggest this artist">&minus;</button>
         <button class="tile-btn danger" data-unpin="${esc(p.id)}" data-name="${esc(p.name)}" title="Unpin">&times;</button>`, true, p.spotify_id)).join("")}
    </div>
    ${extraPins > 0 ? `<div style="text-align:center;margin-top:10px;"><button class="btn btn-ghost btn-small" id="show-more-pins">Show ${extraPins} more</button></div>` : ""}` : "";

  const suggHtml = suggestions.length ? `
    <div class="row-head"><h2>Suggested</h2><span class="qual">for you</span>
      ${demo.demoActive() ? "" : `<button class="row-icon" id="sugg-refresh" title="Show a different set" aria-label="Refresh suggestions">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/></svg>
      </button>`}
      <button class="row-icon" id="sugg-random" title="Dive one of these at random" aria-label="Random dive">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.4" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.4" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.4" fill="currentColor"/></svg>
      </button>
      ${compact ? `<button class="row-more" data-tab="dives">All dives</button>` : ""}</div>
    <div class="tile-grid">
      ${suggestions.map((sg) => tile(sg.name, sg.image_url, sg.reason,
        `<button class="tile-btn" data-upnext="${esc(sg.name)}" data-sid="${esc(sg.id || "")}" data-img="${esc(sg.image_url || "")}" data-img-big="${esc(sg.image_url_large || "")}" title="Add to Up next">${STAR_SVG}</button>
         <button class="tile-btn" data-pin="${esc(sg.name)}" data-sid="${esc(sg.id || "")}" data-img="${esc(sg.image_url || "")}" data-img-big="${esc(sg.image_url_large || "")}" title="Add to your crate">+</button>
         <button class="tile-btn danger" data-block="${esc(sg.name)}" data-sid="${esc(sg.id || "")}" title="Never suggest this artist">&minus;</button>`, false, sg.id)).join("")}
    </div>` : "";

  // Never leave the row silently blank — an empty area with no
  // explanation reads as broken. Say which half was unavailable.
  // Half the suggestions come from the library, so without a cache the
  // row is quietly thinner and nothing says why. `hasCache` was already
  // being passed here and never read.
  let cacheHtml = "";
  if (state.hasCache === false && suggestions.length) {
    cacheHtml = `
      <p class="nav-hint">Some suggestions come from your Liked Songs, which haven't been read yet.
        <button class="btn btn-ghost btn-small" data-read-library>Read my library</button></p>`;
  }

  let emptyHtml = "";
  if (!suggestions.length) {
    if (state.pending) {
      // Placeholders in the shape of the answer, rather than a line of
      // text where the results will be.
      emptyHtml = `
        <div class="row-head"><h2>Suggested</h2><span class="qual">for you</span></div>
        <div class="tile-grid">
          ${Array.from({ length: 6 }, () => `
            <div class="tile-skeleton">
              <span class="sk-art"></span>
              <span class="sk-lines"><span class="sk-line"></span><span class="sk-line short"></span></span>
            </div>`).join("")}
        </div>`;
    } else if (!shownPins.length) {
      const why = state.listeningFailed
        ? "Couldn't reach Spotify for suggestions."
        : "Suggestions appear after your first search.";
      emptyHtml = `<p class="crate-note row-label">${esc(why)} Add an artist to your crate to keep them here.</p>`;
    }
  }

  // Two independently-painted sections. Keeping them separate means
  // changing the pins never repaints the suggestions, which is where all
  // the avatars are — repainting those was the visible flash.
  if (!el.querySelector("#pins-section") || !el.querySelector("#sugg-section")) {
    el.innerHTML = `<div id="pins-section"></div><div id="sugg-section"></div>`;
  }
  const pinsSection = el.querySelector("#pins-section");
  const suggSection = el.querySelector("#sugg-section");

  if (state.pinsOnly) {
    pinsSection.innerHTML = pinsHtml;
  } else {
    pinsSection.innerHTML = pinsHtml;
    suggSection.innerHTML = suggHtml + emptyHtml + cacheHtml;
    wireReadLibrary(suggSection, () => loadSuggestions(_suggestOpts));
  }


  el.querySelectorAll("[data-search]").forEach((b) =>
    b.addEventListener("click", () => startSearch(b.dataset.search, { id: b.dataset.artistId || null })));

  const redraw = () => renderSuggestionRow(_row.el, _row.pins, _row.suggestions, _row.showAllPins, _row.state);
  // Repaint pins alone — suggestions and their images stay untouched.
  const redrawPins = () => renderSuggestionRow(
    _row.el, _row.pins, _row.suggestions, _row.showAllPins,
    Object.assign({}, _row.state, { pinsOnly: true })
  );

  // Removing a single pill should touch only that pill. Re-rendering the
  // row replaces innerHTML, which tears down and rebuilds every element
  // including all the avatars — that repaint is the flash, and stopping
  // the API calls alone didn't remove it.
  const dropPill = (btn) => {
    const wrap = btn.closest(".tile-wrap");
    if (!wrap) { redraw(); return; }
    const row = wrap.parentElement;
    wrap.remove();
    // If that emptied a section, take its header and row away too,
    // rather than leaving a stranded label.
    if (row && !row.querySelector(".tile-wrap")) {
      const head = row.previousElementSibling;
      if (head && head.classList.contains("row-head")) head.remove();
      row.remove();
    }
  };

  el.querySelectorAll("[data-pin]").forEach((b) => b.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const name = b.dataset.pin;
    watchlist.pin(name, { spotifyId: b.dataset.sid || null, imageUrl: b.dataset.img || null, imageUrlLarge: b.dataset.imgBig || null });
    flash(`${name} is in your crate.`);
    // Move it from suggestions to pins locally — the underlying data
    // hasn't changed, only where this artist belongs.
    const key = name.trim().toLowerCase();
    _row.suggestions = _row.suggestions.filter((x) => (x.name || "").trim().toLowerCase() !== key);
    _row.pins = watchlist.pinned();
    dropPill(b);        // remove it from suggestions in place
    redrawPins();       // and repaint only the pins section
  }));

  el.querySelectorAll("[data-upnext]").forEach((b) => b.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const name = b.dataset.upnext;
    const on = !watchlist.isUpNext(name);
    watchlist.setUpNext(name, on, {
      spotifyId: b.dataset.sid || null,
      imageUrl: b.dataset.img || null,
      imageUrlLarge: b.dataset.imgBig || null,
    });
    flash(on ? `${name} is up next.` : `${name} is off Up next.`);
    loadSuggestions(_suggestOpts);
  }));
  el.querySelectorAll("[data-unpin]").forEach((b) => b.addEventListener("click", (ev) => {
    ev.stopPropagation();
    // Confirm before removing — a pin was a deliberate act, so losing one
    // to a stray tap would be annoying.
        watchlist.unpin(b.dataset.unpin);
    _row.pins = _row.pins.filter((p) => p.id !== b.dataset.unpin);
    dropPill(b);
  }));

  // Suggestions are drawn from a much larger pool than the row shows,
  // so a refresh is a re-draw rather than a fetch — no requests spent.
  document.getElementById("sugg-refresh")?.addEventListener("click", () => {
    _suggestSeed = (Date.now() >>> 0) ^ Math.floor(Math.random() * 0xffffffff);
    // A deliberate refresh should go back to Spotify; a tab switch
    // should not.
    _listeningCache = null;
    loadSuggestions(_suggestOpts);
  });

  // Picks from what's on screen, so it can't offer an artist the row
  // has already ruled out as blocked or already-dived.
  document.getElementById("sugg-random")?.addEventListener("click", () => {
    const pool = suggestions.concat(pins);
    if (!pool.length) return flash("Nothing to pick from yet.");
    const pick = pool[Math.floor(Math.random() * pool.length)];
    // Pins keep their own entry id in `id`; only suggestions use it for
    // the Spotify id.
    startSearch(pick.name, { id: ("spotify_id" in pick ? pick.spotify_id : pick.id) || null });
  });

  el.querySelectorAll("[data-block]").forEach((b) => b.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const name = b.dataset.block;
    // From a tile, the block means dives — that's the context you're in.
    // Mixes are blocked separately from Pins & blocked, because not
    // wanting to explore an artist isn't the same as not wanting to
    // hear tracks you already liked.
    watchlist.block(name, b.dataset.sid || null, ["dives"]);
    flash(`${name} won't be suggested for dives.`);
    const key = name.trim().toLowerCase();
    _row.suggestions = _row.suggestions.filter((x) => (x.name || "").trim().toLowerCase() !== key);
    dropPill(b);
  }));

  const moreBtn = document.getElementById("show-more-pins");
  // Pins are unlimited by design, so long lists collapse rather than
  // being capped — the user decides how messy their own list gets.
  if (moreBtn) moreBtn.addEventListener("click", () => {
    _row.showAllPins = true;
    redraw();
  });
}

// ============================================================
// Search run (progress -> results)
// ============================================================
// Turns a preflight failure into something actionable. A 403 here almost
// always means the connected token is missing a scope DeepDive needs
// (the exact situation the Flask health check was added for) — the fix
// is reconnecting so Spotify re-grants permissions.
async function preflight() {
  try {
    await client.healthCheck();
  } catch (e) {
    const status = e && e.status;
    if (status === 403 || status === 401) {
      throw new Error(
        "Spotify rejected this connection (missing or expired permissions). " +
        "Open the menu and choose Disconnect Spotify, then connect again to re-grant access."
      );
    }
    throw new Error(`Couldn't reach Spotify: ${e.message || e}`);
  }
}

// Entry point from the search bar / pills / watchlist. Shows the intent
// chooser first (unless the user opted out), then runs the search.
/**
 * Tiles used to hand over the image they were already showing, so the
 * dive screen had something up instantly. That image is a thumbnail,
 * and full-screen it was visibly pixelated on every tile-started dive —
 * which is why a dive from the search box looked right and one from a
 * tile did not. The dive now shows a loading field until the real photo
 * is ready, so no caller needs to supply artwork.
 */
function startSearch(artistName, identity = {}) {
  if (demo.demoActive()) return renderDemoChooser(artistName);
  if (blockedByRateLimit()) return;
  rememberArtistChoice(artistName, identity);
  _lastDiveArtist = artistName;
  _haveArtistPhoto = false;
  openIntentModal(artistName);
}

async function runSearchWithOptions(artistName, opts) {
  // The full screen is not opened until there is a photo to put on it.
  // Every attempt to fill that gap with something cheap — the tile's own
  // thumbnail — looked pixelated, because a 56px tile image stretched
  // across a phone always will. A spinner on the page you were already
  // on costs a second or two and is never wrong.
  showDiveSpinner();
  let artist = null;
  try {
    await preflight();
    // Usually already answered: the chooser asked, for its photo.
    artist = await lookupArtist(artistName);
    if (!artist) {
      throw new Error(`No Spotify artist found matching "${artistName}".`);
    }
    await preloadPhoto(largestImage(artist.images));
  } catch (e) {
    hideDiveSpinner();
    if (!_diveCancelled) renderProgressError(e.message || String(e), e);
    return;
  }
  if (_diveCancelled) { hideDiveSpinner(); return; }

  hideDiveSpinner();
  showDiveScreen(`Diving into ${artist.name}…`, () => renderHome());
  const opening = largestImage(artist.images);
  if (opening) { _haveArtistPhoto = true; addDiveImage(opening); }
  else if (artist.id) fetchArtistImages(artist.id);

  // A dip wants an hour, not a catalogue. Last.fm knows which tracks
  // matter and a search turns each into something playable — roughly
  // eighteen requests instead of the forty to eighty a catalogue read
  // costs, on a quota group that is usually still answering when the
  // album endpoints have stopped.
  if (opts && opts.dip) {
    const done = await runDipViaSearch(artist, artistName, opts);
    if (done) return;
    // Last.fm knew nothing about them; fall through to the catalogue.
    updateDiveScreen(5, "Reading their catalogue instead…");
  }

  try {
    const catalogResume = await loadDiveCheckpoint(artist, opts);
    const result = await search.runSearch(client, artistName, {
      ...opts,
      libraryCache,
      // Already resolved above so the photo could be loaded first —
      // handed over so the search doesn't spend the request again.
      resolvedArtist: artist,
      onProgress: (pct, stage) => updateDiveScreen(pct, stage),
      // Album art is a fallback for acts with no photo on Spotify, not
      // decoration to mix in alongside one.
      onArtwork: (url) => { if (!_haveArtistPhoto) addDiveImage(url); },
      catalogResume,
      onCatalogCheckpoint: (catalog) => saveDiveCheckpoint(artist, opts, catalog),
      isCancelled: () => _diveCancelled,
    });
    if (_diveCancelled) return;   // abandoned while it ran
    await clearDiveCheckpoint(artist, opts);
    hideDiveScreen();
    lastResult = result;
    history.recordDive({
      artistId: result.artist && result.artist.id,
      artistName: result.artist && result.artist.name,
      imageUrl: result.artist && result.artist.images && result.artist.images.length
        ? result.artist.images[result.artist.images.length - 1].url : null,
      duplicates: (result.duplicate_candidates || []).length,
      newTracks: (result.new_tracks || []).length,
      alreadyLiked: result.already_liked_count || 0,
    });
    if (opts && opts.dip) {
      await presentDip(result);
    } else {
      renderResults(result);
    }
    // If this artist was pinned, the pin has served its purpose. Ask
    // rather than assume — but ask at the moment it's obvious, which is
    // the moment the dive finishes, not later on a list page.
    maybeOfferUnpin(artistName);
  } catch (e) {
    hideDiveScreen();
    if (!_diveCancelled) renderProgressError(e.message || String(e), e);
  }
}

function maybeOfferUnpin(artistName) {
  const entry = watchlist.findPinByName(artistName);
  if (!entry) return;  // only ask about artists that were actually pinned
  const slot = document.getElementById("result-msg");
  if (!slot) return;
  slot.classList.remove("hidden", "error");
  slot.innerHTML = `
    <span>${esc(artistName)} is on your pinned list. Done with it?</span>
    <button class="btn btn-ghost btn-small" id="unpin-after-dive" style="margin-left:10px;">Remove pin</button>`;
  const btn = document.getElementById("unpin-after-dive");
  if (btn) btn.addEventListener("click", () => {
    watchlist.unpin(entry.id);
    slot.textContent = `${artistName} is out of your crate.`;
  });
}

// ---------------------------------------------------------------------
// Full-screen dive
// ---------------------------------------------------------------------
// A dive runs for minutes. It gets the whole screen, filled with the
// artist, and reports along the bottom — rather than a progress bar in a
// box in the middle of an empty page.
//
// Photos arrive over time: the artist's own first, then album covers as
// the catalogue is read, and for a multi-artist scan every artist in
// turn. So the slideshow accepts images as they're discovered rather
// than needing the full set up front.

let _diveCancelled = false;
let _diveImages = [];
let _diveSlideTimer = null;
let _diveSlideIndex = 0;
let _diveWakeLock = null;
let _diveWakePending = false;

const DIVE_CHECKPOINT_KEY = "deepdive_dive_checkpoint_v1";

function diveCheckpointSignature(artist, opts = {}) {
  return [artist?.id || "", !!opts.includeCompilations, !!opts.includeAppearsOn].join(":");
}

async function loadDiveCheckpoint(artist, opts) {
  const saved = await appStore.get(DIVE_CHECKPOINT_KEY);
  return saved?.signature === diveCheckpointSignature(artist, opts) ? saved.catalog : null;
}

function saveDiveCheckpoint(artist, opts, catalog) {
  return appStore.set(DIVE_CHECKPOINT_KEY, {
    version: 1,
    signature: diveCheckpointSignature(artist, opts),
    artist_id: artist?.id || null,
    artist_name: artist?.name || null,
    options: {
      excludeLive: !!opts?.excludeLive,
      excludeCensored: !!opts?.excludeCensored,
      excludeInstrumental: !!opts?.excludeInstrumental,
      excludeAcappella: !!opts?.excludeAcappella,
      matchRemasters: !!opts?.matchRemasters,
      includeCompilations: !!opts?.includeCompilations,
      includeAppearsOn: !!opts?.includeAppearsOn,
      dip: !!opts?.dip,
    },
    catalog,
    updated_at: Date.now(),
  });
}

async function clearDiveCheckpoint(artist, opts) {
  const saved = await appStore.get(DIVE_CHECKPOINT_KEY);
  if (saved?.signature === diveCheckpointSignature(artist, opts)) {
    await appStore.set(DIVE_CHECKPOINT_KEY, null);
  }
}

function setDiveAwakeMessage(text, warning = false) {
  const note = document.getElementById("dive-awake");
  if (!note) return;
  note.textContent = text;
  note.classList.toggle("is-warning", warning);
}

/**
 * Whether losing the screen actually costs anything here.
 *
 * Backgrounding a tab suspends it on a phone, which kills a run. On a
 * desktop it does not, so "do not switch apps" was simply untrue there
 * (issue #16). Touch-primary is the same test CSS uses for this, and it
 * beats sniffing the user agent.
 */
function diveNeedsScreenAwake() {
  try {
    return window.matchMedia?.("(pointer: coarse) and (hover: none)").matches === true;
  } catch (e) {
    return false;
  }
}

/**
 * Only speaks when it has something to say.
 *
 * It used to announce success — "Screen will stay awake" — on every
 * dive, including desktops where nothing was at risk. A working lock is
 * the resting state and needs no text; the warning earns its place only
 * when the screen can sleep and that would stop the run.
 */
let _diveBackground = null;
let _diveBackgroundActive = false;
let _divePrimaryArtwork = false, _diveFallbackArtwork = false, _diveArtGeneration = 0;
let _diveProgress = { current: 0, total: 0, detail: "Starting…" };
async function requestDiveWakeLock() {
  if (_diveWakePending || _diveWakeLock) return;
  const matters = diveNeedsScreenAwake();
  setDiveAwakeMessage("");
  if (!("wakeLock" in navigator) || !navigator.wakeLock?.request) {
    if (matters) setDiveAwakeMessage("Keep this screen open.", true);
    return;
  }
  _diveWakePending = true;
  try {
    const lock = await navigator.wakeLock.request("screen");
    const screen = document.getElementById("dive-screen");
    if (!screen || screen.hidden) {
      await lock.release();
      return;
    }
    _diveWakeLock = lock;
    setDiveAwakeMessage("");
    lock.addEventListener("release", () => {
      if (_diveWakeLock === lock) _diveWakeLock = null;
      const screen = document.getElementById("dive-screen");
      if (screen && !screen.hidden && matters) {
        setDiveAwakeMessage("Keep this screen open.", true);
      }
    });
  } catch (e) {
    _diveWakeLock = null;
    if (matters) setDiveAwakeMessage("Keep this screen open.", true);
  } finally {
    _diveWakePending = false;
  }
}

document.addEventListener("visibilitychange", () => {
  if (_diveBackgroundActive) return;
  const screen = document.getElementById("dive-screen");
  if (document.visibilityState === "visible" && screen && !screen.hidden && !_diveWakeLock) {
    requestDiveWakeLock();
  }
});

/**
 * Fetch an artist's photos when the search result didn't carry any.
 * Fire-and-forget: the slideshow works without it.
 */
function fetchArtistImages(artistId) {
  client.get(`artists/${artistId}`)
    .then((a) => {
      const photo = largestImage(a && a.images);
      if (photo) { _haveArtistPhoto = true; addDiveImage(photo); }
    })
    .catch(() => {});
}

/**
 * Spotify returns an image set widest-first: the same picture at 640,
 * 320 and 160. Anything smaller than the largest will be upscaled to
 * fill the screen and look soft, so only the first is ever wanted.
 */
function largestImage(images) {
  return (images && images.length) ? images[0].url : null;
}

function showDiveScreen(heading, onCancel) {
  const el = document.getElementById("dive-screen");
  if (!el) return;
  _diveCancelled = false;
  _diveProgress = { current: 0, total: 0, detail: "Starting…" };
  _diveImages = [];
  _divePrimaryArtwork = false; _diveFallbackArtwork = false; _diveArtGeneration++;
  _diveSlideIndex = 0;
  document.getElementById("dive-slides").innerHTML = "";
  // Back to the loading field: a new dive has no photo yet, and the last
  // dive's artist must not linger behind it.
  const load0 = document.getElementById("dive-loading");
  if (load0) load0.classList.remove("off");
  document.getElementById("dive-heading").textContent = heading;
  document.getElementById("dive-stage").textContent = "Starting…";
  document.getElementById("dive-fill").style.width = "0%";
  const pc0 = document.getElementById("dive-pct");
  if (pc0) pc0.textContent = "0%";
  el.hidden = false;
  // A screen can be cancelled while Android is still starting its service.
  // Keep this exact promise so a late start is released, never orphaned.
  const background = beginBackgroundWork(heading);
  _diveBackgroundActive = false;
  _diveBackground = background;
  background.then(lease => {
    if (_diveBackground !== background || el.hidden) return lease.release();
    if (lease.active) {
      _diveBackgroundActive = true;
      lease.update(_diveProgress);
      setDiveAwakeMessage("");
    } else requestDiveWakeLock();
  }).catch(() => requestDiveWakeLock());

  const cancel = document.getElementById("dive-cancel");
  if (cancel) {
    const fresh = cancel.cloneNode(true);
    cancel.replaceWith(fresh);
    fresh.addEventListener("click", () => {
      _diveCancelled = true;
      hideDiveScreen();
      if (typeof onCancel === "function") onCancel();
    });
  }
  startSlideshow();
  seedProgressArtwork();
}


/**
 * A spinner over whatever page you were on, shown while the artist is
 * resolved and their photo downloaded. Deliberately not the dive screen:
 * the dive is full-bleed and opening it before there is a photo means
 * showing either a blank field or a stretched thumbnail.
 */
function seedProgressArtwork() {
  const screen = document.getElementById("dive-screen");
  const run = _diveBackground;
  libraryCache.peek().then(tracks => {
    if (_diveBackground !== run || !screen || screen.hidden || _diveImages.length || _divePrimaryArtwork) return;
    const urls = progressArtwork(tracks, watchlist.listEntries());
    urls.slice(0, 12).forEach(url => addDiveImage(url, { fallback: true }));
  }).catch(() => {});
}

function showDiveSpinner() {
  _diveCancelled = false;
  const el = document.getElementById("dive-spinner");
  if (el) el.hidden = false;
}

function hideDiveSpinner() {
  const el = document.getElementById("dive-spinner");
  if (el) el.hidden = true;
}

/**
 * Resolve once the photo is decoded and ready to paint, so the dive
 * screen opens onto it rather than onto a frame of nothing.
 *
 * Never rejects, and gives up after a few seconds: a slow or broken
 * image must not be able to hold the dive at a spinner indefinitely.
 * Without a URL at all it returns immediately — some artists have no
 * photo, and they still get to be dived into.
 */
function preloadPhoto(url, timeoutMs = 5000) {
  if (!url) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const done = () => { if (!settled) { settled = true; resolve(); } };
    const img = new Image();
    img.onload = done;
    img.onerror = done;
    img.src = url;
    setTimeout(done, timeoutMs);
  });
}

/**
 * Show one image and only that one.
 *
 * A Multi-Dip reads artists in turn, and adding each photo to the
 * rotation meant that once two were loaded the screen cycled between
 * them — showing the first artist while the second was being searched.
 * The screen should be about whoever is being read right now.
 */
function preparePrimaryArtwork() {
  _divePrimaryArtwork = true;
  if (_diveFallbackArtwork) {
    _diveFallbackArtwork = false; _diveArtGeneration++;
    _diveImages = []; _diveSlideIndex = 0;
    const slides = document.getElementById("dive-slides");
    if (slides) slides.innerHTML = "";
  }
}

function showOnlyDiveImage(url) {
  if (!url) return;
  preparePrimaryArtwork();
  const run = _diveBackground, generation = _diveArtGeneration;
  const slides = document.getElementById("dive-slides");
  if (!slides) return;
  if (slides.querySelector(".dive-slide.on")?.dataset.url === url) return;
  const probe = new Image();
  probe.onload = () => {
    if (_diveBackground !== run || generation !== _diveArtGeneration) return;
    if (slides.querySelector(".dive-slide.on")?.dataset.url === url) return;
    _diveImages = [url];
    _diveSlideIndex = 0;
    const slide = document.createElement("div");
    slide.className = "dive-slide";
    slide.dataset.url = url;
    slide.style.backgroundImage = `url("${url.replace(/"/g, "%22")}")`;
    slides.appendChild(slide);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      slide.classList.add("on");
      // The previous artist fades out rather than vanishing, then goes.
      for (const old of [...slides.children]) {
        if (old !== slide) {
          old.classList.remove("on");
          setTimeout(() => old.remove(), 900);
        }
      }
      const load = document.getElementById("dive-loading");
      if (load) load.classList.add("off");
    }));
  };
  probe.src = url;
}

/**
 * Add a photo to the rotation. Loads it first, so a broken URL never
 * becomes a blank slide in the cycle. The first one to arrive clears the
 * loading field.
 */function addDiveImage(url, { fallback = false } = {}) {
  if (!url) return;
  if (fallback) {
    if (_divePrimaryArtwork) return;
    _diveFallbackArtwork = true;
  } else preparePrimaryArtwork();
  if (_diveImages.includes(url)) return;
  const run = _diveBackground, generation = _diveArtGeneration;
  const probe = new Image();
  probe.onload = () => {
    if (_diveBackground !== run || generation !== _diveArtGeneration) return;
    if (_diveImages.includes(url)) return;
    const slides = document.getElementById("dive-slides");
    if (!slides) return;
    _diveImages.push(url);
    const slide = document.createElement("div");
    slide.className = "dive-slide";
    slide.dataset.url = url;
    slide.style.backgroundImage = `url("${url.replace(/"/g, "%22")}")`;
    slides.appendChild(slide);
    // First one in shows immediately; the rest wait their turn.
    if (_diveImages.length === 1) {
      // Two frames: the element must be laid out at opacity 0 before the
      // class is added, or the browser coalesces both into one style
      // computation and the transition never runs — a hard cut instead
      // of the fade the stylesheet describes.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        slide.classList.add("on");
        const load = document.getElementById("dive-loading");
        if (load) load.classList.add("off");
      }));
    }
  };
  probe.src = url;
}



function startSlideshow() {
  clearInterval(_diveSlideTimer);
  _diveSlideTimer = setInterval(() => {
    const slides = document.querySelectorAll("#dive-slides .dive-slide");
    if (slides.length < 2) return;
    slides[_diveSlideIndex % slides.length].classList.remove("on");
    _diveSlideIndex = (_diveSlideIndex + 1) % slides.length;
    slides[_diveSlideIndex].classList.add("on");
  }, 4500);
}

function updateDiveScreen(pct, stage) {
  // A cancelled run keeps reporting progress until its loop notices the
  // flag, and those late callbacks used to re-set the tab title after
  // hideDiveScreen had cleared it — leaving "(33%) Working" on a tab
  // showing the home screen, which read as stuck rather than cancelled.
  const screen = document.getElementById("dive-screen");
  if (!screen || screen.hidden) return;
  _diveProgress = { current: pct, total: 100, detail: stage || _diveProgress.detail };
  const background = _diveBackground;
  if (background) background.then(lease => {
    if (_diveBackground === background && !screen.hidden) return lease.update(_diveProgress);
  }).catch(() => {});
  const fill = document.getElementById("dive-fill");
  const st = document.getElementById("dive-stage");
  const pc = document.getElementById("dive-pct");
  if (fill) fill.style.width = `${pct}%`;
  if (pc) pc.textContent = `${pct}%`;
  if (st && stage) st.textContent = stage;
  setTitle(`(${pct}%) DeepDive · Working`);
}

function setDiveHeading(text) {
  const h = document.getElementById("dive-heading");
  if (h) h.textContent = text;
}

function hideDiveScreen() {
  const background = _diveBackground;
  _diveBackground = null;
  _diveBackgroundActive = false;
  if (background) background.then(lease => lease.release()).catch(() => {});
  const el = document.getElementById("dive-screen");
  if (el) el.hidden = true;
  clearInterval(_diveSlideTimer);
  _diveSlideTimer = null;
  if (_diveWakeLock) {
    _diveWakeLock.release().catch(() => {});
    _diveWakeLock = null;
  }
  setTitle("DeepDive");
}

/**
 * Show the artist once known. Separate function so multi-artist dives
 * and the sampler can reuse it as a slideshow later.
 */

// Tracks whether a genuine artist photo has been shown, so a later
// album-art fallback can't replace it.
let _haveArtistPhoto = false;



/**
 * Open a Spotify link in the desktop or mobile client where it exists,
 * falling back to the web player.
 *
 * Opens the web player, always.
 *
 * This used to navigate to a `spotify:` URI and race a 900ms timer
 * against a `visibilitychange` to decide whether the desktop app had
 * taken it. Both outcomes look identical from here: a browser that
 * shows an "open this app?" prompt backgrounds the page itself and
 * cancels the fallback, and a silently-blocked custom-scheme navigation
 * fires nothing at all. Someone without the app got neither the app nor
 * the website.
 *
 * The web player works for everyone and offers to hand off to the
 * desktop app itself, so it does the same job without guessing.
 */
function openInSpotify(webUrl) {
  if (!webUrl) return;
  if (auth.isNativeShell()) {
    openNativeUrl(webUrl).catch(() => flash("Couldn't open Spotify. Try again.", true));
    return;
  }
  window.open(webUrl, "_blank", "noopener");
}


// Turn an error into something a person can act on, plus the technical
// detail underneath. The point is that nobody should ever need to open
// the network console to find out what happened — a 429 with a six-hour
// Retry-After should say "wait until 5pm", not "something went wrong".
function explainError(err) {
  const status = err && err.status;
  const ra = err && (err.retryAfterSeconds ?? parseFloat(err.retryAfter));

  // A quota limit and a rate limit both arrive as 429 but mean different
  // things, and telling someone to "wait a moment" when their daily
  // budget is spent is worse than saying nothing. Spotify distinguishes
  // them with a reason field; so do we.
  if (err && err.quotaExhausted) {
    return {
      headline: "Your Spotify app has used up its quota",
      detail:
        "This is a limit on your own Spotify credentials, not a fault in DeepDive, " +
        "and it isn't something waiting a few seconds fixes. Spotify groups endpoints " +
        "into separate budgets, which is why the home screen can still load normally " +
        "while a dive can't start. Reading an artist's catalogue draws on a different " +
        "budget from your library and listening history. It refills on its own; try " +
        "again later. Dives that read compilations and guest appearances spend far " +
        "more of it than standard ones.",
    };
  }

  if (status === 429 && !Number.isNaN(ra) && ra > 0) {
    const until = new Date(Date.now() + ra * 1000);
    const hrs = Math.floor(ra / 3600);
    const mins = Math.round((ra % 3600) / 60);
    const dur = hrs ? `${hrs}h ${mins}m` : `${Math.max(1, mins)} minutes`;
    const clock = until.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return {
      headline: "Spotify has paused this app",
      detail:
        `Your Spotify app has been rate-limited for about ${dur}, until roughly ${clock}. ` +
        `This isn't a bug and retrying won't help; the limit is on your Spotify credentials, not DeepDive. ` +
        `It usually follows a lot of scanning in a short period, especially with compilations and guest appearances turned on.`,
      canRetry: false,
    };
  }
  if (status === 429) {
    return {
      headline: "Spotify is rate-limiting",
      detail: "Too many requests in a short period. Wait a few minutes.",
      canRetry: true,
    };
  }
  if (status === 401 || status === 403) {
    return {
      headline: "Spotify rejected the connection",
      detail: "Your login may have expired or is missing a permission. Open the menu, choose Disconnect Spotify, then connect again.",
      canRetry: false,
    };
  }
  if (status === 0) {
    return {
      headline: "Couldn't reach Spotify",
      detail: "The request timed out or the network dropped. Check your connection and try again.",
      canRetry: true,
    };
  }
  return {
    headline: "Something went wrong",
    detail: (err && err.message) ? String(err.message) : String(err),
    canRetry: true,
  };
}

/** The technical detail, shown on demand — the network-console view. */
/**
 * Did credit filtering actually engage on the last dive?
 *
 * The point of instrumenting this is that the answer used to be
 * unknowable from outside — the filter could be dead and everything
 * would look normal, only with too many tracks.
 */
function catalogSummaryHtml() {
  if (!_catalogLog.length) return "";
  const guest = _catalogLog.filter((e) => e.creditedOnly);
  const dropped = _catalogLog.reduce((n, e) => n + e.dropped, 0);
  const noGroup = _catalogLog.filter((e) => !e.group).length;
  const rows = guest.slice(-8).map((e) =>
    `<tr><td>${esc(e.name)}</td><td style="text-align:right;">kept ${e.kept}, dropped ${e.dropped}</td></tr>`).join("");
  return `
    <div class="diag-block">
      <div class="diag-label">Last catalogue read</div>
      <div>${_catalogLog.length} releases · ${guest.length} not their own · ${dropped} tracks dropped as uncredited</div>
      ${noGroup ? `<div>${noGroup} releases arrived with no album_group</div>` : ""}
      ${rows ? `<table class="diag-table">${rows}</table>` : ""}
    </div>`;
}

function diagnosticsHtml() {
  const log = client.log || { counts: {}, total: 0 };
  const rows = Object.entries(log.counts)
    .sort((a, b) => b[1] - a[1])
    .map(([path, n]) => `<tr><td>${esc(path)}</td><td style="text-align:right;">${n}</td></tr>`)
    .join("");
  const e = log.lastError;
  const errBlock = e ? `
    <div class="diag-block">
      <div class="diag-label">Last failed request</div>
      <div><strong>HTTP ${esc(e.status)}</strong>${e.reason ? ` · ${esc(e.reason)}` : ""}</div>
      ${e.message ? `<div class="diag-mono">${esc(e.message)}</div>` : ""}
      ${e.retryAfter ? `<div>Retry-After: <strong>${esc(e.retryAfter)}s</strong></div>` : "<div>No Retry-After header</div>"}
      <div class="diag-mono">${esc(e.url || "")}</div>
    </div>` : "";
  return `
    ${errBlock}
    <div class="diag-block">
      <div class="diag-label">Requests this session (${log.total})</div>
      <table class="diag-table">${rows || "<tr><td>none</td><td></td></tr>"}</table>
    </div>
    ${catalogSummaryHtml()}
    <div class="diag-block">
      <div class="diag-label">Build</div>
      <div>${esc(BUILD)}</div>
    </div>
    <div class="diag-block">
      <div class="diag-label">Pacing</div>
      <div>${client._throttleMs ? `${client._throttleMs}ms between requests (learned from rate limiting)` : "none, running at full speed"}</div>
    </div>`;
}

/**
 * Renders its own view. It used to unhide elements inside the old
 * progress card, which the full-screen rewrite removed — so a failed
 * dive was showing nothing at all.
 */
function renderProgressError(msgOrErr, err) {
  setTitle("DeepDive · Error");
  hideDiveScreen();
  const info = explainError(err || msgOrErr);
  root.innerHTML = `
    <div class="card">
      <h1>${esc(info.headline)}</h1>
      <p class="muted" style="line-height:1.55;">${esc(info.detail)}</p>
      <div id="err-diagnosis"><p class="nav-hint">Checking what went wrong…</p></div>
      <details class="diag">
        <summary>Technical details</summary>
        ${diagnosticsHtml()}
      </details>
      <div class="actions">
        <button class="btn btn-primary" id="err-home">Back to search</button>
        <button class="btn btn-ghost hidden" id="err-retry">Try again</button>
      </div>
    </div>`;
  document.getElementById("err-home")?.addEventListener("click", () => renderHome());

  // Run on its own rather than waiting to be asked. Half of what went
  // wrong today was self-inflicted and self-repairable, and nobody
  // should have to know to go looking in Advanced for that.
  const slot = document.getElementById("err-diagnosis");
  diagnose().then((d) => {
    if (!slot.isConnected) return;
    slot.innerHTML = renderDiagnosisBlock(d);
    if (d.code === "DD-OK" || d.code === "DD-FIXED" || d.code === "DD-RATE") {
      const retry = document.getElementById("err-retry");
      if (retry && _lastDiveArtist) {
        retry.classList.remove("hidden");
        retry.textContent = `Try ${_lastDiveArtist} again`;
        retry.addEventListener("click", () => startSearch(_lastDiveArtist));
      }
    }
  }).catch(() => {
    if (slot.isConnected) slot.innerHTML = `<p class="nav-hint">The checks couldn't run either. You're probably offline.</p>`;
  });
}

// ============================================================
// Results (like + playlist)
// ============================================================
/** A track already in the library under some other release. */
function dupRow(d) {
  const matched = d.matched_liked_track ? d.matched_liked_track.name : "";
  return trackRow(d.track, {
    cls: "dup",
    // Confirmed duplicates are collected under a different attribute
    // from new tracks, since they're liked rather than added to a
    // playlist.
    attr: "data-dup",
    match: matched ? `Matches “${matched}”, ${d.match_basis}` : d.match_basis,
  });
}

/**
 * One track. The whole row toggles its checkbox — a 19px box is a poor
 * target on a phone, and the app's tiles already behave this way.
 *
 * `match` is the reason a row is in the "already yours" list; it reads
 * as the row's own explanation rather than an annotation stuck beneath.
 */
function trackRow(t, { checkbox = true, cls = "newt", sub = "", match = "", attr = "data-tid" } = {}) {
  const art = (t.album && t.album.image_url)
    ? `<img src="${esc(t.album.image_url)}" alt="" class="track-art" loading="lazy">`
    : `<span class="track-art-fallback"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg></span>`;
  return `
    <label class="track-row ${cls}" data-rd="${esc((t.album && t.album.release_date) || "")}" data-title="${esc((t.name || "").toLowerCase())}">
      ${art}
      <span class="track-meta">
        <span class="track-name">${esc(t.name)}</span>
        <span class="track-sub">${esc(sub || (t.album && t.album.name) || "")}</span>
        ${match ? `<span class="track-match">${esc(match)}</span>` : ""}
      </span>
      <span class="track-dur">${t.duration_ms ? fmtDur(t.duration_ms) : ""}</span>
      ${checkbox ? `<input type="checkbox" ${attr}="${esc(t.id)}" checked>` : ""}
    </label>`;
}

/**
 * The hero photo fades and drifts as you scroll into the lists. It's an
 * establishing shot — once you're reading track names it's just taking
 * up the screen, and holding it at full strength makes the list feel
 * like it's behind something.
 *
 * Driven off scroll position rather than a scroll-linked CSS animation,
 * which Safari still doesn't support. rAF-throttled so it isn't doing
 * layout work on every scroll event.
 */
let _heroScroll = null;
function attachHeroFade() {
  if (_heroScroll) window.removeEventListener?.("scroll", _heroScroll);
  const hero = document.getElementById("results-hero");
  const photo = document.getElementById("results-hero-photo");
  if (!hero || !photo) return;
  let ticking = false;
  const apply = () => {
    ticking = false;
    const h = hero.offsetHeight || 1;
    const p = Math.min(1, Math.max(0, window.scrollY / h));
    photo.style.opacity = String(1 - p * 0.85);
    // A little slower than the page, so it recedes rather than sliding off.
    photo.style.transform = `translateY(${(p * h * 0.18).toFixed(1)}px)`;
  };
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(apply);
  };
  _heroScroll = onScroll;
  window.addEventListener("scroll", onScroll, { passive: true });
  apply();
}

/**
 * A dip's result: the artist's best hour, ready to save.
 *
 * The dive has already read the catalogue and found what you own, so a
 * dip costs one extra request — Last.fm for the popularity ordering.
 * Without a key it still works, just ordered by the catalogue rather
 * than by what people actually play.
 */
async function presentDip(result) {
  const artistName = (result.artist && result.artist.name) || "";
  const pool = (result.catalog_tracks && result.catalog_tracks.length)
    ? result.catalog_tracks
    : [...(result.duplicate_candidates || []).map((d) => d.track), ...(result.new_tracks || [])];

  let top = [];
  try {
    if (lastfm.hasKey()) top = await lastfm.topTracks(artistName, 50);
  } catch (e) {
    // An ordering we couldn't fetch is not a reason to lose the mix.
    flash("Couldn't reach Last.fm, ordering by catalogue instead.");
  }

  const dip = matching.buildDip(pool, top, {
    familiar: savedFamiliar(),
    likedIds: result.already_liked_ids || [],
  });
  if (!dip.tracks.length) {
    renderProgressError(`Couldn't build a dip for ${artistName}. No tracks came back.`);
    return;
  }
  const mins = Math.round(dip.totalMs / 60000);
  openCardModal({
    id: `dip-${(result.artist && result.artist.id) || artistName}`,
    forArtists: [(result.artist && result.artist.name) || artistName],
    title: `${artistName}`,
    subtitle: top.length
      ? `${dip.tracks.length} tracks, about ${mins} minutes, most played first`
      : `${dip.tracks.length} tracks, about ${mins} minutes`,
    simple: true,
    name: `DeepDive · ${artistName} dip`,
    count: dip.tracks.length,
    tracks: dip.tracks,
  });
}

let _resultsResize = null;
function measureResultsActions() {
  _resultsResize?.disconnect();
  const bar = document.querySelector(".results-actions");
  if (!bar || typeof ResizeObserver === "undefined") return;
  _resultsResize = new ResizeObserver(() => {
    root.style?.setProperty("--results-action-height", `${bar.getBoundingClientRect().height}px`);
  });
  _resultsResize.observe(bar);
}

function renderResults(r) {
  window.scrollTo?.(0, 0);
  setTitle("DeepDive · Results");
  const dups = r.duplicate_candidates || [];
  const news = r.new_tracks || [];
  const artistName = r.artist ? r.artist.name : "";

  const photo = largestImage(r.artist && r.artist.images)
    || (_haveArtistPhoto && _divePrimaryArtwork ? _diveImages[0] : null);
  root.innerHTML = `
    <div class="results-hero${photo ? "" : " no-art"}" id="results-hero">
      <div class="results-hero-photo${photo ? "" : " is-blank"}" id="results-hero-photo"
           ${photo ? `style="background-image:url('${esc(photo)}')"` : ""}></div>
      <div class="results-hero-veil"></div>
      <div class="results-hero-text">
        <h1>${esc(artistName)}</h1>
        <p class="results-stats">
          ${dups.length ? `<span class="results-stat"><span class="dot dup"></span>${dups.length} duplicate${dups.length === 1 ? "" : "s"}</span>` : ""}
          <span class="results-stat"><span class="dot new"></span>${news.length} new</span>
          ${r.already_liked_count ? `<span class="results-stat"><span class="dot liked"></span>${r.already_liked_count} already liked</span>` : ""}
        </p>
      </div>
    </div>
    <div class="results-body">
      ${dups.length ? `
        <div class="crate-header"><span class="label">Already yours, elsewhere</span></div>
        <p class="crate-note">Same recording as something in your Liked Songs, under a different release. Anything ticked gets added to your library.</p>
        <div id="dup-list">
          ${dups.map((d) => dupRow(d)).join("")}
        </div>` : ""}

      <div class="crate-header"><span class="label">New to you</span></div>
      ${news.length ? `
        <div class="sort-row">
          <label for="new-sort">Sort by</label>
          <select id="new-sort" class="sort-select">
            <option value="album" selected>Album order (discography)</option>
            <option value="date-desc">Release date (newest)</option>
            <option value="date-asc">Release date (oldest)</option>
            <option value="title">Title (A–Z)</option>
          </select>
        </div>
        <div id="new-list">${sortTracks(news, "album").map((t) => trackRow(t, { cls: "newt" })).join("")}</div>
      ` : `<p class="empty-note">Nothing new. Your library already covers this artist.</p>`}

      <div class="flash hidden" id="result-msg" style="margin-top:18px;"></div>

    </div>

    <div class="results-actions">
      <div class="results-actions-row">
        ${dups.length ? `<button class="btn btn-ghost" data-action="like">Like songs</button>` : ""}
        ${news.length ? `<button class="btn btn-ghost" data-action="playlist">Create playlist</button>` : ""}
        ${dups.length && news.length ? `<button class="btn btn-primary" data-action="both">Both</button>` : ""}
      </div>
      <button class="btn btn-ghost btn-back" data-home>Back to home</button>
    </div>`;

  root.querySelector("[data-home]").addEventListener("click", () => renderHome());
  if (photo) {
    const hero = document.getElementById("results-hero");
    const image = new Image();
    image.onerror = () => { if (hero?.isConnected) hero.classList.add("no-art"); };
    image.src = photo;
  }
  measureResultsActions();
  attachHeroFade();

  // sort — re-render the list from sorted data (preserves which rows are
  // checked by re-reading current checkbox state before re-rendering).
  const sortSel = document.getElementById("new-sort");
  if (sortSel) {
    const listEl = document.getElementById("new-list");
    sortSel.addEventListener("change", () => {
      // Capture current checkbox state so re-render doesn't reset it.
      const allBoxes = Array.from(listEl.querySelectorAll("[data-tid]"));
      const uncheckedIds = new Set(allBoxes.filter((c) => !c.checked).map((c) => c.dataset.tid));
      const sorted = sortTracks(news, sortSel.value);
      listEl.innerHTML = sorted.map((t) => trackRow(t, { cls: "newt" })).join("");
      // Rows render checked by default; re-uncheck the ones that were unchecked.
      listEl.querySelectorAll("[data-tid]").forEach((c) => {
        if (uncheckedIds.has(c.dataset.tid)) c.checked = false;
      });
    });
  }

  document.querySelectorAll("[data-action]").forEach((b) =>
    b.addEventListener("click", () => applyResults(r, b.dataset.action)));
}

async function applyResults(r, action) {
  const btns = Array.from(document.querySelectorAll("[data-action]"));
  const msg = document.getElementById("result-msg");
  btns.forEach((b) => (b.disabled = true));

  // Two distinct groups: checked duplicates ("already yours elsewhere")
  // get LIKED; checked new tracks go to the PLAYLIST. Which of those two
  // actions runs is decided by the button pressed:
  //   like     -> like the checked duplicates only
  //   playlist -> build a playlist from the checked new tracks only
  //   both     -> do both
  const dupIds = Array.from(document.querySelectorAll("[data-dup]:checked")).map((c) => c.dataset.dup);
  const newIds = Array.from(document.querySelectorAll("[data-tid]:checked")).map((c) => c.dataset.tid);
  const playlistName = `DeepDive · ${r.artist ? r.artist.name : ""}`;

  const doLike = action === "like" || action === "both";
  const doPlaylist = action === "playlist" || action === "both";

  const parts = [];
  try {
    if (doLike && dupIds.length) {
      await client.likeTracks(dupIds);
      parts.push(`Liked ${dupIds.length} track${dupIds.length === 1 ? "" : "s"}.`);
      // Recorded so it can be reversed. Spotify offers no bulk unlike,
      // and DeepDive is the only thing that knows exactly which tracks
      // these were.
      history.recordAction({
        type: "like",
        label: `Liked ${dupIds.length} track${dupIds.length === 1 ? "" : "s"} by ${(r.artist && r.artist.name) || "an artist"}`,
        trackIds: dupIds,
      });
    }
    if (doPlaylist && newIds.length) {
      const res = await client.addTracksToPlaylistDeduped(
        playlistName,
        `New-to-you tracks by ${r.artist ? r.artist.name : ""}, found by DeepDive.`,
        newIds
      );
      await maybeSetCover(res, r.new_tracks || [], playlistName, {
        images: [r.artist && (r.artist.image_url_large || r.artist.image_url)].filter(Boolean),
        title: (r.artist && r.artist.name) || playlistName,
        kind: "Dive",
      });
      // Recorded like every other playlist DeepDive creates, so History
      // can offer to remove it and Refresh can find it.
      if (!res.reused && res.id) {
        history.recordAction({
          type: "playlist",
          label: `Created "${playlistName}"`,
          playlistId: res.id,
          playlistUrl: res.url,
          undoable: false,
        });
      }
      parts.push(`Playlist ${res.reused ? "updated" : "created"}: added ${res.added_count}${res.already_present_count ? `, ${res.already_present_count} already present` : ""}.`);
      btns.forEach((b) => (b.disabled = false));
      showActionResult({ headline: "Done", detail: parts.join(" "), url: res.url,
        artists: [r.artist && r.artist.name] });
      return;
    }
    if (parts.length) showActionResult({ headline: "Done", detail: parts.join(" ") });
    else showActionResult({ headline: "Nothing selected", detail: "Tick the tracks you want before choosing an action.", ok: false });
  } catch (e) {
    showActionResult({ headline: "That didn't work", detail: `${e.message || e}`, ok: false });
  } finally {
    btns.forEach((b) => (b.disabled = false));
  }
}

/**
 * The outcome of liking or building, shown in the middle of the screen.
 *
 * It used to appear as a banner above the buttons, with the results
 * list still behind it — a page that had just been acted on and was no
 * longer actionable, inviting a second press of the same button. The
 * dialog closes that page when dismissed.
 */
function showActionResult({ headline, detail, url, ok = true, artists = [] }) {
  const queued = (artists || []).filter((n) => n && watchlist.isUpNext(n));
  const wrap = document.createElement("div");
  wrap.className = "action-result";
  wrap.innerHTML = `
    <div class="action-result-card">
      <div class="action-result-head">${esc(headline)}</div>
      ${detail ? `<p class="action-result-detail">${esc(detail)}</p>` : ""}
      ${queued.length ? `
        <div class="action-result-upnext" data-upnext-ask>
          <p>${queued.length === 1
            ? `${esc(queued[0])} is on Up next. Done with them?`
            : `${queued.length} of these are on Up next. Done with them?`}</p>
          <div class="action-result-upnext-btns">
            <button class="btn btn-ghost btn-small" data-upnext-keep>Keep them</button>
            <button class="btn btn-ghost btn-small" data-upnext-drop>Take off Up next</button>
          </div>
        </div>` : ""}
      <div class="action-result-actions">
        ${url ? `<a class="btn btn-primary" href="${esc(url)}" data-spotify>Open playlist</a>` : ""}
        <button class="btn ${url ? "btn-ghost" : "btn-primary"}" data-ar-close>Done</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  const close = () => {
    wrap.remove();
    // The work is finished, so the page it was done on shouldn't remain.
    if (ok) renderHome();
  };
  const answered = (msg) => {
    const box = wrap.querySelector("[data-upnext-ask]");
    if (box) box.innerHTML = `<p>${esc(msg)}</p>`;
  };
  wrap.querySelector("[data-upnext-drop]")?.addEventListener("click", () => {
    for (const n of queued) watchlist.setUpNext(n, false);
    answered(queued.length === 1 ? `${queued[0]} is off Up next.` : "Taken off Up next.");
  });
  wrap.querySelector("[data-upnext-keep]")?.addEventListener("click", () => {
    answered("Kept on Up next.");
  });
  wrap.querySelector("[data-ar-close]").addEventListener("click", close);
  wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
  wrap.querySelector("[data-ar-close]").focus();
}

// ============================================================
// Full library scrub
// ============================================================
const SCRUB_CHECKPOINT_KEY = "deepdive_duplicate_scan_v1";

function renderScrubForm() {
  setTitle("DeepDive · Duplicate scan");
  setActiveTab("scrub");
  root.innerHTML = `
    <div class="card">
      <h1>Find duplicate songs</h1>
      <p class="muted">Checks each artist's releases for other Spotify copies of songs already in your Liked Songs. Like those copies so future dives know they are not new. It never builds a playlist. Progress is saved as it works, and if Spotify pauses the app the scan waits it out and carries on, so nothing has to be scanned twice.</p>
      <p class="crate-note hidden" id="scrub-resume-note"></p>
      <div class="set-group" style="margin-top:20px;">
        <div class="set-group-label">How much to spend</div>
        <p class="set-note">One request per release, for every artist you've liked. Spotify never says how much budget is left, so a scan can stop early and pick up where it left off.</p>
        ${settingRow({
          title: "Stop after",
          detail: "Most-liked artists are checked first, so a short run still does the useful part.",
          control: `<select class="sort-select" id="scrub-budget">
            <option value="500">500 requests</option>
            <option value="1500" selected>1,500 requests</option>
            <option value="4000">4,000 requests</option>
            <option value="0">No limit</option>
          </select>`,
        })}
      </div>
      <div class="actions" style="margin-top:0;">
        <button class="btn btn-primary" id="scrub-go">Find duplicate copies</button>
        <button class="btn btn-ghost" data-home>Cancel</button>
      </div>
    </div>`;
  root.querySelector("[data-home]").addEventListener("click", () => renderHome());
  document.getElementById("scrub-go").addEventListener("click", () => {
    // Read before startScrub replaces this screen with the dive view.
    const sel = document.getElementById("scrub-budget");
    _scrubBudget = sel ? Number(sel.value) || 0 : 0;
    startScrub();
  });
  showScrubCheckpoint();
}

// Chosen on the scan screen, read when the run starts. Not persisted:
// what is affordable today is a judgement about a budget Spotify will
// not report, not a preference.
let _scrubBudget = 1500;

async function showScrubCheckpoint() {
  const saved = await appStore.get(SCRUB_CHECKPOINT_KEY);
  if (!saved?.completed_artist_ids?.length && !saved?.current_artist) return;
  const note = document.getElementById("scrub-resume-note");
  const button = document.getElementById("scrub-go");
  if (!note || !button) return;
  const done = saved.completed_artist_ids?.length || 0;
  const next = saved.current_artist?.name ? ` Next: ${saved.current_artist.name}.` : "";
  note.textContent = `Saved progress: ${done} of ${saved.artists_total || "your"} artists.${next}`;
  note.classList.remove("hidden");
  button.textContent = "Resume duplicate scan";
}

/**
 * A photograph already paid for.
 *
 * The crate stores an artist's photo when they were put aside, so a
 * sweep can show the real thing for those without spending a request.
 * Matched by id first: Spotify has two bands called Provoked.
 */
function crateArtistPhoto(artist) {
  if (!artist) return null;
  const name = (artist.name || "").trim().toLowerCase();
  const entry = watchlist.listEntries().find((e) =>
    (artist.id && e.spotify_id === artist.id) || (!e.spotify_id && name && (e.name || "").trim().toLowerCase() === name));
  return entry ? (entry.image_url_large || entry.image_url || null) : null;
}

async function startScrub() {
  scrubCancel = { cancelled: false };
  if (blockedByRateLimit()) return;
  showDiveScreen("Finding duplicate copies…", () => { scrubCancel.cancelled = true; });
  const cancelBtn = document.getElementById("dive-cancel");
  if (cancelBtn) cancelBtn.textContent = "Cancel and show what's found";

  try {
    // Preflight before a long scrub (issue #3) — a scope problem found
    // now costs seconds; found 40 minutes in, it costs the whole scan.
    updateDiveScreen(0, "Checking your Spotify connection…");
    await preflight();

    const resume = await appStore.get(SCRUB_CHECKPOINT_KEY);
    const result = await search.runFullScrub(client, {
      libraryCache,
      onProgress: (pct, stage) => updateDiveScreen(pct, stage),
      isCancelled: () => scrubCancel.cancelled,
      // The crate already holds photographs for artists put aside, so
      // those cost nothing either; everyone else is shown by their art.
      // One artist on screen at a time (issue #15): the scan walks a
      // list, so the photo follows whoever the status line names.
      // One artist on screen at a time (issue #15). A scan walks a list,
      // so the photo follows whoever the status line names, exactly as
      // a Multi-Dip already did.
      onArtist: (artist) => { const photo = crateArtistPhoto(artist); if (photo) showOnlyDiveImage(photo); },
      onArtwork: (url) => showOnlyDiveImage(url),
      resume,
      requestBudget: _scrubBudget,
      onCheckpoint: (state) => appStore.set(SCRUB_CHECKPOINT_KEY, state),
    });
    if (result.artists_scanned >= result.artists_total) {
      await appStore.set(SCRUB_CHECKPOINT_KEY, null);
    }
    hideDiveScreen();
    lastResult = result;
    renderScrubResults(result);
  } catch (e) {
    hideDiveScreen();
    if (!_diveCancelled) renderProgressError(e.message || String(e), e);
  }
}

/**
 * "Checked 412 of 500 artists · " — or nothing at all.
 *
 * The counts used to fall back to words: `${scanned ?? "your"} of
 * ${total ?? "all"}`, which reads as "Checked your of all artists" when
 * both are missing. A half-filled sentence is worse than no sentence,
 * so when the numbers aren't there the clause is dropped and the
 * duplicate count stands on its own.
 */
function scanCountLine(r) {
  const done = r.artists_scanned, all = r.artists_total;
  if (typeof done !== "number" || typeof all !== "number") return "";
  return `Checked ${done} of ${all} artists · `;
}

/**
 * "complete", "paused" or "cancelled".
 *
 * Stopping on a budget is not the same as being cancelled, and calling
 * it that reads as something going wrong. It is the scan doing what it
 * was asked.
 */
function scanHeadline(r) {
  if (r.stopped_on_budget) return "paused";
  return r.artists_scanned < r.artists_total ? "cancelled" : "complete";
}

/**
 * What the run cost, and what finishing would cost.
 *
 * Spotify publishes no remaining-quota header, so the only honest
 * estimate is an average measured on this library during this run.
 * Shown only when there is something left to do — on a finished scan
 * the number is trivia, and Part 10 says to delete trivia.
 */
function scanCostNote(r) {
  if (!r.requests_spent || r.artists_remaining <= 0) return "";
  const left = r.estimated_remaining_requests;
  return `<p class="crate-note">${r.requests_spent.toLocaleString()} Spotify requests used, about ${r.requests_per_artist} per artist. Finishing the remaining ${r.artists_remaining.toLocaleString()} would take roughly ${left.toLocaleString()} more.</p>`;
}

function renderScrubResults(r) {
  setTitle("DeepDive · Duplicate results");
  const dups = r.duplicate_candidates || [];
  root.innerHTML = `
    <div class="card">
      <h1>Duplicate scan ${scanHeadline(r)}</h1>
      <p class="muted">${scanCountLine(r)}${dups.length} duplicate cop${dups.length === 1 ? "y" : "ies"} found</p>
      ${scanCostNote(r)}
      ${dups.length ? `
        <div class="crate-header"><span class="label">Copies to mark as liked</span></div>
        <p class="crate-note">Each of these is already in your Liked Songs under another release. Liking the copy stops it showing up as new.</p>
        <div id="dup-list">${dups.map((d) => dupRow(d)).join("")}</div>
        <div class="actions"><button class="btn btn-primary" id="scrub-like">Like selected copies</button><button class="btn btn-ghost" data-home>Back to Dives</button></div>
        <div class="flash hidden" id="result-msg" style="margin-top:18px;"></div>
      ` : `<div class="actions"><button class="btn btn-ghost" data-home>Back to Dives</button></div>`}
    </div>`;
  root.querySelector("[data-home]")?.addEventListener("click", () => renderDives());

  const likeBtn = document.getElementById("scrub-like");
  if (likeBtn) likeBtn.addEventListener("click", async () => {
    const msg = document.getElementById("result-msg");
    const ids = Array.from(document.querySelectorAll("[data-dup]:checked")).map((c) => c.dataset.dup);
    if (!ids.length) {
      msg.textContent = "Select at least one duplicate copy to like.";
      msg.classList.remove("hidden", "error");
      return;
    }
    likeBtn.disabled = true;
    try {
      await client.likeTracks(ids);
      await libraryCache.clear();
      history.recordAction({ type: "like", label: `Liked ${ids.length} duplicate cop${ids.length === 1 ? "y" : "ies"}`, trackIds: ids });
      showActionResult({
        headline: "Duplicate copies liked",
        detail: `${ids.length} cop${ids.length === 1 ? "y" : "ies"} will now count as already liked in future dives.`,
      });
    } catch (e) {
      msg.textContent = `Something went wrong: ${e.message || e}`;
      msg.classList.remove("hidden"); msg.classList.add("error");
    } finally { likeBtn.disabled = false; }
  });
}

// ============================================================
// Watchlist page
// ============================================================
// ---------------------------------------------------------------------
// History, undo, and export/import (2.6)
// ---------------------------------------------------------------------

/**
 * Our own confirm dialog.
 *
 * window.confirm renders the browser's own chrome — a different font,
 * the site's URL, and a jarring break from the app, which is especially
 * obvious once installed as a standalone app. This looks like the rest
 * of DeepDive.
 *
 * Returns a promise so callers read the same as before.
 */
/**
 * Keep keyboard focus inside an open dialog, and give it back on close.
 *
 * TESTING.md section 20. Until 2.9.159 the chooser opened with focus
 * still on the search button, so Tab walked the page behind the dialog.
 * Returns release(); calling it twice is harmless. A dialog hidden some
 * other way lets go on the next key press.
 */
function holdFocus(backdrop, first) {
  if (backdrop.__releaseFocus) backdrop.__releaseFocus(false);
  const before = document.activeElement;
  const focusables = () => [...backdrop.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter((el) => !el.disabled && el.offsetParent !== null);
  let held = true;
  const release = (restore = true) => {
    if (!held) return;
    held = false;
    backdrop.__releaseFocus = null;
    document.removeEventListener("keydown", onKey, true);
    if (restore && before && before.isConnected && typeof before.focus === "function") before.focus();
  };
  function onKey(e) {
    if (!backdrop.isConnected || backdrop.classList.contains("hidden")) { release(false); return; }
    if (e.key !== "Tab") return;
    const list = focusables();
    if (!list.length) return;
    const i = list.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); list[list.length - 1].focus(); }
    else if (!e.shiftKey && (i === -1 || i === list.length - 1)) { e.preventDefault(); list[0].focus(); }
  }
  document.addEventListener("keydown", onKey, true);
  backdrop.__releaseFocus = release;
  const focusIn = () => {
    const target = (first && first.isConnected) ? first : focusables()[0];
    if (target) target.focus();
  };
  focusIn();
  // Some dialogs redraw their contents just after opening, which drops
  // the focused element and leaves focus on the page behind.
  setTimeout(() => { if (held && !backdrop.contains(document.activeElement)) focusIn(); }, 60);
  return release;
}

function confirmDialog({ title, body, confirmLabel = "Confirm", cancelLabel = "Cancel", danger = false, dismissible = true }) {
  return new Promise((resolve) => {
    const wrap = document.createElement("div");
    wrap.className = "modal-backdrop";
    wrap.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true">
        <h2>${esc(title)}</h2>
        ${body ? `<p class="modal-sub">${esc(body)}</p>` : ""}
        <div class="modal-actions">
          <span class="spacer"></span>
          <button class="btn btn-ghost" data-c="no">${esc(cancelLabel)}</button>
          <button class="btn ${danger ? "btn-danger" : "btn-primary"}" data-c="yes">${esc(confirmLabel)}</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    let releaseFocus = () => {};
    const done = (v) => { releaseFocus(); wrap.remove(); document.removeEventListener("keydown", onKey); resolve(v); };
    function onKey(e) {
      if (e.key === "Escape" && dismissible) done(false);
      if (e.key === "Enter") done(true);
    }
    wrap.querySelector('[data-c="yes"]').addEventListener("click", () => done(true));
    wrap.querySelector('[data-c="no"]').addEventListener("click", () => done(false));
    wrap.addEventListener("click", (e) => { if (dismissible && e.target === wrap) done(false); });
    document.addEventListener("keydown", onKey);
    releaseFocus = holdFocus(wrap, wrap.querySelector('[data-c="yes"]'));
  });
}

/**
 * Refuse to start long work while Spotify has us paused.
 *
 * Every request would fail on the first call, so starting a scan is
 * worse than useless — it burns the user's time and produces a confusing
 * failure several seconds in rather than an answer immediately.
 */
/**
 * Ask Spotify whether the pause is actually still in effect.
 *
 * The stored time is an upper bound taken from a Retry-After, and the
 * only thing that clears it is a successful response. But the flag
 * blocks dives, samplers and scans before they issue a request — so it
 * blocked the very calls that would have cleared it. With Home served
 * from cache, nothing made a live call at all and the lockout held
 * itself in place until it expired on its own, however wrong it was.
 *
 * One cheap request settles it. A success clears the flag through the
 * normal path in `_call`.
 */
async function verifyRateLimit() {
  if (!limitedUntil()) return false;
  try {
    await client.get("me");
  } catch (e) {
    // Still limited, or offline. Either way leave the flag alone.
  }
  return !!limitedUntil();
}

function blockedByRateLimit() {
  const until = limitedUntil();
  if (!until) return false;
  const mins = Math.max(1, Math.round((until - Date.now()) / 60000));
  const hrs = Math.floor(mins / 60);
  const dur = hrs ? `${hrs}h ${mins % 60}m` : `${mins} minutes`;
  const clock = new Date(until).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  flash(`Spotify has paused this app for about ${dur}, until roughly ${clock}. Nothing will work until then.`, true);
  return true;
}

/** A standing notice while the pause is in effect. */
/**
 * A permission the connection predates.
 *
 * Uploading a playlist cover needs `ugc-image-upload`, which joined the
 * standard scope set after some people had already connected. Their
 * covers silently never appeared — and worse, the only place that
 * noticed was the upload itself, at the end of a job that had already
 * spent several catalogue reads.
 *
 * A missing permission is a standing condition, not an event. It costs
 * nothing to know at load, so it is said at load.
 */
function scopeBanner() {
  if (!auth.isLoggedIn()) return "";
  if (auth.hasScope(auth.UPLOAD_SCOPE)) return "";
  if (_scopeBannerDismissed) return "";
  return `
    <div class="api-banner" id="scope-banner">
      <div class="api-banner-head">Reconnect to get playlist covers</div>
      <p class="api-banner-detail">DeepDive makes a cover for each playlist it creates, from the album art inside it. That needs a Spotify permission you haven't granted yet. Everything else works either way.</p>
      <div class="api-banner-actions">
        <button class="btn btn-ghost btn-small" id="scope-reconnect">Reconnect</button>
        <button class="btn btn-ghost btn-small" id="scope-dismiss">Not now</button>
        <span class="api-banner-code">DD-SCOPE</span>
      </div>
    </div>`;
}

let _scopeBannerDismissed = false;

/** Wired after each render, since the banner is redrawn with the page. */
function wireScopeBanner() {
  document.getElementById("scope-reconnect")?.addEventListener("click", async () => {
    flash("Reconnecting…");
    await auth.beginLogin();
  });
  document.getElementById("scope-dismiss")?.addEventListener("click", () => {
    // For this session only. It comes back next time, because the
    // covers stay missing until it's dealt with.
    _scopeBannerDismissed = true;
    document.getElementById("scope-banner")?.remove();
  });
}

function rateLimitBanner() {
  const until = limitedUntil();
  if (!until) return "";
  const clock = new Date(until).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return `<div class="flash error" style="margin-bottom:16px;">
    Spotify has paused this app until roughly ${esc(clock)}. Searches will
    fail until then — this is a limit on your Spotify credentials, not a
    fault in DeepDive.
    <button class="btn btn-ghost btn-small" id="rl-recheck" style="margin-top:10px;">Check again</button>
  </div>`;
}

// ---- tile overflow ----
//
// Delegated from the app root once, rather than bound to each button
// after every render. Pinning an artist repaints the pins alone, and
// per-element listeners meant those fresh tiles came back with nothing
// attached — the button was there and did nothing.
//
// The same control is used at every width now. It was hidden above the
// mobile breakpoint, so on a desktop it was invisible and unclickable
// while the hover reveal did the work instead; two behaviours, one of
// which was broken, and no way to tell which you were looking at.
(function initTileOverflow() {
  const closeAll = (except) => {
    document.querySelectorAll(".tile-wrap.show-actions").forEach((w) => {
      if (w === except) return;
      w.classList.remove("show-actions");
      w.querySelector("[data-more]")?.setAttribute("aria-expanded", "false");
    });
  };

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-more]");
    if (!btn) {
      // A click anywhere else closes an open row, but not one landing on
      // the revealed buttons themselves — that would swallow the action.
      if (!e.target.closest(".tile-actions")) closeAll(null);
      return;
    }
    // The tile behind this is also a button; without stopping here the
    // overflow would start a dive.
    e.preventDefault();
    e.stopPropagation();
    const wrap = btn.closest(".tile-wrap");
    if (!wrap) return;
    const open = wrap.classList.contains("show-actions");
    closeAll(wrap);
    wrap.classList.toggle("show-actions", !open);
    btn.setAttribute("aria-expanded", String(!open));
  });
})();

/**
 * Genres, which need Last.fm and therefore need saying out loud.
 *
 * Three states: no key, key but nothing fetched, and fetched. The
 * middle one states the cost in requests and seconds before spending
 * any of it — this is the only place in the app that asks permission
 * to make a few hundred requests, and it should look like it.
 */
async function renderGenreSection() {
  const el = document.getElementById("genre-section");
  if (!el) return;

  // Without a key there are no genres to show, so no heading either.
  // The Last.fm setting says what a key adds; this page doesn't need to.
  if (!lastfm.hasKey()) { el.innerHTML = ""; return; }

  let cached = [];
  let cacheErr = null;
  try { cached = await libraryCache.peek(); } catch (e) { cacheErr = e; }
  if (!cached || !cached.length) {
    // Same rule as the mixes row: an empty section should say which
    // empty it is. Written moments after criticising the identical
    // pattern elsewhere in this file.
    el.innerHTML = cacheErr
      ? `<p class="empty-note">Couldn't read your cached library: ${esc(cacheErr.message || String(cacheErr))}</p>`
      : `<div class="crate-header"><span class="label">Genres</span></div>
         <p class="nav-hint" style="margin-top:0;">Genres are worked out from your Liked Songs, which haven't been read yet.</p>
         <div class="actions"><button class="btn btn-ghost btn-small" data-read-library>Read my library</button></div>`;
    wireReadLibrary(el, renderGenreSection);
    return;
  }
  cached = withoutMixBlocked(cached);

  const artists = insights.artistsByWeight(cached);
  // Rehydrate from the persistent cache before deciding there is
  // nothing to show: the data survives a reload even though the map
  // doesn't.
  const knownTags = await hydrateFromCache("tags", _genreTags);
  // The shelf stays short; the dedicated browser includes subgenres
  // that broad tags otherwise outrank by track count.
  const everyGenre = insights.genreCards(cached, _genreTags, { limit: 400 });
  const cards = everyGenre.slice(0, 6);

  if (!cards.length) {
    const n = Math.min(artists.length, 60);
    const secs = Math.ceil((n * 250) / 1000);
    el.innerHTML = `
      <div class="crate-header"><span class="label">Genres</span></div>
      <p class="nav-hint" style="margin-top:0;">DeepDive can ask Last.fm what your artists sound like, then build mixes from it. One request per artist, <strong>${n}</strong> of them, about <strong>${secs} seconds</strong>, starting with the artists you own the most of. Stop at any point and keep what was found.</p>
      ${knownTags ? `<p class="crate-note">${knownTags} artist${knownTags === 1 ? "" : "s"} already looked up. Reusing those costs nothing.</p>` : ""}
      <div class="actions">
        <button class="btn btn-ghost btn-small" id="genre-go">Find my genres</button>
        ${artists.length > n ? `<button class="btn btn-ghost btn-small" id="genre-go-all">All ${artists.length} artists</button>` : ""}
      </div>
      <div id="genre-progress"></div>`;

    const run = async (list) => {
      // The same full screen a dive gets. This is the same shape of
      // work — hundreds of requests over a minute or two — and running
      // it behind a line of small text made it look stuck.
      showDiveScreen(`Finding your genres…`, cancelGenreFetch);
      setDiveHeading("Finding your genres");
      let result;
      try {
        result = await fetchGenreTags(list, (done, total) => {
          updateDiveScreen(
            Math.round((done / total) * 100),
            `Asking Last.fm about ${total} artists… ${done} done`
          );
        });
      } catch (e) {
        hideDiveScreen();
        document.getElementById("genre-progress").innerHTML =
          `<p class="empty-note">${esc(e.suspended
            ? "Last.fm rejected the key. Check it in Settings."
            : `Last.fm couldn't be reached: ${e.message || e}`)}</p>`;
        return;
      }
      hideDiveScreen();
      // Awaited: it redraws this section, which would wipe the note.
      await renderGenreSection();
      const note = genreFailureNote(result);
      const progress = document.getElementById("genre-progress");
      if (note && progress) progress.innerHTML = `<p class="empty-note">${esc(note)}</p>`;
    };

    document.getElementById("genre-go").addEventListener("click", () => run(artists.slice(0, n)));
    document.getElementById("genre-go-all")?.addEventListener("click", () => run(artists));
    return;
  }

  const untagged = artists.filter((a) => !_genreTags.has(a.name.trim().toLowerCase())).length;


  // A handful of new artists since the last look isn't worth asking
  // about. Liking three albums shouldn't put a "look up 3 more artists"
  // button under a wall of genres every time the page opens — that
  // reads as unfinished work rather than an offer. Below the threshold
  // it just does it, which is a few seconds and keeps the tags honest.
  if (untagged > 0 && untagged <= GENRE_AUTO_TOPUP && !_genreFetching) {
    const fresh = artists.filter((a) => !_genreTags.has(a.name.trim().toLowerCase()));
    fetchGenreTags(fresh)
      .then(() => renderGenreSection())
      .catch(() => { /* the prompt is still there if it fails */ });
  }
  el.innerHTML = `
    <div class="row-head"><h2>Genres</h2><button class="btn btn-ghost btn-small" id="genre-browse">Browse genres</button></div>
    <div class="genre-shelf" id="genre-cards" role="region" aria-label="Top genres" tabindex="0"></div>
    <div class="actions">
      ${untagged > GENRE_AUTO_TOPUP ? `<button class="btn btn-ghost btn-small" id="genre-more">Look up ${untagged} more artist${untagged === 1 ? "" : "s"}</button>` : ""}
    </div>`;

  // Same card markup as the mixes row — a genre mix is a mix. The hue
  // offset keeps them visually distinct from the row above without
  // being a different kind of object.
  const row = document.getElementById("genre-cards");
  paintGenreCards(row, cards);

  document.getElementById("genre-browse")?.addEventListener("click", () => renderGenreBrowser(everyGenre));
  wireGenreControls(artists);
}

function renderGenreBrowser(genres) {
  setTitle("DeepDive · Genres");
  setActiveTab("mixes");
  root.innerHTML = `<button class="btn btn-ghost" data-tab="mixes">Back to mixes</button>
    <h1>Genres</h1>
    <label class="genre-search-label" for="genre-search">Search genres</label>
    <div class="genre-filter"><input type="search" id="genre-search" autocomplete="off" spellcheck="false" placeholder="Rock, shoegaze…"></div>
    <div class="genre-browser-list" id="genre-browser-list"></div>`;
  const input = document.getElementById("genre-search");
  const list = document.getElementById("genre-browser-list");
  const paint = () => {
    const query = input.value.trim().toLowerCase();
    const matches = genres.filter(g => g.title.toLowerCase().includes(query));
    list.innerHTML = matches.length ? matches.map((g, i) => `<button class="genre-browse-row" data-genre-index="${i}">
      <span class="genre-browse-art">${cardArtBlock(g)}</span><span><strong>${esc(g.title)}</strong><span class="genre-browse-detail">${esc(g.subtitle)}</span></span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 6 6 6-6 6"/></svg></button>`).join("")
      : `<p class="empty-note" role="status">No genres found</p>`;
    list.querySelectorAll("[data-genre-index]").forEach(button => button.addEventListener("click", () => openCardModal(matches[+button.dataset.genreIndex])));
  };
  input.value = _genreQuery;
  input.addEventListener("input", () => { _genreQuery = input.value; paint(); });
  paint(); window.scrollTo?.(0, 0);
}

/** Draws the genre cards into a container and wires them. */
function paintGenreCards(row, cards) {
  if (!row) return;
  if (!cards.length) {
    row.innerHTML = `<p class="empty-note">No genre matches that.</p>`;
    return;
  }
  row.innerHTML = cards.map((c, i) => `
    <button class="pcard" data-genre-card="${esc(c.id)}">
      ${cardArtBlock(c)}
      <span class="pcard-text">
        <span class="pcard-title">${esc(c.title)}</span>
        <span class="pcard-sub">${esc(c.subtitle)}</span>
      </span>
    </button>`).join("");
  row.querySelectorAll("[data-genre-card]").forEach((btn) =>
    btn.addEventListener("click", () =>
      openCardModal(cards.find((c) => c.id === btn.dataset.genreCard))));
}

/** The section's own controls, bound once per render. */
function wireGenreControls(artists) {
  document.getElementById("genre-more")?.addEventListener("click", async () => {
    const rest = artists.filter((a) => !_genreTags.has(a.name.trim().toLowerCase()));
    if (!rest.length) return;
    showDiveScreen("Finding your genres…", cancelGenreFetch);
    setDiveHeading("Finding your genres");
    try {
      await fetchGenreTags(rest, (done, total) => {
        updateDiveScreen(
          Math.round((done / total) * 100),
          `Asking Last.fm about ${total} more artists… ${done} done`
        );
      });
    } catch (e) {
      hideDiveScreen();
      flash(e.suspended
        ? "Last.fm rejected the key. Check it in Settings."
        : `Last.fm couldn't be reached: ${e.message || e}`, true);
      return;
    }
    hideDiveScreen();
    renderGenreSection();
  });
}

/**
 * Fill the library cache from wherever the user happens to be standing.
 *
 * Nothing filled it except running a dive or Settings > Refresh
 * library, so anyone who opened Mixes first was told to "open Home and
 * it'll cache in the background" — which Home does not do. That is a
 * loop with no exit, and it is what an empty Mixes page actually meant.
 */
function readLibraryFullScreen({ forceFull = false } = {}) {
  if (_libraryRead) return _libraryRead.promise;
  const job = { controller: new AbortController(), promise: null };
  _libraryRead = job;
  showDiveScreen("Reading your library…", () => job.controller.abort());
  job.screen = _diveBackground;
  updateDiveScreen(0, "Checking your Liked Songs…");
  job.promise = (async () => {
    try {
      // LibraryCache owns the shared read; callers and tab redraws join
      // this one operation rather than replacing its paging loop.
      return await libraryCache.getLikedTracks({
        onProgress: (done, total) => {
          updateDiveScreen(total ? Math.min(99, Math.floor(done / total * 100)) : 0,
            total ? `Reading ${done} of ${total} library entries` : `Reading ${done} library entries`);
        },
        onArtwork: url => { if (!_diveFallbackArtwork && _diveImages.length < 12) addDiveImage(url); },
        backgroundLease: job.screen,
        forceFull,
        signal: job.controller.signal,
      });
    } finally {
      if (_libraryRead === job) {
        _libraryRead = null;
        if (_diveBackground === job.screen) hideDiveScreen();
      }
    }
  })();
  return job.promise;
}

function wireReadLibrary(el, onDone) {
  el.querySelector("[data-read-library]")?.addEventListener("click", async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    btn.textContent = "Reading…";
    try {
      const tracks = await readLibraryFullScreen();
      flash(`${tracks.length} liked songs read.`);
      if (_currentTab === "home") renderHome();
      else onDone();
    } catch (e) {
      if (e.name === "AbortError") { btn.disabled = false; btn.textContent = "Read my library"; return; }
      btn.disabled = false;
      btn.textContent = "Try again";
      flash(`Couldn't read your library: ${e.message || e}`, true);
    }
  });
}

/**
 * Fill an in-memory map from the persistent Last.fm cache.
 *
 * The maps are per-session; the cache is not. Without this a reload
 * showed the "find my genres" prompt again with the answers already on
 * disk — and pressing it would have re-fetched nothing, since the
 * client reads through the cache, but the user would never know that.
 *
 * Only reads what is already cached: `isCached` gates it, so this
 * never makes a request.
 */
async function hydrateFromCache(bucket, map) {
  const known = await lastfm.allCached(bucket);
  for (const [name, data] of known) if (!map.has(name)) map.set(name, data);
  return known.size;
}

/**
 * "If you like…" for any artist.
 *
 * The generated recommendations seed from the twelve artists you play
 * most, which means the seed is always something you already love. This
 * lets you ask about anyone — including an artist you own nothing by,
 * which is the more interesting direction: what in *my* library sounds
 * like this thing I've just heard?
 */
async function renderAskSimilar() {
  setTitle("DeepDive · If you like…");
  setActiveTab("mixes");
  root.innerHTML = `
    <div class="row-head"><h2>If you like&hellip;</h2></div>
    <p class="nav-hint" style="margin-top:0;">Name any artist, even one you don't own. DeepDive asks Last.fm who sounds like them, then builds a mix from the ones in your library.</p>
    ${searchShellHtml({ options: false })}
    <div id="ask-result"></div>
    <div class="actions"><button class="btn btn-ghost" data-tab="mixes">Back to mixes</button></div>`;

  const out = document.getElementById("ask-result");

  wireArtistSearch({
    inputId: "artist-input",
    listId: "autofill-list",
    // Spotify's search rather than the library, so any artist can be
    // named — that is the whole point of this screen.
    source: (q) => demo.demoActive() ? demoSearchArtists(q, 6) : client.searchArtists(q, 6),
    onChoose: (it) => build(it.name, it),
  });
  document.getElementById("search-go-btn")?.addEventListener("click", () => {
    const n = document.getElementById("artist-input").value.trim();
    if (n) build(n, null);
  });

  async function build(name, seed) {
    // The same full screen a dive gets. The rule is the shape of the
    // work, not the feature: this waits on the network for several
    // seconds and then does real work, and a line of text under a
    // search box reads as nothing happening.
    out.innerHTML = "";
    showDiveScreen(`Artists like ${name}…`, () => {});
    setDiveHeading(name);
    const seedPhoto = seed && (seed.image_url_large || seed.image_url);
    if (seedPhoto) addDiveImage(seedPhoto);
    updateDiveScreen(25, `Asking Last.fm who sounds like ${name}…`);

    let cached = [];
    try { cached = await libraryCache.peek(); } catch (e) { cached = []; }
    if (!cached.length) {
      hideDiveScreen();
      out.innerHTML = `<p class="empty-note">Your library hasn't been read yet.</p>
        <div class="actions"><button class="btn btn-primary btn-small" data-read-library>Read my library</button></div>`;
      wireReadLibrary(out, () => build(name, seed));
      return;
    }
    // Asking about a blocked artist is fine; hearing blocked ones back isn't.
    cached = withoutMixBlocked(cached);

    let similar = [];
    try {
      similar = await lastfm.similarArtists(name, 40);
    } catch (e) {
      hideDiveScreen();
      out.innerHTML = `<p class="empty-note">${esc(e.suspended
        ? "Last.fm rejected the key. Check it in Settings."
        : `Couldn't reach Last.fm: ${e.message || e}`)}</p>`;
      return;
    }
    if (!similar.length) {
      hideDiveScreen();
      out.innerHTML = `<p class="empty-note">Last.fm doesn't know who sounds like ${esc(name)}. Try a better-known spelling.</p>`;
      return;
    }

    updateDiveScreen(75, `Checking ${similar.length} artists against your library…`);
    const mix = insights.similarOwnedMix(cached, similar, name);
    hideDiveScreen();

    if (mix.tracks.length < 5) {
      // Specific about why: the artist was found, the neighbours were
      // found, you just don't own them.
      out.innerHTML = `<p class="empty-note">Last.fm found ${similar.length} artists like ${esc(name)}, but you own too few of them to build a mix${mix.artists.length ? `, just ${esc(mix.artists.join(", "))}` : ""}.</p>`;
      return;
    }

    out.innerHTML = `<p class="nav-hint">${mix.tracks.length} tracks from ${mix.artists.length} artists you own: ${esc(mix.artists.slice(0, 6).join(", "))}${mix.artists.length > 6 ? "…" : ""}</p>`;
    openCardModal({
      id: `ask-${name.toLowerCase().replace(/\s+/g, "-")}`,
      title: `If you like ${name}`,
      subtitle: `${mix.artists.length} similar artist${mix.artists.length === 1 ? "" : "s"} you already own`,
      art: seed && (seed.image_url_large || seed.image_url) ? {
        images: [seed.image_url_large || seed.image_url],
        // The artist's name, not the playlist's: "If you like Leisure
        // Hour" truncates to "If you like Lei…" on a square.
        title: name,
        kind: "Similar",
      } : undefined,
      name: `DeepDive · If you like ${name}`,
      count: mix.tracks.length,
      tracks: mix.tracks,
    });
  }
}

// Similar artists, cached for the session alongside the tags. Same
// shape and the same cost — one request per seed artist.
let _similarBySeed = new Map();

/**
 * Similar-artist mixes: one complete category below the mixed
 * Recommended shelf.
 *
 * Last.fm's similar-artist data on its own produces names you can't
 * play. Crossed with your own library it produces the opposite: music
 * you already own, next to the artist that explains why you'd want it.
 */
async function renderRecommendations() {
  const el = document.getElementById("rec-section");
  if (!el) return;
  if (!lastfm.hasKey()) { el.innerHTML = ""; return; }

  let cached = [];
  try { cached = await libraryCache.peek(); } catch (e) { cached = []; }
  if (!cached || !cached.length) { el.innerHTML = ""; return; }
  // A blocked artist can't seed a card or fill one.
  cached = withoutMixBlocked(cached);

  const seedArtists = insights.artistsByWeight(cached).slice(0, 12);
  await hydrateFromCache("similar", _similarBySeed);
  const cards = insights.recommendationCards(cached, _similarBySeed);
  // One broader mix alongside the per-artist ones, which also evens the
  // grid — seven cards plus the ask card left a gap.
  const neglected = insights.neglectedNeighboursCard(cached, _similarBySeed);
  if (neglected) cards.push(neglected);
  if (!cards.length) {
    // Seeded from the artists you own most of — those are the ones
    // whose neighbours you're most likely to want.
    const seeds = insights.artistsByWeight(cached).slice(0, 12);
    if (!seeds.length) { el.innerHTML = ""; return; }
    const secs = Math.ceil((seeds.length * 250) / 1000);
    el.innerHTML = `
      <div class="crate-header"><span class="label">Similar artists</span></div>
      <p class="nav-hint" style="margin-top:0;">DeepDive can ask Last.fm which artists resemble the ones you play most, then build mixes from the ones you already own but rarely reach for. ${seeds.length} requests, about ${secs} seconds.</p>
      <div class="actions"><button class="btn btn-ghost btn-small" id="rec-go">Find recommendations</button></div>
      <div id="rec-progress"></div>`;
    document.getElementById("rec-go").addEventListener("click", async () => {
      let cancelled = false;
      showDiveScreen("Finding recommendations…", () => { cancelled = true; });
      setDiveHeading("Finding recommendations");
      let done = 0;
      for (const a of seeds) {
        if (cancelled) break;
        const key = a.name.trim().toLowerCase();
        updateDiveScreen(Math.round((done / seeds.length) * 100),
          `Asking Last.fm who sounds like ${a.name}…`);
        done++;
        if (_similarBySeed.has(key)) continue;
        try {
          _similarBySeed.set(key, await lastfm.similarArtists(a.name, 30));
        } catch (e) {
          if (e && e.suspended) {
            hideDiveScreen();
            document.getElementById("rec-progress").innerHTML =
              `<p class="empty-note">Last.fm rejected the key. Check it in Settings.</p>`;
            return;
          }
          _similarBySeed.set(key, []);
        }
      }
      hideDiveScreen();
      renderRecommendations();
    });
    return;
  }

  el.innerHTML = `
    <div class="row-head"><h2>Similar artists</h2><span class="qual">already in your library</span></div>
    <div class="card-row" id="rec-cards"></div>`;
  const row = document.getElementById("rec-cards");
  // Ask about anyone, not just the twelve DeepDive picked. Leads the
  // row for the same reason Build your own leads Mixes: it's the one
  // you start rather than one already decided.
  const askCard = `
    <button class="pcard is-custom" data-rec-ask>
      <span class="pcard-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
      <span class="pcard-text">
        <span class="pcard-title">If you like&hellip;</span>
      <span class="pcard-sub">name any artist, even one you don't own</span>
      </span>
    </button>`;
  row.innerHTML = askCard + cards.map((c, i) => `
    <button class="pcard" data-rec-card="${esc(c.id)}">
      ${cardArtBlock(c)}
      <span class="pcard-text">
        <span class="pcard-title">${esc(c.title)}</span>
        <span class="pcard-sub">${esc(c.subtitle)}</span>
      </span>
    </button>`).join("");
  row.querySelectorAll("[data-rec-card]").forEach((btn) =>
    btn.addEventListener("click", () =>
      openCardModal(cards.find((c) => c.id === btn.dataset.recCard))));
  row.querySelector("[data-rec-ask]")?.addEventListener("click", () => renderAskSimilar());
}

// What to do with the songs you already own. Shared by dips and
// concert prep, since it is the same question in both: you know these
// already, so should they lead, or not be there at all?
const FAMILIAR_KEY = "deepdive_familiar";
function savedFamiliar() {
  try { return localStorage.getItem(FAMILIAR_KEY) || "mixed"; } catch (e) { return "mixed"; }
}
function setFamiliar(v) {
  try { localStorage.setItem(FAMILIAR_KEY, v); } catch (e) {}
}
const FAMILIAR_LABELS = [
  ["mixed", "Mix them in", "Ordered by what people play most, however well you know it."],
  ["known-first", "Start with what I know", "Opens on ground you recognise, unfamiliar later."],
  ["new-only", "Only what's new to me", "Leaves out what you already own."],
];
// The id arrives as a literal attribute string, not a value to
// interpolate: `id="${id}"` hides it from the getElementById orphan
// audit. Third time I have made this mistake despite it being written
// down.
function familiarSelect(idAttr, value) {
  return `<select ${idAttr} class="sort-select">
    ${FAMILIAR_LABELS.map(([v, label]) => `<option value="${v}"${v === value ? " selected" : ""}>${label}</option>`).join("")}
  </select>`;
}

/**
 * Give a new playlist a cover made from its own album art.
 *
 * Silent by design. It needs a scope most people haven't granted, it is
 * decoration rather than the point, and a playlist without a cover is
 * not a failure — so nothing here is allowed to interrupt or to turn a
 * successful build into a visible error.
 */
/**
 * Did DeepDive make this playlist?
 *
 * Only ours get their covers refreshed on a re-run. Someone who set
 * their own artwork on a playlist that happens to share a name should
 * keep it.
 */
function ourPlaylist(id) {
  try {
    return history.listCreatedPlaylists().some((p) => p.playlistId === id);
  } catch (e) {
    return false;
  }
}

async function maybeSetCover(res, tracks, title, art) {
  if (!res || !res.id) return;
  if (res.reused && !ourPlaylist(res.id)) return;

  if (!auth.hasScope(auth.UPLOAD_SCOPE)) return;
  try {
    if (art && art.lookupPhoto && art.title) {
      try {
        const found = await client.findArtist(art.title);
        const photo = found && (found.image_url_large || found.image_url);
        if (photo) art = { ...art, images: [photo] };
      } catch (e) { /* the album art it already has will do */ }
    }
    const urls = (art && art.images && art.images.length)
      ? art.images
      : cover.albumImages(tracks, 1);
    if (!urls.length) {
      console.warn("[DeepDive] nothing to build a cover from");
      return;
    }
    const data = await cover.buildCover(urls, {
      title: (art && art.title) || title,
      kind: (art && art.kind) || "Mix",
      // Only a bill splits. One artist gets their whole photograph,
      // which is what makes it recognisable in a list.
      split: !!(art && art.split),
    });
    if (!data) {
      flash("Couldn't build a cover for that one (DD-COVER).", true);
      return;
    }
    await client.setPlaylistCover(res.id, data);
  } catch (e) {
    // Reported, not thrown: a cover is decoration and must never turn a
    // built playlist into a failure.
    console.warn("[DeepDive] cover art failed:", e);
    flash(`Playlist made, but the cover didn't upload (DD-COVER: ${e.message || e})`, true);
  }
}


/**
 * A dip without reading the catalogue.
 *
 * Last.fm says which tracks matter; Spotify only has to make each one
 * playable. One request per track, and only as many tracks as the
 * target length needs — an hour is about eighteen, against the forty to
 * eighty releases a catalogue read costs for the same artist.
 *
 * It also uses a different quota group from album tracklists, which is
 * the group that runs out first.
 *
 * Falls back to null when Last.fm has nothing, so the caller can use
 * the catalogue instead rather than producing an empty mix.
 */
async function dipViaSearch(artistName, { artistId = null, targetMs, familiar, likedIds, onProgress }) {
  let top = [];
  try {
    if (lastfm.hasKey()) top = await lastfm.topTracks(artistName, 50);
  } catch (e) { /* handled by the empty check below */ }
  if (!top.length) return null;

  const liked = likedIds instanceof Set ? likedIds : new Set(likedIds || []);
  const picked = [];
  const seen = new Set();
  let totalMs = 0;
  let searched = 0;

  for (const t of top) {
    if (totalMs >= targetMs) break;
    // Stop hunting long before the list runs out: past the top thirty a
    // "top track" is barely played, and every one costs a request.
    if (searched >= 30) break;
    searched++;
    // kept, not searched: the number that means something to someone
    // watching is how much music there is, and the bar beside it
    // already reports progress toward the hour.
    if (onProgress) onProgress(picked.length, searched, totalMs, targetMs);

    const found = await client.searchTrack(artistName, t.name, { artistId });
    if (!found || !found.id) continue;

    const key = matching.normalizeTitle(found.name);
    if (seen.has(key)) continue;       // a remaster and its original are one song
    seen.add(key);

    const isLiked = liked.has(found.id);
    if (familiar === "new-only" && isLiked && liked.size) continue;

    picked.push({ track: found, liked: isLiked });
    totalMs += found.duration_ms || 0;
  }

  if (!picked.length) return null;

  // Popularity order is already Last.fm's order. Only the familiarity
  // setting reorders it.
  let tracks = picked.map((p) => p.track);
  if (familiar === "known-first" && liked.size) {
    tracks = [...picked.filter((p) => p.liked), ...picked.filter((p) => !p.liked)]
      .map((p) => p.track);
  }
  return { tracks, totalMs, searched };
}

/**
 * A dip built from search rather than a catalogue read.
 *
 * Returns true when it produced something. False means Last.fm had
 * nothing for this artist and the caller should fall back.
 */
async function runDipViaSearch(artist, artistName, opts) {
  let likedIds = new Set();
  try {
    const cached = await libraryCache.peek();
    for (const t of cached || []) if (t && t.id) likedIds.add(t.id);
  } catch (e) { /* a dip without the duplicate check is still a dip */ }

  const built = await dipViaSearch(artistName, {
    artistId: artist.id || null,
    targetMs: 60 * 60 * 1000,
    familiar: savedFamiliar(),
    likedIds,
    onProgress: (kept, searched, ms, target) => {
      updateDiveScreen(
        Math.min(95, Math.round((ms / target) * 100)),
        kept
          ? `Finding their most popular tracks… ${kept} song${kept === 1 ? "" : "s"} so far`
          : "Finding their most popular tracks…",
      );
    },
  });
  if (!built) return false;

  // Last.fm only ranks what people have actually played, so a small
  // band leaves a dip well short of the hour — Provoked came back at
  // seventeen minutes. In that case read the catalogue and give back
  // everything, ordered by the ranking where it exists.
  //
  // Cheap precisely when it's needed: an artist with too few known
  // tracks has few releases, so the read that would cost eighty
  // requests for a major act costs a handful here.
  const TARGET_MS = 60 * 60 * 1000;
  if (built.totalMs < TARGET_MS * 0.7) {
    const whole = await wholeDiscographyDip(artist, artistName, built, likedIds, opts);
    if (whole) return true;
  }

  hideDiveScreen();
  const owned = built.tracks.filter((t) => likedIds.has(t.id)).length;
  openCardModal({
    id: `dip-${artist.id || artistName}`,
    forArtists: [artist.name || artistName],
    title: `${artist.name || artistName}`,
    subtitle: `${built.tracks.length} tracks, about ${Math.round(built.totalMs / 60000)} minutes, most played first${owned ? ` · you already own ${owned}` : ""}`,
    art: {
      images: [largestImage(artist.images) || artist.image_url_large || artist.image_url].filter(Boolean),
      title: artist.name || artistName,
      kind: "Dip",
    },
    simple: true,
    name: `DeepDive · ${artist.name || artistName} dip`,
    count: built.tracks.length,
    tracks: built.tracks,
  });
  return true;
}

/**
 * Everything they have, best-known first.
 *
 * The fallback when an artist hasn't enough played tracks to fill an
 * hour. Last.fm's ranking still does the ordering for the tracks it
 * knows; the rest follow in catalogue order rather than being dropped,
 * because for an artist this small the deep cuts are most of the point.
 *
 * Returns false if the catalogue read fails, leaving the caller to
 * present the shorter search-built dip rather than nothing.
 */
async function wholeDiscographyDip(artist, artistName, built, likedIds, opts) {
  updateDiveScreen(20, `Only ${Math.round(built.totalMs / 60000)} minutes are well known. Reading everything…`);
  let result;
  try {
    const catalogResume = await loadDiveCheckpoint(artist, opts);
    result = await search.runSearch(client, artistName, {
      ...opts,
      libraryCache,
      resolvedArtist: artist,
      onProgress: (pct, stage) => updateDiveScreen(20 + Math.round(pct * 0.75), stage),
      onArtwork: (url) => { if (!_haveArtistPhoto) addDiveImage(url); },
      catalogResume,
      onCatalogCheckpoint: (catalog) => saveDiveCheckpoint(artist, opts, catalog),
      isCancelled: () => _diveCancelled,
    });
    if (_diveCancelled) return false;
    await clearDiveCheckpoint(artist, opts);
  } catch (e) {
    return false;   // the short dip is better than an error
  }

  const catalogue = result.catalog_tracks || [];
  if (!catalogue.length) return false;

  // The ranking we already paid for, reused rather than re-fetched.
  const ranking = built.tracks.map((t) => ({ name: t.name }));
  const dip = matching.buildDip(catalogue, ranking, {
    targetMs: Number.MAX_SAFE_INTEGER,
    familiar: savedFamiliar(),
    likedIds: result.already_liked_ids || [...likedIds],
  });
  if (!dip.tracks.length) return false;

  hideDiveScreen();
  const owned = dip.tracks.filter((t) => likedIds.has(t.id)).length;
  openCardModal({
    id: `dip-${artist.id || artistName}`,
    forArtists: [artist.name || artistName],
    title: artist.name || artistName,
    subtitle: `everything they've released, ${dip.tracks.length} tracks, about ${Math.round(dip.totalMs / 60000)} minutes, best known first${owned ? ` · you already own ${owned}` : ""}`,
    art: {
      images: [largestImage(artist.images) || artist.image_url_large || artist.image_url].filter(Boolean),
      title: artist.name || artistName,
      kind: "Dip",
    },
    simple: true,
    name: `DeepDive · ${artist.name || artistName} dip`,
    count: dip.tracks.length,
    tracks: dip.tracks,
  });
  return true;
}

// ---- concert prep ----
//
// The 3.0 feature. Several artists, one running order, weighted by
// where they sit on the bill and ordered the way the night runs.
//
// Setlist.fm would have improved which songs get picked; it cannot be
// called from a browser, and everything that makes this worth having —
// the weighting, the order, knowing what you already own — survives
// without it.
let _showBill = [];

// The night's length, kept across redraws. The select was rebuilt with
// three hours selected every time the page redrew, so adding an artist
// quietly undid a choice of two.
let _showMins = 180;
// Whole hours, stopping at six. Past about eight a single night costs
// as many requests as the dives known to trip Spotify's limit.
const SHOW_LENGTHS = [
  [60, "An hour"], [120, "Two hours"], [180, "Three hours"],
  [240, "Four hours"], [300, "Five hours"], [360, "Six hours"],
];

async function renderShow() {
  setTitle("DeepDive · Multi-Dip");
  setActiveTab("dives");
  const thumb = (a) => {
    const url = a.image_url || a.image_url_large;
    return url
      ? `<img class="bill-art" src="${esc(url)}" alt="" loading="lazy">`
      : `<span class="bill-art bill-art-blank">${esc((a.name || "?").charAt(0).toUpperCase())}</span>`;
  };
  const rows = _showBill.map((a, i) => `
    <div class="bill-row" data-idx="${i}">
      <button class="bill-handle" data-drag aria-label="Drag to reorder ${esc(a.name)}, or use the arrow keys" title="Drag to reorder">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>
      </button>
      ${thumb(a)}
      <span class="bill-body">
        <span class="bill-name">${esc(a.name)}</span>
        <span class="bill-actions">
          <span class="bill-seg" role="group" aria-label="Share of the night for ${esc(a.name)}">
            <button class="bill-tag-btn${a.emphasis === "less" ? " on" : ""}" data-show-emph="${i}" data-emph="less" aria-pressed="${a.emphasis === "less"}">Less</button><button class="bill-tag-btn${a.emphasis === "more" ? " on" : ""}" data-show-emph="${i}" data-emph="more" aria-pressed="${a.emphasis === "more"}">More</button>
          </span>
          ${a.songs
            ? `<button class="bill-tag-btn on" data-show-songs-open="${i}">${a.songs} songs</button>`
            : `<button class="bill-btn" data-show-songs-open="${i}" aria-label="Set a song count for ${esc(a.name)}" title="Set a song count">#</button>`}
        </span>
      </span>
      <button class="bill-btn bill-rm" data-show-rm="${i}" aria-label="Remove ${esc(a.name)}">&times;</button>
    </div>`).join("");

  const n = _showBill.length;
  const lengthName = (SHOW_LENGTHS.find(([m]) => m === _showMins) || [0, ""])[1].toLowerCase();
  root.innerHTML = `
    <div class="show-hero">
      <div class="show-cover" id="show-cover" aria-hidden="true">
        <img id="show-cover-img" alt="">
        <span class="show-cover-blank">Your night</span>
      </div>
      <div class="show-hero-text">
        <h2>Multi-Dip</h2>
        <p class="show-sub">One playlist for the whole bill, in running order.</p>
        <p class="show-count">${n ? `${n} artist${n === 1 ? "" : "s"} · ${esc(lengthName)}` : "Nobody on the bill yet"}</p>
      </div>
    </div>
    ${searchShellHtml({ options: false })}
    <div id="show-bill">${rows || `<p class="empty-note">Search for everyone playing. Drag to reorder, and tag who you're there for as More.</p>`}</div>
    <div class="show-settings">
      <label class="show-setting">
        <span>Songs you already own</span>
        ${familiarSelect('id="show-familiar"', savedFamiliar())}
      </label>
      <label class="show-setting">
        <span>Length of the night</span>
        <select id="show-length" class="sort-select">
          ${SHOW_LENGTHS.map(([m, l]) => `<option value="${m}"${m === _showMins ? " selected" : ""}>${l}</option>`).join("")}
        </select>
      </label>
    </div>
    <div class="show-footer">
      ${lastfm.hasKey() || demo.demoActive() ? "" : `<p class="show-needs">${NEEDS_LASTFM_FULL}</p>`}
      <button class="btn btn-primary show-go" id="show-go"${n && (lastfm.hasKey() || demo.demoActive()) ? "" : " disabled"}>Build the night</button>
      <button class="btn-link" data-tab="dives">Back to Dives</button>
    </div>
    <div id="show-progress"></div>`;

  // Photos: artists added from the chooser arrive as a bare name. The
  // lookup is shared with the chooser and the dive, so it's usually
  // already answered. Rows are patched in place rather than redrawn, so
  // a drag in progress isn't interrupted.
  for (const a of _showBill) {
    if (a.image_url || a.image_url_large || a._artTried) continue;
    a._artTried = true;
    lookupArtist(a.name).then((r) => {
      if (!r) return;
      if (!a.id) a.id = r.id;
      a.image_url = r.image_url; a.image_url_large = r.image_url_large;
      const i = _showBill.indexOf(a);
      const row = root.querySelector(`.bill-row[data-idx="${i}"]`);
      const blank = row && row.querySelector(".bill-art-blank");
      if (blank && (a.image_url || a.image_url_large)) blank.outerHTML = thumb(a);
      updateShowCover();
    }).catch(() => { /* the initial stays */ });
  }
  updateShowCover();

  wireArtistSearch({
    inputId: "artist-input",
    listId: "autofill-list",
    source: (q) => demo.demoActive() ? demoSearchArtists(q, 6) : client.searchArtists(q, 6),
    onChoose: (it) => {
      if (!_showBill.some((a) => a.id === it.id)) _showBill.push(it);
      renderShow();
    },
  });

  // Kept on the bill rather than in state elsewhere, so reordering
  // carries the choice with the artist it belongs to.
  wireBillDrag();

  // Tapping a tag that's already on turns it off, so neutral is always
  // one press away and nothing is compulsory.
  root.querySelectorAll("[data-show-emph]").forEach((b) => b.addEventListener("click", () => {
    const a = _showBill[+b.dataset.showEmph];
    a.emphasis = a.emphasis === b.dataset.emph ? null : b.dataset.emph;
    renderShow();
  }));

  root.querySelectorAll("[data-show-songs-open]").forEach((b) => b.addEventListener("click", () => {
    const i = +b.dataset.showSongsOpen;
    const a = _showBill[i];
    const answer = prompt(
      `How many songs by ${a.name}?\n\nLeave blank for a share of the night worked out from the More and Less tags.`,
      a.songs || ""
    );
    if (answer === null) return;
    const n = parseInt(answer, 10);
    a.songs = Number.isFinite(n) && n > 0 ? n : null;
    renderShow();
  }));

  root.querySelectorAll("[data-show-rm]").forEach((b) => b.addEventListener("click", () => {
    _showBill.splice(+b.dataset.showRm, 1);
    renderShow();
  }));

  document.getElementById("show-familiar")?.addEventListener("change", (e) => setFamiliar(e.target.value));
  document.getElementById("show-length")?.addEventListener("change", (e) => {
    _showMins = parseInt(e.target.value, 10) || 180;
    renderShow();
  });
  document.getElementById("show-go")?.addEventListener("click", buildShowNow);
}

/**
 * The cover the night will get, drawn as the bill is put together.
 *
 * Built by the same code as the real one, with the same rule for the
 * name on it: whoever is tagged More, otherwise the first act. Only
 * redrawn when the photos or that name change, and a slow draw for an
 * older bill never replaces a newer one.
 */
let _showCoverKey = "";
async function updateShowCover() {
  const img = document.getElementById("show-cover-img");
  const box = document.getElementById("show-cover");
  if (!img || !box) return;
  const urls = _showBill.map((a) => a.image_url_large || a.image_url).filter(Boolean).slice(0, 4);
  const lead = _showBill.find((a) => a.emphasis === "more") || _showBill[0];
  const key = urls.join("|") + "#" + (lead ? lead.name : "");
  if (!urls.length) { _showCoverKey = key; box.classList.remove("has-art"); img.removeAttribute("src"); return; }
  if (key === _showCoverKey && img.getAttribute("src")) { box.classList.add("has-art"); return; }
  _showCoverKey = key;
  try {
    const data = await cover.buildCover(urls, { title: lead ? lead.name : "", kind: "Multi-Dip", split: urls.length > 1 });
    if (!data || key !== _showCoverKey) return;
    const live = document.getElementById("show-cover-img");
    if (!live) return;
    live.src = data;
    document.getElementById("show-cover")?.classList.add("has-art");
  } catch (e) { /* the blank square stays */ }
}

/**
 * Reorder the bill by dragging a row's handle.
 *
 * The order of the bill is the order of the night, and the playlist
 * keeps it — openers first, then whoever you came for. Rows move under
 * the finger as it passes their midpoints, so what you see while
 * dragging is what you'll get.
 */
function wireBillDrag() {
  const bill = document.getElementById("show-bill");
  if (!bill) return;
  // Motion is the point of this change, and also the thing some people
  // have asked their device to leave out.
  const animate = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    && typeof Element.prototype.animate === "function";
  const commit = () => {
    const order = [...bill.querySelectorAll(".bill-row")].map((r) => +r.dataset.idx);
    _showBill = order.map((i) => _showBill[i]);
    renderShow();
  };

  bill.querySelectorAll("[data-drag]").forEach((handle) => {
    handle.addEventListener("pointerdown", (ev) => {
      const row = handle.closest(".bill-row");
      if (!row) return;
      ev.preventDefault();
      const pid = ev.pointerId;
      row.classList.add("dragging");
      let moved = false;
      // Where on the row the finger landed, so the row stays under it
      // rather than jumping to line its top up with the finger.
      const grab = ev.clientY - row.getBoundingClientRect().top;
      let lift = 0;   // how far the row is currently translated

      const onMove = (e) => {
        if (e.pointerId !== pid) return;
        e.preventDefault();
        moved = true;
        const others = [...bill.querySelectorAll(".bill-row")].filter((r) => r !== row);
        const target = others.find((r) => {
          const box = r.getBoundingClientRect();
          return e.clientY < box.top + box.height / 2;
        });
        const already = target ? row.nextElementSibling === target : !row.nextElementSibling;
        if (!already) {
          // FLIP: note where the others are, move the row, then play
          // each of them from where it was to where it now is. Measured
          // with offsetTop, which ignores any transform still running,
          // so a row mid-slide doesn't compound its own animation.
          const before = new Map(others.map((r) => [r, r.offsetTop]));
          if (target) bill.insertBefore(row, target);
          else bill.appendChild(row);
          if (animate) {
            for (const r of others) {
              const dy = before.get(r) - r.offsetTop;
              if (dy) r.animate(
                [{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }],
                { duration: 170, easing: "cubic-bezier(.2,.7,.3,1)" }
              );
            }
          }
        }
        // Keep the carried row under the finger wherever its slot now
        // is: the gap between where the finger wants it and where the
        // layout put it.
        const slotTop = row.getBoundingClientRect().top - lift;
        lift = (e.clientY - grab) - slotTop;
        row.style.transform = `translateY(${lift}px)`;
      };
      const onUp = (e) => {
        if (e && e.pointerId !== undefined && e.pointerId !== pid) return;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        const settle = () => {
          row.classList.remove("dragging");
          if (moved) commit();
        };
        // Let go and it drops into its slot rather than snapping there.
        // The page is only redrawn once it has landed, or the redraw
        // would cut the animation off halfway.
        row.style.transform = "";
        if (animate && lift) {
          row.animate(
            [{ transform: `translateY(${lift}px)` }, { transform: "translateY(0)" }],
            { duration: 160, easing: "cubic-bezier(.2,.7,.3,1)" }
          ).finished.then(settle, settle);
        } else {
          settle();
        }
      };
      // passive:false so preventDefault can stop the page scrolling
      // under the finger while a row is being carried.
      window.addEventListener("pointermove", onMove, { passive: false });
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    });

    handle.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });

    // Dragging isn't available to everyone; the arrow keys do the same.
    handle.addEventListener("keydown", (ev) => {
      if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
      ev.preventDefault();
      const i = +handle.closest(".bill-row").dataset.idx;
      const j = ev.key === "ArrowUp" ? i - 1 : i + 1;
      if (j < 0 || j >= _showBill.length) return;
      [_showBill[i], _showBill[j]] = [_showBill[j], _showBill[i]];
      renderShow();
      // Keep focus on the artist that moved, so repeated presses carry on.
      document.querySelectorAll("#show-bill [data-drag]")[j]?.focus();
    });
  });
}

async function buildShowNow() {
  const prog = document.getElementById("show-progress");
  const mins = _showMins;
  document.getElementById("show-go").disabled = true;

  // One catalogue read per artist, which is a dive each. Said plainly
  // before it starts rather than discovered as a wait.
  const entries = [];
  const failed = [];
  const _billSize = _showBill.length;
  let cancelled = false;
  let quotaStopped = false;
  showDiveScreen("Building your night…", () => { cancelled = true; });

  // Shares are worked out first so each artist is only searched as far
  // as their own slice of the night needs. Reading three catalogues to
  // keep three hours was the most expensive thing in the app; this is
  // about one request per track kept.
  const pinnedCount = _showBill.filter((a) => a.songs).length;
  const autoCount = Math.max(1, _showBill.length - pinnedCount);
  const perArtistMs = (mins * 60 * 1000) / Math.max(1, _showBill.length);

  let likedIds = new Set();
  try {
    const cached = await libraryCache.peek();
    for (const t of cached || []) if (t && t.id) likedIds.add(t.id);
  } catch (e) { /* the duplicate check is a bonus, not a requirement */ }

  for (let i = 0; i < _showBill.length; i++) {
    if (cancelled) break;
    const a = _showBill[i];
    setDiveHeading(a.name);

    // Weighting is applied by buildShow afterwards; this only decides
    // how deep to search, so a "More" artist isn't cut short.
    const weight = a.emphasis === "more" ? 2 : (a.emphasis === "less" ? 0.5 : 1);
    const wantMs = a.songs
      ? a.songs * 4 * 60 * 1000
      : perArtistMs * weight * 1.4;   // headroom, since buildShow trims

    try {
      if (!a.id) {
        const resolved = await lookupArtist(a.name);
        if (resolved) {
          a.id = resolved.id;
          a.image_url_large = a.image_url_large || resolved.image_url_large || resolved.image_url;
        }
      }
      const photo = a.image_url_large || a.image_url;
      if (photo) showOnlyDiveImage(photo);
      const built = await dipViaSearch(a.name, {
        artistId: a.id || null,
        targetMs: wantMs,
        familiar: document.getElementById("show-familiar")?.value || savedFamiliar(),
        likedIds,
        onProgress: (kept, searched, ms, target) => {
          // Each artist's share of the bar is their own progress
          // toward their slice of time, for the same reason: the
          // search count was never the thing being worked toward.
          const frac = target ? Math.min(1, ms / target) : 0;
          const overall = Math.round(((i + frac) / _showBill.length) * 100);
          updateDiveScreen(overall, `${a.name} · ${i + 1} of ${_showBill.length} · ${kept} song${kept === 1 ? "" : "s"}`);
        },
      });
      if (built && built.tracks.length) {
        entries.push({
          artist: a,
          catalog: built.tracks,
          topTracks: built.tracks.map((t) => ({ name: t.name })),
          likedIds,
          songs: a.songs || null,
          emphasis: a.emphasis || null,
        });
        continue;
      }
      failed.push(`${a.name}: Last.fm doesn't know them well enough`);
    } catch (e) {
      const quota = e && (e.quotaExhausted || e.status === 429);
      failed.push(`${a.name}: ${quota ? "Spotify's limit was reached" : (e.message || e)}`);
      if (quota) {
        for (const rest of _showBill.slice(i + 1)) {
          failed.push(`${rest.name}: not read, the limit was already reached`);
        }
        quotaStopped = true;
        break;
      }
    }
  }

  hideDiveScreen();

  if (!entries.length) {
    prog.innerHTML = `<p class="empty-note">${cancelled ? "Stopped." : "Nothing came back for anyone on the bill."}</p>`;
    const go = document.getElementById("show-go");
    if (go) go.disabled = false;
    return;
  }

  for (const e of entries) {
    if (!e.catalog.length) failed.push(`${e.artist.name}: nothing came back`);
  }
  const show = matching.buildShow(entries, {
    totalMs: mins * 60 * 1000,
    familiar: document.getElementById("show-familiar")?.value || savedFamiliar(),
  });
  prog.innerHTML = `
    ${failed.length ? `<div class="api-banner">
      <div class="api-banner-head">${quotaStopped ? "Spotify's limit stopped this part-way" : "Some of the bill is missing"}</div>
      <p class="api-banner-detail">Built from ${show.sets.length} of ${_billSize} artists, so the night is shared between fewer people than you asked for.${quotaStopped ? " The limit refills on its own. Try again later." : ""}</p>
      <p class="api-banner-detail">${esc(failed.join(" · "))}</p>
    </div>` : ""}
    <p class="nav-hint">${show.tracks.length} tracks, about ${Math.round(show.totalMs / 60000)} minutes. ${show.sets.map((s) => `${esc(s.artist.name)} ${s.tracks.length} tracks/${Math.round(s.totalMs / 60000)}min`).join(", ")}</p>
`;

  // Naming used to take the last name on the list and call them the
  // headliner, which was right when position set the weighting. Tags
  // replaced position in 2.9.7 and this was left behind, so a bill
  // could be named after whoever happened to be typed last while
  // containing mostly somebody else.
  //
  // A headliner now only exists if one was tagged. Otherwise the bill
  // is a list of equals and gets named like one.
  const billed = show.sets.filter((x) => x.tracks.length);
  const lead = billed.find((x) => x.emphasis === "more") || null;
  const others = billed.filter((x) => x !== lead).map((x) => x.artist.name);
  const title = lead ? lead.artist.name
    : (billed.length === 1 ? billed[0].artist.name : billed.map((x) => x.artist.name).join(" · "));
  const subtitle = lead && others.length ? `with ${others.join(", ")}`
    : (billed.length > 1 ? `${billed.length} artists, in the order you'll hear them` : "their best, most played first");

  _showBill = [];
  openCardModal({
    id: "show",
    forArtists: billed.map((x) => x.artist.name),
    title: title || "Your night",
    subtitle,
    art: {
      images: billed.map((x) => x.artist.image_url_large || x.artist.image_url).filter(Boolean),
      title: lead ? lead.artist.name : (billed[0] && billed[0].artist.name) || "Your night",
      kind: "Multi-Dip",
      split: billed.length > 1,
    },
    simple: true,
    name: lead
      ? `DeepDive · ${lead.artist.name}${others.length ? " and support" : ""}`
      : `DeepDive · ${billed.map((x) => x.artist.name).join(" · ")}`,
    count: show.tracks.length,
    tracks: show.tracks,
  });
}

// ---- genre tags ----
//
// One request per artist, so this is never done quietly in the
// background. Every confusion this project has had about slowness came
// from work happening invisibly — you press a button, you watch it, you
// can stop it.
//
// Artists are fetched heaviest-first: one you own thirty tracks by will
// carry a genre mix alone, one you own a single track by mostly won't,
// so the first fifty requests produce nearly all the useful mixes.
let _genreTags = new Map();   // lowercased artist name -> [{name, weight}]
let _genreFetching = false;

// Below this many unlooked-up artists, top up quietly rather than
// asking. Above it the wait is long enough that it should be a choice.
const GENRE_AUTO_TOPUP = 15;
let _genreQuery = "";
let _genreCancel = false;

function genreState() {
  return { tagged: _genreTags.size, fetching: _genreFetching };
}

async function fetchGenreTags(artists, onProgress) {
  _genreFetching = true;
  _genreCancel = false;
  let done = 0, failed = 0;
  try {
    for (const a of artists) {
      if (_genreCancel) break;
      const key = (a.name || "").trim().toLowerCase();
      if (!_genreTags.has(key)) {
        try {
          _genreTags.set(key, await lastfm.topTags(a.name, 15));
        } catch (e) {
          // A suspended or invalid key will fail for every artist, so
          // stop rather than working through hundreds to learn it once.
          if (e && e.suspended) throw e;
          // Left out of _genreTags so the next run asks again. Storing
          // an empty list here made an outage permanent for the session.
          failed++;
        }
      }
      done++;
      if (onProgress) onProgress(done, artists.length, failed);
    }
  } finally {
    _genreFetching = false;
  }
  return { done, failed, cancelled: _genreCancel };
}

function cancelGenreFetch() { _genreCancel = true; }

/** What to say when Last.fm didn't answer for some artists, or "" when it did. */
export function genreFailureNote(result) {
  if (!result || !result.failed) return "";
  if (result.failed >= result.done) return "Last.fm couldn't be reached, so no genres came back. Try again in a while.";
  return `Last.fm didn't answer for ${result.failed} of ${result.done} artists. Find my genres again to fill them in.`;
}

// ---- api trouble banner ----
//
// Joseph's note: the end user has no idea why things aren't loading.
// The suggestion row is the natural benchmark — it makes requests on
// every load — so when it fails, say so at the top of the page rather
// than quietly showing fewer artists.
let _apiBanner = null;

function raiseApiBanner(err) {
  const info = explainError(err);
  _apiBanner = {
    headline: info.headline,
    detail: info.detail,
    code: err && err.quotaExhausted ? "DD-QUOTA"
      : (err && err.status === 429) ? "DD-RATE"
      : (err && err.status === 401) ? "DD-AUTH"
      : (err && err.status === 0) ? "DD-NET" : null,
  };
  const slot = document.getElementById("api-banner");
  if (slot) slot.innerHTML = apiBannerHtml();
}

function clearApiBanner() {
  _apiBanner = null;
  const slot = document.getElementById("api-banner");
  if (slot) slot.innerHTML = "";
}

function apiBannerHtml() {
  if (!_apiBanner) return "";
  return `
    <div class="api-banner">
      <div class="api-banner-head">${esc(_apiBanner.headline)}</div>
      <p class="api-banner-detail">${esc(_apiBanner.detail)}</p>
      <div class="api-banner-actions">
        <button class="btn btn-ghost btn-small" id="api-banner-check">Check connection</button>
        ${_apiBanner.code ? `<span class="api-banner-code">${esc(_apiBanner.code)}</span>` : ""}
      </div>
    </div>`;
}

/** Wired after each render, since the banner is redrawn with the page. */
function wireApiBanner() {
  document.getElementById("api-banner-check")?.addEventListener("click", async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    btn.textContent = "Checking…";
    const d = await diagnose();
    const slot = document.getElementById("api-banner");
    if (!slot) return;
    if (d.code === "DD-OK" || d.code === "DD-FIXED") {
      clearApiBanner();
      flash(d.repaired ? "Fixed. Try that again." : "Spotify is responding again.");
      return;
    }
    slot.innerHTML = renderDiagnosisBlock(d);
  });
}

// ---- self-diagnosis ----
//
// Built from the failures this project actually had, in the order they
// were mistaken for each other. Every one of them presented as "it's
// slow" or "it's rate limited" and none could be told apart by looking:
//
//   - a remembered pause that blocked the requests that would clear it
//   - learned pacing that outlived the rate limit that taught it, making
//     a ten-second dive take a minute with nothing failing
//   - a genuinely spent quota, which no amount of retrying fixes
//   - a burst limit, which waiting does fix
//
// So the diagnosis tries the repairs it can make, then names what's
// left with a code stable enough to quote in a bug report.
const DIAG = {
  OK:      { code: "DD-OK",      headline: "Everything is working" },
  REPAIRED:{ code: "DD-FIXED",   headline: "Fixed it" },
  QUOTA:   { code: "DD-QUOTA",   headline: "Your Spotify quota is spent" },
  RATE:    { code: "DD-RATE",    headline: "Spotify is rate-limiting this app" },
  AUTH:    { code: "DD-AUTH",    headline: "Spotify won't accept the login" },
  FORBID:  { code: "DD-FORBID",  headline: "Spotify refused an endpoint" },
  NET:     { code: "DD-NET",     headline: "Couldn't reach Spotify" },
  UNKNOWN: { code: "DD-UNKNOWN", headline: "Something failed and the checks came back clean" },
};

// A pause or a throttle is only trustworthy while the thing that taught
// it is still true. After this long with no fresh 429, it is a guess.
const STALE_LEARNING_MS = 15 * 60 * 1000;

function lastRateLimitAt() {
  try { return parseInt(localStorage.getItem("deepdive_throttle_at") || "0", 10); } catch (e) { return 0; }
}

/**
 * Check, repair what can be repaired, and report. `deep` runs the full
 * endpoint sweep; the shallow version is three requests and is what
 * runs on its own after a failure.
 */
async function diagnose({ deep = false } = {}) {
  const notes = [];
  let repaired = false;

  // 1. A remembered pause that nothing has been able to disprove,
  //    because it blocks the requests that would disprove it.
  if (limitedUntil()) {
    const still = await verifyRateLimit();
    if (!still) { repaired = true; notes.push("Cleared a rate-limit pause that had already lifted."); }
  }

  // 2. Pacing learned from a rate limit that is no longer happening.
  //    This is the one that cost the most time to find: nothing fails,
  //    it is simply five times slower, and nothing says so.
  const pacing = client.currentPacing ? client.currentPacing() : 0;
  const learnedAgo = Date.now() - lastRateLimitAt();
  if (pacing >= 400 && learnedAgo > STALE_LEARNING_MS) {
    const check = await client.probe("me");
    if (check.ok) {
      client.resetPacing();
      repaired = true;
      notes.push(`Cleared ${pacing}ms of pacing left over from an earlier rate limit. Dives were slower than they needed to be.`);
    }
  }

  // 3. What actually answers.
  const paths = deep
    ? PROBES
    : [["Account", "me", null],
       ["Artist releases", `artists/${PROBE_ARTIST}/albums`, { include_groups: "album,single", limit: 1 }],
       ["Album tracklist", `albums/${PROBE_ALBUM}`, null]];
  const results = [];
  for (const [label, path, params] of paths) {
    const pr = await client.probe(path, params);
    if (pr.ok) client.noteLatency(pr.ms);
    results.push([label, pr]);
    await new Promise((res) => setTimeout(res, 250));
  }

  const failed = results.filter(([, r]) => !r.ok).map(([, r]) => r);
  let verdict;
  if (!failed.length) verdict = repaired ? DIAG.REPAIRED : DIAG.OK;
  else if (failed.some((r) => r.reason === "QUOTA_EXCEEDED")) verdict = DIAG.QUOTA;
  else if (failed.some((r) => r.status === 429)) verdict = DIAG.RATE;
  else if (failed.some((r) => r.status === 401)) verdict = DIAG.AUTH;
  else if (failed.some((r) => r.status === 403)) verdict = DIAG.FORBID;
  else if (failed.some((r) => r.status === 0)) verdict = DIAG.NET;
  else verdict = DIAG.UNKNOWN;

  return { ...verdict, repaired, notes, results, pacing: client.currentPacing ? client.currentPacing() : 0 };
}

/** What to tell someone for each outcome, and whether to offer a retry. */
function diagnosisAdvice(d) {
  switch (d.code) {
    case "DD-OK":
      return "Every check passed, so whatever went wrong isn't happening now. Worth trying again.";
    case "DD-FIXED":
      return "The checks found something and cleared it. Try again.";
    case "DD-QUOTA":
      return "Your Spotify app has used up its request budget. It refills on its own; waiting is the only fix. Dives that include compilations and guest appearances spend it far faster.";
    case "DD-RATE":
      return "Too many requests too quickly. This clears on its own within a minute or two; nothing is broken.";
    case "DD-AUTH":
      return "The login has expired or been revoked. Disconnect and reconnect Spotify in Settings.";
    case "DD-FORBID":
      return "Spotify refused an endpoint outright rather than rate-limiting it. That's an app-level restriction, not something waiting will fix.";
    case "DD-NET":
      return "No response at all. Check the connection, and any extension or blocker that might be stopping requests to Spotify.";
    default:
      return "The checks all passed, so the failure was something else. The technical details below are worth quoting if you report this.";
  }
}

function renderDiagnosisBlock(d) {
  const notes = d.notes.length
    ? `<ul class="diag-notes">${d.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`
    : "";
  const rows = d.results.map(([label, r]) =>
    `<tr><td>${r.ok ? "✓" : "✗"}</td><td>${esc(label)}</td><td>${r.ok ? `${r.ms}ms` : `${r.status}${r.reason ? ` · ${esc(r.reason)}` : ""}`}</td></tr>`).join("");
  const good = d.code === "DD-OK" || d.code === "DD-FIXED";
  return `
    <div class="diag-verdict ${good ? "is-good" : "is-bad"}">
      <div class="diag-verdict-head">${esc(d.headline)}</div>
      <p class="nav-hint" style="margin-top:4px;">${esc(diagnosisAdvice(d))}</p>
      ${notes}
      <table class="diag-table probe-table">${rows}</table>
      <div class="diag-code">${esc(d.code)}</div>
    </div>`;
}

// ---- endpoint diagnostics ----
// Fixed, well-known public ids so the probe doesn't depend on the
// user's library, and so a failure means the endpoint rather than the
// data. Read-only throughout: nothing here writes to an account.
const PROBE_ARTIST = "0hEurMDQu99nJRq8pTxO14";
const PROBE_ALBUM = "4aawyAB9vmqN3uQ7FjRGTy";
const PROBE_TRACK = "11dFghVXANMlKmJXsNCbNl";

// Grouped by what the app uses them for, so the result reads as "which
// part of DeepDive is refused" rather than a list of paths. Whether
// Spotify's own quota buckets follow these groupings is exactly what
// this is meant to find out — the boundaries aren't published.
const PROBES = [
  // Put the quota-sensitive catalogue calls first. These are the ones
  // that have repeatedly failed in real diagnostics, and they are the
  // answer the user is usually opening this test to get.
  ["Album tracklist — the bulk of a dive", `albums/${PROBE_ALBUM}`, null],
  ["Artist releases — dives start here", `artists/${PROBE_ARTIST}/albums`, { include_groups: "album,single", limit: 1 }],
  ["Track details", `tracks/${PROBE_TRACK}`, null],
  ["Artist details", `artists/${PROBE_ARTIST}`, null],
  ["Account", "me", null],
  ["Your library", "me/tracks", { limit: 1 }],
  ["Listening history", "me/top/artists", { limit: 1 }],
  ["Recently played", "me/player/recently-played", { limit: 1 }],
  ["Your playlists", "me/playlists", { limit: 1 }],
  ["Search", "search", { q: "artist:\"Radiohead\"", type: "artist", limit: 1 }],
];

async function runEndpointTest(into) {
  into.innerHTML = `<p class="nav-hint">Testing ${PROBES.length} endpoints, one request each…</p>`;
  const rows = [];
  for (const [label, path, params] of PROBES) {
    const r = await client.probe(path, params);
    if (r.ok) client.noteLatency(r.ms);
    rows.push([label, r]);
    into.innerHTML = renderProbeRows(rows, PROBES.length);
    // Paced, so the test itself can't be what trips a rate limit and
    // then reports the endpoints below it as broken.
    await new Promise((res) => setTimeout(res, 350));
  }
  into.innerHTML = renderProbeRows(rows, PROBES.length) + probeVerdict(rows);
}

function renderProbeRows(rows, total) {
  const body = rows.map(([label, r]) => {
    // Spotify's time first, our own wait second. Conflating them made a
    // self-imposed throttle read as a slow API.
    const detail = r.ok
      ? `${r.ms}ms${r.paced ? ` <span class="probe-paced">+${r.paced}ms waiting</span>` : ""}`
      : `${r.status}${r.reason ? ` · ${esc(r.reason)}` : ""}${r.retryAfter ? ` · retry after ${esc(String(r.retryAfter))}s` : ""}`;
    return `<tr><td>${r.ok ? "✓" : "✗"}</td><td>${esc(label)}</td><td>${detail}</td></tr>`;
  }).join("");
  return `<table class="diag-table probe-table">${body}</table>
    ${rows.length < total ? `<p class="nav-hint">${rows.length} of ${total}…</p>` : ""}`;
}

/**
 * The point of the exercise: say what the pattern means, rather than
 * leaving ten status codes for someone to interpret.
 */
function probeVerdict(rows) {
  const failed = rows.filter(([, r]) => !r.ok);
  const paced = client.currentPacing ? client.currentPacing() : 0;
  // The most likely reason a dive feels slow while nothing is failing,
  // and invisible unless it is said out loud: pacing is remembered
  // across sessions and only ever rises on its own.
  const pacingNote = paced >= 400
    ? `<p class="nav-hint">DeepDive is currently waiting <strong>${paced}ms</strong> before every request, learned from an earlier rate limit. On an artist with 40 releases that alone adds about ${Math.round(paced * 40 / 1000)} seconds. If dives feel slow and nothing is being refused, this is why. Clear it with Reset pacing above.</p>`
    : "";
  if (!failed.length) {
    return pacingNote + `<p class="nav-hint">Every endpoint answered. If a dive still fails it's the number of requests, not the endpoints. Try a small artist.</p>`;
  }
  const all = failed.length === rows.length;
  const quota = failed.some(([, r]) => r.reason === "QUOTA_EXCEEDED");
  const limited = failed.some(([, r]) => r.status === 429);
  if (all && quota) {
    return `<p class="nav-hint">Everything is refused with a quota error. This is a limit on your Spotify credentials and only time refills it.</p>`;
  }
  if (all && limited) {
    return `<p class="nav-hint">Everything is rate-limited. That's a burst limit, not a spent budget. Wait a minute and run this again before concluding anything.</p>`;
  }
  if (limited || quota) {
    return `<p class="nav-hint">Some endpoints answer while others are refused, so the budget is per-group, not app-wide. Avoid the refused ones until they recover.</p>`;
  }
  return `<p class="nav-hint">Some endpoints failed without a rate limit. Check the status codes above. 403 usually means the endpoint is restricted for this app, not temporarily down.</p>`;
}

/**
 * One row per setting: a label, a line saying what it does, and the
 * control on the right.
 *
 * The page was headings above loose buttons, which is the shape of a
 * form rather than a list of things you can change, and it left every
 * description floating unattached to the control it described. Rows are
 * the same filled-surface vocabulary as tiles and track rows.
 */
function settingRow({ title, detail = "", control = "", id = "", block = false }) {
  return `
    <div class="set-row${block ? " set-row-block" : ""}"${id ? ` id="${id}"` : ""}>
      <div class="set-row-text">
        <div class="set-row-title">${esc(title)}</div>
        ${detail ? `<div class="set-row-detail">${esc(detail)}</div>` : ""}
      </div>
      <div class="set-row-control">${control}</div>
    </div>`;
}

// Controls are written out with literal ids rather than built from
// arguments. Interpolating an id hides it from the getElementById
// orphan audit, which is the check that catches a handler still bound
// to markup that has been deleted.
const setSwitch = (idAttr, on) => `<label class="set-switch">
    <input type="checkbox" ${idAttr}${on ? " checked" : ""}>
    <span class="switch-track"><span class="switch-thumb"></span></span>
  </label>`;

function renderSettings() {
  setTitle("DeepDive · Settings");
  setActiveTab("settings");
  root.innerHTML = `
    <div class="row-head"><h2>Settings</h2></div>

    ${demo.demoActive() ? `
    <div class="set-group demo-settings">
      <div class="set-group-label">Demo mode</div>
      <div class="set-row set-row-block">
        <div class="set-row-text">
          <div class="set-row-title">Approved artists</div>
          <div class="set-row-detail">Search Spotify and choose the exact artists allowed to appear in screenshots.</div>
        </div>
        <div class="demo-artist-search">
          <input id="set-demo-artist-search" class="nav-input" type="search" placeholder="Search Spotify artists" autocomplete="off">
          <div class="autofill-list" id="set-demo-artist-results"></div>
        </div>
        <div id="set-demo-artists" class="demo-artist-list"></div>
      </div>
      <div class="set-row-actions demo-setting-actions">
        <button class="btn btn-ghost btn-small" id="set-demo-shuffle">Shuffle assignments</button>
        <button class="btn btn-primary btn-small" id="set-demo-save">Save artists</button>
      </div>
      <p class="set-note">Spotify data is kept only for this demo session. Shuffle changes which approved artists appear in each screen without changing the list.</p>
      <div class="set-row set-row-block demo-capture-setting">
        <div class="set-row-text">
          <div class="set-row-title">Green-screen chooser</div>
          <div class="set-row-detail">Search any Spotify artist and open the Dip, Dive and Multi-Dip popup on solid chroma green.</div>
        </div>
        <div class="demo-artist-search">
          <input id="set-demo-chooser-search" class="nav-input" type="search" placeholder="Search Spotify artists" autocomplete="off">
          <div class="autofill-list" id="set-demo-chooser-results"></div>
        </div>
        <button class="btn btn-ghost btn-small" id="set-demo-chooser-open" disabled>Open green screen</button>
      </div>
    </div>` : ""}

    <div class="set-group">
      <div class="set-group-label">Appearance</div>
      <div class="set-row set-row-block">
        <div class="set-row-text">
          <div class="set-row-title">Theme</div>
          <div class="set-row-detail">System follows your device.</div>
        </div>
        <div class="theme-toggle" id="theme-toggle" role="group" aria-label="Theme">
          <button class="theme-opt" data-theme-choice="light">Light</button>
          <button class="theme-opt" data-theme-choice="dark">Dark</button>
          <button class="theme-opt" data-theme-choice="system">System</button>
        </div>
      </div>
      ${settingRow({
        title: "Support link",
        detail: "Shows a coffee cup in the top bar.",
        control: setSwitch('id="set-show-bmc"'),
      })}
    </div>

    <div class="set-group">
      <div class="set-group-label">Suggestions</div>
      ${navRow('id="go-blocked"', "Blocked artists", "Anyone you've told DeepDive to stop suggesting.")}
    </div>

    <div class="set-group">
      <div class="set-group-label">Spotify</div>
      ${settingRow({
        title: "Refresh library",
        detail: demo.demoActive() ? "Unavailable in demo mode so unapproved library artists cannot enter staged screens." : "Re-read your Liked Songs. DeepDive does this on its own daily.",
        control: `<button class="btn btn-ghost btn-small" id="set-refresh"${demo.demoActive() ? " disabled" : ""}>Refresh</button>`,
      })}
      ${settingRow({
        title: "Export Liked Songs",
        detail: lastfm.hasKey() ? "Every liked song as a spreadsheet, with genres." : "Every liked song as a spreadsheet.",
        control: `<button class="btn btn-ghost btn-small" id="set-export-liked"${demo.demoActive() ? " disabled" : ""}>Export</button>`,
      })}
      ${navRow('id="find-playlists"', "Tidy up playlists", "Every playlist DeepDive made, including ones from before it kept a record.")}
      ${settingRow({
        title: "Disconnect",
        detail: "Sign out of Spotify. Your crate and history stay.",
        control: `<button class="btn btn-ghost btn-small" id="set-disconnect">Disconnect</button>`,
      })}
      <p class="set-note">Music metadata and artwork are provided by Spotify. DeepDive is not affiliated with Spotify AB.</p>
    </div>

    ${supportsUpdates() ? `<div class="set-group" id="settings-updates"></div>` : ""}

    <details class="advanced" id="advanced">
      <summary>Advanced</summary>
    <div class="set-group">
      <div class="set-group-label">Data and storage</div>
      <p class="set-note">Back up your crate, history and settings.</p>
      ${settingRow({
        title: "Backup",
        block: true,
        detail: "Your crate, history, settings, Spotify Client ID and Last.fm key, as a plain JSON file. Not your Spotify sign-in.",
        control: `<div class="backup-buttons"><button class="btn btn-secondary" id="set-export">Export backup</button>
          <button class="btn btn-secondary" id="set-import">Import backup</button></div>
          <p class="backup-status hidden" role="status" aria-live="polite" id="set-import-status"></p>
          <input type="file" id="set-import-file" accept="application/json,.json" class="hidden">`,
      })}
      ${settingRow({
        title: "Storage",
        detail: "If this says blocked, nothing survives a reload. Export a backup.",
        control: `<span class="set-static" id="set-storage-kind">checking…</span>`,
      })}
    </div>



      <div class="set-group">
        <div class="set-group-label">Speed</div>
        ${settingRow({
          title: "Reset pacing",
          detail: "Clears the slowdown remembered after a rate limit. Use it if dives crawl and nothing fails.",
          control: `<button class="btn btn-ghost btn-small" id="set-reset-pacing">Reset</button>`,
        })}
      </div>

      <div class="set-group">
        <div class="set-group-label">Unfinished</div>
        <p class="set-note">Features that work but aren't finished. Right now that's the whole-library duplicate scan, which costs about one Spotify request per release across every artist you've liked. That's more than the quota reliably allows.</p>
        ${settingRow({
          title: "Show incomplete features",
          detail: "Adds them back to the Dives screen.",
          control: setSwitch('id="set-show-incomplete"', showIncomplete()),
        })}
      </div>

      <div class="set-group">
        <div class="set-group-label">Diagnostics</div>
        ${settingRow({
          title: "Test endpoints",
          detail: "Checks each Spotify endpoint DeepDive uses and measures what a request costs.",
          control: `<button class="btn btn-ghost btn-small" id="set-test-endpoints">Run test</button>`,
        })}
        <div id="endpoint-test"></div>
      </div>

      <div class="set-group">
        <div class="set-group-label">Last.fm</div>
        <p class="set-note">Adds genre mixes and an artist's most popular tracks. Those features don't appear without a key.</p>
        <div class="set-row set-row-block">
          <div class="set-row-text">
            <div class="set-row-title">API key</div>
            <div class="set-row-detail">Free and instant from last.fm/api/account/create. The key only, not the shared secret.</div>
          </div>
          <input type="text" id="set-lastfm-key" class="nav-input" placeholder="not set" autocomplete="off" spellcheck="false">
        </div>
        <div class="set-row-actions"><button class="btn btn-ghost btn-small" id="set-save-lastfm">Save key</button></div>
      </div>

      <div class="set-group">
        <div class="set-group-label">Credentials</div>
        <div class="set-row set-row-block">
          <div class="set-row-text">
            <div class="set-row-title">Client ID</div>
            <div class="set-row-detail">From your own Spotify app.</div>
          </div>
          <input type="text" id="set-client-id" class="nav-input" placeholder="paste your Client ID" autocomplete="off" spellcheck="false">
        </div>
        <div class="set-row-actions"><button class="btn btn-ghost btn-small" id="set-save-id">Save Client ID</button></div>
        <div class="set-row set-row-block">
          <div class="set-row-text">
            <div class="set-row-title">Redirect URI</div>
            <div class="set-row-detail">Must match your Spotify app exactly.</div>
          </div>
          <div class="nav-uri" id="set-redirect-uri"></div>
        </div>
      </div>
    </details>

    <div class="flash hidden" id="settings-msg" style="margin-top:14px;"></div>

    <div class="set-group">
      <div class="set-group-label">About</div>
      ${settingRow({ title: "Version", control: `<span class="set-static mono">${esc(BUILD)}</span>` })}
      ${settingRow({
        title: "Licence",
        control: `<a class="set-static-link" href="https://github.com/JPLuker/DeepDive/blob/main/LICENSE" target="_blank" rel="noopener">MIT</a>`,
      })}
      ${settingRow({
        title: "Source",
        control: `<a class="set-static-link" href="https://github.com/JPLuker/DeepDive" target="_blank" rel="noopener">GitHub</a>`,
      })}
      ${settingRow({
        title: "Report an issue",
        detail: "Issues are monitored.",
        control: `<a class="btn btn-ghost btn-small" href="https://github.com/JPLuker/DeepDive/issues/new/choose" target="_blank" rel="noopener">Open an issue</a>`,
      })}
      ${settingRow({
        title: "Diagnostic info",
        detail: "Version, browser and storage state. Paste it into a bug report.",
        control: `<button class="btn btn-ghost btn-small" id="set-copy-diagnostics">Copy</button>`,
      })}
      ${settingRow({
        title: "Show build in the top bar",
        detail: "Keeps the version on screen, so a stale cached copy is obvious.",
        control: setSwitch('id="set-show-build"', showBuildTag()),
      })}
      <p class="set-note">Made by Joseph Luker. <a href="https://github.com/JPLuker" target="_blank" rel="noopener">GitHub</a> · <a href="https://www.linkedin.com/in/josephluker" target="_blank" rel="noopener">LinkedIn</a></p>
      <p class="set-legal">Music metadata and artwork are provided by Spotify. Artist tags and popularity are provided by Last.fm. Album artwork and artist photographs remain the property of their owners. DeepDive is not affiliated with Spotify AB or Last.fm.</p>
    </div>`;

  const updatesHost = document.getElementById("settings-updates");
  if (updatesHost) mountUpdates(updatesHost, () => !!_diveBackground || !!_libraryRead);

  const msg = document.getElementById("settings-msg");
  const say = (t, err) => { msg.textContent = t; msg.classList.remove("hidden"); msg.classList.toggle("error", !!err); };

  // IndexedDB can be blocked (private windows, locked-down profiles) and
  // the app falls back to memory, which loses everything on reload.
  // Worth being able to see, since it changes what a backup is for.
  (async () => {
    const el = document.getElementById("set-storage-kind");
    if (!el) return;
    el.textContent = await storageKindLabel();
  })();

  const incompleteSwitch = document.getElementById("set-show-incomplete");
  if (incompleteSwitch) {
    incompleteSwitch.checked = showIncomplete();
    incompleteSwitch.addEventListener("change", () => setShowIncomplete(incompleteSwitch.checked));
  }

  const buildSwitch = document.getElementById("set-show-build");
  if (buildSwitch) {
    buildSwitch.checked = showBuildTag();
    buildSwitch.addEventListener("change", () => {
      setShowBuildTag(buildSwitch.checked);
      applyBuildTagVisibility();
    });
  }

  document.getElementById("set-copy-diagnostics")?.addEventListener("click", async () => {
    const text = await diagnosticInfo();
    try {
      await navigator.clipboard.writeText(text);
      say("Diagnostic info copied.");
    } catch (e) {
      // No clipboard permission: show it so it can be copied by hand
      // rather than failing with nothing to copy.
      say(text);
    }
  });

  let demoArtists = demo.demoActive() ? demo.approvedArtists() : [];
  const paintDemoArtists = () => {
    const list = document.getElementById("set-demo-artists");
    if (!list) return;
    list.innerHTML = demoArtists.map((a, i) => `<div class="demo-approved-artist">
      ${a.image_url ? `<img src="${esc(a.image_url)}" alt="">` : `<span class="demo-approved-placeholder">${esc(a.name.slice(0, 1))}</span>`}
      <span>${esc(a.name)}</span>
      <button type="button" data-demo-remove="${i}" aria-label="Remove ${esc(a.name)}">&times;</button>
    </div>`).join("");
    list.querySelectorAll("[data-demo-remove]").forEach((btn) => btn.addEventListener("click", () => {
      demoArtists.splice(+btn.dataset.demoRemove, 1);
      paintDemoArtists();
    }));
  };
  paintDemoArtists();
  if (demo.demoActive()) wireArtistSearch({
    inputId: "set-demo-artist-search",
    listId: "set-demo-artist-results",
    source: (q) => client.searchArtists(q, 8),
    onChoose: (artist) => {
      if (demoArtists.some((a) => a.id && a.id === artist.id)) {
        return flash(`${artist.name} is already approved.`);
      }
      const unresolved = demoArtists.findIndex((a) => !a.id && a.name.toLowerCase() === artist.name.toLowerCase());
      if (unresolved >= 0) demoArtists.splice(unresolved, 1, artist);
      else demoArtists.push(artist);
      paintDemoArtists();
      document.getElementById("set-demo-artist-search").value = "";
    },
  });

  let demoChooserArtist = null;
  const chooserInput = document.getElementById("set-demo-chooser-search");
  const chooserOpen = document.getElementById("set-demo-chooser-open");
  if (demo.demoActive()) wireArtistSearch({
    inputId: "set-demo-chooser-search",
    listId: "set-demo-chooser-results",
    source: (q) => client.searchArtists(q, 8),
    onChoose: (artist) => {
      demoChooserArtist = artist;
      chooserOpen.disabled = false;
    },
  });
  chooserInput?.addEventListener("input", () => {
    if (demoChooserArtist && chooserInput.value.trim().toLowerCase() !== demoChooserArtist.name.toLowerCase()) {
      demoChooserArtist = null;
    }
    chooserOpen.disabled = !chooserInput.value.trim();
  });
  chooserOpen?.addEventListener("click", async () => {
    const name = chooserInput.value.trim();
    if (!name) return;
    chooserOpen.disabled = true;
    try {
      const artist = demoChooserArtist || await client.findArtist(name);
      if (!artist) throw new Error(`Couldn't find ${name} on Spotify.`);
      _artistLookups.set(artist.name.toLowerCase(), Promise.resolve(artist));
      openIntentModal(artist.name, { force: true, chroma: true });
    } catch (e) {
      say(e.message || "Couldn't open that artist.", true);
    } finally {
      chooserOpen.disabled = false;
    }
  });

  document.getElementById("set-demo-save")?.addEventListener("click", () => {
    try {
      demo.setApprovedArtists(demoArtists);
      clearDemoSpotifyCache();
      flash("Demo artists saved.");
    } catch (e) { flash(e.message || "Couldn't save those artists.", true); }
  });
  document.getElementById("set-demo-shuffle")?.addEventListener("click", () => {
    demo.reshuffle();
    clearDemoSpotifyCache();
    flash("Demo assignments shuffled.");
  });

  document.getElementById("go-scrub")?.addEventListener("click", () => renderScrubForm());

  const uriEl = document.getElementById("set-redirect-uri");
  if (uriEl) uriEl.textContent = auth.redirectUri();
  const idInput = document.getElementById("set-client-id");
  if (idInput) idInput.value = auth.getClientId();
  document.getElementById("go-blocked")?.addEventListener("click", () => renderBlocked());

  const lfmInput = document.getElementById("set-lastfm-key");
  if (lfmInput) lfmInput.value = lastfm.getKey();
  const lfmSave = document.getElementById("set-save-lastfm");
  lfmSave?.addEventListener("click", async () => {
    const v = lfmInput.value.trim();
    // Clearing it is a legitimate action, not a failed save.
    if (!v) { lastfm.setKey(""); flash("Last.fm key removed."); return; }
    if (!CLIENT_ID_RE.test(v)) { flash(hexKeyProblem("A Last.fm key", v), true); return; }
    lfmSave.disabled = true;
    lfmSave.textContent = "Checking…";
    const result = await lastfm.checkKey(v);
    lfmSave.disabled = false;
    lfmSave.textContent = "Save key";
    if (result === "invalid") { flash(LASTFM_KEY_REFUSED, true); return; }
    lastfm.setKey(v);
    flash(result === "ok" ? "Last.fm key saved." : "Last.fm key saved. Last.fm couldn't be reached to check it.");
  });

  document.getElementById("set-save-id")?.addEventListener("click", () => {
    const v = (idInput.value || "").trim();
    if (!v) { say("Enter your Client ID first.", true); return; }
    const changed = v !== auth.getClientId();
    auth.setClientId(v);
    say(changed ? "Saved. Reconnect Spotify for it to take effect." : "Saved.");
  });
  document.getElementById("go-pins")?.addEventListener("click", () => renderCrate());
  document.getElementById("go-history")?.addEventListener("click", () => renderHistory());
  document.getElementById("set-refresh")?.addEventListener("click", () => {
    if (!demo.demoActive()) refreshLibrary();
  });
  document.getElementById("set-disconnect")?.addEventListener("click", () => { auth.logout(); render(); });

  const bmc = document.getElementById("set-show-bmc");
  if (bmc) {
    bmc.checked = showBmc();
    bmc.addEventListener("change", () => setShowBmc(bmc.checked));
  }


  document.getElementById("set-test-endpoints")?.addEventListener("click", async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    btn.textContent = "Testing…";
    try {
      await runEndpointTest(document.getElementById("endpoint-test"));
    } finally {
      btn.disabled = false;
      btn.textContent = "Test endpoints";
    }
  });

  document.getElementById("set-reset-pacing")?.addEventListener("click", () => {
    client.resetPacing();
    flash("Pacing cleared. The next dive starts at full speed.");
  });

  document.getElementById("set-export")?.addEventListener("click", async () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const res = await downloadFile(`deepdive-backup-${stamp}.json`,
      JSON.stringify(history.exportData(), null, 2), "application/json");
    say(savedLine(res, "Backup"), !res.ok && !res.cancelled);
    flash(savedLine(res, "Backup"), !res.ok && !res.cancelled);
  });
  wireBackupImport(document.getElementById("set-import-file"), document.getElementById("set-import"), {
    importData: history.importData,
    feedback: (text, error, toast) => importFeedback("set-import-status", text, error, toast),
  });

  document.getElementById("find-playlists")?.addEventListener("click", () => renderPlaylists());
  document.getElementById("set-export-liked")?.addEventListener("click", (ev) => {
    if (!demo.demoActive()) exportLikedSongs(ev.currentTarget, say);
  });
}

function renderHistory() {
  setTitle("DeepDive · History");
  setActiveTab("history");
  const dives = history.listDives();
  const created = history.listCreatedPlaylists();
  const undoable = history.lastUndoable();
  const actions = history.listActions();

  root.innerHTML = `
    <div class="card">
      <h1>History</h1>
      <p class="muted">What DeepDive has done, and how to take it back. Stored in this browser only.</p>

      ${undoable ? `
        <div class="crate-header"><span class="label">Undo</span></div>
        <div class="watchlist-row">
          <span class="watchlist-name">${esc(undoable.label)}</span>
          <div class="watchlist-actions">
            <button class="btn btn-ghost btn-small" id="undo-last">Undo</button>
          </div>
        </div>
        <p class="nav-hint">Removes those tracks from your Liked Songs. Playlists stay: DeepDive won't delete one you may have edited or shared.</p>
      ` : `<p class="empty-note">Nothing to undo.</p>`}

      ${created.length ? `
        <div class="crate-header"><span class="label">Playlists created</span></div>
        ${created.map((p) => `
          <div class="watchlist-row">
            <span class="watchlist-name">
              <span>
                <span style="display:block;">${esc(p.label.replace(/^Created "?|"$/g, ""))}</span>
                <span class="pill-reason">${esc(new Date(p.at).toLocaleDateString())}</span>
              </span>
            </span>
            <div class="watchlist-actions">
              ${p.playlistUrl ? `<a class="btn btn-ghost btn-small" href="${esc(p.playlistUrl)}" data-spotify>Open</a>` : ""}
              <button class="btn btn-ghost btn-small" data-delete-playlist="${esc(p.id)}" data-pid="${esc(p.playlistId)}" data-label="${esc(p.label)}">Remove</button>
            </div>
          </div>`).join("")}
        <p class="nav-hint">Removing takes the playlist out of your Spotify library. Only playlists DeepDive created are listed. One it added to is yours to delete.</p>
      ` : ""}

      <div class="crate-header"><span class="label">Dives</span></div>
      ${dives.length ? dives.map((d) => `
        <div class="watchlist-row">
          <span class="watchlist-name">
            ${d.imageUrl ? `<img src="${esc(d.imageUrl)}" alt="" class="pill-avatar">` : ""}
            <span>
              <span style="display:block;">${esc(d.artistName)}</span>
              <span class="pill-reason">${esc(new Date(d.at).toLocaleDateString())} · ${d.duplicates} dup · ${d.newTracks} new</span>
            </span>
          </span>
          <div class="watchlist-actions">
            <button class="btn btn-ghost btn-small" data-redive="${esc(d.artistName)}" data-artist-id="${esc(d.artistId || "")}">Dive again</button>
          </div>
        </div>`).join("") : `<p class="empty-note">No dives yet.</p>`}
      ${dives.length ? `<div class="actions"><button class="btn btn-ghost btn-small" id="clear-dives">Clear dive history</button></div>` : ""}

      <div class="crate-header"><span class="label">Your data</span></div>
      <p class="nav-hint" style="margin-top:0;">Pins, blocked artists, dive history and settings. The library cache isn't included: it rebuilds itself from Spotify in one read.</p>
      <div class="actions">
        <button class="btn btn-ghost btn-small" id="export-data">Export backup</button>
        <button class="btn btn-ghost btn-small" id="import-data">Import backup</button>
        <p class="backup-status hidden" id="history-import-status"></p>
        <input type="file" id="import-file" accept="application/json,.json" style="display:none;">
      </div>
      <div class="flash hidden" id="history-msg" style="margin-top:14px;"></div>

      <div class="actions"><button class="btn btn-ghost" data-home>Back to search</button></div>
    </div>`;

  root.querySelector("[data-home]")?.addEventListener("click", () => renderHome());
  root.querySelectorAll("[data-redive]").forEach((b) =>
    b.addEventListener("click", () => startSearch(b.dataset.redive, { id: b.dataset.artistId || null })));

  const msg = document.getElementById("history-msg");
  const say = (text, isError) => {
    msg.textContent = text;
    msg.classList.remove("hidden");
    msg.classList.toggle("error", !!isError);
  };

  const undoBtn = document.getElementById("undo-last");
  if (undoBtn) undoBtn.addEventListener("click", async () => {
    if (!await confirmDialog({ title: "Undo this?", body: `${undoable.label}. Those tracks will be removed from your Liked Songs.`, confirmLabel: "Undo", danger: true })) return;
    undoBtn.disabled = true;
    undoBtn.textContent = "Undoing…";
    try {
      await client.unlikeTracks(undoable.trackIds);
      history.markUndone(undoable.id);
      renderHistory();
      flash("Undone.");
    } catch (e) {
      const info = explainError(e);
      say(`${info.headline}. ${info.detail}`, true);
      undoBtn.disabled = false;
      undoBtn.textContent = "Undo";
    }
  });

  root.querySelectorAll("[data-delete-playlist]").forEach((b) => b.addEventListener("click", async () => {
        b.disabled = true;
    b.textContent = "Removing…";
    try {
      await client.deletePlaylist(b.dataset.pid);
      history.markUndone(b.dataset.deletePlaylist);
      renderHistory();
      flash("Playlist removed.");
    } catch (e) {
      const info = explainError(e);
      say(`${info.headline}. ${info.detail}`, true);
      b.disabled = false;
      b.textContent = "Remove";
    }
  }));

  const clearBtn = document.getElementById("clear-dives");
  if (clearBtn) clearBtn.addEventListener("click", async () => {
    if (!await confirmDialog({ title: "Clear dive history?", body: "This can't be undone.", confirmLabel: "Clear", danger: true })) return;
    history.clearDives();
    renderHistory();
  });

  document.getElementById("export-data")?.addEventListener("click", async () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const res = await downloadFile(`deepdive-backup-${stamp}.json`,
      JSON.stringify(history.exportData(), null, 2), "application/json");
    say(savedLine(res, "Backup"), !res.ok && !res.cancelled);
    flash(savedLine(res, "Backup"), !res.ok && !res.cancelled);
  });

  wireBackupImport(document.getElementById("import-file"), document.getElementById("import-data"), {
    importData: history.importData,
    onImported: () => renderHistory(),
    feedback: (text, error, toast) => importFeedback("history-import-status", text, error, toast),
  });
}

// ============================================================
// Crate
// ============================================================
//
// Everyone you've put aside to get to. Built to hold a hundred and stay
// usable, the way a streaming queue does: you read it from the top,
// Up next leads, and search and sort are how you reach the rest.
//
// Stored under the old "watchlist" key — renaming the storage would
// strand everyone's existing crate for the sake of a word.

let _crateQuery = "";
let _crateSort = "order";

const CRATE_SORTS = [
  ["order", "Your order"],
  ["added", "Recently added"],
  ["az", "A–Z"],
  ["undived", "Not dived yet"],
];

/** When each crated artist was last dived, by lower-cased name. */
function divedDates() {
  const out = new Map();
  try {
    for (const d of history.listDives()) {
      const k = (d.artistName || "").trim().toLowerCase();
      if (k && !out.has(k)) out.set(k, d.at || d.date || null);
    }
  } catch (e) { /* history is a nicety here */ }
  return out;
}

function crateSorted(entries, dived) {
  const list = entries.slice();
  const name = (e) => (e.name || "").toLowerCase();
  if (_crateSort === "az") list.sort((a, b) => name(a).localeCompare(name(b)));
  else if (_crateSort === "added") list.sort((a, b) => (b.added_at || "").localeCompare(a.added_at || ""));
  else if (_crateSort === "undived") {
    // Not yet dived first, then the rest in your own order.
    list.sort((a, b) => Number(dived.has(name(a))) - Number(dived.has(name(b))));
  }
  return list;
}

function crateTile(e, dived) {
  const k = (e.name || "").trim().toLowerCase();
  const when = dived.get(k);
  const sub = dived.has(k)
    ? (when ? `dived ${new Date(when).toLocaleDateString(undefined, { month: "short", year: "numeric" })}` : "dived")
    : "not dived yet";
  const star = watchlist.isUpNext(e.name);
  const photo = e.image_url || e.image_url_large;
  return `
    <div class="crate-tile" data-crate="${esc(e.name)}">
      <button class="crate-open" data-search="${esc(e.name)}" data-artist-id="${esc(e.spotify_id || "")}">
        ${photo
          ? `<img src="${esc(photo)}" alt="" loading="lazy" class="crate-art">`
          : `<span class="crate-art crate-art-blank">${esc((e.name || "?").charAt(0).toUpperCase())}</span>`}
        <span class="crate-text">
          <span class="crate-name">${esc(e.name)}</span>
          <span class="crate-sub">${esc(sub)}</span>
        </span>
      </button>
      <span class="crate-actions">
        <button class="star-btn${star ? " on" : ""}" data-star="${esc(e.name)}"
          aria-pressed="${star}" aria-label="${star ? "Remove from" : "Add to"} Up next" title="Up next">${STAR_SVG}</button>
        <button class="crate-btn" data-top="${esc(e.name)}" aria-label="Move ${esc(e.name)} to the top" title="Move to the top">&uarr;</button>
        <button class="crate-btn" data-crate-rm="${esc(e.id)}" data-name="${esc(e.name)}" aria-label="Take ${esc(e.name)} out of the crate" title="Take out">&times;</button>
      </span>
    </div>`;
}

let _demoCrateEntries = null;
let _demoCrateUpNext = null;

function renderCrate() {
  setTitle("DeepDive · Crate");
  setActiveTab("dives");
  const all = (demo.demoActive() && _demoCrateEntries) || watchlist.crateInOrder();
  const upNext = (demo.demoActive() && _demoCrateUpNext) || watchlist.listUpNext();

  root.innerHTML = `
    <div class="row-head"><h2>Crate</h2><span class="qual">${all.length} artist${all.length === 1 ? "" : "s"}</span></div>
    ${all.length ? `
      <p class="nav-hint" style="margin-top:0;">Everyone you've put aside to get to. Star someone to put them on Up next, which is what Home shows.</p>
      <div class="crate-tools">
        <input type="search" id="crate-search" placeholder="Search your crate" autocomplete="off" spellcheck="false" value="${esc(_crateQuery)}">
        <select id="crate-sort" class="sort-select" aria-label="Sort the crate">
          ${CRATE_SORTS.map(([v, l]) => `<option value="${v}"${v === _crateSort ? " selected" : ""}>${l}</option>`).join("")}
        </select>
      </div>
      <div class="actions crate-sampler-actions">
        <button class="btn btn-ghost btn-small" id="crate-sampler">Sampler from your crate</button>
      </div>
      <div id="crate-body"></div>`
      : `<p class="empty-note">Your crate is empty. Add an artist from the search box or a tile's menu.</p>`}
    <div class="actions"><button class="btn btn-ghost" data-tab="dives">Back</button></div>`;

  if (!all.length) return;

  const body = document.getElementById("crate-body");
  const paint = () => {
    const dived = divedDates();
    const q = _crateQuery.trim().toLowerCase();
    const match = (e) => !q || (e.name || "").toLowerCase().includes(q);
    const queued = new Set(upNext.map((e) => e.name));
    // While searching, one flat list is easier to scan than two.
    const head = q ? [] : upNext.filter(match);
    const rest = crateSorted(all.filter((e) => match(e) && (q || !queued.has(e.name))), dived);
    body.innerHTML = `
      ${head.length ? `
        <div class="crate-section"><span class="label">Up next</span></div>
        <div class="crate-grid">${head.map((e) => crateTile(e, dived)).join("")}</div>` : ""}
      ${rest.length ? `
        ${head.length ? `<div class="crate-section"><span class="label">Everyone else</span></div>` : ""}
        <div class="crate-grid">${rest.map((e) => crateTile(e, dived)).join("")}</div>`
        : (q ? `<p class="empty-note">No one in your crate matches that.</p>` : "")}`;
  };
  paint();

  // Repaint only the list: re-rendering the page rebuilt the search box
  // and lost focus, which on a phone closes the keyboard every letter.
  const search = document.getElementById("crate-search");
  search.addEventListener("input", () => { _crateQuery = search.value; paint(); });
  document.getElementById("crate-sort").addEventListener("change", (e) => { _crateSort = e.target.value; paint(); });

  // One listener on the list rather than one per tile, since the list
  // repaints on every keystroke.
  body.addEventListener("click", (ev) => {
    const star = ev.target.closest("[data-star]");
    const top = ev.target.closest("[data-top]");
    const rm = ev.target.closest("[data-crate-rm]");
    const open = ev.target.closest("[data-search]");
    if (star) {
      const n = star.dataset.star;
      const on = !watchlist.isUpNext(n);
      watchlist.setUpNext(n, on);
      flash(on ? `${n} is up next.` : `${n} is off Up next.`);
      renderCrate();
    } else if (top) {
      watchlist.moveToTop(top.dataset.top);
      flash(`${top.dataset.top} moved to the top.`);
      renderCrate();
    } else if (rm) {
      watchlist.remove(rm.dataset.crateRm);
      flash(`${rm.dataset.name} is out of your crate.`);
      renderCrate();
    } else if (open) {
      startSearch(open.dataset.search, { id: open.dataset.artistId || null });
    }
  });

  document.getElementById("crate-sampler")?.addEventListener("click", () => crateSampler(all));
}

/**
 * A sampler drawn from the crate rather than from artists you've barely
 * played: a few songs each from people you've put aside, which is a
 * quick way to decide who to get to first.
 */
async function crateSampler(entries) {
  // A random handful, not always the top of the crate — otherwise the
  // same dozen would come back every time and the rest never would.
  const pool = insights.seededPick(entries, SAMPLER_MAX_ARTISTS, Date.now() >>> 0);
  const artists = [];
  for (const e of pool) {
    let id = e.spotify_id;
    // Artists added by name alone have no id yet; one lookup each finds it.
    if (!id) {
      try {
        const found = await client.findArtist(e.name);
        if (found) {
          id = found.id;
          watchlist.setDetails(e.id, found.id, found.image_url);
        }
      } catch (err) { /* skip them rather than stop */ }
    }
    if (id) artists.push({ id, name: e.name, image_url: e.image_url, image_url_large: e.image_url_large });
  }
  if (artists.length < 2) {
    flash("Not enough of your crate is on Spotify for a sampler.", true);
    return;
  }
  runSampler(artists);
}


const STAR_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="12 2.5 15.1 8.8 22 9.8 17 14.7 18.2 21.6 12 18.3 5.8 21.6 7 14.7 2 9.8 8.9 8.8 12 2.5"/></svg>`;

/**
 * Artists you've told DeepDive to leave alone.
 *
 * Lived beside the pins until the crate got its own screen. Blocking is
 * a setting — it changes what the app does, not what you're listening
 * to — so it moved to Settings.
 */
function renderBlocked() {
  setTitle("DeepDive · Blocked artists");
  setActiveTab("settings");
  const blocked = watchlist.listBlocked();
  root.innerHTML = `
    <div class="card">
      <h1>Blocked artists</h1>
      <p class="muted">Blocked artists never appear in suggestions or mixes, depending on what you tick.</p>
            <p class="nav-hint" style="margin-top:0;">Blocking is per feature. You might not want to dive an artist and still want their songs in a mix.</p>
      ${blocked.length ? blocked.map((b) => {
        const sc = watchlist.blockScopes(b.name);
        return `
        <div class="watchlist-row">
          <span class="watchlist-name">${esc(b.name)}</span>
          <div class="watchlist-actions">
            <label class="block-scope"><input type="checkbox" data-scope="dives" data-nm="${esc(b.name)}"${sc.includes("dives") ? " checked" : ""}> Dives</label>
            <label class="block-scope"><input type="checkbox" data-scope="mixes" data-nm="${esc(b.name)}"${sc.includes("mixes") ? " checked" : ""}> Mixes</label>
            <button class="btn btn-ghost btn-small" data-unblock="${esc(b.name)}">Allow again</button>
          </div>
        </div>`; }).join("") : `<p class="empty-note">Nothing blocked. Use the &minus; button on any artist tile to stop suggesting them.</p>`}

      <div class="actions"><button class="btn btn-ghost" data-tab="settings">Back to settings</button></div>
    </div>`;

  root.querySelectorAll("[data-scope]").forEach((c) => c.addEventListener("change", () => {
    watchlist.setBlockScope(c.dataset.nm, c.dataset.scope, c.checked);
    const left = watchlist.blockScopes(c.dataset.nm);
    if (!left.length) { flash(`${c.dataset.nm} is no longer blocked.`); renderBlocked(); }
  }));

  root.querySelectorAll("[data-unblock]").forEach((b) => b.addEventListener("click", () => {
    watchlist.unblock(b.dataset.unblock);
    renderBlocked();
  }));
}

// ============================================================
// Boot
// ============================================================
// ---------------------------------------------------------------------
// Landing page
// ---------------------------------------------------------------------
// Arriving cold, the first thing DeepDive used to ask for was a Spotify
// Client ID — a credential, with numbered instructions, before saying
// what any of it was for. This explains the thing first and asks second.

const LANDING_SEEN_KEY = "deepdive_seen_landing";

function landingSeen() {
  try { return localStorage.getItem(LANDING_SEEN_KEY) === "1"; } catch (e) { return false; }
}
function markLandingSeen() {
  try { localStorage.setItem(LANDING_SEEN_KEY, "1"); } catch (e) {}
}

/**
 * The first screen anyone sees. It says what DeepDive is in the landing
 * page's words, and what setting it up takes, including Premium:
 * Spotify only lets an app in development mode run for an owner who
 * pays, which was the one thing the old setup never mentioned.
 */
function renderLanding() {
  setTitle("DeepDive");
  setOnboarding(true);
  root.innerHTML = `
    <div class="onboard onboard-welcome">
      <h1 class="onboard-hero">Hear it all.</h1>
      <p class="onboard-lede">DeepDive reads your library, finds the tracks missing from it, and puts them in a playlist.</p>
      <div class="onboard-process">
        <p>Setting up takes about two minutes. You make a free app on Spotify's developer site, paste its Client ID here, and sign in with your Spotify account, which has to be <strong>Premium</strong>: Spotify only runs apps like this for Premium accounts.</p>
        <p>A free Last.fm key is optional. It turns on Dips, Multi-Dips, recommendations and genre mixes, and you can add it later.</p>
      </div>
      <div class="onboard-actions onboard-actions-center">
        <button class="btn btn-primary" id="landing-start">Get started</button>
      </div>
      <p class="onboard-hint"><a href="${auth.isNativeShell() ? SITE_URL : "../"}" target="_blank" rel="noopener">See what DeepDive does</a></p>
      ${restoreBlockHtml()}
    </div>`;
  document.getElementById("landing-start").addEventListener("click", () => { markLandingSeen(); renderSetup(); });
  wireRestore();
}

// ---- demo screens ----
// The artist list is the safety boundary: every name shown in demo mode
// comes from it. Names are resolved live through the connected Spotify
// account so marketing shots get real photography, albums and tracks;
// the resolved data stays in memory for this session only.
const _demoArtistData = new Map();
const _demoTrackData = new Map();

function clearDemoSpotifyCache() {
  _demoArtistData.clear();
  _demoTrackData.clear();
}

async function demoResolveArtist(name) {
  const key = String(name || "").trim().toLowerCase();
  if (!key) return null;
  if (!_demoArtistData.has(key)) {
    const approved = demo.approvedArtist(name);
    // Fetch the chosen Spotify identity rather than trusting the thumbnail
    // saved with the whitelist. Besides preventing same-name mismatches,
    // this gives full-size current artwork to the results hero.
    const p = (approved && approved.id
      ? client.get(`artists/${approved.id}`).then(normaliseArtist)
      : client.findArtist(name)).then((a) => {
      if (!a) throw new Error(`Spotify couldn't find ${name}.`);
      _artistLookups.set(key, Promise.resolve(a));
      return a;
    });
    p.catch(() => _demoArtistData.delete(key));
    _demoArtistData.set(key, p);
  }
  return _demoArtistData.get(key);
}

async function demoTracksFor(artist, limit = 10) {
  if (!artist) return [];
  const key = artist.id || artist.name.toLowerCase();
  if (!_demoTrackData.has(key)) {
    const p = client.get("search", {
      q: `artist:"${artist.name.replace(/"/g, "")}"`, type: "track", limit: Math.min(10, limit),
    }).then((r) => ((r.tracks && r.tracks.items) || [])
      .filter((t) =>
        (t.artists || []).some((a) => a.id === artist.id || a.name.toLowerCase() === artist.name.toLowerCase()))
      .map((t) => {
        // Spotify's search endpoint returns album.images[], while the real
        // catalogue path normalises that to album.image_url for trackRow().
        // Demo results use the same renderer, so give search tracks the same
        // album shape instead of falling through to the music-note placeholder.
        const album = t.album || {};
        const images = album.images || [];
        const imageUrl = album.image_url || (images.length
          ? (images.length >= 2 ? images[1].url : images[0].url)
          : null);
        return { ...t, album: { ...album, image_url: imageUrl } };
      }));
    p.catch(() => _demoTrackData.delete(key));
    _demoTrackData.set(key, p);
  }
  return (await _demoTrackData.get(key)).slice(0, limit);
}

async function demoArtistsFor(section, count) {
  const names = demo.namesFor(section, count);
  const settled = await Promise.allSettled(names.map(demoResolveArtist));
  return settled.filter((r) => r.status === "fulfilled" && r.value).map((r) => r.value);
}

async function demoGroupsFor(section, count, trackCount = 3) {
  const artists = await demoArtistsFor(section, count);
  return Promise.all(artists.map(async (artist) => ({ artist, tracks: await demoTracksFor(artist, trackCount) })));
}

async function renderDemoChooser(artistName = null) {
  renderDemoLoading("Opening the staged artist chooser…");
  try {
    const artist = artistName
      ? await demoResolveArtist(artistName)
      : (await demoArtistsFor("chooser", 1))[0];
    if (!artist) throw new Error("Spotify couldn't resolve that approved artist.");

    // Seed the normal chooser's lookup cache, then render the staged Home
    // behind it so the screenshot is entirely whitelist-safe.
    _artistLookups.set(artist.name.toLowerCase(), Promise.resolve(artist));
    await renderDemoHome();
    const input = document.getElementById("artist-input");
    if (input) input.value = artist.name;
    openIntentModal(artist.name);
  } catch (e) { return renderDemoError(e); }
}

async function renderDemoDiveProgress(artistName = null) {
  renderDemoLoading("Opening a staged dive…");
  try {
    const artist = artistName
      ? await demoResolveArtist(artistName)
      : (await demoArtistsFor("dive-progress", 1))[0];
    if (!artist) throw new Error("Spotify couldn't resolve that approved artist.");
    await renderDemoHome();
    showDiveScreen(`Diving into ${artist.name}…`, null);
    const photo = artist.image_url_large || artist.image_url;
    if (photo) addDiveImage(photo);
    updateDiveScreen(48, `Reading ${artist.name}'s releases…`);
  } catch (e) { return renderDemoError(e); }
}

async function renderDemoResults(artistName = null) {
  renderDemoLoading("Building a staged dive…");
  try {
    const artist = artistName
      ? await demoResolveArtist(artistName)
      : (await demoArtistsFor("results", 1))[0];
    if (!artist) throw new Error("Spotify couldn't resolve that approved artist.");
    const tracks = await demoTracksFor(artist, 10);
    const photo = artist.image_url_large || artist.image_url;
    if (photo) await preloadPhoto(photo);
    return await renderResults(demo.resultsFrom(artist, tracks));
  } catch (e) { return renderDemoError(e); }
}

async function demoSearchArtists(query, limit = 6) {
  const names = demo.searchNames(query, limit);
  const settled = await Promise.allSettled(names.map(demoResolveArtist));
  return settled.filter((r) => r.status === "fulfilled" && r.value).map((r) => r.value);
}

function renderDemoLoading(label = "Loading approved artists…") {
  root.innerHTML = `<div class="card"><h1>Demo mode</h1><p class="muted">${esc(label)}</p></div>`;
}

function renderDemoError(e) {
  root.innerHTML = `<div class="card"><h1>Demo mode couldn't load</h1><p class="muted">${esc(e && e.message ? e.message : String(e))}</p><div class="actions"><button class="btn btn-ghost" data-tab="settings">Demo settings</button></div></div>`;
}

async function renderDemo(screen) {
  if (screen === "index") return renderDemoIndex();
  if (screen === "settings") return renderSettings();
  renderDemoLoading();
  try {
    if (screen === "results") {
      return await renderDemoResults();
    }
    if (screen === "scan") {
      const groups = await demoGroupsFor("scan", 4, 5);
      return await renderScrubResults(demo.scanFrom(groups));
    }
    if (screen === "sampler") {
      const groups = await demoGroupsFor("sampler", 6, 2);
      const card = demo.samplerFrom(groups);
      _cards = _cards.filter((c) => c.id !== "sampler").concat(card);
      await renderDemoHome();
      return openCardModal(card);
    }
    if (screen === "chooser") return await renderDemoChooser();
    if (screen === "dive") return await renderDemoDiveProgress();
    if (screen === "crate") {
      const artists = await demoArtistsFor("crate", 9);
      const entries = artists.map((a, i) => ({
        id: a.id, name: a.name, image_url: a.image_url, image_url_large: a.image_url_large,
        added_at: new Date(Date.now() - i * 86400000).toISOString(),
      }));
      _demoCrateEntries = entries;
      _demoCrateUpNext = entries.slice(0, 3);
      return await renderCrate();
    }
    if (screen === "multidip") {
      const artists = await demoArtistsFor("multidip", 4);
      _showBill = artists.map((a, i) => ({ ...a, emphasis: i === artists.length - 1 ? "more" : (i === 0 ? "less" : ""), songs: i === 1 ? 5 : 0 }));
      return await renderShow();
    }
    if (screen === "mixes") return await renderDemoMixes();
    return await renderDemoHome();
  } catch (e) { return await renderDemoError(e); }
}

async function renderDemoMixes() {
  const groups = await demoGroupsFor("mixes", 9, 4);
  // The `tracks` helper below already guards a short list, but the
  // card titles read groups[0].artist.name directly, so an empty one
  // threw before anything rendered. renderDemoChooser has handled this
  // since it was written; this is the same check, said the same way.
  if (!groups.length) throw new Error("Spotify couldn't resolve any approved artists for the mixes screen.");
  _samplerPool = groups.map((g) => g.artist);
  root.innerHTML = `<div id="demo-featured"></div><div id="demo-mix-ideas"></div>`;
  const tracks = (i) => groups[i] ? groups[i].tracks : [];
  _cards = [
    { id: "demo-feature-similar", title: `If you like ${groups[0].artist.name}`, subtitle: "similar artists already in your library", tracks: tracks(0).concat(tracks(1)) },
    { id: "demo-feature-year", title: "Your 2024", subtitle: "what you added that year", tracks: tracks(2) },
    { id: "demo-feature-albums", title: "Albums that landed", subtitle: "records you liked three or more from", tracks: tracks(3).concat(tracks(4)) },
  ].map((c) => ({ ...c, count: c.tracks.length }));
  const featured = document.getElementById("demo-featured");
  featured._cardLimit = 4;
  featured._cardHead = `<div class="row-head"><h2>Recommended</h2><span class="qual">from across your mixes</span></div>`;
  renderCardRow(featured);
  _cards = [
    { id: "demo-idea-2023", title: "Released in 2023", subtitle: "whenever you got to it", tracks: tracks(3) },
    { id: "demo-idea-late", title: "Took your time", subtitle: "found more than a decade after release", tracks: tracks(4) },
    { id: "demo-idea-random", title: "Surprise me", subtitle: "50 at random from your library", tracks: tracks(5).concat(tracks(6)) },
    { id: "demo-idea-2024", title: "Your 2024", subtitle: "what you added that year", tracks: tracks(6) },
    { id: "demo-idea-first", title: "Your first 50", subtitle: "the earliest things you liked", tracks: tracks(7) },
    { id: "demo-idea-albums", title: "Albums that landed", subtitle: "records you liked three or more from", tracks: tracks(7).concat(tracks(8)) },
    { id: "demo-idea-2021", title: "Your 2021", subtitle: "what you added that year", tracks: tracks(8) },
    { id: "demo-idea-regulars", title: "Your regulars", subtitle: "a few each from the artists you like most", tracks: tracks(0).concat(tracks(2)) },
  ].map((c) => ({ ...c, count: c.tracks.length }));
  const ideas = document.getElementById("demo-mix-ideas");
  ideas._cardLimit = 0;
  ideas._cardHead = `<div class="row-head"><h2>Mix ideas</h2><span class="qual">dates, artists and albums</span></div>`;
  renderCardRow(ideas);
  setActiveTab("mixes");
}

async function renderDemoHome() {
  await renderHome();
  const pins = await demoArtistsFor("home-pins", 3);
  const suggestions = await demoArtistsFor("home-suggestions", 6);
  const el = document.getElementById("suggestions-row");
  if (el) renderSuggestionRow(el, demo.pinsFrom(pins), demo.suggestionsFrom(suggestions));

  const groups = await demoGroupsFor("home-mixes", 4, 2);
  _samplerPool = groups.map((g) => g.artist);
  _cards = [
    { id: "demo-home-random", title: "Surprise me", subtitle: "50 at random from your library", tracks: groups.flatMap((g) => g.tracks) },
    { id: "demo-home-year", title: "Your 2024", subtitle: "what you added that year", tracks: groups[1]?.tracks || [] },
    { id: "demo-home-albums", title: "Albums that landed", subtitle: "records you liked three or more from", tracks: (groups[2]?.tracks || []).concat(groups[3]?.tracks || []) },
  ].map((c) => ({ ...c, count: c.tracks.length }));
  const mixes = document.getElementById("home-mixes");
  if (mixes) {
    mixes._cardLimit = columnsAtWidth();
    mixes._cardHead = sectionHead("Mixes", "made from what you've saved", "mixes", "All mixes");
    renderCardRow(mixes);
  }
}

async function renderDemoDives() {
  await renderDives();
  const pins = await demoArtistsFor("dives-pins", 3);
  const suggestions = await demoArtistsFor("dives-suggestions", 9);
  const el = document.getElementById("suggestions-row");
  if (el) renderSuggestionRow(el, demo.pinsFrom(pins), demo.suggestionsFrom(suggestions));
}

function renderDemoIndex() {
  setTitle("DeepDive · Demo");
  root.innerHTML = `
    <div class="card">
      <h1>Demo screens</h1>
      <p class="muted">Only artists in your demo whitelist can appear. Their photography, albums and tracks are resolved live through your connected Spotify account.</p>
      <div class="tile-grid" style="margin-top:18px;">
        ${demo.DEMO_SCREENS.map(([id, name, desc]) => `
          <button class="tile" data-demo="${esc(id)}">
            <span class="tile-art-fallback">${esc(name.charAt(0))}</span>
            <span class="tile-text">
              <span class="tile-title">${esc(name)}</span>
              <span class="tile-sub">${esc(desc)}</span>
            </span>
          </button>`).join("")}
      </div>
      <div class="actions">
        <button class="btn btn-ghost" id="demo-exit">Leave demo mode</button>
      </div>
    </div>`;
  root.querySelectorAll("[data-demo]").forEach((b) =>
    b.addEventListener("click", () => renderDemo(b.dataset.demo)));
  document.getElementById("demo-exit").addEventListener("click", () => {
    demo.exitDemo();
    render();
  });
}

async function render() {
  // Demo mode owns its routing before onboarding. It still uses the
  // connected Spotify token to resolve the approved artist whitelist;
  // keeping the route here prevents the normal library from painting
  // first and leaking into a screenshot.
  const screen = demo.demoScreen();
  if (screen) return renderDemo(screen);

  // Explain before asking. Only on a genuinely first visit — once the
  // landing page has been seen, going straight to setup is the faster
  // path for someone returning to finish the job.
  if (!auth.getClientId() && !landingSeen()) return renderLanding();
  if (!auth.getClientId()) return renderSetupResume();
  if (!auth.isLoggedIn()) return renderConnectResume();
  return renderHome();
}

let _diveResumePromptShown = false;

async function offerDiveResume() {
  if (_diveResumePromptShown || demo.demoActive() || !auth.isLoggedIn()) return;
  const saved = await appStore.get(DIVE_CHECKPOINT_KEY);
  if (!saved?.artist_name || !saved?.catalog?.completed_album_ids?.length) return;
  _diveResumePromptShown = true;
  const releases = saved.catalog.completed_album_ids.length;
  const keepGoing = await confirmDialog({
    title: `Continue ${saved.artist_name}?`,
    body: `Saved after ${releases} release${releases === 1 ? "" : "s"}.`,
    confirmLabel: "Continue dive",
    cancelLabel: "Discard",
    dismissible: false,
  });
  if (!keepGoing) {
    await appStore.set(DIVE_CHECKPOINT_KEY, null);
    return;
  }
  if (blockedByRateLimit()) return;
  runSearchWithOptions(saved.artist_name, saved.options || {});
}

// ---- support link visibility ----
// Some people would rather not see a donate prompt every time they open
// the app. It costs nothing to let them turn it off, and a support link
// that can't be dismissed is worse than one that can.
// The build tag reads well and has settled several "is this deployed
// yet?" questions, but it is developer furniture. Off unless asked for.
/**
 * What a bug report needs and nothing more.
 *
 * No Client ID and no Last.fm key: both identify a person's own Spotify
 * app, and a diagnostic blob gets pasted into public issues. Whether
 * they are set is the part that matters for diagnosis.
 */
const BUILD_TAG_KEY = "deepdive_show_build";
function showBuildTag() {
  try { return localStorage.getItem(BUILD_TAG_KEY) === "1"; } catch (e) { return false; }
}
function setShowBuildTag(on) {
  try { localStorage.setItem(BUILD_TAG_KEY, on ? "1" : "0"); } catch (e) {}
}
function applyBuildTagVisibility() {
  const el = document.getElementById("build-tag");
  if (el) el.textContent = showBuildTag() ? BUILD : "";
}

/**
 * Plain-language name for where data is sitting.
 *
 * `kind()` reports "unknown" until something has been read or written,
 * so this nudges the store into answering before asking.
 */
async function storageKindLabel() {
  try {
    if (appStore.kind() === "unknown") await appStore.get("deepdive_kind_probe");
    return appStore.kind() === "memory" ? "Blocked" : "Working";
  } catch (e) {
    return "Unknown";
  }
}

async function diagnosticInfo() {
  const lines = [
    `DeepDive ${BUILD}`,
    `URL: ${location.origin}${location.pathname}`,
    `Browser: ${navigator.userAgent}`,
    `Language: ${navigator.language}`,
    `Client ID: ${auth.getClientId() ? "set" : "not set"}`,
    `Last.fm key: ${lastfm.hasKey() ? "set" : "not set"}`,
    `Connected: ${auth.isLoggedIn() ? "yes" : "no"}`,
  ];
  try {
    const until = limitedUntil();
    lines.push(`Rate limit: ${until ? `until ${new Date(until).toISOString()}` : "none recorded"}`);
  } catch (e) { /* best effort */ }
  lines.push(`Storage: ${appStore.kind()}`);
  try {
    const cached = await libraryCache.peek();
    lines.push(`Library cache: ${cached && cached.length ? `${cached.length} tracks` : "empty"}`);
  } catch (e) {
    lines.push("Library cache: unreadable");
  }
  return lines.join("\n");
}


/**
 * Features that work but aren't finished enough to hand someone.
 *
 * Joseph's call, 23 Oct. The whole-library duplicate scan is the one
 * feature Spotify's quota could never reliably pay for: one request
 * per release across every liked artist, against a budget counted per
 * developer account and never reported. 2.9.127 made it affordable in
 * instalments, which is the best the API allows, and that still isn't
 * something to put in front of a stranger.
 *
 * So it is off by default rather than gone. Nothing is deleted —
 * runFullScrub, the budget, the checkpoint and their tests all stay —
 * because the rule that killed it is Spotify's and could change, and
 * because the matching it shares with dives is the heart of the app.
 *
 * Dives are unaffected either way: runSearch does its own ISRC
 * duplicate detection per artist, which is what DeepDive was built
 * for. What hides is only the sweep-everything mode.
 */
const INCOMPLETE_KEY = "deepdive_show_incomplete";
export function showIncomplete() {
  try { return localStorage.getItem(INCOMPLETE_KEY) === "1"; } catch (e) { return false; }
}
function setShowIncomplete(on) {
  try { localStorage.setItem(INCOMPLETE_KEY, on ? "1" : "0"); } catch (e) {}
}

const BMC_KEY = "deepdive_show_bmc";
function showBmc() {
  try { return localStorage.getItem(BMC_KEY) !== "0"; } catch (e) { return true; }
}
function setShowBmc(on) {
  try { localStorage.setItem(BMC_KEY, on ? "1" : "0"); } catch (e) {}
  // Apply immediately rather than waiting for a re-render: the toggle
  // is in Settings and the link is visible in the top bar behind it.
  //
  // There was a second line here toggling `.bmc-row`, a support-link
  // row the top-bar button replaced. No markup has carried that class
  // for a long time, so the query matched nothing every time it ran —
  // and because its CSS was still in the sheet, nothing looked wrong.
  document.getElementById("coffee-link")?.classList.toggle("hidden", !on);
}

// ---- inline settings in the nav drawer ----
// Configuration used to be a separate page, which meant leaving whatever
// you were doing to change one field. It lives in the drawer now,
// alongside the theme controls, so settings are all in one place.

// ---- bottom tab bar ----
// Mirrors the drawer's destinations for phones, where reaching a
// hamburger at the top of the screen is the worst place to put
// navigation. Marks the current section so the app says where you are.
let _currentTab = "home";

function setActiveTab(name) {
  _currentTab = name;
  setOnboarding(false);
  // Two sets of navigation share one active state: the bottom tab bar
  // on mobile and the top-bar links on desktop. Only one is visible at
  // a time, but both are always in the DOM.
  document.querySelectorAll(".tab, .topnav-btn").forEach((t) =>
    t.classList.toggle("active", t.dataset.tab === name));
  moveTabSelection();
}

/**
 * Put the sliding selection pill under the active tab.
 *
 * The pill is one element moved with a transform rather than a
 * background on each tab, so it travels between tabs instead of
 * blinking from one to the next (DESIGN.md 14.1).
 *
 * Measured rather than computed from a tab count: the bar is an
 * auto-flow grid, so the browser already knows each tab's width and
 * duplicating that arithmetic here would be a second copy of the rule
 * to drift. Reads are clamped to one frame to keep this off the click
 * path.
 */
let _tabMoveQueued = false;
function moveTabSelection() {
  if (_tabMoveQueued) return;
  _tabMoveQueued = true;
  requestAnimationFrame(() => {
    _tabMoveQueued = false;
    const bar = document.getElementById("tabbar");
    if (!bar) return;
    const active = bar.querySelector(".tab.active");
    // Some screens aren't one of the four destinations — the library
    // scan and the history list both set a tab name no tab carries. The
    // pill would otherwise sit under whichever section was selected
    // last, pointing at a screen you aren't on, so it goes away.
    if (!active) { bar.classList.remove("has-selection"); return; }
    // Hidden on desktop, and display:none gives every child zero width.
    // Parking the pill at zero would animate it to the left edge the
    // next time the bar appears, so leave the last known position.
    if (!active.offsetWidth) return;
    // Rects, not offsetLeft: that is measured from the offsetParent's
    // border box in some engines and its padding box in others, and
    // this bar has a border. Subtracting two rects has no such
    // ambiguity. The 8px is the bar's padding, which is where the
    // pill's own `left` already puts it — change one and change all
    // three, or the selection sits off-centre.
    const barBox = bar.getBoundingClientRect();
    document.documentElement.style?.setProperty("--tabbar-height", `${barBox.height}px`);
    const tabBox = active.getBoundingClientRect();
    bar.style.setProperty("--tab-w", `${tabBox.width}px`);
    bar.style.setProperty("--tab-x", `${tabBox.left - barBox.left - 8}px`);
    bar.classList.add("has-selection");
  });
}

// Rotating the phone or resizing re-divides the pill, so the selection
// has to be re-measured. Not debounced beyond the rAF gate above:
// resize fires in bursts and each one collapses into the same frame.
window.addEventListener("resize", moveTabSelection);

// A cover that won't load becomes the note tile rather than a broken
// image. Joseph's 2.9.157 screenshots had a broken icon on every
// playlist: the app's CSP blocked uploaded covers on *.spotifycdn.com.
// Capture phase, because error events don't bubble.
const ART_FALLBACK = `<span class="track-art-fallback"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg></span>`;
document.addEventListener("error", (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || !img.classList.contains("track-art")) return;
  console.warn("[DeepDive] cover didn't load", img.currentSrc || img.src);
  img.outerHTML = ART_FALLBACK;
}, true);

(function initTabs() {
  document.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-tab]");
    if (!tab) return;
    if (_libraryRead && !_libraryRead.controller.signal.aborted) return;
    const name = tab.dataset.tab;
    setActiveTab(name);
    if (demo.demoActive()) {
      if (name === "home") return renderDemo("home");
      if (name === "dives") return renderDemoDives();
      if (name === "mixes") return renderDemo("mixes");
      if (name === "settings") return renderDemo("settings");
    }
    if (name === "home") return renderHome();
    if (name === "dives") return renderDives();
    if (name === "mixes") return renderMixes();
    if (name === "settings") return renderSettings();
  });
})();

function applyBmcVisibility() {
  document.getElementById("coffee-link")?.classList.toggle("hidden", !showBmc());
}

(function initSpotifyLinks() {
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-spotify]");
    if (!a) return;
    e.preventDefault();
    openInSpotify(a.getAttribute("href"));
  });
})();


// Register the service worker. Android needs one registered before it
// will create a real installed app rather than a bookmark shortcut;
// offline resilience is the secondary benefit.
//
// Non-blocking and failure-tolerant: the app must behave identically if
// registration is unavailable, which it is on unsupported browsers and
// in some privacy configurations.
function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch((e) => {
      console.warn("[DeepDive] service worker registration failed:", e && e.message);
    });
  });
}

/**
 * In a native build, the OAuth callback arrives as an event rather
 * than a navigation.
 *
 * Listen to the plugin's own event and recover a cold-start intent.
 * Startup consumes anything delivered before boot completes. Later
 * callbacks wait for startup so two render paths cannot race sign-in.
 */
let completeNativeBoot;
const nativeBootReady = new Promise((resolve) => { completeNativeBoot = resolve; });
async function listenForNativeCallback() {
  if (!auth.isNativeShell()) return;
  try {
    await watchNativeCallbacks((url) => {
      if (!auth.acceptNativeCallback(url)) return;
      nativeBootReady.then(async () => {
        const res = await auth.handleRedirectCallback();
        if (res && res.ok) await renderHome();
        else if (res && res.error) renderConnect(res.error);
      }).catch(() => renderConnect("connect_failed"));
    });
  } catch (e) {
    // A native shell without the event API is a broken build, not a
    // broken browser. Say so where it will be read rather than failing
    // silently into a sign-in that never completes.
    console.error("[DeepDive] native callback listener unavailable:", e && e.message);
  }
}

/**
 * Make external links work inside a native shell.
 *
 * `target="_blank"` is how every outbound link here is written, which
 * is correct on the web and does nothing in a Tauri webview: there is
 * no tab to open. So the links that matter most to a new user — the
 * Spotify dashboard, where the Client ID comes from, and the Last.fm
 * key page — are dead exactly where onboarding depends on them.
 * SECURITY-BASELINE.md Part 6 also requires external links to leave
 * the app window rather than navigate it.
 *
 * Delegated from the document rather than bound per link, because the
 * screens are re-rendered wholesale and any handler attached to an
 * anchor would be thrown away with it.
 */
function interceptExternalLinks() {
  if (!auth.isNativeShell()) return;
  document.addEventListener("click", (e) => {
    const a = e.target && e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    // Spotify links have their own handler, also delegated from the
    // document. preventDefault there does not stop this listener —
    // both are on the same node — so without this guard one tap would
    // open the link twice.
    if (a.hasAttribute("data-spotify")) return;
    const href = a.getAttribute("href") || "";
    if (!/^https?:\/\//i.test(href)) return;
    e.preventDefault();
    // openNativeUrl, not window.__TAURI__.opener: withGlobalTauri
    // exposes core.invoke and event.listen but does not expose the
    // opener plugin's own API, so the plugin command is invoked
    // directly. Established on a device during the Android work.
    openNativeUrl(href).catch((err) => {
      // Navigating the webview would strand the user in a page with
      // no way back to the app, so this fails quietly rather than
      // falling back to navigation.
      console.error("[DeepDive] couldn't open an external link:", err && err.message);
    });
  });
}

async function boot() {
  interceptExternalLinks();
  await listenForNativeCallback();
  // Put the build on screen before anything else can fail, so a stale
  // cached bundle is visible rather than inferred.
  applyBuildTagVisibility();

  // A remembered pause is an upper bound from a Retry-After, and it
  // blocks the requests that would disprove it. Check once on startup so
  // it can't outlive the real limit.
  try { await verifyRateLimit(); } catch (e) {}
  registerServiceWorker();
  applyBmcVisibility();
  autoCheckUpdates(() => {
    const hint = document.getElementById("update-hint");
    if (hint) { hint.hidden = false; hint.onclick = () => {
      renderSettings(); document.getElementById("settings-updates")?.scrollIntoView({ block: "start" });
    }; }
  });
  // Handle a PKCE redirect coming back from Spotify.
  const cb = await auth.handleRedirectCallback();
  if (cb.ok === false) {
    // Said on the connect step itself, where the retry is, rather than
    // in a flash that disappears.
    return renderConnect(cb.error);
  }
  if (cb.ok === true) {
    flash("Connected to Spotify.");
    await renderHome();
    return offerDiveResume();
  }
  await render();
  await offerDiveResume();
}

boot().finally(completeNativeBoot);
