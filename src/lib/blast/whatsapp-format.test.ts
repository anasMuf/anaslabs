import { describe, expect, it } from "vitest";
import {
	applyWhatsappFormat,
	parseWhatsappFormatting,
} from "./whatsapp-format";

describe("parseWhatsappFormatting", () => {
	it("keeps plain text as a single token", () => {
		expect(parseWhatsappFormatting("Halo semuanya")).toEqual([
			{ start: 0, text: "Halo semuanya", format: null },
		]);
	});

	it("parses bold around a name", () => {
		expect(parseWhatsappFormatting("Halo *Budi Santoso*,")).toEqual([
			{ start: 0, text: "Halo ", format: null },
			{ start: 5, text: "Budi Santoso", format: "bold" },
			{ start: 19, text: ",", format: null },
		]);
	});

	it("parses italic, strike, and mono", () => {
		expect(parseWhatsappFormatting("_miring_ ~coret~ ```mono```")).toEqual([
			{ start: 0, text: "miring", format: "italic" },
			{ start: 8, text: " ", format: null },
			{ start: 9, text: "coret", format: "strike" },
			{ start: 16, text: " ", format: null },
			{ start: 17, text: "mono", format: "mono" },
		]);
	});

	it("leaves markers literal when they touch whitespace", () => {
		expect(parseWhatsappFormatting("* tebal *")).toEqual([
			{ start: 0, text: "* tebal *", format: null },
		]);
		expect(parseWhatsappFormatting("*tebal *")).toEqual([
			{ start: 0, text: "*tebal *", format: null },
		]);
	});

	it("does not format across line breaks", () => {
		expect(parseWhatsappFormatting("*baris satu\nbaris dua*")).toEqual([
			{ start: 0, text: "*baris satu\nbaris dua*", format: null },
		]);
	});

	it("keeps an unmatched marker literal", () => {
		expect(parseWhatsappFormatting("Halo *Budi")).toEqual([
			{ start: 0, text: "Halo *Budi", format: null },
		]);
	});

	it("handles multiple formatted segments and plain text between them", () => {
		expect(parseWhatsappFormatting("*a* dan _b_")).toEqual([
			{ start: 0, text: "a", format: "bold" },
			{ start: 3, text: " dan ", format: null },
			{ start: 8, text: "b", format: "italic" },
		]);
	});

	it("returns no tokens for empty input", () => {
		expect(parseWhatsappFormatting("")).toEqual([]);
	});
});

describe("applyWhatsappFormat", () => {
	it("wraps a plain selection", () => {
		expect(applyWhatsappFormat("Halo Budi", 5, 9, "bold")).toEqual({
			text: "Halo *Budi*",
			selectionStart: 6,
			selectionEnd: 10,
		});
	});

	it("replaces an existing format instead of nesting", () => {
		expect(applyWhatsappFormat("Halo *Budi*", 6, 10, "italic")).toEqual({
			text: "Halo _Budi_",
			selectionStart: 6,
			selectionEnd: 10,
		});
	});

	it("replaces a format when the selection includes the markers", () => {
		expect(applyWhatsappFormat("Halo *Budi*", 5, 11, "italic")).toEqual({
			text: "Halo _Budi_",
			selectionStart: 6,
			selectionEnd: 10,
		});
	});

	it("toggles the same format off", () => {
		expect(applyWhatsappFormat("Halo *Budi*", 6, 10, "bold")).toEqual({
			text: "Halo Budi",
			selectionStart: 5,
			selectionEnd: 9,
		});
	});

	it("applies a different format to the word under a collapsed cursor", () => {
		expect(applyWhatsappFormat("Halo *Budi*", 8, 8, "italic")).toEqual({
			text: "Halo _Budi_",
			selectionStart: 8,
			selectionEnd: 8,
		});
	});

	it("toggles the format off under a collapsed cursor", () => {
		expect(applyWhatsappFormat("Halo *Budi*", 8, 8, "bold")).toEqual({
			text: "Halo Budi",
			selectionStart: 7,
			selectionEnd: 7,
		});
	});

	it("flattens mixed formatting into one format", () => {
		const text = "a *b* and _c_";
		expect(applyWhatsappFormat(text, 0, text.length, "strike")).toEqual({
			text: "~a b and c~",
			selectionStart: 1,
			selectionEnd: 10,
		});
	});

	it("inserts a placeholder when there is no selection or format", () => {
		expect(applyWhatsappFormat("Halo ", 5, 5, "bold")).toEqual({
			text: "Halo *teks*",
			selectionStart: 6,
			selectionEnd: 10,
		});
	});
});
