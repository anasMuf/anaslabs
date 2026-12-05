/**
 * Per-guest section visibility.
 *
 * The invitation content stays one global document; this module only decides
 * which sections that document is painted into for a specific guest. `standard`
 * keeps today's behaviour (side-based personalisation, every section shown);
 * `custom` uses the stored flags. The cover is the invitation's entry point and
 * is deliberately not part of the flags.
 *
 * Pure module: safe to import from the dashboard editor, the server lookup, and
 * unit tests.
 */

export const INVITATION_SECTION_KEYS = [
	"couple",
	"event",
	"story",
	"photobooth",
	"gift",
	"closing",
	"music",
] as const;

export type InvitationSectionKey = (typeof INVITATION_SECTION_KEYS)[number];

export type InvitationSections = Record<InvitationSectionKey, boolean>;

export type InvitationPreset = "standard" | "custom";

export const ALL_INVITATION_SECTIONS: InvitationSections = {
	couple: true,
	event: true,
	story: true,
	photobooth: true,
	gift: true,
	closing: true,
	music: true,
};

export const INVITATION_SECTION_LABELS: Record<InvitationSectionKey, string> = {
	couple: "Mempelai",
	event: "Acara",
	story: "Kisah",
	photobooth: "Photobooth",
	gift: "Hadiah",
	closing: "Penutup",
	music: "Musik",
};

/**
 * Anchor `id` of each rendered section, in render order. `music` has no anchor
 * because it is the audio player, not a scrollable section.
 */
export const INVITATION_SECTION_ANCHORS: Partial<
	Record<InvitationSectionKey, string>
> = {
	couple: "mempelai",
	event: "acara",
	story: "kisah",
	photobooth: "photobooth",
	gift: "hadiah",
	closing: "penutup",
};

export function parseInvitationPreset(value: unknown): InvitationPreset {
	return value === "custom" ? "custom" : "standard";
}

/**
 * Always returns a full boolean record. Unknown, missing, or malformed keys
 * default to `true`, so a partial stored document can never hide a section by
 * accident.
 */
export function normalizeInvitationSections(
	value: unknown,
): InvitationSections {
	const result: InvitationSections = { ...ALL_INVITATION_SECTIONS };

	if (value && typeof value === "object" && !Array.isArray(value)) {
		const record = value as Record<string, unknown>;
		for (const key of INVITATION_SECTION_KEYS) {
			if (typeof record[key] === "boolean") {
				result[key] = record[key] as boolean;
			}
		}
	}

	return result;
}

/**
 * What the invitation should actually render. `standard` ignores the flags;
 * `custom` with no stored flags still shows everything.
 */
export function resolveInvitationSections(
	preset: InvitationPreset,
	sections: InvitationSections | null | undefined,
): InvitationSections {
	return preset === "custom" && sections ? sections : ALL_INVITATION_SECTIONS;
}

/**
 * First visible section anchor, so the cover's scroll hint never points to a
 * hidden section. Returns null when nothing is scrollable (e.g. only music on).
 */
export function firstSectionAnchor(
	sections: InvitationSections,
): string | null {
	for (const key of INVITATION_SECTION_KEYS) {
		if (!sections[key]) continue;
		const anchor = INVITATION_SECTION_ANCHORS[key];
		if (anchor) return `#${anchor}`;
	}
	return null;
}
