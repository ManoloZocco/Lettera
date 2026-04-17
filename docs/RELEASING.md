# Releasing Lettera

End-to-end guide for cutting a signed, auto-updating release. Written for
somebody new to Tauri's release tooling — follow top to bottom once, then use
the "Cutting a release" checklist for subsequent versions.

---

## 1. One-time setup

### Signing key

The Tauri updater signs every bundle with a minisign keypair. Clients verify
the signature against the public key baked into `src-tauri/tauri.conf.json`.
**If you lose the private key or its password, users on old versions can't
upgrade.** Back both up into your password manager immediately.

| What                    | Where                                |
| ----------------------- | ------------------------------------ |
| Private key (encrypted) | `~/.tauri/lettera.key`               |
| Key password            | initially `~/.tauri/lettera-password.txt` |
| Public key              | `src-tauri/tauri.conf.json` → `plugins.updater.pubkey` |

After you've copied the password into a password manager, delete the plaintext
file:

```bash
rm ~/.tauri/lettera-password.txt
```

Keep `~/.tauri/lettera.key` around on your dev machine (it's only useful for
local signing tests) — CI gets its own copy via the GitHub secret below.

### GitHub secrets

In the repo → Settings → Secrets and variables → Actions, add:

| Name | Value |
| ---- | ----- |
| `TAURI_SIGNING_PRIVATE_KEY` | Full contents of `~/.tauri/lettera.key` (paste the output of `cat ~/.tauri/lettera.key`, including the `untrusted comment:` lines). |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | The password for the private key. |
| `LETTERA_UPDATE_PAT` | Fine-grained PAT, repo scope `contents: read`, this repo only. Create at <https://github.com/settings/personal-access-tokens/new>. Set expiry to the longest allowed; you'll rotate it when the repo goes public. |

The PAT is what lets the shipped app download release assets while the repo is
private. It gets baked into the bundle at build time — see
`src/lib/updater.ts`. Treat it as a build-time secret, not a real secret: any
user can extract it from an installed binary. That's why its scope is
intentionally minimal (read-only, single repo).

### Placeholders to replace

A couple of `{{OWNER}}/{{REPO}}` and `your-org/lettera` placeholders are left
in the tree so the repo builds before it's actually hosted. Before the first
release, find-and-replace them with the real `gh-username/lettera`:

- `src-tauri/tauri.conf.json` → `plugins.updater.endpoints` (`{{OWNER}}/{{REPO}}`)
- `src/components/settings/sections/AboutSection.tsx` → `GITHUB_URL`, `DOCS_URL` (`your-org/lettera`)

---

## 2. Cutting a release

Repeat this section for every new version.

1. **Bump the version** in both:
   - `src-tauri/tauri.conf.json` → top-level `version`
   - `package.json` → top-level `version`

2. **Write release notes** in `src/content/release-notes.ts`:
   - Add a new entry at the top.
   - Update the exported `CURRENT_VERSION` constant so the What's New dialog
     opens for existing users on first launch.

3. **Commit and tag:**

   ```bash
   git add -A
   git commit -m "chore: release v0.2.0"
   git tag v0.2.0
   git push origin main v0.2.0
   ```

4. **Watch the workflow.** Pushing a `v*` tag triggers
   `.github/workflows/release.yml`. For now it builds only on macOS Apple
   Silicon (`aarch64-apple-darwin`), signs the bundle, and attaches it plus
   the updater manifest (`latest.json`) to a **draft** release. Typical
   runtime: ~7 minutes on a cold cache. Adding more platforms is a matter of
   reintroducing entries to the matrix (see section 6).

5. **Publish.** In the Releases UI, review the draft release, edit the
   description if needed, then hit "Publish release". The updater endpoint
   (`https://github.com/{{OWNER}}/{{REPO}}/releases/latest/download/latest.json`)
   only serves non-draft, non-prerelease releases, so nothing is live until you
   publish.

6. **Verify from an installed app.** Install the previous version, hit
   Settings → About → Check for updates, confirm the upgrade flow completes
   and the app relaunches on the new version.

Once you've proven the flow is reliable, you can flip `releaseDraft` from
`true` to `false` in the workflow to auto-publish.

### Quick installer (Apple Silicon, non-notarized builds)

For internal/beta users on Apple Silicon, provide this one-liner install
command. It downloads and runs the installer script that installs the app in
`/Applications` and removes `com.apple.quarantine`.

Public repo (no auth required, stable URL from release assets):

