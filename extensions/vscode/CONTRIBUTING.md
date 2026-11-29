# Contributing to Project Map for VS Code

This is an independently buildable extension package. The imported Project Map code is vendored so a clean checkout does not need another local repository or a development server.

## Setup

Use Node.js 22.18+ or 24.11+ and npm. From the repository root, enter the independently buildable extension package:

```sh
cd extensions/vscode
npm ci
npm run verify
npm run test:integration
```

`npm run package` performs verification and creates the installable VSIX under `artifacts/`. Use **Extensions: Install from VSIX…** in a separate VS Code profile for local acceptance.

## Component boundaries

- `src/` owns workspace URIs, file scanning, cancellation, workers, native editor actions and the message protocol.
- `webview/` adapts the map to the editor's themes, controls and persisted view state.
- `vendor/project-map/` contains the recorded parser/UI snapshot. `UPSTREAM.json` records the imported source and file hashes; keep extension-specific modifications identifiable when synchronizing.
- `scripts/build.mjs` bundles both host entries and the Webview, and derives third-party notices from the bundled dependency graph.
- `resources/icon.svg` is the editable icon source. `resources/icon.png` is the shipped Marketplace asset.

Keep workspace access and file resolution in the host. Webview messages identify objects from a current snapshot; they must not contain executable commands or arbitrary filesystem paths. Parsing must remain in its worker. Do not add network calls or telemetry without an explicit product and privacy review.

## Verification

Meaningful regression cases should fail before a fix and cover observable behavior rather than duplicate implementation details. Follow any active local test-freeze instructions; do not weaken frozen tests to make a change pass.

```sh
npm run typecheck
npm test
npm run build
npm run test:integration
```

The Extension Development Host checks are separate from unit tests. Verify source navigation, changes and deletion, cancellation, closing/reopening the map, stale messages and partial imports in the actual editor. Exercise minimum-supported VS Code as well as current stable. Linux headless runs need an X server, provided in CI by `xvfb-run`.

At commit `124a1b3a18ca46f711b943c1bdf90848aba7293a`, Windows/macOS/Ubuntu stable and Ubuntu 1.105.0 jobs all passed verification, Extension Host integration, packaging and artifact upload. [CI run](https://github.com/WItaZhang/project-map/actions/runs/46213836553). This matrix does not verify Remote SSH, WSL, virtual file-system providers or browser-only vscode.dev. Keep release claims within the recorded coverage and rerun the matrix for the release commit.

The integration runner stages byte-for-byte copies of the built runtime and icon in its temporary sandbox. Only that fixture's manifest publisher becomes `project-map-local`, so the frozen integration cases keep a stable extension ID when the real publisher is configured. Release identity and the actual VSIX manifest are checked separately by `release:check`; the integration fixture does not validate publisher ownership. Set `VSCODE_VERSION` to test a specific version, or `VSCODE_EXECUTABLE` to use an already installed VS Code binary.

For visual changes, inspect light, dark and high-contrast themes. Test narrow editor splits and widths immediately below and above every layout breakpoint. Drag both panel boundaries with real pointer input; confirm actual element sizes change, not only ARIA attributes or stored preferences. Retain full source text when visible labels are truncated.

## Packaging and release

The VSIX allowlist includes only the manifest, user documentation, license, bundles and PNG icon. Source, fixtures, credentials, dependency directories and development tooling must remain outside it. Inspect the package contents before a release and verify third-party notices are present.

The confirmed publisher is `witazhang`, giving the extension the identity `witazhang.project-map`. `project-map-local` remains the integration fixture identity, and the release validator still refuses that placeholder for publication. Use the stable channel by default and validate the exact VSIX:

```sh
npm run package
RELEASE_PUBLISHER=witazhang PRE_RELEASE=false npm run release:check -- artifacts/project-map-0.2.1.vsix
```

For a stable release, leave the publication workflow's `prerelease` input set to `false`. Preview releases require explicitly selecting `prerelease: true`; a local preview package likewise requires `npm run package -- --pre-release`. Stable releases support the default Marketplace **Install** action and `code --install-extension witazhang.project-map` without a channel flag.

The release checker verifies that `PRE_RELEASE` matches the inspected VSIX and that the Activity Bar icon is included. After publication, verify a fresh Marketplace installation without `--pre-release` or a pinned version, then open the map through the Activity Bar. An upload success alone does not confirm the public installation path.

The release workflow at `.github/workflows/vscode-publish.yml` only runs by manual dispatch on `main` and requires the complete `vscode-ci.yml` matrix to pass. As of 2026-11-28, the GitHub `marketplace` environment exists, permits only `main`, and has no required reviewers. Publisher registration is complete and the account has the Owner role. The active Marketplace Trusted Publishing policy binds `WItaZhang/project-map`, `vscode-publish.yml` and the `marketplace` environment. The workflow uses a short-lived OIDC credential; it does not expect a stored Marketplace PAT. See the [official publishing guide](https://code.visualstudio.com/api/working-with-extensions/publishing-extension).

Version, publisher, platform coverage and screenshots must describe the actual package. Do not label configured checks as passed checks or an unsubmitted candidate as a published extension.
