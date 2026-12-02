# Dokumentasi Endpoint API Lapor Api

Versi: 30 November 2026, disusun dari kode di cabang `claude/project-thread-z7kh5t` repo `laporapi-api-web` (penyelarasan requirement aplikasi mobile v0.7 dan BPMN to-be).
API ini dipakai bersama oleh aplikasi web (Admin Polres, Admin Polsek) dan aplikasi Android (Warga, Petugas Polres, Petugas Instansi).

> Perubahan besar dari versi 27 November: peran Petugas Polres dan Admin Polsek, status ketujuh `CLOSED`, prioritas Darurat dari Admin Polsek, disposisi ke seluruh instansi, daftar tugas petugas, penutupan laporan oleh Warga dan otomatis 3 hari. Endpoint `standby` dan `dispatches` dihapus.

---

## 1. Ketentuan umum

| Hal | Ketentuan |
|---|---|
| Alamat dasar | `http://<host>:3000` (pengembangan). Semua endpoint diawali `/api`. |
| Format | JSON (`Content-Type: application/json`), kecuali kirim laporan (`multipart/form-data`), foto (berkas gambar) dan aliran SSE. |
| Autentikasi | Header `Authorization: Bearer <token>`. Token didapat dari `POST /api/auth/login`, berlaku 12 jam (`expiresAt`). |
| Waktu | ISO 8601 UTC, misalnya `2026-11-27T05:30:00.000Z`. Saringan tanggal memakai `YYYY-MM-DD` menurut WIB. |
| ID | UUID. Nomor laporan berbentuk `LA-0001`. |
| CORS | Terbuka untuk semua origin. |
| Nomor HP | Dinormalkan ke bentuk `08…` (`+62812…`, `62812…`, `0812-…` diterima). Pola akhir: `^08[0-9]{8,13}$`. |

### 1.1 Peran (`role`)

| Nilai | Aktor | Kanal |
|---|---|---|
| `CITIZEN` | Warga | Android saja |
| `ADMIN` | Admin Polres | Web saja |
| `SECTOR_ADMIN` | Admin Polsek (sebelumnya `SECTOR_OPERATOR`) | Web saja |
| `POLICE_OFFICER` | Petugas Polres | Android saja |
| `AGENCY_OFFICER` | Petugas Instansi, termasuk personel Polsek (akun dengan `policeSector`, tanpa `agency`) | Android saja |

### 1.2 Status laporan (`status`)

| Nilai | Label | Keterangan |
|---|---|---|
| `RECEIVED` | Laporan Diterima | status awal |
| `VERIFIED` | Laporan Diverifikasi | oleh Admin Polres |
| `ASSIGNED` | Petugas Ditugaskan | oleh Admin Polres saat disposisi dan penugasan Petugas Polres |
| `IN_PROGRESS` | Penanganan Berlangsung | oleh Petugas Polres yang ditugaskan |
| `RESOLVED` | Penanganan Selesai | oleh Petugas Polres yang ditugaskan; tiket masih terbuka, menunggu konfirmasi Warga |
| `CLOSED` | Laporan Ditutup | oleh Warga pelapor, atau otomatis 72 jam setelah `RESOLVED`; status akhir |
| `REJECTED` | Laporan Ditolak | oleh Admin Polres, hanya dari `RECEIVED`; status akhir |

Urutan utama hanya boleh maju satu tahap: `RECEIVED → VERIFIED → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED`. Laporan tidak dibuka ulang. Nilai status tetap huruf besar (dokumen mobile NFR-08 memakai huruf kecil; aplikasi Android perlu memetakan). Setiap respons yang memuat `status` juga memuat `statusLabel` (teks Indonesia siap tampil).

Prioritas Kejadian (`priority`): `EMERGENCY` (Darurat) atau `NON_EMERGENCY` (Tidak Darurat), ditetapkan Admin Polsek saat `RECEIVED`; tidak mengubah status.

### 1.3 Laporan ganda dan Kejadian

Laporan baru yang berjarak ≤ 50 m (Haversine) dari Kejadian yang masih terbuka dan belum berstatus `RESOLVED` digabung ke Kejadian itu (`isDuplicate: true`). Status selalu mengikuti laporan utama Kejadian. Aksi status (verifikasi, tolak, disposisi, ubah status, tutup) boleh dikirim dengan ID laporan mana pun di Kejadian; yang berubah adalah semua laporan di Kejadian tersebut.

### 1.4 Bentuk galat

