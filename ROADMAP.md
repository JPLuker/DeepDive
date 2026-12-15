# DeepDive — Roadmap

Rewritten after the 2.9 review. Two structural changes:

1. **Version numbers rolled back.** Patch-bumping every small fix pushed
   the build to 2.9, which implied concert prep was imminent when it
   isn't. Renumbered so the remaining 2.x work has room.
2. **Every release is a session.** Each is scoped to be finishable,
   testable and shippable in one sitting. Releases with several parts
   list them as separate stopping points — stop after any one and the
   app is coherent and deployable.

---

## Keeping this current

This file and `CLAUDE.md` are the project's memory between sessions —
chats end and the next one starts from the repo alone.

Update this **in the same commit as the change**: move shipped work into
"Shipped since" with its build number, record rejected ideas with the
reason they were rejected, and note anything that turned out to be
blocked or more expensive than expected. A roadmap describing plans that
already shipped, or still proposing something Joseph turned down, will
actively mislead.

---

## Artist photography — provisional

The landing page now uses Joseph's approved nine-shot set: Home, the
Maciann artist chooser, Leisure Hour dive progress, Mixes top, Mix ideas,
Houseghost results, VIAL dive progress, Crate and Multi-Dip. Artist
photography and album art appear only inside those app screenshots, never
as free-standing page imagery. The footer names the principal full-frame
artists and covers the additional artists and artwork visible inside the
app screens.

**Joseph's position, 7 Sept:** acceptable as examples for now, nothing
beyond that, and he will email the artists for permission.

**So this is a hold, not a settled decision.** The photographs must not
be used for anything wider — no social posts, no app store listing, no
advertising, no press — until permission comes back. If permission is
refused or doesn't arrive, they come off the page.

Why it matters beyond the legal question: Spotify licenses that imagery
for display inside its own ecosystem, and that licence does not extend
to marketing another product. The copyright belongs to the
photographers and labels, not to Spotify, so it was never Spotify's to
pass on. And these are small artists — the ones least able to object
and most affected by an implied association they didn't agree to.

The page now credits Spotify and Last.fm, states that copyrighted
content belongs to its owners, names the artists pictured, and
disclaims endorsement. None of that existed before; it is the minimum,
not a substitute for asking.

**Where photographs may appear:** inside device frames on the landing
page, as examples of the app running. Not in the README: it carries no
screenshots at all since 2.9.91, and a test keeps it that way. Nowhere else — not as page
imagery, not as the link-preview image, not in a store listing or a
social post. The link preview used one until 2.8.56, which is a
headline use by any reasonable reading.

**If permission doesn't come:** demo mode can constrain every staged
screen to an explicit approved-artist list. It now uses connected Spotify
data for polished screenshots, so approval still matters for every artist
entered there.

---

## Permissions are checked at load — done in 2.9.10

The cover-upload scope is now reported by a banner when the app opens,
rather than by a failure at the end of a job.

**The general rule still stands and is in `CLAUDE.md`:** anything
knowable for free at the start belongs at the start. The remaining
instance is confirming what a job needs *before* starting it, which
matters if any future feature needs a permission mid-run.

---

## Next build — check permissions before the work, not after

Joseph, 8 Sept: a Multi-Dip ran to completion — several catalogue
reads, minutes of quota — and only then said DD-SCOPE, reconnect
required.

**The check is in the wrong place.** `maybeSetCover` tests the scope at
upload time, which is the last thing that happens. Everything expensive
has already been spent by then, and reconnecting sends you through
Spotify's consent screen, which loses the built playlist's context.

**What it should do instead:**

- Check granted scopes **once on load** and surface anything missing as
  a persistent banner, the way the API trouble banner works. A missing
  permission is a standing condition, not an event at the end of a job.
- Before starting anything expensive — a dive, a Multi-Dip, a genre
  fetch — confirm the permissions that job will need. Checking is free
  and instant; finding out afterwards costs the whole run.
- Offer the reconnect **before** the work rather than after, so nothing
  is lost by taking it.

**The general shape, worth remembering beyond this case:** a
precondition that can be tested for nothing should never be discovered
as a failure at the end. This is the same error as the rate-limit
deadlock in 2.8.7, where the app blocked the requests that would have
cleared its own pause — a state that was knowable up front, checked
too late.

---

## Next build — the Multi-Dip song count is unreadable

Joseph, 8 Sept: *"what is this auto thing with numbers under it?"*

The per-artist song count on each bill row reads as a bare "Auto"
followed by a list of numbers with no unit. Two things went wrong:

- **The label lost its word.** The options used to say "4 songs"; the
  word was dropped when More and Less were added because the row got
  crowded. What's left doesn't say songs, or per-artist, or that Auto
  means "share of the night".
- **Three controls is too many for that row.** More, Less, a number
  picker and a remove button, on a screen whose job is "add some
  bands". The song count is the rarest of the three and takes equal
  space.

**Preferred fix:** move the exact count behind the row — a tap on the
artist, or a small chevron — so the default is name, More, Less,
remove. Joseph asked for More and Less *because* the exact-number
version was too much ceremony, and the ceremony was then left sitting
next to it.

Failing that, at minimum: label it, and say what Auto means.

---

## Done, 8 Sept

Cover art reached no Multi-Dip because catalogue tracks carry a single
`album.image_url` while library tracks carry `album.images[]` — the
builder read only the second. Suspicion (3) in the note, and found by
reading what the data actually contains rather than the code around it.

Saved bills removed, Multi-Dip and the Last.fm fetches moved to the
full-bleed screen, the genre search stopped closing the keyboard, and
the per-artist song count moved behind a button.

---

## Before 2.9 ships

**Rewrite every readable string.** Joseph's rule, 7 Sept: before any
release, all user-visible text is rewritten so it doesn't read as
machine-written — errors, empty states, button labels, descriptions,
the landing page. `CLAUDE.md` lists the specific tells found in this
codebase, with counts. This is a gate, alongside the testing pass.


**A full pass through `TESTING.md` is required.** Joseph's call, 7 Sept.
Most of it is believed to work from daily use, but nothing there has
been deliberately worked through, and every significant bug this project
has had was found by a screenshot rather than by the suite. Source-text
assertions cannot see an overlapping element, a dialog that never opens,
or an API returning something the documentation didn't describe.

This is a gate on the release, not a suggestion.

## Versioning, going forward

**2.9 is Joseph's to call, not something to infer from a finished
session.** It was claimed twice by accident — once mid-session, and
again at the end of Session 3 on the reasoning that the navigation
rework was done. Sessions 4 and 5 are still ahead, and most of
`TESTING.md` is unverified. Ship patches; wait to be told.


- **x.0** — identity shifts. **3.0 is concert prep**, and is reserved
  for it. Nothing else earns one.
- **x.y** — a feature someone would notice and could describe.
- **x.y.z** — fixes and refinements to the release above.

**Sessions no longer carry version numbers.** Builds outran the plan
twice — the build reached 2.8.2 while the session labelled "2.8" hadn't
started — and renumbering the sessions a third time only resets the
same clock. Sessions are now named by what they do, and the build
number follows the rules above as work lands.

**A minor bump needs a feature behind it.** Don't move 2.3 to 2.4 for a
handful of fixes; those stay 2.3.1, 2.3.2 and so on. Roll a build number
back if it turns out to have been claimed without a feature under it.

**Published tags stay as they are** — rewriting released history causes
more confusion than it solves.

**Release names** continue as songs. Next is **"Changes" by Black
Sabbath**. A retroactive renaming pass sits in the presentation
session.

---

## Session 1 — "Changes" · Bugs and cleanup — **BUILT**

