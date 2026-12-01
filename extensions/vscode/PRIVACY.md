# Privacy and data handling

Project Map analyzes the workspace folder you select. Basic mode does not require an account, API key or AI service. Optional Enhanced mode uses your own OpenRouter account and API key only after you explicitly request a generation.

## Files read

The extension enumerates the selected folder through VS Code's file-system API and reads supported source and metadata files within fixed limits. Built-in exclusions and your `projectMap.exclude` paths reduce that set. Symbolic links and invalid paths are skipped. Imported project code is parsed as text and never executed.

Some supported metadata contains object names, descriptions, file paths, tool names or other source text. Those values appear in the map and its evidence inspector. The exclusions are a bounded import policy, not a guarantee that every remaining source file is free of sensitive data.

## Where analysis runs

Scanning and parsing happen within your VS Code extension host and its parsing worker. For a local window, that is your machine. A Remote SSH, WSL or container extension host may run on the corresponding remote environment. The underlying VS Code file-system provider controls transport to its files.

Basic analysis does not upload project data or usage events. The extension has no telemetry endpoint or Project Map analysis server. Its Webview cannot make network requests. VS Code itself, Marketplace installation/update services, and an underlying remote file-system provider have their own data practices.

## Optional Enhanced mode

Enhanced mode groups existing objects into suggested business modules. Before each generation, the dialog previews the bounded object IDs, names, relative paths, descriptions and source-derived relationships to be sent. It excludes the complete source-file collection, configuration objects/values and raw relationship evidence. Descriptions and names still originate in your project and can contain sensitive information; inspect the preview before consenting.

After consent, the extension host sends that previewed metadata directly to OpenRouter's HTTPS Chat Completions API and the selected model provider. It never sends data through a Project Map server. Requests use provider routing that disallows providers marked as collecting data for training; this is not a zero-retention guarantee. OpenRouter and model providers have their own [data-handling policies](https://openrouter.ai/docs/guides/privacy/provider-logging).

The API key remains in the current map session's memory. It is not written to settings, workspace state, Webview state, exports or logs. You can clear it in the dialog; disposing the view clears it. There are no automatic paid retries. OpenRouter bills your account according to the selected model; cancellation does not undo processing already performed by the provider.

Generated modules remain separate from source-derived graph facts and are marked as AI suggestions. Only existing object IDs can become members, and selecting a member opens its original map object. The model cannot request files, execute commands, modify the workspace or create new runtime-call evidence. Refreshing or switching projects clears results and cancels pending requests.

## Memory and saved state

Source contents and graph snapshots remain in memory during an open map session. They are not written as persistent project snapshots. A new analysis replaces the previous snapshot, and closing or disposing the map releases its worker and in-memory state.

UI state can persist across opening or hiding the map. This can include the chosen workspace, selected object identifiers, relative paths, filters, search text, view mode, zoom and panel widths. These settings support navigation; they do not include full source files. VS Code's storage lifecycle applies to extension state.

## Explicit actions

- **Open source** asks the extension host to navigate to a location in its current snapshot. The Webview cannot request an arbitrary file path or editor command.
- **Copy location** writes the chosen relative location to the clipboard.
- **Export** uses VS Code's native save dialog. The resulting JSON includes project/object metadata, relationships and evidence. It omits the complete source-file collection, but descriptions and evidence can still contain source excerpts. Review an export before sharing it.

## Removing data

Close the map to release the active source snapshot. Delete JSON exports wherever you saved them. Uninstalling the extension and clearing its VS Code workspace/global state removes saved navigation preferences according to the editor's storage behavior.

This file describes both local analysis and the optional network request shipped in this package.
