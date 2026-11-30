# Catatan Tinjauan Iterasi 8: UC-09 Menyiagakan Personel Polsek

## 1. Requirements Review (2026-11-25)

Diperiksa: teks UC-09 v5, FR-24 [SEPAKATI], FR-28, ASUMSI-16, storyboard Halaman Detail Laporan (Operator).

| No | Temuan | Tindakan |
|---|---|---|
| RR-8.1 | Tidak jelas apakah penyiagaan masih boleh setelah Laporan diverifikasi atau selesai | Boleh sampai selesai; Ditolak dan Selesai ditolak 409 |
| RR-8.2 | Penyiagaan berulang belum diatur | Boleh, tanda menampilkan yang terakhir |
| RR-8.3 | Daftar Notifikasi web belum ada di iterasi sebelumnya, padahal langkah 1 berangkat dari sana | Halaman `/notifications` dibuat di iterasi ini |
| RR-8.4 | Tabel 4.16 belum menguji urutan penyiagaan sebelum verifikasi ("tanpa menunggu verifikasi") | Ditambah UJ-09.05 |
| RR-8.5 | FR-24 masih [SEPAKATI] dengan Khoirul | Tidak memengaruhi API Android (Operator memakai web); tetap dicatat |

Hasil: **lolos**.

## 2. Preliminary Design Review (2026-11-25)

Robustness diagram: `iconix/uc09-robustness.png` (tanpa perubahan).

| Langkah / alternate | Objek robustness | Cocok? |
|---|---|---|
| 1 | Boundary Daftar Notifikasi (web); "Buka Detail Laporan dari Notifikasi" ↔ Notification | Ya |
| 2b | "Periksa Laporan berada di wilayah Polsek", "Tolak: tidak diizinkan" | Ya |
| 2a | "Periksa Laporan belum ditolak", "Tampilkan 'Laporan sudah ditolak', nonaktifkan tombol" | Ya |
| 3 | "Catat kegiatan 'Personel Polsek disiagakan' tanpa ubah status" ↔ StatusHistory | Ya |
| 4 | "Tampilkan tanda", "Siarkan tanda siaga ke Dasbor Admin" → boundary Dasbor Laporan | Ya |

Hasil: **lolos**.

## 3. Critical Design Review (2026-11-25)

| Pemeriksaan | Hasil |
|---|---|
| Langkah ↔ pesan sequence | Cocok |
| Pesan ↔ operasi class | `StandbyService.standby`, `StatusHistory.record`, `DashboardStream.broadcast` |
| Skenario ↔ kontrak | 201, 403, 404, 409, 422 |
| Requirement ↔ uji | FR-001–FR-005 punya kasus uji |

Temuan analyze:
- **A-8.1 (rendah)**: Sequence menyiarkan peristiwa `sector-standby`; dasbor sudah memuat ulang data pada `incident-updated`, jadi dipakai peristiwa yang sama agar tidak menambah jenis peristiwa. Nama pesan di sequence dicatat.
- **A-8.2 (rendah)**: Sequence memakai `findById` lalu memeriksa; diwujudkan dengan `lockByReport` agar pemeriksaan "belum ditolak" dan pencatatan tidak bertabrakan dengan penolakan bersamaan.

Hasil: **lolos**.


---

# Putaran ulang 2026-11-30: penyelarasan requirement mobile v0.7 dan BPMN to-be

## 1. Requirements Review (2026-11-30)

Diperiksa: requirement mobile v0.7, kebutuhan API mobile, BPMN to-be, spec putaran pertama.

| No | Temuan | Tindakan |
|---|---|---|
| RR-9.R1 | Aktor Operator Polsek diganti Admin Polsek; penyiagaan diganti prioritas Darurat/Tidak Darurat (BR-08) | Spec ditulis ulang |
| RR-9.R2 | BPMN memakai gerbang paralel (+) yang membuat verifikasi menunggu Admin Polsek | Tidak diblokir; prioritas ditampilkan di dialog verifikasi. Keputusan kerja, konfirmasi Gilang |
| RR-9.R3 | Siapa personel Polsek belum ada di model data | Petugas Instansi bersatuan Polsek (`police_sector_id`) |
| RR-9.R4 | Penarikan personel (BR-10) belum punya langkah | Alternate 8a dan endpoint withdraw |

Hasil: **lolos**.

## 2. Preliminary Design Review (2026-11-30)

Robustness diagram: `iconix/uc09-robustness.puml` (draf diperbarui penulis, menunggu tinjauan).

| Langkah ↔ objek robustness | Cocok? |
|---|---|
| 1–4 ↔ Detail Laporan, "Simpan prioritas", "Catat kegiatan", "Beri tahu Admin Polres" | Ya |
| 5–6 ↔ Dialog personel, "Periksa Darurat dan Diterima", "Simpan Penugasan", "Beri tahu personel" | Ya |
| 8a ↔ "Periksa Ditolak", "Tandai penarikan", "Beri tahu personel" | Ya |

Hasil: **lolos**.

## 3. Critical Design Review (2026-11-30)

| Pemeriksaan | Hasil |
|---|---|
| Langkah ↔ pesan sequence (`iconix/uc09-sequence.puml`) | Cocok |
| Pesan ↔ operasi class | `SectorPriorityService.setPriority/assignPersonnel/withdrawPersonnel`, `Incident.priority`, `Assignment.save/withdraw`, `StatusHistory.record`, `NotificationService.send` |
| Skenario ↔ kontrak | 200/201, 403, 404, 409, 422 |
| Requirement ↔ uji | UJ-09.01–09.06 |

Hasil: **lolos**.

## 4. Ringkasan pengujian

UJ-09.01–09.06 lulus; seluruh rangkaian 135/135 lulus (lihat `test-results.md`).
