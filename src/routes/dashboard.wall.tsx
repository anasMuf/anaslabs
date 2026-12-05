import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Legacy alias: the photo wall now lives as a tab inside `/dashboard/konten`.
 * Kept so old bookmarks and shared links keep working.
 */
export const Route = createFileRoute("/dashboard/wall")({
	beforeLoad: () => {
		throw redirect({ to: "/dashboard/konten/wall", replace: true });
	},
});
