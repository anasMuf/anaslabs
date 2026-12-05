import { describe, expect, it } from "vitest";
import {
	ALL_INVITATION_SECTIONS,
	firstSectionAnchor,
	normalizeInvitationSections,
	parseInvitationPreset,
	resolveInvitationSections,
} from "./invitation-sections";

describe("normalizeInvitationSections", () => {
	it("returns every section on for missing or malformed input", () => {
		expect(normalizeInvitationSections(null)).toEqual(ALL_INVITATION_SECTIONS);
		expect(normalizeInvitationSections("custom")).toEqual(
			ALL_INVITATION_SECTIONS,
		);
		expect(normalizeInvitationSections([false])).toEqual(
			ALL_INVITATION_SECTIONS,
		);
	});

	it("keeps known booleans and ignores unknown keys", () => {
		expect(
			normalizeInvitationSections({ gift: false, music: true, unknown: false }),
		).toEqual({ ...ALL_INVITATION_SECTIONS, gift: false });
	});

	it("treats non-boolean flags as on", () => {
		expect(normalizeInvitationSections({ story: "no" })).toEqual(
			ALL_INVITATION_SECTIONS,
		);
	});
});

describe("resolveInvitationSections", () => {
	const custom = { ...ALL_INVITATION_SECTIONS, gift: false, music: false };

	it("ignores flags in standard mode", () => {
		expect(resolveInvitationSections("standard", custom)).toEqual(
			ALL_INVITATION_SECTIONS,
		);
	});

	it("uses flags in custom mode", () => {
		expect(resolveInvitationSections("custom", custom)).toEqual(custom);
	});

	it("falls back to everything on when custom has no flags", () => {
		expect(resolveInvitationSections("custom", null)).toEqual(
			ALL_INVITATION_SECTIONS,
		);
	});
});

describe("parseInvitationPreset", () => {
	it("only accepts custom and defaults everything else to standard", () => {
		expect(parseInvitationPreset("custom")).toBe("custom");
		expect(parseInvitationPreset("standard")).toBe("standard");
		expect(parseInvitationPreset("CUSTOM")).toBe("standard");
		expect(parseInvitationPreset(undefined)).toBe("standard");
	});
});

describe("firstSectionAnchor", () => {
	it("points at the first visible section in render order", () => {
		expect(firstSectionAnchor(ALL_INVITATION_SECTIONS)).toBe("#mempelai");
		expect(
			firstSectionAnchor({ ...ALL_INVITATION_SECTIONS, couple: false }),
		).toBe("#acara");
	});

	it("returns null when only non-anchor sections remain", () => {
		expect(
			firstSectionAnchor({
				couple: false,
				event: false,
				story: false,
				photobooth: false,
				gift: false,
				closing: false,
				music: true,
			}),
		).toBeNull();
	});
});
