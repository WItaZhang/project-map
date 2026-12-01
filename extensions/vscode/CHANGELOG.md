# Changelog

## 0.4.2

- Add Back and Forward buttons to revisit objects and overview/focus views, including the viewport and inspector context. A new selection after going back starts a new branch.
- Organize Scripts by parent directory with collapsible folder groups. Individual script relationships and source evidence remain available in focus views.
- Use short request-local IDs for optional AI grouping, reducing output spent repeating long paths. Validate and map every returned member back to the original object locally.
- Explain truncated output, refusals, invalid JSON, unknown or repeated members, oversized responses and provider errors separately. Retain the existing request budget, per-request consent and no automatic paid retries.

## 0.4.1

- Link explicit `python -m package` commands in Skill instructions to a unique local Python file or package `__main__.py`, including supported `src/` layouts and `uv run` / `poetry run` wrappers.
- Preserve the original command as textual source evidence. Dynamic module names, ambiguous entries and commands using an unresolved working directory remain unlinked; subcommand implementation calls are not inferred.
- This connection is part of local basic analysis and does not require an API key or Enhanced mode.

## 0.4.0

- Rename file-level Module nodes to Script, reserving business modules for architectural groupings. Exported graph identifiers remain compatible.
- Connect Skill instructions to explicit script paths and unique script filenames, with source-line evidence. Support shell scripts and recognized extensionless scripts in `scripts/` and `bin/`; reject ambiguous names, external links and path-prefix false matches.
- Add optional Enhanced business-module suggestions using your own OpenRouter key. Includes model selection, official key/credits links, an exact metadata preview, per-request consent, bounded requests, cancellation and actionable account errors.
- Keep AI suggestions separate from source-derived relationships, with member navigation and stale-result isolation. Keys remain in memory and are excluded from settings, exports and logs. Basic analysis remains local and works without an account.

## 0.2.1 — Activity Bar access

- Add a Project Map Activity Bar icon and native Workspace Maps sidebar. Click a workspace folder to open its map without using the command palette.
- List every folder in multi-root workspaces, update the list when roots change, and show Open Folder when the window has no workspace.
- Add sidebar actions for opening and refreshing the map, with a theme-compatible icon included in the VSIX.
- Validate the release channel and required sidebar asset in the exact package uploaded to Marketplace.

## 0.2.0 — First stable-channel package

- Add the first stable-channel package for Marketplace's default **Install** action and `code --install-extension witazhang.project-map` without `--pre-release`.
- Make stable packaging and publication the default; preview releases require an explicit pre-release selection.
- Keep runtime functionality unchanged from 0.1.0. This version changes release-channel metadata and installation guidance.

## 0.1.0 — First pre-release

The first pre-release packages Project Map for desktop VS Code as `witazhang.project-map`.

- Open a workspace folder as a map of declared Skills, agents, tools, MCP configuration and source evidence.
- Navigate from object definitions and relationships to source locations in the native editor.
- Refresh on supported file changes, with bounded scanning, cancellation and protection against stale analysis results.
- Choose a folder in multi-root workspaces; keep URI handling in the extension host.
- Use theme-aware controls, bilingual labels, persisted navigation state and resizable panels.
- Export an explicitly requested graph through VS Code's save dialog.
- Bundle the parser, UI, runtime dependencies and third-party licenses in a standalone VSIX.
- Add package verification, cross-platform CI configuration and a manual Trusted Publishing workflow that rejects the placeholder publisher.

Windows, macOS and Ubuntu stable VS Code jobs, plus Ubuntu with VS Code 1.105.0, passed verification, Extension Host integration and packaging at commit `124a1b3a18ca46f711b943c1bdf90848aba7293a`. The publisher account is confirmed; the final release commit still requires its own CI checks and package audit before submission.