Semua galat memakai bentuk yang sama:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Data tidak valid",
    "fields": { "phoneNumber": "Nomor HP wajib diisi" }
  }
}
```

`fields` hanya ada pada galat validasi. Beberapa galat menambah kunci lain (misalnya `currentStatus`, `emergencyNumber`, `skippedAgencies`).

| HTTP | `code` | Arti |
|---|---|---|
| 401 | `UNAUTHENTICATED` | Tanpa token atau token tidak sah |
| 401 | `TOKEN_EXPIRED` | Token kedaluwarsa, minta pengguna masuk lagi |
| 401 | `ACCOUNT_INACTIVE` | Akun dinonaktifkan Admin (token lama ikut tidak berlaku) |
| 403 | `FORBIDDEN` | Peran atau wilayah tidak berhak |
| 404 | `NOT_FOUND` | Data atau alamat tidak ditemukan |
| 409 | (lihat tiap endpoint) | Bentrok status atau data sudah ada |
| 422 | `VALIDATION_ERROR` | Isi permintaan tidak valid (lihat `fields`) |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

---

## 2. Ringkasan endpoint

| Method | Path | Peran | UC |
|---|---|---|---|
| GET | `/api/health` | publik | – |
| POST | `/api/auth/register` | publik | UC-01 |
| POST | `/api/auth/login` | publik | UC-02 |
| GET | `/api/auth/me` | semua yang masuk | UC-02 |
| POST | `/api/reports` | CITIZEN | UC-04 |
| GET | `/api/reports/mine` | CITIZEN | UC-05 |
| GET | `/api/reports/:id` | semua (sesuai cakupan) | UC-05, UC-06 |
| GET | `/api/reports/:id/photo` | semua (sesuai cakupan) | UC-05, UC-06 |
| GET | `/api/notifications` | semua yang masuk | UC-05 |
| POST | `/api/notifications/:id/read` | semua yang masuk | UC-05 |
| POST | `/api/devices` | semua yang masuk (Android) | UC-05, amandemen 2026-12-02 |
| GET | `/api/areas/check` | Warga | UC-04, amandemen 2026-12-03 |
| GET | `/api/incidents` | ADMIN, SECTOR_ADMIN | UC-06 |
| GET | `/api/stream` (SSE) | ADMIN, SECTOR_ADMIN | UC-06 |
| GET | `/api/districts`, `/api/police-sectors` | ADMIN, SECTOR_ADMIN | UC-06 |
| GET | `/api/districts/boundaries` | ADMIN, SECTOR_ADMIN | UC-06 |
| POST | `/api/reports/:id/verify` | ADMIN | UC-07 |
| POST | `/api/reports/:id/notes` | ADMIN | UC-07 |
| GET | `/api/rejection-reasons` | ADMIN | UC-08 |
| POST | `/api/reports/:id/reject` | ADMIN | UC-08 |
| GET | `/api/sector-personnel` | SECTOR_ADMIN | UC-09 |
| POST | `/api/reports/:id/priority` | SECTOR_ADMIN | UC-09 |
| POST | `/api/reports/:id/sector-personnel` | SECTOR_ADMIN | UC-09 |
| POST | `/api/reports/:id/sector-personnel/withdraw` | SECTOR_ADMIN | UC-09 |
| GET | `/api/agencies` | ADMIN | UC-10 |
| GET | `/api/police-officers` | ADMIN | UC-10 |
| POST | `/api/reports/:id/disposition` | ADMIN | UC-10 |
| GET | `/api/assignments` | POLICE_OFFICER, AGENCY_OFFICER | UC-10 (daftar tugas Android) |
| POST | `/api/reports/:id/status` | POLICE_OFFICER (yang ditugaskan) | UC-11, UC-12 |
| POST | `/api/reports/:id/resolve` | POLICE_OFFICER (yang ditugaskan) | UC-12 |
| POST | `/api/reports/:id/close` | CITIZEN (pelapor dalam Kejadian) | UC-13 |
| GET | `/api/officers` | ADMIN | UC-03 |
| POST | `/api/officers` | ADMIN | UC-03 |
| PATCH | `/api/officers/:id` | ADMIN | UC-03 |
| POST | `/api/officers/:id/deactivate` | ADMIN | UC-03 |

Endpoint aplikasi Android:
- Warga: `register`, `login`, `me`, `POST /api/reports`, `GET /api/reports/mine`, `GET /api/reports/:id`, `GET /api/reports/:id/photo`, `GET /api/notifications`, `POST /api/notifications/:id/read`, `POST /api/reports/:id/close`.
- Petugas Polres: `login`, `me`, `GET /api/assignments`, `GET /api/reports/:id`, foto, notifikasi, `POST /api/reports/:id/status` (atau `/resolve`).
- Petugas Instansi (termasuk personel Polsek): `login`, `me`, `GET /api/assignments`, `GET /api/reports/:id`, foto, notifikasi. Tidak ada tindakan status (BR-18).

Padanan contoh endpoint di dokumen kebutuhan API mobile: `POST /auth/register` → `/api/auth/register`; `GET /reports/{no}` → `GET /api/reports/:id` (memakai UUID); `POST /incidents/{id}/close` → `POST /api/reports/:id/close`; `GET /assignments` → `GET /api/assignments`; `GET /incidents/{id}` → `GET /api/reports/:id`; `PATCH /incidents/{id}/status` → `POST /api/reports/:id/status`; `POST /devices` belum ada (menunggu P-08).


---

## 3. Akun dan sesi

### `POST /api/auth/register` — Mendaftar akun Warga (UC-01)

Publik. Akun yang dibuat selalu berperan `CITIZEN`.

Request:

| Field | Tipe | Wajib | Aturan |
|---|---|---|---|
| `name` | string | ya | 2–100 karakter |
| `phoneNumber` | string | ya | nomor seluler Indonesia, dinormalkan ke `08…` |
| `password` | string | ya | 8–200 karakter |
| `address` | string | **ya** (sejak 30 Nov, BR-12 mobile) | 1–200 karakter; kosong → `422` "Alamat wajib diisi" |

```json
{ "name": "Budi", "phoneNumber": "+6281234567890", "password": "rahasia123", "address": "Desa Mungguk" }
```

Respons `201`:

```json
{
  "user": {
    "id": "uuid", "name": "Budi", "phoneNumber": "081234567890", "address": "Desa Mungguk",
    "role": "CITIZEN", "isActive": true, "policeSectorId": null, "agencyId": null,
    "createdAt": "2026-11-27T05:30:00.000Z"
  }
}
```

Galat: `422 VALIDATION_ERROR`, `409 ALREADY_REGISTERED` ("Nomor HP sudah terdaftar").

### `POST /api/auth/login` — Masuk (UC-02)

Publik.

| Field | Tipe | Wajib | Aturan |
|---|---|---|---|
| `phoneNumber` | string | ya | dinormalkan seperti saat mendaftar |
| `password` | string | ya | |
| `channel` | string | ya | `"android"` atau `"web"` |

```json
{ "phoneNumber": "081234567890", "password": "rahasia123", "channel": "android" }
```

Respons `200`:

```json
{
  "token": "eyJhbGciOi...",
  "expiresAt": "2026-11-27T17:30:00.000Z",
  "user": {
    "id": "uuid", "name": "Budi", "phoneNumber": "081234567890", "address": "Desa Mungguk",
    "role": "CITIZEN", "policeSector": null, "agency": null
  }
}
```

`policeSector` (`{id, name}`) terisi untuk Admin Polsek dan personel Polsek, `agency` (`{id, name}`) untuk Petugas Instansi.

Galat: `422 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS` ("Nomor HP atau kata sandi salah"), `403 ACCOUNT_INACTIVE`, `403 CHANNEL_NOT_ALLOWED`: kanal `web` hanya untuk ADMIN dan SECTOR_ADMIN ("Akun ini hanya dapat dipakai di aplikasi Android"); kanal `android` hanya untuk CITIZEN, POLICE_OFFICER, AGENCY_OFFICER ("Akun admin hanya dapat dipakai di aplikasi web").

### `GET /api/auth/me` — Pengguna yang sedang masuk

Respons `200`: `{ "user": { ...sama seperti user pada login } }`. Galat: `401`.

---

## 4. Laporan (Warga)

### `POST /api/reports` — Mengirim laporan karhutla (UC-04)

Peran: `CITIZEN`. Body `multipart/form-data`.

| Field | Tipe | Wajib | Aturan |
|---|---|---|---|
| `photo` | berkas | ya | JPEG, PNG, WebP atau HEIC (dicek dari isi berkas), maks. 10 MB |
| `deviceLat` | angka (teks) | tidak* | -90 s.d. 90, harus berpasangan dengan `deviceLng` |
| `deviceLng` | angka (teks) | tidak* | -180 s.d. 180 |
| `gpsAccuracy` | angka (teks) | tidak | meter, ≥ 0 |
| `reportedAt` | string | tidak | ISO 8601; bila kosong dipakai waktu server |
| `description` | string | tidak | maks. 300 karakter |
| `clientId` | string | tidak | maks. 100 karakter; ID unik buatan aplikasi untuk mencegah laporan terkirim dua kali |

\* Lokasi diambil dari GPS perangkat. Bila GPS tidak dikirim, API memakai koordinat EXIF foto. Bila keduanya tidak ada, laporan ditolak (`LOCATION_UNAVAILABLE`). Bila keduanya ada dan selisihnya > 50 m, laporan tetap diterima dengan tanda `hasLocationMismatch: true`.

Contoh (curl):

```bash
curl -X POST http://localhost:3000/api/reports \
  -H "Authorization: Bearer $TOKEN" \
  -F photo=@api.jpg -F deviceLat=-0.0345 -F deviceLng=110.9512 \
  -F gpsAccuracy=8 -F description="Asap tebal di belakang kebun" \
  -F clientId=7f1c2a90-android-001
