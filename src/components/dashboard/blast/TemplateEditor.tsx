import { useEffect, useMemo, useRef, useState } from "react";
import { SearchableSelect } from "#/components/dashboard/SearchableSelect";
import { useToast } from "#/components/invitation/ui/Toast";
import { effectiveBlastChannel } from "#/lib/blast/attribution";
import type { LinkPreviewInfo } from "#/lib/blast/link-preview";
import {
	renderTemplate,
	TEMPLATE_MAX_LENGTH,
	TEMPLATE_VARIABLE_HELP,
	validateTemplate,
} from "#/lib/blast/template";
import type { BlastTemplateView } from "#/lib/blast/templates";
import { resetBlastTemplate, saveBlastTemplate } from "#/lib/blast/templates";
import {
	applyWhatsappFormat,
	type WhatsappFormat,
} from "#/lib/blast/whatsapp-format";
import {
	GUEST_SHEET_LABELS,
	GUEST_SOURCE_LABELS,
	type GuestSource,
} from "#/lib/guest-import";
import { type DashboardGuest, listGuestsPage } from "#/lib/guests";
import { MessagePreview } from "./MessagePreview";

interface Props {
	initial: BlastTemplateView[];
	guests: DashboardGuest[];
	guestTotal: number;
	linkPreview: LinkPreviewInfo;
}

const SAMPLE_GUEST = {
	name: "Budi Santoso",
	groupName: "Unhasy",
	address: "Jombang",
	invited: "Sekalian",
	slug: "budi-santoso",
};

const FORMAT_BUTTONS = [
	{ marker: "*", label: "B", title: "Tebal — *teks*" },
	{ marker: "_", label: "I", title: "Miring — _teks_" },
	{ marker: "~", label: "S", title: "Coret — ~teks~" },
	{ marker: "```", label: "M", title: "Monospace — ```teks```" },
] as const;

const FORMAT_BY_MARKER: Record<string, WhatsappFormat> = {
	"*": "bold",
	_: "italic",
	"~": "strike",
	"```": "mono",
};

/** Pilihan format yang muncul saat tag variabel diklik. */
const VARIABLE_FORMATS = [
	{ label: "Teks biasa", marker: "" },
	{ label: "Tebal", marker: "*" },
	{ label: "Miring", marker: "_" },
	{ label: "Coret", marker: "~" },
	{ label: "Monospace", marker: "```" },
] as const;