> **Built and pushed, not tagged.** The code is live so it can be tested,
> but no GitHub release exists. **"Changes" by Black Sabbath is the next
> tagged release** — but not soon. Joseph has deferred it deliberately:
> there is substantial work still to come, including the playlist and
> mix generation in 2.8, and he would rather cut one release covering
> all of it than tag a staging post. Do not propose cutting it; he will
> say when.
> Everything since 2.4 is commits only.
>
> Work continued past this into what is now build **2.6.2**, listed under
> "Shipped since" below.

Defects from the 2.9 review, not new ideas. Ship first so the app is
clean before anything is built on it.

**Stopping point A — bugs**
- "Never suggest" confirmation appears in Pins but not on Home
- Sampler's Preview button does nothing → remove it
- No way to remove old samplers *(ones created before playlist recording
  existed have no stored id; needs matching by name)*

**Stopping point B — trims**
- Remove "About DeepDive" from the app menu. The marketing page is the
  front door; the app needn't re-explain itself.
- Move Full Library Scan into the Settings tab, freeing a bottom-bar slot
- Move the Buy Me a Coffee link somewhere less prominent; the disable
  toggle stays in Settings

---

## Before 3.0 — the checklist (23 Sept, build 2.9.86)

Everything that stands between here and the final release. Ordered by
who has to do it, since the long poles are Joseph's.

**Joseph's, and nobody else can do them**

1. **The `TESTING.md` pass.** 368 of 392 boxes unchecked, 60 sections.
   The biggest job and the one that finds things.
2. **The copy rewrite.** A fresh PDF of all 488 user-facing strings at
   build 2.9.91 went to Joseph on 23 Sept; it supersedes the older
   ~520-string one, whose ids stopped matching when the landing page
   and onboarding were rewritten. The same strings, with their file and
   line, are in `copy/strings-2.9.91.json`; `copy/extract-strings.py`
   regenerates the list. When the filled PDF comes back, map id to line
   through that file. Empty box means keep the string as it is.
3. **Artist permission.** Emails to Leisure Hour, VIAL, Houseghost and
   Maciann. Nine landing screenshots and demo mode depend on it. See
   "Artist photography — provisional" below: it is a hold, not a
   decision, and if permission doesn't come the photographs come off.
4. **The `library-cache.js` decision.** Liked Songs persisted with a
   24-hour reconcile window. "Immediate use" is arguable at 24 hours.
   Leave it, shorten it, or make it session-only at a real cost in
   requests. It should be a decision rather than a default.
5. **Export/import across two browsers**, never tested. Storage is
   per-browser, so it is the only thing between a lost cache and
   starting over.

**Claude's, on Joseph's word**

6. ~~**Repo cleanup.**~~ *Done in 2.9.89. The Flask app, its templates
   and static files, its launcher and requirements, and the two
   obsolete plan documents are out of the tree; they remain at commit
   `80d4a54` and in the v1.x tags. `regen-app.sh` was kept at the time as
   live tooling; it turned out to have been broken since the move under
   `docs/` and was deleted in 2.9.109.*
7. ~~**The README still sells v1.**~~ *Rewritten in 2.9.89, which also
   fixed the redirect address it gave (`/DeepDive/` rather than
   `/DeepDive/app/`), a setup-breaking error.*
8. ~~**The sampler duplicate bug.**~~ *Done in 2.9.88.*

**The release itself**

9. **Tags.** The last tag is `v2.5.0`; everything from 2.6 to 2.9.86 is
   untagged.
10. **Rename the GitHub releases** to the song-title convention, then
    cut 3.0 with a title and notes. 3.0's number is Joseph's to take.

**Done, for the record:** attribution inside the app and a licence for
the repo, both in 2.9.85.

**Not audited, so not claimed:** accessibility, and performance beyond
the pacing work. Neither has been looked at properly.

---

## Stopping point, 15 Dec (build 2.9.159)

### 1. Claude's queue

**Empty.** This session ran every TESTING.md check that needs no
device, fixed eight things (CLAUDE.md, 2.9.159), and added the
"Promote tested release" workflow. Windows and Linux are built at
2.9.159 again, and all three UNTESTED pre-releases (Android, Linux,
Windows) published with checksums that match GitHub's own.

### 2. Joseph's queue

1. **Decide the number.** The promote step can only publish 3.0.0 from
   builds already numbered 3.0.0, because the Android updater checks
   the APK's version against the tag. So the final test runs on 3.0.0
   builds. Joseph's call; once he says so, a session bumps and builds.
2. **The final test**: TESTING.md's "Check this build" list, on the
   phone and Lappy.
3. **Then promote**: Actions → Promote tested release, with the version,
   the platforms tested and who tested on what. It tags and publishes.
4. Still open from before: the quota run for the duplicate scan,
   artist photo permission, retaking the landing screenshots, #21's
   Settings reorganisation, and the `library-cache.js` window.

Claude's recommendations on three of those (15 Dec), for Joseph to
accept or overrule:

- **Duplicate search:** leave it hidden behind Show incomplete
  features for 3.0. Dives already flag duplicates per artist, and the
  whole-library scan has never finished a quota run, so shipping it
  visible would promise something unproven. Decide after the quota run.
- **Liked Songs cache:** keep 24 hours for 3.0. New likes are picked up
  on every read; only an unliked song can linger, for up to a day.
  Shorter costs a full library read more often. Revisit if Spotify's
  terms are read as needing session-only.
- **Artist photos:** keep the hold. They appear only inside the app
  screenshots, as Joseph allowed on 7 Sept. Send the four emails before
  3.0 is promoted anywhere public, and swap the screenshots for any
  artist who says no.

---

## Stopping point, 15 Nov (build 2.9.155) — superseded by 15 Dec

Same ordering rule as 20 Oct: Claude's list first, then everything that
needs Joseph in one place.

### 1. Claude's queue