```

Respons `201` (laporan baru) atau `200` (dikirim ulang dengan `clientId` yang sama, laporan lama dikembalikan):

```json
{
  "message": "Laporan LA-0012 terkirim, sedang diverifikasi",
  "report": {
    "id": "uuid", "reportNumber": "LA-0012",
    "status": "RECEIVED", "statusLabel": "Laporan Diterima",
    "incidentId": "uuid", "isDuplicate": false, "primaryReportNumber": null,
    "latitude": -0.0345, "longitude": 110.9512, "locationSource": "DEVICE",
    "gpsAccuracy": 8,
    "photoCoordinate": null, "photoCoordinateNote": "Koordinat foto tidak tersedia",
    "hasLocationMismatch": false, "locationMismatchMeters": null,
    "district": { "id": "uuid", "name": "Sekadau Hilir" },
    "policeSector": { "id": "uuid", "name": "Polsek Sekadau Hilir" }, "policeSectorNote": null,
    "description": "Asap tebal di belakang kebun",
    "reportedAt": "2026-11-27T05:30:00.000Z", "receivedAt": "2026-11-27T05:30:02.000Z"
  }
}
```

- `locationSource`: `DEVICE` atau `PHOTO`.
- Laporan ganda: `isDuplicate: true`, `primaryReportNumber` berisi nomor laporan utama, `status` mengikuti laporan utama, dan `message` = "Laporan Anda tergabung dengan laporan lain di lokasi yang sama".

Galat: `422 VALIDATION_ERROR`, `422 LOCATION_UNAVAILABLE` ("Lokasi tidak terdeteksi, aktifkan GPS lalu kirim ulang"), `422 OUTSIDE_SERVICE_AREA` (di luar Kabupaten Sekadau, ada `emergencyNumber: "110"`), `403` bila bukan Warga.

### `GET /api/reports/mine` — Riwayat laporan Warga (UC-05)

Peran: `CITIZEN`. Query opsional `status` (salah satu status, atau `ALL`).

Respons `200` (terbaru lebih dulu):

```json
{
  "reports": [
    {
      "id": "uuid", "reportNumber": "LA-0012",
      "reportedAt": "...", "receivedAt": "...",
      "district": { "name": "Sekadau Hilir" },
      "photoUrl": "/api/reports/uuid/photo",
      "status": "VERIFIED", "statusLabel": "Laporan Diverifikasi",
      "isDuplicate": false, "primaryReportNumber": null
    }
  ]
}
```

Galat: `422` bila `status` tidak dikenal.

### `GET /api/reports/:id` — Detail laporan

Semua peran yang masuk, dengan cakupan:

| Peran | Boleh melihat |
|---|---|
| CITIZEN | laporan miliknya sendiri |
| ADMIN | semua laporan |
| SECTOR_ADMIN | laporan di wilayah Polsek-nya |
| POLICE_OFFICER | Kejadian yang ditugaskan kepadanya |
| AGENCY_OFFICER | Kejadian yang didisposisikan ke instansinya; personel Polsek: Kejadian yang ia ditugaskan atau yang didisposisikan (wilayah Polsek-nya) |

Bentuk respons berbeda untuk Warga dan petugas.

**Bentuk Warga (Android):**

```json
{
  "report": {
    "id": "uuid", "reportNumber": "LA-0012",
    "status": "ASSIGNED", "statusLabel": "Petugas Ditugaskan",
    "photoUrl": "/api/reports/uuid/photo",
    "latitude": -0.0345, "longitude": 110.9512,
    "district": { "name": "Sekadau Hilir" },
    "policeSector": { "name": "Polsek Sekadau Hilir" },
    "reportedAt": "...", "receivedAt": "...",
    "description": "Asap tebal di belakang kebun",
    "isDuplicate": false, "primaryReportNumber": null, "duplicateNote": null,
    "rejection": null,
    "history": [
      { "status": "RECEIVED", "statusLabel": "Laporan Diterima", "actorName": "Budi", "note": null, "createdAt": "..." },
      { "status": "VERIFIED", "statusLabel": "Laporan Diverifikasi", "actorName": "Admin Polres Sekadau", "note": null, "createdAt": "..." }
    ],
    "handlingOfficer": { "name": "Petugas Polres Sekadau" },
    "handlingAgencies": [ { "name": "BPBD Kabupaten Sekadau" } ],
    "resolvedAt": null, "autoCloseAt": null, "canClose": false
  },
  "hotspots": null
}
```

- `rejection` terisi bila ditolak: `{ "code": "PRANK", "reason": "Laporan iseng", "note": null }`.
- `history` hanya berisi perubahan status (tanpa kegiatan internal petugas). Perubahan oleh Sistem (penutupan otomatis) punya `actorName` kosong.
- `canClose` `true` selama `RESOLVED`; `autoCloseAt` = `resolvedAt` + 72 jam.

**Bentuk petugas (web dan Android petugas):** semua isi di atas, ditambah:

| Field | Keterangan |
|---|---|
| `locationSource`, `deviceCoordinate`, `gpsAccuracy`, `photoCoordinate`, `photoCoordinateNote` | sumber dan nilai koordinat |
| `hasLocationMismatch`, `locationMismatchMeters`, `locationMismatchNote` | selisih GPS dan EXIF |
| `district`/`policeSector` | dengan `id`; `policeSectorNote` bila Polsek belum ditentukan |
| `reporter` | `{ name, phoneNumber }`; `phoneNumber` tampil untuk ADMIN, SECTOR_ADMIN, POLICE_OFFICER; `null` untuk Petugas Instansi |
| `incident` | `{ id, isOpen, openedAt, closedAt }` |
| `isDuplicate`, `primaryReport` | `{ id, reportNumber }` bila laporan ini laporan ganda |
| `duplicates` | daftar laporan lain di Kejadian yang sama |
| `history` | status dan kegiatan: `{ id, type: "STATUS"/"ACTIVITY", status, statusLabel, activity, activityLabel, note, actorName, actorRole, createdAt }` |
| `rejection` | seperti bentuk Warga |
| `priority` | `{ value, label, setAt, setBy }` atau `null` |
| `sectorPersonnel` | personel Polsek yang ditugaskan: `{ id, name, phoneNumber, assignedAt, withdrawnAt }` |
| `dispositions` | disposisi per instansi: `{ id, agency: {id, name}, dispatchedAt, dispatchedBy, note }` |
| `policeOfficer` | Petugas Polres yang ditugaskan `{ id, name, phoneNumber, assignedAt }` atau `null` |
| `resolvedAt`, `autoCloseAt` | waktu Penanganan Selesai dan batas penutupan otomatis |

`hotspots` (petugas) berisi petunjuk titik panas NASA FIRMS dalam radius 5 km selama 2 hari terakhir:

```json
{
  "available": true, "note": null, "radiusKm": 5, "dayRange": 2, "count": 1, "nearestMeters": 820,
  "hotspots": [ { "latitude": -0.03, "longitude": 110.95, "detectedAt": "...", "satellite": "VIIRS_SNPP_NRT", "confidence": "n", "distanceMeters": 820 } ]
}
```

Bila layanan FIRMS tidak bisa dihubungi: `available: false`, `note: "Data titik panas tidak tersedia"`.

Nilai `activity` di riwayat: `FIELD_CHECK_REQUESTED`, `PRIORITY_SET`, `SECTOR_PERSONNEL_ASSIGNED`, `SECTOR_PERSONNEL_WITHDRAWN`, `DISPOSITION_SENT` (nilai lama `SECTOR_STANDBY`, `AGENCY_ADDED`, `DISPATCH_CONFIRMED`, `TEAM_DEPARTED`, `SECTOR_PERSONNEL_DEPARTED` hanya muncul di data lama).

Galat: `404 NOT_FOUND` (ID tidak ada atau bukan UUID), `403 FORBIDDEN` (di luar cakupan).

### `GET /api/reports/:id/photo` — Foto laporan

Cakupan sama dengan detail. Respons `200` berupa berkas gambar (header `Cache-Control: private, max-age=3600`). Karena butuh header `Authorization`, aplikasi perlu mengunduh foto dengan token (misalnya interceptor pada Glide/Coil), bukan URL polos.

---

## 5. Notifikasi

### `GET /api/notifications`

Semua peran. Respons `200`, maks. 100 terbaru:

```json
{
  "notifications": [
    { "id": "uuid", "reportId": "uuid", "title": "Laporan LA-0012 diverifikasi",
      "body": "Laporan Anda sudah diverifikasi oleh ...", "isRead": false, "createdAt": "..." }
  ]
}
```

Notifikasi disimpan di basis data. Push (FCM) ke Android belum dibuat, jadi aplikasi perlu mengambil daftar ini secara berkala atau saat dibuka.

### `POST /api/notifications/:id/read`

Menandai sudah dibaca. Respons `200`: `{ "notification": { ...sama seperti di atas, isRead: true } }`. Galat: `404` bila bukan milik pengguna.

---

## 6. Dasbor (web Admin Polres dan Admin Polsek)

### `GET /api/incidents` — Daftar Kejadian untuk peta (UC-06)

Peran: ADMIN (semua), SECTOR_ADMIN (wilayah Polsek-nya). Petugas memakai `GET /api/assignments`.

Query opsional: `status`, `districtId`, `policeSectorId`, `from` dan `to` (`YYYY-MM-DD`, WIB, menurut waktu lapor). Maks. 500 Kejadian.

```json
{
  "incidents": [
    {
      "incidentId": "uuid", "isOpen": true,
      "reportId": "uuid", "reportNumber": "LA-0012",
      "reportedAt": "...", "receivedAt": "...",
      "status": "RECEIVED", "statusLabel": "Laporan Diterima",
      "latitude": -0.0345, "longitude": 110.9512,
      "district": { "id": "uuid", "name": "Sekadau Hilir" },
      "policeSector": { "id": "uuid", "name": "Polsek Sekadau Hilir" },
      "duplicateCount": 2, "hasLocationMismatch": false,
      "priority": "EMERGENCY", "priorityLabel": "Darurat", "sectorPersonnelDeployed": true
    }
  ]
}
```

Galat: `422` bila saringan tidak valid.

### `GET /api/stream` — Pembaruan langsung (Server-Sent Events)

Hanya `ADMIN` dan `SECTOR_ADMIN`. Respons `text/event-stream` (tajuk `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`). Peristiwa Kejadian hanya dikirim bila masuk cakupan pengguna (Admin Polsek: Kejadian di wilayah Polseknya), setelah setiap perubahan yang tersimpan (laporan baru, laporan ganda, verifikasi, penolakan, cek lapangan, prioritas, personel Polsek, disposisi, penanganan, selesai, ditutup):

```
event: report-created
data: {"incidentId":"uuid","reportId":"uuid"}

