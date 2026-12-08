-- Penanda mode batch: blast massal (seluruh audiens hasil filter) versus
-- pilihan tamu manual dari tab "Pilih tamu".
--
-- Tanpa kolom ini, halaman status tidak bisa membedakan batch "Semua nomor"
-- dengan batch pilihan yang kebetulan juga lintas kanal.

alter table public.blast_batches
	add column if not exists mode text not null default 'massal'
	check (mode in ('massal', 'pilihan'));

comment on column public.blast_batches.mode is
	'massal = audiens hasil filter; pilihan = daftar tamu yang dipilih manual.';
