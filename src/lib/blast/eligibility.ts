import type { GuestSheet, GuestSource } from "../guest-import";
import { effectiveBlastChannel } from "./attribution";

/**
 * Aturan siapa yang boleh masuk antrian blast. Murni agar bisa diuji dan
 * dipakai baik oleh pratinjau audiens maupun pembuatan antrian.
 */

export type BlastSkipReason =
	| "arsip"
	| "fisik"
	| "tanpa-nomor"
	| "tanpa-kanal"
	| "sedang-antre"
	| "sudah-terkirim"
	| "kanal-nonaktif";

export interface BlastGuestInput {
	id: string;
	name: string;
	slug: string;
	groupName: string | null;
	address: string | null;
	invited: string | null;
	source: GuestSheet;
	delivery: "digital" | "fisik";
	phone: string | null;
	sentAt: string | null;
	archived: boolean;
	blastChannel: GuestSource | null;
}

export interface AudienceOptions {
	onlyUnsent?: boolean;
	channelFilter?: GuestSource | null;
	enabledChannels?: Partial<Record<GuestSource, boolean>>;
	/** Tamu yang sudah punya baris `queued`/`sending`. */
	busyGuestIds?: ReadonlySet<string>;
	/** Bila diisi, hanya tamu dengan ID ini yang dipertimbangkan. */
	guestIds?: ReadonlySet<string>;
}

export interface AudiencePlan {
	eligible: Array<{ guest: BlastGuestInput; channel: GuestSource }>;
	skipped: Array<{ guest: BlastGuestInput; reason: BlastSkipReason }>;
	counts: Record<GuestSource, number>;
	skippedCounts: Record<BlastSkipReason, number>;
}

const EMPTY_COUNTS = (): Record<GuestSource, number> => ({ anas: 0, mila: 0 });

const EMPTY_SKIPS = (): Record<BlastSkipReason, number> => ({
	arsip: 0,
	fisik: 0,
	"tanpa-nomor": 0,
	"tanpa-kanal": 0,
	"sedang-antre": 0,
	"sudah-terkirim": 0,
	"kanal-nonaktif": 0,
});

export function planAudience(
	guests: BlastGuestInput[],
	options: AudienceOptions = {},
): AudiencePlan {
	const eligible: AudiencePlan["eligible"] = [];
	const skipped: AudiencePlan["skipped"] = [];
	const counts = EMPTY_COUNTS();
	const skippedCounts = EMPTY_SKIPS();
	const busy = options.busyGuestIds ?? new Set<string>();
	const enabled = options.enabledChannels ?? {};

	for (const guest of guests) {
		// Tamu di luar pilihan bukan audiens yang diminta, jadi tidak dihitung
		// sebagai "dilewati" (yang dilewati adalah tamu terpilih yang tak layak).
		if (options.guestIds && !options.guestIds.has(guest.id)) continue;

		if (options.channelFilter) {
			const channel = effectiveBlastChannel(guest);
			if (channel !== options.channelFilter) continue;
		}

		let reason: BlastSkipReason | null = null;
		const resolved = effectiveBlastChannel(guest);
		if (guest.archived) reason = "arsip";
		else if (guest.delivery !== "digital") reason = "fisik";
		else if (!guest.phone) reason = "tanpa-nomor";
		else if (!resolved) reason = "tanpa-kanal";
		else if (busy.has(guest.id)) reason = "sedang-antre";
		else if (options.onlyUnsent && guest.sentAt) reason = "sudah-terkirim";
		else if (enabled[resolved] === false) reason = "kanal-nonaktif";

		if (reason || !resolved) {
			const skipReason = reason ?? "tanpa-kanal";
			skipped.push({ guest, reason: skipReason });
			skippedCounts[skipReason] += 1;
			continue;
		}

		eligible.push({ guest, channel: resolved });
		counts[resolved] += 1;
	}

	return { eligible, skipped, counts, skippedCounts };
}
