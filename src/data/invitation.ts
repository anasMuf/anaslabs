/**
 * Single source of truth for the wedding invitation content.
 *
 * Figma: wedding-invitation-template, frame `main page` (384:110).
 * Nothing in `src/components/invitation/**` may hardcode invitation copy.
 */

import type { PhotoboothConfig } from "#/lib/photobooth/types";

export interface InvitationPerson {
	/** e.g. "Mempelai Pria" */
	label: string;
	fullName: string;
	/** e.g. "Putra dari Bapak … & Ibu …" */
	parents: string;
}

export interface InvitationSchedule {
	label: string;
	time: string;
}

export interface InvitationEvent {
	id: string;
	label: string;
	/** ISO date (YYYY-MM-DD), formatted with `formatEventDate`. */
	date: string;
	/** Used instead of `schedules` when the event runs all day. */
	time?: string;
	schedules?: InvitationSchedule[];
	location: {
		name: string;
		address: string;
		mapsUrl: string;
	};
}

export interface InvitationMilestone {
	/** Small label above the title, e.g. a month or a chapter marker. */
	date?: string;
	/** Optional: milestones that are pure prose skip the display heading. */
	title?: string;
	body?: string;
}

export interface InvitationGiftAccount {
	/** e.g. "Transfer Bank" */
	method: string;
	bankName: string;
	/**
	 * Whose side this account belongs to: groom (anas) or bride (mila). The
	 * dashboard personalises the section so each guest only sees their side.
	 */
	side: "groom" | "bride";
	/**
	 * Deliberately absent: the number lives server-side (`lib/gift-accounts.ts`)
	 * and is fetched only when a guest opens the card.
	 */
	accountHolder: string;
}

export interface InvitationSectionCopy {
	heading: string;
	intro: string;
}

