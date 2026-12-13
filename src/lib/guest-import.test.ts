import { describe, expect, it } from "vitest";
import {
	digitsOnly,
	type ExistingGuest,
	guestNameKey,
	normalizeGuestPhone,
	parseGuestTable,
	phoneInput,
	planGuestImport,
	slugifyGuestName,
} from "./guest-import";

/** Shape of what Google Sheets puts on the clipboard for the Mila sheet. */
const MILA_TSV = [
	"NO\tNAMA\tKETERANGAN\tFISIK/DIGITAL\tSTATUS PENGIRIMAN",
	"1\tMiss Andin\tLainnya\tDigital\tFALSE",
	"2\tMiss Jumi\tLainnya\tDigital\tTRUE",
	"3\tMiss Rully & Mr Fran\tLainnya\tFisik\tFALSE",
	"4\tFatimah Afifatuththohiroh\tCSSMoRA\tDigital\tFALSE",
	"5\tBpk. Anton Y Tejakusuma\tBAM\tDigital\tTRUE",
].join("\n");

const NOW = "2026-11-17T10:00:00.000Z";

describe("parseGuestTable", () => {
	it("reads a tab-separated paste using the header names", () => {
		const result = parseGuestTable(MILA_TSV);

		expect(result.issue).toBeUndefined();
		expect(result.skipped).toBe(0);
		expect(result.rows).toHaveLength(5);
		expect(result.rows[0]).toEqual({
			rowNumber: 2,
			name: "Miss Andin",
			nameKey: "miss andin",
			groupName: "Lainnya",
			address: null,
			invited: null,
			delivery: "digital",
			sent: false,
			phone: null,
		});
		expect(result.rows[1].sent).toBe(true);
		expect(result.rows[2].delivery).toBe("fisik");
		expect(result.rows[3].groupName).toBe("CSSMoRA");
	});

	it("accepts CSV with quoted cells and a different column order", () => {
		const csv = [
			"KETERANGAN,NAMA,FISIK/DIGITAL,NO HP",
			'"Keluarga, dekat","Anas & Mila",Digital,0812-3456-7890',
			'Lainnya,"Bpk. Jonathan, S.T.",Fisik,',
		].join("\r\n");

		const result = parseGuestTable(csv);

		expect(result.rows).toHaveLength(2);
		expect(result.rows[0].groupName).toBe("Keluarga, dekat");
		expect(result.rows[0].phone).toBe("6281234567890");
		expect(result.rows[1].name).toBe("Bpk. Jonathan, S.T.");
		expect(result.rows[1].delivery).toBe("fisik");
		expect(result.rows[1].phone).toBeNull();
	});

	it("treats an empty paste as an error rather than an empty import", () => {
		expect(parseGuestTable("   \n\n").issue).toBe("empty");
	});

	it("reports a missing NAMA header instead of guessing columns", () => {
		const result = parseGuestTable("NO\tKETERANGAN\n1\tLainnya");
		expect(result.issue).toBe("no-header");
		expect(result.rows).toHaveLength(0);
	});

	it("skips blank rows, numeric NO cells and repeated headers", () => {
		const paste = [
			"NAMA\tKETERANGAN",
			"1\t",
			"",
			"NAMA\tKETERANGAN",
			"Miss Adya\tLainnya",
		].join("\n");

		const result = parseGuestTable(paste);

		expect(result.rows.map((row) => row.name)).toEqual(["Miss Adya"]);
		expect(result.skipped).toBe(3);
	});

	it("merges the same name pasted twice and counts it", () => {
		const paste = [
			"NAMA\tKETERANGAN",
			"cak abid\tpondok mq",
			"  CAK ABID  \tpondok mq",
		].join("\n");

		const result = parseGuestTable(paste);

		expect(result.rows).toHaveLength(1);
		expect(result.duplicates).toBe(1);
	});

	it("defaults delivery to digital when the column is missing or blank", () => {
		const result = parseGuestTable("NAMA\tKETERANGAN\nwildan\tsetoyo");
		expect(result.rows[0].delivery).toBe("digital");
	});

	it('reads ALAMAT and DIUNDANG, treating "-" as empty', () => {
		const csv = [
			"NO,NAMA,KETERANGAN,ALAMAT,DIUNDANG,FISIK/DIGITAL,STATUS PENGIRIMAN",
			",Wildan,Afindo,JOMBANG,-,Digital,FALSE",
			",Pak Arif,Natusi,MOJOKERTO,Sekalian,Digital,FALSE",
		].join("\n");

		const result = parseGuestTable(csv);

		expect(result.rows[0].address).toBe("JOMBANG");
		expect(result.rows[0].invited).toBeNull();
		expect(result.rows[1].address).toBe("MOJOKERTO");
		expect(result.rows[1].invited).toBe("Sekalian");
	});

	it("keeps guests with the same name when their groups differ", () => {
		const csv = [
			"NO,NAMA,KETERANGAN,ALAMAT,DIUNDANG,FISIK/DIGITAL,STATUS PENGIRIMAN",
			",Wildan,Afindo,JOMBANG,-,Digital,FALSE",
			",Wildan,Unhasy,MALANG,-,Digital,FALSE",
		].join("\n");

		const result = parseGuestTable(csv);

		expect(result.rows).toHaveLength(2);
		expect(result.duplicates).toBe(0);
		expect(result.rows.map((row) => row.groupName)).toEqual([
			"Afindo",
			"Unhasy",
		]);
	});
});

