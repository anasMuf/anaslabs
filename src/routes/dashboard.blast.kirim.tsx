import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { MessagePreview } from "#/components/dashboard/blast/MessagePreview";
import { SearchableSelect } from "#/components/dashboard/SearchableSelect";
import Switch from "#/components/dashboard/Switch";
import { useToast } from "#/components/invitation/ui/Toast";
import { effectiveBlastChannel } from "#/lib/blast/attribution";
import { buildLinkPreview, resolveLinkVersion } from "#/lib/blast/link-preview";
import { getInvitationMeta } from "#/lib/blast/og";
import {
	getBlastAudience,
	getBlastStatus,
	queueBlast,
} from "#/lib/blast/queue";
import { sendSingleInvitation } from "#/lib/blast/send";
import {
	BLAST_SELECTION_MAX,
	type BlastAudiencePreview,
	type BlastStatusView,
} from "#/lib/blast/types";
import { processBlastQueueNow } from "#/lib/blast/worker-fn";
import {
	GUEST_SHEET_LABELS,
	GUEST_SHEETS,
	GUEST_SOURCE_LABELS,
	type GuestSheet,
	type GuestSource,
} from "#/lib/guest-import";
import {
	type DashboardGuest,
	getGuestFilterOptions,
	listGuestIds,
	listGuestsPage,
} from "#/lib/guests";

const GUEST_PICK_PAGE = 30;
/** Jeda sebelum audiens pilihan dihitung ulang setelah centang berubah. */
const SELECTION_DEBOUNCE = 300;
const QUERY_DEBOUNCE = 300;

export const Route = createFileRoute("/dashboard/blast/kirim")({
	loader: async () => {
		const [audience, status, guests, meta, filterOptions] = await Promise.all([
			getBlastAudience({ data: { onlyUnsent: true, source: "" } }),
			getBlastStatus(),
			listGuestsPage({
				data: { limit: GUEST_PICK_PAGE, offset: 0, delivery: "digital" },
			}),
			getInvitationMeta(),
			getGuestFilterOptions(),
		]);
		return {
			audience,
			status,
			guests: guests.rows,
			guestTotal: guests.total,
			filterOptions,
			linkPreview: buildLinkPreview(meta, resolveLinkVersion(meta.updatedAt)),
		};
	},
	component: BlastSendPage,
});

const SKIP_LABELS: Record<string, string> = {
	arsip: "arsip",
	fisik: "fisik",
	"tanpa-nomor": "tanpa nomor",
	"tanpa-kanal": "tanpa nomor pengirim",
	"sedang-antre": "sedang diantre",
	"sudah-terkirim": "sudah terkirim",
	"kanal-nonaktif": "kanal nonaktif",
};

type Busy =
	| "queue"
	| "process"
	| "refresh"
	| "pick-queue"
	| "select-all"
	| null;

interface PickFilters {
	source: GuestSheet | "all";
	group: string;
	address: string;
	query: string;
}

function formatTime(value: string | null): string {
	if (!value) return "—";
	return new Intl.DateTimeFormat("id-ID", {
		dateStyle: "medium",
		timeStyle: "short",
		timeZone: "Asia/Jakarta",
	}).format(new Date(value));
}

function SkipSummary({ preview }: { preview: BlastAudiencePreview | null }) {
	if (!preview) return null;
	const parts = Object.entries(preview.skippedCounts)
		.filter(([, count]) => count > 0)
		.map(([reason, count]) => `${count} ${SKIP_LABELS[reason] ?? reason}`);

	if (!parts.length) return null;
	return (
		<p className="mt-1 font-body text-[10.5px] leading-relaxed text-inv-muted">
			Dilewati: {parts.join(" · ")}
		</p>
	);
}

function guestHint(guest: DashboardGuest): string {
	const channel = effectiveBlastChannel(guest);
	return [
		channel ? GUEST_SOURCE_LABELS[channel] : GUEST_SHEET_LABELS[guest.source],
		guest.groupName,
		guest.address,
		guest.phone ?? "tanpa nomor",
	]
		.filter(Boolean)
		.join(" · ");
}

