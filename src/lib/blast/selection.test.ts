import { describe, expect, it } from "vitest";
import { normalizeGuestIds } from "./selection";
import { BLAST_SELECTION_MAX } from "./types";

describe("normalizeGuestIds", () => {
	it("keeps order and removes duplicates", () => {
		expect(normalizeGuestIds(["b", "a", "b", "c"])).toEqual(["b", "a", "c"]);
	});

	it("trims and ignores non-strings, empties, and blanks", () => {
		expect(normalizeGuestIds([" a ", "", "   ", null, 42, {}])).toEqual(["a"]);
	});

	it("returns an empty list for non-array input", () => {
		expect(normalizeGuestIds(undefined)).toEqual([]);
		expect(normalizeGuestIds("abc")).toEqual([]);
	});

	it("caps the selection at the shared maximum", () => {
		const many = Array.from({ length: BLAST_SELECTION_MAX + 50 }, (_, i) =>
			String(i),
		);
		expect(normalizeGuestIds(many)).toHaveLength(BLAST_SELECTION_MAX);
	});

	it("truncates overlong ids to the column limit", () => {
		expect(normalizeGuestIds([`${"a".repeat(80)}`])).toEqual(["a".repeat(64)]);
	});
});
