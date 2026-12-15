#!/usr/bin/env bash
# Turn tested UNTESTED builds into the main release (RELEASES.md 2.5 and
# Part 6). Run by the "Promote tested release" workflow once Joseph has
# tested a version's builds on real devices.
#
#   promote-release.sh <version> <tested note> <platform>...
#   promote-release.sh 3.0.0 "Joseph: Pixel, Android 15; Lappy, elementary OS 8; 20 Dec" android linux
#
# Promote, don't rebuild (6.1.5): the files come from the
# v<version>-untested-<platform> releases, their checksums are checked
# against the SHA256SUMS.txt published with them, and only the name
# loses "-UNTESTED". A rebuild would be a different binary from the one
# that was tested.
#
# The Android updater's stable channel looks for
# DeepDive-<version>-Android-universal.apk on a non-pre-release v<version>
# and refuses an APK whose versionName differs from the tag. So the
# tested build has to have been numbered <version> already: promoting a
# 2.9.x build as 3.0.0 can't work and is refused below.
#
# Fails closed: any check that can't run or doesn't pass stops it before
# anything is published. Platforms not listed stay where they are, in
# their untested pre-release. The main release never mentions them (2.4).
#
# Needs GITHUB_REPOSITORY and GH_TOKEN. WORK sets the scratch folder.
set -euo pipefail
V="${1:?version, e.g. 3.0.0}"; NOTE="${2:?who tested it, on what, and when}"; shift 2
[ "$#" -gt 0 ] || { echo "::error::Name at least one tested platform (android, linux, windows)."; exit 1; }
REPO="${GITHUB_REPOSITORY:?GITHUB_REPOSITORY}"
WORK="${WORK:-$(mktemp -d)}"
TAG="v${V}"

[[ "$V" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "::error::$V isn't major.minor.patch."; exit 1; }
[ "${#NOTE}" -ge 10 ] || { echo "::error::Say who tested it, on what, and when."; exit 1; }
if gh api "repos/${REPO}/releases/tags/${TAG}" > /dev/null 2>&1; then
  echo "::error::$TAG is already published. A published number is never rebuilt or replaced."; exit 1
fi
CHANGES="$(node tools/release-notes.mjs "$V")"

# What each platform must carry. Flatpak is optional, as in native.yml:
# its build fails on its own sometimes and the other formats still work.
required() {
  case "$1" in
    android) echo "DeepDive-${V}-Android-universal-UNTESTED.apk" ;;
    linux)   echo "DeepDive-${V}-Linux-x64-UNTESTED.AppImage DeepDive-${V}-Linux-x64-UNTESTED.deb DeepDive-${V}-Linux-x64-UNTESTED.rpm DeepDive-${V}-Linux-x64-UNTESTED.tar.gz" ;;
    windows) echo "DeepDive-${V}-Windows-x64-Setup-UNTESTED.exe DeepDive-${V}-Windows-x64-UNTESTED.msi DeepDive-${V}-Windows-x64-portable-UNTESTED.exe" ;;
    *) echo "::error::Unknown platform: $1" >&2; return 1 ;;
  esac
}
optional() { [ "$1" = linux ] && echo "DeepDive-${V}-Linux-x64-UNTESTED.flatpak" || true; }

OUT="$WORK/release"; mkdir -p "$OUT"
TARGET=""
for p in "$@"; do
  src="v${V}-untested-${p}"
  info="$(gh api "repos/${REPO}/releases/tags/${src}" --jq '"\(.target_commitish) \(.prerelease)"')" \
    || { echo "::error::No $src release to promote. Build ${V} for ${p} first."; exit 1; }
  commit="${info% *}"
  [ "${info#* }" = true ] || { echo "::error::$src isn't a pre-release, so it isn't one of ours to promote."; exit 1; }
  [ -z "$TARGET" ] && TARGET="$commit"
  dir="$WORK/$p"; mkdir -p "$dir"
  gh release download "$src" --repo "$REPO" --dir "$dir"
  # 6.1.1 and 6.1.5: every file is the one that was published and tested.
  [ -s "$dir/SHA256SUMS.txt" ] || { echo "::error::$src has no SHA256SUMS.txt."; exit 1; }
  ( cd "$dir" && sha256sum --check --strict SHA256SUMS.txt ) \
    || { echo "::error::A file on $src doesn't match its published checksum."; exit 1; }
  names="$(required "$p")"
  opt="$(optional "$p")"; [ -n "$opt" ] && [ -s "$dir/$opt" ] && names="$names $opt"
  for name in $names; do
    [ -s "$dir/$name" ] || { echo "::error::$src is missing $name."; exit 1; }
    grep -q "  ${name}\$" "$dir/SHA256SUMS.txt" || { echo "::error::$name isn't in $src's checksums."; exit 1; }
    stable="${name/-UNTESTED/}"
    cp "$dir/$name" "$OUT/$stable"
    cmp -s "$dir/$name" "$OUT/$stable" || { echo "::error::$stable doesn't match the tested $name."; exit 1; }
  done
