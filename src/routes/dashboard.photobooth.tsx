import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Legacy alias: photobooth now lives as a tab inside `/dashboard/konten`.
 * Kept so old bookmarks and shared links keep working.
 */
export const Route = createFileRoute("/dashboard/photobooth")({
	beforeLoad: () => {
		throw redirect({ to: "/dashboard/konten/photobooth", replace: true });
	},
});
