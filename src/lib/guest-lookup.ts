import { resolveGuest } from "#/data/invitation-guests";
import { guestCoverCaption, normalizeInvited } from "./guest-caption";
import type { GuestSide } from "./invitation-personalization";
import {
	ALL_INVITATION_SECTIONS,
	type InvitationSections,
	normalizeInvitationSections,
	parseInvitationPreset,
	resolveInvitationSections,
} from "./invitation-sections";
import { getSupabaseAdmin } from "./supabase-admin";

export interface ResolvedGuest {
	name: string;
	/**
	 * Group (or address when the group is "Lainnya") shown under the name on
	 * the cover. Computed here so the raw group/address columns never reach the
	 * browser.
	 */
	caption: string | null;
	/**
	 * Normalised DIUNDANG value (empty/"-" became null). The cover decides how to
	 * phrase it, including the shared "Sekalian" case, using editable labels.
	 */
	invited: string | null;
	/**
	 * Which side invited the guest. Derived from `source_sheet` (anas = groom,
	 * mila = bride). This is safe to send to the browser; phone and group are not.
	 */
	side: GuestSide | null;
	/**
	 * Which invitation sections this guest may see. Resolved server-side so the
	 * raw preset/flags (dashboard-only data) never reach the browser.
	 */
	sections: InvitationSections;
}

/** `source_sheet` is the only side marker the sheet import provides. */
function sideFromSource(source: string | null | undefined): GuestSide | null {
	if (source === "anas") return "groom";
	if (source === "mila") return "bride";
	return null;
}

interface GuestLookupRow {
	name: string | null;
	source_sheet: string | null;
	group_name: string | null;
	address: string | null;
	invited: string | null;
	invitation_preset?: string | null;
	invitation_sections?: unknown;
}

/**
 * Reads one guest by slug. Migration 0010 may not be applied yet, so a missing
 * invitation column falls back to the pre-0010 shape instead of making the
 * whole invitation 404.
 */
async function readGuestRow(key: string): Promise<GuestLookupRow | null> {
	const supabase = getSupabaseAdmin();

	const full = await supabase
		.from("guests")
		.select(
			"name, source_sheet, group_name, address, invited, invitation_preset, invitation_sections",
		)
		.eq("slug", key)
		.maybeSingle();

	if (!full.error) return (full.data as GuestLookupRow | null) ?? null;

	if (full.error.code !== "42703") return null;

	const legacy = await supabase
		.from("guests")
		.select("name, source_sheet, group_name, address, invited")
		.eq("slug", key)
		.maybeSingle();

	return (legacy.data as GuestLookupRow | null) ?? null;
}

/**
 * Slug → display name (+ side + section flags), for the invitation page and the
 * wall.
 *
 * Plain module (no server functions) so both `lib/guest.ts` and `lib/wall.ts`
 * can use it: the server-function bundler only lets a module expose server
 * functions to other modules.
 *
 * The `guests` table wins; the hand-written map stays as a fallback so
 * `/invitation/test` and the original slugs keep working, and so the site still
 * renders before migration 0003 is applied. Fallback slugs have no side and no
 * section overrides, so they keep the default copy and show everything.
 */
export async function findGuest(slug: string): Promise<ResolvedGuest | null> {
	const key = slug.trim().toLowerCase();
	if (!key) return null;

	try {
		const data = await readGuestRow(key);

		if (data?.name) {
			return {
				name: data.name,
				caption: guestCoverCaption(data.group_name, data.address),
				invited: normalizeInvited(data.invited),
				side: sideFromSource(data.source_sheet),
				sections: resolveInvitationSections(
					parseInvitationPreset(data.invitation_preset),
					data.invitation_sections
						? normalizeInvitationSections(data.invitation_sections)
						: null,
				),
			};
		}
	} catch {
		// Fall through to the local map.
	}

	const fallback = resolveGuest(key);
	return fallback
		? {
				name: fallback.name,
				caption: null,
				invited: null,
				side: null,
				sections: ALL_INVITATION_SECTIONS,
			}
		: null;
}
