import { createServerFn } from "@tanstack/react-start";
import { readDashboardUser } from "./dashboard-session-server";
import { getSupabaseAdmin } from "./supabase-admin";

/**
 * Aggregated numbers for the dashboard overview.
 *
 * Everything is read with `head: true` count queries so the browser never
 * receives guest rows (they hold phone numbers) and we stay inside PostgREST's
 * row limits no matter how large the guest list is.
 */

export interface SourceSummary {
	total: number;
	digital: number;
	fisik: number;
	sent: number;
	opened: number;
}

export interface DashboardSummary {
	guests: {
		total: number;
		digital: number;
		fisik: number;
		sent: number;
		opened: number;
		archived: number;
		bySource: { anas: SourceSummary; mila: SourceSummary };
	};
	wall: { total: number };
	blast: { sent: number; failed: number; queued: number; sending: number };
}

type CountResult = {
	count: number | null;
	error: { code?: string; message: string } | null;
};

const MIGRATION_HINT =
	"Tabel dashboard belum lengkap. Jalankan migration di supabase/migrations lalu coba lagi.";

function needsMigration(error: { code?: string }): boolean {
	return error.code === "PGRST205" || error.code === "42703";
}

async function requireDashboardUser(): Promise<void> {
	const user = await readDashboardUser();
	if (!user)
		throw new Error("Sesi dashboard tidak valid. Silakan masuk ulang.");
}

export const getDashboardSummary = createServerFn({ method: "GET" }).handler(
	async (): Promise<DashboardSummary> => {
		await requireDashboardUser();
		const supabase = getSupabaseAdmin();

		const active = () =>
			supabase
				.from("guests")
				.select("id", { count: "exact", head: true })
				.is("archived_at", null);

		const sourceQueries = (source: "anas" | "mila") => {
			const base = () => active().eq("source_sheet", source);
			return Promise.all([
				base(),
				base().eq("delivery", "digital"),
				base().eq("delivery", "fisik"),
				base().not("sent_at", "is", null),
				base()
					.eq("delivery", "digital")
					.not("invitation_opened_at", "is", null),
			]);
		};

		const sendCount = (status: string) =>
			supabase
				.from("wa_sends")
				.select("id", { count: "exact", head: true })
				.eq("status", status);

		const [guestResults, wallResult, blastResults] = await Promise.all([
			Promise.all([
				active(),
				active().eq("delivery", "digital"),
				active().eq("delivery", "fisik"),
				active().not("sent_at", "is", null),
				active()
					.eq("delivery", "digital")
					.not("invitation_opened_at", "is", null),
				supabase
					.from("guests")
					.select("id", { count: "exact", head: true })
					.not("archived_at", "is", null),
				sourceQueries("anas"),
				sourceQueries("mila"),
			]),
			supabase.from("wall_cards").select("id", { count: "exact", head: true }),
			Promise.all([
				sendCount("sent"),
				sendCount("failed"),
				sendCount("queued"),
				sendCount("sending"),
			]),
		]);

		const [totalR, digitalR, fisikR, sentR, openedR, archivedR, anasR, milaR] =
			guestResults;

		// Guest stats are the core of the page: surface a real error if they fail.
		const guestError = [
			totalR,
			digitalR,
			fisikR,
			sentR,
			openedR,
			archivedR,
			...anasR,
			...milaR,
		].find((result) => result.error)?.error;
		if (guestError) {
			throw new Error(
				needsMigration(guestError) ? MIGRATION_HINT : guestError.message,
			);
		}

		const n = (result: CountResult) => result.count ?? 0;
		const sourceSummary = (results: CountResult[]): SourceSummary => ({
			total: n(results[0] as CountResult),
			digital: n(results[1] as CountResult),
			fisik: n(results[2] as CountResult),
			sent: n(results[3] as CountResult),
			opened: n(results[4] as CountResult),
		});

		// Photo wall and blast are optional: a missing migration must not hide the
		// guest numbers.
		const blast = blastResults.some((result) => result.error)
			? { sent: 0, failed: 0, queued: 0, sending: 0 }
			: {
					sent: n(blastResults[0] as CountResult),
					failed: n(blastResults[1] as CountResult),
					queued: n(blastResults[2] as CountResult),
					sending: n(blastResults[3] as CountResult),
				};

		return {
			guests: {
				total: n(totalR),
				digital: n(digitalR),
				fisik: n(fisikR),
				sent: n(sentR),
				opened: n(openedR),
				archived: n(archivedR),
				bySource: {
					anas: sourceSummary(anasR as CountResult[]),
					mila: sourceSummary(milaR as CountResult[]),
				},
			},
			wall: { total: wallResult.error ? 0 : n(wallResult as CountResult) },
			blast,
		};
	},
);