done

# The web app's About screen shows BUILD. It has to read the same number
# as the tag, at the commit the builds came from.
build="$(git show "${TARGET}:docs/js/app.js" | sed -n 's/^export const BUILD = "\(.*\)";$/\1/p')"
[ "$build" = "$V" ] || { echo "::error::The tested builds came from a commit where BUILD is '${build}', not ${V}."; exit 1; }

# 6.1.4: checksums last, from exactly the files being uploaded.
( cd "$OUT" && sha256sum -- * > SHA256SUMS.txt )

url() { echo "https://github.com/${REPO}/releases/download/${TAG}/$1"; }
{
  echo "$CHANGES"
  # 6.2.3: say what's unsigned and what the user will see.
  if [ -e "$OUT/DeepDive-${V}-Windows-x64-Setup.exe" ]; then
    echo
    echo "The Windows builds aren't code-signed, so SmartScreen will say the publisher is unknown. Choose More info, then Run anyway."
  fi
  if [ -e "$OUT/DeepDive-${V}-Linux-x64.AppImage" ]; then
    echo
    echo "The Linux builds aren't signed. The AppImage needs \`chmod +x\` before it runs."
  fi
  echo
  echo "## Downloads"
  if [ -e "$OUT/DeepDive-${V}-Android-universal.apk" ]; then
    echo "**Android:** [APK]($(url "DeepDive-${V}-Android-universal.apk"))"
  fi
  if [ -e "$OUT/DeepDive-${V}-Linux-x64.deb" ]; then
    line="**Linux:** [AppImage]($(url "DeepDive-${V}-Linux-x64.AppImage")) · [.deb]($(url "DeepDive-${V}-Linux-x64.deb")) · [.rpm]($(url "DeepDive-${V}-Linux-x64.rpm"))"
    [ -e "$OUT/DeepDive-${V}-Linux-x64.flatpak" ] && line="$line · [Flatpak]($(url "DeepDive-${V}-Linux-x64.flatpak"))"
    echo "$line · [.tar.gz]($(url "DeepDive-${V}-Linux-x64.tar.gz"))"
  fi
  if [ -e "$OUT/DeepDive-${V}-Windows-x64-Setup.exe" ]; then
    echo "**Windows:** [Installer]($(url "DeepDive-${V}-Windows-x64-Setup.exe")) · [MSI]($(url "DeepDive-${V}-Windows-x64.msi")) · [Portable]($(url "DeepDive-${V}-Windows-x64-portable.exe"))"
  fi
  echo "**Web:** [jpluker.github.io/DeepDive/app](https://jpluker.github.io/DeepDive/app/)"
} > "$WORK/notes.md"

if [ "${DRY_RUN:-}" = 1 ]; then
  echo "Dry run: would publish $TAG at $TARGET with:"; ls -la "$OUT"; cat "$WORK/notes.md"; exit 0
fi

# Created first and uploaded to after: creating with files in one call
# was refused for CI's token in 2.9.149 (see publish-untested.sh).
gh release create "$TAG" --repo "$REPO" --target "$TARGET" \
  --title "DeepDive ${V}" --notes-file "$WORK/notes.md" --latest
gh release upload "$TAG" --repo "$REPO" "$OUT"/*

# 6.2.1 and 6.2.2: fetch what was published and check it again.
PUBLISHED="$(gh api "repos/${REPO}/releases/tags/${TAG}" \
  --jq '"prerelease=\(.prerelease)", "draft=\(.draft)", (.assets[] | "\(.name) \(.size) \(.state)")')"
echo "$PUBLISHED"
printf '%s\n' "$PUBLISHED" | grep -qx 'prerelease=false' || { echo "::error::$TAG came out as a pre-release."; exit 1; }
printf '%s\n' "$PUBLISHED" | grep -qx 'draft=false' || { echo "::error::$TAG came out as a draft."; exit 1; }
for f in "$OUT"/*; do
  name="$(basename "$f")"; size="$(stat -c %s "$f")"
  printf '%s\n' "$PUBLISHED" | grep -qx "$name $size uploaded" \
    || { echo "::error::$name is missing, incomplete or a different size on $TAG."; exit 1; }
done
latest="$(gh api "repos/${REPO}/releases/latest" --jq .tag_name)"
[ "$latest" = "$TAG" ] || { echo "::error::$TAG published, but Latest is $latest."; exit 1; }

# 2.5.1: the untested release records who tested it. Notes only; its
# files are never renamed or moved (2.5.3).
for p in "$@"; do
  src="v${V}-untested-${p}"
  body="$(gh api "repos/${REPO}/releases/tags/${src}" --jq .body)"
  printf '%s\n\n**Tested:** %s. Promoted to %s.\n' "$body" "$NOTE" "$TAG" > "$WORK/tested-${p}.md"
  gh release edit "$src" --repo "$REPO" --notes-file "$WORK/tested-${p}.md"
done
echo "Published $TAG from the tested builds for: $*."
