# Catatan Tinjauan Iterasi 13: UC-13 Menyatakan Pemadaman Selesai

## 1. Requirements Review (2026-11-30)

Diperiksa: draf spec 26 Nov, requirement mobile v0.7 (BR-16, BR-17, FR-23, P-14, P-15), BPMN to-be (gerbang berbasis peristiwa setelah Resolved).

| No | Temuan | Tindakan |
|---|---|---|
| RR-13.1 | Jalur "Api Belum Padam" (`reject-closure`) tidak ada di BPMN dan bertentangan dengan BR-17 | Dihapus |
| RR-13.2 | Draf membatasi penutup ke pembuat laporan utama; P-14 mobile berasumsi pelapor mana pun | Pelapor mana pun, konfirmasi pertama menutup |
| RR-13.3 | Dasar batas 3 hari di draf `reports.resolved_at`; status melekat pada Kejadian (BR-09) | `incidents.resolved_at` |
| RR-13.4 | Endpoint mobile memakai id Kejadian | Tetap id Laporan (`/api/reports/:id/close`); [SEPAKATI] |

Hasil: **lolos**.

## 2. Preliminary Design Review (2026-11-30)

Robustness diagram: `iconix/uc13-robustness.puml` (draf diperbarui penulis, menunggu tinjauan).

| Langkah ↔ objek robustness | Cocok? |
|---|---|
| 1 ↔ Detail Laporan, "Hitung batas konfirmasi" | Ya |
| 3 ↔ "Periksa Laporan dapat dilihat Warga", "Periksa Penanganan Selesai" | Ya |
| 4–5 ↔ "Ubah status Laporan Ditutup", "Tutup tiket", "Kirim Notifikasi" | Ya |
| 2a ↔ Waktu, "Cari Kejadian jatuh tempo", "Tutup otomatis" | Ya |

Hasil: **lolos**.

## 3. Critical Design Review (2026-11-30)

| Pemeriksaan | Hasil |
|---|---|
| Langkah ↔ pesan sequence (`iconix/uc13-sequence.puml`) | Cocok |
| Pesan ↔ operasi class | `ClosureService.close/autoCloseExpired`, `AutoCloseJob.start`, `Incident.applyStatus`, `Incident.close`, `StatusHistory.record`, `NotificationService.send` |
| Skenario ↔ kontrak | 200, 401, 403, 404, 409 |
| Requirement ↔ uji | FR-001–FR-007 ↔ UJ-13.01–13.08 |

Temuan analyze:
- **A-13.1 (sedang)**: impor melingkar `closure-service` ↔ `report-view`. Diselesaikan dengan kait `registerBeforeRead`.

Hasil: **lolos**.

## 4. Ringkasan pengujian

UJ-13.01–13.08 lulus; seluruh rangkaian 135/135 lulus.
