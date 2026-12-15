# Changelog

> Entries before 2.9.133 for the 2.x rewrite were never backfilled. That
> record lives in the git log and `ROADMAP.md`'s "Shipped since".

## 2.9.159
- Fixed: reloading during setup no longer moves you to a different
  step. Step 2 used to go back to step 1, and step 3 jumped ahead to 4.
- A Client ID or Last.fm key with the right length but a wrong
  character now says so, instead of "This one is 32".
- A failed Spotify sign-in now explains itself in a sentence instead of
  showing a code like "state_mismatch" or a line of JSON.
- A Last.fm key is checked with Last.fm before it's saved. A key Last.fm
  refuses isn't kept, and the message says to check you copied the API
  key and not the shared secret.
- Fixed: if Last.fm was down, Find my genres finished with nothing and
  no message, and trying again did nothing until a reload. It now says
  Last.fm couldn't be reached, and trying again asks again.
- A damaged backup file now says it's damaged and that nothing changed,
  instead of a parser error.
- Fixed: in the Linux app, dropdowns such as Sort by looked empty in
  dark mode. They're drawn in DeepDive's own colours now.
- Dialogs keep keyboard focus inside them while open and hand it back
  when closed.

## 2.9.158
- Fixed: playlist covers showed as broken images in the app. Covers
  uploaded to Spotify come from a host the app wasn't allowed to load.
  A cover that still can't load shows the music note instead.
- Refresh on a playlist in Tidy up playlists now refreshes just that
  one straight away, instead of opening the picker. The review still
  comes first, and Back returns to the list.
- In the app, exports open Android's Save dialog so you choose where
  the file goes. Saved or not, a message now says so.

## 2.9.157
- New: Settings → Export Liked Songs saves every liked song as a
  spreadsheet (CSV), laid out like Exportify's. With a Last.fm key it
  fills in a Genres column; if many artists have no genres yet, it asks
  before looking them up.
- Tidy up playlists opens its own screen instead of listing everything
  under the button. Each playlist shows its song count and when it was
  made, newest first. Tap one to open it in Spotify.
- New: Remove older than 30 days on that screen, alongside Remove all.
  Both ask first.
- Dive playlists there have a Refresh button that opens Refresh dive
  playlists with just that one picked. Back returns to the list.
- Fixed: in the Android app, Export backup and a mix's Export did
  nothing. Files now save to Downloads.

## 2.9.156
- Fixed: on Linux, signing in brought you back to Connect Spotify. The
  .deb and .rpm launcher dropped the sign-in link, so Spotify's callback
  opened a fresh DeepDive with nothing to finish. The link is passed
  through now.
- On Linux and Windows the callback now goes to the DeepDive window you
  signed in from, which comes to the front, instead of starting a second
  copy.
- The AppImage registers deepdive:// itself when it starts, so it can
  receive the callback too.

## 2.9.155
- New: Restore from a backup on the first screen and on step 1 of setup.
  A backup now carries your Spotify Client ID and Last.fm key, so a
  restore goes straight to Connect Spotify. Your Spotify sign-in is
  never in the file.
- Restoring on a fresh install now brings your settings too. Before,
  merging skipped every setting.
- The record of playlists DeepDive made was saved in backups but never
  restored. It is now.
- A backup made before 2.9.155 still restores your crate and history;
  setup then carries on as normal.

## 2.9.154
- Refresh dive playlists: Add new releases now works only when one
  playlist is ticked. With more ticked, the toggle is off and can't be
  turned on.

## 2.9.153
- Linux releases add a .tar.gz and a Flatpak, the last two Linux formats
  in the release standard. The Flatpak is elementary OS's own app
  format. If its build fails, the release goes out without it and says
  so.

## 2.9.152
- The 2.9.149 APK never published: creating the release with its files
  in one call was refused by CI's token (HTTP 403). Back to create, then
  upload, which every earlier APK used. 2.9.149 stays unpublished; this
  build carries everything since 2.9.148.
- The 2.9.151 Windows build failed while stamping its version. The stamp
  now reads files as UTF-8 and uses whichever Python runs.

## 2.9.151
- 2.9.150 was pushed with one failing test, a stale check on the build
  workflow. The push gate matched any passing suite's own line; it now
  uses the test runner's exit code.

## 2.9.150
- First Windows and Linux test builds published as UNTESTED releases.
- Manual native builds can pick desktop, Android or both.

## 2.9.149
- Windows and Linux builds now publish as their own UNTESTED
  pre-releases (installer, MSI and portable .exe; AppImage, .deb and
  .rpm) instead of ZIP-only Actions artifacts. Run Native builds by hand
  to make one.
- Every untested release opens with the warning block, is titled
  UNTESTED, is never marked Latest, carries SHA256SUMS.txt, and is
  checked again after publishing.

## 2.9.148
- Android release notes now come from this changelog. The 2.9.145 APK
  went out with 2.9.143's notes, and the in-app updater showed them.
- An Android build stops before compiling if its version is already
  published or has no changelog entry. A published APK is never
  replaced.
- First APK with Refresh dive playlists and the 2.9.147 fixes.

## 2.9.147
- Fixed: Export backup and Import backup were nearly invisible in the
  dark theme (1.18:1). They used a button class with no style. Now
  filled, as intended in 2.9.143.
- Copy: em dashes taken out of eleven on-screen sentences, including
  the dive's time estimate and Multi-Dip's failure list.

## 2.9.146
- New: Refresh dive playlists, on the Dives tab. Picks up every playlist
  made from a dive, all selected, and takes out songs you've liked since.
  Add new releases dives each artist again and adds what's new. A review
  shows every change before anything happens on Spotify.
- Playlists made from a dive's results are recorded in History, like
  every other playlist DeepDive makes.

