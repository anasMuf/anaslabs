import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import GuestCreateDialog from "#/components/dashboard/GuestCreateDialog";
import GuestDetailDialog from "#/components/dashboard/GuestDetailDialog";
import GuestEditDialog from "#/components/dashboard/GuestEditDialog";
import RowActionsMenu, {
	type RowActionItem,
} from "#/components/dashboard/RowActionsMenu";
import { SearchableSelect } from "#/components/dashboard/SearchableSelect";
import { useToast } from "#/components/invitation/ui/Toast";
import { DEFAULT_TEMPLATES } from "#/lib/blast/template";
import { listBlastTemplates } from "#/lib/blast/templates";
import { copyText } from "#/lib/clipboard";
import {
	GUEST_PAGE_SIZE,
	GUEST_SHEET_LABELS,
	GUEST_SOURCE_LABELS,
} from "#/lib/guest-import";
import { renderGuestMessage, type TemplateBodies } from "#/lib/guest-message";
import {
	type DashboardGuest,
	EMPTY_GUEST_FILTERS,
	type GuestFilterOptions,
	type GuestFilters,
	type GuestStats,
	getGuestFilterOptions,
	getGuestStats,
	listGuestsPage,
	setGuestSent,
} from "#/lib/guests";
import { SITE_URL } from "#/lib/site";

const EMPTY_STATS: GuestStats = {
	total: 0,
	digital: 0,
	fisik: 0,
	sent: 0,
	opened: 0,
	archived: 0,
};

const EMPTY_OPTIONS: GuestFilterOptions = {
	all: { groups: [], addresses: [] },
	anas: { groups: [], addresses: [] },
	mila: { groups: [], addresses: [] },
	netral: { groups: [], addresses: [] },
};

const EMPTY_TEMPLATES: TemplateBodies = { ...DEFAULT_TEMPLATES };

function FilterField({
	label,
	htmlFor,
	children,
}: {
	label: string;
	htmlFor: string;
	children: React.ReactNode;
}) {
	return (
		<div>
			<label
				htmlFor={htmlFor}
				className="font-body text-[9.5px] font-semibold tracking-[0.12em] text-inv-muted"
			>
				{label}
			</label>
			<div className="mt-1">{children}</div>
		</div>
	);
}

export const Route = createFileRoute("/dashboard/tamu/")({
	loader: async () => {
		// A missing migration must not blow up the page: show it as a notice so the
		// fix (run 0003 + 0004) is right in front of the user.
		try {
			const [initial, stats, options, templateList] = await Promise.all([
				listGuestsPage({ data: { offset: 0, limit: GUEST_PAGE_SIZE } }),
				getGuestStats(),
				getGuestFilterOptions(),
				listBlastTemplates(),
			]);
			const templates = Object.fromEntries(
				templateList.templates.map((template) => [
					template.source,
					template.body,
				]),
			) as TemplateBodies;
			return {
				initial,
				stats,
				options,
				templates,
				error: null as string | null,
			};
		} catch (error) {
			return {
				initial: { rows: [] as DashboardGuest[], total: 0 },
				stats: EMPTY_STATS,
				options: EMPTY_OPTIONS,
				templates: EMPTY_TEMPLATES,
				error:
					error instanceof Error ? error.message : "Gagal memuat daftar tamu.",
			};
		}
	},
	component: DashboardGuests,
});

function invitationUrl(slug: string) {
	return `${SITE_URL}/invitation/${slug}`;
}

