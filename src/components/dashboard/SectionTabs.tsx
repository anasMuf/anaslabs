import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";

export interface SectionTabItem {
	to: string;
	label: string;
	icon: LucideIcon;
	/** Match the URL exactly, used for the first tab so it is not active on children. */
	exact?: boolean;
}

/**
 * URL-driven tabs that switch between sibling dashboard sections.
 *
 * Because each tab is a real route link, the active tab survives reloads, can be
 * bookmarked, and works with the browser back button. The row scrolls
 * horizontally on narrow screens instead of clipping labels.
 */
export default function SectionTabs({
	items,
	ariaLabel,
}: {
	items: SectionTabItem[];
	ariaLabel: string;
}) {
	return (
		<nav
			aria-label={ariaLabel}
			className="no-scrollbar flex gap-1 overflow-x-auto rounded-full border border-inv-rule bg-inv-card p-1"
		>
			{items.map(({ to, label, icon: Icon, exact }) => (
				<Link
					key={to}
					to={to}
					activeOptions={exact ? { exact: true } : undefined}
					className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 font-body text-[11.5px] text-inv-muted transition-colors hover:bg-inv-ink/5 hover:text-inv-ink data-[status=active]:bg-inv-accent data-[status=active]:font-semibold data-[status=active]:text-inv-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
				>
					<Icon
						className="h-4 w-4 shrink-0"
						aria-hidden="true"
						strokeWidth={1.8}
					/>
					<span>{label}</span>
				</Link>
			))}
		</nav>
	);
}
