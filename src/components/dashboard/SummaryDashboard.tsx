import { Link } from "@tanstack/react-router";
import {
	Images,
	type LucideIcon,
	Mail,
	PenLine,
	Send,
	Smartphone,
	Users,
} from "lucide-react";
import type { DashboardSummary } from "#/lib/dashboard-summary";
import { GUEST_SOURCE_LABELS } from "#/lib/guest-import";

const C = {
	accent: "var(--color-inv-accent)",
	rule: "var(--color-inv-rule)",
	muted: "var(--color-inv-muted)",
	failed: "#b45309",
};

function pct(value: number, total: number): number {
	if (total <= 0) return 0;
	return Math.min(100, Math.round((value / total) * 100));
}

function countdownText(days: number | null): string {
	if (days === null) return "Tanggal acara belum diatur";
	if (days > 1) return `${days} hari lagi menuju hari H`;
	if (days === 1) return "Besok hari H!";
	if (days === 0) return "Hari ini hari H!";
	return "Selamat menempuh hidup baru";
}

function StatCard({
	label,
	value,
	hint,
	icon: Icon,
}: {
	label: string;
	value: number | string;
	hint: string;
	icon: LucideIcon;
}) {
	return (
		<div className="rounded-2xl border border-inv-rule bg-inv-card px-4 py-3.5">
			<div className="flex items-center justify-between gap-2">
				<span className="font-body text-[9.5px] font-semibold uppercase tracking-[0.14em] text-inv-muted">
					{label}
				</span>
				<Icon
					className="h-4 w-4 shrink-0 text-inv-accent/70"
					aria-hidden="true"
				/>
			</div>
			<p className="mt-1.5 font-display text-[26px] leading-none">
				{typeof value === "number" ? value.toLocaleString("id-ID") : value}
			</p>
			<p className="mt-1 font-body text-[10.5px] leading-normal text-inv-muted">
				{hint}
			</p>
		</div>
	);
}

function Meter({
	label,
	value,
	total,
}: {
	label: string;
	value: number;
	total: number;
}) {
	const p = pct(value, total);
	return (
		<div>
			<div className="flex items-baseline justify-between gap-2">
				<span className="font-body text-[11px] text-inv-ink">{label}</span>
				<span className="font-body text-[10.5px] text-inv-muted">
					{value.toLocaleString("id-ID")} · {p}%
				</span>
			</div>
			<div className="mt-1.5 h-2 overflow-hidden rounded-full bg-inv-rule/35">
				<div
					className="h-full rounded-full bg-inv-accent"
					style={{ width: `${p}%` }}
				/>
			</div>
		</div>
	);
}

function Donut({
	segments,
	total,
	centerValue,
	centerLabel,
}: {
	segments: { label: string; value: number; color: string }[];
	total: number;
	centerValue: string;
	centerLabel: string;
}) {
	let acc = 0;
	const stops =
		total > 0
			? segments
					.map((segment) => {
						const start = (acc / total) * 100;
						acc += segment.value;
						const end = (acc / total) * 100;
						return `${segment.color} ${start}% ${end}%`;
					})
					.join(", ")
			: `${C.rule} 0% 100%`;

	return (
		<div className="flex flex-col items-center gap-3 sm:flex-row sm:gap-4">
			<div
				className="relative h-28 w-28 shrink-0 rounded-full"
				style={{ background: `conic-gradient(${stops})` }}
				aria-hidden="true"
			>
				<div className="absolute inset-[20%] flex flex-col items-center justify-center rounded-full bg-inv-card">
					<span className="font-display text-[18px] leading-none">
						{centerValue}
					</span>
					<span className="mt-1 font-body text-[8.5px] uppercase tracking-[0.12em] text-inv-muted">
						{centerLabel}
					</span>
				</div>
			</div>
			<ul className="flex w-full min-w-0 flex-col gap-1.5 sm:flex-1">
				{segments.map((segment) => (
					<li
						key={segment.label}
						className="flex items-center justify-between gap-2"
					>
						<span className="flex min-w-0 items-center gap-2">
							<span
								className="h-2.5 w-2.5 shrink-0 rounded-full"
								style={{ background: segment.color }}
								aria-hidden="true"
							/>
							<span className="truncate font-body text-[11px] text-inv-ink">
								{segment.label}
							</span>
						</span>
						<span className="shrink-0 font-body text-[11px] font-semibold text-inv-ink">
							{segment.value.toLocaleString("id-ID")}
						</span>
					</li>
				))}
			</ul>
		</div>
	);
}

function Card({
	title,
	description,
	children,
}: {
	title: string;
	description?: string;
	children: React.ReactNode;
}) {
	return (
		<div className="rounded-3xl border border-inv-rule bg-inv-card px-4 py-4">
			<p className="font-display text-[16px] leading-tight">{title}</p>
			{description ? (
				<p className="mt-0.5 font-body text-[10.5px] leading-[1.6] text-inv-muted">
					{description}
				</p>
			) : null}
			<div className="mt-3">{children}</div>
		</div>
	);
}

const SHORTCUTS = [
	{
		to: "/dashboard/konten",
		icon: PenLine,
		title: "Konten Undangan",
		description: "Editor, photobooth, dan photo wall.",
	},
	{
		to: "/dashboard/tamu",
		icon: Users,
		title: "Daftar Tamu",
		description: "Cari tamu, kirim link, dan impor dari sheet.",
	},
	{
		to: "/dashboard/blast",
		icon: Send,
		title: "Blast WhatsApp",
		description: "Kirim undangan massal dan pantau status.",
	},
] as const;