function DashboardGuests() {
	const toast = useToast();
	const {
		initial,
		stats: initialStats,
		options: initialOptions,
		templates,
		error,
	} = Route.useLoaderData();

	const [rows, setRows] = useState<DashboardGuest[]>(initial.rows);
	const [total, setTotal] = useState(initial.total);
	const [stats, setStats] = useState<GuestStats>(initialStats);
	// Kept in state so a new group/address from create/edit shows up immediately
	// in the dropdowns and filters, without a full page reload.
	const [options, setOptions] = useState<GuestFilterOptions>(initialOptions);
	const [search, setSearch] = useState("");
	const [query, setQuery] = useState("");
	const [filters, setFilters] = useState<GuestFilters>(EMPTY_GUEST_FILTERS);
	const [loading, setLoading] = useState(false);
	const [failure, setFailure] = useState<string | null>(error);
	const [savingId, setSavingId] = useState<string | null>(null);
	const [editing, setEditing] = useState<DashboardGuest | null>(null);
	const [creating, setCreating] = useState(false);
	const [detail, setDetail] = useState<DashboardGuest | null>(null);
	const [filtersOpen, setFiltersOpen] = useState(false);
	const searchRef = useRef<HTMLDivElement | null>(null);
	const [searchHeight, setSearchHeight] = useState(0);

	// Keep the sticky table header directly below the sticky search bar.
	useEffect(() => {
		const el = searchRef.current;
		if (!el) return;
		const update = () => setSearchHeight(el.getBoundingClientRect().height);
		update();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(update);
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	const filtersActive = Object.values(filters).some(Boolean);
	const activeFilterCount = Object.values(filters).filter(Boolean).length;
	const activeOptions = options[filters.source || "all"];

	// Refs mirror state for the IntersectionObserver callback, which must not be
	// re-created on every render.
	const rowsRef = useRef(rows);
	rowsRef.current = rows;
	const totalRef = useRef(total);
	totalRef.current = total;
	const queryRef = useRef(query);
	queryRef.current = query;
	const filtersRef = useRef(filters);
	filtersRef.current = filters;
	const loadingRef = useRef(false);
	const requestRef = useRef(0);
	const sentinelRef = useRef<HTMLDivElement | null>(null);

	const fetchPage = useCallback(
		async (
			offset: number,
			term: string,
			activeFilters: GuestFilters,
			append: boolean,
		) => {
			loadingRef.current = true;
			setLoading(true);
			const requestId = requestRef.current + 1;
			requestRef.current = requestId;

			try {
				const page = await listGuestsPage({
					data: {
						offset,
						limit: GUEST_PAGE_SIZE,
						query: term,
						...activeFilters,
					},
				});
				if (requestId !== requestRef.current) return;
				setRows((current) => (append ? [...current, ...page.rows] : page.rows));
				setTotal(page.total);
				setFailure(null);
			} catch (caught) {
				if (requestId !== requestRef.current) return;
				setFailure(
					caught instanceof Error ? caught.message : "Gagal memuat tamu.",
				);
			} finally {
				if (requestId === requestRef.current) {
					loadingRef.current = false;
					setLoading(false);
				}
			}
		},
		[],
	);

	// Debounce the search field, then reload from the first page.
	useEffect(() => {
		const timer = setTimeout(() => setQuery(search.trim()), 300);
		return () => clearTimeout(timer);
	}, [search]);

	const firstQuery = useRef(true);
	useEffect(() => {
		if (firstQuery.current) {
			firstQuery.current = false;
			return;
		}
		void fetchPage(0, query, filters, false);
	}, [query, filters, fetchPage]);

	const hasMore = rows.length < total;
	const remaining = total - rows.length;

	const loadMore = useCallback(() => {
		if (loadingRef.current) return;
		if (rowsRef.current.length >= totalRef.current) return;
		void fetchPage(
			rowsRef.current.length,
			queryRef.current,
			filtersRef.current,
			true,
		);
	}, [fetchPage]);

	useEffect(() => {
		const node = sentinelRef.current;
		if (!node || typeof IntersectionObserver === "undefined") return;
		// `remaining` is read so the observer is re-created after each page: the
		// sentinel may still sit inside the viewport when the table is short.
		if (remaining <= 0) return;

		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) loadMore();
			},
			{ rootMargin: "400px 0px" },
		);
		observer.observe(node);
		return () => observer.disconnect();
	}, [loadMore, remaining]);

	async function toggleSent(guest: DashboardGuest) {
		const next = !guest.sent;
		setSavingId(guest.id);
		try {
			const result = await setGuestSent({
				data: { id: guest.id, sent: next },
			});
			if (!result.ok) {
				toast({ message: result.error ?? "Gagal menyimpan status." });
				return;
			}
			setRows((current) =>
				current.map((row) =>
					row.id === guest.id ? { ...row, sent: next } : row,
				),
			);
			setStats((current) => ({
				...current,
				sent: Math.max(0, current.sent + (next ? 1 : -1)),
			}));
		} catch {
			toast({ message: "Gagal menyimpan status. Coba lagi." });
		} finally {
			setSavingId(null);
		}
	}

	async function copyLink(guest: DashboardGuest) {
		const ok = await copyText(invitationUrl(guest.slug));
		toast({
			tone: ok ? "success" : "error",
			message: ok
				? `Link undangan ${guest.name} disalin.`
				: "Gagal menyalin link. Salin manual dari dialog detail.",
		});
	}

	async function copyMessage(guest: DashboardGuest) {
		const message = renderGuestMessage(guest, templates);
		if (!message) {
			toast({
				message:
					"Tamu netral belum punya nomor pengirim. Pilih nomor pengirim dulu di detail tamu.",
			});
			return;
		}

		const ok = await copyText(message);
		toast({
			tone: ok ? "success" : "error",
			message: ok
				? `Pesan WhatsApp untuk ${guest.name} disalin.`
				: "Gagal menyalin pesan. Salin manual dari dialog detail.",
		});
	}

	function refreshFilterOptions() {
		getGuestFilterOptions()
			.then(setOptions)
			.catch(() => undefined);
	}

	function handleCreated() {
		// Respect the active search/filters: the new row may or may not belong in the
		// current view, so refetch the first page instead of forcing it in.
		void fetchPage(0, query, filters, false);
		getGuestStats()
			.then(setStats)
			.catch(() => undefined);
		refreshFilterOptions();
	}

	function handleSaved(updated: DashboardGuest) {
		const before = rows.find((row) => row.id === updated.id);
		setRows((current) =>
			current.map((row) => (row.id === updated.id ? updated : row)),
		);
		refreshFilterOptions();

		if (!before || before.delivery === updated.delivery) return;
		const becameDigital = updated.delivery === "digital";
		setStats((current) => ({
			...current,
			digital: Math.max(0, current.digital + (becameDigital ? 1 : -1)),
			fisik: Math.max(0, current.fisik + (becameDigital ? -1 : 1)),
		}));
	}

	function handleArchived(guest: DashboardGuest) {
		setRows((current) => current.filter((row) => row.id !== guest.id));
		setTotal((current) => Math.max(0, current - 1));
		refreshFilterOptions();
		setStats((current) => ({
			...current,
			total: Math.max(0, current.total - 1),
			archived: current.archived + 1,
			digital: Math.max(
				0,
				current.digital - (guest.delivery === "digital" ? 1 : 0),
			),
			fisik: Math.max(0, current.fisik - (guest.delivery === "fisik" ? 1 : 0)),
			sent: Math.max(0, current.sent - (guest.sent ? 1 : 0)),
			opened: Math.max(
				0,
				current.opened -
					(guest.delivery === "digital" && guest.openedAt ? 1 : 0),
			),
		}));
	}

	function setFilter<K extends keyof GuestFilters>(
		key: K,
		value: GuestFilters[K],
	) {
		setFilters((current) => ({ ...current, [key]: value }));
	}

	function resetFilters() {
		setFilters(EMPTY_GUEST_FILTERS);
		setSearch("");
	}

	function actionsFor(guest: DashboardGuest): RowActionItem[] {
		return [
			{ label: "Detail", onSelect: () => setDetail(guest) },
			{ label: "Ubah", onSelect: () => setEditing(guest) },
			...(guest.delivery === "digital"
				? [
						{ label: "Salin link", onSelect: () => void copyLink(guest) },
						{ label: "Salin pesan", onSelect: () => void copyMessage(guest) },
					]
				: []),
			{
				label:
					savingId === guest.id
						? "Menyimpan…"
						: guest.sent
							? "Batalkan terkirim"
							: "Tandai terkirim",
				disabled: savingId === guest.id,
				onSelect: () => void toggleSent(guest),
			},
		];
	}

	return (
		<div className="flex flex-col gap-5">
			<div className="flex items-start justify-between gap-3">
				<div>
					<h1 className="font-display text-[26px] leading-tight">
						Daftar Tamu
					</h1>
					<p className="mt-1 font-body text-[12px] leading-[1.7] text-inv-muted">
						{stats.total} tamu aktif · {stats.digital} digital · {stats.fisik}{" "}
						fisik · {stats.sent} terkirim · {stats.opened} digital sudah membuka
						{stats.archived > 0 ? ` · ${stats.archived} diarsipkan` : ""}
					</p>
				</div>
				<button
					type="button"
					onClick={() => setCreating(true)}
					className="shrink-0 rounded-full bg-inv-accent px-4 py-2 font-body text-[11px] font-semibold text-inv-bg transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
				>
					Tambah tamu
				</button>
			</div>

			{failure ? (
				<p className="rounded-2xl border border-inv-accent/30 bg-inv-card px-4 py-3 font-body text-[11px] leading-relaxed text-inv-accent">
					{failure}
				</p>
			) : null}

			<div className="rounded-2xl border border-inv-rule bg-inv-card px-4 py-3">
				<div className="flex items-center justify-between gap-3">
					<p className="font-body text-[10px] font-semibold tracking-[0.16em] text-inv-accent">
						FILTER
					</p>
					<div className="flex items-center gap-3">
						{filtersActive || search ? (
							<button
								type="button"
								onClick={resetFilters}
								className="font-body text-[10.5px] text-inv-muted underline-offset-2 hover:text-inv-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
							>
								Reset
							</button>
						) : null}
						<button
							type="button"
							onClick={() => setFiltersOpen((open) => !open)}
							aria-expanded={filtersOpen}
							aria-controls="guest-filters"
							className="rounded-full border border-inv-rule px-3 py-1 font-body text-[10.5px] text-inv-ink transition-colors hover:bg-inv-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent lg:hidden"
						>
							{filtersOpen
								? "Sembunyikan"
								: activeFilterCount > 0
									? `Tampilkan (${activeFilterCount})`
									: "Tampilkan"}
						</button>
					</div>
				</div>

				<div
					id="guest-filters"
					className={`mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3 ${
						filtersOpen ? "" : "hidden lg:grid"
					}`}
				>
					<FilterField label="TAMU" htmlFor="filter-source">
						<SearchableSelect
							id="filter-source"
							ariaLabel="Filter tamu"
							value={filters.source}
							options={[
								{ value: "", label: "Semua sheet" },
								{ value: "anas", label: "Anas" },
								{ value: "mila", label: "Mila" },
								{ value: "netral", label: "Netral" },
							]}
							onChange={(value) => {
								const source =
									value === "anas" || value === "mila" || value === "netral"
										? value
										: "";
								const nextOptions = options[source || "all"];
								setFilters((current) => ({
									...current,
									source,
									// Grup dan alamat hanya boleh berisi nilai milik sheet ini.
									group: nextOptions.groups.includes(current.group)
										? current.group
										: "",
									address: nextOptions.addresses.includes(current.address)
										? current.address
										: "",
								}));
							}}
						/>
					</FilterField>

					<FilterField label="GRUP" htmlFor="filter-group">
						<SearchableSelect
							id="filter-group"
							ariaLabel="Filter grup"
							value={filters.group}
							searchPlaceholder="Cari grup…"
							options={[
								{ value: "", label: "Semua grup" },
								...activeOptions.groups.map((group) => ({
									value: group,
									label: group,
								})),
							]}
							onChange={(value) => setFilter("group", value)}
						/>
					</FilterField>

					<FilterField label="ALAMAT" htmlFor="filter-address">
						<SearchableSelect
							id="filter-address"
							ariaLabel="Filter alamat"
							value={filters.address}
							disabled={activeOptions.addresses.length === 0}
							searchPlaceholder="Cari alamat…"
							options={[
								{ value: "", label: "Semua alamat" },
								...activeOptions.addresses.map((address) => ({
									value: address,
									label: address,
								})),
							]}
							onChange={(value) => setFilter("address", value)}
						/>
					</FilterField>

					<FilterField label="TIPE" htmlFor="filter-delivery">
						<SearchableSelect
							id="filter-delivery"
							ariaLabel="Filter tipe"
							value={filters.delivery}
							options={[
								{ value: "", label: "Semua tipe" },
								{ value: "digital", label: "Digital" },
								{ value: "fisik", label: "Fisik" },
							]}
							onChange={(value) => {
								const delivery =
									value === "digital" || value === "fisik" ? value : "";
								setFilters((current) => ({
									...current,
									delivery,
									opened: delivery === "fisik" ? "" : current.opened,
								}));
							}}
						/>
					</FilterField>

					<FilterField label="PENGIRIMAN" htmlFor="filter-sent">
						<SearchableSelect
							id="filter-sent"
							ariaLabel="Filter pengiriman"
							value={filters.sent}
							options={[
								{ value: "", label: "Semua status" },
								{ value: "sent", label: "Sudah dikirim" },
								{ value: "unsent", label: "Belum dikirim" },
							]}
							onChange={(value) =>
								setFilter(
									"sent",
									value === "sent" || value === "unsent" ? value : "",
								)
							}
						/>
					</FilterField>

					<FilterField label="NOMOR HP" htmlFor="filter-phone">
						<SearchableSelect
							id="filter-phone"
							ariaLabel="Filter nomor HP"
							value={filters.phone}
							options={[
								{ value: "", label: "Semua" },
								{ value: "filled", label: "Ada nomor" },
								{ value: "empty", label: "Tanpa nomor" },
							]}
							onChange={(value) =>
								setFilter(
									"phone",
									value === "filled" || value === "empty" ? value : "",
								)
							}
						/>
					</FilterField>

					<FilterField label="BUKA UNDANGAN" htmlFor="filter-opened">
						<SearchableSelect
							id="filter-opened"
							ariaLabel="Filter buka undangan"
							value={filters.opened}
							disabled={filters.delivery === "fisik"}
							options={[
								{ value: "", label: "Semua" },
								{ value: "opened", label: "Sudah buka" },
								{ value: "unopened", label: "Belum buka" },
							]}
							onChange={(value) =>
								setFilter(
									"opened",
									value === "opened" || value === "unopened" ? value : "",
								)
							}
						/>
					</FilterField>
				</div>

				{filters.delivery === "fisik" ? (
					<p className="mt-2 font-body text-[10px] leading-relaxed text-inv-muted">
						Undangan fisik tidak punya status buka, jadi filter ini
						dinonaktifkan.
					</p>
				) : null}

				{filters.source && activeOptions.addresses.length === 0 ? (
					<p className="mt-2 font-body text-[10px] leading-relaxed text-inv-muted">
						Sheet {GUEST_SHEET_LABELS[filters.source]} belum punya data alamat.
					</p>
				) : null}
			</div>

			<div
				ref={searchRef}
				className="sticky top-14 z-20 -mx-4 bg-inv-bg/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-8 lg:px-8"
			>
				<label
					htmlFor="guest-search"
					className="font-body text-[10px] font-semibold tracking-[0.16em] text-inv-accent"
				>
					CARI TAMU
				</label>
				<input
					id="guest-search"
					type="search"
					value={search}
					onChange={(event) => setSearch(event.target.value)}
					placeholder="Nama, grup, alamat, atau slug"
					className="mt-2 w-full rounded-2xl border border-inv-rule bg-inv-card px-4 py-2.5 font-body text-[12px] text-inv-ink placeholder:text-inv-muted/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
				/>
				<p className="mt-2 font-body text-[10.5px] text-inv-muted">
					{loading ? "Memuat…" : `${rows.length} dari ${total} tamu cocok`}
				</p>
			</div>

			{rows.length === 0 && !loading ? (
				<p className="rounded-2xl border border-inv-rule bg-inv-card px-4 py-6 text-center font-body text-[12px] text-inv-muted">
					{query || filtersActive
						? "Tidak ada tamu yang cocok dengan pencarian atau filter."
						: "Belum ada tamu. Impor dari sheet lewat tab Impor Tamu."}
				</p>
			) : (
				<>
					<ul className="flex flex-col gap-2 lg:hidden">
						{rows.map((guest) => {
							const meta =
								[guest.groupName, guest.address]
									.filter((value): value is string => Boolean(value))
									.join(" · ") || "—";
							const statusLabel =
								guest.delivery === "digital"
									? guest.openedAt
										? "Dibuka"
										: guest.sent
											? "Terkirim"
											: "Belum"
									: guest.sent
										? "Terkirim"
										: "Belum";
							const statusDot = guest.openedAt
								? "bg-inv-accent"
								: guest.sent
									? "bg-inv-muted"
									: "bg-inv-rule";

							return (
								<li
									key={guest.id}
									className="flex items-start gap-1.5 rounded-2xl border border-inv-rule bg-inv-card py-2 pl-3 pr-1"
								>
									<button
										type="button"
										onClick={() => setDetail(guest)}
										className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
									>
										<span className="block max-w-full truncate font-body text-[12.5px] font-semibold text-inv-ink">
											{guest.name}
										</span>
										<span className="block max-w-full truncate font-body text-[10.5px] text-inv-muted">
											{meta}
										</span>
										<span className="mt-0.5 flex flex-wrap items-center gap-2">
											<span className="rounded-full border border-inv-rule px-1.5 py-0.5 font-body text-[9px] uppercase tracking-wide text-inv-muted">
												{guest.delivery === "fisik" ? "Fisik" : "Digital"}
											</span>
											<span className="flex items-center gap-1 font-body text-[9.5px] text-inv-muted">
												<span
													className={`h-1.5 w-1.5 rounded-full ${statusDot}`}
													aria-hidden="true"
												/>
												{statusLabel}
											</span>
										</span>
									</button>
									<RowActionsMenu
										label={`Aksi untuk ${guest.name}`}
										items={actionsFor(guest)}
									/>
								</li>
							);
						})}
					</ul>

					<div className="hidden rounded-2xl border border-inv-rule bg-inv-card lg:block">
						<table className="w-full min-w-[820px] border-separate border-spacing-0 lg:table-fixed lg:min-w-0">
							<caption className="sr-only">
								Daftar tamu undangan, diurutkan per sheet lalu nama.
							</caption>
							<thead
								className="sticky top-0 z-10"
								style={{ top: searchHeight }}
							>
								<tr className="text-left font-body text-[10px] font-semibold uppercase tracking-[0.12em] text-inv-muted">
									<th
										scope="col"
										className="sticky left-0 z-20 rounded-tl-2xl border-r border-b border-inv-rule bg-inv-card px-4 py-2.5"
									>
										Nama
									</th>
									<th
										scope="col"
										className="border-b border-inv-rule bg-inv-card px-4 py-2.5"
									>
										Grup
									</th>
									<th
										scope="col"
										className="border-b border-inv-rule bg-inv-card px-4 py-2.5"
									>
										Alamat
									</th>
									<th
										scope="col"
										className="border-b border-inv-rule bg-inv-card px-4 py-2.5"
									>
										Tipe
									</th>
									<th
										scope="col"
										className="border-b border-inv-rule bg-inv-card px-4 py-2.5"
									>
										Status
									</th>
									<th
										scope="col"
										className="rounded-tr-2xl border-b border-inv-rule bg-inv-card px-4 py-2.5 text-right"
									>
										Aksi
									</th>
								</tr>
							</thead>
							<tbody className="font-body text-[12px] text-inv-ink">
								{rows.map((guest) => (
									<tr
										key={guest.id}
										className="align-top [&:last-child>*]:border-b-0 [&:last-child>*:first-child]:rounded-bl-2xl [&:last-child>*:last-child]:rounded-br-2xl"
									>
										<th
											scope="row"
											className="sticky left-0 z-[1] max-w-[220px] border-r border-b border-inv-rule/60 bg-inv-card px-4 py-3 text-left font-semibold"
										>
											<span className="block truncate">{guest.name}</span>
											<span className="mt-0.5 block font-normal text-[10px] text-inv-muted">
												{GUEST_SHEET_LABELS[guest.source]}
												{guest.blastChannel
													? ` · WA ${GUEST_SOURCE_LABELS[guest.blastChannel]}`
													: ""}
											</span>
										</th>
										<td className="max-w-[180px] border-b border-inv-rule/60 px-4 py-3 text-[11px] text-inv-muted">
											<span className="block truncate">
												{guest.groupName ?? "—"}
											</span>
											{guest.invited ? (
												<span className="mt-0.5 inline-block rounded-full border border-inv-accent/40 px-2 py-0.5 text-[9.5px] text-inv-accent">
													{guest.invited}
												</span>
											) : null}
										</td>
										<td className="max-w-[160px] border-b border-inv-rule/60 px-4 py-3 text-[11px] text-inv-muted">
											<span className="block truncate">
												{guest.address ?? "—"}
											</span>
										</td>
										<td className="whitespace-nowrap border-b border-inv-rule/60 px-4 py-3 text-[11px] text-inv-muted">
											{guest.delivery === "fisik" ? "Fisik" : "Digital"}
										</td>
										<td className="whitespace-nowrap border-b border-inv-rule/60 px-4 py-3 text-[10.5px] text-inv-muted">
											<span className="block">
												{guest.sent ? "Terkirim" : "Belum dikirim"}
											</span>
											{guest.delivery === "digital" ? (
												<span className="block">
													{guest.openedAt ? "Sudah buka" : "Belum buka"}
												</span>
											) : (
												<span
													className="block"
													title="Undangan fisik tidak punya status buka"
												>
													—
												</span>
											)}
										</td>
										<td className="border-b border-inv-rule/60 px-4 py-3">
											<div className="flex justify-end">
												<RowActionsMenu
													label={`Aksi untuk ${guest.name}`}
													items={actionsFor(guest)}
												/>
											</div>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</>
			)}

			<div ref={sentinelRef} aria-hidden="true" className="h-1" />

			<div className="flex flex-col items-center gap-2">
				{loading ? (
					<p className="font-body text-[11px] text-inv-muted">Memuat lagi…</p>
				) : hasMore ? (
					<button
						type="button"
						onClick={loadMore}
						className="rounded-full border border-inv-ink/25 px-4 py-2 font-body text-[11px] text-inv-ink transition-colors hover:bg-inv-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
					>
						Muat lagi
					</button>
				) : rows.length > 0 ? (
					<p className="font-body text-[10.5px] text-inv-muted">
						Semua tamu sudah tampil.
					</p>
				) : null}
			</div>

			{creating ? (
				<GuestCreateDialog
					defaultSource={filters.source || "anas"}
					groupsBySource={{
						anas: options.anas.groups,
						mila: options.mila.groups,
						netral: options.netral.groups,
					}}
					onClose={() => setCreating(false)}
					onCreated={handleCreated}
				/>
			) : null}

			{detail ? (
				<GuestDetailDialog
					guest={detail}
					link={invitationUrl(detail.slug)}
					message={renderGuestMessage(detail, templates)}
					onClose={() => setDetail(null)}
					onEdit={() => {
						setDetail(null);
						setEditing(detail);
					}}
					onCopyLink={() => void copyLink(detail)}
					onCopyMessage={() => void copyMessage(detail)}
				/>
			) : null}

			{editing ? (
				<GuestEditDialog
					guest={editing}
					groupsBySource={{
						anas: options.anas.groups,
						mila: options.mila.groups,
						netral: options.netral.groups,
					}}
					onClose={() => setEditing(null)}
					onSaved={handleSaved}
					onArchived={handleArchived}
				/>
			) : null}
		</div>
	);
}
