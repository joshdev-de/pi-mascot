/**
 * Seasonal mascot extension
 *
 * Replaces the startup header with the pi mascot, dressed for the season:
 *   - December                          → Christmas hat
 *   - January 1–6 (Epiphany)            → the three kings: three pis (Melchior's
 *                                         crown, Caspar's mitre, Balthazar's turban)
 *                                         under the Star of Bethlehem
 *   - Easter season (Palm Sunday-ish:
 *     Easter Sunday −14 days … Easter Monday) → bunny ears
 *   - May 4 (Star Wars Day)             → Jedi hood and a green lightsaber
 *   - otherwise                         → plain mascot
 *
 * Commands:
 *   /mascot                 show which outfit applies today
 *   /mascot christmas|threekings|easter|starwars|plain   preview an outfit for this session
 *   /mascot auto            back to date-based outfit
 *   /mascot fly             play the 3D easter egg (fullscreen mode; also: click the mascot)
 *   /mascot off             restore the built-in header
 *
 * Env override: PI_MASCOT_SEASON=christmas|threekings|easter|starwars|plain
 */

import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { keyHint, keyText, rawKeyHint, VERSION } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";
import * as fs from "node:fs";
import * as path from "node:path";
import { pathToFileURL } from "node:url";

type Season = "christmas" | "threekings" | "easter" | "starwars" | "plain";
const SEASONS: Season[] = ["christmas", "threekings", "easter", "starwars", "plain"];

// --- pixel art ---
// Each character is one pixel; "." is transparent. Two pixel rows are packed
// into one terminal line with half-block glyphs, so pixels come out ~square.

type RGB = [number, number, number];
const PALETTE: Record<string, RGB> = {
	B: [80, 180, 230], // pi blue
	D: [40, 120, 175], // pi outline
	W: [250, 250, 250], // white (eyes, fur, ears)
	K: [25, 25, 35], // pupils / mouth
	R: [220, 45, 50], // hat red
	r: [140, 20, 30], // hat outline
	H: [250, 110, 110], // hat highlight
	G: [200, 200, 215], // fur shade
	g: [120, 120, 140], // white outline
	P: [255, 165, 195], // inner ear pink
	Y: [245, 195, 50], // crown gold
	y: [160, 110, 15], // crown outline
	O: [255, 240, 150], // crown highlight / pearls
	S: [60, 80, 210], // sapphire
	C: [62, 193, 211], // turquoise jewel
	E: [62, 207, 142], // emerald
	L: [47, 111, 189], // turban band blue
	l: [25, 60, 120], // turban band outline
	N: [125, 85, 50], // Jedi robe brown
	n: [70, 45, 25], // robe outline
	h: [165, 120, 75], // robe highlight
	x: [60, 220, 80], // lightsaber glow
};

// --- season detection ---

/** Gregorian Easter Sunday (Meeus/Jones/Butcher), local time. */
export function easterSunday(year: number): Date {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const d = Math.floor(b / 4);
	const e = b % 4;
	const f = Math.floor((b + 8) / 25);
	const g = Math.floor((b - f + 1) / 3);
	const h = (19 * a + b - d - g + 15) % 30;
	const i = Math.floor(c / 4);
	const k = c % 4;
	const l = (32 + 2 * e + 2 * i - h - k) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const month = Math.floor((h + l - 7 * m + 114) / 31); // 3 = March, 4 = April
	const day = ((h + l - 7 * m + 114) % 31) + 1;
	return new Date(year, month - 1, day);
}

export function seasonFor(date: Date): Season {
	if (date.getMonth() === 11) return "christmas";
	if (date.getMonth() === 0 && date.getDate() <= 6) return "threekings";
	if (date.getMonth() === 4 && date.getDate() === 4) return "starwars";
	const today = new Date(date.getFullYear(), date.getMonth(), date.getDate());
	const easter = easterSunday(date.getFullYear());
	const start = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() - 14);
	const end = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + 1); // Easter Monday
	if (today >= start && today <= end) return "easter";
	return "plain";
}

function envSeason(): Season | undefined {
	const v = process.env.PI_MASCOT_SEASON?.toLowerCase();
	return SEASONS.find((s) => s === v);
}

// --- artwork ---

