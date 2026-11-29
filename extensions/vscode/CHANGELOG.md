# Changelog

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