describe("slugifyGuestName", () => {
	it("keeps names readable and URL-safe", () => {
		expect(slugifyGuestName("Miss Rully & Mr Fran")).toBe("miss-rully-mr-fran");
		expect(slugifyGuestName("Bpk. Anton Y Tejakusuma")).toBe(
			"bpk-anton-y-tejakusuma",
		);
		expect(slugifyGuestName("  Fatimah   Afifatuththohiroh ")).toBe(
			"fatimah-afifatuththohiroh",
		);
	});

	it("strips diacritics and quotes", () => {
		expect(slugifyGuestName("Syaifulloh Al-Azhar")).toBe("syaifulloh-al-azhar");
		expect(slugifyGuestName("A'isyah")).toBe("aisyah");
		expect(slugifyGuestName("José Ñuñez")).toBe("jose-nunez");
	});

	it("falls back to `tamu` when nothing usable is left", () => {
		expect(slugifyGuestName("***")).toBe("tamu");
		expect(slugifyGuestName("")).toBe("tamu");
	});

	it("keeps slugs short enough for a path segment", () => {
		const slug = slugifyGuestName("A".repeat(120));
		expect(slug.length).toBeLessThanOrEqual(48);
		expect(slug.endsWith("-")).toBe(false);
	});
});

describe("guestNameKey", () => {
	it("matches names regardless of case and spacing", () => {
		expect(guestNameKey("  Cak  Abid ")).toBe("cak abid");
		expect(guestNameKey("CAK ABID")).toBe(guestNameKey("cak abid"));
		expect(guestNameKey("Mas Agung.")).toBe("mas agung");
	});
});

describe("digitsOnly", () => {
	it("keeps digits and drops pasted symbols", () => {
		expect(digitsOnly("+62 812-3456-7890")).toBe("6281234567890");
		expect(digitsOnly("0812 3456 7890")).toBe("081234567890");
		expect(digitsOnly("0812.3456/7890")).toBe("081234567890");
	});

	it("returns an empty string for blanks", () => {
		expect(digitsOnly("")).toBe("");
		expect(digitsOnly(null)).toBe("");
	});
});

describe("phoneInput", () => {
	it("keeps a leading + as the international marker", () => {
		expect(phoneInput("+44 7911-123456")).toBe("+447911123456");
		expect(phoneInput("+62 812 3456 7890")).toBe("+6281234567890");
	});

	it("drops symbols but keeps local digits when there is no +", () => {
		expect(phoneInput("(0812) 3456 7890")).toBe("081234567890");
		expect(phoneInput("0812.3456/7890")).toBe("081234567890");
	});

	it("returns an empty string for blanks", () => {
		expect(phoneInput("")).toBe("");
		expect(phoneInput(null)).toBe("");
	});
});