const BODY = [
	"..DDDDDDDDDDDDDDDDDDDD..",
	".DBBBBBBBBBBBBBBBBBBBBD.",
	".DBBBBWWBBBBBBBBWWBBBBD.",
	".DBBBWKKWBBBBBBWKKWBBBD.",
	".DBBBWKKWBBBBBBWKKWBBBD.",
	"..DDBBWWBBBBBBBBWWBBDD..",
	"....DBBBBBBKKBBBBBBD....",
	".....DBBBDDDDDDBBBD.....",
	".....DBBBD....DBBBD.....",
	".....DBBBD....DBBBD.....",
	".....DBBBD....DBBBD.....",
	".....DBBBD....DBBBD.....",
	"....DBBBD.....DBBBD.....",
	"...DBBBD......DBBBBD....",
	"..DBBBD........DBBBBDD..",
	"..DDDD..........DDDDD...",
];

const HATS: Record<Season, string[]> = {
	christmas: [
		"....................ggg.",
		"...................gWWWg",
		"................rrrgWWWg",
		"..............rrRRrgWGg.",
		"............rrRRRRRrgg..",
		"..........rrRHHRRRRr....",
		".........rRHHRRRRRr.....",
		"........rRHRRRRRRRr.....",
		".......rRHRRRRRRRRRr....",
		"......rRRRRRRRRRRRRRr...",
		".....rRRRRRRRRRRRRRRRr..",
		"..gggggggggggggggggggg..",
		".gWWWWWWWWWWWWWWWWWWWWg.",
		".gWWWGWWWWWGWWWWWGWWWWg.",
		"..gggggggggggggggggggg..",
	],
	threekings: [
		"...yOy....yOOy....yOy...",
		"...yYy....yYYy....yYy...",
		"...yYYy..yYYYYy..yYYy...",
		"...yYYYyyYYYYYYyyYYYy...",
		"...yOYYYYYYYYYYYYYYOy...",
		"..yYYRRYYYYSSYYYYRRYYy..",
		"..yOYYYYYYYYYYYYYYYYOy..",
		"..yyyyyyyyyyyyyyyyyyyy..",
	],
	easter: [
		"..ggg..............ggg..",
		".gWWWg............gWWWg.",
		".gWPWWg..........gWWPWg.",
		".gWPPWg..........gWPPWg.",
		"..gWPPWg........gWPPWg..",
		"..gWPPPWg......gWPPPWg..",
		"...gWPPWg......gWPPWg...",
		"...gWPPWg......gWPPWg...",
		"...gWPPWg......gWPPWg...",
		"....gWPWg......gWPWg....",
		"....gWWWg......gWWWg....",
		".....ggg........ggg.....",
	],
	plain: [],
	starwars: [
		"........nnnnnnnn........",
		"......nnNNNNNNNNnn......",
		"....nnNNNhhNNNNNNNnn....",
		"...nNNNhhNNNNNNNNNNNn...",
		"..nNNNhNNNNNNNNNNNNNNn..",
		"..nNNhNNNNNNNNNNNNNNNn..",
		".nNNNNNNnnnnnnnnNNNNNNn.",
		".nnnnnnn........nnnnnnn.",
	],
};

// Green lightsaber, top-aligned next to the hooded mascot (blade up, hilt at body height).
const LIGHTSABER = [
	".x.",
	"xWx",
	"xWx",
	"xWx",
	"xWx",
	"xWx",
	"xWx",
	"xWx",
	"xWx",
	"xWx",
	"xWx",
	"xWx",
	"xWx",
	"gGg",
	"gKg",
	"gGg",
	"gRg",
	"gGg",
	"gKg",
	"ggg",
];

function jedi(): string[] {
	const figure = [...HATS.starwars, ...BODY];
	const saber = [...LIGHTSABER];
	while (saber.length < figure.length) saber.push("...");
	return sideBySide([figure, saber], 1);
}

// The three kings, left to right (matching the badge artwork).
const CASPAR_HAT = [
	"..........rrrr..........",
	"........rrRRRRrr........",
	".......rRHRRRRRRr.......",
	"......rRHRRRRRRRRr......",
	".....rRHRRRCCRRRRRr.....",
	".....rRRRRCCCCRRRRr.....",
	"....rRRRRRRCCRRRRRRr....",
	"....rRRRRRRRRRRRRRRr....",
	"..yyyyyyyyyyyyyyyyyyyy..",
	"..yYYOYYYYYYYYYYYYOYYy..",
	"..yyyyyyyyyyyyyyyyyyyy..",
];