event: incident-updated
data: {"incidentId":"uuid","reportId":"uuid"}

event: notification
data: {"unread":3}
```

`notification` (amandemen 2026-12-02) hanya untuk pemilik akun: dikirim saat aliran terbuka, setelah Notifikasi barunya tersimpan, dan setelah ia menandai Notifikasi dibaca. `reportId` = laporan utama Kejadian.

Ada denyut (`: denyut`) tiap 15 detik dan `retry: 3000`. Setelah menerima peristiwa, klien memuat ulang `GET /api/incidents` atau detail laporan. Catatan: `EventSource` di peramban tidak bisa mengirim header, jadi web meneruskan aliran ini lewat server SvelteKit (`/stream`; `/dashboard/stream` tetap ada) yang menambahkan header `Authorization`. Di belakang proxy (Caddy, Nginx, tunnel Cloudflare) aliran tidak boleh disangga; denyut menjaga koneksi tetap hidup.

### `GET /api/stream/poll?after=<seq>` — Cadangan tarik berkala

Untuk jaringan yang menahan SSE (mis. Cloudflare quick tunnel). Peran dan cakupan sama dengan `/api/stream`. Jawaban `{ seq, unread, reset, events: [{ seq, event, data: { incidentId, reportId } }] }`; tanpa `after` hanya `seq` dan `unread`. `reset: true` bila `after` tidak dikenal (API dimulai ulang) atau peristiwanya sudah terbuang (penyangga 500 terakhir): klien memuat ulang datanya. Web memakainya lewat `/stream/poll` tiap 5 detik bila SSE tidak menyampaikan apa pun dalam 10 detik. Denyut SSE juga dikirim sebagai `event: ping`.

### `GET /api/districts` dan `GET /api/police-sectors`

Pilihan saringan.

```json
{ "districts": [ { "id": "uuid", "code": "61.09.01", "name": "Sekadau Hilir", "policeSectorId": "uuid", "policeSectorName": "Polsek Sekadau Hilir" } ] }
```

```json
{ "policeSectors": [ { "id": "uuid", "name": "Polsek Sekadau Hilir" } ] }
```

### `GET /api/districts/boundaries`

Batas tujuh Kecamatan untuk lapisan peta (Dasbor dan Detail Laporan), sebagai GeoJSON `FeatureCollection` berurutan menurut kode Kecamatan. Garis batas disederhanakan untuk tampilan (Douglas–Peucker, toleransi 0,0002° atau sekitar 22 m, koordinat 5 desimal), sehingga ukurannya sekitar 60 KB. Penentuan Kecamatan dan Polsek saat laporan masuk tetap memakai poligon asli di basis data. Hanya ADMIN dan SECTOR_ADMIN; peran lain 403.

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": { "id": "uuid", "code": "61.09.01", "name": "Sekadau Hilir", "policeSector": { "id": "uuid", "name": "Polsek Sekadau Hilir" } },
      "geometry": { "type": "Polygon", "coordinates": [[[110.90072, -0.04768], "..."]] }
    }
  ]
}
```

