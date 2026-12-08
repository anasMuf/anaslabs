import { BLAST_SELECTION_MAX } from "./types";

/**
 * Merapikan daftar ID tamu dari browser sebelum dipakai menghitung audiens.
 * ID bukan UUID yang valid dibiarkan tersaring oleh query Supabase; di sini
 * hanya dedupe, trim, dan batasi ukuran agar payload tidak membengkak.
 */
export function normalizeGuestIds(value: unknown): string[] {
	if (!Array.isArray(value)) return [];

	const ids = new Set<string>();
	for (const raw of value) {
		if (typeof raw !== "string") continue;
		const id = raw.trim().slice(0, 64);
		if (!id) continue;
		ids.add(id);
		if (ids.size >= BLAST_SELECTION_MAX) break;
	}
	return [...ids];
}
