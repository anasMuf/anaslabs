/**
 * Caption shown under the guest's name on the cover.
 *
 * The sheet's `KETERANGAN` (group) is the default. The catch-all "Lainnya" is
 * not meaningful on its own, so it is replaced by the address when present and
 * hidden when the address is empty. A blank group falls back to the address so
 * a plain location still reads usefully.
 *
 * Computed on the server: the browser only receives this one string, not the
 * raw group/address columns.
 */
const OTHERS = /lainnya/i;
/** DIUNDANG values that mean "the whole household", not an inviter's name. */
const SHARED_INVITE = /^(sekalian|sekeluarga)[\s.!]*$/i;

export interface GuestInvitedLabels {
	/** Prefix for a named inviter, e.g. "Diundang oleh". */
	named: string;
	/** Phrase used when the sheet says "Sekalian" or "Sekeluarga". */
	shared: string;
}

/** Trims the DIUNDANG cell and treats the sheet's "-" placeholder as empty. */
export function normalizeInvited(
	value: string | null | undefined,
): string | null {
	const text = (value ?? "").replace(/\s+/g, " ").trim();
	if (!text || text === "-" || text === "—") return null;
	return text;
}

/**
 * Cover line for the guest's DIUNDANG value.
 *
 * Empty cells render nothing. "Sekalian"/"Sekeluarga" mean the invitation
 * applies to the whole household, so they use the shared phrase instead of
 * reading "Diundang oleh Sekalian". Any other value is treated as the inviter's
 * name.
 */
export function guestInvitedLine(
	invited: string | null | undefined,
	labels: GuestInvitedLabels,
): string | null {
	const value = normalizeInvited(invited);
	if (!value) return null;

	if (SHARED_INVITE.test(value)) {
		const shared = labels.shared.replace(/\s+/g, " ").trim();
		return shared || null;
	}

	const prefix = labels.named.replace(/\s+/g, " ").trim();
	return prefix ? `${prefix} ${value}` : value;
}

export function guestCoverCaption(
	groupName: string | null | undefined,
	address: string | null | undefined,
): string | null {
	const group = (groupName ?? "").replace(/\s+/g, " ").trim();
	const place = (address ?? "").replace(/\s+/g, " ").trim();

	if (group && OTHERS.test(group)) return place || null;
	return group || place || null;
}