---

## 7. Verifikasi dan penolakan (Admin Polres)

### `POST /api/reports/:id/verify` — Memverifikasi laporan (UC-07)

Tanpa body. Hanya dari `RECEIVED`.

Respons `200`:

```json
{ "message": "Laporan diverifikasi", "report": { "id": "uuid", "reportNumber": "LA-0012", "status": "VERIFIED", "statusLabel": "Laporan Diverifikasi" } }
```

Galat: `404`, `409 ALREADY_PROCESSED` ("Laporan sudah diproses oleh <nama> pada <waktu>", ada `currentStatus`, `currentStatusLabel`).

### `POST /api/reports/:id/notes` — Minta cek lapangan ke Polsek (UC-07)

Body: `{ "note": "Mohon cek asap di Desa X" }` (wajib, maks. 500). Hanya saat `RECEIVED`, status tidak berubah.

Respons `201`: `{ "message": "Permintaan cek lapangan dikirim ke Admin Polsek", "notifiedSectorAdmins": 1 }`.

Galat: `422`, `404`, `409 ALREADY_PROCESSED`.

### `GET /api/rejection-reasons` — Pilihan alasan penolakan

```json
{ "reasons": [ { "id": "uuid", "code": "CONTROLLED_BURNING", "label": "Pembakaran sampah atau terkendali", "requiresNote": false } ] }
```