const BALTHAZAR_HAT = [
	"...........EE...........",
	"..........gEEg..........",
	"........ggWWWWgg........",
	"......ggWWWWGWWWgg......",
	".....gWWWGWWWWWGWWg.....",
	"....gWWGWWWWWWGWWWWg....",
	"...gWWWWWWWWWWWWWWWWg...",
	"..llllllllllllllllllll..",
	"..lLLLLLLLLLLLLLLLLLLl..",
	"..llllllllllllllllllll..",
];

const STAR = [
	"...O...",
	"..yYy..",
	"OYYOYYO",
	"..yYy..",
	"...O...",
];

/** Place pixel-art blocks side by side, bottom-aligned. */
function sideBySide(blocks: string[][], gap: number): string[] {
	const height = Math.max(...blocks.map((b) => b.length));
	const widths = blocks.map((b) => Math.max(...b.map((r) => r.length)));
	const rows: string[] = [];
	for (let y = 0; y < height; y++) {
		rows.push(
			blocks
				.map((b, i) => (b[y - (height - b.length)] ?? "").padEnd(widths[i], "."))
				.join(".".repeat(gap)),
		);
	}
	return rows;
}

function threeKings(): string[] {
	const gap = 3;
	const kings = sideBySide(
		[
			[...HATS.threekings, ...BODY], // Melchior
			[...CASPAR_HAT, ...BODY], // Caspar
			[...BALTHAZAR_HAT, ...BODY], // Balthazar
		],
		gap,
	);
	const center = Math.floor(kings[0].length / 2);
	const star = STAR.map((r) => ".".repeat(center - Math.floor(r.length / 2)) + r);
	return [...star, "", ...kings];
}

const fg = ([r, g, b]: RGB) => `\x1b[38;2;${r};${g};${b}m`;
const bg = ([r, g, b]: RGB) => `\x1b[48;2;${r};${g};${b}m`;
const RESET = "\x1b[39;49m";

/** Render pixel rows as half-block lines (two pixel rows per line). */
function renderPixels(rows: string[], indent = "  "): string[] {
	const lines: string[] = [];
	for (let y = 0; y < rows.length; y += 2) {
		const top = rows[y] ?? "";
		const bottom = rows[y + 1] ?? "";
		const width = Math.max(top.length, bottom.length);
		let line = indent;
		for (let x = 0; x < width; x++) {
			const t = PALETTE[top[x] ?? "."];
			const b = PALETTE[bottom[x] ?? "."];
			if (!t && !b) line += " ";
			else if (t && !b) line += `${fg(t)}▀${RESET}`;
			else if (!t && b) line += `${fg(b)}▄${RESET}`;
			else line += `${fg(t!)}${bg(b!)}▀${RESET}`;
		}
		lines.push(line.trimEnd());
	}
	return lines;
}

/** Mascot pixel rows for a season (before half-block packing). */
function artRows(season: Season): string[] {
	if (season === "threekings") return threeKings();
	if (season === "starwars") return jedi();
	return [...HATS[season], ...BODY];
}

const ART_INDENT = "  ";

function mascot(season: Season): string[] {
	return ["", ...renderPixels(artRows(season), ART_INDENT)];
}

// --- 3D easter egg (reuses pi's built-in header animation) ---
// pi's header logo flies off in 3D when clicked. That animation (EasterEgg3dAnimation) is not public API,
// so it is loaded from pi's install at runtime; if it cannot be found, clicking simply does nothing.

let easterEggModule: Promise<any> | undefined;

function loadEasterEgg(): Promise<any> {
	easterEggModule ??= (async () => {
		const entry = fs.realpathSync(process.argv[1] ?? "");
		let root = path.dirname(entry);
		while (!fs.existsSync(path.join(root, "package.json")) && path.dirname(root) !== root) root = path.dirname(root);
		let file: string | undefined;
		if (entry.includes(`${path.sep}bundle${path.sep}`)) {
			// Bundled build: same chunk file as the running app, so it shares the live theme module.
			const chunks = path.join(root, "dist", "bundle", "chunks");
			const name = fs.readdirSync(chunks).find((f) => /^easter-egg-3d-.*\.js$/.test(f));
			if (name) file = path.join(chunks, name);
		} else {
			file = path.join(root, "dist", "modes", "interactive", "components", "easter-egg-3d.js");
		}
		if (!file || !fs.existsSync(file)) return undefined;
		return import(pathToFileURL(file).href);
	})().catch(() => undefined);
	return easterEggModule;
}

