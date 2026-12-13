-- Baris arsip tidak boleh memblokir nama+grup yang sama untuk tamu aktif.
--
-- Sebelumnya unique index `(source_sheet, name_key, coalesce(group_name, ''))`
-- ikut menghitung baris yang sudah diarsipkan. Akibatnya "hapus" (arsip) lalu
-- menambah tamu dengan nama+grup yang sama gagal dengan 23505, padahal baris
-- lama sudah tidak tampil di daftar. Index dibuat parsial: hanya baris aktif
-- yang wajib unik, sehingga arsip tetap bisa dipulihkan lewat impor.
drop index if exists guests_identity_idx;

create unique index guests_identity_idx
	on public.guests (source_sheet, name_key, coalesce(group_name, ''))
	where archived_at is null;