**Empty, as of 2.9.154.** Everything in the 20 Oct queue below has
shipped: Phase 1 (#14) by 2.9.125, Phase 2 repo furniture in 2.9.126,
Phase 3's scan budget in 2.9.127, Phase 4 native builds through
2.9.143 (signed Android with an updater), and the TESTING.md rewrite on
23 Oct. This session (2.9.144 to 2.9.154) fixed #18 and #19, built
Refresh dive playlists, fixed dark-mode backup buttons, took the em
dashes out of UI copy, and made every native build publish as its own
UNTESTED pre-release with notes from CHANGELOG.md.

What a future session can pick up without Joseph:
- **Session 4 is done.** Its remaining bullets shipped long ago: 40-odd
  card types, playlist cleanup in Settings, Dip as the hour-long mix,
  custom covers.
- No restyle. Joseph, 15 Nov, on moving to Quiet Precision: "keep the
  look, it looks fine".
- `TESTING.md` will need trimming to the current build's checks before
  the 3.0 pass (WORKING-WITH-JOSEPH: at most 15 per build).

### 2. Joseph's queue — collected

1. **Install the newest APK, 2.9.155** (or let the updater fetch it) and check
   #18 and #19 on the phone: dip "idk" from the search list; watch one
   dive's bar and notification; start a Dip and look for its
   notification. Close #18 if the dip shows idk.
2. **Try Refresh dive playlists** on your account (TESTING.md section
   11). It's the first feature that removes tracks from your playlists.
3. **Desktop builds:** 2.9.155 is published as UNTESTED Windows and
   Linux releases, Linux in all five formats including Flatpak. Nobody
   has run them; elementary OS is the first test. Later ones: Native builds → Run workflow, platforms "desktop".
4. The 20 Oct items still open: the quota experiment, private
   vulnerability reporting, artist photo permission, landing Mixes copy,
   retaking the landing screenshots, the full `TESTING.md` pass.
5. **Optional:** the 2.9.145 Android release still carries 2.9.143's
   notes. This session can't edit releases; paste the 2.9.145 changelog
   section in if you want it right.

### 3. Then the release

Tag `v3.0.0`, rename the releases to the song-title convention, cut the
release with notes. Version numbers are Joseph's to take.

---

## Stopping point, 20 Oct (build 2.9.120) — superseded by 15 Nov, kept for its notes

**Ordering rule, Joseph's call on 20 Oct: everything Claude can do
alone comes first.** He is usually at work while a session runs, so a
roadmap that interleaves his tasks with Claude's stalls the session on
a question nobody is there to answer. Work down the first list without
stopping; the second list is what genuinely cannot move without him,
collected in one place so he can clear several at once when he sits
down. When something in the first list turns out to need him, move it
to the second with the reason and carry on down the list rather than
waiting.

---

### 1. Claude's queue — do these in order, unattended

**Phase 1 (issue #14) is done.** The copy pass and self-review landed
in 2.9.121–123, the 4px spacing grid in 2.9.124 and the Part 9.2 type
scale in 2.9.125. `node tools/review.mjs` reports nothing against
21.2's measurable half. What it cannot measure — whether each screen
has the right focal point, and whether the copy earns its place — is
in TESTING.md for a real device.

1. **Phase 2, repo furniture.** `SECURITY.md`,
   `.github/ISSUE_TEMPLATE/` (MAINTENANCE.md Part 3), README Support
   section and the privacy/network table (PRIVACY.md Part 9), "Report
   a problem" on the landing page, licence named there. All writable
   from here — only *enabling* private vulnerability reporting is a
   GitHub setting, which is on Joseph's list.
5. ~~**Phase 3 code.**~~ **Done in 2.9.127**, though not as an
   escalating-wait change: that already existed in `spotify.js` and
   more retrying was never going to help, because every retry is itself
   a request against the budget it is waiting on. The scan takes a
   request budget instead, stops cleanly between artists, and reports
   what it spent and what finishing would cost. Joseph's run decides
   whether that is enough.
6. **Phase 4, native apps.** Tauri shells for Windows, Linux and
   Android compile successfully: workflow run `39994429428`, 23 Oct,
   commit `1d39048`. The bundle now contains the full app and fonts,
   the Android artifact is the signed universal debug APK, and its
   launcher icons come from DeepDive's source image.

   **2.9.133 fixes the next runtime blockers:** opener IPC and its URL
   scope, cross-origin history rewriting during callback, and recovery
   of a callback after Android closes the app. Native Spotify buttons
   use the system opener. Executable PKCE tests cover cold/warm returns,
   duplicate intents, state mismatch, denial, opener failure, and the
   web path. **The changed build has not been run on an Android device.**

   **2.9.134:** Android content now fits measured system insets rather
   than sitting behind the status bar. Marked `[native-build]` pushes
   request an Android APK automatically; normal pushes skip compilation
   and desktop remains manual. The previous APK predates 2.9.133.

   **2.9.136:** 2.9.134 compiled and installed, but Joseph confirmed
   Spotify approval returns to Connect Spotify. The manifest received
   the intent while the plugin's empty mobile allowlist discarded it.
   Registered `deepdive://callback` in the mobile plugin configuration.
   Android builds now publish direct APK assets on separate untested
   prereleases, as Joseph requested, instead of requiring ZIP extraction.

   **2.9.137:** Android foreground data-sync service for library reads
   and the shared dive/scan/mix progress flow. Native timers preserve
   request pacing while hidden; overlapping jobs own separate leases.
   Notification and CPU wake lock stop when the final lease ends, with
   bounded timeout handling. Browser/PWA retains the wake-lock fallback.
   Backup controls now stack below their description on phones.

   **2.9.138:** Joseph supplied the permanent signing secrets. Android
   now builds release APKs signed with that key and verifies the actual
   certificate/package/version before publishing. Passwords stay in CI
   environment variables, generated signing files are excluded from git,
   and signing failures cannot fall back to temporary debug keys.
   2.9.137 compiled and published successfully.

   **2.9.139:** the first signing attempt (run 40701922061) stopped at
   keystore validation, so 2.9.138 did not publish an APK. Added safe,
   specific password/alias/file diagnoses and moved full key validation
   ahead of SDK/NDK work. The next run must establish which credential
   needs correction before requesting a change from Joseph.

   **2.9.140:** corrected secrets now pass validation; the 2.9.139
   retry compiled a signed release but its certificate comparison
   rejected it. Verifier now handles AOSP SDK-range signer labels,
   normalizes X.509 certificates and logs public fingerprints for a
   precise comparison. Failed Android jobs also preserve Rust cache.

   **2.9.141:** 2.9.140 again compiled, but its verifier parsed zero
   certificates. The real verifier now requests PEM certificate output,
   captures both streams and compares canonical X.509 fingerprints.
   Public verification output is preserved if the tool returns no PEM.
   Release compilation now has its own Rust cache identity.

   **2.9.142:** 2.9.141 is published and verified with the permanent
   key (run 40708590022); Joseph has installed it. Fix the mobile rule
   that covered the last button with the tab bar, and persist import
   feedback beside the control plus a toast. Explicit library reads
   now get a full-screen job and one shared paging loop across callers,
   with cancellation preserving the last complete cache. Notifications
   receive live counts, percentages and stages. Blank progress views
   reuse full-size cached artist photos/album art without extra API
   calls, and first-sync pages supply art as they arrive.

   Next: verify the 2.9.142 signed APK builds, then Joseph installs over
   2.9.141 without uninstalling. Check retained data, bottom-button
   clearance, import feedback, uninterrupted library jobs, live native
   notification progress and artwork on genre/library scans. Native
   checks remain in `TESTING.md`. Automatic in-app updating is separate.
7. **Rewrite `TESTING.md` against the final UI.** The rewrite is
   Claude's; the pass itself is Joseph's. Do this only once 1–6 have
   settled, or it is rewritten twice.

### 2. Joseph's queue — collected, so they can go in one sitting

Nothing above blocks on these except where noted.

- **The quota experiment.** Needs real quota on a real account, and it
  is the one item whose outcome changes what 3.0 contains.
  **What to run (2.9.127):** start a duplicate scan with the 500-request
  budget. It will stop and report what it spent, what that works out
  at per artist, and what finishing the library would cost. That number
  is the answer — it is measured on the real library rather than
  guessed, and Spotify will not supply it any other way. If the
  projected total is affordable across a few sittings, duplicate search
  survives; if it is wildly beyond the budget, it does not, and the
  measurement is the evidence for dropping it.
- **The `TESTING.md` pass.** 423 items on a real device, after the
  rewrite.
- **Spotify dashboard**: add `deepdive://callback` as a redirect URI,
  for the native builds only. Existing web users need do nothing — the
  app only asks for that URI when it detects a native shell, and the
  web path is unchanged and tested.
- **Test the native build on a device.** Compilation is confirmed for
  Windows, Linux and Android. Install the newly requested 2.9.137 APK
  and run the Android checklist in `TESTING.md`; a successful compiler
  run is not a device test.
- **GitHub settings**: enable private vulnerability reporting
  (SECURITY-BASELINE.md Part 7).
- **Artist permission** for the Leisure Hour, VIAL, Houseghost and
  Maciann photography. Until then it appears only inside device frames
  on the landing page.
- **The Mixes section of the landing page** — interim copy; Joseph has
  an idea and hasn't said what yet.
- **The landing page screenshots are stale.** The approved nine-shot
  set was taken at 2.9.76 and shows the app before this week: gradient
  mix cards instead of album mosaics, the full-width tab bar instead of
  the floating pill, the old type and spacing. They are device shots of
  approved artists, so only Joseph can retake them. Worth doing late,
  once the UI has stopped moving — not before the TESTING.md pass.
- **One interrupted-and-resumed duplicate scan.** 2.9.103 checkpoints
  every ten releases; confirm Resume appears and completed albums are
  not reread.
- **Phone checks still outstanding**: 2.9.53 Multi-Dip (partly seen),
  2.9.56–2.9.58 onboarding, the Last.fm gating. TESTING.md 32–34.

### 3. Then the release

Tag `v3.0.0`, rename the releases to the song-title convention, cut the
release with notes. Version numbers are Joseph's to take.

### Low priority, noted so it isn't mistaken for done

- **11 CSS rules held back by the dead-code analyser** in the app
  shell, where the base class is live and only the modifier looks dead
  (`.track-row.is-static`, `.tile-btn.is-on`, `.watchlist-done`, …).
  Each needs reading by hand, and the tool reporting 0 dead rules does
  not mean there are none.

## Shipped since — build 2.9.120

### 2.9.159 — Offline test pass, release step

Joseph, 15 Dec: "do as much as you can ... but I'll do the final test."
Every no-device check in TESTING.md, run in WebKitGTK against a fake
Spotify. Fixed: onboarding reload, key messages, sign-in error wording,
Last.fm key check, genres during an outage, damaged backups, dark
dropdowns on Linux, dialog focus. Added the promote workflow.

### 2.9.158 — Covers, single refresh, pick where exports go

Joseph's 2.9.157 phone screenshots, 23 Nov: every cover broken ("Not
loading"), and the row's Refresh opened the picker with one ticked
("didn't just do the playlist I said"). On the export: "It didn't tell
me where the export went (I would have preferred to pick)".

### 2.9.157 — Playlists screen, Liked Songs export

Joseph, 23 Nov, with a screenshot of the inline list: "Add exportify AND
a way for me to refresh dives and fix the appearance for this - I
pressed the button and they appeared below, I would want it to be a
different screen, also I would want to dump older dives (maybe older
than 30 days button?)". He'd tried Exportify and it didn't work; the
CSV is for sorting his library into radio stations (a separate,
self-hosted project).

Built as: Settings → Export Liked Songs (Exportify-style columns plus
Last.fm genres); Tidy up playlists → its own screen with dates, per-row
Refresh on dive playlists, Remove older than 30 days, Remove all.
"Older dives" was read as the DeepDive playlists on that screen, not
Dive history entries; ask before adding the same to History.
Refresh dive playlists already existed on Dives (2.9.146) and stays.

### 2.9.156 — Desktop sign-in callback

Linux sign-in looped back to Connect (Joseph, 18 Nov): the .desktop
launcher dropped the URL, and nothing forwarded a second launch to the
running app. Template with `%u`, single-instance plugin, AppImage
registration.

### 2.9.155 — Restore from a backup during setup

Joseph, 15 Nov: "why can't I use my export import tool first thing to
not set everything up?" Backups now carry the Client ID and Last.fm key;
the first screen and step 1 offer Restore from a backup, which skips to
Connect.

### 2.9.146 — Refresh dive playlists

Joseph, 15 Nov: "Also I would like a playlist refresh features for full
dives that I can run and it hits all playlists/whatever is selected with
my new like pulls."

Built as: Dives → Refresh dive playlists. Finds dive playlists by the
description dives write ("New-to-you tracks by X, found by DeepDive.")
or by name for artists in dive history; all selected by default. One
Liked Songs sync, then each playlist loses the songs liked since. "Add
new releases" (off by default, one request per release) re-dives each
artist and adds new-to-you songs. Review before Apply; removals before
additions. `refresh.js`, `tools/e2e-refresh.mjs`.

**Decided, Joseph, 15 Nov:** "I think just have a toggle for scanning
for new releases and only let it on single refreshes." Built in
2.9.154: the toggle is disabled and cleared unless exactly one playlist
is ticked, and `planRefresh` ignores it for more than one.

### 2.9.145 — Progress redux (#19)

Dive bar moves through the catalogue read; nested library syncs join the
running job instead of adding a second notification row; Android shows the
notification immediately.

### 2.9.144 — Artist identity (#18)

Dive entry points carry the picked artist's Spotify id; a name-only
lookup that finds no exact match says "Closest match on Spotify"; Last.fm
corrections to "[unknown]" are re-asked without autocorrect.

### 2.9.143 — Testing feedback and Android in-app updates

Implemented the collected 2.9.142 phone feedback: backup/import controls under
Advanced, automatic playlist names, no background reassurance, a top-genre shelf
and dedicated searchable genre browser, a transparent chooser footer, a detached
results dock with measured clearance, and scroll-reset/compact fallback headers.
Notification percentage now leads the collapsed stage text.

Android Settings → Updates checks the fixed GitHub release feed (Stable or Testing),
shows release notes, downloads with percent/MB and cancellation, validates asset
hash/package/version/permanent certificate, and opens Android's installer. Automatic
checks default on; this testing distribution defaults to Testing. Active jobs block
installation. One manual install adds the updater; future newer signed APKs can be
obtained in-app. Full device download/permission/install verification still pending.

Tests: 2,346 passed across 77 suites; native compilation/signature verification is
required in CI. Local Chromium download failed, so visual phone checks remain.

Delivered while working through Joseph's review notes, ahead of the
sessions below:

- Dead stylesheets removed from both files, each proved by a full
  pixel diff rather than by inspection: the landing page lost 71% of
  its CSS (282 rules it could never match, carried from when it was
  derived from the app), and the app shell 50 more — the drawer, the
  old progress card, the pre-chooser markup (2.9.118, 2.9.120).
  Along the way: `setShowBmc` was toggling `.bmc-row`, which no markup
  has carried in a long time
- Dips report songs found rather than searches against a cost ceiling.
  "9 of 30 checked" sat beside a bar reading 41% — the text counted
  requests, the bar measured time toward the hour, and only the bar
  was right (2.9.119, Joseph's catch)
- **The app can be rendered now** — `tools/shoot.mjs` drives the
  sandbox's Chromium over every `?demo=` screen at two widths in both
  themes, `tools/pixdiff.mjs` compares sets, `tools/dead-css.mjs`
  finds unreachable rules. CLAUDE.md had said for months that Chrome
  would not install here. The first run found three shipped bugs
  (2.9.115)
- Mix cards show the covers of the tracks in them instead of a
  rotating gradient (2.9.116), and the crash that shipped with them
  was fixed an hour later along with the check that would have caught
  it — a call-resolution audit, since `node --check` parses an
  undefined identifier happily (2.9.117)
- A real Aurora Glass pass: gradient fills off every control, thirteen
  1.5px outlines to filled surfaces, overlays to glass, ALL-CAPS
  labels to sentence case, hard dividers to space, the 12px type floor,
  36px touch targets (2.9.113), and the radius tokens onto the Part 20
  scale (2.9.114)
- Tab bar is a floating glass pill with a sliding selection (2.9.111)
- Settings → About, Data and storage out of Advanced, and storage that
  reports whether it actually persists (2.9.110)
- The dev build tag, removed in 2.9.110 on circular reasoning and put
  back at Joseph's word (2.9.112)

- Tab bar is a floating glass pill with a sliding selection, rather than
  a full-width bar with a hard top border (2.9.111, #14: P2 and 14.1).
  Brought the first glass tokens into the app. Results screens now hide
  it rather than covering it, which stopped working once it floated, and
  `.dive-bar` / `body.diving` were removed from both stylesheets as dead
  since the dive went full-screen
- Settings → About: version, licence, source, "Report an issue" and
  "Copy diagnostic info", with the Spotify and Last.fm attribution
  beneath it (2.9.110). Three MAINTENANCE.md 1.2 items hang off this
  existing. The diagnostic blob reports whether credentials are set,
  never what they are
- Data and storage promoted out of Advanced, and storage now reports
  whether it actually persists — `bestStore()` fell back to memory
  silently, and could not be detected by probing because `set` writes to
  memory first and `get` falls back to it (2.9.110)
- Fonts self-hosted (Geist, SIL OFL): no more Google Fonts, which was
  the only thing contradicting the app's own privacy claim (2.9.109)
- `regen-app.sh` deleted — broken since the move under `docs/`, and by
  then running it would have destroyed the app's styles (2.9.109)
- Duplicate scan shows one artist at a time and reports which release
  it is on, and a spent quota stops it cleanly again rather than being
  retried twenty times an artist (2.9.108, issues #15 and #13)
- Dive screen stops announcing the wake lock, and stops telling desktop
  users not to switch apps, which was never true there (2.9.108, #16)
- **Standards precedence settled, 18 Oct:** `InternalDesignGuidelines`
  beats DeepDive's own recorded design decisions. See the note at the
  top of `CLAUDE.md`'s "Design direction". Issue #14 is the work.
- Duplicate scan sits out a Spotify pause and continues from where it
  stopped, rather than ending the run; it reports the time left and
  gives up only after twenty refusals of one artist (2.9.107, issue #11)
- Duplicate scan shows the artist again on the full-screen dive: the
  crate's photo where one is held, their own album art otherwise, both
  already paid for (2.9.107, issue #10)
- Reopening the app with an interrupted ordinary Dive now asks whether
  to continue from the saved release checkpoint or discard it, retaining
  the original artist and options (2.9.106)
- Phone dives now keep the screen awake where supported, warn when they
  cannot, and save ordinary catalogue progress every five releases for
  easy continuation after suspension or closure (2.9.105)
- Endpoint diagnostics now put the frequently refused catalogue calls
  first, ahead of routine account checks (2.9.104)
- Duplicate scan now resumes across Spotify quota failures and closed
  tabs, checkpoints long artists every ten releases, and deduplicates
  repeated Spotify release IDs before reading albums (2.9.103)
- Full library scrub is now Duplicate scan: it searches artist releases
  only for alternate copies of already-liked recordings, discards new
  music, and likes those copies instead of building an all-library
  playlist (2.9.100)
- The landing page's Crate example now uses Joseph's updated capture of
  the current search, sampler, ordering and Up next interface (2.9.98)
- The landing page's Dip/Dive/Multi-Dip example now uses the new VIAL
  chooser capture instead of Maciann, cut cleanly from chroma green (2.9.97)
- Demo Settings can search Spotify for any artist and open the real
  Dip/Dive/Multi-Dip chooser on a hard chroma-green capture surface (2.9.96)
- Landing privacy copy now leads with the no-collection guarantee and
  briefly explains the serverless architecture behind it (2.9.84)
- Landing privacy copy now uses Joseph's exact no-data-collection statement
  (2.9.83)
- Landing sections now follow the product journey, and the VIAL progress
  capture uses Joseph's corrected replacement image (2.9.82)
- The Dip/Dive/Multi-Dip explanation now uses the complete transparent
  chooser capture without an artificial outer frame (2.9.81)
- Removed the colored side-edge artifact from the VIAL landing capture
  (2.9.80)
- Seven final user-cropped landing captures now replace the uneven source
  screenshots without destructive browser-side cropping (2.9.79)
- Removed the destructive forced landing screenshot crops and restored
  each approved capture's complete natural framing (2.9.78)
- Landing feature screenshots now use deliberate, feature-specific crops
  so paired cards align and low-value screen content does not dominate
  the page (2.9.77)
- Landing page rebuilt around the final nine approved screenshots: a
  three-screen hero, real artist chooser, Mix ideas, finished results,
  dedicated Multi-Dip section, VIAL privacy example and Crate. The old
  repeating alternating-panel template is gone (2.9.76)
- Demo mode now includes the real artist chooser as a dedicated screenshot
  route, with Dip, Dive and Multi-Dip all staged safely. Demo artist
  searches open the chooser just like the live app (2.9.75)
- Demo activation is now strictly URL-scoped. Visiting a `?demo` screenshot
  route can no longer leave staged data active on the ordinary live app;
  old session-persisted demo flags are cleared on normal loads (2.9.74)
- Mobile result controls now replace the bottom app navigation while a
  finished result is open, rather than stacking above it or disappearing
  into the page. Back to home remains in the contextual dock (2.9.73)
- Mobile result actions no longer float over the track list or stack
  against the tab bar. They now live after the results in normal document
  flow; the app navigation remains the only fixed bottom UI (2.9.72)
- Mobile dive results now use a compact one-row action dock. The redundant
  “Back to home” row is hidden on phones because the Home tab is directly
  below it, and the bottom clearance was tightened to match (2.9.71)
- Demo result rows now show the real Spotify album art. Search-track
  responses carry `album.images[]`, so the demo path now normalizes them
  to the `album.image_url` shape used by the real catalogue renderer
  (2.9.70)
- Results spacing tightened after the prose summary was removed: the first
  section no longer stacks its normal top margin onto the results-body
  padding (2.9.69)
- Dive results now go straight from the hero count badges to the track
  sections; the repeated prose summary and duplicate-collapse explanation
  were removed at Joseph's request (2.9.68)
- Demo artist interactions now stay staged instead of running a real dive;
  demo.js is cache-versioned; Home leads with a library-wide random mix
  rather than another artist card (2.9.67)
- Demo results now preload full Spotify artist artwork and show an uneven,
  three-category outcome with visible duplicate candidates (2.9.66)
- Demo Dives now routes Crate, Multi-Dip and the library scan into their
  staged data. Demo Mixes stages the real mix of date, album, discovery,
  random and artist-based recipes instead of an artist-only grid (2.9.65)
- Demo whitelist entries now come from a real Spotify artist search and
  retain the selected Spotify id. Refresh controls that could escape the
  whitelist are disabled in demo mode (2.9.64)
- Demo mode now uses an approved-artist whitelist configured in Settings,
  resolves real Spotify artwork and tracks, stages whitelist-only search,
  and covers nine screenshot routes. Assignments stay stable until
  explicitly shuffled (2.9.63)
- Recommended qualifier changed from the vague "a little of everything"
  to "from across your mixes" (2.9.62)
- Recommended became a mixed shelf across Sampler, Similar artists, Mix
  ideas and Genres; the old recommendation group is now Similar artists.
  All four Dives destinations share coordinated gradient treatments
  rather than Multi-Dip being the only decorated row (2.9.61)
- Dives hierarchy: Multi-Dip featured directly below search; Crate before
  history; the hours-long Full Library Scan separated and last (2.9.60)
- Mixes hides its lone section heading without Last.fm; with a key, the
  grid is "Mix ideas — dates, artists and albums" rather than the
  misleading "From your library" (2.9.59)
- Settings became a real page; the nav drawer and its gear are gone
- Bottom tab bar reduced to Home and Settings, dividing evenly
- Support link moved to the topbar, still disableable
- Our own confirm dialog, replacing the browser's
- Single removals no longer confirm; bulk removal does, and a
  "Remove all" was added for playlist cleanup
- Playlist cleanup finds DeepDive playlists by name, including ones
  created before it kept records
- Last.fm features dimmed without a key; Genres hidden; mix cards top-aligned; welcome explains setup (2.9.58)
- Onboarding rebuilt as four steps, with Premium stated up front (2.9.56)
- Multi-Dip overhaul: live cover preview, photo rows, compact settings; length no longer resets (2.9.53). Landing section for it next, once there's a screenshot
- Chooser is Dip and Dive; Multi-Dip moved to a footer button (2.9.51)
- Artist chooser shows the artist's photo; the dive reuses its lookup (2.9.50)
- Landing panels: dive explained (Houseghost), privacy (VIAL), Mixes as a panel; Around it folded in (2.9.49). Mixes copy interim, Joseph has an idea for it
- Landing page trimmed to Joseph's mark-up: new hero line; setup note, figures and four list items cut (2.9.48)
- Landing page covers every feature once; three repeating panels cut (2.9.45)
- Crate is a compact list rather than photo tiles (2.9.44)
- Mix blocks apply to every mix, Recommended included, through one filter (2.9.43)
- List rows wrap on a phone, so names no longer sit under their controls (2.9.42)
- Service worker added — Android will not create a real installed app
  without one, which is why it was labelled "Web App"
- Proper app icons, padded for the maskable crop
- Toast messages float instead of rendering below the page fold
- Tap highlight suppressed; skeleton placeholders while suggestions load
- Playlist links open the installed Spotify client
- **The dive is full-screen** with a crossfading slideshow: every artist
  photo, then album covers as the catalogue is read, and every artist in
  turn for a sampler or library scan

**Dive photography, 2.6.6-2.7.4.** What began as "artist photos look
low-res" turned out to be five separate causes, fixed in order:
`images` is one photo at three sizes and all three were being queued;
`onArtist` had never once fired, because it was called a line above its
own `const` declaration inside a `try/catch` that swallowed the
ReferenceError; the suggestion row borrowed only the small variant from
a cache that held both; tiles were fed a 64px image for a 56px slot;
and finally the dive opened full-screen before it had anything to show,
so it filled the gap with a stretched thumbnail. It now waits behind a
spinner and opens onto a loaded photo. A blurred-backdrop treatment was
tried at 2.7.0 on the theory that 640x640 is too small for a phone —
that was wrong and was reverted, since dives from the search box had
always looked correct at exactly that size.

**Test suite recovered.** 30 of 34 suites had been dead since the app
moved under `docs/`, and three more were asserting against the
marketing page rather than the app shell. 48 assertions were running;
455 run now.

Fixed in 2.6.6: the dive's artist photo degraded to a 160px upscale
partway through, and the slideshow appeared not to run — both caused by
treating Spotify's `images` array as three photographs when it is one
photograph at three sizes. Album art is now a fallback for artists with
no photo rather than a co-star. Separately, 30 of 34 test suites had been
silently dead since the app moved under `docs/`; 430 assertions run now
against 48 before.

Also fixed after the full-screen dive shipped (2.6.3–2.6.4): rate-limit
warnings, the error view, the library scan's cancel and the sampler's
cancel had all been left pointing at elements the rewrite removed, and
the progress percentage had been dropped entirely.

**Still open from the review notes:**

- A custom playlist builder letting users choose all variables — belongs
  with 2.8's playlist work
- **Genre shuffle**: a playlist from a genre you have plenty of but
  haven't touched lately. Needs a design decision first — artist genres
  aren't on the track objects the cache stores, so this needs either a
  per-artist fetch (expensive, the pattern behind every rate limit here)
  or a genre snapshot built once and cached

---

## Session 2 — Search overhaul

The least-touched screen since the rewrite, and the most dated.

**Stopping point A — the dive screen** — *shipped. The dive is
full-screen, artist-led and waits for its photo before opening (2.6.x),
and the results screen was modernised in 2.8.1. Note the section-heading
restyle is shared markup, so Settings, History, Pins and scan results
moved with it — revert `.crate-header` in the stylesheet if that is
unwanted.*

**Stopping point B — catalogue accuracy** — *shipped in 2.8.0. Both
defects fixed: the toggle is split in the dive options, the presets and
the library scan, and `appears_on` releases keep only credited tracks.
`album_group` is now carried through the catalogue read, which is what
makes the distinction possible. Covered by `tests/test_catalogue.mjs`.*

**Stopping point D — sampler photo loading** — *shipped in 2.8.2. Waits
behind the spinner for the first two photos, enough for the opening
rotation to have somewhere to go, then streams the rest in. Joseph left
the count to judgement; two was chosen over one so the screen doesn't
open onto something static.*

**Stopping point C — foundation** — *shipped. `showDiveScreen` /
`addDiveImage` are shared, and the sampler and library scan both feed
the same rotation. Note the sampler cannot preload the way a single
dive does, since it spans many artists; it keeps the loading field.*

---

## Session 3 — Navigation, and the tiles inside it

Merged: the restructure and the tile rework land on the same screens —
Home, Pins, History — so doing them separately means building the tiles
twice.

**Stopping point A — structure** — *shipped in 2.8.24. Home is a
summary with links through; Dives owns search, pins, suggestions, the
library scan and history; Playlists are Mixes with the sampler
alongside. Both navigations carry all four.*

**Stopping point B — settings** — *rebuilt in 2.8.27: grouped rows in
the current visual language, credit footer added, and the scan, pins and
history removed as duplicates of Dives. Still outstanding: moving run
settings into the artist popup.*

**Original note:**
- ~~Show build number toggle~~ — *shipped in 2.8.16, under Advanced,
  off by default.*
- The wider Settings rework is now partly done: 2.8.16 regrouped the
  sections and split out Advanced. Still outstanding from Joseph's
  notes — LinkedIn and GitHub credit at the bottom, and moving run
  settings into the artist popup.
- The Settings page needs a complete rework
- Credit Joseph's LinkedIn and GitHub at the bottom of it
- ~~The artist popup becomes where the dive settings live~~ — *already
  true: the intent chooser has held all seven run settings since it was
  built. The second half is done too: dips shipped in 2.8.49, and 2.8.50
  rebuilt the popup around Dip and Dive as the two choices, with the run
  settings behind a gear against Dive.*

**Stopping point C — tile actions** — *shipped in 2.8.32: behind an
overflow button, one row open at a time.*

**Original note:**
- Hide pin and remove behind a swipe or overflow button instead of
  sitting permanently beside every tile. They currently take width on
  every row for actions used occasionally.

**Stopping point D** — *shipped in 2.8.33, but only half of it, and
deliberately.* Those rows now use the filled-row vocabulary. Their
actions were **not** moved behind an overflow: the tile problem was two
buttons crowding an avatar and a name inside a 230px grid cell, and
these are full-width rows where acting on the entry is the point. Most
carry a single action, where an overflow is strictly more taps for
nothing. Revisit only if the rows start carrying more actions.

---

**Stopping point E — quota is invisible to the user** — *shipped in
2.8.31. The suggestion row raises a banner when it fails, with an error
code and a re-check that runs the real diagnosis.*

**Original note:**
- The end user has no idea why things aren't loading. A red banner at
  the top of Home explaining the situation.
- The suggestion row is the natural benchmark: if it times out, the API
  is unavailable, so raise the banner from that rather than adding a
  separate probe.

**Stopping point F — small friction** — *shipped in 2.8.31: keyboard
closes on submit, refresh control on the suggestion row, random dive.
Random **dip** waits on dips existing, which is no longer blocked — see
the Last.fm section.*

---

## Session 4 — Playlist generation, widened

*Done, recorded 15 Nov: more card types (40-odd), cleanup in Settings
(Find DeepDive playlists), the hour-long mix (Dip, 2.8.49) and custom
covers all shipped. The bullets below are the original plan.*

"Way more playlist generation options", requested before 3.0.

**Stopping point A — more sources**
- Card types beyond the current fifteen
- ~~Combined filters (decade + length, artist + era)~~ — *shipped in
  2.8.38 as Build your own, which exposes the filtering directly rather
  than adding a card per combination.*

**Stopping point B — cleanup tooling**
- Playlist cleanup in Settings: find and mass-remove DeepDive-created
  playlists, including ones predating playlist recording

**Stopping point C — mini dive**
- An hour-long playlist from one artist: the shape most people actually
  want, rather than everything they've never heard. Uses the existing
  length tooling with a duration target rather than a track count.

**Stopping point D — custom cover art** *(gated)*
- Composite the artist photo with a DeepDive overlay, upload as the
  playlist cover

⚠️ **Gate before C:** needs the `ugc-image-upload` scope — a reconnect
for every existing user — and canvas export from Spotify's image CDN,
which fails if that CDN doesn't send CORS headers. Test in a throwaway
page first. Same discipline as the setlist.fm check, and just as cheap.

---

## Session 5 — Presentation

**Tagline: "Hear it all."** Joseph's, decided 6 Sept. Use it on the
marketing page, and consider it for the app shell and the manifest
description too so they don't say three different things.


**Stopping point A — marketing page overhaul** — *rebuilt in 2.9.76
around the final nine screenshot set. The generic repeated panels are
gone, the chooser and Multi-Dip have dedicated treatment, and Mixes,
results, privacy and Crate each use their own representative screen.
The Mixes wording is still explicitly interim pending Joseph's idea.*

**Original note:**
- The treatment the app got: artwork-led, tiles, gradient cards, with
  stats.fm as the reference

**Stopping point B — screenshots**
- ~~Extend demo mode~~ — *done in 2.8.3 and reworked in 2.9.63.
  `?demo=index` now links nine staged screens. Their shape is controlled,
  but artists, artwork and tracks resolve through the connected Spotify
  account from the approved list in Settings.*
- Use demo mode to produce a clean screenshot per advertised feature
- Place them on the marketing page

**Resolved in 2.9.63:** demo mode does make real Spotify calls. The
approved-artist list prevents unrelated library artists appearing, while
real metadata makes the screenshots representative. It therefore needs a
connected Spotify account and deliberate image permissions.

**Stopping point C — housekeeping**
- Rename existing GitHub releases to match the song-title convention

---

## Open bugs — from Joseph's notes, 4 Sept

**Diving is slow at reading releases** — *resolved in 2.8.5, and the
first diagnosis was wrong.* It was not a stale throttle: suggestions
loading instantly proved the quota was healthy. The throttle started at
zero and only rose after a 429, so every session sprinted into the
limit and took a 15s penalty before slowing down. A persisted learned
value had been hiding that for months by protecting later dives; adding
decay in 2.8.4 removed the protection and exposed it. Catalogue reads
are now paced from the first request.

*Closed underneath it:* an album-tracklist cache would remove the cost
entirely, but Spotify's Developer Terms forbid caching content beyond
immediate use, and a permanent store of tracklists is squarely what
that prohibits. Pacing is the whole fix. Don't reopen this.

Batching was tested on 4 Sept 2026 and is confirmed dead — `?ids=`
returns 403 in Dev Mode while the single-album endpoint returns 200. So
one request per release is the floor, and **caching album tracklists is
now the only remaining lever on dive speed.** It is the next piece of
real work on this.

~~**Spotify links don't reach the web player without the desktop app.**~~
*Fixed in 2.8.23 — links open the web player, which works for everyone
and offers the hand-off to the desktop app itself. The URI-and-timer
heuristic is gone.*

~~**Confirmation should be a dialog, not a line on a dead page.**~~
*Shipped in 2.8.22.* Original note kept below for context.

**Confirmation should be a dialog, not a line on a dead page.** After
liking or building a playlist, the result appears as a small banner
above the buttons while the results list — now acted on and no longer
actionable — stays on screen behind it. It should surface in the middle
of the screen and close the results page behind it. Joseph's call:
next update, not now.

~~**"All" is still offered on the standard mix dialog.**~~ *Removed in
2.9.21. The whole mix is still reachable as its real count, and "all"
stays valid internally for the sampler and built mixes.*

~~**Duplicate song in a sampler**~~ — a censored version of a track
already in the mix. *Fixed in 2.9.88.* Not a filter problem: the
sampler applied `preferUncensored` per artist but deduped across
artists by track id alone, so a collaboration returned for both parties
could contribute both cuts. Now compared by song and artists, keeping
the uncensored one. Original note:* The exclusion filters catch censored versions on a dive;
the sampler either isn't applying them or isn't de-duplicating across
artists.

---

## Not a session, but real work before 3.0

- **Working through `TESTING.md`.** Everything from 2.6.6 to 2.8.2 is
  unverified — the quota locked partway through that run. It is a
  session's worth of checking on its own, and whatever it turns up.
- **Export/import across two browsers** has never been tested. Storage
  is per-browser, so this is the only thing standing between a lost
  library cache and starting over.
- **Version numbers have drifted twice.** The build is 2.8.1 while
  Session 4 is still labelled "2.8" and hasn't started. A future session
  reading this will be misled. Either renumber the sessions or drop the
  version labels from the headings and let builds float — the second is
  the recommendation, since builds have now outrun the plan twice.

---

## Quota — what changed since "Try" (v2.5.0, 1 Sept)

Diffed the dive path against the last release. **Per-dive request count
is unchanged** — still one `albums/{id}` per release, same
`include_groups`, same page size. Nothing added a call. So the dive
method is not what drained the quota.

What did change is the surroundings, and two of them matter:

- **Retries count against quota.** `MAX_RATE_LIMIT_ATTEMPTS` is 10, and
  every attempt is a real request. So a rate limit converts itself into
  quota burn: hit the limit once and the app can fire ten more requests
  trying to get past it, each spending budget it no longer has. Before
  2.8.8 that included `QUOTA_EXCEEDED` responses, which could never
  succeed. This is the amplifier, and 10 is worth reconsidering now that
  quota exhaustion exits immediately — but it changes retry semantics,
  so it's Joseph's call rather than a quiet edit.
- **Quota is now counted per developer account, not per Client ID**
  (Spotify, July 2026). Every Development Mode app under the account
  shares one budget. Combined with a day of repeated testing — each dive
  ~70 catalogue requests, each cancelled dive still spending what it
  spent — that is enough on its own.

Conclusion: nothing in 2.6-2.9 made a dive more expensive. Heavy testing
against a newly-shared per-account budget, multiplied by a 10x retry
policy, drained the catalogue bucket.

---

## Next — Desktop layout

The app is mobile-first and desktop was never given a layout of its own.
Every breakpoint in the stylesheet is `max-width` (640px and 380px);
there is nothing above mobile. `.wrap` is capped at 760px regardless of
viewport, so on a 1920px screen the app is a 760px column with two
thirds of the screen empty.

Specifics from Joseph's screenshot at 1920px:

- Tiles sit two across in a 760px column. There is room for four to six.
- A single pinned artist occupies half the width of its row.
- The search field floats alone at the top of an otherwise empty band.
- Playlist cards are the only thing that reads as deliberate at this
  width.
- No visible navigation — the bottom tab bar is mobile-only, so desktop
  has no persistent way between Home and Settings.

Work: add breakpoints above 640px, widen `.wrap` progressively, let the
tile grid grow its column count with the viewport rather than staying at
two, and give desktop a navigation affordance that isn't the phone tab
bar. The results screen's docked action bar and full-bleed hero will
need checking at width too — both were designed against a phone.

Not a restyle. The visual language stays; it just needs to use the
space.

---

## Last.fm — decided, not built

Joseph registered the application on 6 Sept; approval was instant. One
key unlocks three features, so scope them together rather than building
dips and reopening the integration twice:

- ~~**Dips**~~ — *shipped in 2.8.49. Same catalogue read as a dive,
  ordered by Last.fm's top tracks, filled to an hour by duration.*
- ~~**Similar artists**~~ — *shipped in 2.8.46 as Recommended mixes.
  Crossed with the library rather than presented as bare names, since a
  recommendation you can't play is a shopping list.*
- ~~**Genre and subgenre mixes**~~ — *shipped in 2.8.42. Weight floor of
  25, minimum eight tracks, alias list for the spellings normalisation
  can't collapse, and shelving tags like "seen live" dropped. Fetched on
  demand with visible progress, heaviest artists first.*

**Each user brings their own key.** Same model as the Spotify Client ID
— a shipped key would be readable in a browser-only app, pooled across
everyone, and revocable if any one person abused it.

**Where it goes:** a field on the setup page, marked optional but
recommended, explaining that it powers popularity and suggestion
features. Everything Last.fm-backed must degrade rather than error when
no key is present — dips and genre mixes simply don't appear.

**Before building:** read the full documentation, including their rate
limits and terms, and write a derived `LASTFM_SURFACE.md` the way
`API_SURFACE.md` works for Spotify. Do not mirror their docs into the
repo. Worth checking whether album- and track-level tags go further
than artist tags alone.

---

## Compliance — from the API guidance, 4 Sept

- ~~**Attribution is missing.**~~ *Done in 2.9.85: the Settings footer
  credits Spotify and Last.fm, states that artwork and photographs
  belong to their owners, disclaims affiliation, and links the source
  and licence. Text only. Spotify's design guidelines also describe
  logo-based attribution; no Spotify logo asset ships with this repo,
  so if that's wanted it needs the official asset and a decision on
  where it sits.*
- **`library-cache.js` needs a decision.** It persists the user's Liked
  Songs with a 24-hour reconcile window. Defensible as the user's own
  data serving an immediate function, but not obviously "immediate
  use". Options: leave it, shorten the window, or make it session-only
  at a real cost in requests. Joseph's call.

---

## Beyond 3.0 — recorded so it isn't lost

- **Competitor review.** What stats.fm and others do that DeepDive
  doesn't. Worth doing before 4.0 scope is settled rather than after.
- **4.5 → 5.0: a real app store release**, packaged as an `.aab` for
  Android. Joseph corrected 4.0 to 4.5 as the version this follows.

---

## Multi-Dip — shipped in 2.9.0, 7 Sept

**3.0 is the final release, not this one.** Concert prep landed early,
alongside the rework, rather than being held back for its own version.

I took 3.0 for this build after reading "3.0 was the new 2.9 target" as
permission. It meant the opposite: 3.0 is what everything is working
towards. Rolled back the same session.

**setlist.fm is dropped.** Confirmed unreachable from a browser on two
engines. The alternatives were a server — refused throughout this
project — or a Capacitor wrapper fixing only the packaged Android
build, which would split what DeepDive is. Real setlists would only
have improved song *selection*; the weighting, the running order and
the library knowledge are what make the feature worth having.

**Still to build before 3.0**, from the original 3.x plan:

- ~~The **library-aware layer**~~ — *shipped in 2.9.1, and Joseph was
  right that it's a setting rather than a layer: three modes on dips and
  concert prep alike, since it's the same question in both.*
- ~~The **per-artist song count**~~ — *shipped in 2.9.5. Pinned artists
  come off the top of the night's budget so the rest still share what's
  left, rather than the total quietly shrinking.*
- ~~Saving a bill~~ — *shipped in 2.9.1, in history rather than its own
  store.*

**Superseded plan below, kept for the reasoning:**

## Session 6 — the original 3.x staging

⚠️ **Prerequisite — setlist.fm CORS check.** The only thing left, and
the riskiest unknown in 3.x. A test page is deployed at
`jpluker.github.io/DeepDive/cors-check.html` — paste the key, press the
button. It must be run from that origin, not from a local file, since
a file has origin `null` and servers treat it differently.

**Answered 7 Sept: setlist.fm cannot be called from a browser.**
Blocked on Brave (357ms) and Chrome (259ms) from the real origin —
two engines, same rejected preflight, so it is the API and not the
browser.

3.1 onwards therefore needs a decision Joseph has to make: a serverless
proxy (works, but is a server), a Capacitor wrapper (fixes only the
packaged app), or dropping real setlists and building on top tracks and
Last.fm ranking, which already works. `SETLISTFM_SURFACE.md` weighs all
three. **3.0 is unaffected** — it was always top-tracks only.

`SETLISTFM_SURFACE.md` records the rest of what the docs say, including
a second problem worth knowing early: artists there are identified by
MusicBrainz MBIDs, which Spotify doesn't expose, so the join has to go
through a name search. If the preflight is rejected, a browser-only app cannot call
setlist.fm at all, and 3.1 onwards needs either a proxy — which means
running a server, contradicting the entire architecture — or a
different source for setlists.

~~**Prerequisite — setlist.fm API key.**~~ *Obtained 7 Sept. Approval
was instant, contrary to the note here.*

Then 3.0 foundation (top-tracks, no extra keys), 3.1 real setlists,
3.2 edge cases, 3.3 library-aware layer, 3.4 Last.fm ranking, and
3.5 festival mode — **"Mitch X Presents Sucks"** — with the per-artist
song count slider.

---

## 4.x — Dashboard

Library overview, dive history promoted, Last.fm extended features, and
the concert discovery investigation.

---

## Under investigation

- **"Fans also like"** — Spotify's related-artists endpoint was among the
  things restricted in the Feb 2026 changes, so the obvious route is
  likely closed; worth a five-minute check before assuming. If it is
  gone, Last.fm's `artist.getSimilar` gives the same thing with match
  scores, and Deezer's related-artists needs no auth at all. Both are
  already noted for the 4.x dashboard, so this may simply arrive with
  that work rather than needing its own slot.

---

## Rejected, with reasons

- **Moving DeepDive to Quiet Precision (DESIGN.md Part B).** Joseph,
  15 Nov: "keep the look, it looks fine." The current look is recorded
  under Identity in `CLAUDE.md`.

- **"What's new since I last dove"** — only useful proactively, which
  means one request per artist across the dived list: the exact pattern
  behind every rate limit here. Tied to a manual dive it's pointless,
  since the dive surfaces the new tracks anyway.
- **Venue event listings** — the official Bandsintown API is
  artist-scoped with no venue endpoint, and its terms are for artists and
  their representatives. A library-intersection version was considered
  and rejected: it only surfaces artists you already know, which misses
  the point of following a venue.
- **A hosted, multi-user DeepDive** — scoped in detail, set aside.
- **Popularity sorting** — the field was removed in Feb 2026.
- **Shareable links** — needs a backend.

---

## Standing risks

- Spotify has broken things twice with API changes. Assume it will again.
- IndexedDB isn't permanent and privacy browsers may block it outright.
  The cache must always be rebuildable.
- Per-artist request patterns cause every rate limit. Anything scanning
  broadly needs pacing designed in from the start.
- Storage is per-browser; export/import mitigates, it doesn't fix.
