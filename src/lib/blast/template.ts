import { invitation } from "../../data/invitation";
import type { GuestSource } from "../guest-import";
import { SITE_URL } from "../site";

/**
 * Template pesan blast.
 *
 * Variabel dirender server-side sebelum dikirim, bukan lewat spintax Wablas:
 * data kontak Wablas tidak selalu sinkron dengan tabel tamu. Semua fungsi di
 * sini murni agar aturan render/validasi bisa diuji tanpa jaringan.
 */

export const TEMPLATE_MAX_LENGTH = 1024;

export const TEMPLATE_VARIABLES = [
	"nama",
	"grup",
	"alamat",
	"diundang",
	"link",
	"mempelai",
] as const;

export type TemplateVariable = (typeof TEMPLATE_VARIABLES)[number];

export const TEMPLATE_VARIABLE_HELP: Array<{
	key: TemplateVariable;
	label: string;
}> = [
	{ key: "nama", label: "Nama tamu" },
	{ key: "grup", label: "Grup/keterangan (default: tamu)" },
	{ key: "alamat", label: "Alamat (default: -)" },
	{ key: "diundang", label: "Kolom DIUNDANG (kosong → tidak tampil)" },
	{ key: "link", label: "Link undangan tamu" },
	{ key: "mempelai", label: "Nama kedua mempelai" },
];

export const DEFAULT_TEMPLATES: Record<GuestSource, string> = {
	anas: [
		"Assalamu'alaikum {nama},",
		"",
		"Dengan penuh kebahagiaan, kami mengundang Anda untuk menghadiri pernikahan kami.",
		"",
		"Terima kasih.",
		"",
		"Buka undangan:",
		"{link}",
	].join("\n"),
	mila: [
		"Assalamu'alaikum {nama},",
		"",
		"Dengan penuh kebahagiaan, kami mengundang Anda untuk menghadiri pernikahan kami.",
		"",
		"Terima kasih.",
		"",
		"Buka undangan:",
		"{link}",
	].join("\n"),
};

export const DEFAULT_COUPLE_NAME = `${invitation.cover.firstNames} & ${invitation.cover.secondNames}`;

export interface TemplateGuest {
	name: string;
	groupName: string | null;
	address: string | null;
	invited: string | null;
	slug: string;
}

export interface TemplateContext {
	coupleName?: string;
	siteUrl?: string;
}

const VARIABLE_PATTERN = /\{([A-Za-z]+)\}/g;
const KNOWN = new Set<string>(TEMPLATE_VARIABLES);

/** Penanda sementara untuk variabel yang dirender kosong. */
const EMPTY_MARK = "\u0000";

function valuesFor(
	guest: TemplateGuest,
	context: TemplateContext,
): Record<TemplateVariable, string> {
	const invited = guest.invited?.trim() ?? "";
	const invitedEmpty = !invited || invited === "-" || invited === "—";

	return {
		nama: guest.name,
		grup: guest.groupName?.trim() || "tamu",
		alamat: guest.address?.trim() || "-",
		// Kosong = tag seolah dihapus; terisi = baris daftar berawalan "- ".
		diundang: invitedEmpty ? "" : `- ${invited}`,
		// Tanpa query string: `send-link` Wablas mengirim JSON mentah (bukan kartu)
		// bila URL mengandung `?v=...`, jadi link blast harus bersih.
		link: `${context.siteUrl ?? SITE_URL}/invitation/${guest.slug}`,
		mempelai: context.coupleName?.trim() || DEFAULT_COUPLE_NAME,
	};
}

/**
 * Rapikan hasil render: variabel kosong tidak boleh meninggalkan spasi ganda,
 * spasi sebelum tanda baca, atau baris kosong (setara tag yang dihapus).
 */
function tidyRendered(text: string): string {
	const kept: string[] = [];

	for (const line of text.split("\n")) {
		if (line.includes(EMPTY_MARK)) {
			const cleaned = line
				.split(EMPTY_MARK)
				.join("")
				.replace(/[ \t]{2,}/g, " ")
				.replace(/[ \t]+([,.;:!?])/g, "$1")
				.trim();
			if (!cleaned) continue;
			kept.push(cleaned);
			continue;
		}

		kept.push(line.replace(/[ \t]+$/, ""));
	}

	return kept
		.join("\n")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
}

export function unknownVariables(body: string): string[] {
	const unknown = new Set<string>();
	for (const match of body.matchAll(VARIABLE_PATTERN)) {
		const key = match[1].toLowerCase();
		if (!KNOWN.has(key)) unknown.add(`{${match[1]}}`);
	}
	return [...unknown];
}

export function validateTemplate(
	body: string,
): { ok: true; body: string } | { ok: false; error: string } {
	const text = String(body ?? "")
		.replace(/\r\n?/g, "\n")
		.trim();
	if (!text) return { ok: false, error: "Template tidak boleh kosong." };
	if (text.length > TEMPLATE_MAX_LENGTH) {
		return {
			ok: false,
			error: `Template ${text.length} karakter; maksimal ${TEMPLATE_MAX_LENGTH} karakter.`,
		};
	}

	const unknown = unknownVariables(text);
	if (unknown.length) {
		return {
			ok: false,
			error: `Variabel tidak dikenal: ${unknown.join(", ")}. Gunakan: {${TEMPLATE_VARIABLES.join("}, {")}}.`,
		};
	}

	return { ok: true, body: text };
}

export function renderTemplate(
	body: string,
	guest: TemplateGuest,
	context: TemplateContext = {},
): string {
	const values = valuesFor(guest, context);
	let rendered = "";
	let cursor = 0;

	for (const match of body.matchAll(VARIABLE_PATTERN)) {
		const index = match.index ?? 0;
		const key = (match[1] ?? "").toLowerCase();
		// Placeholder tak dikenal dibiarkan; salinan teks asli menyusul.
		if (!KNOWN.has(key)) continue;

		const value = values[key as TemplateVariable];
		const matchEnd = index + match[0].length;

		if (value !== "") {
			rendered += body.slice(cursor, index) + value;
			cursor = matchEnd;
			continue;
		}

		// Variabel kosong: buang juga penanda format yang membungkusnya agar
		// `*{nama}* *{diundang}*` tidak menyisakan `**`.
		let removeStart = index;
		let removeEnd = matchEnd;
		const before = body.slice(Math.max(0, index - 3), index);
		const after = body.slice(matchEnd, matchEnd + 3);
		for (const marker of ["```", "*", "_", "~"]) {
			if (before.endsWith(marker) && after.startsWith(marker)) {
				removeStart = index - marker.length;
				removeEnd = matchEnd + marker.length;
				break;
			}
		}

		rendered += body.slice(cursor, removeStart) + EMPTY_MARK;
		cursor = removeEnd;
	}

	rendered += body.slice(cursor);

	// Rapikan spasi dan baris yang ditinggalkan variabel kosong.
	return tidyRendered(rendered);
}
