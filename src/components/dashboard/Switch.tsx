interface SwitchProps {
	checked: boolean;
	onChange: (checked: boolean) => void;
	/** Accessible name; the visible label sits next to the switch, not inside it. */
	label: string;
	disabled?: boolean;
}

/**
 * Accessible on/off switch used wherever the dashboard used a checkbox.
 *
 * A `button` with `role="switch"` gets keyboard support (Enter/Space) and
 * screen-reader state for free, so callers never have to wire an input up.
 */
export default function Switch({
	checked,
	onChange,
	label,
	disabled = false,
}: SwitchProps) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			aria-label={label}
			disabled={disabled}
			onClick={() => onChange(!checked)}
			className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent disabled:cursor-not-allowed disabled:opacity-50 ${
				checked ? "bg-inv-accent" : "bg-inv-rule"
			}`}
		>
			<span
				aria-hidden="true"
				className={`inline-block h-4 w-4 rounded-full bg-inv-bg transition-transform motion-reduce:transition-none ${
					checked ? "translate-x-4" : "translate-x-0.5"
				}`}
			/>
		</button>
	);
}
