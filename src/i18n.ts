import { getLanguage } from "obsidian";

const en = {
	macOnly: "Finder Tag Import only works on macOS.",
	cmdActive: "Import Finder tags for the current note",
	cmdVault: "Import Finder tags for all notes",
	menu: "Import Finder tags",
	busy: "An import is already running.",
	done: (n: number) => `Imported Finder tags into ${n} ${n === 1 ? "note" : "notes"}.`,
	nothing: "No new Finder tags found.",
	failed: (n: number) => `Failed for ${n}:`,
	readError: (msg: string) => `Could not read Finder tags: ${msg}`,
	confirmTitle: (n: number) => `Change ${n} ${n === 1 ? "note" : "notes"}?`,
	confirmText: "These tags will be added to the tags property. Existing tags are kept. There is no bulk undo.",
	more: (n: number) => `… and ${n} more`,
	cancel: "Cancel",
	write: "Add tags",
	folders: "Include folder tags",
	foldersDesc: "Also give a note the Finder tags of all folders it is in.",
	auto: "Import automatically",
	autoDesc: "Import at startup and at a regular interval, without asking.",
	minutes: "Interval in minutes",
};

const de: typeof en = {
	macOnly: "Finder Tag Import funktioniert nur auf dem Mac.",
	cmdActive: "Finder-Tags für aktuelle Notiz übernehmen",
	cmdVault: "Finder-Tags für alle Notizen übernehmen",
	menu: "Finder-Tags übernehmen",
	busy: "Der Import läuft bereits.",
	done: (n) => `Finder-Tags in ${n} ${n === 1 ? "Notiz" : "Notizen"} übernommen.`,
	nothing: "Keine neuen Finder-Tags gefunden.",
	failed: (n) => `Nicht möglich bei ${n}:`,
	readError: (msg) => `Finder-Tags konnten nicht gelesen werden: ${msg}`,
	confirmTitle: (n) => `${n} ${n === 1 ? "Notiz" : "Notizen"} ändern?`,
	confirmText: "Diese Tags kommen in die Property „tags“. Vorhandene Tags bleiben erhalten. Das lässt sich nicht gesammelt rückgängig machen.",
	more: (n) => `… und ${n} weitere`,
	cancel: "Abbrechen",
	write: "Tags schreiben",
	folders: "Tags der Ordner mitnehmen",
	foldersDesc: "Eine Notiz bekommt auch die Finder-Tags aller Ordner, in denen sie liegt.",
	auto: "Automatisch übernehmen",
	autoDesc: "Beim Start und danach regelmäßig, ohne Rückfrage.",
	minutes: "Abstand in Minuten",
};

export const t = getLanguage() === "de" ? de : en;