export function TemplateEditor({
	initial,
	guests: initialGuests,
	guestTotal: initialGuestTotal,
	linkPreview,
}: Props) {
	const toast = useToast();
	const [templates, setTemplates] = useState<BlastTemplateView[]>(initial);
	const [source, setSource] = useState<GuestSource>("anas");
	const [guests, setGuests] = useState<DashboardGuest[]>(initialGuests);
	const [guestTotal, setGuestTotal] = useState(initialGuestTotal);
	const [guestQuery, setGuestQuery] = useState("");
	const [guestLoading, setGuestLoading] = useState(false);
	const [sampleId, setSampleId] = useState(initialGuests[0]?.id ?? "");
	const [busy, setBusy] = useState<"save" | "reset" | null>(null);
	const [openVariable, setOpenVariable] = useState<string | null>(null);
	const textareaRef = useRef<HTMLTextAreaElement | null>(null);
	const variableMenuRef = useRef<HTMLDivElement | null>(null);

	// Tutup menu format variabel saat klik di luar baris tombol atau tekan Esc.
	useEffect(() => {
		if (!openVariable) return;
		const handleClick = (event: MouseEvent) => {
			if (!variableMenuRef.current?.contains(event.target as Node)) {
				setOpenVariable(null);
			}
		};
		const handleKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") setOpenVariable(null);
		};
		document.addEventListener("mousedown", handleClick);
		document.addEventListener("keydown", handleKey);
		return () => {
			document.removeEventListener("mousedown", handleClick);
			document.removeEventListener("keydown", handleKey);
		};
	}, [openVariable]);

	const active =
		templates.find((template) => template.source === source) ?? templates[0];
	const [body, setBody] = useState(active?.body ?? "");

	const sample = guests.find((guest) => guest.id === sampleId) ?? SAMPLE_GUEST;
	const preview = renderTemplate(body, sample);
	const validation = useMemo(() => validateTemplate(body), [body]);
	const overLimit = preview.length > TEMPLATE_MAX_LENGTH;

	function selectSource(next: GuestSource) {
		const template = templates.find((item) => item.source === next);
		setSource(next);
		setBody(template?.body ?? "");
		setGuestQuery("");
		void loadGuests(true, "", next, false);
	}

	async function loadGuests(
		reset: boolean,
		term: string,
		nextSource: GuestSource = source,
		keepSelection = true,
	) {
		setGuestLoading(true);
		try {
			const page = await listGuestsPage({
				data: {
					limit: 30,
					offset: reset ? 0 : guests.length,
					query: term,
					delivery: "digital",
					source: nextSource,
				},
			});
			setGuests((current) => (reset ? page.rows : [...current, ...page.rows]));
			setGuestTotal(page.total);
			if (reset) {
				const stillThere = keepSelection
					? page.rows.find((guest) => guest.id === sampleId)
					: null;
				setSampleId(stillThere?.id ?? page.rows[0]?.id ?? "");
			}
		} catch {
			toast({ message: "Gagal memuat tamu contoh." });
		} finally {
			setGuestLoading(false);
		}
	}

	const guestOptions = guests.length
		? guests.map((guest) => {
				const channel = effectiveBlastChannel(guest);
				return {
					value: guest.id,
					label: guest.name,
					hint: [
						channel
							? GUEST_SOURCE_LABELS[channel]
							: GUEST_SHEET_LABELS[guest.source],
						guest.groupName,
						guest.phone,
					]
						.filter(Boolean)
						.join(" · "),
				};
			})
		: [{ value: "", label: "Tamu contoh bawaan" }];

	function replaceTemplate(next: BlastTemplateView) {
		setTemplates((current) =>
			current.map((item) => (item.source === next.source ? next : item)),
		);
		setBody(next.body);
	}

	function applyBody(next: string, from: number, to: number) {
		setBody(next);
		// Kembalikan fokus dan seleksi setelah React merender nilai baru.
		requestAnimationFrame(() => {
			const element = textareaRef.current;
			if (!element) return;
			element.focus();
			element.setSelectionRange(from, to);
		});
	}

	function insertToken(token: string) {
		const textarea = textareaRef.current;
		const start = textarea?.selectionStart ?? body.length;
		const end = textarea?.selectionEnd ?? start;
		const next = `${body.slice(0, start)}${token}${body.slice(end)}`;
		applyBody(next, start + token.length, start + token.length);
	}

	function insertVariable(key: string, marker = "") {
		insertToken(marker ? `${marker}{${key}}${marker}` : `{${key}}`);
	}

	/**
	 * Terapkan satu format WhatsApp ke seleksi. Format bersifat eksklusif: format
	 * baru menggantikan format lama, dan menekan format yang sama akan melepasnya.
	 */
	function wrapSelection(marker: string) {
		const format = FORMAT_BY_MARKER[marker];
		const textarea = textareaRef.current;
		const start = textarea?.selectionStart ?? body.length;
		const end = textarea?.selectionEnd ?? start;
		const result = applyWhatsappFormat(body, start, end, format);
		applyBody(result.text, result.selectionStart, result.selectionEnd);
	}

	async function handleSave() {
		setBusy("save");
		try {
			const result = await saveBlastTemplate({
				data: { source, body },
			});
			if (!result.ok) {
				toast({ message: result.error });
				return;
			}
			replaceTemplate(result.template);
			toast({
				tone: "success",
				message: `Template ${GUEST_SOURCE_LABELS[source]} disimpan.`,
			});
		} catch {
			toast({ message: "Gagal menyimpan template." });
		} finally {
			setBusy(null);
		}
	}

	async function handleReset() {
		setBusy("reset");
		try {
			const result = await resetBlastTemplate({ data: { source } });
			if (!result.ok) {
				toast({ message: result.error });
				return;
			}
			replaceTemplate(result.template);
			toast({
				tone: "success",
				message: `Template ${GUEST_SOURCE_LABELS[source]} kembali ke default.`,
			});
		} catch {
			toast({ message: "Gagal mereset template." });
		} finally {
			setBusy(null);
		}
	}

	return (
		<div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:items-start">
			<div className="flex flex-col gap-3">
				<div className="flex flex-wrap items-center gap-2">
					{(["anas", "mila"] as const).map((option) => (
						<button
							key={option}
							type="button"
							onClick={() => selectSource(option)}
							className={`rounded-full border px-3.5 py-1.5 font-body text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent ${
								source === option
									? "border-inv-accent bg-inv-accent text-inv-bg"
									: "border-inv-rule text-inv-ink hover:bg-inv-ink/5"
							}`}
						>
							Nomor {GUEST_SOURCE_LABELS[option]}
						</button>
					))}
					{active?.custom ? (
						<span className="font-body text-[10px] text-inv-muted">
							· template kustom
						</span>
					) : (
						<span className="font-body text-[10px] text-inv-muted">
							· default
						</span>
					)}
				</div>

				<div className="flex flex-col gap-1">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<label
							htmlFor="blast-template-body"
							className="font-body text-[10px] font-semibold tracking-[0.14em] text-inv-muted"
						>
							ISI PESAN
						</label>
						<div className="flex items-center gap-1">
							{FORMAT_BUTTONS.map((button) => (
								<button
									key={button.marker}
									type="button"
									onMouseDown={(event) => event.preventDefault()}
									onClick={() => wrapSelection(button.marker)}
									title={button.title}
									aria-label={button.title}
									className={`grid h-7 min-w-7 place-items-center rounded-lg border border-inv-rule px-1.5 font-body text-[10px] text-inv-ink transition-colors hover:bg-inv-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent ${
										button.marker === "*"
											? "font-bold"
											: button.marker === "_"
												? "italic"
												: button.marker === "~"
													? "line-through"
													: "font-mono"
									}`}
								>
									{button.label}
								</button>
							))}
						</div>
					</div>
					<textarea
						id="blast-template-body"
						ref={textareaRef}
						value={body}
						onChange={(event) => setBody(event.target.value)}
						rows={12}
						className="w-full resize-y rounded-2xl border border-inv-rule bg-inv-card px-4 py-3 font-body text-[11.5px] leading-[1.7] text-inv-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
					/>
				</div>

				<div
					ref={variableMenuRef}
					className="flex flex-wrap items-center gap-1.5"
				>
					{TEMPLATE_VARIABLE_HELP.map((variable) => {
						const open = openVariable === variable.key;
						return (
							<div key={variable.key} className="relative">
								<button
									type="button"
									onMouseDown={(event) => event.preventDefault()}
									onClick={() => setOpenVariable(open ? null : variable.key)}
									aria-expanded={open}
									aria-haspopup="menu"
									title={`${variable.label} — pilih format`}
									className={`flex items-center gap-1 rounded-full border px-2.5 py-1 font-body text-[10px] transition-colors hover:bg-inv-ink/5 hover:text-inv-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent ${
										open
											? "border-inv-accent text-inv-ink"
											: "border-inv-rule text-inv-muted"
									}`}
								>
									{`{${variable.key}}`}
									<span aria-hidden="true" className="text-[8px]">
										▾
									</span>
								</button>

								{open ? (
									<div className="absolute left-0 top-full z-30 mt-1 w-44 rounded-xl border border-inv-rule bg-inv-card p-1 shadow-[0_18px_40px_-24px_rgba(52,54,46,0.6)]">
										{VARIABLE_FORMATS.map((format) => (
											<button
												key={format.label}
												type="button"
												onMouseDown={(event) => event.preventDefault()}
												onClick={() => {
													insertVariable(variable.key, format.marker);
													setOpenVariable(null);
												}}
												className="flex w-full items-baseline justify-between gap-3 rounded-lg px-2 py-1.5 text-left font-body text-[10px] text-inv-ink transition-colors hover:bg-inv-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
											>
												<span
													className={
														format.marker === "*"
															? "font-bold"
															: format.marker === "_"
																? "italic"
																: format.marker === "~"
																	? "line-through"
																	: format.marker === "```"
																		? "font-mono"
																		: ""
													}
												>
													{format.marker
														? `${format.marker}{${variable.key}}${format.marker}`
														: `{${variable.key}}`}
												</span>
												<span className="shrink-0 text-[9px] text-inv-muted">
													{format.label}
												</span>
											</button>
										))}
									</div>
								) : null}
							</div>
						);
					})}
				</div>

				<p className="font-body text-[10px] leading-relaxed text-inv-muted">
					Klik tag variabel untuk memilih formatnya. Format manual: {"*tebal*"},{" "}
					{"_miring_"}, {"~coret~"}, {"```mono```"}. Penanda dikirim sebagai
					teks dan ikut dihitung dalam batas {TEMPLATE_MAX_LENGTH} karakter.
				</p>

				<div className="flex flex-wrap items-center gap-2">
					<button
						type="button"
						onClick={() => void handleSave()}
						disabled={busy !== null || !validation.ok || overLimit}
						className="rounded-full bg-inv-accent px-4 py-2.5 font-body text-[11px] font-semibold text-inv-bg transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
					>
						{busy === "save" ? "Menyimpan…" : "Simpan template"}
					</button>
					<button
						type="button"
						onClick={() => void handleReset()}
						disabled={busy !== null}
						className="rounded-full border border-inv-rule px-4 py-2.5 font-body text-[11px] text-inv-muted transition-colors hover:bg-inv-ink/5 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
					>
						{busy === "reset" ? "Mereset…" : "Reset ke default"}
					</button>
					<span className="font-body text-[10px] text-inv-muted">
						{body.length}/{TEMPLATE_MAX_LENGTH}
					</span>
				</div>

				{!validation.ok ? (
					<p
						role="alert"
						className="font-body text-[10.5px] leading-relaxed text-inv-accent"
					>
						{validation.error}
					</p>
				) : overLimit ? (
					<p
						role="alert"
						className="font-body text-[10.5px] leading-relaxed text-inv-accent"
					>
						Pesan jadi {preview.length} karakter setelah variabel diisi;
						maksimal {TEMPLATE_MAX_LENGTH}. Ringkas template.
					</p>
				) : null}
			</div>

			<div className="flex flex-col gap-3">
				<div className="flex flex-col gap-1">
					<span className="font-body text-[10px] font-semibold tracking-[0.14em] text-inv-muted">
						TAMU CONTOH
					</span>
					<SearchableSelect
						value={sampleId}
						onChange={setSampleId}
						ariaLabel="Tamu contoh"
						placeholder="Tamu contoh bawaan"
						searchPlaceholder="Cari tamu…"
						options={guestOptions}
						hasMore={guests.length < guestTotal}
						loading={guestLoading}
						onSearch={(term) => {
							if (term === guestQuery) return;
							setGuestQuery(term);
							void loadGuests(true, term);
						}}
						onLoadMore={() => void loadGuests(false, guestQuery)}
					/>
				</div>

				<MessagePreview
					message={preview}
					label={`${GUEST_SOURCE_LABELS[source]} → ${sample.name}`}
					linkPreview={linkPreview}
					linkPreviewFirst
				/>
				<p className="font-body text-[10px] leading-relaxed text-inv-muted">
					Tautan dirender sebagai kartu preview di akhir pesan, jadi label
					seperti “Buka undangan:” tidak menggantung. Letakkan{" "}
					<span className="text-inv-ink">{"{link}"}</span> di baris terakhir
					agar urutan template sama dengan pratinjau.
				</p>
			</div>
		</div>
	);
}