/** Block model in the shape EasterEgg3dAnimation expects: one pixel = one cell wide, half a cell tall. */
function mascotModel(art: string[], origin?: { column: number; row: number }) {
	const DEPTH = 0.7; // must match the animation's block depth
	const columns = Math.max(...art.map((r) => r.length));
	const rows = art.length;
	const blocks: { home: [number, number, number]; color: RGB }[] = [];
	for (let y = 0; y < rows; y++) {
		for (let x = 0; x < columns; x++) {
			const color = PALETTE[art[y][x] ?? "."];
			if (color) blocks.push({ home: [x, y, 0], color });
		}
	}
	return {
		columns,
		rows,
		blocks,
		cameraDistance: 80,
		radius: Math.hypot(columns / 2, rows / 2, 1 + DEPTH / 2),
		widthShare: 0.45,
		puzzleMoves: (random: number) => Math.round(blocks.length * (0.03 + random * 0.04)),
		origin,
	};
}

let playing = false;

/**
 * Play the 3D mascot. With an origin (top-left screen cell of the art) it lifts off the header,
 * otherwise it grows from the center. Returns false when it cannot play (not fullscreen, busy, unavailable).
 */
async function playMascot3d(tui: any, theme: any, art: string[], origin?: { column: number; row: number }) {
	if (playing || typeof tui?.getScreenLines !== "function" || tui.hasOverlay()) return false;
	playing = true;
	let started = false;
	try {
		const screen = tui.getScreenLines(); // capture before anything else changes
		const mod = await loadEasterEgg();
		if (!mod?.EasterEgg3dAnimation) return false;
		const reported = (await tui.queryTerminalColors?.({ timeoutMs: 100 }).catch(() => undefined)) ?? {};
		const dark = theme?.appearance !== "light";
		const tuple = (c: any, fallback: RGB): RGB => (c ? [c.r, c.g, c.b] : fallback);
		const colors = {
			foreground: tuple(reported.foreground, dark ? [220, 220, 220] : [30, 30, 30]),
			background: tuple(reported.background, dark ? [0, 0, 0] : [255, 255, 255]),
		};
		if (tui.hasOverlay()) return false;
		let overlay: any;
		const animation = new mod.EasterEgg3dAnimation(tui, screen, mascotModel(art, origin), colors, () => {
			playing = false;
			overlay?.hide();
		});
		overlay = tui.showOverlay(animation, { anchor: "top-left", width: "100%", maxHeight: "100%" });
		started = true;
		return true;
	} catch {
		return false;
	} finally {
		if (!started) playing = false;
	}
}

const greeting: Record<Season, string> = {
	christmas: "Merry Christmas!",
	threekings: "Happy Three Kings' Day!",
	easter: "Happy Easter!",
	starwars: "May the 4th be with you!",
	plain: "",
};

// --- startup help (mirrors pi's built-in header) ---

function compactHints(sep: string): string {
	return [
		keyHint("app.interrupt", "interrupt"),
		rawKeyHint(`${keyText("app.clear")}/${keyText("app.exit")}`, "clear/exit"),
		rawKeyHint("/", "commands"),
		rawKeyHint("!", "bash"),
		keyHint("app.tools.expand", "more"),
	].join(sep);
}

