# Project Map VS Code extension

This specification covers implementation, verification and packaging of the
desktop extension. No service, telemetry or external API is needed for local use.

Optional Enhanced analysis is separate from that local scan. An explicit user request with a session-only OpenRouter key sends a previewed, bounded metadata projection through the extension host. It never enables Webview network access or executes model output. Suggestions group existing object IDs into business modules, marked as AI inference; source-derived script references remain deterministic. Refresh, root changes, page disposal and cancellation invalidate pending generations. Keys and suggestions are excluded from saved view state and JSON exports. Account billing belongs to the user; no automatic paid retries occur.

## Architecture and scope

An independently versioned extension package ships a recorded snapshot of the
existing Project Map parser and UI. The workspace extension host owns file URIs,
scanning and native editor actions. A cancellable Node worker parses bounded
source inputs. A network-disabled Webview renders sanitized analysis results.
Core changes are documented against `vendor/project-map/UPSTREAM.json`.

Desktop VS Code is the initial install target. Multi-root workspaces expose a
folder selector. `workspace.fs` preserves provider URIs for remote and virtual
workspaces; no remote support claim is made without corresponding validation.

## Acceptance

1. Open the current workspace from the command palette or folder context menu;
   clear states for no folder, empty input, cancellation, read failure and partial analysis.
2. Enforce case-insensitive privacy/dependency exclusions, skip symlinks, reject
   invalid directory entries, limit traversal depth/entries, file count and both
   declared/actual byte sizes. Never execute workspace code.
3. Worker cancellation, timeout/crash handling and generation checks prevent stale
   results/errors/progress from replacing a newer scan. Dispose releases resources.
4. Native source navigation uses host-owned node/evidence IDs and exact URI maps.
   Reject malformed/stale messages; never accept arbitrary file paths or commands.
5. Create/save/rename/delete changes refresh through debounce. Preserve filters,
   selection and zoom; changed IDs restore only through unique semantic identity.
6. Dark/light/high-contrast themes, keyboard operation, editor splits, resizable
   panels, locale switching and Webview hide/reopen remain usable.
7. No external network requests from the Webview; no persistent source snapshots.
   Export uses native save UI and the host-owned graph. Bundle licenses included.
8. Freeze meaningful failing unit cases before implementation, run real Extension
   Host checks and inspect/install the VSIX. Preserve the web app's frozen tests.
9. Produce README, privacy, changelog, troubleshooting, reproducible CI/package and
   OIDC release workflow. Local package identity cannot accidentally publish.

## Release gates

Use a confirmed Marketplace publisher for public releases; local candidates use
the reserved development identity enforced by the release checker.
Record tested platforms and limitations honestly; do not equate a passing local
suite with verified cross-platform production behavior.

## Activity Bar entry (0.2.1)

Provide a persistent Project Map Activity Bar icon and native Workspace Maps
view. Selecting a workspace folder opens its map in the editor. Keep the command
palette and Explorer context menu available as alternative entry points.

- The view lists current workspace roots and updates after folders are added or
  removed; selecting an item passes its original URI to the existing open command.
- With no workspace, show an Open Folder action. Opening the sidebar itself must
  not scan files or steal focus by opening an editor automatically.
- Provide visible open-map and refresh toolbar actions, theme-compatible icon,
  keyboard navigation, and correct disposal of view/event subscriptions.
- Include the icon in the actual VSIX and integration fixture. Validate release
  channel metadata against the requested channel before upload.
- Preserve the existing frozen test corpus. Record external regression probes
  before implementation, run the existing suite and real Extension Host checks,
  then inspect a normal installed VS Code window and the default Marketplace
  installation path.