Kode yang tersedia: `CONTROLLED_BURNING`, `LOCATION_MISMATCH`, `UNCLEAR_PHOTO`, `PRANK`, `OTHER` (`OTHER` wajib catatan).

### `POST /api/reports/:id/reject` — Menolak laporan (UC-08)

Hanya dari `RECEIVED` (BR-05 mobile v0.7, BPMN). Bila personel Polsek masih dikerahkan, Notifikasi ke Admin Polsek memintanya menarik personel.

Body: `{ "reasonId": "uuid", "note": "opsional, wajib untuk OTHER, maks. 500" }`

Respons `200`:

```json
{
  "message": "Laporan ditolak",
  "report": { "id": "uuid", "reportNumber": "LA-0012", "status": "REJECTED", "statusLabel": "Laporan Ditolak",
              "rejection": { "reason": "Laporan iseng", "note": null } }
}
```

Galat: `422` (`reasonId`, `note`), `404`, `409 ALREADY_PROCESSED` (status bukan `RECEIVED`).

---

## 8. Prioritas dan personel Polsek (Admin Polsek, UC-09)

Semua endpoint hanya SECTOR_ADMIN, untuk laporan di wilayah Polsek-nya (selain itu `403`).

### `GET /api/sector-personnel`

`{ "personnel": [ { "id": "uuid", "name": "Personel Polsek Sekadau Hilir", "phoneNumber": "081100000005" } ] }`

