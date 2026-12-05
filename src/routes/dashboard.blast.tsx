import { createFileRoute, Outlet } from "@tanstack/react-router";
import {
	ChartLine,
	FileText,
	Image,
	RotateCcw,
	Send,
	Settings,
} from "lucide-react";
import SectionTabs, {
	type SectionTabItem,
} from "#/components/dashboard/SectionTabs";

const TABS: SectionTabItem[] = [
	{ to: "/dashboard/blast/setup", label: "Setup nomor", icon: Settings },
	{ to: "/dashboard/blast/og", label: "Open Graph", icon: Image },
	{ to: "/dashboard/blast/template", label: "Template", icon: FileText },
	{ to: "/dashboard/blast/kirim", label: "Kirim", icon: Send },
	{ to: "/dashboard/blast/tracking", label: "Tracking", icon: ChartLine },
	{ to: "/dashboard/blast/reset", label: "Reset", icon: RotateCcw },
];

export const Route = createFileRoute("/dashboard/blast")({
	head: () => ({
		meta: [{ title: "Blast WhatsApp — Dashboard Undangan" }],
	}),
	component: BlastLayout,
});

function BlastLayout() {
	return (
		<div className="flex flex-col gap-4">
			<SectionTabs ariaLabel="Navigasi blast" items={TABS} />

			<div className="flex flex-col gap-5">
				<div>
					<h1 className="font-display text-[26px] leading-tight">
						Blast WhatsApp
					</h1>
					<p className="mt-1 font-body text-[12px] leading-[1.7] text-inv-muted">
						Kelola dua nomor Wablas, susun pesan, lalu kirim undangan ke tamu
						digital satu per satu atau massal.
					</p>
				</div>

				<Outlet />
			</div>
		</div>
	);
}
