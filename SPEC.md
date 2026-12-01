# Project Map: public-product quality pass

## Product promise

A developer can import an agent project, understand its declared capabilities,
follow each relationship to source evidence, and share an immutable public-repo
view. Basic analysis stays local and does not execute imported code or call an LLM.

This specification records the product scope and acceptance examples for the
web application and its public release.

## Acceptance

1. **Useful first view.** Skills, agents, instructions, plugins and tools are
   visible ahead of implementation modules. A project with 300 modules and one
   Skill shows that Skill immediately. Filtering/search can reach every object;
   a canvas limit must never silently hide the rest of the project.
2. **Real-world syntax.** Valid `.ts` generic arrows/type assertions and CommonJS
   top-level returns parse. Nested MCP registrations and Python decorated
   functions are discovered. Recognize imported OpenAI `function_tool`,
   LangChain/Claude `tool`, and Claude SDK tool factories. Do not bind a nested
   receiver to a shadowed outer server or guess dynamic tool names.
3. **Agent configuration.** Recognize plugin agents and commands, AGENTS.md /
   CLAUDE.md, plugin manifests and hooks. Show explicit containment and local
   document/resource references with file/line evidence. Never infer a runtime
   invocation from containment or a textual mention.
4. **Large projects.** The app selects agent metadata first within existing
   2,000-file / 20-MB analysis budgets. Show partial-analysis status and skipped
   paths. ZIP metadata is validated before decompression; secrets, dependencies,
   invalid paths and oversized individual files remain excluded. Keep strict
   importer mode available for callers requiring complete snapshots.
5. **Share and return.** Public repository links include the exact commit and
   optional selected object. Opening one restores the view; browser navigation
   works. Local imports never put source or local paths in a share URL. Refresh
   deliberately advances to branch HEAD. Include real-repository entry points
   and an obvious feedback route.
6. **Inspect and take away.** Clear empty/error/loading states, keyboard access,
   responsive layout, bilingual product copy and useful analysis diagnostics.
   Export a structured graph with provenance and evidence for downstream use.
7. **Evidence.** Run the original test suite unchanged, add failing regression
   cases before fixes, run production build, exercise the real browser, and
   compare the same public-repository commits before/after. Record counts as
   coverage observations, never as measured recall without a labeled oracle.
8. **Text boundaries.** SVG labels fit measured glyph bounds with horizontal
   padding, including CJK, combining marks and emoji at 18–280% zoom. Truncated
   paths retain filenames where possible; full source text remains inspectable.
9. **Resizable panels.** Drag either docked panel boundary; persist its width,
   allow arrow-key adjustment, double-click reset and Escape cancellation. Keep
   at least 320 CSS pixels for the canvas and retain mobile drawer behavior.

The website deploys to Vercel. The desktop VS Code extension lives in
`extensions/vscode` and has its own acceptance specification and release gates.

## Boundaries

This pass does not add billing, accounts, private GitHub authorization, runtime
permission claims, Go/Rust parsing, or publish to communities. Public adoption,
retention and willingness to pay require real user research. No dependency is
added without reviewing its purpose and runtime cost. Web and extension builds
are verified separately before publication.

## Verification

`npm test && npm run build` is the required local gate. Real-repository results
and browser observations will be recorded in `docs/quality-report.md`.

## Scripts and optional business-module analysis (2026-11-30)

- File-level objects are shown as Script / 脚本. Preserve legacy internal `module`
  IDs and filter values for existing snapshots and navigation state.
- Link explicit Skill references to existing imported scripts, including bounded
  relative paths, exact names, quoted paths and supported shell scripts. Keep
  original line evidence; reject external URLs, unknown dynamic paths, partial
  filename matches and ambiguous bare names. Never execute scripts.
- Add an opt-in Enhanced / 加强版 entry in the web app and VS Code. Users provide
  their own OpenRouter API key and explicitly consent to each generation after
  inspecting a bounded metadata preview. Link to official key and credits pages.
- Send only the previewed object IDs/names/relative paths/descriptions and static
  relations. Exclude raw source, config objects/values, credentials and telemetry.
  Keep keys in window memory only, outside URLs, logs, exports and saved state.
- Generate a separate, clearly marked AI business-module view with membership
  grounded in existing node IDs. Keep the source-derived graph intact; do not
  infer new runtime calls. Clicking a member returns to its existing source node.
- Support explicit cancellation, bounded request/response budgets, actionable
  failures, no automatic paid retries and stale-result rejection after refresh,
  workspace change or disposal. VS Code performs network requests in its host;
  the Webview retains its network-disabled CSP.
- Verify with fixed external regression probes, the existing frozen suites and
  real browser/editor flows. Paid live-model verification requires a user-owned
  key and explicit budget authorization; mock validation must be labeled as such.

## Explicit Python module entry points (0.4.1)

- Recognize literal `python -m package_name` and `python3 -m package_name.cli`
  commands in Skill instructions, including inline and fenced code. Resolve only
  a unique imported `package_name.py` or `package_name/__main__.py` (and the
  corresponding `src/` layout). Preserve the actual command's source line.
- Python version suffixes and explicitly supported `uv run` / `poetry run`
  wrappers may be recognized. Dynamic module names, external URLs, changed
  working directories, quoted fake commands and ambiguous candidates must not
  become graph edges. Imported project code is never executed.
- Keep these edges as textual script references. Do not infer which implementation
  handles a command's subcommands; existing source import edges remain separate.
- Cover the missing behavior with fixed external probes before implementation,
  then run existing frozen tests and confirm the fix in the reported workspace.
  Private workspace paths and excerpts remain local and are not published.
- Sync the shared parser into the extension, verify a packaged installation,
  publish the patch, and update the user's installed extension. Distinguish the
  installed version from an already running editor that still needs a reload.

## Navigation, script folders and bounded AI responses (0.4.2)

- Add accessible Back / Forward arrows to the shared canvas toolbar. Keep a
  bounded per-project history of selected objects and overview/focus navigation;
  restore viewport, graph positions, search/filter and inspector context. A new
  selection after going back discards the forward branch; duplicate selections
  do not add entries. Preferences such as language and panel widths do not rewind.
- Reset history on project changes, discard missing objects on same-project
  refresh, and keep browser route restoration separate from user navigation.
  Enhanced-result member clicks participate in the same history.
- Group Scripts by their actual parent directory in the object list and overview.
  Offer folder expansion/collapse, show counts and full-path tooltips, and keep
  focus views and source evidence tied to individual scripts. Folder presentation
  must not change the underlying graph or imply an AI business-module boundary.
- Preserve keyboard access, visible disabled navigation states, and layouts down
  to 320 CSS pixels in English/Chinese and VS Code light/dark themes.
- Use short request-local object IDs for optional AI grouping; the exact bounded
  payload remains previewable, and validated memberships map back to original
  objects locally. Reject invented or duplicate memberships and keep source text,
  keys and configuration values excluded. Keep the existing request/token budget.
- Distinguish output truncation, refusal, invalid JSON/memberships and oversized
  responses with actionable sanitized errors. Do not repair incomplete responses
  silently or retry paid calls automatically. Existing generic error screenshots
  alone cannot identify which provider failure occurred.
- Lock new external regression probes before implementation, retain all frozen
  repository tests, and verify web and packaged extension flows before releasing
  and updating the user's actual Marketplace installation. Live paid-model
  validation is outside this pass unless a budget is explicitly authorized.
