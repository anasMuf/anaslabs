import { createFileRoute } from "@tanstack/react-router";
import SummaryDashboard from "#/components/dashboard/SummaryDashboard";
import { getDashboardSummary } from "#/lib/dashboard-summary";
import { getInvitationContentForDashboard } from "#/lib/invitation-content";

function daysUntil(dateOnly: string): number | null {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOnly);
	if (!match) return null;

	const target = Date.UTC(
		Number(match[1]),
		Number(match[2]) - 1,
		Number(match[3]),
	);
	const now = new Date();
	const today = Date.UTC(
		now.getUTCFullYear(),
		now.getUTCMonth(),
		now.getUTCDate(),
	);

	return Math.round((target - today) / 86_400_000);
}

export const Route = createFileRoute("/dashboard/")({
	loader: async () => {
		try {
			const [summary, content] = await Promise.all([
				getDashboardSummary(),
				getInvitationContentForDashboard().catch(() => null),
			]);
			const weddingDate = content?.ok ? content.content.cover.startDate : null;

			return {
				ok: true as const,
				summary,
				daysUntil: weddingDate ? daysUntil(weddingDate) : null,
			};
		} catch (error) {
			return {
				ok: false as const,
				error:
					error instanceof Error ? error.message : "Gagal memuat ringkasan.",
			};
		}
	},
	component: DashboardOverview,
});

function DashboardOverview() {
	const data = Route.useLoaderData();
	const { user } = Route.useRouteContext();

	if (!user) return null;

	if (!data.ok) {
		return (
			<div className="rounded-3xl border border-inv-accent/30 bg-inv-card px-5 py-4">
				<h1 className="font-display text-[20px]">Ringkasan</h1>
				<p className="mt-2 font-body text-[12px] leading-[1.7] text-inv-muted">
					{data.error}
				</p>
			</div>
		);
	}

	return (
		<SummaryDashboard
			summary={data.summary}
			daysUntil={data.daysUntil}
			email={user.email}
		/>
	);
}