## 2.9.145
- Fixed (#19): the dive's bar sat at 25% for the whole catalogue read
  and jumped at the end. Each release now moves it, in the app and in
  the Android notification.
- A Liked Songs sync inside a dive or scan is part of that job, not a
  second one. The notification no longer says "2 jobs" or flips between
  two bars.
- Android shows the progress notification immediately. Android 12+ held
  it back for ten seconds, so short jobs like a dip never showed one.

## 2.9.144
- Fixed (#18): picking "idk" made a dip for "Artist Unknown". Every dive
  entry point passed a bare name and the dive searched Spotify again,
  taking the top result when nothing matched exactly. The search list,
  Home tiles, crate tiles, Dive again and random picks now carry the
  Spotify id. A typed name that finds no exact or punctuation-only match
  shows "Closest match on Spotify" in the chooser instead of diving
  someone else silently.
- Last.fm's autocorrect folds names like "idk" into its "[unknown]"
  placeholder. That correction is now asked again without autocorrect,
  and placeholder top tracks already cached are refetched.

## 2.9.143
- Backup controls moved under Advanced, with feedback beside them.
- Playlist names are automatic everywhere.
- Mixes shows six top genres on a shelf; Browse genres opens a full
  searchable list.
- Results get a detached action dock; the chooser footer is transparent.
- Android in-app updater: GitHub releases only, SHA-256 and signing
  certificate checked before staging and before install.

## 2.9.142
- Phone tab-bar clearance fixed; import feedback shown beside the control.
- Library reads get the full-screen job view and share one in-flight read.
- Notifications show determinate progress with a percentage when totals
  are known.

## 2.9.141
- APK signature check reads PEM certificate data. First release signed
  with the permanent key.

## 2.9.140
- Signature verifier accepts apksigner's SDK-range signer rows.

## 2.9.139
- Signing secrets are validated before the SDK download, with a safe
  message naming which input is wrong.

## 2.9.138
- Android release APKs signed with Joseph's permanent key; no debug
  fallback.

## 2.9.137
- Android background work: a foreground service keeps library reads,
  scans and dives running with the screen off.

## 2.9.136
- Android sign-in callback registered with the deep-link plugin at
  runtime. APKs published as direct downloads on untested prereleases.

## 2.9.135
- Every outbound link opens in the system browser in native builds,
  through the opener plugin's command rather than a global that doesn't
  exist on a device. "Open in Spotify" links no longer open twice.

## 2.9.134
- Android fits the WebView around measured system-bar, display-cutout
  and keyboard insets. The generated Tauri activity enabled
  edge-to-edge without applying those insets, placing the logo beneath
  the clock and status icons. Our activity is installed after every
  `android init`, with package/ambiguity checks before replacement.
- An explicit `[native-build]` commit now requests an Android test APK.
  Ordinary pushes skip native compilation; manual runs still build all
  platforms. Automatic builds stamp the version from `app.js`, keeping
  the artifact name, native package and About screen in agreement.
- This APK also includes 2.9.133's OAuth fixes. The previously available
  APK was built from `1d39048`, before those fixes; pushing the web
  deployment did not update the already-installed binary.

## 2.9.133
- Native Spotify sign-in calls the opener through Tauri's core IPC API.
  `withGlobalTauri` exposes the core API, not `__TAURI__.opener`.
  The opener also has its URL scope now; command permission alone
  rejected every URL. If opening fails, the error stays in DeepDive
  instead of navigating the WebView away from the bundled app.
- Native callbacks keep the bundled page's URL. Trying to replace its
  history with `deepdive://callback` raised a cross-origin SecurityError
  before the token exchange could start.
- Listen to the deep-link plugin's own event and recover its current
  intent on startup. Android can close the app while Spotify is open;
  callbacks no longer depend on a Rust event reaching an already-loaded
  page. Duplicate startup/event deliveries are consumed once, and only
  the expected callback route is accepted. The PKCE state check remains.
- Native Open in Spotify buttons use the system opener as well.
- Added executable native/web PKCE regression tests and an Android
  device checklist. No Android device run is claimed by these tests.

## 2.9.132
Three things that would each, on their own, have made the Android build
install, open, and be impossible to sign in to. None of them would have
failed the build — they fail at the moment a person tries to use it.

- **Nothing registered `deepdive://` on Android.** The deep-link
  plugin's `desktop.schemes` config covers desktop only, and
  `gen/android` is generated in CI from a template that knows nothing
  about this app. Spotify would have sent the user back and Android
  would have found no handler. `tools/android-manifest.mjs` adds the
  intent filter after `android init`, checks its own work, and fails
  the build if the scheme is not there afterwards. It is a script
  rather than inline YAML so it can be tested without an Android SDK,
  and it is idempotent, places the filter inside the launcher activity
  rather than wherever it fits, and refuses a manifest it does not
  recognise instead of writing something that looks patched.
- **Sign-in navigated the webview to Spotify.** That works in a
  browser and cannot work in a native shell: it leaves the app behind,
  and the `deepdive://` redirect then has no page to return to. Native
  sign-in opens the system browser and the custom scheme brings the
  result back.
- **Both Tauri calls used bare module specifiers.** This app is plain
  ES modules served statically — no bundler, no import map — so
  `import("@tauri-apps/plugin-opener")` could never have resolved in
  the webview. `withGlobalTauri` is on and both calls come off
  `window.__TAURI__`.

The web path is unchanged throughout and still tested: `beginLogin`
navigates, the callback reads `location.search`, and the listener
returns immediately outside a native shell.

## 2.9.131
- **A backup from a newer version is refused instead of half-applied.**
  Every export has carried a `version` since the format was written,
  and `importData` never read it — it checked `format` and then merged
  field by field. A future format change would have been silently
  applied by an app that could not understand it, which is exactly the
  failure DATA-AND-UPDATES.md Part 4 exists to prevent. It now says
  "This backup was saved by a newer version of DeepDive. Update
  DeepDive to open it." Older files, and files with no version at all,
  still import.

Found while checking DeepDive against the 1.0 criteria rather than by
anything going wrong, which is the only way this one could have been
found before it mattered.

## 2.9.130
- **The whole-library duplicate scan is off by default**, behind
  Settings → Advanced → Unfinished → "Show incomplete features".
  Joseph's call: it is the one feature Spotify's quota could never
  reliably pay for — about one request per release across every artist
  you've liked, against a budget counted per developer account and
  never reported. 2.9.127 made it affordable in instalments, which is
  the best the API allows and still not something to hand a stranger.
- **Nothing is deleted.** `runFullScrub`, the request budget, the
  checkpoint and their tests all stay and all still run. The rule that
  killed it is Spotify's and could change, and turning the switch on
  brings the whole thing back.
- **Dives are unaffected.** A dive finding another release of a song
  you already own is `runSearch`'s own ISRC matching, which is what
  DeepDive was built for and is untouched. Only the
  sweep-the-whole-library mode hides. A test now pins that, because
  "we hid duplicate search" could very easily have meant losing it.

## 2.9.129
The two things 2.9.128 left undone, both of which would have wasted the
first CI run.

- **Icons.** The bundle referenced one file that did not exist, so the
  bundle step would have failed on the run whose whole purpose is to
  find out whether this compiles. Generated from the app's own PWA
  icon, so the native builds carry the same mark as the installed web
  app: 32, 128 and 256px PNGs for Linux, and a seven-size `.ico` for
  Windows, which needs one and would not have taken a PNG.
- **Android.** Its own job rather than a matrix row: it needs a JDK,
  the SDK, the NDK, four Rust targets, and a Gradle project that is
  generated in CI rather than committed, so it cannot go stale against
  `tauri.conf.json`.
- **The APK is a debug build, and that is the point.** An unsigned
  *release* APK is rejected by Android before it runs, so "no signing
  yet" and "release" cannot both be true. A debug build is signed with
  Android's debug key, sideloads normally, and is exactly as untested
  either way. The filename says `debug` so nobody mistakes it for a
  shippable artifact.

## 2.9.128
Phase 4, desktop scaffolding. **None of it has been compiled** — there
is no Rust toolchain in the sandbox — so the first CI run is the first
real test of whether it builds at all.

- Tauri 2 shell: app id `io.github.jpluker.deepdive`, pointing at the
  same `docs/app` the web version serves, so the native builds cannot
  drift away from it. `main.rs` does two things only: receive the deep
  link, and open external links in the system browser.
- **OAuth.** A native shell's origin is `tauri://localhost`, which
  Spotify will not accept as a redirect, so native builds use
  `deepdive://callback` and the shell hands the URL to the web layer,
  which still owns PKCE and the token exchange. The web path is
  untouched: `redirectUri()` only changes behind a runtime check for
  the Tauri globals, and the callback still reads `location.search`
  when nothing has been handed over.
- Hardening per SECURITY-BASELINE.md Part 6: a CSP with no remote
  scripts and no `eval`, `connect-src` limited to exactly the three
  hosts in the README's network table, images to Spotify's CDN, and a
  capability allowlist naming only the plugins the shell calls.
- A hand-triggered workflow builds Windows and Linux bundles and names
  them per RELEASES.md Part 5 — OS straight after the version so
  GitHub groups them, `UNTESTED` before the extension. Triggered by
  hand rather than on a tag push, because a tag should not quietly
  spend twenty minutes of runners.
- VERSIONING.md Part 4 says the version lives in one file. It is in
  neither `tauri.conf.json` nor `Cargo.toml`: both carry `0.0.0` and CI
  stamps the tag being built.

Not done, and recorded rather than half-built: **Android** needs
`tauri android init`, the SDK and NDK in CI and a keystore, which is
its own pass; and the bundle references an icon that does not exist
yet.

## 2.9.127
The duplicate scan takes a request budget. This is the quota attempt,
and it is not the escalating wait the roadmap called for — that already
exists in `spotify.js`, and more retrying could not have helped, since
every retry is itself a request against the budget it is waiting on.

The real shape of the problem is that a scan is one request per release
across every liked artist: thousands for a large library, against a
budget Spotify counts per developer account and never reports the size
of. So the scan either finished or died, and on a spent quota it always
died.

- **A budget turns it into an incremental job.** Pick 500, 1,500, 4,000
  or no limit; the scan stops cleanly when it reaches that and leaves a
  checkpoint. Resuming already worked — 2.9.103 built it for failures
  — this makes it reachable on purpose.
- **Checked between artists, not mid-catalogue.** Matching only runs
  once an artist's catalogue is complete, so stopping halfway through
  one throws away every release it just paid for.
- **Most-liked artists first.** A duplicate is a catalogue track
  matching something already liked, so an artist with nine liked songs
  has nine chances of yielding one and an artist with one has one. The
  order used to be whatever the library returned; if a run only covers
  half the library it should be the productive half.
- **It reports what it cost.** Requests spent, the average per artist,
  and what finishing the rest would take — measured on the real
  library, which is the only honest estimate available.
- A budget stop reads as "paused", not "cancelled". The scan did what
  it was asked.

`tests/test_budget.mjs` runs the real `runFullScrub` against a fake
client, so the budget is proven to stop a run and to stop it in the
right place, rather than merely to be accepted as an argument.

## 2.9.126
Phase 2, the repo furniture a project is meant to have before 1.0 and
that nothing breaks without.

- **`SECURITY.md`** (SECURITY-BASELINE.md 7): latest release only,
  reports go through GitHub private vulnerability reporting, seven-day
  acknowledgement. It also says what is worth reporting — DeepDive has
  no server, so what matters is credentials escaping the browser — and
  what isn't: the Client ID is public by design, which is the whole
  point of PKCE, and saying so should save a recurring false report.
- **Issue templates** (MAINTENANCE.md 3). The bug form asks for the
  version and points at Settings → About → Copy diagnostic info, noting
  that the blob carries no credentials, since it gets pasted in public.
  Blank issues stay enabled for Joseph's own handoff notes.
- **README**: a Support section, the no-telemetry line, what is stored
  and where, and the network table PRIVACY.md 3 requires — every host
  the app can contact, when, and what is sent. Four hosts, audited
  against the code rather than written from memory. Fonts are bundled,
  so there is no CDN row.
- **Landing page**: a "Found a problem?" section above the closing call
  to action (LANDING-PAGES.md 5), and a Help column in the footer with
  the issue chooser, private security reporting, and the MIT licence.

`tests/test_furniture.mjs` checks all of it, including that the
network table lists the hosts the code actually uses.

Caught by the runner rather than by me: an edit replaced the landing
suite's summary line, so it ran 96 assertions and printed nothing. The
total fell from 1910 to 1814 and the runner flagged "(no output)",
which is the check CLAUDE.md describes as the one that caught 30 silent
suites once before.

## 2.9.125
The Part 9.2 type scale. 52 sizes mapped onto it and 16 weights
normalised; nothing is off the scale now.

- Thirteen distinct off-scale sizes were in use — 30, 28, 26, 22, 21,
  19, 18, 15.5, 14.5, 13.5, 12.8 and 12.5 — which is not a scale, it
  is a habit of nudging a number until a screen looks right. The
  scale's own steps replace them: the dive and chooser heroes take
  `title-1` at 32, headings `title-3` at 20, and the 12.5 and 13.5
  labels become `caption` at 13 (9.2 reserves 12 for badges).
- 16px stays everywhere it appears. 9.2 puts mobile body at 16–17px,
  and it is also what stops iOS zooming a focused input.
- Weights: 9.3 lists 400, 500 and 600 as the ones in use. There were
  thirteen 700s and three 650s. All are 600 now.

## 2.9.124
Spacing onto the 4px grid (Part 8.1, and 21.2 asks for it explicitly).
185 values across 120 selectors. Sub-4px values stayed: 1, 1.5, 2 and
3px are hairlines, thumb insets and optical nudges, not spacing.

- Two pairs had to move together rather than be snapped. The mix
  card's padding is tied to its artwork's radius by the concentric
  rule, so padding went 10 → 12 and the radius is now written as
  `calc(var(--r-lg) - 12px)` — there is no 8 on the radius scale, and
  Part 20.1's own example uses the subtraction. The tab pill's padding
  appears three times: the bar, the sliding selection's inset, and the
  figure `app.js` subtracts when it measures; all three went 6 → 8.
- The pill now floats 16px clear rather than 14px, still inside 14.1's
  12–16px.

Ties went to even, so 10 → 8 and 14 → 16. That kept the phone card gap
tighter than the 12px base, which is the right way round.

## 2.9.123
The Part 21.2 self-review, measured rather than ticked.
`tools/review.mjs` runs the checkable half against every demo screen in
both themes: contrast, tap targets, computed font sizes, and how many
primary actions a view has. 64 findings on the first run, 0 now.

- **A label at 1.04:1.** "Your night" on the Multi-Dip cover was
  hard-coded white over a gradient whose pale end is `--surface`, so in
  the light theme it was white on near-white and had been invisible
  since the Multi-Dip overhaul. It read fine in dark, which is why
  nobody saw it.
- **White on the accent measured 3.83:1** on every primary button in
  the dark theme. One blue cannot do both jobs: anything dark enough to
  carry white text drops under 4.5:1 as text on the canvas, which is
  why Part 5.1 names `on-accent` as a role of its own. Added it —
  white in light, near-black in dark, 5.06:1.
- **Tap targets.** Buttons measured 31–33px against 14.3's 36px
  compact and 40px default, and 21.2 asks for platform minimums on
  mobile. `.btn` is 40px, `.btn-small` 36px, and the coffee link,
  theme segments, link-buttons and the demo remove buttons all reach
  36px.
- `.btn` still carried a **1.5px border** — the last of the outlines
  2.9.113 removed. That sweep searched for `var(--line)` and this one
  names `var(--ink)`, so it was missed. No element uses a bare `.btn`,
  so it had never shown.
- **Two primary buttons** in the demo-mode settings group. P1 wants one
  focal action; saving the list is it, so the green-screen button is a
  ghost.
- The audit ignores links inside prose: the About credit line's GitHub
  and LinkedIn links are part of a sentence, and padding them to 36px
  would break the line. 21.2 is about controls.

## 2.9.122
Second copy pass: confirmations, flashes, the dive lines and the first
onboarding screen.

- **"Create Playlist" and "Create playlist" were the same button.** The
  results screen used title case, the sampler dialog sentence case.
  9.3 asks for sentence case everywhere, so both now read "Create
  playlist", and "Like Songs" became "Like songs". The words are
  Joseph's choice from the earlier rewrite; only the capitals changed.
- **The resume dialog asked its own question twice**: "Continue
  <artist>?" above "DeepDive saved progress after 9 releases. Continue
  from there?", with Continue and Discard beneath. The body states the
  fact now and the buttons do the asking.
- "This cannot be undone" sat beside another dialog's "This can't be
  undone from here". One voice.
- "Refreshing your library from Spotify…" — there is nowhere else a
  library comes from. "Not enough of your crate could be found on
  Spotify" was passive for a one-line flash.
- The onboarding lede lost "for you to enjoy".
- `test_copy` gained a sentence-case check for buttons. It knows the
  proper nouns, including DeepDive's own section names, so "Back to
  Dives" and "Take off Up next" pass while "Create Playlist" did not.

The rest of onboarding is deliberately left alone: 10.3 allows a
sentence per step there, and Joseph asked specifically for the
requirements screen to explain the whole process.

## 2.9.121
First pass of the Part 10 copy rewrite, read on rendered screens rather
than in a list. `tools/copy-dump.mjs` prints every visible string per
screen in reading order, which is the only way to answer Part 10.1 —
"if I delete this, does the user lose the ability to understand,
decide, or act?"

- **The empty duplicate scan said it twice.** "0 duplicate copies
  found" sat directly above "No duplicate recordings found." Joseph's
  own list of tells opens with the same message written twice,
  differently.
- **Em dashes: 20 down to 8.** CLAUDE.md counted sixteen at 2.8.65, so
  they had been accumulating. The eight left are separators — "Artist ·
  2 of 4", "Album tracklist — the bulk of a dive" — not the clause-join
  habit the note is about.
- **First-person app voice removed.** "Spotify is rate-limiting us"
  appeared as a diagnostic headline; 10.4 bans "we" and "us" inside the
  tool. The banner beside it had already been reworded, so the same
  event was described in two voices.
- **A ♪ character was standing in for missing album art.** Part 19
  bans emoji as icons in app chrome, and it rendered differently on
  every platform. It is the same inline SVG the rest of the app uses.
- Empty states and settings notes stopped explaining the architecture:
  the home screen no longer says suggestions "are built from your
  library once it's been read", the Last.fm note lost "optional but
  recommended" and "simply", and Reset pacing describes what the button
  does instead of how pacing works.
- Hedging out of errors: "waiting a few minutes usually clears it"
  became "wait a few minutes". The advice is the same either way, and
  10.4 asks for specifics over adjectives.

New `tests/test_copy.mjs`: no exclamation marks, no emoji in chrome, no
first-person voice, no "click here", no hedged advice in errors, and a
cap on the em-dash count so the drift is visible next time. Three
assertions elsewhere pinned exact wording this changed and now assert
the meaning instead.

Still to do: onboarding, the modals and confirmations, and the dive
stage lines.

## 2.9.120
- **The app shell drops its dead stylesheet too.** 50 rules, 5,875
  bytes: the slide-out drawer the tab bar replaced, the progress card
  the full-screen dive replaced, an older support-link row, the markup
  the current artist chooser replaced, and the suggestion pills.
  Verified by rendering all ten demo screens at phone and desktop width
  in both themes — 40 screenshots, identical before and after.
- The harness was checked for determinism first: two independent
  capture runs produced 40 identical images, so any difference after
  the deletion would have been real rather than timing.
- **`setShowBmc` was toggling elements that no longer exist.**
  `document.querySelectorAll(".bmc-row")` matched nothing every time it
  ran — the support-link row was replaced by the top-bar button — and
  because its CSS was still in the sheet, nothing looked wrong. The
  same pattern CLAUDE.md records under "code left pointing at removed
  elements".
- Two near-misses the tool caught before this shipped, both now
  guarded: `.btn-danger` is written as
  `class="btn ${danger ? "btn-danger" : "btn-primary"}"`, where the
  inner quote closes an attribute capture, so it read as dead; and
  `.pcard-art-1/2/3` are built as `pcard-art-${art.length}`, so
  deleting them would have broken the album mosaic from 2.9.116. The
  analyser now reads interpolations, registers prefixes for names built
  at runtime, and refuses to delete any rule whose class appears
  anywhere in the source in any form. That last check held back 11
  more rules, including `.track-row.is-static` and `.tile-btn.is-on`.
- Three assertions pinned things this removed. `test_css` required both
  `.nav-switch` and `.set-switch` in one selector list; the drawer
  wrapper is gone, so it asserts the live one carries every state and
  that the dead one is absent rather than half-styled. `test_aurora`
  expected two `--accent-gradient` fills and named `.progress-fill` as
  one; there is one now.

## 2.9.119
- **"9 of 30 checked" was measuring the wrong thing.** A dip stops when
  it has an hour of music; `searched >= 30` is a cost ceiling beside it
  — "past the top thirty a top track is barely played, and every one
  costs a request" — not a target. The loop almost always stops well
  before thirty, so the denominator described a limit nobody was
  working toward. Joseph: "it is usually never 30 songs."
- It also disagreed with the bar next to it. The bar is
  `(ms / target) * 100`, progress toward the hour, so the same moment
  read "9 of 30" (30%) in the text and 41% on the bar. Two different
  measures side by side, neither labelled.
- The dip now reports what it has: "9 songs so far", with the bar still
  measuring time. `onProgress` leads with the kept count rather than
  the search count, and the search count is still passed for anything
  that wants it.
- Multi-Dip had the same line and the same mismatch, plus its overall
  bar divided searches by the ceiling to work out one artist's share.
  Each artist's share is now their progress toward their slice of time.

## 2.9.118
- **The landing page's stylesheet was 71% dead.** 282 of 380 rules
  could not match anything on the page: it carried most of the app's
  CSS, left from when it was derived from the app — the premise behind
  the `regen-app.sh` deleted in 2.9.109 for being backwards. The nav
  drawer, the tab bar, playlist cards, track rows, the dive screen, the
  settings panel and the whole superseded chooser were all still being
  downloaded by every visitor. 45,910 bytes of CSS down to 12,894.
- Rules kept because one of their selectors still matched were trimmed
  too: `body, .card, .nav-drawer, input, .pill, .autofill-list,
  .settings-panel { … }` survived on `body` and `input` while listing
  five classes the page has no markup for.
- **Proved by pixel diff, not by hope.** `tools/landing-shot.mjs` takes
  full-page screenshots at phone, tablet and desktop width in both
  themes with animations disabled; `tools/pixdiff.mjs` compares them.
  All six identical, pixel for pixel, before and after.
- That mattered immediately. The first attempt deleted the entire dark
  theme: a rule's documentation comment came back as part of its
  selector, so `:root[data-theme="dark"]` was tested as
  `/* Dark theme … */ :root[...]` and the `^:root` anchor never
  matched. The diff showed three dark screenshots differing by 60–80%
  and all three light ones identical, which named the cause on sight.
  Selectors are tested with comments stripped now.
- `tools/dead-css.mjs` does the analysis, brace-matched rather than
  line-based, per the standing rule about never cutting CSS with a line
  regex. It reports by default and only rewrites with `--apply`.

Recorded, not acted on: the same tool reports **101 dead rules in the
app shell**, 10.7KB or 12.8% of its sheet, largely the same nav-drawer
family. The app's markup is built in JS, so verifying that deletion
needs a render diff across the demo screens, and only six of the ten
render in the sandbox.

## 2.9.117
- **Fixes a crash shipped in 2.9.116.** `cardArt` called `tileImage`,
  which lives in `insights.js` and was never exported, so building the
  mixes threw `tileImage is not defined` the first time a real library
  reached that line. `insights.js` exports it now and `app.js` calls it
  through the module rather than growing a third copy.
- **A check that would have caught it.** Nothing could: `node --check`
  parses an undefined identifier happily, every assertion in the suite
  reads source text, and the sandbox render never reached the call
  because the staged demo cards had no tracks. `test_defined.mjs` now
  collects every bare `name(` call in `app.js` and asks whether that
  name is declared in the file, imported into it, or a known global.
  Reverting the fix makes it fail by name.
- Getting that check honest took four passes, each a false positive
  worth recording: English prose in comments read as calls; so did
  prose in template literals; so did prose in templates nested inside
  `${...}`; and a regex literal containing a quote (`replace(/"/g,
  "")`) desynced the string scanner, so a constant several lines away
  surfaced as a call. It strips comments, strings, regex literals and
  template text now, keeping only `${...}` expressions, recursively.

## 2.9.116
- **The mix cards show the music in them.** They were gradient fills
  with a hue rotating per card, which Part 19 bans on whole cards, and
  the comment above them admitted why: standing in for "artwork it
  doesn't have". It does have artwork. A mix is built from the user's
  own liked songs, so the covers were already fetched and cost nothing
  extra — no request, no cache, just urls already on the track objects.
  Up to four of them, deduped by album, in a mosaic that fills the
  square at one, two, three or four covers.
- Cards are a filled surface with the text beneath the art, rather than
  white text over a dark gradient, which would have been unreadable in
  the light theme the moment the gradient went.
- The art's radius is derived from the card's by the concentric rule
  (7.3): `--r-lg` minus 10px of padding is 10px, which is `--r-sm`. A
  phone override that re-padded the card to `8px 14px` is gone, since
  it broke that relationship and pinched the corners.
- Sampler, Build your own and If you like… have no tracks and no
  covers, so they take the accent in place of artwork, which also makes
  them read as the actions they are rather than mixes already decided.
- `cardArt` reads both album shapes in this codebase — the library
  cache keeps Spotify's raw object with `images[]`, while the demo and
  catalogue paths normalise to a single `album.image_url`. A field
  present on one and absent on the other fails silently, which is how
  Multi-Dip lost its artist photos.
- **"All mixes" was wrapping to two lines** at phone width, beside a
  heading whose subtitle had already taken the room. The link no longer
  wraps, and the subtitle is hidden on phones. Found by rendering.
  21.2 bans subtitles that restate a title, so the Part 10 copy pass
  may remove it entirely.
- **Settled, 19 Oct: DeepDive keeps its blue accent.** Part 5.1 names
  one accent and it is violet; Joseph is adjusting the guidelines to
  allow a project accent instead. No code change — recorded so it is
  not raised again.

## 2.9.115
The app was rendered for the first time. `CLAUDE.md` said the design
work was "built without being rendered: Chrome won't install in the
sandbox, so this was written against the stylesheet" — that is no
longer true. `tools/shoot.mjs` drives the Chromium that ships in the
sandbox over the `?demo=` screens at phone and desktop width in both
themes, and reports console errors.

Three bugs in the first run, none of which a source-text assertion can
see:

- **The demo dispatcher's error handling never worked.** It has a
  `try`/`catch` whose entire job is to show `renderDemoError` instead
  of a blank screen. A promise returned from inside a `try` block
  settles after the block has exited, so `return renderDemoMixes()`
  rejected where nothing was listening: an unhandled rejection, a blank
  page and a console error, instead of the readable error card. Ten
  returns across two routes now `return await`.
- **`renderDemoMixes` read `groups[0].artist.name` without a guard**,
  while its own `tracks` helper guarded a short list two lines below,
  and `renderDemoChooser` has thrown a readable error for this since it
  was written. Four of the ten demo screens — chooser, dive, mixes and
  results — fail this way whenever Spotify can't resolve the approved
  artists, which is how it surfaced.
- **"Checked your of all artists."** The scan results header read
  `Checked ${artists_scanned ?? "your"} of ${artists_total ?? "all"}
  artists`, so with both counts missing it rendered a sentence that
  isn't English. The clause is all-or-nothing now: real numbers, or the
  duplicate count on its own.

`shots/` is gitignored — the images are for looking at, not for
versioning.

## 2.9.114
- Radius tokens renamed to the Part 20 scale: `--radius` → `--r-md`,
  `--radius-tile` → `--r-sm`, `--radius-pill` → `--r-pill`, and
  `--radius-lg` → `--r-lg`. 80 references across both stylesheets. Two
  of the old values already matched the scale exactly; `--r-lg` was
  22px, which is not a value on the scale at all, and is 20px now.
  `--r-xs`, `--r-xl` and `--r-2xl` are declared so the concentric rule
  (7.3) has something to reach for.
- Nine hard-coded radii put on the scale. Thin bars at 2–4px are pills
  and say so now; two album thumbnails sat at 8px beside a 10px tile
  token; a 112px cover was 12px; two icon buttons were 8px, where 7.2
  is pill-first for controls; and an inline code chip was 4px. Every
  radius in the app now names a token, which a test enforces.
- The glass background tokens took their Part 20 names, `--glass-bg`
  and `--glass-thick-bg`.
- On the landing page, the device frames holding the screenshots moved
  off 18px, which is also not on the scale.

Two findings, neither fixed here and both recorded in `ROADMAP.md`:

- **244 of 441 spacing values are off the 4px grid** (21.2 asks for all
  of them to be on it). The common offenders are 10px, 14px, 6px and
  18px. Not done in this build deliberately: it would be a second
  layout-wide change stacked on 2.9.113, and if something looked wrong
  on a device there would be no way to tell which pass caused it.
- **175 of 209 styled classes on the landing page have no markup.** It
  carries most of the app's stylesheet, left over from when it was
  derived from the app — the premise behind the `regen-app.sh` that was
  deleted in 2.9.109 for being backwards. Among the dead rules are the
  uppercase mono `.crate-header .label` and the `.track-row::before`
  colour spine, both removed from the app long ago. Deleting ~160 rules
  from a live marketing page is not something to do blind, and
  CLAUDE.md's standing rule is never to cut CSS with a line-based
  regex.

## 2.9.113
A real pass against Aurora Glass rather than the pill alone. The app had
the pill buttons and the fills-over-outlines intent long before the
standard existed, which is exactly why the gap was easy to miss: it
looked close enough, and it wasn't.

- **Gradients are no longer control fills.** Seven elements used
  `--accent-gradient` as a fill, including every primary button — the
  most prominent thing on screen. Part 19 bans gradient fills on
  buttons and P3 is "light behind, not on"; 14.3 says primary is a
  solid accent. The two remaining uses are the progress and dive
  track fills, which are not controls and are not in Part 19's list.
- **Thirteen controls carried 1.5px outlines.** Heavier than the
  hairline the standard permits anywhere, and "outlined-everything" is
  a Part 19 anti-pattern. Buttons, chips, segmented options, icon
  buttons and the support link are filled surfaces now; text fields
  keep a border as a hairline, which is what 14.6 asks for.
  `.btn-ghost` became 14.3's *secondary* rather than its ghost: 61 call
  sites, most of them real secondary actions like Export and Copy,
  which would lose their affordance as bare text. The class name is now
  a misnomer and renaming it is a mechanical change of its own.
- **Overlays are glass.** The modal sat on an opaque panel behind a
  1.5px border, the heaviest edge in the app. Modal and toast are
  `glass-thick` with a hairline and the Part 20 overlay shadow, which
  is what Part 4 layer 4 asks for. Toasts are pills now.
- **No ALL-CAPS eyebrow labels.** Three live ones, all banned by 9.3.
  The copy was already sentence case in the markup — the stylesheet was
  shouting on its own, in mono at 0.08em tracking, which is most of
  what still read as Flask-era. Two remain and both are the Martius
  wordmark, which 9.3 reserves caps for.
- **No hard section dividers.** Seven `1px solid var(--line)` rules
  became space, per 21.2's "groups separated by space before lines".
  The two in genuinely dense lists — the search dropdown and the
  diagnostics table — kept a rule but moved to `--hairline`, which 14.8
  allows.
- **The 12px type floor.** Sixteen declarations were under it, the tab
  labels at 10px and the build tag at 10.5px. 9.2 is "nothing below
  12px, ever"; content metadata went to 13px, which is 21.2's bar for
  readable text, and technical chrome to the 12px floor.
- **Touch targets.** Icon buttons were 34px against 14.3's 36px floor,
  and a narrower `.bill-actions .bill-btn` override had them at 30px.
- The results action dock was fencing itself with a hard top border and
  a flat tint, while the tab bar it replaces had already become glass.
- Removed dead rules confirmed unreferenced from `app.js`: `.nav-sub`,
  `.nav-field-label`, and the whole `.intent-opt` / `.intent-radio` /
  `.intent-text` family from the superseded chooser.

New `tests/test_aurora.mjs`, 52 checks, 38 of them confirmed failing
against 2.9.112. What it cannot check is in `TESTING.md`: contrast on
glass, whether a screen has one focal point, and whether the copy earns
its place.

## 2.9.112
- The dev build tag is back in the top bar, with its toggle. Removing it
  in 2.9.110 was wrong, and the reasoning was circular: the same change
  removed the toggle, and then the absence of a toggle was given as the
  reason the tag could go. The code it deleted carried its own
  justification — confirming which build is loaded by opening Settings
  is exactly how a stale cached bundle gets tested by accident. The top
  bar is visible on phones, which is where that matters.
- VERSIONING.md 4 restricts showing the version **to users** to Settings
  → About. A switch that is off by default doesn't show anything to
  users, so the two coexist: About names the version, and the tag is for
  checking what actually loaded on a device.
- The toggle now sits in About beside the version it controls, rather
  than in Diagnostics inside collapsed Advanced, where a switch for an
  on-screen element was easy to lose. Its storage key is unchanged, so
  anyone who had it on still does.

## 2.9.111
- The tab bar is a floating glass pill. It was a full-width bar docked
  to the bottom edge with a hard 1px line above it, which DESIGN.md P2
  ("float, don't fence") rules out and 14.1 replaces with a pill
  floating 12–16px clear of the edges. It now sits 14px in on three
  sides, on glass with a hairline border and the inner top highlight
  that fakes a glass edge.
- The selection slides. One pill moved with a transform rather than a
  background appearing on each tab, so it travels between sections
  instead of blinking from one to the next. Position and width are
  measured from the rendered tabs rather than divided by a tab count,
  so there is no second copy of the grid arithmetic to drift.
- The pill goes away on screens that aren't one of the four
  destinations. The library scan and history list both set a section
  name no tab carries, which would have left the selection parked under
  whichever section was chosen last.
- Opaque fallbacks for no `backdrop-filter` and for
  `prefers-reduced-transparency`, and the slide stops for
  `prefers-reduced-motion`. DESIGN.md 6.4 requires the first two.
- Results screens hide the tab bar rather than covering it. The
  contextual action dock used to replace it by overlapping — both were
  full-width on `bottom:0`, so the higher z-index hid the lower one. A
  floating pill sits inside the screen, so it had to actually go.
- Removed `.dive-bar` and `body.diving` from both stylesheets. Neither
  has done anything since the dive became full-screen: no element with
  that class is ever rendered and nothing sets that body class. I had
  already adjusted both their offsets for the new pill before noticing
  I was maintaining dead code.

## 2.9.110
- Settings → About. The app had no About section: the version sat in a
  monospace line at the bottom of the page, the licence was reachable
  only through a "Source and licence" link in the legal paragraph, and
  there was nowhere to report a problem. About now names the version,
  the licence (MIT, linked to the LICENSE file), the source, and an
  issue link, with the Spotify and Last.fm attribution beneath it.
  MAINTENANCE.md 1.2 expects all four of these before 1.0.
- "Copy diagnostic info". Version, URL, browser, language, whether a
  Client ID and a Last.fm key are set, connection state, any recorded
  rate limit, the storage backend and the library cache size. It
  reports whether the credentials are *set*, never what they are: the
  blob is meant to be pasted into public issues, and a Client ID
  identifies someone's own Spotify app.
- Data and storage is a top-level group rather than a row inside
  Advanced. A backup is the only copy of a scan that outlives this
  browser, so putting it behind a disclosure triangle was backwards.
  The group says plainly that everything lives in this browser and
  that clearing site data loses it.
- Storage reports whether it is actually working. `bestStore()` falls
  back to in-memory storage when IndexedDB is unavailable — private
  windows, locked-down profiles — and nothing said so, which looked
  identical to working right up until a reload emptied the app. It
  could not be detected by probing either: `set` writes to memory
  first and `get` falls back to it, so a round-trip succeeded with
  IndexedDB stone dead. The store now reports its own state.
- Removed the build tag and its toggle. An opt-in build number in the
  top bar duplicated what About now shows, and VERSIONING.md 4 puts
  the version in About.

## 2.9.109
- Fonts are self-hosted. The app and the landing page both pulled Inter
  and IBM Plex Mono from Google's CDN, so every load told Google who
  was using DeepDive and when. That is the one thing the app promises
  it does not do: "the only external requests are to Spotify and
  Last.fm" was false while that link was there. Both faces are now
  Geist and Geist Mono, bundled as variable fonts under the SIL Open
  Font License, which also removes two network round-trips from a cold
  start. The wordmark keeps Martius, which was always local.
- Deleted `regen-app.sh`. It rebuilt the app shell's `<head>` from the
  landing page's, but it was written before the app moved under `docs/`
  and had been failing on a missing file ever since. In the meantime
  the two heads diverged completely, so running it would have replaced
  every app style with the landing page's. `CLAUDE.md` said it mattered
  and to run it; it now says the opposite, with the reason.

## 2.9.108
- The duplicate scan shows one artist at a time instead of building a
  rotation. It was cycling through acts finished an hour ago while the
  status line named someone else, and keeping a slide element for every
  artist it had ever seen. Multi-Dip already did this correctly; the
  scan now uses the same helper rather than a second copy of it.
- The scan reports which release it is on within an artist, the way a
  dive already did. A prolific artist is minutes on one name and the
  line never moved.
- A spent Spotify quota stops the scan cleanly again instead of being
  retried twenty times an artist. 2.9.107 treated it as a burst limit,
  which undid a guard in `spotify.js` that exists because retrying
  cannot refill a quota and each attempt spends more of what is gone.
  Burst limits are still waited out.
- A scan stopped by a spent quota now shows the explanation naming
  which budget is gone, rather than a generic failure. The wrapper was
  dropping the tag that message keys off.
- The dive screen no longer announces that the screen will stay awake,
  and no longer tells desktop users not to switch apps, which was never
  true there. It speaks only when the screen can sleep and that would
  stop the run.

## 2.9.107
- Issue #11: a Spotify pause no longer ends a duplicate scan. The scan
  waits the penalty out, says how long is left, and carries on from the
  artist it stopped at. It gives up only if the same artist is refused
  twenty times, which is not a quota problem. Cancel still answers
  during a wait, and a 403 still fails immediately: waiting cannot clear
  one, and a countdown would hide it.
- A pause named by Spotify is now waited exactly, instead of a flat
  minute. The minute remains for a refusal that arrives without a
  Retry-After.
- Issue #10: the scan feeds the full-screen dive again. Every sweep
  before this ran against the empty loading field for its whole length.
  It shows the real photo for artists in the crate, and the artist's own
  album art otherwise. Both are already paid for: a photo per artist
  would be one more request each, on the flow issue #11 is about.

## 2.9.106
- Reopening DeepDive with an unfinished ordinary Dive now offers to
  continue from its saved release checkpoint or discard it.
- Continued dives restore the artist and the exact Dip/Dive filters and
  release options used by the interrupted run.

## 2.9.105
- Ordinary Dip and Dive runs now request a screen wake lock and clearly
  warn when the browser cannot keep the display awake. Returning to the
  app automatically reacquires a released lock while the dive is active.
- Catalogue progress is saved every five releases and reused when the
  same artist and release options are started again. Completed dives
  clear their checkpoint; interrupted dives keep it.

## 2.9.104
- Endpoint diagnostics now test and display the quota-sensitive catalogue
  calls first, putting the checks that repeatedly fail in real use above
  the routine account endpoints.

## 2.9.103
- Duplicate scans now save completed artists, matches found, and the
  current artist's catalogue progress in IndexedDB. A quota refusal,
  closed tab, or later return resumes the scan instead of starting over.
- Long artist catalogues checkpoint every ten releases, limiting a failed
  request to at most nine repeated album reads.
- Repeated release IDs in Spotify artist results are fetched only once.

## 2.9.102
- Versioned the application entry script in the HTML so a browser cannot
  reuse a broken or obsolete bundle after a deployment.
- Duplicate scan now stops and reports the Spotify failure instead of
  silently counting failed artist catalogues as successfully checked.

## 2.9.101
- Restored the complete application bundle after the 2.9.100 deployment
  truncated `app.js`, and rotated the service-worker cache so browsers
  discard the malformed copy immediately.

## 2.9.100
- Rebuilt Full library scrub as a duplicate-only scan. It still checks
  each liked artist's releases, but now discards every genuinely new
  track and returns only alternate Spotify copies of recordings already
  in Liked Songs.
- Removed the giant-library playlist path. The sole result action likes
  the matched copies so future dives recognize them as already owned;
  those likes are recorded for Undo.
- Renamed the entry point to Duplicate scan and rewrote its setup,
  progress and results copy around that single job.

## 2.9.99
- Rewrote the app's copy in the voice Joseph set on the landing page.
  Every user-facing em dash is gone (40 strings touched), "&" is now
  "and", and the strings that explained their own reasoning say the
  thing instead: the guest-appearance warning, the rate-limit
  diagnostics, the undo and export notes, and the blocking note.
- Dip and Dive now say "their most popular tracks first" and "their
  entire discography, checked against your library", matching the
  landing page.
- The app's welcome screen now opens with the same line as the landing
  page rather than the old one.
- Labels and buttons were left alone: they were already short.

## 2.9.98
- Replaced the landing page's Crate screenshot with Joseph's updated
  capture, showing the current search, ordering, sampler and Up next UI.
- Kept the complete composition while resizing and compressing it to the
  landing page's existing 490-by-724 screenshot slot.

## 2.9.97
- Replaced the Maciann Dip/Dive chooser on the landing page with
  Joseph's new VIAL capture.
- Removed the chroma-green capture background, preserved a transparent
  rounded cutout, and resized the asset for the page without redrawing
  its photography, text or controls.

## 2.9.96
- Demo Settings now has a green-screen chooser capture: search Spotify
  for any exact artist, then open the real Dip, Dive and Multi-Dip popup
  over a flat `#00ff00` background for clean cutting.
- Closing the popup always restores the normal backdrop, and ordinary
  chooser launches explicitly clear any leftover capture state.

## 2.9.95
- Applied the landing page copy rewrite: 15 strings in Joseph's words,
  23 kept, 10 removed. The seven grey labels above the headings are
  gone, and so is the "See the Dive happen" section, which explained a
  loading screen.
- Two corrections carried into it: the page no longer says the mixes
  come from listening history (they come from the library, and play
  counts aren't available), and the title, description and link preview
  now match the new opening line.
- One card grid instead of two, since removing that section left a card
  alone in a row; the last of three now takes the full width.
- The VIAL screenshot came off the page with that section. The file
  stays and the footer still credits VIAL, because Joseph wants them
  back on the page; a test holds the file and the credit together.

## 2.9.94
- Copy rewrite: the landing page's 48 strings are decided (16
  rewritten, 22 kept, 10 removed). Recorded in
  `copy/rewrite-answers.json`; still not applied to the page.

## 2.9.93
- Started the copy rewrite in chat rather than the PDF, which was
  unworkable on a phone. Answers are recorded in
  `copy/rewrite-answers.json` as they're given, id by id. Nothing is
  applied to the app yet: the landing page changes land in one pass
  once its strings are done.

## 2.9.92
- Added `copy/strings-2.9.91.json` and `copy/extract-strings.py`: the
  488 user-facing strings behind the full copy-rewrite PDF, each with
  its id, file and line. Whoever types Joseph's rewrites back in needs
  to know which id was which line, and the PDF alone doesn't say.

## 2.9.91
- README is now the landing page in GitHub's form: the same sections in
  the same order and the same words, from "How far in?" through to
  "DeepDive cannot collect your data", then setup. No screenshots at
  all, so nothing depends on the photography hold. Tests check the
  sections are present and that no screenshot returns.

## 2.9.90
- README reworked in the landing page's voice but in GitHub's idiom:
  logo and tagline, the three depths as a table, the Mixes screen, the
  install table, licence and PWA badges, and setup with GitHub's own
  callouts. Troubleshooting and a "running it yourself" section are
  collapsed rather than cut.
- The only screenshot used is the Mixes grid, which carries no artist
  photography. The hold in `ROADMAP.md` limits artist shots to the
  landing page, and a test now fails if one appears in the README.

## 2.9.89
- Removed the Flask app from the tree: `app.py`, `matching.py`,
  `progress.py`, `spotify_client.py`, `watchlist.py`, `templates/`,
  `static/`, `run.sh` and `requirements.txt`, plus
  `PWA_MIGRATION_PLAN.md` (carried out) and `SETLISTFM_SURFACE.md`
  (setlist.fm is dropped). Nothing in `docs/` or `tests/` referenced
  any of it. The modules that say they are a port of one of those files
  keep their comments; `CLAUDE.md` says the originals are at commit
  `80d4a54` and in the v1.x tags. `regen-app.sh` stays: live tooling.
- Rewrote the README around the app as it is. It still sold the v1
  duplicate finder and never mentioned Dip, Multi-Dip, Mixes, the
  Crate, covers, history or Last.fm.
- Fixed a real error in it: the redirect address it told people to
  register was `.../DeepDive/`. The app is served from `/DeepDive/app/`
  and sends that, so anyone following the README hit "Invalid redirect
  URI" at login. It also now states Premium before the steps.

## 2.9.88
- Fixed the sampler duplicate from Joseph's 4 Sept notes: a censored
  version of a track already in the mix. The sampler builds one artist
  at a time and only guarded across artists by track id. A
  collaboration comes back for both parties, and the two copies can be
  different cuts of the same recording, with different ids and
  different ISRCs, so both went in. ISRC can't catch this, since a
  clean edit carries its own by design.
- Tracks are now compared across artists by song and artists, ignoring
  the annotations that mark a censored cut (`mixDedupeKey`). Whichever
  cut arrives first, the uncensored one is what stays, in the running
  order the first copy held.

## 2.9.87
- Recorded the full pre-3.0 checklist in `ROADMAP.md`, ordered by who
  has to do each item. No code change.

## 2.9.86
- Fixed the empty space around the chooser on the landing page. The
  capture was 490x724 but the modal only filled the middle of it: 149px
  of transparent frame above and 185px below, which the page drew as
  gaps. The file is trimmed to the modal and its shadow (450x406).
- Fixed the gap between the two rows of feature cards. They sat 70px
  apart on a phone while the cards inside them sat 14px apart, so a
  band read as two. Rows now use the same gap as the cards.
- Tests now read a PNG's real size from its header and check the page
  declares that size, so a capture's dimensions can't drift again.

## 2.9.85
- Attribution in the app, not just on the landing page. Settings now
  credits Spotify for metadata and artwork and Last.fm for tags and
  popularity, says that artwork and photographs belong to their owners,
  disclaims affiliation, and links the source and licence. Spotify's
  Developer Terms require this and the app itself had none.
- Added a LICENSE: MIT for DeepDive's own code. It states plainly that
  it covers the code only, claims nothing over content from Spotify or
  Last.fm, and does not license the artist photographs on the landing
  page, which are there pending the artists' permission.
- README has a licence and credits section.

## 2.9.84
- Reworked the landing privacy statement into a clear message rather than
  a literal sentence: DeepDive cannot collect user data because it has no
  server, database or account system.

## 2.9.83
- Replaced the landing privacy explanation with Joseph's exact statement:
  "It is impossible for Deepdive to collect any data".

## 2.9.82
- Replaced the VIAL progress capture with Joseph's corrected image.
- Reordered the landing page around the product journey: choose a depth,
  watch the Dive, review results, use Mixes and Crate, build a Multi-Dip,
  then close with the browser-only privacy explanation.

## 2.9.81
- Replaced the Dip/Dive/Multi-Dip chooser capture with Joseph's complete
  transparent 490×724 version and removed the generic screenshot frame
  around it so the modal floats cleanly on the landing page.

## 2.9.80
- Removed the stray colored side-edge pixels baked into the VIAL landing
  capture while preserving its 490×724 framing.

## 2.9.79
- Replaced seven landing captures with Joseph's final, consistently framed
  490×724 crops for Home, Dive, Mixes, results, Multi-Dip, VIAL and Crate.
  They are served as optimized JPEGs without any CSS cover cropping.

## 2.9.78
- Removed the landing page's forced cover crops. The approved captures
  were already tightly framed; preserving their natural proportions keeps
  headers, artist imagery, controls and action buttons visible.

## 2.9.77
- Tightened the landing page's feature screenshots into deliberate
  viewport crops. Mix ideas, results, Multi-Dip, VIAL and Crate now keep
  their relevant UI in frame without making paired cards inherit five
  unrelated source heights.

## 2.9.76
- Rebuilt the landing page around Joseph's final nine screenshot set.
  Home, a dive and Mixes lead the page; the artist chooser now explains
  Dip / Dive / Multi-Dip visually instead of through a text list.
- Replaced the repeated alternating-panel layout with two-up feature cards
  and a wider Multi-Dip section. Mix ideas, finished results, privacy and
  the Crate each use the screen that demonstrates that feature.
- Added the missing dedicated Multi-Dip marketing section and rewrote the
  landing regression checks around the final assets.

## 2.9.75
- Added the missing staged Dive chooser to demo mode. `?demo=chooser`
  opens the real Dip / Dive / Multi-Dip chooser over a whitelist-safe
  staged Home screen with a real approved Spotify artist and photo.
- Selecting an artist while already in demo mode now opens that chooser,
  matching the live app instead of jumping directly to fake results.
- Dip, Dive and Multi-Dip actions from the demo chooser remain staged and
  cannot fall through into live library work.

## 2.9.74
- Fixed a demo-mode isolation bug that could contaminate the live app in
  the same browser tab. Demo mode is now active only when the current URL
  explicitly contains `?demo`; it is never restored from sessionStorage.
- Loading the normal `/app/` URL clears the legacy persisted demo flag,
  so tabs affected by older builds recover automatically after refresh.
- “Leave demo mode” now removes the `demo` query parameter before
  rendering the live app.

## 2.9.73
- Corrected the mobile results treatment: the contextual result controls
  now replace/cover the app tab bar instead of moving into document flow.
  Their dock is fixed at the bottom with a higher stacking level than the
  Home/Dives/Mixes/Settings bar.
- Restored Back to home inside that contextual dock so the covered global
  navigation does not trap the user on results.

## 2.9.72
- Mobile result actions are no longer fixed above the app navigation.
  They now sit in normal document flow after the result lists, so they do
  not cover tracks while scrolling or visually stack on the tab bar.
- Removed the mobile dock backdrop, border and reserved bottom clearance;
  the regular app tab bar remains fixed and unobstructed.

## 2.9.71
- Simplified the mobile result actions. The fixed bar now contains only
  Like Songs, Create Playlist and Both; the redundant full-width “Back to
  home” row is hidden because Home is already directly beneath it in the
  tab bar.
- Reduced the mobile result-bottom clearance to match the shorter action
  bar, so it no longer reads as a large sheet covering the page/navigation.

## 2.9.70
- Demo result tracks now carry album artwork into the shared result-row
  renderer. Spotify search returns album images as `album.images[]`, while
  the real catalogue path uses `album.image_url`; demo tracks now normalize
  to that same shape instead of showing the music-note placeholder.
- Updated the demo and results UI regression checks to cover the artwork fix
  and the 2.9.68/2.9.69 result-copy changes.

## 2.9.69
- Tightened the top of dive results after the summary copy was removed.
  The first results section no longer adds its normal section margin on top
  of the results-body padding, removing the oversized blank band below the
  artist hero on phones.

## 2.9.68
- Dive results no longer repeat the hero counts in explanatory paragraphs
  before the track lists. The result goes straight from the count badges to
  “Already yours, elsewhere” or “New to you”.

## 2.9.67
- Tapping or searching an artist in demo mode now opens the staged result
  for that exact approved artist. It can no longer run a real library dive,
  which was the source of the persistent 16/16 split.
- The demo module URL is build-versioned so mobile browsers cannot combine
  a current app controller with stale demo data.
- Home's visible mix preview is now Surprise me rather than another
  artist-specific card.

## 2.9.66
- Demo results fetch and preload the selected artist's full Spotify image
  before rendering, fixing the blank gradient hero.
- The staged result is deliberately uneven and now visibly includes three
  duplicate candidates alongside seven new tracks and eleven already liked.

## 2.9.65
- Crate, Multi-Dip and Full library scan now open their staged versions
  from the demo Dives screen instead of falling through to live state.
- Demo Mixes now represents the real range of recipes: years, discovery
  timing, albums, earliest likes, random picks and regular artists rather
  than filling nearly every card with an artist name.

## 2.9.64
- Demo Settings now searches Spotify directly and saves the selected
  artist identities, so same-name artists cannot resolve to the wrong act.
- Suggestion and library refresh controls are unavailable in demo mode;
  neither can pull an unapproved artist into a staged screenshot.

## 2.9.63
- Demo mode now has an approved-artist list in Settings. Every staged
  screen draws only from that list, with assignments held steady until
  "Shuffle assignments" is pressed.
- Demo artists, photos, albums and tracks come from the connected Spotify
  account instead of placeholders. Search is staged too: it stays inside
  the approved list while retaining real Spotify presentation data.
- The demo index now covers Home, Dives, Mixes, finished results, Sampler,
  full scan, Crate, Multi-Dip and Settings.

## 2.9.62
- Recommended now reads "from across your mixes." The original "a
  little of everything" was vague and did not explain the shelf.

## 2.9.61
- Recommended is now a real top-of-page shelf: Sampler plus a changing
  selection drawn from Similar artists, Mix ideas and Genres. It uses
  data already cached on the device and starts no Last.fm fetches.
- The former Recommended section is now "Similar artists — already in
  your library," which describes what those cards actually are.
- Every Dives destination now shares the tinted-gradient card treatment.
  Multi-Dip is blue, Crate teal, history purple and the long full-library
  scan gold, so Multi-Dip no longer looks like the lone designed control.

## 2.9.60
- Reordered the Dives page around intent instead of treating every
  destination alike. Multi-Dip now sits directly below artist search as
  the featured whole-bill action, before the artist suggestion list.
- The remaining destinations now read Crate, Dive history, then Full
  library scan. The scan is separated under "Go further," placed last,
  and says plainly that it can take hours.

## 2.9.59
- With no Last.fm key, Mixes opens directly into its only available grid
  instead of spending the top of the page on a redundant section heading.
- With Last.fm connected, that section is now "Mix ideas — dates, artists
  and albums." "From your library" wrongly implied Recommended and Genres
  were not also built around the user's saved music.

## 2.9.58
- Welcome screen explains the whole setup in two short paragraphs:
  make a free Spotify app, paste its Client ID, sign in with a Premium
  account; Last.fm optional, and what it adds.
- Mix cards read from the top. Their text was pushed to the foot of the
  card, so beside a taller neighbour a card with a one-line subtitle
  opened a gap under its icon.
- Features that need Last.fm are off without a key, dimmed with the
  reason rather than hidden:
  - Dip, in the chooser. Without a key it had been quietly reading the
    whole catalogue in catalogue order, which isn't a Dip.
  - Multi-Dip, in the chooser, the Dives menu, and on its own screen.
  - Genres has no section at all without a key, since there would be
    nothing under the heading. Recommended already worked this way.

## 2.9.57
- The bottom tab bar, and the top navigation on desktop, are hidden
  during onboarding. Every tab needs a Spotify connection that doesn't
  exist yet. They come back on the first screen of the app proper.

## 2.9.56
- Onboarding rebuilt. It was the oldest part of the app: a welcome
  screen still in the v1 voice, one long setup page, and a connect
  screen describing the Flask-era app. Now it's one step per screen,
  with "Step n of 4" and a line of dots:
  - Welcome: "Hear it all.", the landing page's line, and what you'll
    need. That includes Spotify Premium, which the old setup never
    mentioned. "See what DeepDive does" links to the landing page.
  - Make a Spotify app: the redirect address with a Copy button (it
    selects the text if the clipboard isn't available), and a button to
    open the dashboard.
  - Paste your Client ID: checked as you type. A Client ID is 32
    letters and numbers; anything else is named, with its length,
    before Spotify has to reject it.
  - Add Last.fm: optional, and "Skip for now" sits beside "Save key".
  - Connect: names the "Invalid redirect URI" case before the button,
    since Spotify stops on its own page and never comes back. A refused
    login returns here with the reason instead of a passing flash.
- Removed: the pre-2.7.1 address-change note, the old welcome's feature
  cards, and the styles only they used, including their phone rules.

## 2.9.55
- Multi-Dip lengths are whole hours, one to six. The half hours are
  gone.

## 2.9.54
- Multi-Dip: the two setting dropdowns are the same width. Each was
  sized to its own options, so they came out different.
- Length of the night now runs from an hour to six hours, in eight
  steps. "Four hours, a festival day" is just "Four hours".

## 2.9.53
- Multi-Dip, visual overhaul:
  - The cover the night will get sits beside the title and redraws as
    the bill fills. It's the real cover code, split between everyone,
    named for whoever is tagged More, otherwise the first act. Under
    the title: how many artists, and how long the night is.
  - Bill rows have the artist's photo, or their initial while it loads.
    The name gets the full width, with the controls on a line beneath
    it. Less and More are one two-way control. Artists added from the
    chooser get their photo from the lookup the chooser already made,
    patched into the row without redrawing, so a drag isn't cut off.
  - The two settings are one compact card, without the explanations.
  - "Build the night" is the one full-width button. Back is a quiet
    "Back to Dives" link beneath it.
  - Shorter intro, and the search bar no longer touches the first row.
- Fixed: the length of the night reset to three hours whenever the
  page redrew, such as when adding an artist. It's now kept.
- Building a night reuses the shared artist lookup, so an artist
  started from the chooser isn't searched for twice.

## 2.9.52
- The chooser's corner button just says "Multi-Dip". With the artist's
  name it truncated on a phone, and the photo above already says who
  the bill starts with.

## 2.9.51
- The chooser offers two depths, Dip and Dive, with a two-rung gauge.
  Multi-Dip was the middle rung, which presented it as a depth when
  it's a different job: a lineup that starts with this artist. It's now
  a button bottom right, opposite Cancel, reading "Multi-Dip with
  [artist]". It shows only on the first step and only when an artist
  was searched. The Dives menu still has it.
- Subtitle is now "A few songs, or everything they've released."
- Fixed: the 2.9.50 photo fade was drawn over the top of the subtitle.
  The photo is positioned, so it painted above the subtitle, which
  wasn't. The subtitle is lifted above it.
- Landing page: "How far in" has two depths, with Multi-Dip listed
  after them without a gauge. The intro says so.

## 2.9.50
- The artist chooser shows the artist. Their photo runs across the top
  of the panel, fading into it, with their name over the fade. It fades
  in once loaded, and the space is held so nothing jumps. If there's no
  photo, the chooser looks as it did before.
- No extra cost to a dive: the chooser starts the artist lookup, and the
  dive uses the same answer instead of searching again. Cancelling the
  chooser does spend that one search.

## 2.9.49
- Landing page, Joseph's second pass:
  - The Houseghost panel now explains what a dive does: matching
    recordings, the three results, filters, liking and playlists, and
    reruns adding to the same playlist. The Dive entry under "How far
    in" is one line pointing down to it.
  - The VIAL panel is now the privacy panel: everything starts from
    your library, and it stays in your browser with no DeepDive server.
    It says plainly that requests go to Spotify and Last.fm. "Around
    it" is gone; Suggested for you is folded in here.
  - Mixes is a panel like the others, with a new screenshot of the app's
    Mixes page. Every mix feature is still named. Joseph plans to redo
    this section, so the copy is interim.
  - Panels now run: Mixes, dive, privacy, crate, alternating sides.

## 2.9.48
- Landing page, Joseph's marked-up pass:
  - Rewrote the hero line. It's about what every playlist is made of
    (the songs you missed) rather than one album-versus-single case.
  - Cut the setup note under the hero (Premium, Client ID).
  - Cut the figures band.
  - Cut four items from "Around it": blocking, covers, the library
    scan, and history and undo. Suggested for you stays.
- Removed the styles those cuts left unused. The tests now guard the
  cuts rather than the old layout.

## 2.9.47
- Landing page: restored the VIAL and Houseghost screenshots, removed
  by mistake in 2.9.45. They're in use while permission is sought. Both
  are back in their original places: Houseghost shows a finished dive,
  VIAL a dive in progress. Their panels have new copy, and the
  "Nothing without asking" item moved out of the list into the results
  panel, so nothing is said twice. Both artists are credited again.

## 2.9.46
- Fixed: the crate's sampler button floated in a 32px gap below the
  search row. Its own margin rule lost to the general `.actions` rule,
  which comes later with the same specificity. The rule now uses both
  classes. The 2.9.45 test only checked the rule existed, so it passed
  over the broken layout; it now checks the rule that wins.

## 2.9.45
- Landing page: every feature now appears once. Added Recommended,
  Suggested, blocking, the full library scan, history and undo, the dive
  filters, guest records, and playlists being added to rather than
  duplicated. The crate moved into its own panel with a screenshot.
- Cut three panels: "What you had, and what you missed" and "If you
  like them" repeated the lists above them, and "It runs on your
  machine" wasn't needed for a web app. Their screenshots are deleted.
- Fixed claims that were no longer true: mixes can't be reordered, and
  there is no in-library duplicate check. Setup now says Spotify
  Premium is required.
- Fixed: the crate's first row sat flush against the sampler button.
- Follow-up commit: 2.9.45 was pushed with one failing test. The new
  class `crate-sampler-row` tripped an old guard against a removed
  `sampler-row` style. Renamed to `crate-sampler-actions`. The push
  command had gated on `tail`'s exit status rather than the suite's;
  it now checks the suite's result before pushing.

## 2.9.44
- Changed: the crate is a list now, not a grid of square photos. Two
  artists per phone screen made a crate of 74 thirty-odd screens long.
  Each artist is a row: a small photo, their name, when you dived them,
  and the star, move-to-top and remove buttons on the right. About
  eight fit on a phone. On a wide screen the rows sit two across.

## 2.9.43
- Fixed: blocking an artist from mixes didn't keep them out of
  Recommended. "If you like Eminem" still appeared with Eminem blocked,
  because the block was only applied where the library mixes were
  built. Recommended, "Worth another listen", genres, "If you like…"
  and Build your own all read the library unfiltered.
- Every mix now reads the library through one filter. A blocked artist
  can't seed a recommendation or appear in one, including as a featured
  artist on someone else's track.
- Build your own no longer offers mix-blocked artists in its picker.

## 2.9.42
- Fixed: on a phone, the blocked artists list drew each name underneath
  its checkboxes. The mobile layout gives a row's buttons the full width
  but never let the row wrap, so the name was squeezed to nothing. Rows
  now wrap: the name on its own line, the controls below. The same rows
  are used for playlist cleanup, which had the same problem.

## 2.9.41
- Dragging a bill row is animated. The row stays under your finger from
  wherever you grabbed it, the others slide out of its way as it
  passes, and on release it drops into its slot rather than snapping.
- Honours reduced-motion settings — with those on, it reorders without
  the movement.

## 2.9.40
- Fixed, probably: dragging a Multi-Dip row did nothing on a phone. The
  row moves around the page during a drag and the handle holding the
  finger sits inside it; mobile browsers can let go of a pointer when
  its element moves, so the drag died after its first step. The drag
  now listens on the window, which never moves.
- A touch on the handle is also stopped from turning into a scroll.
  A touch the browser reads as a scroll ends the drag before it starts,
  and not every mobile browser honours the CSS that should prevent it.
- "Probably" because this couldn't be tested on a phone before it
  shipped.

## 2.9.39
- A Multi-Dip's bill can be reordered, so openers go first. Drag a row
  by its handle; the rows move under your finger as you go. The
  playlist keeps the order, since the order of the bill is the order
  of the night.
- A handle rather than arrows: the row already holds Less, More, a
  song count and remove, and arrows on every row were the crowding that
  removed reordering the first time. The arrow keys work on the handle
  for anyone not dragging.

## 2.9.38 — The Crate
- **Pins are now the Crate**, rebuilt to hold a hundred artists and stay
  usable. It reads from the top like a streaming queue: Up next leads,
  then everyone else.
- **Search** within it, and **sort** by your order, recently added, A–Z,
  or not dived yet — the last one answers "who haven't I got to".
- Each artist is a tile with their photo and one line of where you are
  with them: "not dived yet", or when you last did. Photos load as they
  scroll into view, so a hundred of them don't all fetch at once.
- **Move to the top** from any tile, which is what reordering a queue
  means day to day.
- **Sampler from your crate**: a few songs each from a random handful
  of the people you've put aside — a quick way to decide who to get to
  first.
- **Blocked artists moved to Settings.** Blocking changes what the app
  does rather than what you're listening to, so it belongs there.
- Fixed: the star on the old pins screen never worked. Its handler was
  attached to the library scrub screen instead.

## 2.9.37
- The landing page covers everything the app does. It predated
  Multi-Dip, Up next, playlist covers, the sampler and Build your own,
  and still described a dip as reading an artist's whole catalogue —
  which stopped being true when dips moved onto search.
- It's organised around depth now, the same way the artist chooser is:
  Dip, Multi-Dip and Dive, each with the chooser's gauge. Then the mixes
  cut from your library, then Up next and covers.
- The four pins Home shows when nothing is starred are shuffled, so
  the rest of your pins turn up too. They hold still between tab
  switches and change on refresh.

## 2.9.36 — Up next
- **Up next.** Star a pin to queue it, and Home shows the queue instead
  of every pin. With nothing starred, Home shows four pins so it's never
  empty. Pins were a library that had grown into a wall on Home; Up
  next is the few you actually mean to get to.
- Pins live on their own screen under Dives now rather than being
  listed inline. Each has a star.
- You can star straight from a tile on Home or in suggestions.
  Starring someone who isn't pinned pins them, since Up next is drawn
  from the pins.
- After a playlist is made for someone on Up next, DeepDive asks
  whether you're done with them — take them off, or keep them. That's
  only something you'd know, so it asks rather than guessing. An "If
  you like…" mix doesn't ask, since it isn't a playlist of that artist.

## 2.9.35
- Fixed: tapping the "If you like…" card on Home did nothing. A tapped
  card was looked up only in the main pool of library mixes, and the
  Home row's recommendation and genre come from separate generators —
  so the lookup found nothing and nothing opened.
- Mix sheets no longer offer an order. Nobody wants album order across
  forty tracks from twenty records, and Spotify reorders a playlist
  anyway. It's just how many tracks, then shuffle. The sampler keeps
  its built order, since that structure is the point of it.

## 2.9.34
- Fixed: the slow-dive warning appeared on the first step of the
  chooser, under Dip, Multi-Dip and Dive, whenever "Everything they've
  touched" was the saved mode. It belongs to the dive options and now
  only shows there.
- Removed the track preview from mix sheets. A preview of a shuffled mix
  lists tracks in an order that won't survive being made, and it was
  the tallest thing in the sheet.
- The mix sheet opens from the top like the artist chooser, rather than
  the two dialogs arriving from opposite edges of the screen.
- On a phone, the Home mixes row is two cards — the sampler and one
  "If you like…" — because the row is two columns wide. Kept, at
  Joseph's call.

## 2.9.33
- Fixed the Home mixes row, which 2.9.26 never actually changed. The row
  always prepended Build your own and the sampler as their own tiles,
  so the curated cards came after them and the sampler never reached
  the selection. And recommendations and genres live in maps only the
  Mixes page filled, so Home had none to offer. It now leads with the
  sampler, reads the cached maps, and fills the rest with one
  recommendation, one library mix and one genre.
- "If you like…" mixes shuffle and don't offer an order. Album order
  across nine different artists means nothing.
- Their playlist covers use a photograph of the artist rather than an
  album sleeve. The card only knew the artist through your library,
  which holds album art; the photo is fetched when the playlist is made.
- A Multi-Dip shows only the artist being searched. Adding each photo
  to the slideshow meant it cycled between them, showing the first
  artist while the second was being read.
- Every "playlist created" message is the same popup now. A dive used a
  popup; mixes and the library scrub used a line of text above the
  button.

## 2.9.32
- Fixed: tapping an artist did nothing. Removing the gear left one line
  still referencing it, which threw the moment the chooser opened,
  before anything was wired up.
- The scope check that should have caught it was reading 53 characters
  of a function instead of the whole thing — a destructured parameter
  opens braces of its own, and it was counting from the wrong one. It
  reads whole functions now, and covers the chooser.

## 2.9.31
- The gear is gone. Tapping Dive now asks how deep as a second step,
  with Back and "Start the dive" — a choice and its settings were two
  controls for one decision.
- Opened from Settings, where there's no artist to act on, it goes
  straight to the options rather than showing three choices that lead
  nowhere.

## 2.9.30
- Reworked the artist chooser. Dip, Multi-Dip and Dive aren't three
  unrelated options — they're one scale, from a few songs to a whole
  catalogue — so each row now carries a small gauge showing how far
  down it goes.
- Dive is no longer a saturated blue slab. It was the primary action
  because it used to be the only thing DeepDive did; a dip is cheaper
  and more common now, so the three read as equals and the gauge
  carries the difference.
- The settings gear was a box stuck beside a pill. It's part of the
  same shape now, split by a hairline.
- The heading asks "How far in?" and the line under it names all three
  rather than two.

## 2.9.29
- The dive modes are a dropdown now. They were five stacked cards, each
  with its own paragraph, which pushed the Dive button off the screen
  the moment you opened them — you could read about the modes and not
  act on one. The description shows for whichever mode is selected.
- Fixed a regression from 2.9.28: the chooser had no maximum height, so
  a long panel ran past the bottom of the screen with nothing to
  scroll.

## 2.9.28
- The artist popup actually moves now. 2.9.27 only changed the desktop
  rule; a mobile media query pins every modal to the bottom of the
  screen, so on a phone — the only place it was reported from — nothing
  changed at all. The chooser opens below the search bar; the card
  modal stays a bottom sheet, which suits it.

## 2.9.27
- Removed the options icon from the search bars. It duplicated the one
  in the artist popup, which is where you actually choose what to do —
  two ways in meant guessing which applied to what.
- The artist popup opens near the search bar instead of floating in the
  middle of the screen, and drops into place rather than appearing. It
  belongs to the thing that produced it, so it should arrive next to
  it. Reduced-motion settings are honoured.

## 2.9.26
- The mixes row on Home is one of each kind now: the sampler, an "If
  you like…", something from your library, and a genre. It used to draw
  four cards from one pool, which meant four variations on the same
  idea sitting side by side.
- Recommendations and genres only appear there once Last.fm has been
  asked — opening Home won't start a fetch. Without them the row fills
  from your library instead, so it's never short.
- The full Mixes page is unchanged; it still shows everything.

## 2.9.25
- The dive screen is no longer blank during a Multi-Dip. It used to be
  fed artwork by the catalogue read, and moving dips onto search
  removed that source without replacing it — so the longest job in the
  app ran against an empty field. Each artist's photo now shows as they
  are searched.
- "If you like…" does the same with the artist you named.

## 2.9.24
- Re-running a mix now refreshes its cover. Covers were only ever set
  on a brand-new playlist, so artwork made by an older version of the
  app stayed wrong forever and rebuilding the same mix wouldn't correct
  it. Only playlists DeepDive is recorded as having made are refreshed
  — artwork you set yourself stays yours.

## 2.9.23
- Fixed: Multi-Dip covers had no artist photos. Two lookups returned
  two different artist shapes — `searchArtists` normalised its results
  and `findArtist` handed back Spotify's raw object — so which fields
  existed depended on which one had run. There's one shape now, used by
  both.
- The DeepDive mark no longer sits on a dark disc. The disc kept a
  solid mark from vanishing against a photograph of its own tone, but
  on a pale sleeve it read as a grey blob stuck in the corner. A shadow
  does the same job and only shows where the artwork is light.

## 2.9.22
- A few new artists since the last look are now looked up quietly
  rather than prompted about. Liking three albums shouldn't put "look
  up 3 more artists" under a wall of genres every time the page opens.
  Above fifteen it's still a choice, since the wait is real.
- Fixed: searching genres and then pressing "Show all" kept the search
  applied, with no visible way back out. Expanding or collapsing clears
  it, and the search box has a clear button.
- The track-count picker offers the standard steps only. Showing the
  real count was the same open-ended option wearing a number — 1,044
  tracks is eleven requests and a playlist nobody plays end to end.
- "If you like…" covers use the artist the card is named after.
  "If you like Oliver Tree" was showing blackbear, who is one of the
  similar artists rather than the seed.

## 2.9.21
- Removed "All" from the track-count picker. A generated card can hold
  fourteen hundred tracks and every hundred is a request when the
  playlist is created, so an open-ended option was the wrong thing to
  leave sitting there. The whole mix is still reachable, as its actual
  count — a number says what you're about to make.
- An "If you like…" mix now uses a photo of the artist you named, since
  that's what defines it. It was showing one album cover from the
  result and a title that truncated to "If you like Lei…".

## 2.9.20
- A dip on a small artist now gives you everything they've released,
  best known first, instead of a stub. Last.fm only ranks what people
  have actually played, so a band with a handful of played tracks was
  coming back at seventeen minutes against a target of sixty.
- The catalogue read this needs is cheap precisely when it's needed: an
  artist with few known tracks has few releases.
- Nothing is trimmed in that case — for an artist that small the deep
  cuts are most of what there is. The ranking still orders the tracks
  it knows, and the rest follow.

## 2.9.19
- Fixed: a dip could include tracks by a different band of the same
  name. Spotify has two artists called Provoked, and the search
  verified the credit by name — which treats them as one act. It
  matches on the artist's id now, and a Multi-Dip resolves each name to
  an id before searching.
- Dips are no longer called "in an hour". An hour is the target, not a
  promise: a band with seven tracks gets seventeen minutes, and the
  name claimed otherwise. The subtitle gives the real length.

## 2.9.18
- Fixed: creating a playlist from a dive failed with "news is not
  defined". Adding cover art to that path in 2.9.16 referenced a
  variable belonging to a different function.
- Added a check for that shape of mistake: an identifier used inside
  one result handler but declared in the other. Every suite stayed
  green while this was broken, because source-text assertions can't see
  scope.

## 2.9.17
- The DeepDive mark is top left on playlist covers, opposite the kind.
- Fixed: it wasn't appearing at all. The path was relative to the app
  page, where `assets/` doesn't exist, and a missing logo is
  deliberately not fatal — so the first covers shipped without one and
  nothing said so.
- It sits on a dark disc, since a solid mark disappears against a
  photograph of the same tone.

## 2.9.16
- Playlist covers are built around the artist now. One artist gets
  their photograph filling the square; the DeepDive mark sits bottom
  right and the kind — Dip, Dive, Multi-Dip — sits top right.
- Only a Multi-Dip splits the square, one panel per artist, because
  that split is what says it's a bill rather than one artist.
- Photographs are cropped to fill rather than stretched, so a portrait
  shot isn't squashed into a square.
- Library mixes and genres still use album art, since there's no artist
  to show.

## 2.9.15
- **Dips and Multi-Dips no longer read an artist's catalogue.** Last.fm
  already knows which tracks matter, so Spotify only has to make each
  one playable: roughly eighteen requests for an hour, against the
  forty to eighty releases a catalogue read costs for the same artist.
- It uses a different quota group, too. Album tracklists are the first
  thing to run out; search is usually still answering when they've
  stopped — which is exactly when you want a dip.
- A Multi-Dip only searches as deep as each artist's share of the night
  needs, so a three-artist bill went from the most expensive thing in
  the app to one of the cheapest.
- The duplicate check survives: search results carry ISRC, so a dip
  still knows what you already own and the familiarity setting still
  works.
- An artist Last.fm doesn't know falls back to the catalogue rather
  than producing nothing.

## 2.9.14
- A Multi-Dip stopped by Spotify's limit now stops properly. It used to
  keep going after the limit was hit, failing each remaining artist in
  turn — several minutes to arrive at the same answer — then hand the
  whole night to whoever happened to be read first.
- The result says what's missing: how many of the bill were built, who
  was left out and why, and that the night is therefore shared between
  fewer people than you asked for.
- API errors no longer show a raw endpoint URL. The URL is kept for
  diagnostics, which is where it's useful.

## 2.9.13
- **Found the cover art bug.** Catalogue tracks carry a single
  `album.image_url`; library tracks carry `album.images[]`. The cover
  builder only read the second, so a Multi-Dip found no artwork at all
  and gave up without a word. Both shapes are read now.
- Cover failures are visible. They were logged to a console nobody has
  open, which is why this went three builds unexplained. A cover still
  can't turn a built playlist into a failure — it reports and moves on.
- "Look up N more artists" now uses the full screen. It ran with no
  progress display at all, which was worse than the first fetch.
- Searching genres no longer closes the keyboard on every letter. The
  whole section was re-rendered per keystroke, which rebuilt the input
  and lost focus; only the cards repaint now.
- The per-artist song count is behind a button and only shown once set,
  so a bill row reads name, More, Less, remove.

## 2.9.12
- Fixed: pressing Multi-Dip on a new artist added them to the bill from
  last time. Coming in from an artist means "build a night around this
  one", so it starts fresh — and a bill that's been built is cleared,
  because it's spent.
- Removed the saved-bills list. A lineup is a one-off; reloading a past
  one is a case that sounds useful and isn't. Its storage went too.
- The Multi-Dip build and "If you like…" now use the full screen a dive
  gets. Both wait on the network for a while, and reporting that under
  a form reads as nothing happening. Multi-Dip shows the bill's overall
  progress rather than one artist's, and can be stopped.

## 2.9.11
- Fixed: a Multi-Dip produced twenty tracks by the first artist and
  nobody else. Every built mix was being capped at twenty tracks — a
  decision that belonged to the sampler, where a few songs each from a
  dozen artists is the point. Applied to a three-hour bill in
  openers-first order, the first twenty tracks were all one artist.
- The same cap was silently trimming Build your own and dips. A mix
  that has decided its own length keeps it now; only the sampler asks
  for twenty.

## 2.9.10
- The missing cover permission is now reported when you open the app,
  not at the end of a job. It appeared after a Multi-Dip had already
  spent several catalogue reads — telling you about a fixable problem
  at the one moment it's expensive to fix.
- It's a banner on Home, Dives and Mixes with a Reconnect button, and
  it can be put off for the session. It comes back next time, because
  the covers stay missing until it's dealt with.

## 2.9.9
- Fixed: a Multi-Dip could be named after the wrong artist. The name
  took whoever was last on the list and called them the headliner —
  correct when position set the weighting, wrong since 2.9.7 replaced
  position with More and Less tags. A bill could come out as "Frank
  Sinatra and support" while containing mostly Norah Jones.
- There's only a headliner if you tag one. An untagged bill is named
  after everyone on it, since that's what it is.
- The summary now says how many tracks each artist contributed, so a
  name that doesn't match the contents is visible rather than a guess.

## 2.9.8
- Fixed: a Multi-Dip started from an artist's popup lost that artist.
  The popup has a name, not a resolved artist, and storing the name as
  the id meant the catalogue read asked Spotify for an artist whose id
  was "Frank Sinatra" — which fails. The artist was dropped and the
  night was built from whoever was left.
- Anyone left out is now named under the result. The failure used to be
  written into the progress line, which the next artist immediately
  overwrote, so a bill of two could quietly become a bill of one.
- An artist whose catalogue came back empty is reported too, rather
  than silently vanishing.

## 2.9.7
- Playlist covers are no longer optional. The permission is part of the
  standard set, so new connections just get it. Anyone connected before
  it was added sees **DD-SCOPE** once with what to do about it, rather
  than covers quietly never appearing.
- Finding genres and finding recommendations now take over the screen
  the way a dive does. Both spend a few hundred requests over a minute
  or two, and running that behind a line of small text looked broken.
- Fixed: the options icon did nothing on "If you like…", same as it did
  nothing on Multi-Dip. Gone from both.
- Added a search to the genre list, which runs to dozens once the broad
  tags stop hiding the rest.
- Multi-Dip weights by tag rather than by position: everyone shares the
  night evenly unless you tag someone **More** or **Less**. Getting the
  billing order right used to be compulsory before the feature would
  behave. Pressing an active tag clears it.
- The landing page called the recommendations panel "Music you own and
  forgot", which describes a different feature from the one in the
  screenshot beside it.

## 2.9.6
- Added playlist cover art, built from the album images of the songs
  inside the playlist. Off by default; turn it on in Settings.
- **Nobody has to reconnect unless they want it.** Uploading needs an
  extra Spotify permission, and asking for it up front would make every
  existing user reconnect for something most will never use. It's asked
  for at the moment you switch it on.
- Covers are decoration, so nothing about them can break a build: a
  missing permission skips silently, a failure is logged rather than
  shown, and a playlist that already existed keeps whatever cover it
  had.

## 2.9.5
- Any artist on a Multi-Dip bill can be pinned to an exact number of
  songs — four for the opener you've never heard, twenty for the one
  you came to see. Everyone else still shares the night by billing.
- Pinning someone doesn't shorten the night: their time comes off the
  top and what's left is shared among the rest, so a three-hour evening
  stays three hours.
- Added a check for the custom cover art question at
  `/DeepDive/art-check.html`. It answers whether album artwork can be
  read back off a canvas, which decides whether the feature is possible
  at all.

## 2.9.4
- Multidip is spelled **Multi-Dip**.

## 2.9.3
- Fixed the Multi-Dip bill. It was reusing the row built for pins and
  history — a name and one button — where it needed a name, a position,
  an order control, a headliner marker and a remove button. The name
  and the controls ended up on top of each other. It has its own row
  now, and a long artist name truncates rather than pushing the buttons
  off the edge.
- The options gear did nothing on Multi-Dip, because it opens settings
  for a dive and there's no dive about to happen. It's gone from that
  screen; the settings that matter there are already on the page.
- Each artist shows their position on the bill, so the running order is
  readable rather than implied.

## 2.9.2
- **Multi-Dip** is offered in the artist popup alongside Dip and Dive,
  and starts with whoever you just searched already on the bill.
- It was called Concert prep on the Dives page and would have been
  Multi-Dip in the popup. One name now: Multi-Dip.

## 2.9.1
- **Songs you already own** is now a setting on dips and concert prep,
  rather than a separate feature: mix them in, start with what you
  know, or leave them out. Before a show the ones you don't know are
  the ones that need the work.
- In a show it applies per artist, since what you already own differs
  between the headliner you have three albums of and the opener you
  have none of.
- Owning an artist's whole catalogue falls back to including them
  rather than producing an empty set.
- Bills are saved to history. Building the same lineup twice updates
  one entry instead of making two, and a saved bill can be loaded back
  or removed.

## 2.9.0 — The rework, finished, with concert prep

Joseph's call. 3.0 stays reserved as the final release; this is the
rework landing, with concert prep alongside it.

- **Multi-Dip.** Add everyone on the bill, openers first, say how
  long the night is, and DeepDive builds the whole evening in the order
  you'll hear it. Each artist gets a share weighted by billing — the
  headliner gets the most, the opener enough to recognise a few songs.
- Billing order is editable, since a search arrives in whatever order
  you typed it and the order is the point.
- One artist failing doesn't lose the others already read.

**Dropped: setlist.fm.** It cannot be called from a browser — blocked
on two engines from the real origin, a rejected preflight before the
key is ever seen. The alternatives were a server, which this project
has refused throughout, or a wrapper that would only fix the packaged
Android build and split what DeepDive is. Real setlists would only have
improved which songs got picked; the weighting, the running order and
the library knowledge are the feature, and they all survive.

Everything since 2.5 ships with this: Home, Dives and Mixes as separate
destinations, Settings rebuilt, a continuous desktop layout, forty-odd
mix types, Build your own, per-feature blocking, self-diagnosis, and
the Last.fm work — dips, recommendations and genre mixes.

## 2.8.66
- The same Last.fm error was written two different ways. Now written
  once.
- Added a release rule: every readable string gets rewritten before a
  release, so the app doesn't sound machine-written. Recorded with the
  actual tells found in this codebase rather than a vague instruction.

## 2.8.65
- Fixed the genres cache properly. It was a race, not a storage
  failure: loading set the cache to an empty object, awaited the store,
  then replaced the cache with a merged one. Mixes renders three
  sections at once, so the second and third callers took the empty
  object and held a reference to something the first then discarded —
  permanently empty for the life of the page. Concurrent callers now
  share one load, and loaded data is merged in place rather than
  replacing the object.

## 2.8.64
- Suggestions no longer reload every time you switch tabs. Your top
  artists and recently-played were re-read on each visit to Home or
  Dives — two Spotify requests to rebuild an answer that moves over
  days, and the row reshuffled while you were looking at it. Held for
  the session now; the refresh control still goes back to Spotify.

## 2.8.63
- Genres should no longer ask to be found again after a reload. The
  rehydration checked the cache once per artist — sixteen hundred round
  trips to rebuild a map the cache already is — and now reads the whole
  thing in one go. If it still prompts, the panel says how many artists
  it already knows, which will say where the problem is.
- Added "Show all genres". The broad tags — rock, pop, alternative —
  always outrank subgenres by track count, so shoegaze and midwest emo
  sat below fourteen coarser ones on a page that advertises exactly
  those.
- Added "Worth another listen" to Recommended: one mix drawn from every
  similar artist you own a little of and rarely play. The per-artist
  cards each answer "if you like X"; this answers what they imply.

## 2.8.62
- Added **"If you like…"** to the Recommended row: name any artist and
  DeepDive builds a mix from the ones in your library that resemble
  them. You don't have to own the artist you name — asking "if you like
  Radiohead" while owning no Radiohead is the more interesting
  direction, since what matters is what comes out.
- Replaced the landing page screenshot with one taken after the Order
  layout fix.

## 2.8.61
- Fixed: in the mix dialog, "Order" sat inline beside the last track-count
  pill instead of starting its own row. The container carried
  `.card-len`, which is a wrapping flex row, and the options render
  their own rows inside it — so the labels became flex items too.
- The landing page no longer claims "no account, nothing installed".
  A Spotify Client ID is required; it says so, and gives the reason —
  nothing you listen to is pooled with anyone else's.
- Added recommendations to the page: an "If you like Oliver Tree" item
  and a panel of its own. It was the newest feature, visible in the
  device row, and never mentioned in the copy.
- The duplicate check within your own library is mentioned for the
  first time. It's the app's original premise and the page had never
  said it existed.
- Removed the landing page's copy of the sampler styles, dead since
  2.8.25.

## 2.8.60
- Swapped in the correctly cropped results screenshot, and corrected
  the height declared for it — a stale one reserves the wrong space and
  the page jumps as the image loads.
- Added a check that every declared image dimension matches the actual
  file, since each screenshot swap is a chance to leave one behind.

## 2.8.59
- The results panel now shows a Houseghost dive, which has all three
  outcomes on screen — already yours, yours under a different release,
  and new. The previous screenshot only showed two, so the copy could
  finally name the middle case the app exists for.

## 2.8.58
- Leisure Hour leads the device row; the second panel shows a VIAL dive
  rather than repeating the Mixes screen that already appears above it.

## 2.8.57
- The landing page shows three different screens — Home, a dive, and
  Mixes — instead of the same dive photograph three times. Two of them
  are the app's own interface rather than an artist.
- Added a wordmark and an "Open the app" link at the top. The page had
  neither, so a first-time visitor arrived with nothing telling them
  what they'd found.
- The results section no longer quotes the numbers off its screenshot.
  One person's library isn't the product's claim; the image is an
  example of the screen, nothing more. Same for the figures band.
- The footer credits Joseph with GitHub, LinkedIn and Buy Me a Coffee.

## 2.8.56
- Landing page rebuilt on stats.fm's structure: a text-led hero with
  three device screens beneath it, a figures band, a plain feature
  list, two alternating panels, a closing panel, and a real footer with
  columns. Their green becomes DeepDive's blue — the structure is
  borrowed, the identity isn't.
- **No artist photograph is used as page imagery.** They appear only
  inside device frames, as examples of the app running, which is how
  stats.fm shows album artwork too.
- Fixed: the link preview image was an artist photo, which is a
  headline use by any reasonable reading. It's the app icon now.
- Every pictured artist is named in the footer, with the endorsement
  disclaimer.

## 2.8.55
- The landing page now credits Spotify and Last.fm, states that album
  artwork and artist photography belong to their respective owners,
  names the artists pictured, and disclaims endorsement. It had no
  attribution at all, which the Developer Terms require regardless of
  the photography question.
- Added a figures band in the manner of stats.fm's — but theirs counts
  a platform and DeepDive has none, so these are what one real dive
  produced, and how much of it leaves your browser. That last figure is
  a zero.

## 2.8.54
- Rebuilt the landing page again. The first attempt fanned three phone
  screenshots across the hero, which is app-marketing wallpaper — the
  default arrangement rather than a decision.
- The page now opens the way a dive does: the artist fills the frame,
  the words sit over the bottom of the photograph, nothing competes
  with the picture. The product's most distinctive screen is a better
  source for the page's design than the template is.
- Replaced the four bordered cards with four plain statements, each
  naming the situation it resolves rather than the feature. A rounded
  box and a matching icon per idea is the SaaS kit; the text reads
  faster without them.
- The copy now covers dips and genre mixes, which the page had never
  mentioned.
- Removed the styles and images the rebuild orphaned.

## 2.8.53
- Rebuilt the landing page around the app itself. The hero is three
  dive screens fanned out — a dive fills the screen with the artist,
  which is the least utility-like thing about this utility and the
  reason anyone remembers it. **"Hear it all."** is the headline.
- Added a section showing a finished dive: three tracks already owned,
  fifty-eight new. The numbers make the argument faster than a feature
  list.
- The tagline now appears consistently in the page title, the link
  preview and the app manifest. There was no description anywhere
  before, so search results and shared links had nothing to show.
- Screenshots compressed from 5.6 MB to 355 KB, sized to avoid reflow,
  with the below-fold one loading lazily.

## 2.8.52
- Pacing no longer persists between sessions. It still slows down after
  each rate limit *within* a run, which is the part that works — but a
  bad afternoon no longer leaves every later dive crawling with nothing
  failing and nothing explaining it. Anything stored by an earlier build
  is cleared on load.

## 2.8.51
- Fixed: tapping an artist showed no popup for anyone who had ever
  ticked "Don't ask again" — which meant Dip did not exist for them,
  since the popup is the only route to it.
- Removed that option. It made sense when the dialog only chose how deep
  a dive went, so skipping it meant accepting a default. Now it chooses
  what to do, and a skipped choice is a missing feature. Any previously
  stored preference is cleared.

## 2.8.50
- Tapping an artist now offers **Dip** and **Dive** as the two things
  the dialog is about, each saying what it does. They were buttons in a
  footer beneath a page of options, which made Dip look like a setting
  rather than a choice.
- The search options moved behind a gear against Dive, since they adjust
  what a dive reads and have nothing to do with a dip.
- Opened from the search bar's options icon there's no artist to act on,
  so it goes straight to the options and hides the choices.

## 2.8.49
- Added **dips** — an artist's best hour. A dip runs the same catalogue
  read and duplicate check as a dive, then keeps only the tracks worth
  keeping, ordered by what people actually play.
- Dip sits beside Dive at the bottom of the artist popup and takes the
  same options.
- Ordered by Last.fm's top tracks, matched on normalised titles because
  the two services spell the same recording differently. Filled to a
  duration rather than a track count: an hour of an artist is a
  meaningful thing to ask for, whereas twenty tracks might be fifty
  minutes or two hours.
- Costs one extra request on top of the dive it already ran. Without a
  Last.fm key it still builds, ordered by catalogue instead — and says
  so if Last.fm can't be reached.
- A recording appearing on several releases only appears once, so a
  deluxe edition doesn't put the same song in twice.

## 2.8.48
- Mixes opens straight into Recommended. The page title and description
  are gone: Dives has neither, the tab already says where you are, and
  each section's own heading said it better than the paragraph above
  them did.

## 2.8.47
- Fixed: Last.fm data was fetched again on every page load. Tags and
  similar artists lived in memory only, so opening the app spent sixty
  or more requests re-learning what it already knew.
- Their terms actually **require** caching — clause 4.4 asks for similar
  artist and chart data to be held for at least a week. That's the
  opposite of Spotify's rule, and carrying the Spotify assumption across
  is what caused this. Now cached to the same persistent store as the
  library for 30 days.
- The session's maps rehydrate from that cache on load, so a reload no
  longer offers to find genres it has already found.

## 2.8.46
- Added **Recommended** at the top of Mixes, the second feature on the
  Last.fm key. Similar artists on their own give you names you can't
  play, so the recommendation is the intersection: artists Last.fm says
  resemble the ones you play most, that you already own and rarely
  reach for. "If you like Norah Jones" is a mix you can press play on.
- Fetched on demand like genres — twelve requests, a few seconds, on a
  button rather than in the background.
- Renamed the original card row to **From your library**. Genres and
  recommendations are mixes too, so calling one of the three "Mixes"
  had stopped meaning anything.
- The Mixes page has a title again. It lost one in 2.8.25 when a
  duplicate heading was removed, and has opened with a bare sentence
  ever since.

## 2.8.45
- Fixed the actual cause of an empty Mixes page: **nothing ever filled
  the library cache** except running a dive or using Settings → Refresh
  library. Anyone who opened Mixes first was told to "open Home and
  it'll cache in the background", which Home does not do — a loop with
  no way out.
- Mixes and Genres now offer a "Read my library" button where you're
  standing, with progress on the button itself.
- Home says something too. Half the suggestions come from the library,
  so without a cache the row was quietly thinner with nothing
  explaining it — the state was already being passed to that renderer
  and never read.

## 2.8.44
- The Genres section had the same silent-empty problem as the mixes row
  and also swallowed the error from reading the cache. Both now say
  which case they're in.

## 2.8.43
- Fixed: an empty Mixes page said nothing. Three separate paths cleared
  the page and returned — no cached library, no cards generated, or an
  exception — so all three looked identical to simply having no mixes,
  and the only explanation went to a console nobody has open. Each now
  says which it is.

## 2.8.42
- Added genre mixes, the first feature built on Last.fm. Tags are far
  finer-grained than Spotify's artist genres — shoegaze, midwest emo,
  riot grrrl rather than "rock" — and DeepDive now builds a mix from
  each one it finds enough tracks for.
- Tagging costs one request per artist, so it never happens in the
  background. Mixes shows what it would cost in requests and seconds,
  you press a button, you watch it, and you can stop at any point and
  keep what's been found.
- Artists are looked up heaviest-first. One you own thirty tracks by
  will carry a genre mix alone; one you own a single track by mostly
  won't, so the first fifty requests produce nearly all the useful
  mixes. A "do the rest" option covers the tail.
- A tag needs a weight of 25 or more and eight tracks behind it before
  it becomes a mix, which keeps out both one-person jokes and genres
  you own too little of.
- Without a key the section explains what it would do and points at
  Settings, rather than erroring or hiding.

## 2.8.41
- Added Last.fm support, the groundwork for genre mixes, dips and
  artist similarity — all data Spotify has removed or deprecated.
- Each user supplies their own API key. Free and instant from
  last.fm/api. A key shipped in the build would be readable by anyone
  opening devtools, pooled across every user, and revocable because of
  one person, so it follows the same model as the Spotify Client ID.
- Entered on the setup screen, marked optional, and changeable in
  Settings. Without a key nothing breaks — the features built on it
  simply don't appear.
- Requests are paced at 250ms, inside Last.fm's five-per-second limit,
  and both their HTTP status codes and their in-body error codes are
  checked, since they use either.
- Tags are normalised before use: "hip-hop", "hip hop" and "HipHop"
  collapse to one genre, and tags describing the listener rather than
  the music — "seen live", "favourites", decade tags — are dropped.
- Added `LASTFM_SURFACE.md`: what we call, what it costs, and why the
  rest of their API is out of scope.

## 2.8.40
- The artist search in Build your own is now the same component as the
  dive search — same field, same dropdown, same keyboard handling. Only
  the source differs: it filters the library already in hand rather than
  asking Spotify, so it costs nothing and can't be rate-limited. There
  should not be two artist searches in the app that look different.
- Track count in Build your own uses the same choices as every other
  mix, with "all" removed. An unbounded custom mix can be thousands of
  tracks, and every hundred is a request when it's created.
- Removed "As found" as an order. It meant "whatever order the generator
  emitted", which isn't something anyone can reason about. Shuffle is
  the default now. The sampler still uses its built order internally —
  each artist led by a track you already liked — because shuffling
  scatters the structure it was assembled around.

## 2.8.39
- Fixed: the artist filter in Build your own was a dropdown holding
  every artist in the library, which is unusable on a phone and barely
  better on a desktop. It's a type-to-search field now, and an
  unrecognised name says so rather than silently matching nothing.
- The match count updates as you type rather than only when a field
  loses focus.
- Made the cost explicit: building a mix reads nothing from Spotify —
  it runs against your cached library. Only creating the playlist makes
  requests, at one per hundred tracks, and large mixes now say so.
- Removed "Always create a new playlist". Reusing a playlist of the same
  name is the behaviour rather than an option, so re-running a mix
  updates it instead of leaving duplicates behind.

## 2.8.38
- Many more mix types. The set was fifteen recipes plus year and decade
  cards, almost all of them about *when* a track was liked or released.
  Added the other axes the cache already knows about: small hours, one
  each, albums you went deep on, loose ends, the three-minute rule, two
  names on the label, one name only, there on day one, took your time,
  an artist retrospective in release order, that one afternoon, cards by
  year of release, and one per season. A library like Joseph's now
  generates around forty rather than twenty-four.
- Added **Build your own**, beside the sampler at the head of the row.
  Era, year range, year liked, artist, collaborations, one-per-artist,
  length bounds, ordering and a cap — combined however you like, so a
  mix nobody wrote a card for is still reachable.
- The builder only offers years and artists that exist in your library,
  and shows a live count as you narrow, so an over-tight combination is
  obvious before you commit rather than after.
- Random picks below those two went from six to ten.

## 2.8.37
- Blocking is now per feature. It was one list applied to dive
  suggestions and the sampler pool but to no other mix — so a blocked
  artist was barred from one kind of mix and left in all the rest, which
  was an accident of where the filter happened to be written rather than
  a decision.
- Blocking from an artist tile means dives. Mixes are blocked separately
  from Pins & blocked, where each blocked artist now has a Dives and a
  Mixes checkbox. Turning both off removes the block entirely.
- Mix cards honour the mix block, which they never did before — it's
  applied to the source rather than taught to fifteen card builders.
- Pinned artists can be blocked as well as unpinned. Their tiles only
  offered unpin.
- Existing blocks are read as blocking both, since that is what they
  meant when they were written.

## 2.8.36
- Fixed: revealing a tile's actions worked, but the overflow control
  stayed put on top of them. It is absolutely positioned over the right
  edge, which is exactly where the revealed buttons appear — so it
  covered the unpin button it had just uncovered. It now steps aside
  once open.

## 2.8.35
- Reworked the tile overflow rather than patching it a third time. Two
  structural faults remained, either of which killed the button on its
  own:
  - It was only visible below the mobile breakpoint, with a hover reveal
    above it. So the behaviour depended on window width, and the half
    that was broken was the half most people saw.
  - Handlers were bound per render. Pinning an artist repaints the pins
    alone, and those fresh tiles came back with nothing attached — which
    is exactly the case that failed.
- One control at every width, no hover reveal, and the click handler is
  delegated once from the document so no repaint can orphan it.

## 2.8.34
- Fixed: the "…" button on tiles did nothing. The pin and remove buttons
  were hidden with `opacity:0`, which hides them visually while leaving
  them in the layout and still clickable — so the invisible buttons sat
  exactly where the overflow control is and swallowed every tap meant
  for it.
- That also meant the width was never actually reclaimed, which was the
  entire point of moving them behind an overflow. On touch they now
  leave the layout completely until revealed.

## 2.8.33
- Pins, blocked artists, dive history and playlist cleanup now use
  filled rows, matching track rows and settings rows. They were a
  bordered list, which is the outlines-over-fills problem the rest of
  the app moved away from.
- Their actions stay visible rather than moving behind an overflow.
  Unlike a tile — two buttons competing with an avatar and a name in a
  230px grid cell — these are full-width rows where acting on the entry
  is the whole point, and most carry a single button that hiding would
  only add a tap to.
- Removed the gold and teal label classes and the rule spans from every
  heading. They stopped meaning anything when headings were restyled
  from pills to plain type, and left markup implying colour-coding that
  no longer exists.

## 2.8.32
- Pin and remove now sit behind an overflow button on each tile rather
  than taking width on every row for actions used occasionally. On touch
  they were permanently visible, since there is no hover to hide behind.
  One row opens at a time and tapping elsewhere closes it.
- Run settings were already in the artist popup — all seven have been
  there since the intent chooser was built — so that item was marked
  done rather than rebuilt.

This closes Session 3. The rework itself continues — Sessions 4 and 5
are still ahead, and 2.9 is reserved for when it's actually done.

## 2.8.31
- The keyboard now closes when you submit a search. On a phone it stayed
  up over the dive screen that had just opened, covering the thing you
  searched for.
- Added a refresh control to the suggestion row. It draws a different
  handful from a pool three times the size of the row, so it costs no
  requests — the candidates were already gathered and thrown away.
- Added a random dive: picks from the artists on screen, so it can't
  offer something already blocked or filtered out.
- Added an API trouble banner. The suggestion row touches Spotify on
  every load and is the first thing to go quiet, so when it fails the
  page now says what happened — with an error code, and a button that
  runs the real diagnosis and clears the banner if things have
  recovered. Previously the row just came back short and nothing
  anywhere explained why.

## 2.8.30
- The desktop layout is continuous rather than stepped. The measure was
  fixed at 880px, then 1080px above 1280px wide, and tile columns
  snapped from three to four at the same point — so every width in
  between was either cramped or half empty. The measure is now
  `clamp(860px, 88vw, 1440px)` and the grids fill by available width, so
  the column count follows the window instead of jumping.
- Home's preview counts read from the same rule as the CSS rather than
  their own copy of the breakpoints, so a preview row fills at any
  width.
- Removed the "More ways to dive" label — the rows say what they are —
  and gave the group real clearance from the tiles above it.

## 2.8.29
- Reworked "More ways to dive" on the Dives page. It was three identical
  pills with a single warning floating above all of them, so a full
  library scan — the most expensive thing in the app — looked exactly
  like opening a list of pins. They're now rows that each say what they
  do, with the cost attached to the one that has it, matching the
  settings rows.

## 2.8.28
- Fixed: the support-link switch looked broken. The rebuilt settings
  page renamed the wrapper class, and the checked-state styling was
  scoped to the old one — so the checkbox toggled underneath while the
  switch never moved.
- Fixed: the GitHub link in the footer pointed at the repository rather
  than Joseph's profile. It's a credit, not a project link.

## 2.8.27
- Settings rebuilt. It was headings above loose buttons — the shape of a
  form rather than a list of things you can change — with every
  description floating unattached to the control it described. It is now
  grouped rows on filled surfaces, the same vocabulary as tiles and
  track rows, with the control on the right of the thing it controls.
- Controls that can't share a line with a label on a phone — the theme
  picker, the Client ID field — get their own row instead of being
  squeezed alongside.
- Removed the full library scan, pins and history from Settings. Dives
  has owned them since 2.8.24 and listing them in both places was
  duplication.
- Added a footer crediting Joseph, with GitHub and LinkedIn links.

## 2.8.26
- Fixed: the mixes grid collapsed into a staircase of odd-width cards on
  mobile. Removing the old sampler button styles deleted the rule's
  selector line but left its declarations and closing brace behind, and
  from that stray brace onward the browser parsed the rest of the
  stylesheet as garbage — so every rule below it, the mixes grid
  included, stopped applying.
- Added a structural check on both stylesheets: braces must balance,
  there must be no stray closing brace, and no declarations may sit
  outside a rule. Nothing would have caught this otherwise — the app
  booted, and every suite asserts against source text rather than
  parsing the CSS.

## 2.8.25
- The sampler is now the first card in the mixes grid rather than a
  full-width strip below the suggestion row. It is a mix like the
  others, and sitting apart made it look like a different kind of thing.
- Fixed: Mixes rendered its own heading and the card row rendered
  another, so the page said "Mixes — from your library" twice.
- Fixed: the sampler's artist pool was only built while loading
  suggestions, which Mixes doesn't do — so its card would never have
  appeared there. It is now built wherever cards are drawn, from the
  same cached read.
- Fixed: the pool was being reassigned to its own trimmed output on
  every render, so it shrank to twelve artists and stopped being a pool
  to draw different handfuls from.
- Home's preview counts follow the grid instead of being fixed. Four
  items is a full row on a phone and a half-empty one on a desktop grid
  four across, which is why Home looked unfinished at width.

## 2.8.24
- **Home is a summary.** It had become the whole app on one page, which
  is why everything else was hard to find — there was nowhere else to
  look. It now carries the search field, a short row of pins and
  suggestions, and a taste of your mixes, each linking through.
- **Dives** is a destination of its own: search, the full pin and
  suggestion lists, the full library scan, dive history, and pins and
  blocked artists.
- **Playlists are now Mixes**, with the sampler living alongside them.
- Both navigations carry all four destinations — the bottom bar on
  mobile, the top bar on desktop.

## 2.8.23
- Fixed: a mix could contain both the censored and uncensored cut of the
  same song. A clean edit is a genuinely different recording — its own
  ISRC, a title differing by one annotation — so the duplicate collapse
  correctly kept both. Correct for a dive, where you might want either;
  wrong for a mix, where it means the same song twice with one version
  bleeped. Mixes now keep the uncensored cut when both appear.
- Changed: Spotify links open the web player. They used to navigate to a
  `spotify:` URI and race a timer against the page being backgrounded to
  decide whether the desktop app had taken it — but a browser prompting
  "open this app?" backgrounds the page itself and cancels the fallback,
  and a blocked custom-scheme navigation fires nothing at all. Someone
  without the desktop app got neither the app nor the website. The web
  player works for everyone and offers the hand-off itself.

## 2.8.22
- Fixed: including guest appearances still pulled entire albums by other
  artists. Ownership hung on `album_group === "appears_on"` from the
  artist-albums listing, and when that optional field was absent the
  code fell back to `album_type` — which is "album" for an album, so the
  guest check never fired. Ownership is now decided from the album's own
  `artists`, which is always present: if the artist isn't credited on
  the release, only their tracks are kept. This also catches
  various-artists compilations, which were never tagged `appears_on`.
- The catalogue read is now instrumented, and diagnostics shows how many
  releases weren't the artist's own and how many tracks were dropped as
  uncredited. Whether this filter engaged was previously unobservable,
  which is how it stayed broken.
- Fixed: cancelling a sampler left "(33%) Working" in the tab title, so
  it looked stuck. Hiding the screen did reset the title; the run's
  in-flight progress callbacks then set it straight back.
- Removed the track count from playlist cleanup — it read 0 for
  everything.
- Changed: liking or building now reports in a dialog in the middle of
  the screen, and dismissing it returns home. It used to be a banner
  above the buttons, leaving a results list that had already been acted
  on sitting there inviting a second press.

## 2.8.21
- Rolled the version back into 2.8.x. 2.9 is reserved for the finished
  rework and was claimed early; everything shipped as 2.9.0–2.9.15 is
  renumbered 2.8.4–2.8.19.
- Added self-diagnosis. When a dive fails, DeepDive now checks itself
  before reporting anything: it clears a remembered rate-limit pause
  that has already lifted, and clears learned pacing left over from a
  rate limit that stopped happening — both of which caused failures
  during development that looked like Spotify problems and weren't.
- If it repairs something it says so and offers to retry. If it can't,
  it gives a short error code — DD-QUOTA, DD-RATE, DD-AUTH, DD-FORBID,
  DD-NET — with plain-language advice for each, so "it broke" becomes
  something reportable.
- The endpoint test now reads as a speed test as well as a pass/fail:
  it measures what a request actually costs and keeps a rolling
  estimate.
- Dives use that estimate to show time remaining while reading
  releases, instead of a bar moving at an unknown rate. A slow dive and
  a stuck dive used to look identical.

## 2.8.19
- Fixed: the endpoint test reported DeepDive's own throttle as Spotify's
  response time. `_request` paces before it fetches, and the probe timed
  the whole call — so a self-imposed 1200ms wait looked like a slow API.
  Response time and our own waiting are now shown separately.
- The endpoint test now says outright when pacing is heavy, with what it
  costs on a 40-release artist and where to clear it. Learned pacing is
  remembered across sessions and only ever rises on its own, so a dive
  can be five times slower than usual with nothing failing and nothing
  on screen explaining why.

## 2.8.18
- Added an endpoint test under Advanced → Diagnostics. It fires one
  request at each Spotify endpoint DeepDive uses and reports the status,
  including the quota reason when there is one, then says what the
  pattern means: everything refused with a quota error, everything
  rate-limited, some groups refused while others answer, or all clear.
- It doesn't retry. Every other path hides a 429 behind retries, which
  is right in normal use and useless when the question is which
  endpoints are refused — and retrying would spend more of a budget
  that's already short.
- Fixed public ids and 350ms pacing, so a failure means the endpoint
  rather than the data, and the test can't be what trips the limit it
  then reports.

## 2.8.17
- Fixed: the sampler asked for `/artists/{id}/top-tracks` once per
  artist and fell back to search each time it was refused. That endpoint
  is deprecated and refused for the whole app, not per artist, so every
  sampler run spent eight to twelve guaranteed-failing requests to learn
  something already known. The first refusal is now remembered for the
  session.

## 2.8.16
- Settings reorganised. It was nine sections, most of them a heading
  above a single button, in no particular order — Appearance and Theme
  were separated by Playlists, and "Manage" said nothing about the pins
  inside it. Theme and the support-link switch are now one Appearance
  section, and the pins section is named for what it contains.
- Added an **Advanced** section, collapsed by default, holding anything
  that is irreversible, asks for a credential, or is only meaningful
  when something has gone wrong: Client ID and Redirect URI, backup
  import/export, Reset pacing, and the build-number toggle.
- Added: a switch for the build number in the top bar, off by default.
  It reads well and has settled several "is this deployed yet?"
  questions, but it is developer furniture.
- Added Spotify attribution, which the Developer Terms require and which
  was missing from the app entirely.

## 2.8.15
- Fixed: the desktop layout sat slightly left of centre. A centred block
  is centred inside the space the scrollbar leaves, so any page long
  enough to scroll loses about eight pixels on the right. The scrollbar
  gutter is now reserved on both sides, which also stops the page
  shifting sideways when a short view becomes a long one.
- Section edges now share one gutter variable rather than each element
  carrying whatever padding it happened to have.

## 2.8.14
- Added a desktop layout. Every breakpoint in the stylesheet was
  `max-width`, so the base styles were a 760px column that a wide screen
  simply centred — two thirds of the display empty — and because the tab
  bar is hidden above 640px, desktop had no navigation at all.
- The tab bar becomes a fixed left rail at 900px and up. Same markup, so
  nothing in the app logic knows which layout is showing.
- Tiles go to three across at 900px and four at 1280px; playlist cards
  do the same. The content measure widens to 880px, then 1080px.
- The measure stays bounded rather than filling the display. Both
  reference points Joseph gave keep content in a readable column at
  width, and the tile vocabulary reads as sparse stretched across a
  1920px screen.
- The results screen's docked actions now clear the rail instead of
  sitting under it.

## 2.8.9
- Added: the build number now shows in the top bar on every screen. It
  was only at the bottom of Settings and in diagnostics, which made it
  easy to test a stale cached bundle after a push and draw the wrong
  conclusion from the result.

## 2.8.8
- Fixed: a quota limit was being retried like a rate limit. Both arrive
  as 429, but they mean different things — Spotify's July 2026 change
  added a `reason` field so they can be told apart, and DeepDive was
  parsing it off the response and then ignoring it. A `QUOTA_EXCEEDED`
  429 now stops immediately instead of retrying ten times over two
  minutes, since every retry was guaranteed to fail and spent more of
  the budget that was already gone.
- The message says what actually happened. Spotify groups endpoints into
  separate budgets, which is why the home screen can load instantly
  while a dive can't start at all: reading a catalogue draws on a
  different budget from your library and listening history.

## 2.8.7
- Fixed: the app could report itself rate-limited while everything else
  loaded instantly, and stay that way. A sustained 429 stores when the
  pause lifts, taken from `Retry-After`, and only a *successful* response
  clears it — but the flag aborts dives, samplers and scans before they
  issue a request. So it blocked the very calls that would have cleared
  it, and with Home served from cache nothing made a live call at all.
  The lockout held itself in place until the stored time expired,
  however wrong it was.
- The pause is now re-checked with one cheap request on startup, and the
  banner has a "Check again" button. A success clears it immediately.
- A stored pause is capped at one hour rather than trusting a
  `Retry-After` verbatim. Self-correcting: if the ban really is longer,
  the next attempt earns a fresh 429.

## 2.8.6
- Fixed: removing a playlist used `DELETE /playlists/{id}/followers`,
  which is deprecated in favour of Remove Items from Library. Every
  other deprecated endpoint we tested returns 403 in Development Mode,
  and all three callers swallow errors to keep a bulk cleanup running —
  so playlist deletion was most likely failing silently. It now uses
  `DELETE /me/library`, which needs no new scope.
- Added `API_SURFACE.md`: every endpoint DeepDive calls, checked against
  the OpenAPI schema, with the deprecated ones to avoid, the scopes we
  hold, where we're out of line with the Developer Terms, and where a
  dive's requests actually go.

## 2.8.5
- Fixed: dives tripping Spotify's rate limit partway through and taking
  a 15-second penalty. The adaptive throttle started at zero and only
  rose *after* a 429, so every fresh session sprinted into the limit
  first — the exact "penalty box first, slow afterwards" outcome it was
  written to avoid. It went unnoticed because a learned value persisted
  across sessions and quietly protected later dives; 2.8.4 added decay,
  which removed that protection and brought the sprint back.
- Catalogue reads are now paced from the first request: 250ms normally,
  350ms for wide reads including guest appearances. A 60-release artist
  spends about 15 seconds on pacing, which is less than a single
  rate-limit penalty and, unlike one, predictable.

## 2.8.4
- Changed: the results screen leads with the artist. Full-bleed photo,
  name beneath it, and colour-coded counts — duplicates in teal, new in
  gold, already liked in white. The photo fades and drifts as you scroll
  into the lists rather than holding the screen.
- Changed: the three actions — Like Songs, Create Playlist, Both — are
  docked at the bottom and stay put while you scroll, with Back to home
  on its own row beneath them. The decision is the point of the screen,
  and scrolling to the end to reach it was friction.
- Fixed: learned rate-limit pacing persisted forever. `setMinimumPacing`
  only ever raises, and the value is stored across sessions, so one wide
  "everything they've touched" dive or one afternoon of 429s
  permanently slowed every later dive — including standard ones, which
  spend it on one request per release. `resetPacing()` existed for this
  and was never called from anywhere. Pacing now decays after six hours,
  and Settings has a Reset pacing control.

## 2.8.3
- Rebuilt demo mode. It previously substituted a fixed artist list into
  the suggestion row and drew it with the pre-2.2 `pill` markup — a UI
  the app no longer has, so any screenshot taken from it advertised the
  wrong product. It also couldn't stage anything but Home.
- Demo screens now run ahead of every auth check and make no Spotify
  calls at all, so the app can be photographed with the quota locked or
  with no account: `?demo=home`, `?demo=results`, `?demo=sampler`,
  `?demo=scan`, and `?demo=index` for a menu of them.
- Each screen renders through the real renderer with fixed data, rather
  than a second copy of the markup that can fall behind it.
- No artwork URLs anywhere in the demo data — tiles and rows use the
  app's own gradient-initial fallback. Self-contained, nothing to rot,
  and no other artist's album covers on a marketing page.
- Changed: the pre-dive spinner reads "Starting…" rather than "Starting
  dive…", since a sampler isn't a dive.

## 2.8.2
- Changed: the sampler now waits behind the spinner for its first two
  artist photos before opening, the same way a single dive waits for
  one. It can't preload all 8-12 without a visibly long spinner, so the
  rest stream in as they load. Two rather than one, so the opening
  rotation has somewhere to move to. The URLs are already in hand from
  the suggestion row, so this costs downloads, not requests.

## 2.8.1
- Changed: the results screen was the last place the original Flask
  design showed through, and it has been brought in line with the rest
  of the app.
  - Section headings were tracked-out uppercase monospace pills beside a
    hairline rule. They are now plain Inter headings, matching Home.
    This markup is shared, so Settings, History, Pins and scan results
    all move with it.
  - Track rows were a bordered list with a coloured spine per row —
    outlines, against the app's "fills, not outlines" direction — and
    carried no artwork on the one screen where every line has an album
    cover. They are now filled rows with the art flush to the left edge,
    and the whole row toggles its checkbox.
  - Album artwork is carried through the catalogue read to make that
    possible. It was already in the response; nothing extra is fetched.
  - The summary line was a meta string of counts joined by middle dots.
    It now says what was found in sentences.
  - Three primary buttons competed for the same action. There is one
    primary now, and each button names what it does.

## 2.8.0
- Changed: compilations and "appeared on" are now two separate choices.
  A greatest-hits record is the artist's own work; a various-artists
  compilation they guest on once is somebody else's. They were a single
  toggle, so taking the cheap half meant taking the expensive one too —
  compilations are usually a handful of extra releases, while guest
  appearances can be hundreds, at one request each.
- Fixed: including "appeared on" pulled entire albums. One guest verse
  dragged in the whole tracklist, so another artist's record was counted
  as this artist's catalogue. Only tracks they're actually credited on
  are kept now. This is a correctness fix and a rate-limit fix at once,
  since the discarded tracks were being classified and matched.
- A track with no credit list at all is kept rather than dropped: a
  missing field shouldn't silently delete a real recording.

## 2.7.5
- Fixed: the sampler intro page stayed behind the dive screen for the
  whole run. The intro renders into the page body and the dive screen is
  a fixed overlay above it, and nothing ever cleared it — so it
  reappeared the moment the overlay came down, both on cancel and behind
  the results dialog. The intro is now cleared when the run starts, and
  home is restored before the results open.

## 2.7.4
- Changed: the spinner before a dive reads "Starting dive…" rather than
  naming the artist.

## 2.7.3
- Changed: the dive no longer opens full screen until it has a photo to
  show. Tapping an artist now brings up a spinner over the page you were
  already on while the artist is resolved and their photo downloaded;
  the full screen opens onto the finished image. Previously it opened
  immediately and had to fill the gap with something — a thumbnail,
  which looked pixelated, or a blank field.
- The artist lookup that used to happen inside the search now happens
  before the screen opens, and is handed to the search rather than
  repeated, so this costs no extra requests.
- The photo preload gives up after five seconds and ignores a broken
  URL, so a slow image can't hold a dive at the spinner. Artists with no
  photo on Spotify go straight through.

## 2.7.2
- Changed: a dive started from a tile no longer borrows that tile's
  image to fill the screen while the artist is looked up. Tile art is a
  thumbnail and looked pixelated stretched across a phone, which is the
  whole reason a dive from the search box looked right and one from a
  suggestion or pin did not. The dive now shows a quiet loading field
  until the real photo is ready, then fades it in.
- Removed the machinery that existed only to manage that stand-in: the
  placeholder slide, its crossfade timer, the flag guarding load order,
  and the artwork argument threaded through every dive entry point.

## 2.7.1
- Reverted 2.7.0's blurred-backdrop dive screen. It was built on the
  theory that 640x640 is too small to fill a phone, but a dive started
  from the search box has always looked right at exactly that size, so
  the theory was wrong and the change made a working screen worse.
- Fixed: the real cause. A dive from a tile seeds the screen with the
  tile's own small image while the artist is looked up. That stand-in
  could survive the real photo two ways — by finishing its load after
  the photo arrived, appending itself late and then taking its turn in
  the rotation, or by never being dropped at all. Either way the blurry
  copy was what stayed on screen. A dive from the search box has no
  stand-in, which is why it always looked correct.

## 2.7.0
- Changed: the dive screen no longer stretches one photo across the
  whole display. Spotify's largest artist image is 640x640; covering a
  1080x2400 phone scales it 3.75x, so it was always going to look soft
  no matter which URL was chosen. The photo now renders twice from the
  same file — a heavily blurred copy filling the screen, where the
  upscaling is invisible, and a second copy on top at close to native
  size, where it stays sharp.
- Fixed: three test suites had been asserting against the marketing
  landing page instead of the app shell since the two were split. They
  passed because the landing page inherited a copy of the stylesheet,
  so the assertions matched CSS that was no longer the CSS being
  shipped.

## 2.6.9
- Fixed: suggestion and pin tiles were pixelated on Home. Tiles render
  at 56px, which is roughly 168 device pixels on a 3x phone, and they
  were being fed Spotify's smallest variant — 160px for an artist and
  only 64px for album art, so it was upscaled almost threefold. Tiles
  now use the middle variant (320/300), which covers 3x at a fraction
  of the bytes of the 640px original. The full-size copy stays reserved
  for the full-screen dive.

## 2.6.8
- Fixed: suggestion and pin tiles launched dives that stayed pixelated.
  The suggestion row borrows artwork from the library cache to avoid a
  request per artist, but only took the small variant — the cache keeps
  a large one alongside it, and nothing downstream had anything better
  to reach for.
- Changed: the real photo now crossfades over the low-res placeholder
  instead of cutting to it. The slide was getting its visible class in
  the same frame it was appended, so the browser coalesced both into one
  style pass and the CSS transition never ran.

## 2.6.7
- Fixed: the dive screen showed no photo at all when started from
  search, and kept the blurry 44px-tile copy when started from a pin or
  suggestion. `onArtist(artist)` was being called one line above
  `const artist = await client.findArtist(...)`. `const` is in the
  temporal dead zone until its declaration runs, so this threw a
  ReferenceError on every dive — inside a try/catch written to stop a
  display callback breaking a search, which swallowed it silently. The
  callback had never fired. 2.6.6's photo fixes were correct but sat in
  code that never ran.
- Fixed: the tile image shown at dive start is now a placeholder that
  the real photo replaces, rather than a second slide. Otherwise the
  rotation alternated between the sharp photo and the blurry thumbnail.

## 2.6.6
- Fixed: artist photos on the dive screen looked low-resolution partway
  through. Spotify's `images` array is one photograph at three sizes
  (640/320/160, widest first), not three photographs — the dive treated
  it as a gallery and queued all three. Every 4.5 seconds it crossfaded
  to a smaller copy of the same picture, stretched to fill the screen.
  Only the largest is used now.
- Fixed: the same bug was why the slideshow appeared not to run on a
  single-artist dive — it was crossfading between identical frames, so
  the only visible change was the resolution dropping.
- Fixed: album art is now only used for artists Spotify has no photo
  for, rather than joining the rotation alongside one. The
  `_haveArtistPhoto` flag written for exactly this was never read or
  set; it works now.
- Fixed: 30 of the 34 test suites had been dead since the app moved
  under `docs/` — they read paths from an older layout, errored on
  import, printed nothing, and the runner scored them as absent rather
  than failing. 48 assertions were actually executing; 430 are now.

## v1.10.1
- Fixed: every single-artist search and full library scrub was broken
  entirely (`Something went wrong: name 'get_artist_album_ids' is not
  defined`), since v1.9.0. Cause: an earlier edit that inserted
  `search_artists()` used a find-and-replace that matched only
  `get_artist_album_ids`'s function *signature* line, not its body —
  which deleted the `def` line but left the body still sitting in the
  file, now with no function heading above it. Because the orphaned
  body was still indented, Python silently attached it as unreachable
  code at the end of `search_artists()` (after its `return`) instead of
  raising an import-time error, so nothing caught it until an actual
  scan hit the missing function name at runtime. Restored the missing
  `def` line. Added a check across every `.py` file for this exact
  failure signature (indented code stranded after a top-level `return`
  with no enclosing `def`) — none found elsewhere — and cross-checked
  every `sc.*` reference in `app.py` against real functions in
  `spotify_client.py`. Verified by actually running both
  `run_search_job` and `run_full_scrub_job` end-to-end with only the
  network boundary (`_get`) mocked, not the higher-level functions —
  the gap in test depth that let this ship in the first place.

## v1.10.0
- Replaced the placeholder wordmark font (Anton, a Google Fonts
  approximation of the concept image) with the actual Martius font
  file, embedded via `@font-face` from `static/fonts/`.
- Added the real "D" logo mark (waveform-through-letterform, blue
  gradient, from the provided artwork) as an actual asset:
  `static/img/dd-logo.png` (cropped tight to content) and a separate
  centered `static/img/favicon.png` for the browser tab icon. Appears
  next to "DeepDive" in the small top-bar wordmark on every page, above
  the big wordmark on the home hero, and as the favicon.
- Pulled the logo's blue gradient (sampled directly from the artwork:
  `#01A8FF` \u2192 `#0F07FF`) into the UI as the accent color: primary
  buttons, the search-bar submit button, the progress bar fill, the
  "+" add-to-watchlist badge, and checkbox/radio accent colors. Black
  outlines, white space, and body text stay as they were — this
  mirrors the logo's own palette (black stroke, blue fill, white
  ground) rather than introducing a separate new color scheme.

## v1.9.0
- **Complete visual rebuild**, from a concept design: monochrome
  black-on-white throughout (every page, not just the home screen),
  bold condensed wordmark, pill-shaped search bar, circular avatar
  pills for artists. Replaces the previous plum/parchment/gold-teal
  "crate-digging" identity entirely.
- Added: slide-out nav drawer (gear icon, top-left, every page) with
  Search, Full Library Scan, To-Do List, and Configuration. Filter
  checkboxes and the full-scrub trigger moved off the home page into
  their own destinations under this menu — the home page is now just
  search + recommendations.
- Added: per-search options (exclude live/censored/instrumental/a
  cappella, count remasters as duplicates) live in a small panel next
  to the search bar now, opened by a settings icon beside the search
  button, instead of a checkbox list under the search box.
- Added: search-bar autofill. Typing 2+ characters queries a new
  `/search/autocomplete` endpoint (debounced, live Spotify artist
  search) and shows a dropdown to pick from; arrow keys + Enter work.
  Deliberately NOT filtered against the To-Do list's "dove into"
  artists — autofill is a direct Spotify search, not a recommendation
  pool, so it can still find an artist you've told DeepDive to stop
  suggesting. Recommendation pools (top artists, recently played, the
  To-Dive row) ARE filtered against "dove into" status.
- Added: home page now shows a "From your To-Dive list" row above the
  regular listening-based suggestions, pulled from the To-Do List's
  pending entries. Each pill there is click-to-search, same as a
  regular suggestion, with a small checkmark badge (visible on hover)
  to mark it as dove into directly from the home page. Regular
  suggestion pills got the mirror feature: a small "+" badge to add
  that artist to the To-Do list on the spot, capturing its Spotify id
  and avatar immediately (no extra lookup needed later).
- Added: watchlist entries now carry an optional Spotify artist id +
  avatar. Entries added via a pill's "+" get this immediately; entries
  added by free-typed name (still possible from the To-Do List page)
  get it resolved lazily, a few at a time per home-page load, and
  cached to `watchlist.json` so the lookup only ever happens once.
- Added: "mark as dove into" now fully removes that artist from every
  home-page recommendation source — not just the To-Do list row, but
  also filtered out of the top-artists/recently-played suggestion row
  even if Spotify keeps returning it. Reversible: the new dedicated
  To-Do List page (nav drawer) has a collapsible "Completed" section
  listing everything marked dove into, each with Undo (back to
  pending) and Remove permanently.
- Behavior note: "mark as dove into" and "remove" are now different
  actions. Previously (v1.8.0) the only watchlist states were pending/
  done with no distinct home-page treatment; done entries were still
  visible on the home page's watchlist card. Now, done means fully
  hidden from recommendations, with the Completed section as the only
  place to see or undo it.

## v1.8.0
- Added: **To-Dive-Into List** on the home page — a persistent watchlist
  of artists to come back to later. Add a name, it survives restarts
  (stored in `watchlist.json`, gitignored like `.env`/`.cache-deepdive`
  since it's per-user data), and each entry has a one-click "Search now"
  plus a "Mark as dove into" toggle to keep history without deleting.
- Added: sort control on the "New to you" list (both single-artist
  search and full library scrub) — release date (newest/oldest first)
  or title, alongside the existing "as found" order. Client-side only;
  purely display order, doesn't affect what gets liked or playlisted.
  Sorting by popularity isn't possible — Spotify removed the
  `popularity` field from track/album objects in the Feb 2026 changes,
  so the data doesn't exist to sort by anymore.
- Added: a quick connection health check (`GET /me`, one saved track,
  one playlist — covering the three scope areas DeepDive actually
  depends on) runs before a search or full scrub starts, so a token or
  scope problem surfaces in a few seconds instead of after a long scan,
  or worse, only once you try to confirm results (see v1.7.2).
- Added: the browser tab title now shows the live progress percentage
  while a search or scrub is running, so it's visible without the tab
  being focused.
- Not implemented: integrating with Spotify's editorial "This Is
  [Artist]" playlists. Blocked by the Feb 2026 API changes, not
  difficulty — `GET /playlists/{id}/items` is documented as only
  available for playlists the user owns or collaborates on, and
  DeepDive doesn't own Spotify's editorial playlists. No workaround
  within Development Mode.

## v1.7.3
- Fixed: catalog tracks could vanish from search results entirely —
  not shown as a match, not shown as new, nothing. Root cause was in
  `find_candidates()` (added in v1.7.0): catalog tracks sharing the
  same (normalized title, exact duration) key were silently collapsed
  to whichever one was encountered first, intended to avoid showing
  the same new song three times across album/deluxe/single. But this
  ran *before* classification, so if two different *unliked* releases
  of the same recording shared that key (common when an artist reuses
  the exact same master across releases — e.g. two singles), only the
  first ever got evaluated; the second was dropped outright, before it
  could become a match candidate or even a "new track." Confirmed via
  a real case: two singles of an already-multiply-liked song were both
  missing from the results page for exactly this reason. This
  collapsing has been removed — every catalog track (already
  guaranteed unique by ID upstream) is now evaluated and shown
  independently. The tradeoff: a genuinely new song released on
  several editions can now show up as several separate "new" entries
  instead of one. That's a minor display redundancy, not the silent
  data loss it replaces.

## v1.7.2
- Fixed: playlist creation/reuse failed with `403 Insufficient client
  scope` on `GET /me/playlists`. The Feb 2026 migration's de-dup check
  (finding an existing same-named playlist to reuse) reads the user's
  private playlists, which needs `playlist-read-private` — this scope
  was missing from `SCOPE` entirely (the existing `playlist-modify-*`
  scopes only cover creating/editing playlists, not listing them).
  Existing connections are auto-detected as outdated (same mechanism as
  the v1.4.0 scope bump) and prompted to reconnect.
- Fixed: single-artist search and full library scrub could silently
  miss genuine cross-release duplicates. Root cause was in the Feb
  2026 two-phase matching added in v1.7.0: a catalog track only gets
  its real ISRC checked (phase 2) if it first passes a fuzzy title
  match against something already liked (phase 1) — and that phase-1
  filter was strict enough to reject genuine same-recording re-releases
  before ISRC ever got a say. Concretely: a single adding "(feat. X)"
  to a title that wasn't on the liked album cut dropped title
  similarity from 100% to ~46%, well under the old 90% bar, so the
  track was never even ISRC-checked and fell straight into "new."
  Two changes:
  - `normalize_title()` now also strips feat./ft./with credits,
    "(Original Mix)", and parenthetical versions of tags that were
    previously only recognized in "- Suffix" form (single/album/mono/
    stereo version, bonus track), and normalizes `[brackets]` to
    `(parens)` so both styles hit the same patterns.
  - Phase-1 candidate selection (deciding whether a track is *worth* an
    ISRC lookup) now uses its own looser threshold (72% title
    similarity, ±5s duration) instead of the same 90%/±3s bar used for
    the final no-ISRC fallback decision. This is safe to loosen: ISRC
    is the actual arbiter once a track becomes a candidate, so a wider
    net here just means a few more (cheap, one-per-candidate) ISRC
    lookups — it can't produce a false-positive duplicate, since a
    non-matching ISRC still correctly falls back to "new" in phase 2.
    The original 90%/±3s bar is unchanged for the two places that
    still need it (matching a track with no ISRC at all, and the
    opt-in remaster-matching toggle), since those have no ISRC to
    fall back on and staying conservative there still matters.
  - Also fixed the same bracket-vs-parens gap in the exclude-live/
    censored/instrumental/a-cappella/remaster filters, which only
    recognized `(Live)`-style tags and missed `[Live]`-style ones.
  - `_find_fuzzy_match()` now returns the *closest* title match among
    eligible liked tracks rather than the first one encountered, for
    when a candidate could plausibly match more than one liked track.

## v1.7.1
- Fixed: confirming a search (liking tracks / building a playlist) had
  no error handling at all, so any API failure became a raw Flask 500
  white page — throwing away results that took minutes to produce.
  Liking and playlist-building are now handled independently: if one
  fails the other still reports its result, the real Spotify error is
  shown on the page, and the cached results are kept so you can go back
  and retry without re-running the whole search.

## v1.7.0 — February 2026 API migration

The cause of every failure across v1.6.1–v1.6.13 turned out to be a
documented Spotify platform change, not a bug in DeepDive:

> **February 11, 2026** — New Development Mode apps are created with new restrictions
> **March 9, 2026** — Existing Development Mode apps are migrated to new restrictions

That explains why apps that had worked for months broke without any
local change, and why creating a fresh Spotify app didn't help — both
apps are Development Mode, and both were migrated. Extended Quota apps
are unaffected.

**Ported to the new API surface:**
- `GET /tracks?ids=`, `/albums?ids=`, `/artists?ids=` — batch endpoints
  removed (403). Now fetched individually.
- `PUT /me/tracks` → `PUT /me/library?uris=` (still batched, 40 per call).
- `POST /users/{id}/playlists` → `POST /me/playlists`.
- `POST|GET /playlists/{id}/tracks` → `/playlists/{id}/items`, including
  the `.track` → `.item` field rename.
- `GET /search` limit max 50 → 10.
- `GET /artists/{id}/albums` limit max 50 → 10 (this was the "Invalid
  limit" 400 — nothing to do with any of the theories chased earlier).
- `artist.popularity` removed; `find_artist()` no longer sorts by it and
  falls back to Spotify's own search relevance.

**Two-phase matching (the significant change).** ISRC only exists on
full track objects, and batch fetching is gone — so reading ISRCs for a
whole catalog would now be one request per track. Instead:
1. Read the catalog from album responses (no ISRC) and narrow to tracks
   that plausibly match something already liked. Free.
2. Fetch real ISRCs only for those few candidates, and let ISRC decide
   duplicate vs. different recording.

ISRC precision is kept exactly where it decides something. A track
resembling nothing in your library never costs a lookup.

*Honest trade-off:* previously an ISRC match could catch a duplicate
whose title differed from the liked version. Now a track must look
similar enough to become a candidate before its ISRC is checked. Title
normalisation and the duration window make that rare, but it is a real
(small) loss of recall — accepted to keep the feature viable at all.

**Performance:** single-artist search costs more requests than before
(roughly one per release) but is fine. **Full library scrub is now
substantially more expensive** — for a large library it may not be
practical. Left in place rather than removed unilaterally; worth a
conversation.

**Corrections to earlier changelog entries:** v1.6.11/v1.6.12 blamed
spotipy's `Content-Type` header, and v1.6.7 blamed connection pooling.
Both diagnoses were wrong — they were theories built on a mental model
of an API that had changed months earlier. The v1.6.12 rewrite is kept
because it works and removes a dependency on spotipy's internals, but
it was not the cause. v1.6.7's pooling change was reverted in v1.6.13
after it caused a real slowdown of its own.

## v1.6.13
- Fixed: `400 Invalid limit` on the artist releases lookup. Direct
  testing against the live API (plain `requests`, no spotipy, no app)
  found `limit=50` and `limit=20` both rejected, while `limit=10` and
  the endpoint's default of 5 both succeeded — same token, same artist,
  same moment, only the limit differing. Now uses limit=10, the largest
  value confirmed to actually work. Most likely Spotify lowered the max
  for this endpoint server-side; notably, older versions of this app
  that had previously worked started failing identically without any
  local change, which is what a server-side change looks like.
- Corrected: v1.6.11/v1.6.12 attributed this error to spotipy's forced
  `Content-Type` header. That diagnosis was wrong — the test that
  "proved" it used limit=20, which was already failing on its own, so
  adding the header proved nothing. The v1.6.12 rewrite (bodyless
  requests bypassing spotipy) is kept regardless: it's tested, it
  works, and it removes a dependency on spotipy's internals. But the
  Content-Type header was not the cause.
- Fixed: restored HTTP connection pooling, which v1.6.7 disabled on an
  unconfirmed theory about stale connections. Without pooling, every
  request in a 100+ page Liked Songs fetch paid for a fresh TCP+TLS
  handshake, slowing the fetch enough to trip the stage timeout — a
  regression introduced by that earlier speculative fix.
- Changed: raised the per-stage timeout from 5 to 30 minutes. A stage
  can legitimately be 100+ paginated requests for a large library, and
  genuine per-request hangs are already handled far tighter (25s) at
  the request level. The old 5-minute ceiling was mostly punishing
  large libraries for being large.

## v1.6.12
- Fixed comprehensively, not just for the one endpoint caught so far.
  After v1.6.11 fixed `/artists/{id}/albums`, live testing immediately
  surfaced the *same* underlying issue on a second, unrelated endpoint
  (`/artists?ids=...`, used for suggestion photos — a 403 this time,
  not a 400, but the same root cause). Rather than keep patching
  endpoints one at a time as each one happens to get exercised, every
  bodyless request in the app (every GET, plus liking tracks which is
  a bodyless PUT) has been moved off spotipy's internal request
  machinery entirely — the actual source of the forced Content-Type
  header. Playlist creation and adding tracks to a playlist are
  deliberately left unchanged: those send genuine JSON bodies where
  Content-Type is correct, and they've been working reliably all
  session. Verified all 11 read functions plus the mixed-path playlist
  function individually: correct requests, correct results, and zero
  Content-Type headers on any request that shouldn't have one.

## v1.6.11
- Fixed, now with direct confirmation of the actual cause: the "Invalid
  limit" error had nothing to do with `limit` OR `offset` — it was
  never really about the parameters. Direct side-by-side testing
  proved it: taking the exact request that had just succeeded and
  adding only a `Content-Type: application/json` header reproduced the
  failure exactly. spotipy sets that header unconditionally on every
  request it makes, including GETs with no body, with no way to
  disable it through spotipy's normal API — and Spotify's API rejects
  it on this endpoint specifically, with a misleading error message
  that blamed the wrong parameter the entire time. Rewrote
  `get_artist_album_ids()` to bypass spotipy's internal request
  machinery entirely (a small direct-`requests` helper) for both the
  initial request and pagination, so this header is never sent at all.
  Verified directly: no Content-Type header is sent on either request,
  pagination across multiple pages still works, and error handling/
  retry-on-transient-failure both still work correctly through the new
  path.

## v1.6.10
- Fixed for real this time — found via directly comparing four raw API
  requests against Spotify's servers (bypassing DeepDive and spotipy
  entirely). The "Invalid limit" 400 error was misleading: it wasn't
  actually about the `limit` value at all (confirmed: 50 and 20 both
  failed identically). The real trigger is spotipy's `artist_albums()`
  method itself — its signature hardcodes `offset=0` as a default and
  always sends it explicitly, with no way to omit it through the
  normal method call. Spotify's API is now rejecting this specific
  combination of an explicit `limit` with an explicit `offset` on this
  endpoint. Fixed by bypassing spotipy's `artist_albums()` wrapper for
  the first request (via its lower-level `_get()`) so `offset` can
  genuinely be left out — confirmed via direct testing this is exactly
  the combination Spotify accepts.

## v1.6.9
- Fixed: after switching to a freshly created Spotify app, the artist
  releases lookup (`/artists/{id}/albums`) started failing with
  `400 Invalid limit` on `limit=50` — the first time this specific
  error has shown up in testing. Possibly a recent tightening on
  Spotify's side for this endpoint specifically (this file's other
  endpoints using `limit=50` haven't shown the same error, so this is
  a targeted fix, not a blanket change). Lowered this endpoint's page
  size to 20, comfortably within any historically valid range. Can't
  fully confirm Spotify's current server-side validation from here —
  this needs a real live test to confirm it resolves it.

## v1.6.8
- Fixed the actual, now-confirmed root cause: **HTTP 429 (rate
  limited)**. v1.6.6/v1.6.7 finally surfaced this as a real, visible
  error instead of a silent hang — Spotify was rejecting requests as
  "too many," entirely plausible after this many searches and full
  scrubs in one extended session. The real bug: spotipy exposes exactly
  how long Spotify wants us to wait via the `Retry-After` header on a
  429 response, and `_call()` was never reading it — it retried with
  the same short flat backoff used for ordinary transient errors, which
  likely just re-triggered the same rate limit immediately rather than
  actually waiting out the window. 429s now get their own longer retry
  budget and genuinely wait however long Spotify asks (capped at 90s so
  it still can't hang forever on an extreme value), falling back to a
  conservative 15s wait only if Spotify doesn't send a usable header.
  Verified directly: a simulated 429 with `Retry-After: 2` now waits
  exactly ~2 seconds before retrying, not a guessed short delay: other
  error types (5xx, timeouts, non-retryable 4xx) are confirmed
  unaffected by this change.

## v1.6.7
- Fixed (hopefully the real root cause): direct `curl` testing showed
  Spotify's API responding in 0.17s outside the app, while the app's
  own long-running process kept hanging on the same domain. spotipy
  keeps a persistent, connection-pooling `requests.Session` for the
  lifetime of the client — in a server process alive for hours across
  many requests, a single pooled connection going stale/stuck on
  Spotify's end can then get handed out again on every subsequent
  call, including retries, while a fresh one-off process (like curl)
  never touches that same broken connection. Disabled session/
  connection pooling entirely (`requests_session=False`, an option
  spotipy documents specifically for this trade-off) — a little more
  overhead per request (a fresh connection each time instead of a warm
  reused one), in exchange for not being able to get permanently stuck
  on one bad connection for the rest of the process's life.

## v1.6.6
- Fixed at the actual root, this time: every previous timeout fix
  (v1.6.2-v1.6.5) wrapped increasingly large chunks of work (a whole
  artist, a whole stage) in a hard deadline — but a single underlying
  HTTP request could still hang far longer than the configured 20s
  `REQUEST_TIMEOUT`, since that setting depends on the `requests`
  library actually honoring it, which real-world testing showed
  wasn't reliably happening. Added a true hard timeout
  (`HARD_CALL_TIMEOUT`, 25s) at the lowest level — every individual
  API call attempt inside `_call()` now has its own daemon-thread
  backstop, independent of whether `REQUEST_TIMEOUT` is respected.
  Verified directly: a call simulated to hang forever, completely
  bypassing `REQUEST_TIMEOUT`, is now still caught and retried on a
  short, predictable schedule. This should be the actual fix for the
  repeated stall reports, not another layer further out from the
  problem.
- Fixed: progress stage labels only updated after a stage's first
  request succeeded, so a stuck first request left a stale, misleading
  label the whole time it was stuck. Labels now update immediately
  when each stage begins.

## v1.6.5
- Fixed: the actual root cause behind the "page just loads forever"
  reports. `get_token()`'s access-token refresh call had zero timeout
  protection — and it runs on the way into *every* authenticated route,
  including the very first hit to the home page. v1.6.3/v1.6.4 fixed
  the suggestions fetch, but that code never even ran if the token
  refresh itself hung first, which is exactly what was happening.
  Wrapped it with the same hard-timeout helper; if a refresh can't
  complete quickly, the session is cleared and the user sees "Connect
  Spotify" again instead of the page hanging indefinitely.

## v1.6.4
- Fixed: v1.6.3 accidentally broke the home page. It applied the same
  5-minute background-job timeout to the suggestions fetch, but the
  home page loads synchronously (no progress bar, just a normal page
  request) — so if Spotify was being slow, the whole page would just
  sit blank for up to 5 minutes before rendering anything. Suggestions
  now get their own much shorter timeout (8s); if that trips, they're
  silently skipped and the page renders immediately, same as any other
  suggestions failure.

## v1.6.3
- Fixed: the hard-timeout fix from v1.6.2 only covered the full-scrub's
  per-artist crawl. Single-artist search had zero timeout protection on
  any of its stages and could hang forever the same way (confirmed: a
  real search stalled 6+ minutes on "Reading your Liked Songs..." with
  no recovery). Generalized the fix into a reusable `run_with_timeout()`
  helper and applied it to every network stage in both single-artist
  search and full-scrub — nothing in either job can hang indefinitely
  anymore, regardless of which stage or which job type.
- Added: artist photos on the home page's listening-based suggestions.
  Top-artist suggestions already come with images from Spotify's API;
  recently-played-derived suggestions don't, so those get one small
  follow-up batch request for their photos. Falls back to a text-only
  pill per-artist if that fetch fails, rather than losing the
  suggestion entirely.

## v1.6.2
- Fixed: the v1.6.1 per-artist time budget didn't actually work for the
  failure mode that was actually happening in practice. It checked the
  deadline cooperatively (between completed API calls), which does
  nothing if a *single* call never returns at all — exactly what was
  observed with a real library (stalled 11+ minutes on one artist,
  past the "5 minute" budget, because the very first request for that
  artist's releases never got a chance to check in). Replaced with a
  hard deadline: each artist now crawls in its own daemon thread, and
  the main scrub loop gives up waiting after 5 minutes regardless of
  what's happening inside — this works even if a call hangs completely
  and never calls back at all, not just a slow-but-progressing one.
  (Also caught and avoided a subtler bug in the first version of this
  fix during testing: using `ThreadPoolExecutor` here would have made
  an abandoned/hung artist silently prevent the whole Flask process
  from shutting down cleanly later, since Python joins every thread a
  `ThreadPoolExecutor` ever created at process exit regardless of
  `shutdown(wait=False)`. Daemon threads don't have that problem.)
- Fixed: skipped-artist detail on the results page now shows correctly
  for this failure mode too (was added in v1.6.1, still applies).

## v1.6.1
- Fixed: the full library scrub had no ceiling on how long it would
  spend on a single artist. If one artist had an unusually large
  catalog (or the API was persistently slow for that artist), the
  overall progress bar would sit frozen — indistinguishable from
  actually being stuck, since progress only advanced between artists,
  never within one. Added a hard 5-minute-per-artist budget: if a
  single artist is still going after that, it's abandoned and the
  scrub moves on, guaranteeing forward progress no matter what.
- Fixed: the results page only showed a generic count of "some artists
  couldn't be scanned" with no detail. Now lists each skipped artist by
  name with the actual reason (time budget exceeded, API error, etc.)
  instead of a vague "transient API issue" message.

## v1.6.0
- Removed: **Quick duplicate check**. This feature scanned existing
  Liked Songs for accidental double-likes and offered to *unlike* one
  copy — a cleanup tool, not a discovery tool. In practice this wasn't
  wanted and was easily confused with Full library scrub (which finds
  and *likes* missing versions) since both lived under "Scan your whole
  library." Removed entirely, including its route, background job,
  templates, and the now-unused `find_duplicate_groups_in_liked()` /
  `unlike_tracks()` helpers, rather than leaving dead code around.
  Full library scrub is unaffected and is now the only option in that
  section of the home page.

## v1.5.0
- Added: "Exclude instrumentals" and "Exclude a cappella versions" filters,
  available on both single-artist search and the full library scrub.
  Same conservative pattern-matching approach as the existing live/
  censored filters (won't false-positive on a song literally titled
  "Instrumental").
- Added: "Count remasters as duplicates of the original" checkbox. Off by
  default — remasters usually carry a different ISRC than the original
  recording, so by default they're only matched if they happen to share
  the exact ISRC (unusual). With this on, DeepDive will also title-match
  a remaster against your liked tracks the same way it already does for
  tracks missing an ISRC, so "liked the original, missed the remaster"
  (or vice versa) gets caught as a duplicate candidate instead of showing
  up as a new track.

## v1.4.0
- Added: **quick duplicate check** — scans your existing Liked Songs
  against each other (no catalog crawling) to find songs you've already
  liked twice under different releases. Fast, review-and-unlike workflow.
- Added: **full library scrub** — crawls every distinct artist in your
  Liked Songs the same way single-artist search does, to catch every
  cross-release duplicate and every new track across your entire library.
  This is genuinely slow for large libraries (potentially 30-60+ minutes)
  since it's equivalent to running a search once per artist — but it's
  cancellable at any time and keeps whatever was found before cancelling.
  One artist failing to fetch no longer kills the whole scrub.
- Added: **listening-based artist suggestions** on the home page, pulled
  from your top artists and recently-played tracks — one click to search
  any of them.
- These new features require two additional Spotify permission scopes
  (`user-top-read`, `user-read-recently-played`). Existing sessions are
  automatically detected as outdated and prompted to reconnect rather
  than silently failing later.

## v1.3.1
- Added: `run.sh` launcher script. Sets up the virtual environment and
  installs dependencies automatically on first run only; every run after
  that just starts the app. Also opens your browser automatically a
  couple seconds after the server comes up. No more remembering the
  venv/activate/pip/python incantation each time.

## v1.3.0
- Added: optional "Exclude live recordings" filter on search, using
  conservative title/album pattern matching (won't false-positive on
  songs literally titled things like "Clean" or "Live Life").
- Added: optional "Exclude radio edits & censored/clean versions" filter,
  same conservative pattern-matching approach.
- Both filters apply before matching, so excluded tracks never show up as
  a match candidate or a new-track suggestion. Results page notes how
  many were filtered out.
- Added: "Build a playlist from these" toggle on the results page — when
  unchecked, DeepDive only likes the confirmed matches and skips playlist
  creation entirely, rather than requiring you to uncheck every track.

## v1.2.0
- Fixed: Client Secret field on the setup page was unstyled (CSS only
  targeted `input[type=text]`, not `input[type=password]`).
- Fixed: Spotify API calls used a 5-second timeout (spotipy's default),
  which could fail on slower connections or heavier batch requests. Raised
  to 20s and added automatic retry with backoff (up to 4 attempts) for
  timeouts, connection errors, and transient 429/5xx responses. Non-
  transient errors (bad requests, auth failures) still fail immediately.

## v1.1.0
- Added: live progress bar during search (background job + polling),
  since large catalogs could take a while with no feedback.
- Added: Spotify auth now opens in a popup window and closes itself
  automatically on success, instead of navigating the whole tab away.
- Added: in-browser setup page for pasting Client ID/Secret — no more
  manually editing `.env` in a text editor.
- Added: playlist de-duplication — re-running DeepDive for an artist
  reuses the existing playlist by name and skips tracks already in it,
  so re-running never creates duplicate entries. Confirmation page now
  reports how many were skipped.

## v1.0.0
- Initial release: connect Spotify, search an artist, detect liked-song
  duplicates across releases via ISRC (with fuzzy fallback), confirm
  which to like, and build a playlist of everything not yet liked.
