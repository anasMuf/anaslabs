import { describe, expect, it } from "vitest";
import {
	guestCoverCaption,
	guestInvitedLine,
	normalizeInvited,
} from "./guest-caption";

describe("guestCoverCaption", () => {
	it("uses the group by default", () => {
		expect(guestCoverCaption("Almadinah", "JOMBANG")).toBe("Almadinah");
		expect(guestCoverCaption("Pondok MQ", null)).toBe("Pondok MQ");
	});

	it("uses the address when the group is the catch-all", () => {
		expect(guestCoverCaption("Lainnya", "SURABAYA")).toBe("SURABAYA");
		expect(guestCoverCaption("lainnya", "MOJOKERTO")).toBe("MOJOKERTO");
		expect(guestCoverCaption("Keluarga Lainnya", "PARE")).toBe("PARE");
	});

	it("hides the caption when a catch-all has no address", () => {
		expect(guestCoverCaption("Lainnya", null)).toBeNull();
		expect(guestCoverCaption("Lainnya", "   ")).toBeNull();
	});

	it("falls back to the address when the group is empty", () => {
		expect(guestCoverCaption(null, "TULUNGAGUNG")).toBe("TULUNGAGUNG");
		expect(guestCoverCaption("  ", "TARIK")).toBe("TARIK");
	});

	it("returns null when both are empty", () => {
		expect(guestCoverCaption(null, null)).toBeNull();
		expect(guestCoverCaption("", "  ")).toBeNull();
	});
});

describe("normalizeInvited", () => {
	it("collapses whitespace and trims", () => {
		expect(normalizeInvited("  Pak   Ahmad ")).toBe("Pak Ahmad");
	});

	it("treats blank cells and the sheet's dash as empty", () => {
		expect(normalizeInvited(null)).toBeNull();
		expect(normalizeInvited("   ")).toBeNull();
		expect(normalizeInvited("-")).toBeNull();
		expect(normalizeInvited("—")).toBeNull();
	});
});

describe("guestInvitedLine", () => {
	const labels = { named: "Diundang oleh", shared: "Berlaku untuk sekalian" };

	it("renders nothing for empty values", () => {
		expect(guestInvitedLine(null, labels)).toBeNull();
		expect(guestInvitedLine("  ", labels)).toBeNull();
		expect(guestInvitedLine("-", labels)).toBeNull();
	});

	it("uses the shared phrase for Sekalian and Sekeluarga", () => {
		expect(guestInvitedLine("Sekalian", labels)).toBe("Berlaku untuk sekalian");
		expect(guestInvitedLine("sekalian.", labels)).toBe(
			"Berlaku untuk sekalian",
		);
		expect(guestInvitedLine("Sekeluarga", labels)).toBe(
			"Berlaku untuk sekalian",
		);
		expect(guestInvitedLine("sekeluarga!", labels)).toBe(
			"Berlaku untuk sekalian",
		);
	});

	it("prefixes a named inviter", () => {
		expect(guestInvitedLine("Pak Ahmad", labels)).toBe(
			"Diundang oleh Pak Ahmad",
		);
	});

	it("trims configurable labels and omits an empty prefix", () => {
		expect(
			guestInvitedLine("Keluarga Budi", {
				named: "  Diundang oleh  ",
				shared: "  Untuk sekalian ",
			}),
		).toBe("Diundang oleh Keluarga Budi");
		expect(guestInvitedLine("Pak Ahmad", { named: "", shared: "x" })).toBe(
			"Pak Ahmad",
		);
	});
});
