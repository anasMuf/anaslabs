import { guestInvitedLine } from "#/lib/guest-caption";
import { useInvitationContent } from "./InvitationContentProvider";
import InkLine from "./ui/InkLine";

interface CoverProps {
	guestName: string;
	/** Group, or address when the group is "Lainnya". */
	caption: string | null;
	/** DIUNDANG value; empty renders no line. */
	invited?: string | null;
	firstNames: string;
	secondNames: string;
	dateLabel: string;
	/** First visible section anchor; null hides the scroll hint. */
	scrollHref?: string | null;
}

/**
 * Cover section (Figma 384:431). The guest name is personalised per slug; the
 * couple order and date follow the guest's side (see
 * `lib/invitation-personalization.ts`).
 */
export default function Cover({
	guestName,
	caption,
	invited = null,
	firstNames,
	secondNames,
	dateLabel,
	scrollHref = "#mempelai",
}: CoverProps) {
	const { cover } = useInvitationContent();
	const invitedLine = guestInvitedLine(invited, {
		named: cover.invitedLabel,
		shared: cover.invitedSharedLabel,
	});

	return (
		<section className="invite-section snap-start relative flex h-dvh flex-col items-center overflow-y-auto no-scrollbar bg-inv-bg px-8 pt-[max(48px,10vh)] pb-[max(72px,12vh)] text-center text-inv-ink">
			<div className="my-auto flex w-full flex-col items-center">
				<img
					src={cover.ornament}
					alt=""
					width={125}
					height={98}
					fetchPriority="high"
					decoding="async"
					className="h-auto w-[125px]"
				/>

				<p className="mt-4 font-body text-[10px] uppercase tracking-[0.34em] text-inv-accent">
					{cover.eyebrow}
				</p>

				<h1 className="mt-[clamp(36px,7vh,60px)] font-display text-[clamp(44px,16vw,64px)] font-normal leading-[1.18]">
					<span className="block">{firstNames}</span>
					<span className="mt-1 block">
						<span className="italic text-inv-accent">&amp;</span> {secondNames}
					</span>
				</h1>

				<div className="mt-[clamp(36px,7vh,60px)] flex w-full max-w-[312px] items-center gap-2">
					{/* Figma `357:2215` / `357:2218`: 2px drawn rules in full ink. */}
					<InkLine className="h-0.5 flex-1 text-inv-ink" />
					<span className="shrink-0 font-body text-[12px] tracking-[0.06em]">
						{dateLabel}
					</span>
					<InkLine variant="b" className="h-0.5 flex-1 text-inv-ink" />
				</div>

				<div className="mt-[clamp(36px,7vh,60px)]">
					<p className="font-body text-[12px]">{cover.guestLabel}</p>
					<p className="mt-1 font-body text-[16px] font-bold">{guestName}</p>
					{invitedLine ? (
						<p className="mt-1 font-body text-[11px] leading-[1.5] text-inv-muted">
							{invitedLine}
						</p>
					) : null}
					{caption ? (
						<p className="mt-0.5 font-body text-[10.5px] leading-[1.5] text-inv-muted">
							{caption}
						</p>
					) : null}
				</div>
			</div>

			{/* Pinned to the bottom, outside the centred block, so the artwork stays
			    optically centred instead of being pushed up by the scroll hint. */}
			{scrollHref ? (
				<a
					href={scrollHref}
					className="absolute bottom-[max(16px,3vh)] left-1/2 inline-flex min-h-[44px] -translate-x-1/2 items-center px-4 font-body text-[12px] text-inv-muted transition-colors hover:text-inv-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inv-accent"
				>
					{cover.scrollLabel}
				</a>
			) : null}
		</section>
	);
}
