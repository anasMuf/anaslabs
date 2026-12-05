import { createFileRoute, Outlet } from "@tanstack/react-router";
import { List, Upload } from "lucide-react";
import SectionTabs, {
	type SectionTabItem,
} from "#/components/dashboard/SectionTabs";

const TABS: SectionTabItem[] = [
	{ to: "/dashboard/tamu", label: "Daftar Tamu", icon: List, exact: true },
	{ to: "/dashboard/tamu/impor", label: "Impor Tamu", icon: Upload },
];

export const Route = createFileRoute("/dashboard/tamu")({
	component: TamuLayout,
});

function TamuLayout() {
	return (
		<div className="flex flex-col gap-4">
			<SectionTabs ariaLabel="Bagian tamu undangan" items={TABS} />
			<Outlet />
		</div>
	);
}