### `POST /api/reports/:id/priority` — Menetapkan prioritas

Body: `{ "priority": "EMERGENCY" | "NON_EMERGENCY", "note": "opsional, maks. 500" }`. Hanya saat `RECEIVED`; status tidak berubah. Admin Polres diberi Notifikasi.

Respons `200`: `{ "message": "Prioritas ditetapkan: Darurat", "priority": "EMERGENCY", "priorityLabel": "Darurat" }`

Galat: `422` (`priority`), `409 NOT_RECEIVED`.

### `POST /api/reports/:id/sector-personnel` — Menugaskan personel ke lokasi

Body: `{ "officerIds": ["uuid", ...] }`. Hanya kejadian `EMERGENCY` berstatus `RECEIVED`. Personel menerima Notifikasi "Penugasan darurat".

Respons `201`: `{ "message": "Personel Polsek ditugaskan: ...", "sectorPersonnel": [...] }`

Galat: `422` (`officerIds`: kosong, tidak dikenal, bukan personel aktif Polsek-nya), `409 NOT_RECEIVED`, `409 NOT_EMERGENCY`, `409 ALREADY_ASSIGNED`.

### `POST /api/reports/:id/sector-personnel/withdraw` — Menarik personel

Hanya setelah laporan `REJECTED`. Respons `200`: `{ "message": "1 personel Polsek ditarik", "sectorPersonnel": [...] }`. Galat: `409 NOT_REJECTED`, `409 NO_ACTIVE_PERSONNEL`.

---

## 9. Disposisi dan penugasan Petugas Polres (Admin Polres, UC-10)

### `GET /api/agencies`

`{ "agencies": [ { "id": "uuid", "name": "BPBD Kabupaten Sekadau", "type": "..." } ] }` — daftar penerima disposisi.

### `GET /api/police-officers`

`{ "officers": [ { "id": "uuid", "name": "Petugas Polres Sekadau", "phoneNumber": "...", "activeAssignments": 0 } ] }`

### `POST /api/reports/:id/disposition` — Disposisi dan penugasan

Body: `{ "policeOfficerId": "uuid", "note": "opsional, maks. 500" }`. Hanya dari `VERIFIED`. Disposisi dikirim ke **seluruh** instansi (tidak dipilih), satu Petugas Polres ditugaskan, status menjadi `ASSIGNED`. Notifikasi ke Warga, Petugas Polres, seluruh Petugas Instansi (termasuk personel Polsek wilayah), dan Admin Polsek.

Respons `201`:

```json
{
  "message": "Laporan didisposisikan ke 3 instansi dan ditugaskan kepada Petugas Polres Sekadau",
  "report": { "id": "uuid", "status": "ASSIGNED", "statusLabel": "Petugas Ditugaskan" },
  "policeOfficer": { "id": "uuid", "name": "Petugas Polres Sekadau" },
  "dispositions": [ { "id": "uuid", "agency": { "id": "uuid", "name": "BPBD Kabupaten Sekadau" }, "dispatchedAt": "...", "dispatchedBy": "Admin Polres Sekadau", "note": null } ]
}
```

Galat: `422` (`policeOfficerId`: kosong, tidak dikenal, tidak aktif), `409 INVALID_STATUS`.

### `GET /api/assignments` — Daftar tugas petugas (Android)

Peran POLICE_OFFICER dan AGENCY_OFFICER. Query opsional `status`.

```json
{
  "assignments": [
    { "incidentId": "uuid", "reportId": "uuid", "reportNumber": "LA-0012",
      "status": "ASSIGNED", "statusLabel": "Petugas Ditugaskan",
      "priority": "EMERGENCY", "priorityLabel": "Darurat",
      "latitude": -0.0345, "longitude": 110.9512, "district": { "name": "Sekadau Hilir" }, "reportedAt": "...",
      "source": "POLICE_OFFICER", "assignedAt": "...", "withdrawn": false, "withdrawnAt": null,
      "canUpdateStatus": true }
  ]
}
```

`source`: `POLICE_OFFICER` (penugasan Admin Polres), `SECTOR_PERSONNEL` (penugasan darurat Admin Polsek), `DISPOSITION` (disposisi ke instansi). `canUpdateStatus` hanya `true` untuk Petugas Polres yang ditugaskan pada status `ASSIGNED`/`IN_PROGRESS`.

---

## 10. Penanganan, penyelesaian, dan penutupan

### `POST /api/reports/:id/status` — Petugas Polres mengubah status (UC-11, UC-12)

Body: `{ "nextStatus": "IN_PROGRESS" | "RESOLVED", "note": "opsional, maks. 500" }`. Hanya Petugas Polres yang ditugaskan.

Respons `200`: `{ "message": "Status menjadi Penanganan Berlangsung", "report": { "id": "uuid", "status": "IN_PROGRESS", "statusLabel": "Penanganan Berlangsung" } }`

