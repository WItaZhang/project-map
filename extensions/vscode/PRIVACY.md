# Privacy and data handling

Project Map analyzes the workspace folder you select. It does not require an account, API key or AI service.

## Files read

The extension enumerates the selected folder through VS Code's file-system API and reads supported source and metadata files within fixed limits. Built-in exclusions and your `projectMap.exclude` paths reduce that set. Symbolic links and invalid paths are skipped. Imported project code is parsed as text and never executed.

Some supported metadata contains object names, descriptions, file paths, tool names or other source text. Those values appear in the map and its evidence inspector. The exclusions are a bounded import policy, not a guarantee that every remaining source file is free of sensitive data.

## Where analysis runs

Scanning and parsing happen within your VS Code extension host and its parsing worker. For a local window, that is your machine. A Remote SSH, WSL or container extension host may run on the corresponding remote environment. The underlying VS Code file-system provider controls transport to its files.

Project Map does not upload source files, analysis results or usage events. It has no telemetry endpoint, model API or analysis server. Its Webview cannot make network requests. VS Code itself, Marketplace installation/update services, and an underlying remote file-system provider have their own data practices.

## Memory and saved state

Source contents and graph snapshots remain in memory during an open map session. They are not written as persistent project snapshots. A new analysis replaces the previous snapshot, and closing or disposing the map releases its worker and in-memory state.

UI state can persist across opening or hiding the map. This can include the chosen workspace, selected object identifiers, relative paths, filters, search text, view mode, zoom and panel widths. These settings support navigation; they do not include full source files. VS Code's storage lifecycle applies to extension state.

## Explicit actions

- **Open source** asks the extension host to navigate to a location in its current snapshot. The Webview cannot request an arbitrary file path or editor command.
- **Copy location** writes the chosen relative location to the clipboard.
- **Export** uses VS Code's native save dialog. The resulting JSON includes project/object metadata, relationships and evidence. It omits the complete source-file collection, but descriptions and evidence can still contain source excerpts. Review an export before sharing it.

## Removing data

Close the map to release the active source snapshot. Delete JSON exports wherever you saved them. Uninstalling the extension and clearing its VS Code workspace/global state removes saved navigation preferences according to the editor's storage behavior.

This file describes the implementation shipped in this package. Future network features would require an explicit implementation and corresponding policy update.