function BlastSendPage() {
	const initial = Route.useLoaderData();
	const linkPreview = initial.linkPreview;
	const toast = useToast();

	const [tab, setTab] = useState<"massal" | "pilihan">("massal");
	const [busy, setBusy] = useState<Busy>(null);

	// Tab massal
	const [onlyUnsent, setOnlyUnsent] = useState(true);
	const [source, setSource] = useState<GuestSource | "">("");
	const [audience, setAudience] = useState<BlastAudiencePreview>(
		initial.audience,
	);
	const [status, setStatus] = useState<BlastStatusView>(initial.status);
	const [confirming, setConfirming] = useState(false);

	// Tab pilih tamu
	const [pickFilters, setPickFilters] = useState<PickFilters>({
		source: "all",
		group: "",
		address: "",
		query: "",
	});
	const [pickGuests, setPickGuests] = useState<DashboardGuest[]>(
		initial.guests,
	);
	const [pickTotal, setPickTotal] = useState(initial.guestTotal);
	const [pickLoading, setPickLoading] = useState(false);
	const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
	const [selectedNames, setSelectedNames] = useState<Map<string, string>>(
		() => new Map(),
	);
	const [pickOnlyUnsent, setPickOnlyUnsent] = useState(true);
	const [selectionAudience, setSelectionAudience] =
		useState<BlastAudiencePreview | null>(null);
	const [previewGuestId, setPreviewGuestId] = useState("");
	const [preview, setPreview] = useState<string | null>(null);
	const [previewError, setPreviewError] = useState<string | null>(null);
	const [previewLoading, setPreviewLoading] = useState(false);
	const [pickConfirming, setPickConfirming] = useState(false);

	const queryMounted = useRef(false);

	// Pratinjau pesan mengikuti tamu yang dipilih di pemilih "Contohkan untuk…".
	useEffect(() => {
		if (!previewGuestId) {
			setPreview(null);
			setPreviewError(null);
			setPreviewLoading(false);
			return;
		}

		let cancelled = false;
		setPreviewLoading(true);
		void sendSingleInvitation({
			data: { guestId: previewGuestId, dryRun: true },
		})
			.then((result) => {
				if (cancelled) return;
				if (result.ok) {
					setPreview(result.message);
					setPreviewError(null);
				} else {
					setPreview(null);
					setPreviewError(result.error);
				}
			})
			.catch(() => {
				if (!cancelled) {
					setPreview(null);
					setPreviewError("Gagal membuat pratinjau.");
				}
			})
			.finally(() => {
				if (!cancelled) setPreviewLoading(false);
			});

		return () => {
			cancelled = true;
		};
	}, [previewGuestId]);

	// Target pratinjau harus selalu tamu yang masih terpilih.
	useEffect(() => {
		if (!selectedIds.size) {
			setPreviewGuestId("");
			return;
		}
		setPreviewGuestId((current) =>
			current && selectedIds.has(current)
				? current
				: ([...selectedIds][0] ?? ""),
		);
	}, [selectedIds]);

	// Hitung ulang kelayakan pilihan (debounce) agar tidak memanggil server tiap
	// klik centang.
	useEffect(() => {
		if (!selectedIds.size) {
			setSelectionAudience(null);
			return;
		}

		let cancelled = false;
		const timer = setTimeout(() => {
			void getBlastAudience({
				data: {
					onlyUnsent: pickOnlyUnsent,
					source: "",
					guestIds: [...selectedIds],
				},
			})
				.then((next) => {
					if (!cancelled) setSelectionAudience(next);
				})
				.catch(() => {
					if (!cancelled) setSelectionAudience(null);
				});
		}, SELECTION_DEBOUNCE);

		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	}, [pickOnlyUnsent, selectedIds]);

	// Pencarian di tab pilihan: debounce agar tidak memuat tiap ketukan.
	// biome-ignore lint/correctness/useExhaustiveDependencies: debounce sengaja direset hanya saat kata kunci berubah; loadPickPage memakai state terbaru.
	useEffect(() => {
		if (!queryMounted.current) {
			queryMounted.current = true;
			return;
		}
		const timer = setTimeout(() => {
			void loadPickPage(true);
		}, QUERY_DEBOUNCE);
		return () => clearTimeout(timer);
	}, [pickFilters.query]);

	async function refreshAudience(
		nextOnly: boolean,
		nextSource: GuestSource | "",
	) {
		setBusy("refresh");
		try {
			const [nextAudience, nextStatus] = await Promise.all([
				getBlastAudience({
					data: { onlyUnsent: nextOnly, source: nextSource },
				}),
				getBlastStatus(),
			]);
			setAudience(nextAudience);
			setStatus(nextStatus);
			setConfirming(false);
		} catch {
			toast({ message: "Gagal memuat audiens." });
		} finally {
			setBusy(null);
		}
	}

	async function handleQueue() {
		setBusy("queue");
		try {
			const result = await queueBlast({
				data: { onlyUnsent, source },
			});
			if (!result.ok) {
				toast({ message: result.error });
				return;
			}
			setConfirming(false);
			toast({
				tone: "success",
				message: `Antrian dibuat: ${result.total} pesan (Anas ${result.counts.anas}, Mila ${result.counts.mila}).`,
			});
			const [nextStatus, nextAudience] = await Promise.all([
				getBlastStatus(),
				getBlastAudience({ data: { onlyUnsent, source } }),
			]);
			setStatus(nextStatus);
			setAudience(nextAudience);
		} catch {
			toast({ message: "Gagal membuat antrian." });
		} finally {
			setBusy(null);
		}
	}

	async function handleProcess() {
		setBusy("process");
		try {
			const result = await processBlastQueueNow();
			if (!result.ok) {
				toast({ message: result.error });
				return;
			}
			toast({
				tone: "success",
				message: `Worker: ${result.report.sent} terkirim, ${result.report.failed} gagal, ${result.report.requeued} diulang.`,
			});
			const [nextStatus, nextAudience] = await Promise.all([
				getBlastStatus(),
				getBlastAudience({ data: { onlyUnsent, source } }),
			]);
			setStatus(nextStatus);
			setAudience(nextAudience);
			if (selectedIds.size) {
				const nextSelection = await getBlastAudience({
					data: {
						onlyUnsent: pickOnlyUnsent,
						source: "",
						guestIds: [...selectedIds],
					},
				});
				setSelectionAudience(nextSelection);
			}
		} catch {
			toast({ message: "Worker gagal berjalan." });
		} finally {
			setBusy(null);
		}
	}

	async function loadPickPage(
		reset: boolean,
		filters: PickFilters = pickFilters,
	) {
		setPickLoading(true);
		try {
			const page = await listGuestsPage({
				data: {
					limit: GUEST_PICK_PAGE,
					offset: reset ? 0 : pickGuests.length,
					query: filters.query,
					delivery: "digital",
					source: filters.source === "all" ? "" : filters.source,
					group: filters.group,
					address: filters.address,
				},
			});
			setPickGuests((current) =>
				reset ? page.rows : [...current, ...page.rows],
			);
			setPickTotal(page.total);
		} catch {
			toast({ message: "Gagal memuat daftar tamu." });
		} finally {
			setPickLoading(false);
		}
	}

	function updateFilters(patch: Partial<PickFilters>) {
		const next: PickFilters = { ...pickFilters, ...patch };
		// Grup dan alamat bergantung pada sumber, jadi direset saat sumber ganti.
		if (patch.source !== undefined && patch.source !== pickFilters.source) {
			next.group = "";
			next.address = "";
		}
		setPickFilters(next);
		if (patch.query === undefined) void loadPickPage(true, next);
	}

	function toggleGuest(guest: DashboardGuest) {
		const checked = selectedIds.has(guest.id);
		setSelectedIds((current) => {
			const next = new Set(current);
			if (checked) next.delete(guest.id);
			else next.add(guest.id);
			return next;
		});
		setSelectedNames((current) => {
			const next = new Map(current);
			if (checked) next.delete(guest.id);
			else next.set(guest.id, guest.name);
			return next;
		});
	}

	function clearSelection() {
		setSelectedIds(new Set());
		setSelectedNames(new Map());
		setPickConfirming(false);
	}

	async function handleSelectAll() {
		setBusy("select-all");
		try {
			const result = await listGuestIds({
				data: {
					query: pickFilters.query,
					delivery: "digital",
					source: pickFilters.source === "all" ? "" : pickFilters.source,
					group: pickFilters.group,
					address: pickFilters.address,
				},
			});
			setSelectedIds((current) => {
				const next = new Set(current);
				for (const guest of result.guests) next.add(guest.id);
				return next;
			});
			setSelectedNames((current) => {
				const next = new Map(current);
				for (const guest of result.guests) next.set(guest.id, guest.name);
				return next;
			});
			if (result.total > result.guests.length) {
				toast({
					message: `Hanya ${result.guests.length} tamu pertama yang dipilih (batas ${BLAST_SELECTION_MAX}).`,
				});
			} else {
				toast({
					tone: "success",
					message: `${result.guests.length} tamu ditambahkan ke pilihan.`,
				});
			}
		} catch {
			toast({ message: "Gagal memilih semua tamu." });
		} finally {
			setBusy(null);
		}
	}

	async function handleQueueSelection() {
		if (!selectedIds.size) return;
		setBusy("pick-queue");
		try {
			const result = await queueBlast({
				data: {
					onlyUnsent: pickOnlyUnsent,
					source: "",
					guestIds: [...selectedIds],
				},
			});
			if (!result.ok) {
				toast({ message: result.error });
				return;
			}
			setPickConfirming(false);
			toast({
				tone: "success",
				message: `Antrian dibuat: ${result.total} pesan (Anas ${result.counts.anas}, Mila ${result.counts.mila}).`,
			});
			clearSelection();
			setSelectionAudience(null);
			setStatus(await getBlastStatus());
			void loadPickPage(true);
		} catch {
			toast({ message: "Gagal membuat antrian." });
		} finally {
			setBusy(null);
		}
	}

	const filterSet =
		initial.filterOptions[
			pickFilters.source === "all" ? "all" : pickFilters.source
		];
	const groupOptions = [
		{ value: "", label: "Semua grup" },
		...filterSet.groups.map((group) => ({ value: group, label: group })),
	];
	const addressOptions = [
		{ value: "", label: "Semua alamat" },
		...filterSet.addresses.map((address) => ({
			value: address,
			label: address,
		})),
	];
	const selectedOptions = [...selectedIds].map((id) => ({
		value: id,
		label: selectedNames.get(id) ?? "Tamu",
	}));
	const previewGuest = previewGuestId
		? (selectedNames.get(previewGuestId) ?? "Tamu")
		: "Tamu";
	const readyCount = selectionAudience?.total ?? 0;
	const pillClass =
		"rounded-full border px-3.5 py-1.5 font-body text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent disabled:opacity-50";

	return (
		<div className="flex flex-col gap-4">
			<div
				role="tablist"
				aria-label="Mode pengiriman"
				className="flex gap-1 rounded-full border border-inv-rule bg-inv-card p-1"
			>
				{(["massal", "pilihan"] as const).map((value) => (
					<button
						key={value}
						type="button"
						role="tab"
						aria-selected={tab === value}
						onClick={() => setTab(value)}
						className={`flex-1 rounded-full px-4 py-2 font-body text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent ${
							tab === value
								? "bg-inv-accent text-inv-bg"
								: "text-inv-ink hover:bg-inv-ink/5"
						}`}
					>
						{value === "massal" ? "Massal" : "Pilih tamu"}
					</button>
				))}
			</div>

			{audience.channelError ? (
				<p className="rounded-2xl border border-inv-accent/40 bg-inv-accent/5 px-4 py-3 font-body text-[11px] leading-relaxed text-inv-ink">
					{audience.channelError}
				</p>
			) : null}

			{tab === "massal" ? (
				<section className="rounded-3xl border border-inv-rule bg-inv-card px-5 py-4">
					<p className="font-body text-[10px] font-semibold tracking-[0.16em] text-inv-accent">
						KIRIM MASSAL
					</p>

					<div className="mt-3 flex flex-wrap items-center gap-2">
						<button
							type="button"
							onClick={() => {
								setSource("");
								void refreshAudience(onlyUnsent, "");
							}}
							className={`${pillClass} ${
								source === ""
									? "border-inv-accent bg-inv-accent text-inv-bg"
									: "border-inv-rule text-inv-ink hover:bg-inv-ink/5"
							}`}
						>
							Semua nomor
						</button>
						{(["anas", "mila"] as const).map((option) => (
							<button
								key={option}
								type="button"
								onClick={() => {
									setSource(option);
									void refreshAudience(onlyUnsent, option);
								}}
								className={`${pillClass} ${
									source === option
										? "border-inv-accent bg-inv-accent text-inv-bg"
										: "border-inv-rule text-inv-ink hover:bg-inv-ink/5"
								}`}
							>
								{GUEST_SOURCE_LABELS[option]}
							</button>
						))}
						<div className="ml-auto flex items-center gap-2 font-body text-[11px] text-inv-muted">
							<span>Hanya yang belum terkirim</span>
							<Switch
								checked={onlyUnsent}
								label="Hanya yang belum terkirim"
								onChange={(next) => {
									setOnlyUnsent(next);
									void refreshAudience(next, source);
								}}
							/>
						</div>
					</div>

					<div className="mt-3 grid gap-2 font-body text-[11px] text-inv-muted sm:grid-cols-3">
						<p>
							Penerima:{" "}
							<strong className="font-semibold text-inv-ink">
								{audience.total}
							</strong>
						</p>
						<p>Anas: {audience.counts.anas}</p>
						<p>Mila: {audience.counts.mila}</p>
					</div>

					<SkipSummary preview={audience} />

					{audience.sampleNames.length ? (
						<p className="mt-1 font-body text-[10.5px] leading-relaxed text-inv-muted">
							Contoh: {audience.sampleNames.join(", ")}
							{audience.total > audience.sampleNames.length ? ", …" : ""}
						</p>
					) : null}

					<div className="mt-3 flex flex-wrap gap-2">
						{confirming ? (
							<>
								<button
									type="button"
									onClick={() => void handleQueue()}
									disabled={busy !== null}
									className="rounded-full bg-inv-accent px-4 py-2.5 font-body text-[11px] font-semibold text-inv-bg transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
								>
									{busy === "queue"
										? "Mengantrikan…"
										: `Ya, antrikan ${audience.total} pesan`}
								</button>
								<button
									type="button"
									onClick={() => setConfirming(false)}
									disabled={busy !== null}
									className="rounded-full border border-inv-ink/25 px-4 py-2.5 font-body text-[11px] text-inv-ink transition-colors hover:bg-inv-ink/5 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
								>
									Batal
								</button>
							</>
						) : (
							<button
								type="button"
								onClick={() => setConfirming(true)}
								disabled={busy !== null || audience.total === 0}
								className="rounded-full bg-inv-accent px-4 py-2.5 font-body text-[11px] font-semibold text-inv-bg transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
							>
								Antrikan {audience.total} pesan
							</button>
						)}
						<button
							type="button"
							onClick={() => void handleProcess()}
							disabled={busy !== null}
							className="rounded-full border border-inv-ink/25 px-4 py-2.5 font-body text-[11px] text-inv-ink transition-colors hover:bg-inv-ink/5 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
						>
							{busy === "process" ? "Memproses…" : "Proses sekarang"}
						</button>
					</div>

					{confirming ? (
						<p className="mt-2 font-body text-[10.5px] leading-relaxed text-inv-muted">
							Antrian dibuat tanpa mengirim langsung. Worker/cron akan mengirim
							bertahap; Anda juga bisa menekan "Proses sekarang".
						</p>
					) : null}
				</section>
			) : (
				<section className="rounded-3xl border border-inv-rule bg-inv-card px-5 py-4">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<p className="font-body text-[10px] font-semibold tracking-[0.16em] text-inv-accent">
							PILIH TAMU
						</p>
						<p className="font-body text-[10.5px] text-inv-muted">
							{selectedIds.size} dipilih
						</p>
					</div>

					<div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
						<SearchableSelect
							ariaLabel="Sumber tamu"
							value={pickFilters.source}
							options={[
								{ value: "all", label: "Semua sumber" },
								...GUEST_SHEETS.map((sheet) => ({
									value: sheet,
									label: GUEST_SHEET_LABELS[sheet],
								})),
							]}
							onChange={(next) =>
								updateFilters({
									source:
										next === "anas" || next === "mila" || next === "netral"
											? next
											: "all",
								})
							}
						/>
						<SearchableSelect
							ariaLabel="Grup tamu"
							value={pickFilters.group}
							options={groupOptions}
							placeholder="Semua grup"
							onChange={(next) => updateFilters({ group: next })}
						/>
						<SearchableSelect
							ariaLabel="Alamat tamu"
							value={pickFilters.address}
							options={addressOptions}
							placeholder="Semua alamat"
							onChange={(next) => updateFilters({ address: next })}
						/>
						<input
							type="search"
							value={pickFilters.query}
							onChange={(event) =>
								setPickFilters((current) => ({
									...current,
									query: event.target.value,
								}))
							}
							placeholder="Cari nama/nomor…"
							aria-label="Cari tamu"
							className="w-full rounded-2xl border border-inv-rule bg-inv-bg px-3 py-2 font-body text-[11px] text-inv-ink placeholder:text-inv-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
						/>
					</div>

					<div className="mt-3 flex flex-wrap items-center gap-2">
						<button
							type="button"
							onClick={() => void handleSelectAll()}
							disabled={busy !== null || pickTotal === 0}
							className="rounded-full border border-inv-rule px-3 py-2 font-body text-[10.5px] text-inv-ink transition-colors hover:bg-inv-ink/5 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
						>
							{busy === "select-all"
								? "Memilih…"
								: `Pilih semua ${pickTotal} hasil filter`}
						</button>
						<button
							type="button"
							onClick={clearSelection}
							disabled={selectedIds.size === 0}
							className="rounded-full border border-inv-rule px-3 py-2 font-body text-[10.5px] text-inv-muted transition-colors hover:bg-inv-ink/5 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
						>
							Kosongkan pilihan
						</button>
					</div>

					<ul className="mt-3 flex max-h-96 flex-col gap-1 overflow-y-auto overscroll-contain pr-1">
						{pickGuests.map((guest) => {
							const checked = selectedIds.has(guest.id);
							return (
								<li key={guest.id}>
									<label
										className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border px-3 py-2 transition-colors ${
											checked
												? "border-inv-accent/60 bg-inv-accent/5"
												: "border-transparent hover:bg-inv-ink/[0.03]"
										}`}
									>
										<input
											type="checkbox"
											checked={checked}
											onChange={() => toggleGuest(guest)}
											className="mt-0.5 size-3.5 shrink-0 accent-inv-accent"
										/>
										<span className="min-w-0 flex-1">
											<span className="flex items-center gap-2">
												<span className="min-w-0 truncate font-body text-[11px] text-inv-ink">
													{guest.name}
												</span>
												{guest.sent ? (
													<span className="shrink-0 rounded-full border border-inv-rule px-2 py-0.5 font-body text-[9px] uppercase tracking-[0.08em] text-inv-muted">
														terkirim
													</span>
												) : null}
											</span>
											<span className="mt-0.5 block truncate font-body text-[10px] text-inv-muted">
												{guestHint(guest)}
											</span>
										</span>
									</label>
								</li>
							);
						})}
					</ul>

					{pickLoading ? (
						<p className="mt-2 font-body text-[10.5px] text-inv-muted">
							Memuat tamu…
						</p>
					) : !pickGuests.length ? (
						<p className="mt-2 font-body text-[10.5px] text-inv-muted">
							Tidak ada tamu digital yang cocok dengan filter ini.
						</p>
					) : null}

					{pickGuests.length < pickTotal ? (
						<button
							type="button"
							onClick={() => void loadPickPage(false)}
							disabled={pickLoading}
							className="mt-2 w-full rounded-2xl border border-inv-rule px-3 py-2 font-body text-[10.5px] text-inv-muted transition-colors hover:bg-inv-ink/5 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
						>
							{pickLoading
								? "Memuat…"
								: `Muat lagi (${pickGuests.length}/${pickTotal})`}
						</button>
					) : null}

					<div className="mt-4 rounded-2xl border border-inv-rule bg-inv-bg px-4 py-3">
						<div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-body text-[11px] text-inv-muted">
							<span>
								<strong className="font-semibold text-inv-ink">
									{selectedIds.size}
								</strong>{" "}
								dipilih
							</span>
							<span aria-live="polite">
								Siap dikirim:{" "}
								<strong className="font-semibold text-inv-ink">
									{readyCount}
								</strong>
							</span>
							<div className="ml-auto flex items-center gap-2">
								<span>Hanya yang belum terkirim</span>
								<Switch
									checked={pickOnlyUnsent}
									label="Hanya yang belum terkirim (pilihan)"
									onChange={setPickOnlyUnsent}
								/>
							</div>
						</div>

						{selectedIds.size > 0 ? (
							<SkipSummary preview={selectionAudience} />
						) : null}

						{selectionAudience?.sampleNames.length ? (
							<p className="mt-1 font-body text-[10.5px] leading-relaxed text-inv-muted">
								Contoh: {selectionAudience.sampleNames.join(", ")}
								{selectionAudience.total > selectionAudience.sampleNames.length
									? ", …"
									: ""}
							</p>
						) : null}

						{selectedIds.size > 0 ? (
							<div className="mt-3 flex flex-wrap items-center gap-2">
								<SearchableSelect
									className="w-52"
									ariaLabel="Contohkan untuk"
									value={previewGuestId}
									options={selectedOptions}
									placeholder="Contohkan untuk…"
									onChange={setPreviewGuestId}
								/>
								<span className="font-body text-[10px] text-inv-muted">
									Pratinjau memakai data tamu ini; isi pesan tetap sama untuk
									semua.
								</span>
							</div>
						) : null}

						{preview ? (
							<div className="mt-3">
								<MessagePreview
									message={preview}
									label={previewGuest}
									linkPreview={linkPreview}
									linkPreviewFirst
								/>
							</div>
						) : previewLoading ? (
							<p className="mt-3 font-body text-[10.5px] text-inv-muted">
								Menyiapkan pratinjau…
							</p>
						) : previewError ? (
							<p className="mt-3 font-body text-[10.5px] leading-relaxed text-inv-accent">
								{previewError}
							</p>
						) : null}

						<div className="mt-3 flex flex-wrap gap-2">
							{pickConfirming ? (
								<>
									<button
										type="button"
										onClick={() => void handleQueueSelection()}
										disabled={busy !== null || readyCount === 0}
										className="rounded-full bg-inv-accent px-4 py-2.5 font-body text-[11px] font-semibold text-inv-bg transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
									>
										{busy === "pick-queue"
											? "Mengantrikan…"
											: `Ya, antrikan ${readyCount} pesan`}
									</button>
									<button
										type="button"
										onClick={() => setPickConfirming(false)}
										disabled={busy !== null}
										className="rounded-full border border-inv-ink/25 px-4 py-2.5 font-body text-[11px] text-inv-ink transition-colors hover:bg-inv-ink/5 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
									>
										Batal
									</button>
								</>
							) : (
								<button
									type="button"
									onClick={() => setPickConfirming(true)}
									disabled={
										busy !== null || selectedIds.size === 0 || readyCount === 0
									}
									className="rounded-full bg-inv-accent px-4 py-2.5 font-body text-[11px] font-semibold text-inv-bg transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
								>
									Antrikan {readyCount} pesan
								</button>
							)}
							<button
								type="button"
								onClick={() => void handleProcess()}
								disabled={busy !== null}
								className="rounded-full border border-inv-ink/25 px-4 py-2.5 font-body text-[11px] text-inv-ink transition-colors hover:bg-inv-ink/5 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
							>
								{busy === "process" ? "Memproses…" : "Proses sekarang"}
							</button>
						</div>

						{pickConfirming ? (
							<p className="mt-2 font-body text-[10.5px] leading-relaxed text-inv-muted">
								Antrian dibuat tanpa mengirim langsung; tamu yang tidak layak
								(terkirim/sedang antre/tanpa nomor) dilewati otomatis.
							</p>
						) : null}
					</div>
				</section>
			)}

			<section className="rounded-3xl border border-inv-rule bg-inv-card px-5 py-4">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<p className="font-body text-[10px] font-semibold tracking-[0.16em] text-inv-accent">
						STATUS ANTRIAN
					</p>
					<p className="font-body text-[10.5px] text-inv-muted">
						Menunggu: {status.queued} · Diproses: {status.sending}
					</p>
				</div>
				{status.batches.length ? (
					<ul className="mt-2 flex flex-col gap-1.5 font-body text-[11px] text-inv-muted">
						{status.batches.map((batch) => (
							<li key={batch.id} className="flex flex-wrap gap-x-3">
								<span className="text-inv-ink">
									{batch.mode === "pilihan"
										? "Pilihan tamu"
										: batch.source === "all"
											? "Semua nomor"
											: GUEST_SOURCE_LABELS[batch.source]}
								</span>
								<span>{formatTime(batch.createdAt)}</span>
								<span>
									{batch.sent}/{batch.total} terkirim
									{batch.failed ? ` · ${batch.failed} gagal` : ""}
								</span>
								<span className="uppercase tracking-[0.08em]">
									{batch.status}
								</span>
							</li>
						))}
					</ul>
				) : (
					<p className="mt-2 font-body text-[11px] text-inv-muted">
						Belum ada batch.
					</p>
				)}
			</section>
		</div>
	);
}