describe("normalizeGuestPhone", () => {
	it("converts local numbers to the 62 country code", () => {
		expect(normalizeGuestPhone("0812-3456-7890")).toBe("6281234567890");
		expect(normalizeGuestPhone("+62 812 3456 7890")).toBe("6281234567890");
		expect(normalizeGuestPhone("6281234567890")).toBe("6281234567890");
		expect(normalizeGuestPhone("812 3456 7890")).toBe("6281234567890");
	});

	it("keeps other country codes instead of forcing 62", () => {
		expect(normalizeGuestPhone("+60 12-345 6789")).toBe("60123456789");
		expect(normalizeGuestPhone("+65 8123 4567")).toBe("6581234567");
		expect(normalizeGuestPhone("+1 415 555 2671")).toBe("14155552671");
		expect(normalizeGuestPhone("+44 7911 123456")).toBe("447911123456");
	});

	it("keeps already-prefixed digits without a +", () => {
		expect(normalizeGuestPhone("60123456789")).toBe("60123456789");
		expect(normalizeGuestPhone("447911123456")).toBe("447911123456");
	});

	it("returns null for blanks and implausible values", () => {
		expect(normalizeGuestPhone("")).toBeNull();
		expect(normalizeGuestPhone(null)).toBeNull();
		expect(normalizeGuestPhone("0812")).toBeNull();
	});
});