```bash
curl -fsSL https://github.com/ManoloZocco/Lettera/releases/latest/download/install-macos-aarch64.sh | bash
```

Private repo (requires token with `repo` read access):

```bash
curl -fsSL \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  https://github.com/ManoloZocco/Lettera/releases/latest/download/install-macos-aarch64.sh | bash
```

Useful variants:

```bash
# Install a specific tag instead of latest published release
curl -fsSL https://github.com/ManoloZocco/Lettera/releases/latest/download/install-macos-aarch64.sh | bash -s -- --tag v0.1.1

# Same, but with explicit repo slug
curl -fsSL https://github.com/ManoloZocco/Lettera/releases/latest/download/install-macos-aarch64.sh | bash -s -- --repo ManoloZocco/Lettera --tag v0.1.1
```

---

## 3. Beta / dev channels (deferred)

The About pane exposes a channel selector (stable / beta / dev), but the
client currently always resolves to the stable endpoint. Wiring is stubbed in
`AboutSection.tsx` (look for `TODO(channels)`). First version ships stable
only.

When you're ready to light up beta / dev:

- Publish the release with the matching tag suffix (`v0.2.0-beta.1`,
  `v0.2.0-dev.1`). The workflow already flips `prerelease: true` for these.
- Extend `src/lib/updater.ts` to pick an endpoint per channel. A simple
  approach is to point non-stable channels at
  `https://github.com/{{OWNER}}/{{REPO}}/releases/tags/<latest-prerelease-tag>/download/latest.json`
  (you'll need a small resolver that queries the GitHub releases API to find
  the latest tag matching `-beta.` or `-dev.`). Tauri's updater does **not**
  support a `{{channel}}` template variable, so this has to happen client-side
  before the `check()` call.

---

## 4. When the repo goes public

Once the repo is public, GitHub Releases can be downloaded anonymously and the
PAT is no longer needed. Remove it in three places:

1. In `src/lib/updater.ts`, delete the `PAT` constant, the `authHeaders()`
   helper, and the `headers` option on the `check()` call.
2. In GitHub → Settings → Secrets → Actions, delete `LETTERA_UPDATE_PAT`.
3. In `.github/workflows/release.yml`, remove the `VITE_UPDATE_PAT` env line.

That's it — the endpoint URL stays the same, just stops needing auth.

---

## 5. Key rotation

If the signing key is ever compromised, or you migrate machines and want a
fresh one:

1. Generate a new keypair: `bun tauri signer generate -w ~/.tauri/lettera.key`
   (will prompt for a new password — store it immediately).
2. Ship one last update **with the old key** whose release notes warn users to
   re-download from GitHub on their next launch. The existing fleet will
   accept this update because it matches the current embedded pubkey.
3. Update `src-tauri/tauri.conf.json` → `plugins.updater.pubkey` with the new
   public key.
4. Update the `TAURI_SIGNING_PRIVATE_KEY` and
   `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` secrets with the new values.
5. Cut the next release with the new key. Clients that took step 2's update
   will trust the new pubkey; clients that didn't will be stuck on whatever
   version they had — they'll need to re-download manually.

There is no way to "revoke" a pubkey remotely, so any user still running a
build with the old embedded pubkey could in theory be served a malicious
update signed by a leaked old key. This is why rotation is painful; do it only
if you have reason to believe the key leaked.

---

## 6. Expanding the build matrix

The current workflow builds only Apple Silicon macOS. To add other targets,
edit `.github/workflows/release.yml` and convert the single-runner job into
a matrix. Example skeleton (paste back the non–Apple-Silicon entries you want
to restore):

```yaml
strategy:
  fail-fast: false
  matrix:
    include:
      - platform: macos-14
        args: "--target aarch64-apple-darwin"
      - platform: macos-13
        args: "--target x86_64-apple-darwin"   # Intel macs
      - platform: ubuntu-22.04
        args: ""                               # Linux x86_64 (.deb/.rpm/.AppImage)
      - platform: windows-latest
        args: ""                               # Windows x64 (.exe/.msi)
runs-on: ${{ matrix.platform }}
```

If you add Ubuntu, also restore the `Install Linux deps` step:

```yaml
- name: Install Linux deps
  if: matrix.platform == 'ubuntu-22.04'
  run: |
    sudo apt-get update
    sudo apt-get install -y libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf
```

And generalize the Rust `targets` line back to a conditional that matches the
platform. `tauri-action` handles the rest: it will append each platform's
bundle to the same draft release and extend `latest.json` with one entry per
`platform-arch` pair.
