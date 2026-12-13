import { useEffect, useRef, useState } from "react";
import InvitationDetailFields from "#/components/dashboard/InvitationDetailFields";
import { SearchableSelect } from "#/components/dashboard/SearchableSelect";
import { useToast } from "#/components/invitation/ui/Toast";
import {
	digitsOnly,
	GUEST_SHEET_LABELS,
	GUEST_SHEETS,
	type GuestSheet,
	slugifyGuestName,
} from "#/lib/guest-import";
import { createGuest, type DashboardGuest } from "#/lib/guests";
import {
	ALL_INVITATION_SECTIONS,
	type InvitationPreset,
	type InvitationSectionKey,
} from "#/lib/invitation-sections";

interface GuestCreateDialogProps {
	/** Pre-selects the sheet currently filtered/opened in the list. */
	defaultSource: GuestSheet;
	/** Group suggestions per sheet, from the guest filter options. */
	groupsBySource: Record<GuestSheet, string[]>;
	onClose: () => void;
	onCreated: (guest: DashboardGuest) => void;
}

const fieldClass =
	"mt-1 w-full rounded-xl border border-inv-rule bg-inv-bg px-3 py-2 font-body text-[12px] text-inv-ink placeholder:text-inv-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent";
const labelClass =
	"font-body text-[10px] font-semibold tracking-[0.12em] text-inv-muted";