export default function SummaryDashboard({
	summary,
	daysUntil,
	email,
}: {
	summary: DashboardSummary;
	daysUntil: number | null;
	email: string;
}) {
	const { guests, wall, blast } = summary;
	const sendRate = pct(guests.sent, guests.total);
	const openRate = pct(guests.opened, guests.digital);
	const blastTotal = blast.sent + blast.failed + blast.queued + blast.sending;
	const pending = blast.queued + blast.sending;

	return (
		<div className="flex flex-col gap-5">
			<header>
				<p className="font-body text-[10px] font-semibold uppercase tracking-[0.18em] text-inv-accent">
					{countdownText(daysUntil)}
				</p>
				<h1 className="mt-1 font-display text-[26px] leading-tight">
					Ringkasan Undangan
				</h1>
				<p className="mt-1 font-body text-[12px] leading-[1.7] text-inv-muted">
					Masuk sebagai {email}.
				</p>
			</header>

			<section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
				<StatCard
					label="Total tamu"
					value={guests.total}
					hint={
						guests.archived > 0 ? `${guests.archived} diarsipkan` : "tamu aktif"
					}
					icon={Users}
				/>
				<StatCard
					label="Digital"
					value={guests.digital}
					hint={`${guests.fisik} undangan fisik`}
					icon={Smartphone}
				/>
				<StatCard
					label="Terkirim"
					value={guests.sent}
					hint={`${sendRate}% dari total`}
					icon={Send}
				/>
				<StatCard
					label="Sudah buka"
					value={guests.opened}
					hint={`open rate ${openRate}% dari digital`}
					icon={Mail}
				/>
				<StatCard
					label="Photo wall"
					value={wall.total}
					hint="kartu terbit"
					icon={Images}
				/>
				<StatCard
					label="Blast terkirim"
					value={blast.sent}
					hint={`${blast.failed} gagal · ${pending} antre`}
					icon={Send}
				/>
			</section>

			<section className="grid gap-4 lg:grid-cols-2">
				<Card
					title="Perjalanan tamu"
					description="Dari total tamu sampai undangan dibuka."
				>
					<div className="flex flex-col gap-3">
						<Meter
							label="Total tamu"
							value={guests.total}
							total={guests.total}
						/>
						<Meter label="Terkirim" value={guests.sent} total={guests.total} />
						<Meter
							label="Dibuka (digital)"
							value={guests.opened}
							total={guests.digital}
						/>
					</div>
				</Card>

				<Card
					title="Komposisi undangan"
					description="Digital dikirim lewat WhatsApp, fisik dicetak."
				>
					<Donut
						total={guests.total}
						centerValue={guests.total.toLocaleString("id-ID")}
						centerLabel="tamu"
						segments={[
							{ label: "Digital", value: guests.digital, color: C.accent },
							{ label: "Fisik", value: guests.fisik, color: C.rule },
						]}
					/>
				</Card>
			</section>

			<section className="grid gap-4 lg:grid-cols-2">
				<Card
					title="Status blast WhatsApp"
					description="Hasil pengiriman pesan undangan digital."
				>
					<Donut
						total={blastTotal}
						centerValue={
							blastTotal > 0 ? blastTotal.toLocaleString("id-ID") : "—"
						}
						centerLabel="pesan"
						segments={[
							{ label: "Terkirim", value: blast.sent, color: C.accent },
							{ label: "Gagal", value: blast.failed, color: C.failed },
							{ label: "Antre", value: blast.queued, color: C.muted },
							{ label: "Mengirim", value: blast.sending, color: C.rule },
						]}
					/>
				</Card>

				<Card
					title="Per sisi"
					description="Progres undangan dari daftar Anas dan Mila."
				>
					<div className="grid gap-3 sm:grid-cols-2">
						{(["anas", "mila"] as const).map((key) => {
							const side = guests.bySource[key];
							return (
								<div
									key={key}
									className="rounded-2xl border border-inv-rule bg-inv-bg/50 px-3.5 py-3"
								>
									<div className="flex items-baseline justify-between gap-2">
										<span className="font-body text-[12px] font-semibold text-inv-ink">
											{GUEST_SOURCE_LABELS[key]}
										</span>
										<span className="font-body text-[10px] text-inv-muted">
											{side.total} tamu
										</span>
									</div>
									<div className="mt-2 flex flex-col gap-2">
										<Meter
											label="Terkirim"
											value={side.sent}
											total={side.total}
										/>
										<Meter
											label="Dibuka"
											value={side.opened}
											total={side.digital}
										/>
									</div>
								</div>
							);
						})}
					</div>
				</Card>
			</section>

			<section className="grid gap-2 sm:grid-cols-3">
				{SHORTCUTS.map(({ to, icon: Icon, title, description }) => (
					<Link
						key={to}
						to={to}
						className="group flex items-center gap-3 rounded-2xl border border-inv-rule bg-inv-card px-4 py-3 transition-colors hover:bg-inv-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
					>
						<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-inv-accent/10 text-inv-accent">
							<Icon className="h-4 w-4" aria-hidden="true" />
						</span>
						<span className="min-w-0">
							<span className="block font-body text-[12px] font-semibold text-inv-ink">
								{title}
							</span>
							<span className="block truncate font-body text-[10px] text-inv-muted">
								{description}
							</span>
						</span>
					</Link>
				))}
			</section>
		</div>
	);
}
