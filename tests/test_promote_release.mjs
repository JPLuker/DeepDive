// The step that turns tested builds into the main release (2.9.159).
// RELEASES.md 2.5 and Part 6; the rules here are the ones it must keep.
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const check = (label, ok) => { if (ok) pass++; else { fail++; console.log('FAIL:', label); } };
const sh = readFileSync(new URL('../tools/promote-release.sh', import.meta.url), 'utf8');
const wf = readFileSync(new URL('../.github/workflows/promote.yml', import.meta.url), 'utf8');

check('fails closed', /^set -euo pipefail$/m.test(sh));
check('only by hand, never on a push', /on:\s*\n\s*workflow_dispatch:/.test(wf) && !/\bpush:/.test(wf));
check('inputs reach the script through the environment', /TESTED: \$\{\{ github\.event\.inputs\.tested \}\}/.test(wf) && !/promote-release\.sh[^\n]*\$\{\{/.test(wf));
check('a published number is never replaced', /is already published\. A published number is never rebuilt or replaced/.test(sh));
check('notes come from CHANGELOG.md', /node tools\/release-notes\.mjs "\$V"/.test(sh));

// Promote, don't rebuild: the files are the tested ones.
check('files come from the untested release', /gh release download "\$src"/.test(sh) && !/cargo|tauri build|gradle/.test(sh));
check('each file is checked against its published checksum', /sha256sum --check --strict SHA256SUMS\.txt/.test(sh));
check('the renamed copy is byte-for-byte the tested file', /cmp -s "\$dir\/\$name" "\$OUT\/\$stable"/.test(sh));
check('only -UNTESTED leaves the name', /stable="\$\{name\/-UNTESTED\/\}"/.test(sh));
check('only pre-releases are promoted', /isn't a pre-release, so it isn't one of ours/.test(sh));

// The Android updater's stable channel needs versionName == tag.
check('the tested build must already carry this number', /BUILD is '\$\{build\}', not \$\{V\}/.test(sh));

check('checksums are made last, from what is uploaded', sh.indexOf('sha256sum -- * > SHA256SUMS.txt') > sh.indexOf('cmp -s'));
check('the main release is Latest', /--latest\b/.test(sh) && !/--prerelease/.test(sh));
check('it never links to the untested releases', !/untested/i.test(sh.slice(sh.indexOf('## Downloads'), sh.indexOf('notes.md"'))));
check('what is unsigned is said', /aren't code-signed/.test(sh) && /aren't signed/.test(sh));

// After publishing: fetch and check again.
check('checks it is not a pre-release or draft', /prerelease=false/.test(sh) && /draft=false/.test(sh));
check('checks every file arrived whole', /"\$name \$size uploaded"/.test(sh));
check('checks it really is Latest', /releases\/latest" --jq \.tag_name/.test(sh));
check('records who tested it on the untested release, files untouched', /\*\*Tested:\*\*/.test(sh) && !/gh release delete-asset|gh release upload "\$src"/.test(sh));
check('a dry run publishes nothing', sh.indexOf('DRY_RUN') < sh.indexOf('gh release create'));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
