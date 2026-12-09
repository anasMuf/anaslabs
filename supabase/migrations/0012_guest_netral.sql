-- Tamu "netral": tidak terikat sheet Anas/Mila.
--
-- Keputusan desain: nilai eksplisit `netral` (bukan NULL) supaya NOT NULL dan
-- unique index `(source_sheet, name_key, group_name)` tetap sederhana. Tamu
-- netral tidak pernah diarsipkan oleh impor sheet mana pun, memakai copy
-- undangan default, dan wajib memilih nomor pengirim sebelum bisa di-blast.
alter table public.guests
	drop constraint if exists guests_source_sheet_check;

alter table public.guests
	add constraint guests_source_sheet_check
	check (source_sheet in ('anas', 'mila', 'netral'));

comment on column public.guests.source_sheet is
	'Asal tamu: anas/mila (sheet impor) atau netral (tidak terikat sheet).';