export default function GuestCreateDialog({
	defaultSource,
	groupsBySource,
	onClose,
	onCreated,
}: GuestCreateDialogProps) {
	const toast = useToast();
	const nameRef = useRef<HTMLInputElement | null>(null);
	const [busy, setBusy] = useState(false);
	const [form, setForm] = useState({
		source: defaultSource,
		name: "",
		groupName: "",
		address: "",
		invited: "",
		delivery: "digital" as "digital" | "fisik",
		phone: "",
		blastChannel: "",
		invitationPreset: "standard" as InvitationPreset,
		invitationSections: { ...ALL_INVITATION_SECTIONS },
	});

	useEffect(() => {
		nameRef.current?.focus();
	}, []);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape" && !busy) onClose();
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, [busy, onClose]);

	function update<K extends keyof typeof form>(
		key: K,
		value: (typeof form)[K],
	) {
		setForm((current) => ({ ...current, [key]: value }));
	}

	function toggleSection(key: InvitationSectionKey) {
		setForm((current) => ({
			...current,
			invitationSections: {
				...current.invitationSections,
				[key]: !current.invitationSections[key],
			},
		}));
	}

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!form.name.trim()) {
			toast({ message: "Nama tamu tidak boleh kosong." });
			return;
		}

		setBusy(true);
		try {
			const result = await createGuest({
				data: {
					source: form.source,
					name: form.name,
					groupName: form.groupName,
					address: form.address,
					invited: form.invited,
					delivery: form.delivery,
					phone: form.phone,
					blastChannel: form.blastChannel,
					invitationPreset: form.invitationPreset,
					invitationSections: form.invitationSections,
				},
			});
			if (!result.ok) {
				toast({ message: result.error });
				return;
			}
			toast({
				tone: "success",
				message: `${result.guest.name} ditambahkan ke sheet ${GUEST_SHEET_LABELS[result.guest.source]}.`,
			});
			onCreated(result.guest);
			onClose();
		} catch {
			toast({ message: "Gagal menyimpan. Periksa koneksi lalu coba lagi." });
		} finally {
			setBusy(false);
		}
	}

	const groupOptions = Array.from(
		new Set([...(groupsBySource[form.source] ?? []), form.groupName]),
	)
		.filter(Boolean)
		.sort((a, b) => a.localeCompare(b));

	const slugPreview = slugifyGuestName(form.name || "tamu");

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center p-4">
			<button
				type="button"
				tabIndex={-1}
				aria-label="Tutup"
				onClick={() => (busy ? undefined : onClose())}
				className="absolute inset-0 h-full w-full cursor-default bg-inv-ink/70 backdrop-blur-sm"
			/>

			<div
				role="dialog"
				aria-modal="true"
				aria-labelledby="guest-create-title"
				className="relative z-10 max-h-[90dvh] w-full max-w-[460px] overflow-y-auto rounded-3xl bg-inv-bg p-5 shadow-xl"
			>
				<form onSubmit={(event) => void handleSubmit(event)}>
					<p
						id="guest-create-title"
						className="font-display text-[20px] leading-tight"
					>
						Tambah tamu
					</p>
					<p className="mt-1 font-body text-[10.5px] leading-[1.6] text-inv-muted">
						Link undangan{" "}
						<span className="text-inv-ink">/invitation/{slugPreview}</span>{" "}
						dibuat otomatis dari nama (nama kembar diberi akhiran angka).
					</p>

					<div className="mt-4 flex flex-col gap-3">
						<div>
							<label htmlFor="guest-create-source" className={labelClass}>
								SHEET
							</label>
							<SearchableSelect
								id="guest-create-source"
								ariaLabel="Sheet tamu"
								className="mt-1"
								value={form.source}
								options={GUEST_SHEETS.map((option) => ({
									value: option,
									label: GUEST_SHEET_LABELS[option],
								}))}
								onChange={(value) => update("source", value as GuestSheet)}
							/>
						</div>

						<div>
							<label htmlFor="guest-create-name" className={labelClass}>
								NAMA
							</label>
							<input
								ref={nameRef}
								id="guest-create-name"
								value={form.name}
								onChange={(event) => update("name", event.target.value)}
								required
								maxLength={80}
								className={fieldClass}
							/>
						</div>

						<div className="grid grid-cols-2 gap-3">
							<div>
								<label htmlFor="guest-create-group" className={labelClass}>
									GRUP
								</label>
								<SearchableSelect
									id="guest-create-group"
									ariaLabel="Grup tamu"
									className="mt-1"
									value={form.groupName}
									allowCustom
									placeholder="tanpa grup"
									searchPlaceholder="Cari grup…"
									options={groupOptions.map((group) => ({
										value: group,
										label: group,
									}))}
									onChange={(value) => update("groupName", value)}
								/>
							</div>
							<div>
								<label htmlFor="guest-create-address" className={labelClass}>
									ALAMAT
								</label>
								<input
									id="guest-create-address"
									value={form.address}
									onChange={(event) => update("address", event.target.value)}
									maxLength={120}
									placeholder="kota/daerah"
									className={fieldClass}
								/>
							</div>
						</div>

						<div className="grid grid-cols-2 gap-3">
							<div>
								<label htmlFor="guest-create-invited" className={labelClass}>
									DIUNDANG
								</label>
								<SearchableSelect
									id="guest-create-invited"
									ariaLabel="Kolom diundang"
									className="mt-1"
									value={form.invited}
									allowCustom
									placeholder="mis. Sekalian"
									options={[
										{ value: "Sekalian", label: "Sekalian" },
										{ value: "Sekeluarga", label: "Sekeluarga" },
									]}
									onChange={(value) => update("invited", value)}
								/>
							</div>
							<div>
								<label htmlFor="guest-create-delivery" className={labelClass}>
									TIPE
								</label>
								<SearchableSelect
									id="guest-create-delivery"
									ariaLabel="Tipe undangan"
									className="mt-1"
									value={form.delivery}
									options={[
										{ value: "digital", label: "Digital" },
										{ value: "fisik", label: "Fisik" },
									]}
									onChange={(value) =>
										update("delivery", value === "fisik" ? "fisik" : "digital")
									}
								/>
							</div>
						</div>

						<div className="grid grid-cols-2 gap-3">
							<div>
								<label htmlFor="guest-create-phone" className={labelClass}>
									NO HP
								</label>
								<input
									id="guest-create-phone"
									type="tel"
									inputMode="numeric"
									value={form.phone}
									onChange={(event) =>
										update("phone", digitsOnly(event.target.value))
									}
									maxLength={20}
									placeholder="08xx…"
									className={fieldClass}
								/>
							</div>
							<div>
								<label
									htmlFor="guest-create-blast-channel"
									className={labelClass}
								>
									NOMOR PENGIRIM
								</label>
								<SearchableSelect
									id="guest-create-blast-channel"
									ariaLabel="Nomor pengirim"
									className="mt-1"
									value={form.blastChannel}
									options={[
										{
											value: "",
											label: `Ikut sheet (${GUEST_SHEET_LABELS[form.source]})`,
										},
										{ value: "anas", label: "Anas" },
										{ value: "mila", label: "Mila" },
									]}
									onChange={(value) => update("blastChannel", value)}
								/>
							</div>
						</div>

						<InvitationDetailFields
							idPrefix="guest-create"
							preset={form.invitationPreset}
							sections={form.invitationSections}
							onPresetChange={(value) => update("invitationPreset", value)}
							onToggleSection={toggleSection}
						/>
					</div>

					<div className="mt-5 flex flex-wrap items-center gap-2">
						<button
							type="submit"
							disabled={busy}
							className="rounded-full bg-inv-accent px-4 py-2.5 font-body text-[12px] font-semibold text-inv-bg transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
						>
							{busy ? "Menyimpan…" : "Simpan tamu"}
						</button>
						<button
							type="button"
							onClick={onClose}
							disabled={busy}
							className="rounded-full border border-inv-ink/25 px-4 py-2.5 font-body text-[12px] transition-colors hover:bg-inv-ink/5 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
						>
							Batal
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}
