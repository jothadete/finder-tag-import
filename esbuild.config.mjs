import esbuild from "esbuild";

const common = { bundle: true, platform: "node", format: "cjs", target: "es2022", external: ["obsidian"], logLevel: "warning" };
if (process.argv[2] === "test") {
	await esbuild.build({ ...common, entryPoints: ["src/main.ts", "src/core.ts"], outdir: "build" });
} else {
	await esbuild.build({ ...common, entryPoints: ["src/main.ts"], outfile: "main.js" });
}