Galat (urutan pemeriksaan): `403` bukan Petugas Polres → `422` `nextStatus` tidak dikenal atau bukan `IN_PROGRESS`/`RESOLVED` → `404` → `403 NOT_ASSIGNED` "Anda bukan Petugas Polres yang ditugaskan pada laporan ini" → `409 INVALID_TRANSITION` "Status hanya boleh maju satu tahap: dari X ke Y, bukan Z".

### `POST /api/reports/:id/resolve` — Menyelesaikan pemadaman (UC-12)

Sama dengan `status` + `RESOLVED`. Body opsional `{ "note": "..." }`. Tiket Kejadian tetap terbuka; `resolvedAt` diisi. Warga menerima Notifikasi "pemadaman selesai, mohon konfirmasi".

Respons `200`: `{ "message": "Penanganan selesai, menunggu konfirmasi Warga", "report": { "status": "RESOLVED", ... } }`

### `POST /api/reports/:id/close` — Warga menyatakan pemadaman selesai (UC-13)

Peran CITIZEN, pelapor mana pun dalam Kejadian (laporan utama atau laporan ganda). Tanpa body.

Respons `200`: `{ "message": "Laporan ditutup. Terima kasih atas konfirmasi Anda", "report": { "id": "uuid", "status": "CLOSED", "statusLabel": "Laporan Ditutup" } }`

Galat: `403` (bukan Warga atau bukan laporannya), `404`, `409 NOT_RESOLVED` "Pemadaman belum dinyatakan selesai oleh Petugas Polres", `409 ALREADY_CLOSED` "Laporan sudah ditutup", `409 ALREADY_PROCESSED` "Laporan sudah ditolak".

Penutupan otomatis: Kejadian `RESOLVED` yang `resolvedAt` ≤ sekarang − 72 jam ditutup Sistem (tiap 1 menit, dan sebelum laporan dibaca), catatan "Ditutup otomatis setelah 3 hari tanpa konfirmasi Warga".

---

## 11. Akun petugas (Admin Polres, UC-03)

### `GET /api/officers`

```json
{
  "officers": [
    { "id": "uuid", "name": "Petugas BPBD", "phoneNumber": "081100000003",
      "role": "AGENCY_OFFICER", "roleLabel": "Petugas Instansi",
      "isActive": true, "statusLabel": "Aktif", "createdAt": "...",
      "policeSector": null, "agency": { "id": "uuid", "name": "BPBD Kabupaten Sekadau" } }
  ]
}
```

### `POST /api/officers` — Menambah akun

| Field | Tipe | Wajib | Aturan |
|---|---|---|---|
| `name` | string | ya | 2–100 karakter |
| `phoneNumber` | string | ya | unik, dinormalkan |
| `role` | string | ya | `SECTOR_ADMIN`, `POLICE_OFFICER`, atau `AGENCY_OFFICER` |
| `policeSectorId` | uuid | wajib untuk `SECTOR_ADMIN`; untuk `AGENCY_OFFICER` bila personel Polsek | |
| `agencyId` | uuid | untuk `AGENCY_OFFICER` bila petugas instansi | `AGENCY_OFFICER` wajib tepat satu dari `agencyId` atau `policeSectorId` |

Respons `201`: `{ "message": "Akun petugas ditambahkan", "officer": {...}, "initialPassword": "Ab3dEf7hJk" }`. Kata sandi awal (10 karakter) hanya muncul sekali di respons ini.

Galat: `422`, `409 PHONE_TAKEN`.

### `PATCH /api/officers/:id` — Mengubah akun

Body sama dengan tambah (semua field dikirim lagi). Kata sandi tidak berubah. Respons `200`: `{ "message": "Akun petugas diperbarui", "officer": {...} }`. Galat: `404`, `422`, `409 PHONE_TAKEN`.

### `POST /api/officers/:id/deactivate` — Menonaktifkan akun

Respons `200`: `{ "message": "Akun petugas dinonaktifkan", "officer": {...} }`. Akun tidak bisa masuk dan token lamanya langsung ditolak (`401 ACCOUNT_INACTIVE`). Galat: `404`, `409 ALREADY_INACTIVE`.

---

## 12. Akun uji (lingkungan pengembangan saja)

Dibuat oleh `bun run db:migrate` (seed). Kata sandi semua akun: `LaporApi#2026` (bisa diganti lewat `SEED_PASSWORD`).

| Peran | Nomor HP |
|---|---|
| Admin Polres | `081100000001` |
| Admin Polsek Sekadau Hilir | `081100000002` |
| Petugas BPBD (Android) | `081100000003` |
| Petugas Polres Sekadau (Android) | `081100000004` |
| Personel Polsek Sekadau Hilir (Android) | `081100000005` |

Akun Warga dibuat sendiri lewat `POST /api/auth/register`.

---

## 13. Hal yang belum ada di API

- Pembatalan laporan oleh Warga (masukan dosen 25 Nov): belum di requirement mobile v0.7 maupun kode.
- Push notification (FCM, P-08) dan `POST /devices`: notifikasi baru tersimpan di basis data.
- Lupa kata sandi (P-11).
- Swagger/OpenAPI otomatis dari Elysia: belum dipasang. Kontrak per use case ada di `specs/<fitur>/contracts/openapi.yaml`.
