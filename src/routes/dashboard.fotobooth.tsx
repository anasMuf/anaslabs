import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Legacy alias: the page and its route now live at
 * `/dashboard/konten/photobooth`. Kept so old bookmarks and shared links work.
 */
export const Route = createFileRoute("/dashboard/fotobooth")({
	beforeLoad: () => {
		throw redirect({ to: "/dashboard/konten/photobooth", replace: true });
	},
});
