import type { InvitationView } from "#/lib/invitation-personalization";
import {
	ALL_INVITATION_SECTIONS,
	firstSectionAnchor,
	type InvitationSections as SectionFlags,
} from "#/lib/invitation-sections";
import Cover from "./Cover";
import Closing from "./sections/Closing";
import Couple from "./sections/Couple";
import Event from "./sections/Event";
import Gift from "./sections/Gift";
import Photobooth from "./sections/Photobooth";
import Story from "./sections/Story";

interface InvitationSectionsProps {
	slug: string;
	guestName: string;
	caption: string | null;
	/** DIUNDANG value; empty/— renders no line. */
	invited?: string | null;
	view: InvitationView;
	/** Per-guest visibility; the cover is always rendered. */
	sections?: SectionFlags;
}

/**
 * The invitation body shared by the guest page and the dashboard preview, so
 * the preview can never drift from what guests actually see.
 */
export default function InvitationSections({
	slug,
	guestName,
	caption,
	invited = null,
	view,
	sections = ALL_INVITATION_SECTIONS,
}: InvitationSectionsProps) {
	return (
		<>
			<Cover
				guestName={guestName}
				caption={caption}
				invited={invited}
				firstNames={view.firstNames}
				secondNames={view.secondNames}
				dateLabel={view.coverDateLabel}
				scrollHref={firstSectionAnchor(sections)}
			/>
			{sections.couple ? <Couple people={view.people} /> : null}
			{sections.event ? (
				<Event events={view.events} intro={view.eventIntro} />
			) : null}
			{sections.story ? <Story namesLabel={view.namesLabel} /> : null}
			{sections.photobooth ? <Photobooth slug={slug} /> : null}
			{sections.gift ? <Gift gifts={view.gifts} /> : null}
			{sections.closing ? (
				<Closing firstNames={view.firstNames} secondNames={view.secondNames} />
			) : null}
		</>
	);
}