export const invitation = {
	couple: {
		bouquet: "/invitation/couple-bouquet.webp",
		groom: {
			label: "Mempelai Pria",
			fullName: "Muhammad Anas Mufti Akbar",
			parents: "Putra dari Bapak Abdul Rohim & Ibu Khoirul Izzah",
		},
		bride: {
			label: "Mempelai Wanita",
			fullName: "Fajriyatul Kamila",
			parents: "Putri dari Bapak Salamin & Ibu Siti Masrukhah",
		},
	},
	cover: {
		eyebrow: "Undangan Pernikahan",
		/** Displayed on two lines: "Anas" / "& Mila". */
		firstNames: "Anas",
		secondNames: "Mila",
		startDate: "2026-12-19",
		endDate: "2026-12-20",
		ornament: "/invitation/cover-ornament.webp",
		guestLabel: "Kepada,",
		invitedLabel: "Diundang oleh",
		invitedSharedLabel: "Sekalian",
		scrollLabel: "Scroll Down",
	},
	sections: {
		couple: {
			heading: "Mempelai",
			intro: "Dengan penuh cinta, kami memperkenalkan kedua mempelai.",
		},
		event: {
			heading: "Hari Bahagia",
			intro:
				"Mari rayakan pernikahan Muhammad Anas Mufti Akbar dan Fajriyatul Kamila.",
		},
		story: {
			heading: "Kisah Kami",
			intro: "Sepenggal kisah perjalanan kami, menuju lembaran baru bersama.",
		},
		photobooth: {
			heading: "Potret Hari Ini,\nKenangan Abadi",
			intro: "Abadikan senyum dan momen bahagia bersama kami.",
			cta: "Lihat Photo Wall",
			camera: "/invitation/photobooth-camera.webp",
			keepsake: "/invitation/photobooth-keepsake.webp",
		},
		wall: {
			eyebrow: "Photo Wall",
			heading: "Potret & Ucapan",
			intro:
				"Setiap kartu adalah potret dan ucapan dari tamu yang berbahagia hari ini.",
			cta: "Buka Kamera",
			empty:
				"Belum ada kartu di wall. Jadilah yang pertama mengabadikan momen hari ini.",
			back: "Kembali ke undangan",
		},
		gift: {
			heading: "Tanda Kasih",
			intro:
				"Kehadiran dan doa Anda sudah berarti. Jika ingin berbagi tanda kasih, kami menerimanya dengan syukur.",
		},
		closing: {
			heading: "Terima Kasih",
			intro: "Terima kasih telah merayakan hari ini.",
		},
	},
	events: [
		{
			id: "akad-resepsi",
			label: "Akad & Resepsi",
			date: "2026-12-19",
			schedules: [
				{ label: "Akad Nikah", time: "08:00 WIB" },
				{ label: "Resepsi", time: "14:00 WIB" },
			],
			location: {
				name: "Blimbing RT03/RW01",
				address: "Kec. Kesamben, Kabupaten Jombang, Jawa Timur",
				mapsUrl:
					"https://www.google.com/maps/search/?api=1&query=Blimbing%20RT03%2FRW01%2C%20Kec.%20Kesamben%2C%20Kabupaten%20Jombang%2C%20Jawa%20Timur",
			},
		},
		{
			id: "unduh-mantu",
			label: "Unduh Mantu",
			date: "2026-12-20",
			time: "08:00 - 20:00 WIB",
			location: {
				name: "Setoyo RT03/RW02",
				address: "Balongmojo, Kec. Puri, Kabupaten Mojokerto, Jawa Timur",
				mapsUrl:
					"https://www.google.com/maps/search/?api=1&query=Setoyo%20RT03%2FRW02%2C%20Balongmojo%2C%20Kec.%20Puri%2C%20Kabupaten%20Mojokerto%2C%20Jawa%20Timur",
			},
		},
	] satisfies InvitationEvent[],
	/**
	 * Guests are tied to a sheet (`anas` = groom's side, `mila` = bride's side).
	 * Each side sees only the celebration it is invited to, and the cover date
	 * follows that event. `null` side (unknown slug) keeps both events.
	 */
	sides: {
		groom: { eventIds: ["unduh-mantu"] },
		bride: { eventIds: ["akad-resepsi"] },
	},
	story: [
		{
			title: "Awal Pertemuan",
			body: "Di penghujung tahun lalu, kami dipertemukan. Berawal dari obrolan kecil yang pelan-pelan menyisakan rasa. kami sempat mengira itu sudah cukup untuk memulai sesuatu. Nyatanya tidak. Tanpa banyak penjelasan, percakapan itu mereda, dan berhenti begitu saja.",
		},
		{
			title: "Jeda & Pulih",
			body: "Dengan dada yang lapang sekaligus berat, kami memilih jalan masing-masing. Tak ada lagi kabar, tak ada lagi tanya. Tujuh bulan pertama di tahun ini adalah badai yang menguji. Sampai di satu titik, kami berhenti melawan keadaan dan memilih berdamai, menjadikannya pelajaran untuk melangkah.",
		},
		{
			title: "Lembaran Baru",
			body: "Orang bilang, **apa yang memang ditakdirkan untuk kita akan selalu tahu jalan pulang**. Dan benar, di pertengahan tahun ini, kami dipertemukan kembali. Membawa serta rasa yang sempat tertunda. Kali ini, berbekal luka yang telah redah, kami memilih untuk benar-benar bertumbuh bersama.",
		},
	] as InvitationMilestone[],
	gifts: [
		{
			method: "Transfer Bank",
			bankName: "BCA",
			side: "groom",
			accountHolder: "M ANAS MUFTI AKBAR",
		},
		{
			method: "Transfer Bank",
			bankName: "BSI",
			side: "bride",
			accountHolder: "FAJRIYATUL KAMILA",
		},
	] satisfies InvitationGiftAccount[],
	giftThanks: "Terima kasih atas doa dan kemurahan hati Anda.",
	closing: {
		heading: "Kehadiran Anda\nsungguh berarti.",
		body: "Terima kasih telah berbagi kebahagiaan ini. Kasih, dukungan, dan doa Anda mengiringi langkah kami memulai hidup bersama.",
		label: "Dengan Cinta",
	},
	/** Background music; disabled until the owner picks a file or YouTube link. */
	music: {
		enabled: false,
		url: null,
		title: null,
	},
	/** Photobooth card geometry (Figma 384:2760 / 384:2817 / 384:2787). */
	photobooth: {
		scale: 3,
		downloadName: "anas-mila-photobooth",
		background: "#FFFFFF",
		radius: 10,
		card: {
			eyebrow: "THE WEDDING OF",
			names: "Anas & Mila",
			date: "19 - 20 Desember 2026",
		},
		textColor: "#000000",
		layouts: {
			1: {
				width: 348,
				height: 530,
				textY: 448,
				textX: 60,
				slots: [{ x: 26, y: 32, w: 296, h: 393 }],
			},
			2: {
				width: 348,
				height: 542,
				textY: 454,
				textX: 60,
				slots: [
					{ x: 26, y: 38, w: 296, h: 193 },
					{ x: 26, y: 238, w: 296, h: 193 },
				],
			},
			4: {
				width: 348,
				height: 535,
				textY: 450,
				textX: 60,
				slots: [
					{ x: 26, y: 35, w: 144, h: 192 },
					{ x: 177, y: 35, w: 144, h: 192 },
					{ x: 26, y: 234, w: 144, h: 192 },
					{ x: 177, y: 234, w: 144, h: 192 },
				],
			},
		},
	} satisfies PhotoboothConfig,
} as const;

export type Invitation = typeof invitation;
