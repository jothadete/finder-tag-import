import { execFile } from "child_process";

export const ATTR = "com.apple.metadata:_kMDItemUserTags";
export type Run = (cmd: string, args: string[]) => Promise<{ code: number; stdout: string; stderr: string }>;

export const run: Run = (cmd, args) =>
	new Promise((resolve, reject) =>
		execFile(cmd, args, { maxBuffer: 256 * 1024 * 1024 }, (err, stdout, stderr) => {
			if (err && typeof err.code !== "number") reject(new Error(err.message));
			else resolve({ code: err ? Number(err.code) : 0, stdout, stderr });
		})
	);

/** Reads a binary plist holding an array of strings, which is how macOS stores Finder tags. */
export function parseTagPlist(b: Buffer): string[] {
	if (b.length < 40 || b.toString("latin1", 0, 6) !== "bplist") throw new Error("Unbekanntes Tag-Format");
	const t = b.length - 32;
	const offSize = b[t + 6];
	const refSize = b[t + 7];
	const top = Number(b.readBigUInt64BE(t + 16));
	const table = Number(b.readBigUInt64BE(t + 24));
	const offset = (i: number) => b.readUIntBE(table + i * offSize, offSize);
	const header = (pos: number) => {
		const kind = b[pos] >> 4;
		let len = b[pos] & 15;
		let data = pos + 1;
		if (len === 15) {
			const size = 1 << (b[data] & 15);
			len = b.readUIntBE(data + 1, size);
			data += 1 + size;
		}
		return { kind, len, data };
	};
	const arr = header(offset(top));
	if (arr.kind !== 0xa) throw new Error("Unbekanntes Tag-Format");
	const out: string[] = [];
	for (let i = 0; i < arr.len; i++) {
		const s = header(offset(b.readUIntBE(arr.data + i * refSize, refSize)));
		if (s.kind === 5) out.push(b.toString("latin1", s.data, s.data + s.len));
		else if (s.kind === 6)
			out.push(Buffer.from(b.subarray(s.data, s.data + s.len * 2)).swap16().toString("utf16le"));
	}
	// Each entry is "Name\nColour number".
	return out.map((s) => s.split("\n")[0].normalize("NFC")).filter(Boolean);
}

/** Joins words in CamelCase, since Obsidian tags cannot contain spaces. Single words keep their case. */
function camelCase(part: string): string {
	const words = part.split(/\s+/).filter(Boolean);
	if (words.length < 2) return words.join("");
	return words.map((w) => w.replace(/^./u, (c) => c.toUpperCase())).join("");
}

/** Turns a Finder tag into a valid Obsidian tag, or "" if nothing usable remains. */
export function toObsidianTag(name: string): string {
	const tag = name
		.normalize("NFC")
		.replace(/[^\p{L}\p{M}\p{N}\p{Extended_Pictographic}\u200d\s_/-]/gu, "")
		.split("/")
		.map(camelCase)
		.filter(Boolean)
		.join("/");
	// Obsidian does not accept tags made of digits only.
	return /^[\p{N}/]+$/u.test(tag) ? "_" + tag : tag;
}

export function currentTags(value: unknown): string[] {
	const list = Array.isArray(value) ? value : typeof value === "string" ? value.split(/[,\s]+/) : value == null ? [] : [value];
	return list.filter((v) => v != null).map((v) => String(v).trim().replace(/^#/, "")).filter(Boolean);
}

export function missingTags(existing: string[], wanted: string[]): string[] {
	const seen = new Set(existing.map((t) => t.toLowerCase()));
	return wanted.filter((t) => t && !seen.has(t.toLowerCase()) && !!seen.add(t.toLowerCase()));
}

export function tagKey(fm: Record<string, unknown>): string {
	return Object.keys(fm).find((k) => k.toLowerCase() === "tags") ?? "tags";
}

export async function readRaw(path: string, r: Run = run): Promise<string> {
	const res = await r("/usr/bin/xattr", ["-px", ATTR, path]);
	if (res.code === 0) return res.stdout.replace(/\s+/g, "");
	if (/No such xattr/i.test(res.stderr)) return "";
	throw new Error(res.stderr.trim() || `xattr: ${res.code}`);
}

export async function writeRaw(path: string, hex: string, r: Run = run): Promise<void> {
	const res = await r("/usr/bin/xattr", ["-wx", ATTR, hex, path]);
	if (res.code !== 0) throw new Error(res.stderr.trim());
}

/** Vault-relative paths (NFC) of everything carrying Finder tags, mapped to the path on disk. */
export async function findTagged(root: string, r: Run = run): Promise<Map<string, string>> {
	const res = await r("/usr/bin/find", ["-H", root, "-mindepth", "1", "-xattrname", ATTR, "-print0"]);
	// find also exits non-zero when single folders are unreadable, the rest is still valid.
	if (res.code !== 0 && !res.stdout) throw new Error(res.stderr.trim() || `find: ${res.code}`);
	const out = new Map<string, string>();
	for (const p of res.stdout.split("\0")) if (p) out.set(p.slice(root.length + 1).normalize("NFC"), p);
	return out;
}

/** The note's own path plus, if wanted, its folders up to (not including) the vault root. */
export function sources(path: string, folders: boolean): string[] {
	const parts = path.normalize("NFC").split("/");
	const out = [parts.join("/")];
	if (folders) for (let i = parts.length - 1; i > 0; i--) out.push(parts.slice(0, i).join("/"));
	return out;
}