describe("planGuestImport", () => {
	const existingGuest = (overrides: Partial<ExistingGuest>): ExistingGuest => ({
		id: "guest-1",
		slug: "cak-abid",
		name: "cak abid",
		nameKey: "cak abid",
		source: "anas",
		groupName: "pondok mq",
		address: null,
		invited: null,
		delivery: "digital",
		phone: null,
		sentAt: null,
		archived: false,
		...overrides,
	});

	const row = (
		overrides: Partial<Parameters<typeof planGuestImport>[0][number]> = {},
	) => ({
		rowNumber: 2,
		name: "cak abid",
		nameKey: "cak abid",
		groupName: "pondok mq",
		address: null,
		invited: null,
		delivery: "digital" as const,
		sent: false,
		phone: null,
		...overrides,
	});

	it("creates guests with name-only slugs", () => {
		const plan = planGuestImport(
			[
				row({
					name: "Miss Andin",
					nameKey: "miss andin",
					groupName: "Lainnya",
				}),
			],
			[],
			"mila",
			NOW,
		);

		expect(plan.create).toHaveLength(1);
		expect(plan.create[0].slug).toBe("miss-andin");
		expect(plan.create[0].sentAt).toBeNull();
		expect(plan.archive).toHaveLength(0);
	});

	it("suffixes a slug that another source already uses", () => {
		const plan = planGuestImport(
			[row()],
			[existingGuest({ source: "mila" })],
			"anas",
			NOW,
		);

		expect(plan.create[0].slug).toBe("cak-abid-2");
	});

	it("keeps the existing slug when the same guest is imported again", () => {
		const plan = planGuestImport(
			[row({ name: "Cak Abid" })],
			[existingGuest({})],
			"anas",
			NOW,
		);

		// Same nameKey: the guest is recognised, so the slug must not change.
		expect(plan.create).toHaveLength(0);
		expect(plan.update).toHaveLength(1);
		expect(plan.update[0].changes).toEqual(["nama"]);
		// Carried for the upsert: Postgres checks NOT NULL before the id conflict.
		expect(plan.update[0].slug).toBe("cak-abid");
		expect(plan.update[0].source).toBe("anas");
	});

	it("reports nothing to do when the paste matches the database", () => {
		const plan = planGuestImport([row()], [existingGuest({})], "anas", NOW);
		expect(plan).toMatchObject({
			create: [],
			update: [],
			restore: [],
			archive: [],
			unchanged: 1,
		});
	});

	it("archives guests missing from the paste and restores them later", () => {
		const ghost = existingGuest({
			id: "guest-2",
			slug: "mas agung",
			name: "mas agung",
			nameKey: "mas agung",
		});

		const archivePlan = planGuestImport(
			[row()],
			[existingGuest({}), ghost],
			"anas",
			NOW,
		);
		expect(archivePlan.archive).toEqual([{ id: "guest-2", name: "mas agung" }]);

		const restorePlan = planGuestImport(
			[
				row(),
				row({
					rowNumber: 3,
					name: "mas agung",
					nameKey: "mas agung",
					groupName: null,
				}),
			],
			[existingGuest({}), { ...ghost, archived: true }],
			"anas",
			NOW,
		);
		expect(restorePlan.restore).toHaveLength(1);
		expect(restorePlan.restore[0].changes).toContain("pulih");
		expect(restorePlan.archive).toHaveLength(0);
	});

	it("only archives guests of the sheet being imported", () => {
		const otherSheet = existingGuest({
			id: "guest-9",
			slug: "abdullah",
			name: "Abdullah",
			nameKey: "abdullah",
			source: "mila",
		});
		const neutral = existingGuest({
			id: "guest-10",
			slug: "tamu-netral",
			name: "Tamu Netral",
			nameKey: "tamu netral",
			source: "netral",
		});

		const plan = planGuestImport(
			[row()],
			[existingGuest({}), otherSheet, neutral],
			"anas",
			NOW,
		);

		expect(plan.archive).toHaveLength(0);
		expect(plan.restore).toHaveLength(0);
	});

	it("never rewrites a slug because the name changed", () => {
		const plan = planGuestImport(
			[row({ name: "cak abid", nameKey: "cak abid" })],
			[
				existingGuest({
					name: "cak abid (pondok)",
					nameKey: "cak abid (pondok)",
				}),
			],
			"anas",
			NOW,
		);

		// Different nameKey means a new guest; the old row is archived, not renamed.
		expect(plan.create[0].slug).toBe("cak-abid-2");
		expect(plan.archive).toHaveLength(1);
	});

	it("creates both guests when one sheet holds two people with the same name", () => {
		const plan = planGuestImport(
			[
				row({ name: "Wildan", nameKey: "wildan", groupName: "Afindo" }),
				row({ name: "Wildan", nameKey: "wildan", groupName: "Unhasy" }),
			],
			[],
			"anas",
			NOW,
		);

		expect(plan.create.map((guest) => guest.slug)).toEqual([
			"wildan",
			"wildan-2",
		]);
	});

	it("matches same-named guests by group so each keeps its own slug", () => {
		const afindo = existingGuest({
			id: "guest-1",
			slug: "wildan",
			name: "Wildan",
			nameKey: "wildan",
			groupName: "Afindo",
		});

		const plan = planGuestImport(
			[
				row({ name: "Wildan", nameKey: "wildan", groupName: "Unhasy" }),
				row({ name: "Wildan", nameKey: "wildan", groupName: "Afindo" }),
			],
			[afindo],
			"anas",
			NOW,
		);

		// Unhasy is new; Afindo matches the existing row (no slug change).
		expect(plan.create.map((guest) => guest.slug)).toEqual(["wildan-2"]);
		expect(plan.create[0].groupName).toBe("Unhasy");
		expect(plan.update).toHaveLength(0);
		expect(plan.archive).toHaveLength(0);
		expect(plan.unchanged).toBe(1);
	});

	it("reports alamat and undangan changes from the new sheet columns", () => {
		const plan = planGuestImport(
			[row({ address: "JOMBANG", invited: "Sekalian" })],
			[existingGuest({ address: "MALANG", invited: null })],
			"anas",
			NOW,
		);

		expect(plan.update[0].changes).toEqual(["alamat", "undangan"]);
		expect(plan.update[0].address).toBe("JOMBANG");
		expect(plan.update[0].invited).toBe("Sekalian");
	});

	it("prefers an active row over an archived duplicate with the same name", () => {
		const active = existingGuest({ id: "guest-1" });
		const archivedDuplicate = existingGuest({
			id: "guest-2",
			slug: "cak-abid-2",
			archived: true,
		});

		const plan = planGuestImport(
			[row({ name: "Cak Abid" })],
			[archivedDuplicate, active],
			"anas",
			NOW,
		);

		expect(plan.update).toHaveLength(1);
		expect(plan.update[0].id).toBe("guest-1");
		expect(plan.restore).toHaveLength(0);
		expect(plan.create).toHaveLength(0);
	});

	it("keeps the first sent timestamp instead of resetting it", () => {
		const sent = planGuestImport(
			[row({ sent: true })],
			[existingGuest({})],
			"anas",
			NOW,
		);
		expect(sent.update[0].sentAt).toBe(NOW);

		const alreadySent = planGuestImport(
			[row({ sent: true })],
			[existingGuest({ sentAt: "2026-01-01T00:00:00.000Z" })],
			"anas",
			NOW,
		);
		// Already sent and otherwise identical: nothing to write.
		expect(alreadySent.update).toHaveLength(0);
		expect(alreadySent.unchanged).toBe(1);

		const unset = planGuestImport(
			[row({ sent: false })],
			[existingGuest({ sentAt: "2026-01-01T00:00:00.000Z" })],
			"anas",
			NOW,
		);
		expect(unset.update[0].sentAt).toBeNull();
		expect(unset.update[0].changes).toEqual(["status"]);
	});
});
