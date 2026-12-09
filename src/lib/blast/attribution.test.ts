import { describe, expect, it } from "vitest";
import { effectiveBlastChannel, parseBlastChannel } from "./attribution";

describe("blast attribution", () => {
	it("falls back to the sheet source", () => {
		expect(effectiveBlastChannel({ source: "anas", blastChannel: null })).toBe(
			"anas",
		);
	});

	it("uses the per-guest override", () => {
		expect(
			effectiveBlastChannel({ source: "anas", blastChannel: "mila" }),
		).toBe("mila");
	});

	it("returns null for a neutral guest without an override", () => {
		expect(
			effectiveBlastChannel({ source: "netral", blastChannel: null }),
		).toBeNull();
	});

	it("lets a neutral guest pick a channel explicitly", () => {
		expect(
			effectiveBlastChannel({ source: "netral", blastChannel: "mila" }),
		).toBe("mila");
	});

	it("only accepts known channels", () => {
		expect(parseBlastChannel("anas")).toBe("anas");
		expect(parseBlastChannel("mila")).toBe("mila");
		expect(parseBlastChannel("netral")).toBeNull();
		expect(parseBlastChannel("")).toBeNull();
		expect(parseBlastChannel("lain")).toBeNull();
	});
});
