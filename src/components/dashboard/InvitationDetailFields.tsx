import { SearchableSelect } from "#/components/dashboard/SearchableSelect";
import Switch from "#/components/dashboard/Switch";
import {
	INVITATION_SECTION_KEYS,
	INVITATION_SECTION_LABELS,
	type InvitationPreset,
	type InvitationSectionKey,
	type InvitationSections,
} from "#/lib/invitation-sections";

const labelClass =
	"font-body text-[10px] font-semibold tracking-[0.12em] text-inv-muted";

interface InvitationDetailFieldsProps {
	/** Prefixes the input id so two dialogs never collide. */
	idPrefix: string;
	preset: InvitationPreset;
	sections: InvitationSections;
	onPresetChange: (preset: InvitationPreset) => void;
	onToggleSection: (key: InvitationSectionKey) => void;
}

/**
 * The "DETAIL UNDANGAN" control shared by the add and edit guest dialogs.
 *
 * `standard` keeps the side-based invitation with every section; `custom`
 * reveals one switch per toggleable section. The cover is always shown and is
 * intentionally not listed here.
 */
export default function InvitationDetailFields({
	idPrefix,
	preset,
	sections,
	onPresetChange,
	onToggleSection,
}: InvitationDetailFieldsProps) {
	return (
		<div>
			<label htmlFor={`${idPrefix}-invitation-preset`} className={labelClass}>
				DETAIL UNDANGAN
			</label>
			<SearchableSelect
				id={`${idPrefix}-invitation-preset`}
				ariaLabel="Detail undangan"
				className="mt-1"
				value={preset}
				options={[
					{ value: "standard", label: "Standar (ikut sisi tamu)" },
					{ value: "custom", label: "Custom (pilih bagian)" },
				]}
				onChange={(value) =>
					onPresetChange(value === "custom" ? "custom" : "standard")
				}
			/>
			<p className="mt-1 font-body text-[10px] leading-[1.6] text-inv-muted">
				{preset === "custom"
					? "Pilih bagian undangan yang tampil untuk tamu ini. Cover selalu tampil."
					: "Ikut sisi groom/bride, semua bagian tampil."}
			</p>
			{preset === "custom" ? (
				<div className="mt-3 divide-y divide-inv-rule rounded-2xl border border-inv-rule">
					{INVITATION_SECTION_KEYS.map((key) => (
						<div
							key={key}
							className="flex items-center justify-between gap-3 px-3 py-2.5"
						>
							<span className="font-body text-[12px] text-inv-ink">
								{INVITATION_SECTION_LABELS[key]}
							</span>
							<Switch
								checked={sections[key]}
								label={`Tampilkan bagian ${INVITATION_SECTION_LABELS[key]}`}
								onChange={() => onToggleSection(key)}
							/>
						</div>
					))}
				</div>
			) : null}
		</div>
	);
}
