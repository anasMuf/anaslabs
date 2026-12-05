import {
	createFileRoute,
	Link,
	Outlet,
	redirect,
	useNavigate,
} from "@tanstack/react-router";
import {
	LayoutDashboard,
	LogOut,
	type LucideIcon,
	Menu,
	PenLine,
	Send,
	Users,
	X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { ToastProvider } from "#/components/invitation/ui/Toast";
import { getDashboardUser, signOutDashboard } from "#/lib/dashboard-auth";

const PUBLIC_PATHS = ["/dashboard/login", "/dashboard/auth"];

interface NavItem {
	to: string;
	label: string;
	icon: LucideIcon;
	exact?: boolean;
}

const NAV_ITEMS: NavItem[] = [
	{ to: "/dashboard", label: "Ringkasan", icon: LayoutDashboard, exact: true },
	{ to: "/dashboard/konten", label: "Konten Undangan", icon: PenLine },
	{ to: "/dashboard/tamu", label: "Daftar Tamu", icon: Users },
	{ to: "/dashboard/blast", label: "Blast WhatsApp", icon: Send },
];

export const Route = createFileRoute("/dashboard")({
	beforeLoad: async ({ location }) => {
		// Login and the magic-link callback must stay reachable without a session.
		if (PUBLIC_PATHS.includes(location.pathname)) return { user: null };

		const user = await getDashboardUser();
		if (!user) {
			throw redirect({ to: "/dashboard/login" });
		}

		return { user };
	},
	head: () => ({
		meta: [
			{ title: "Dashboard Undangan" },
			{ name: "robots", content: "noindex, nofollow" },
		],
	}),
	component: DashboardLayout,
});

function DashboardLayout() {
	const { user } = Route.useRouteContext();

	if (!user) {
		return (
			<ToastProvider>
				<main className="min-h-dvh bg-inv-bg font-body text-inv-ink">
					<Outlet />
				</main>
			</ToastProvider>
		);
	}

	return <DashboardShell email={user.email} />;
}

function DashboardShell({ email }: { email: string }) {
	const navigate = useNavigate();
	const [menuOpen, setMenuOpen] = useState(false);

	// Close the mobile drawer on Escape and keep the page from scrolling behind it.
	useEffect(() => {
		if (!menuOpen) return;

		const handleKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") setMenuOpen(false);
		};
		document.addEventListener("keydown", handleKey);
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";

		return () => {
			document.removeEventListener("keydown", handleKey);
			document.body.style.overflow = previousOverflow;
		};
	}, [menuOpen]);

	async function handleSignOut() {
		await signOutDashboard();
		await navigate({ to: "/dashboard/login", replace: true });
	}

	const closeMenu = () => setMenuOpen(false);

	return (
		<ToastProvider>
			<div className="min-h-dvh bg-inv-bg font-body text-inv-ink lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
				{/* Desktop sidebar */}
				<aside className="hidden border-r border-inv-rule bg-inv-card/60 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:px-4 lg:py-5">
					<Brand />
					<div className="mt-6 flex-1 overflow-y-auto">
						<NavList />
					</div>
					<ProfileFooter email={email} onSignOut={handleSignOut} />
				</aside>

				<main className="min-w-0">
					{/* Mobile top bar */}
					<header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-inv-rule bg-inv-bg/95 px-4 py-3 backdrop-blur lg:hidden">
						<Brand />
						<button
							type="button"
							onClick={() => setMenuOpen(true)}
							aria-label="Buka menu navigasi"
							aria-expanded={menuOpen}
							aria-controls="dashboard-mobile-menu"
							className="grid h-9 w-9 place-items-center rounded-full border border-inv-rule text-inv-ink transition-colors hover:bg-inv-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
						>
							<Menu className="h-4.5 w-4.5" aria-hidden="true" />
						</button>
					</header>

					<div className="w-full px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
						<Outlet />
					</div>
				</main>

				{/* Mobile slide-over drawer */}
				{menuOpen ? (
					<div className="fixed inset-0 z-50 lg:hidden" role="presentation">
						<button
							type="button"
							tabIndex={-1}
							aria-label="Tutup menu navigasi"
							onClick={closeMenu}
							className="absolute inset-0 bg-inv-ink/40 backdrop-blur-sm"
						/>
						<div
							id="dashboard-mobile-menu"
							role="dialog"
							aria-modal="true"
							aria-label="Navigasi dashboard"
							className="absolute inset-y-0 left-0 flex w-[min(84vw,20rem)] flex-col border-r border-inv-rule bg-inv-card px-4 py-5 shadow-[0_20px_60px_-20px_rgba(52,54,46,0.45)]"
						>
							<div className="flex items-center justify-between gap-3">
								<Brand />
								<button
									type="button"
									onClick={closeMenu}
									aria-label="Tutup menu navigasi"
									className="grid h-9 w-9 place-items-center rounded-full border border-inv-rule text-inv-ink transition-colors hover:bg-inv-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
								>
									<X className="h-4.5 w-4.5" aria-hidden="true" />
								</button>
							</div>
							<div className="mt-6 flex-1 overflow-y-auto">
								<NavList onNavigate={closeMenu} />
							</div>
							<ProfileFooter email={email} onSignOut={handleSignOut} />
						</div>
					</div>
				) : null}
			</div>
		</ToastProvider>
	);
}

function Brand() {
	return (
		<Link
			to="/dashboard"
			className="block shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
		>
			<span className="block font-display text-[17px] leading-tight">
				Undangan<span className="text-inv-accent">.</span>
			</span>
			<span className="mt-0.5 block font-body text-[9.5px] font-semibold tracking-[0.2em] text-inv-muted">
				DASHBOARD
			</span>
		</Link>
	);
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
	return (
		<nav aria-label="Navigasi dashboard" className="flex flex-col gap-1">
			{NAV_ITEMS.map(({ to, label, icon: Icon, exact }) => (
				<Link
					key={to}
					to={to}
					activeOptions={exact ? { exact: true } : undefined}
					onClick={onNavigate}
					className="group flex items-center gap-3 rounded-2xl px-3.5 py-2.5 font-body text-[12.5px] text-inv-muted transition-colors hover:bg-inv-ink/5 hover:text-inv-ink data-[status=active]:bg-inv-accent/10 data-[status=active]:font-semibold data-[status=active]:text-inv-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
				>
					<Icon
						className="h-4.5 w-4.5 shrink-0"
						aria-hidden="true"
						strokeWidth={1.7}
					/>
					<span className="truncate">{label}</span>
				</Link>
			))}
		</nav>
	);
}

function ProfileFooter({
	email,
	onSignOut,
}: {
	email: string;
	onSignOut: () => void;
}) {
	return (
		<div className="mt-4 border-t border-inv-rule pt-4">
			<p
				className="truncate font-body text-[10.5px] text-inv-muted"
				title={email}
			>
				{email}
			</p>
			<button
				type="button"
				onClick={() => void onSignOut()}
				className="mt-2 flex w-full items-center justify-center gap-2 rounded-full border border-inv-ink/25 px-4 py-2 font-body text-[11px] text-inv-ink transition-colors hover:bg-inv-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
			>
				<LogOut className="h-3.75 w-3.75" aria-hidden="true" />
				Keluar
			</button>
		</div>
	);
}
