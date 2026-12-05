import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Camera, Images, PenLine } from "lucide-react";
import SectionTabs, {
	type SectionTabItem,
} from "#/components/dashboard/SectionTabs";

const TABS: SectionTabItem[] = [
	{ to: "/dashboard/konten", label: "Editor", icon: PenLine, exact: true },
	{
		to: "/dashboard/konten/photobooth",
		label: "Photobooth",
		icon: Camera,
	},
	{ to: "/dashboard/konten/wall", label: "Photo Wall", icon: Images },
];

export const Route = createFileRoute("/dashboard/konten")({
	component: KontenLayout,
});

function KontenLayout() {
	return (
		<div className="flex flex-col gap-4">
			<SectionTabs ariaLabel="Bagian konten undangan" items={TABS} />
			<Outlet />
		</div>
	);
}
