# Plan — Detail Undangan Per Tamu (Section Flags)

Spec keputusan (immutable):

- Konten tetap **satu dokumen global** (`invitation_content`). Fitur ini hanya
  **menyalakan/mematikan section** per tamu, bukan menyalin isi.
- Disimpan di baris `guests`: `invitation_preset` (`standard` | `custom`) dan
  `invitation_sections` (jsonb atau `NULL`).
- `standard` = perilaku sekarang: personalisasi sisi groom/bride, semua section
  tampil. `custom` = pakai flag section, personalisasi sisi tetap berlaku.
- **Cover selalu tampil** dan tidak termasuk flag.
- Section yang bisa di-toggle: `couple`, `event`, `story`, `photobooth`, `gift`,
  `closing`, `music`. Wall photobooth mengikuti status `photobooth`.
- Tamu tanpa setting (`preset` default `standard`, `sections` NULL) tampil
  penuh — backward-compatible.
- Form **edit** tamu mendapat dropdown `Standar`/`Custom`; saat Custom tampil
  tombol switch per section.
- Tidak ada preview khusus per tamu.

## Task list

- [x] **T1 — Migrasi + modul pure**
  - `supabase/migrations/0010_guest_invitation.sql`: kolom + check + komentar.
  - `src/lib/invitation-sections.ts`: konstanta, tipe, normalisasi, resolve,
    `firstSectionAnchor`.
  - `src/lib/invitation-sections.test.ts`: normalisasi, standard vs custom,
    urutan anchor.

- [x] **T2 — Resolusi server & render**
  - `src/lib/guest-lookup.ts`: baca kolom baru (fallback bila migrasi belum
    jalan), kembalikan `sections` sudah di-resolve.
  - `src/lib/guest.ts`: `InvitationGuestView.sections`.
  - `src/components/invitation/InvitationSections.tsx`: render kondisional +
    scroll hint ke section pertama yang tampil.
  - `src/components/invitation/Cover.tsx`: `scrollHref` bisa `null`.
  - `src/routes/invitation.$slug.index.tsx`: teruskan `sections`, musik ikut flag.

- [x] **T3 — Dashboard guest**
  - `src/lib/guests.ts`: kolom baru, `DashboardGuest`/`GuestRow`,
    `toDashboardGuest`, `updateGuest` (preset + sections), hint migrasi.
  - `src/components/dashboard/GuestEditDialog.tsx`: dropdown + switch section.

- [x] **T4 — Docs & gate**
  - `docs/invitation/dashboard.md`: catatan migrasi 0010 + fitur.
  - Gate: `biome check` bersih, `tsc --noEmit` lolos, `test` 241/243 (2
    kegagalan lama di `invitation.test.ts`, file tidak disentuh), `build` sukses.
