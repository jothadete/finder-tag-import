# Finder Tag Import

An Obsidian plugin for macOS that reads the Finder tags of your Markdown files and adds them to the `tags` property of the note.

## Usage

- **One note or one folder:** right-click it in the file explorer and choose **Import Finder tags**.
- **Active note or whole vault:** run **Import Finder tags for the current note** or **Import Finder tags for all notes** from the command palette.

Before changing a folder or the whole vault, the plugin lists what it is about to add and asks for confirmation. There is no bulk undo, so back up your vault first.

## Settings

- **Include folder tags** (on): a note also gets the Finder tags of every folder it is in, up to but not including the vault folder.
- **Import automatically** (off): import at startup and at a regular interval, without asking.
- **Interval in minutes** (5): how often the automatic import runs.

## Good to know

- Existing tags are kept. Removing a tag in Finder does not remove it from the note.
- Obsidian tags cannot contain spaces or consist of digits only. Words are joined in CamelCase, so `In progress` becomes `InProgress`, and `2024` becomes `_2024`. Other characters that Obsidian does not allow are dropped.
- Only Markdown files are changed. Other files, such as PDFs, are skipped.
- The interface is available in English and German.

## What the plugin accesses

The plugin runs two tools that ship with macOS, `/usr/bin/find` and `/usr/bin/xattr`, on files and folders inside your vault to read their Finder tags. If saving a note removes its Finder tags, the plugin writes them back. It does not access files outside the vault and does not use the network.

## Development

```sh
npm ci
npm run lint
npm test
npm run build
```

Pushing a tag that equals the version in `manifest.json`, such as `0.1.0`, builds the plugin and publishes a GitHub release.

## Deutsch

Das Plugin liest unter macOS die Finder-Tags deiner Markdown-Dateien und trägt sie in die Property `tags` der Notiz ein. Klicke dazu in Obsidian mit rechts auf eine Notiz oder einen Ordner und wähle **Finder-Tags übernehmen**, oder nutze die Befehlspalette für den ganzen Vault. Vorhandene Tags bleiben erhalten.

## License

[MIT](LICENSE)