function expandedHints(): string[] {
	return [
		keyHint("app.interrupt", "to interrupt"),
		keyHint("app.clear", "to clear"),
		rawKeyHint(`${keyText("app.clear")} twice`, "to exit"),
		keyHint("app.exit", "to exit (empty)"),
		keyHint("app.suspend", "to suspend"),
		keyHint("tui.editor.deleteToLineEnd", "to delete to end"),
		keyHint("app.thinking.cycle", "to cycle thinking level"),
		rawKeyHint(`${keyText("app.model.cycleForward")}/${keyText("app.model.cycleBackward")}`, "to cycle models"),
		keyHint("app.model.select", "to select model"),
		keyHint("app.tools.expand", "to expand tools"),
		keyHint("app.thinking.toggle", "to expand thinking"),
		keyHint("app.editor.external", "for external editor"),
		rawKeyHint("/", "for commands"),
		rawKeyHint("!", "to run bash"),
		rawKeyHint("!!", "to run bash (no context)"),
		keyHint("app.message.followUp", "to queue follow-up"),
		keyHint("app.message.dequeue", "to edit all queued messages"),
		keyHint("app.clipboard.pasteImage", "to paste files on macOS, images, or text"),
		rawKeyHint("drop files", "to attach"),
	];
}

// --- extension ---

export default function (pi: ExtensionAPI) {
	let override: Season | undefined;
	let headerTui: any;
	let headerTheme: any;

	const current = (): Season => override ?? envSeason() ?? seasonFor(new Date());

	const install = (ctx: ExtensionContext) => {
		if (ctx.mode !== "tui") return;
		ctx.ui.setHeader((tui, theme) => {
			headerTui = tui;
			headerTheme = theme;
			let expanded = false;
			const indent = "   ";
			const wrap = (text: string, width: number) =>
				wrapTextWithAnsi(text, Math.max(1, width - indent.length)).map((l) => indent + l);
			return {
				render(width: number): string[] {
					const season = current();
					const hello = greeting[season] ? theme.fg("muted", `  ${greeting[season]}`) : "";
					const subtitle = `${theme.fg("muted", "   pi")}${theme.fg("dim", ` v${VERSION}`)}${hello}`;
					const onboarding = theme.fg(
						"dim",
						"Pi can explain its own features and look up its docs. Ask it how to use or extend Pi.",
					);
					const help = expanded
						? [...expandedHints().flatMap((h) => wrap(h, width)), "", ...wrap(onboarding, width)]
						: [
								...wrap(compactHints(theme.fg("muted", " · ")), width),
								...wrap(
									theme.fg("dim", `Press ${keyText("app.tools.expand")} to show full startup help.`),
									width,
								),
								"",
								...wrap(onboarding, width),
							];
					return [...mascot(season), subtitle, ...help].map((l) => truncateToWidth(l, width));
				},
				// Called by pi when the expand key toggles (same as the built-in header).
				setExpanded(value: boolean) {
					expanded = value;
				},
				// Fullscreen mode only: clicking the mascot plays the 3D easter egg, like the built-in logo.
				handleMouse(event: any) {
					if (event.type !== "click") return undefined;
					const art = artRows(current());
					const x = event.x - ART_INDENT.length;
					const y = event.y - 1; // line 0 is the blank spacer above the art
					const width = Math.max(...art.map((r) => r.length));
					if (x < 0 || x >= width || y < 0 || y >= Math.ceil(art.length / 2)) return undefined;
					void playMascot3d(tui, theme, art, { column: event.screenX - x, row: event.screenY - y });
					return { handled: true };
				},
				invalidate() {},
			};
		});
	};

	pi.on("session_start", async (_event, ctx) => install(ctx));

	pi.registerCommand("mascot", {
		description: "Mascot outfit: christmas | threekings | easter | starwars | plain | auto | fly | off",
		handler: async (args, ctx) => {
			const arg = args.trim().toLowerCase();
			if (arg === "fly") {
				const ok = await playMascot3d(headerTui, headerTheme ?? ctx.ui.theme, artRows(current()));
				if (!ok) ctx.ui.notify("The 3D mascot needs fullscreen mode", "warning");
				return;
			}
			if (arg === "off") {
				ctx.ui.setHeader(undefined);
				ctx.ui.notify("Built-in header restored", "info");
				return;
			}
			if (arg === "auto") override = undefined;
			else if (SEASONS.includes(arg as Season)) override = arg as Season;
			else if (arg) {
				ctx.ui.notify(`Unknown outfit "${arg}". Use: ${SEASONS.join(", ")}, auto, fly, off`, "warning");
				return;
			}
			install(ctx);
			const e = easterSunday(new Date().getFullYear()).toDateString();
			ctx.ui.notify(`Mascot outfit: ${current()} (Easter this year: ${e})`, "info");
		},
	});
}
