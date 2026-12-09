import type { GuestSheet, GuestSource } from "../guest-import";

export interface BlastAttributableGuest {
	source: GuestSheet;
	/** Override dari dashboard; `null` berarti ikut sheet asal. */
	blastChannel: GuestSource | null;
}

/**
 * Nomor pengirim efektif: override per tamu, jika tidak ada ikut sumber sheet.
 *
 * Tamu `netral` tidak punya sheet asal, jadi tanpa override hasilnya `null` dan
 * tamu tersebut tidak masuk antrean blast (harus pilih nomor pengirim dulu).
 *
 * Dipisah sebagai fungsi murni supaya aturan ini bisa diuji dan dipakai baik
 * oleh daftar tamu maupun antrian blast.
 */
export function effectiveBlastChannel(
	guest: BlastAttributableGuest,
): GuestSource | null {
	if (guest.blastChannel) return guest.blastChannel;
	return guest.source === "netral" ? null : guest.source;
}

export function parseBlastChannel(value: unknown): GuestSource | null {
	return value === "anas" || value === "mila" ? value : null;
}
