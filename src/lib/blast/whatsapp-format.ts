/**
 * Parser format teks WhatsApp untuk pratinjau dashboard.
 *
 * WhatsApp merender penanda ini di sisi penerima; Wablas hanya meneruskan teks.
 * Parser ini tidak mengubah pesan yang dikirim — ia hanya membuat pratinjau
 * menyerupai tampilan WhatsApp.
 *
 * Aturan yang diikuti (subset):
 * - `*tebal*`, `_miring_`, `~coret~`, dan ```mono```.
 * - Penanda harus menempel ke teks: `* tebal *` tidak diformat.
 * - Format tidak melintasi baris baru.
 * - Format bersarang tidak diuraikan; penanda dalam tetap tampil apa adanya.
 */

export type WhatsappFormat = "bold" | "italic" | "strike" | "mono";

/** Penanda yang dipakai WhatsApp untuk tiap format. */
export const WHATSAPP_MARKERS: Record<WhatsappFormat, string> = {
	bold: "*",
	italic: "_",
	strike: "~",
	mono: "```",
};

export interface WhatsappToken {
	/** Offset karakter awal token di teks asal; dipakai sebagai key stabil. */
	start: number;
	text: string;
	format: WhatsappFormat | null;
}

// Urutan alternatif penting: ```mono``` lebih dulu agar backtick tidak salah
// ditafsirkan, lalu bold/italic/strike dengan isi yang menempel ke penanda.
const PATTERN =
	/```((?:(?!```)[^\n])+)```|\*([^\s*](?:[^*\n]*[^\s*])?)\*|_([^\s_](?:[^_\n]*[^\s_])?)_|~([^\s~](?:[^~\n]*[^\s~])?)~/g;

export interface WhatsappFormatEdit {
	text: string;
	selectionStart: number;
	selectionEnd: number;
}

interface FormatSpan {
	token: WhatsappToken;
	format: WhatsappFormat;
	spanStart: number;
	innerStart: number;
	innerEnd: number;
	spanEnd: number;
}

function formatSpans(text: string): FormatSpan[] {
	const spans: FormatSpan[] = [];
	for (const token of parseWhatsappFormatting(text)) {
		if (!token.format) continue;
		const length = WHATSAPP_MARKERS[token.format].length;
		const spanStart = token.start;
		const innerStart = spanStart + length;
		const innerEnd = innerStart + token.text.length;
		spans.push({
			token,
			format: token.format,
			spanStart,
			innerStart,
			innerEnd,
			spanEnd: innerEnd + length,
		});
	}
	return spans;
}

/**
 * Terapkan satu format WhatsApp ke seleksi, menggantikan format lain.
 *
 * Format berlaku *eksklusif*: menerapkan italic pada teks yang sudah bold
 * menghasilkan `_teks_`, bukan `_*teks*_`. Menekan format yang sama lagi akan
 * melepasnya (toggle). Untuk kursor tanpa seleksi, format diterapkan pada kata
 * berformat yang memuat kursor, atau menyisipkan contoh bila di teks biasa.
 */
export function applyWhatsappFormat(
	text: string,
	selectionStart: number,
	selectionEnd: number,
	format: WhatsappFormat,
): WhatsappFormatEdit {
	const marker = WHATSAPP_MARKERS[format];
	const spans = formatSpans(text);
	const collapsed = selectionStart === selectionEnd;

	if (collapsed) {
		const span = spans.find(
			(item) =>
				selectionStart >= item.innerStart && selectionStart <= item.innerEnd,
		);

		if (!span) {
			const placeholder = "teks";
			const next = `${text.slice(0, selectionStart)}${marker}${placeholder}${marker}${text.slice(selectionEnd)}`;
			return {
				text: next,
				selectionStart: selectionStart + marker.length,
				selectionEnd: selectionStart + marker.length + placeholder.length,
			};
		}

		const offset = Math.min(
			span.token.text.length,
			selectionStart - span.innerStart,
		);
		if (span.format === format) {
			const next = `${text.slice(0, span.spanStart)}${span.token.text}${text.slice(span.spanEnd)}`;
			return {
				text: next,
				selectionStart: span.spanStart + offset,
				selectionEnd: span.spanStart + offset,
			};
		}

		const next = `${text.slice(0, span.spanStart)}${marker}${span.token.text}${marker}${text.slice(span.spanEnd)}`;
		return {
			text: next,
			selectionStart: span.spanStart + marker.length + offset,
			selectionEnd: span.spanStart + marker.length + offset,
		};
	}

	const overlapping = spans.filter(
		(item) => item.spanEnd > selectionStart && item.spanStart < selectionEnd,
	);

	// Satu kata berformat memuat seleksi: ganti/toggle formatnya secara utuh.
	const first = overlapping[0];
	if (
		overlapping.length === 1 &&
		first &&
		selectionStart >= first.spanStart &&
		selectionEnd <= first.spanEnd
	) {
		if (first.format === format) {
			const next = `${text.slice(0, first.spanStart)}${first.token.text}${text.slice(first.spanEnd)}`;
			return {
				text: next,
				selectionStart: first.spanStart,
				selectionEnd: first.spanStart + first.token.text.length,
			};
		}

		const next = `${text.slice(0, first.spanStart)}${marker}${first.token.text}${marker}${text.slice(first.spanEnd)}`;
		return {
			text: next,
			selectionStart: first.spanStart + marker.length,
			selectionEnd: first.spanStart + marker.length + first.token.text.length,
		};
	}

	// Seleksi campuran: lebarkan ke batas kata berformat, buang semua penanda,
	// lalu bungkus sekali dengan format yang diminta.
	const expandStart = Math.min(
		selectionStart,
		...overlapping.map((item) => item.spanStart),
	);
	const expandEnd = Math.max(
		selectionEnd,
		...overlapping.map((item) => item.spanEnd),
	);

	let inner = "";
	let cursor = expandStart;
	for (const span of overlapping) {
		if (span.spanStart > cursor) inner += text.slice(cursor, span.spanStart);
		inner += span.token.text;
		cursor = span.spanEnd;
	}
	if (cursor < expandEnd) inner += text.slice(cursor, expandEnd);

	const next = `${text.slice(0, expandStart)}${marker}${inner}${marker}${text.slice(expandEnd)}`;
	return {
		text: next,
		selectionStart: expandStart + marker.length,
		selectionEnd: expandStart + marker.length + inner.length,
	};
}
export function parseWhatsappFormatting(input: string): WhatsappToken[] {
	const tokens: WhatsappToken[] = [];
	const pattern = new RegExp(PATTERN.source, "g");
	let cursor = 0;
	let match: RegExpExecArray | null = pattern.exec(input);

	while (match) {
		const index = match.index;
		if (index > cursor) {
			tokens.push({
				start: cursor,
				text: input.slice(cursor, index),
				format: null,
			});
		}

		const format: WhatsappFormat =
			match[1] !== undefined
				? "mono"
				: match[2] !== undefined
					? "bold"
					: match[3] !== undefined
						? "italic"
						: "strike";
		const text = match[1] ?? match[2] ?? match[3] ?? match[4] ?? "";

		tokens.push({ start: index, text, format });
		cursor = index + match[0].length;
		match = pattern.exec(input);
	}

	if (cursor < input.length) {
		tokens.push({ start: cursor, text: input.slice(cursor), format: null });
	}

	return tokens;
}
