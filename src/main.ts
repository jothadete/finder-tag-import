import { App, FileSystemAdapter, Modal, Notice, Platform, Plugin, PluginSettingTab, Setting, SettingDefinitionItem, TAbstractFile, TFile, TFolder } from "obsidian";
import * as core from "./core";
import { t } from "./i18n";

interface Settings { folders: boolean; auto: boolean; minutes: number }
const DEFAULTS: Settings = { folders: true, auto: false, minutes: 5 };
interface Job { file: TFile; tags: string[] }

export default class FinderTagImport extends Plugin {
	settings: Settings = { ...DEFAULTS };
	private busy = false;
	private timer: number | null = null;

	async onload() {
		this.settings = { ...DEFAULTS, ...((await this.loadData()) as Partial<Settings> | null) };
		this.addSettingTab(new Tab(this.app, this));
		if (!Platform.isMacOS) {
			new Notice(t.macOnly);
			return;
		}
		this.addCommand({
			id: "import-active",
			name: t.cmdActive,
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (file?.extension !== "md") return false;
				if (!checking) void this.importInto(file, false);
				return true;
			},
		});
		this.addCommand({
			id: "import-vault",
			name: t.cmdVault,
			callback: () => void this.importInto(this.app.vault.getRoot(), true),
		});
		this.registerEvent(
			this.app.workspace.on("file-menu", (menu, target) => {
				if (target instanceof TFile && target.extension !== "md") return;
				menu.addItem((item) =>
					item.setTitle(t.menu).setIcon("tags")
						.onClick(() => void this.importInto(target, target instanceof TFolder))
				);
			})
		);
		this.app.workspace.onLayoutReady(() => {
			this.schedule();
			if (this.settings.auto) void this.importInto(this.app.vault.getRoot(), false, true);
		});
	}

	onunload() {
		if (this.timer !== null) window.clearInterval(this.timer);
	}

	schedule() {
		if (this.timer !== null) window.clearInterval(this.timer);
		this.timer = null;
		if (!this.settings.auto || !Platform.isMacOS) return;
		this.timer = window.setInterval(
			() => void this.importInto(this.app.vault.getRoot(), false, true),
			this.settings.minutes * 60_000
		);
	}

	private get root(): string {
		return (this.app.vault.adapter as FileSystemAdapter).getBasePath();
	}

	/** Works out which notes lack which tags. Writes nothing. */
	async plan(target: TAbstractFile): Promise<{ jobs: Job[]; failed: string[] }> {
		const tagged = await core.findTagged(this.root);
		const cache = new Map<string, Promise<string[]>>();
		const read = (rel: string) => {
			let p = cache.get(rel);
			if (!p) {
				p = core.readRaw(tagged.get(rel)!).then((hex) =>
					hex ? core.parseTagPlist(Buffer.from(hex, "hex")).map(core.toObsidianTag) : []
				);
				cache.set(rel, p);
			}
			return p;
		};
		const files = this.app.vault.getMarkdownFiles().filter(
			(f) => target instanceof TFolder ? target.isRoot() || f.path.startsWith(target.path + "/") : f.path === target.path
		);
		const jobs: Job[] = [];
		const failed: string[] = [];
		for (const file of files) {
			const from = core.sources(file.path, this.settings.folders).filter((p) => tagged.has(p));
			if (!from.length) continue;
			try {
				const wanted: string[] = [];
				for (const p of from) wanted.push(...(await read(p)));
				const fm = this.app.metadataCache.getFileCache(file)?.frontmatter ?? {};
				const tags = core.missingTags(core.currentTags(fm[core.tagKey(fm)]), wanted);
				if (tags.length) jobs.push({ file, tags });
			} catch (e) {
				console.error("Finder Tag Import", file.path, e);
				failed.push(file.path);
			}
		}
		return { jobs, failed };
	}

	async write({ file, tags }: Job) {
		const path = (this.app.vault.adapter as FileSystemAdapter).getFullPath(file.path);
		const before = await core.readRaw(path);
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			const key = core.tagKey(fm);
			const existing = core.currentTags(fm[key]);
			fm[key] = [...existing, ...core.missingTags(existing, tags)];
		});
		// Some ways of saving replace the file and drop its Finder tags, so put them back if that happened.
		if (before && !(await core.readRaw(path))) await core.writeRaw(path, before);
	}

	async importInto(target: TAbstractFile, ask: boolean, silent = false) {
		if (this.busy) {
			if (!silent) new Notice(t.busy);
			return;
		}
		this.busy = true;
		try {
			const { jobs, failed } = await this.plan(target);
			if (jobs.length && ask && !(await new Confirm(this.app, jobs).result())) return;
			let done = 0;
			for (const job of jobs) {
				try {
					await this.write(job);
					done++;
				} catch (e) {
					console.error("Finder Tag Import", job.file.path, e);
					failed.push(job.file.path);
				}
			}
			if (silent && !done) return;
			let text = done ? t.done(done) : t.nothing;
			if (failed.length) text += `\n${t.failed(failed.length)}\n${failed.slice(0, 5).join("\n")}`;
			new Notice(text, failed.length ? 10000 : undefined);
		} catch (e) {
			console.error("Finder Tag Import", e);
			if (!silent) new Notice(t.readError((e as Error).message), 10000);
		} finally {
			this.busy = false;
		}
	}
}

class Confirm extends Modal {
	private ok = false;
	private done!: (ok: boolean) => void;
	constructor(app: App, private jobs: Job[]) { super(app); }
	result(): Promise<boolean> {
		return new Promise((resolve) => { this.done = resolve; this.open(); });
	}
	onOpen() {
		const n = this.jobs.length;
		this.titleEl.setText(t.confirmTitle(n));
		this.contentEl.createEl("p", { text: t.confirmText });
		const list = this.contentEl.createEl("ul");
		for (const j of this.jobs.slice(0, 10)) list.createEl("li", { text: `${j.file.path}: ${j.tags.join(", ")}` });
		if (n > 10) this.contentEl.createEl("p", { text: t.more(n - 10) });
		new Setting(this.contentEl)
			.addButton((b) => b.setButtonText(t.cancel).onClick(() => this.close()))
			.addButton((b) => b.setButtonText(t.write).setCta().onClick(() => { this.ok = true; this.close(); }));
	}
	onClose() {
		this.contentEl.empty();
		this.done(this.ok);
	}
}

class Tab extends PluginSettingTab {
	constructor(app: App, private plugin: FinderTagImport) { super(app, plugin); }

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{ name: t.folders, desc: t.foldersDesc, control: { type: "toggle", key: "folders" } },
			{ name: t.auto, desc: t.autoDesc, control: { type: "toggle", key: "auto" } },
			{ name: t.minutes, control: { type: "slider", key: "minutes", min: 1, max: 60, step: 1 } },
		];
	}

	async setControlValue(key: string, value: unknown) {
		await super.setControlValue(key, value);
		this.plugin.schedule();
	}
}
