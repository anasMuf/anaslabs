-- Detail undangan per tamu: preset standar (ikut sisi groom/bride) atau custom
-- dengan pilihan section yang tampil.
--
-- `invitation_sections` hanya dipakai saat preset = 'custom'. Nilai NULL berarti
-- semua section tampil, sehingga tamu lama tetap berperilaku seperti sebelumnya.
-- Kunci yang dikenal: couple, event, story, photobooth, gift, closing, music.
-- Cover tidak bisa dimatikan: selalu tampil sebagai pintu masuk undangan.

alter table public.guests
	add column if not exists invitation_preset text not null default 'standard'
		check (invitation_preset in ('standard', 'custom')),
	add column if not exists invitation_sections jsonb;

comment on column public.guests.invitation_preset is
	'Detail undangan: standard (ikut sisi groom/bride, semua section) atau custom.';
comment on column public.guests.invitation_sections is
	'Peta boolean section yang tampil saat preset custom, mis. {"gift":false}. NULL = semua tampil.';
