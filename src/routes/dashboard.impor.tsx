import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Legacy alias: import now lives as a tab inside `/dashboard/tamu`.
 * Kept so old bookmarks and shared links keep working.
 */
export const Route = createFileRoute("/dashboard/impor")({
	beforeLoad: () => {
		throw redirect({ to: "/dashboard/tamu/impor", replace: true });
	},
});
