# Dokumentasi Endpoint API untuk Aplikasi Android Lapor Api

Versi: 2 Desember 2026. Disusun dari kode repo `laporapi-api-web` setelah PR #9 dan #10 (penyelarasan requirement aplikasi mobile v0.7 dan BPMN to-be), ditambah pemenuhan "Permintaan Tim Mobile ke Tim Web" 2 Desember 2026 (lihat bagian 10).

Dokumen ini hanya memuat endpoint yang dipakai aplikasi Android, yaitu untuk peran **Warga** (`CITIZEN`), **Petugas Polres** (`POLICE_OFFICER`), dan **Petugas Instansi** (`AGENCY_OFFICER`, termasuk personel Polsek). Endpoint web untuk Admin Polres dan Admin Polsek ada di `dokumentasi-endpoint-api.md`.

---

## 1. Ketentuan umum

| Hal | Ketentuan |
|---|---|
| Alamat dasar | `http://<host>:3000`. Semua endpoint diawali `/api`. Dari emulator Android, host laptop = `10.0.2.2`. |
| Format | JSON (`Content-Type: application/json`), kecuali kirim laporan (`multipart/form-data`) dan foto (berkas gambar). |
| Masuk | `POST /api/auth/login` dengan `"channel": "android"`. |
| Token | JWT, kirim di header `Authorization: Bearer <token>` pada semua endpoint kecuali `register` dan `login`. Berlaku **12 jam**; waktu habisnya ada di `expiresAt`. Tidak ada refresh token: bila `401 TOKEN_EXPIRED`, arahkan pengguna ke layar Masuk. |
| Waktu | ISO 8601 UTC, misalnya `2026-11-30T05:30:00.000Z`. Tampilkan dalam WIB di aplikasi. |
| ID | UUID. Nomor laporan untuk tampilan berbentuk `LA-0001`. Endpoint memakai UUID (`id`), bukan nomor laporan. |
| Nomor HP | Dinormalkan ke `08…` (`+62812…`, `62812…`, `0812-…` diterima). |
| Status | Huruf besar (`RECEIVED`, …). Setiap respons yang memuat `status` juga memuat `statusLabel` (teks Indonesia siap tampil). |

### 1.1 Peran di Android

| `role` | Aktor | Ciri akun |
|---|---|---|
| `CITIZEN` | Warga | daftar sendiri lewat aplikasi |
| `POLICE_OFFICER` | Petugas Polres | dibuat Admin Polres |
| `AGENCY_OFFICER` | Petugas Instansi | dibuat Admin Polres; `agency` terisi |
| `AGENCY_OFFICER` | Personel Polsek | dibuat Admin Polres; `policeSector` terisi, `agency` `null` |

Akun `ADMIN` dan `SECTOR_ADMIN` ditolak bila masuk dengan `channel: "android"` (`403 CHANNEL_NOT_ALLOWED`). Aplikasi dapat memilih menu dari `user.role` di respons login.

### 1.2 Status laporan

| `status` | `statusLabel` | Diubah oleh |
|---|---|---|
| `RECEIVED` | Laporan Diterima | sistem, saat laporan dikirim |
| `VERIFIED` | Laporan Diverifikasi | Admin Polres (web) |
| `REJECTED` | Laporan Ditolak | Admin Polres (web), hanya dari `RECEIVED`; status akhir |
| `ASSIGNED` | Petugas Ditugaskan | Admin Polres (web), saat disposisi dan menugaskan Petugas Polres |
| `IN_PROGRESS` | Penanganan Berlangsung | Petugas Polres yang ditugaskan (Android) |
| `RESOLVED` | Penanganan Selesai | Petugas Polres yang ditugaskan (Android); menunggu konfirmasi Warga |
| `CLOSED` | Laporan Ditutup | Warga pelapor (Android), atau otomatis 72 jam setelah `RESOLVED`; status akhir |

Urutan: `RECEIVED → VERIFIED → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED`, hanya maju satu tahap. Laporan tidak dibuka ulang. Dokumen mobile v0.7 (NFR-08) memakai huruf kecil; aplikasi perlu memetakan ke nilai huruf besar ini.

Prioritas Kejadian (`priority`): `EMERGENCY` (Darurat) atau `NON_EMERGENCY` (Tidak Darurat), ditetapkan Admin Polsek; bisa `null`.

### 1.3 Laporan ganda

Laporan baru yang berjarak ≤ 50 m dari Kejadian yang masih terbuka (dan belum `RESOLVED`) digabung ke Kejadian itu: `isDuplicate: true`, status mengikuti laporan utama. Semua aksi status berlaku untuk seluruh laporan dalam Kejadian.

### 1.4 Bentuk galat

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Data tidak valid", "fields": { "phoneNumber": "Nomor HP wajib diisi" } } }
```

`message` sudah berbahasa Indonesia dan boleh langsung ditampilkan. `fields` hanya ada pada galat validasi (per kolom formulir).

| HTTP | `code` | Arti / tindakan di aplikasi |
|---|---|---|
| 401 | `UNAUTHENTICATED` | tanpa token atau token tidak sah → layar Masuk |
| 401 | `TOKEN_EXPIRED` | token habis (12 jam) → layar Masuk |
| 401 | `ACCOUNT_INACTIVE` | akun dinonaktifkan Admin → keluar, tampilkan pesan |
| 403 | `FORBIDDEN` | peran tidak berhak atau bukan laporan miliknya |
| 404 | `NOT_FOUND` | data tidak ada |
| 409 | (lihat tiap endpoint) | bentrok status, tampilkan `message` lalu muat ulang detail |
| 422 | `VALIDATION_ERROR` | isian salah, tampilkan `fields` di bawah kolom |
| 500 | `INTERNAL_ERROR` | kesalahan server |

---

## 2. Ringkasan endpoint Android

| Method | Path | Warga | Petugas Polres | Petugas Instansi |
|---|---|:-:|:-:|:-:|
| POST | `/api/auth/register` | ✓ | | |
| POST | `/api/auth/login` | ✓ | ✓ | ✓ |
| GET | `/api/auth/me` | ✓ | ✓ | ✓ |
| POST | `/api/reports` | ✓ | | |
| GET | `/api/reports/mine` | ✓ | | |
| GET | `/api/areas/check` | ✓ | | |
| GET | `/api/assignments` | | ✓ | ✓ |
| GET | `/api/reports/:id` | ✓ (miliknya) | ✓ (yang ditugaskan) | ✓ (yang didisposisikan) |
| GET | `/api/reports/:id/photo` | ✓ | ✓ | ✓ |
| POST | `/api/reports/:id/status` | | ✓ | |
| POST | `/api/reports/:id/resolve` | | ✓ | |
| POST | `/api/reports/:id/close` | ✓ | | |
| GET | `/api/notifications` | ✓ | ✓ | ✓ |
| POST | `/api/notifications/:id/read` | ✓ | ✓ | ✓ |
| POST | `/api/devices` | ✓ | ✓ | ✓ |

Petugas Instansi hanya melihat; tidak ada tindakan status (BR-18).

### 2.1 Padanan dengan contoh endpoint di dokumen kebutuhan API mobile

| Contoh di dokumen mobile | Endpoint sebenarnya |
|---|---|
| `POST /auth/register` | `POST /api/auth/register` |
| `POST /auth/login` | `POST /api/auth/login` (+ `channel: "android"`) |
| `POST /reports` | `POST /api/reports` |
| `GET /reports` (riwayat Warga) | `GET /api/reports/mine` |
| `GET /reports/{no}` | `GET /api/reports/:id` (memakai UUID, bukan nomor laporan) |
| `POST /incidents/{id}/close` | `POST /api/reports/:id/close` |
| `GET /assignments` | `GET /api/assignments` |
| `GET /incidents/{id}` | `GET /api/reports/:id` |
| `PATCH /incidents/{id}/status` | `POST /api/reports/:id/status` (method POST) |
| `GET /notifications` | `GET /api/notifications` |
| `POST /devices` (token FCM) | **belum ada**, menunggu kesepakatan P-08 |

Path memakai `reports/:id` untuk semua aksi. ID laporan mana pun dalam satu Kejadian boleh dipakai; untuk petugas, pakai `reportId` dari `GET /api/assignments`.

---

## 3. Akun dan sesi

### 3.1 `POST /api/auth/register` — Daftar akun Warga

Publik. Akun yang dibuat selalu `CITIZEN`.

| Field | Tipe | Wajib | Aturan |
|---|---|---|---|
| `name` | string | ya | 2–100 karakter |
| `phoneNumber` | string | ya | nomor seluler Indonesia, unik |
| `password` | string | ya | 8–200 karakter |
| `address` | string | ya | maks. 200 karakter (wajib sejak mobile v0.7) |

```json
{ "name": "Budi", "phoneNumber": "081234567890", "password": "rahasia123", "address": "Desa Mungguk, Sekadau Hilir" }
```

Respons `201`:

```json
{
  "user": {
    "id": "uuid", "name": "Budi", "phoneNumber": "081234567890", "address": "Desa Mungguk, Sekadau Hilir",
    "role": "CITIZEN", "isActive": true, "policeSectorId": null, "agencyId": null, "createdAt": "..."
  }
}
```

Pendaftaran tidak langsung memberi token; lanjutkan ke `login`.

Galat: `422 VALIDATION_ERROR`, `409 ALREADY_REGISTERED` ("Nomor HP sudah terdaftar").

### 3.2 `POST /api/auth/login` — Masuk

```json
{ "phoneNumber": "081234567890", "password": "rahasia123", "channel": "android" }
```

Respons `200`:

```json
{
  "token": "eyJhbGciOi...",
  "expiresAt": "2026-11-30T17:30:00.000Z",
  "user": {
    "id": "uuid", "name": "Budi", "phoneNumber": "081234567890", "address": "Desa Mungguk, Sekadau Hilir",
    "role": "CITIZEN", "policeSector": null, "agency": null
  }
}
```

- Petugas Instansi: `agency: { "id", "name" }`.
- Personel Polsek: `policeSector: { "id", "name" }`, `agency: null`.
- Petugas Polres: keduanya `null`.

Simpan `token` dan `expiresAt` (misalnya di EncryptedSharedPreferences/DataStore).

Galat: `422 VALIDATION_ERROR` (termasuk `channel` bukan `web`/`android`), `401 INVALID_CREDENTIALS` ("Nomor HP atau kata sandi salah"), `403 ACCOUNT_INACTIVE`, `403 CHANNEL_NOT_ALLOWED` ("Akun admin hanya dapat dipakai di aplikasi web").

### 3.3 `GET /api/auth/me` — Pengguna yang sedang masuk

Respons `200`: `{ "user": { ...sama seperti user pada login } }`. Cocok untuk memeriksa token saat aplikasi dibuka. Galat: `401`.

---

## 4. Warga

### 4.1 `POST /api/reports` — Kirim laporan karhutla

Body `multipart/form-data`:

| Field | Tipe | Wajib | Aturan |
|---|---|---|---|
| `photo` | berkas | ya | JPEG, PNG, WebP atau HEIC (dicek dari isi berkas), maks. 10 MB. Kirim berkas asli agar EXIF GPS terbaca. |
| `deviceLat` | angka (teks) | tidak* | -90 s.d. 90, berpasangan dengan `deviceLng` |
| `deviceLng` | angka (teks) | tidak* | -180 s.d. 180 |
| `gpsAccuracy` | angka (teks) | tidak | meter, ≥ 0 |
| `reportedAt` | string | tidak | ISO 8601; bila kosong dipakai waktu server |
| `description` | string | tidak | maks. 300 karakter, dihitung per karakter (*code point*): satu emoji = 1 |
| `clientId` | string | tidak | maks. 100; UUID buatan aplikasi agar kirim ulang (sinyal putus) tidak membuat laporan ganda |

\* Lokasi utama dari GPS perangkat. Bila tidak dikirim, dipakai koordinat EXIF foto. Bila keduanya tidak ada → `LOCATION_UNAVAILABLE`. Bila keduanya ada dan selisihnya > 50 m, laporan tetap diterima dengan `hasLocationMismatch: true`.

Contoh Retrofit:

```kotlin
@Multipart
@POST("api/reports")
suspend fun submitReport(
    @Part photo: MultipartBody.Part,             // name = "photo"
    @Part("deviceLat") deviceLat: RequestBody?,
    @Part("deviceLng") deviceLng: RequestBody?,
    @Part("gpsAccuracy") gpsAccuracy: RequestBody?,
    @Part("reportedAt") reportedAt: RequestBody?,
    @Part("description") description: RequestBody?,
    @Part("clientId") clientId: RequestBody?,
): SubmitReportResponse
```

Respons `201` (baru) atau `200` (kirim ulang dengan `clientId` yang sama → laporan lama dikembalikan):

```json
{
  "message": "Laporan LA-0012 terkirim, sedang diverifikasi",
  "report": {
    "id": "uuid", "reportNumber": "LA-0012",
    "status": "RECEIVED", "statusLabel": "Laporan Diterima",
    "incidentId": "uuid", "isDuplicate": false, "primaryReportNumber": null,
    "latitude": -0.0345, "longitude": 110.9512, "locationSource": "DEVICE", "gpsAccuracy": 8,
    "photoCoordinate": null, "photoCoordinateNote": "Koordinat foto tidak tersedia",
    "hasLocationMismatch": false, "locationMismatchMeters": null,
    "district": { "id": "uuid", "name": "Sekadau Hilir" },
    "policeSector": { "id": "uuid", "name": "Polsek Sekadau Hilir" }, "policeSectorNote": null,
    "description": "Asap tebal di belakang kebun",
    "reportedAt": "...", "receivedAt": "..."
  }
}
```

Laporan ganda: `isDuplicate: true`, `primaryReportNumber` terisi, `message` = "Laporan Anda tergabung dengan laporan lain di lokasi yang sama".

Galat: `422 VALIDATION_ERROR`, `422 LOCATION_UNAVAILABLE` ("Lokasi tidak terdeteksi, aktifkan GPS lalu kirim ulang"), `422 OUTSIDE_SERVICE_AREA` (di luar Kabupaten Sekadau; ada `"emergencyNumber": "110"` untuk tombol panggil), `403` bila bukan Warga.

### 4.2 `GET /api/reports/mine` — Riwayat laporan

Query opsional `status` (salah satu status, atau `ALL`). Terbaru lebih dulu.

```json
{
  "reports": [
    {
      "id": "uuid", "reportNumber": "LA-0012", "reportedAt": "...", "receivedAt": "...",
      "district": { "name": "Sekadau Hilir" },
      "photoUrl": "/api/reports/uuid/photo",
      "status": "RESOLVED", "statusLabel": "Penanganan Selesai",
      "isDuplicate": false, "primaryReportNumber": null
    }
  ]
}
```

### 4.3 `GET /api/reports/:id` — Detail laporan (bentuk Warga)

Hanya laporan milik Warga itu (selain itu `403`).

```json
{
  "report": {
    "id": "uuid", "reportNumber": "LA-0012",
    "status": "RESOLVED", "statusLabel": "Penanganan Selesai",
    "photoUrl": "/api/reports/uuid/photo",
    "latitude": -0.0345, "longitude": 110.9512,
    "gpsAccuracy": 8,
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
    "handlingAgencies": [ { "name": "BPBD Kabupaten Sekadau" }, { "name": "Manggala Agni" } ],
    "resolvedAt": "2026-11-30T08:00:00.000Z",
    "autoCloseAt": "2026-12-03T08:00:00.000Z",
    "canClose": true
  },
  "hotspots": null
}
```

| Field | Keterangan |
|---|---|
| `gpsAccuracy` | akurasi GPS perangkat saat melapor (meter), sama dengan yang dikirim; `null` bila tidak dikirim |
| `history` | hanya perubahan status (tanpa kegiatan internal petugas) |
| `rejection` | bila `REJECTED`: `{ "code": "PRANK", "reason": "Laporan iseng", "note": null }` |
| `handlingOfficer` | Petugas Polres yang ditugaskan (nama saja, tanpa nomor HP dan posisi), atau `null` |
| `handlingAgencies` | instansi penerima disposisi |
| `resolvedAt` | waktu dinyatakan Penanganan Selesai, atau `null` |
| `autoCloseAt` | batas konfirmasi Warga (hanya saat `RESOLVED`), selain itu `null` |
| `canClose` | `true` hanya saat `RESOLVED` → tampilkan tombol **Nyatakan Pemadaman Selesai** |

Kode alasan penolakan: `CONTROLLED_BURNING`, `LOCATION_MISMATCH`, `UNCLEAR_PHOTO`, `PRANK`, `OTHER`.

### 4.4 `POST /api/reports/:id/close` — Nyatakan pemadaman selesai (UC-13)

Tanpa body. Hanya saat `RESOLVED`. Boleh dikirim pelapor mana pun dalam Kejadian; konfirmasi pertama menutup seluruh Kejadian.

Respons `200`:

```json
{ "message": "Laporan ditutup. Terima kasih atas konfirmasi Anda", "report": { "id": "uuid", "status": "CLOSED", "statusLabel": "Laporan Ditutup" } }
```

Galat: `404`, `403` (bukan laporan miliknya), `409 NOT_RESOLVED` ("Pemadaman belum dinyatakan selesai oleh Petugas Polres"), `409 ALREADY_CLOSED`, `409 ALREADY_PROCESSED` (sudah ditolak). Galat 409 memuat `currentStatus` dan `currentStatusLabel`.

Tanpa konfirmasi dalam 72 jam setelah `RESOLVED`, sistem menutup laporan otomatis dengan catatan "Ditutup otomatis setelah 3 hari tanpa konfirmasi Warga".

---

## 5. Petugas Polres dan Petugas Instansi

### 5.1 `GET /api/assignments` — Daftar tugas

Peran: `POLICE_OFFICER`, `AGENCY_OFFICER`. Query opsional `status` (atau `ALL`). Maks. 200, terbaru lebih dulu.

Isi daftar:
- Petugas Polres: Kejadian yang ditugaskan kepadanya oleh Admin Polres.
- Petugas Instansi: Kejadian yang didisposisikan ke instansinya (disposisi selalu ke seluruh instansi).
- Personel Polsek: Kejadian tempat ia dikerahkan Admin Polsek, dan Kejadian di wilayah Polseknya yang sudah didisposisikan.

```json
{
  "assignments": [
    {
      "incidentId": "uuid", "reportId": "uuid", "reportNumber": "LA-0012",
      "status": "ASSIGNED", "statusLabel": "Petugas Ditugaskan",
      "priority": "EMERGENCY", "priorityLabel": "Darurat",
      "latitude": -0.0345, "longitude": 110.9512,
      "district": { "name": "Sekadau Hilir" },
      "reportedAt": "...",
      "source": "POLICE_OFFICER",
      "assignedAt": "...",
      "withdrawn": false, "withdrawnAt": null,
      "canUpdateStatus": true
    }
  ]
}
```

| Field | Keterangan |
|---|---|
| `source` | `POLICE_OFFICER` (ditugaskan Admin Polres), `SECTOR_PERSONNEL` (dikerahkan Admin Polsek), `DISPOSITION` (dari disposisi instansi) |
| `assignedAt` | waktu paling awal dari penugasan dan disposisi untuk petugas itu |
| `withdrawn` | personel Polsek yang sudah ditarik Admin Polsek |
| `canUpdateStatus` | `true` hanya untuk Petugas Polres yang ditugaskan dan status `ASSIGNED`/`IN_PROGRESS` → tampilkan tombol aksi |

Galat: `403` (peran lain), `422` (`status` tidak dikenal).

### 5.2 `GET /api/reports/:id` — Detail laporan (bentuk petugas)

Petugas Polres: Kejadian yang ditugaskan kepadanya. Petugas Instansi/personel Polsek: sesuai cakupan di 5.1. Selain itu `403`.

```json
{
  "report": {
    "id": "uuid", "reportNumber": "LA-0012",
    "status": "ASSIGNED", "statusLabel": "Petugas Ditugaskan",
    "photoUrl": "/api/reports/uuid/photo",
    "latitude": -0.0345, "longitude": 110.9512,
    "locationSource": "DEVICE",
    "deviceCoordinate": { "latitude": -0.0345, "longitude": 110.9512 }, "gpsAccuracy": 8,
    "photoCoordinate": null, "photoCoordinateNote": "Koordinat foto tidak tersedia",
    "hasLocationMismatch": false, "locationMismatchMeters": null, "locationMismatchNote": null,
    "district": { "id": "uuid", "name": "Sekadau Hilir" },
    "policeSector": { "id": "uuid", "name": "Polsek Sekadau Hilir" }, "policeSectorNote": null,
    "reportedAt": "...", "receivedAt": "...",
    "description": "Asap tebal di belakang kebun",
    "reporter": { "name": "Budi", "phoneNumber": "081234567890" },
    "incident": { "id": "uuid", "isOpen": true, "openedAt": "...", "closedAt": null },
    "isDuplicate": false, "primaryReport": null,
    "duplicates": [ { "id": "uuid", "reportNumber": "LA-0013", "reportedAt": "...", "status": "ASSIGNED", "reporterName": "Siti" } ],
    "history": [
      { "id": "uuid", "type": "STATUS", "status": "ASSIGNED", "statusLabel": "Petugas Ditugaskan", "activity": null, "activityLabel": null,
        "note": "Petugas Polres: Petugas Polres Sekadau", "actorName": "Admin Polres Sekadau", "actorRole": "ADMIN", "createdAt": "..." },
      { "id": "uuid", "type": "ACTIVITY", "status": null, "statusLabel": null, "activity": "DISPOSITION_SENT", "activityLabel": "Disposisi ke seluruh instansi",
        "note": "Disposisi ke ...", "actorName": "Admin Polres Sekadau", "actorRole": "ADMIN", "createdAt": "..." }
    ],
    "rejection": null,
    "priority": { "value": "EMERGENCY", "label": "Darurat", "setAt": "...", "setBy": "Admin Polsek Sekadau Hilir" },
    "sectorPersonnel": [ { "id": "uuid", "name": "Personel Polsek Sekadau Hilir", "phoneNumber": null, "assignedAt": "...", "assignedBy": "Admin Polsek Sekadau Hilir", "withdrawnAt": null } ],
    "dispositions": [ { "agency": { "id": "uuid", "name": "BPBD Kabupaten Sekadau" }, "dispatchedAt": "...", "dispatchedBy": "Admin Polres Sekadau", "note": null } ],
    "policeOfficer": { "id": "uuid", "name": "Petugas Polres Sekadau", "phoneNumber": null, "assignedAt": "...", "assignedBy": "Admin Polres Sekadau" },
    "resolvedAt": null, "autoCloseAt": null
  },
  "hotspots": { "available": true, "note": null, "radiusKm": 5, "dayRange": 2, "count": 0, "nearestMeters": null, "hotspots": [] }
}
```

Nomor HP yang terlihat (NFR-09 mobile):

| Data | Petugas Polres | Petugas Instansi / personel Polsek |
|---|---|---|
| `reporter.phoneNumber` (pelapor) | terlihat | `null` |
| `policeOfficer.phoneNumber` | `null` | terlihat (untuk koordinasi) |
| `sectorPersonnel[].phoneNumber` | `null` | `null` |

`priority` dan `policeOfficer` bisa `null`. `hotspots` adalah petunjuk titik panas NASA FIRMS radius 5 km, 2 hari; bila layanan tidak terjangkau `available: false`.

Nilai `activity` di `history`: `FIELD_CHECK_REQUESTED`, `PRIORITY_SET`, `SECTOR_PERSONNEL_ASSIGNED`, `SECTOR_PERSONNEL_WITHDRAWN`, `DISPOSITION_SENT` (dan kode lama sebelum 30 Nov yang tetap punya `activityLabel`). Tampilkan `activityLabel`.

### 5.3 `POST /api/reports/:id/status` — Ubah status (Petugas Polres)

Peran: `POLICE_OFFICER` yang ditugaskan pada Kejadian itu.

| Field | Tipe | Wajib | Aturan |
|---|---|---|---|
| `nextStatus` | string | ya | `IN_PROGRESS` (tiba di lokasi, mulai pemadaman) atau `RESOLVED` (pemadaman selesai) |
| `note` | string | tidak | maks. 500 karakter |

```json
{ "nextStatus": "IN_PROGRESS", "note": "Tiba di lokasi bersama BPBD" }
```

Respons `200`:

```json
{ "message": "Status menjadi Penanganan Berlangsung", "report": { "id": "uuid", "status": "IN_PROGRESS", "statusLabel": "Penanganan Berlangsung" } }
```

Untuk `RESOLVED`: `"message": "Penanganan selesai, menunggu konfirmasi Warga"`, status `RESOLVED`. Warga pelapor menerima notifikasi untuk mengonfirmasi.

Galat:
- `403 FORBIDDEN` (bukan Petugas Polres), `403 NOT_ASSIGNED` ("Anda bukan Petugas Polres yang ditugaskan pada laporan ini").
- `422 VALIDATION_ERROR`: `nextStatus` kosong/tidak dikenal, atau selain `IN_PROGRESS`/`RESOLVED`.
- `409 INVALID_TRANSITION`: tidak maju satu tahap (misalnya `RESOLVED` dari `ASSIGNED`), atau status sudah akhir. Ada `currentStatus`, `currentStatusLabel`.
- `404`.

### 5.4 `POST /api/reports/:id/resolve` — Bentuk singkat penyelesaian

Sama dengan `POST /api/reports/:id/status` dengan `nextStatus: "RESOLVED"`. Body opsional `{ "note": "..." }`. Hanya dari `IN_PROGRESS`. Respons dan galat sama dengan 5.3.

---

## 6. Bersama

### 6.1 `GET /api/reports/:id/photo` — Foto laporan

Cakupan sama dengan detail. Respons `200` berupa berkas gambar (`Cache-Control: private, max-age=3600`). URL ini butuh header `Authorization`, jadi muat dengan klien yang menambahkan token. Contoh Coil:

```kotlin
val imageLoader = ImageLoader.Builder(context)
    .okHttpClient { okHttpClientWithAuthInterceptor }
    .build()
// model = BASE_URL + report.photoUrl
```

### 6.2 `GET /api/notifications` — Daftar notifikasi

Maks. 100 terbaru.

```json
{
  "notifications": [
    { "id": "uuid", "reportId": "uuid", "title": "Laporan LA-0012: pemadaman selesai, mohon konfirmasi",
      "body": "Petugas Polres ... menyatakan pemadaman selesai. ...", "isRead": false, "createdAt": "..." }
  ]
}
```

Ketuk notifikasi → `POST /api/notifications/:id/read` → buka `GET /api/reports/{reportId}`.

Notifikasi yang diterima aplikasi Android:

| Penerima | Kapan |
|---|---|
| Warga | laporan diverifikasi, ditolak, petugas ditugaskan, penanganan berlangsung, pemadaman selesai (minta konfirmasi), laporan ditutup otomatis |
| Petugas Polres | penugasan baru, laporan ditutup |
| Petugas Instansi / personel Polsek | disposisi baru, pemadaman selesai |
| Personel Polsek | juga: **siaga darurat** saat Admin Polsek menandai laporan di wilayah Polseknya sebagai Darurat (semua personel Polsek itu), penugasan darurat dari Admin Polsek (bisa sebelum laporan diverifikasi), penarikan personel bila laporan ditolak |

Setiap notifikasi di daftar ini juga dikirim lewat push FCM ke perangkat penerima yang terdaftar (`POST /api/devices`, bagian 6.4). Notifikasi perubahan status untuk Warga dikirim **satu per Warga per perubahan**: bila Warga punya dua laporan dalam satu kejadian, `reportId` = laporan terbaru miliknya pada kejadian itu.

### 6.3 `POST /api/notifications/:id/read`

Respons `200`: `{ "notification": { ...isRead: true } }`. Galat `404` bila bukan milik pengguna.

### 6.4 `POST /api/devices` — Daftarkan perangkat untuk push

Panggil setiap kali berhasil masuk dan setiap kali aplikasi dibuka dengan sesi tersimpan. Semua peran Android.

```http
POST /api/devices
Authorization: Bearer <token>
Content-Type: application/json

{ "token": "<token FCM perangkat>", "platform": "android" }
```

Respons `200`: `{ "message": "Perangkat terdaftar", "device": { "platform": "android", "createdAt": "...", "updatedAt": "..." } }`.

| Aturan | Keterangan |
|---|---|
| Pemilik perangkat | satu token hanya milik akun yang terakhir mendaftarkannya; token yang sama dari akun lain memindah kaitannya, jadi notifikasi akun sebelumnya tidak lagi sampai ke HP itu |
| Idempoten | token dan akun yang sama dikirim berulang tidak membuat data ganda |
| Galat | `401` sesi tidak sah; `422` `fields.token` "Token perangkat wajib diisi" atau `fields.platform` "Platform harus android" |
| Token kedaluwarsa | token yang ditolak FCM (tidak terdaftar lagi) dihapus server; aplikasi cukup mendaftar ulang saat dibuka |

Isi pesan push (FCM HTTP v1), satu pesan per notifikasi per perangkat:

```json
{
  "message": {
    "token": "<token perangkat>",
    "notification": { "title": "<sama persis dengan title di GET /api/notifications>", "body": "<sama persis dengan body>" },
    "data": { "id": "<id notifikasi>", "reportId": "<reportId notifikasi>", "recipientId": "<id pengguna penerima>", "createdAt": "2026-12-02T03:02:05.123Z" },
    "android": { "priority": "high" }
  }
}
```

Semua nilai `data` berupa string, tanpa tombol aksi. Bandingkan `recipientId` dengan pengguna yang sedang masuk sebelum membuka detail laporan. Push dikirim sesaat (± 1 detik) setelah notifikasi tersimpan. Bila server belum diberi kredensial Firebase, push dilewati, tetapi notifikasi tetap ada di `GET /api/notifications`.

---

## 7. Alur singkat

**Warga:** register → login (`channel: android`) → kirim laporan → riwayat (`/mine`) → detail → bila `canClose` true, `POST /close`.

**Petugas Polres:** login → `GET /api/assignments` → detail → tiba di lokasi: `status` `IN_PROGRESS` → api padam: `status` `RESOLVED` (atau `/resolve`) → menunggu Warga menutup.

**Petugas Instansi / personel Polsek:** login → `GET /api/assignments` → detail (lihat lokasi, prioritas, Petugas Polres dan nomornya). Tanpa tindakan status.

---

## 8. Akun uji (lingkungan pengembangan)

Dibuat oleh `bun run db:migrate`. Kata sandi semua akun: `LaporApi#2026`.

| Peran | Nomor HP | Kanal |
|---|---|---|
| Petugas BPBD (`AGENCY_OFFICER`) | `081100000003` | Android |
| Petugas Polres Sekadau (`POLICE_OFFICER`) | `081100000004` | Android |
| Personel Polsek Sekadau Hilir (`AGENCY_OFFICER`, bersatuan Polsek) | `081100000005` | Android |
| Admin Polres (`ADMIN`) | `081100000001` | web saja |
| Admin Polsek Sekadau Hilir (`SECTOR_ADMIN`) | `081100000002` | web saja |

Akun Warga dibuat lewat `POST /api/auth/register`. Untuk menguji alur petugas, laporan perlu diverifikasi dan didisposisikan lebih dulu oleh Admin Polres di aplikasi web.

---

## 9. Belum ada di API

- Pembatalan laporan oleh Warga: belum ada di requirement mobile v0.7 maupun kode.
- Refresh token: belum ada; masuk ulang setelah 12 jam.

---

## 10. Perubahan 2 Desember 2026 (permintaan tim mobile)

| No | Permintaan | Hasil |
|---|---|---|
| 1 | `POST /api/devices` dan push FCM | dibuat (bagian 6.4); push aktif setelah kredensial Firebase dipasang di server |
| 2 | `gpsAccuracy` di detail Warga | ditambahkan (bagian 4.3) |
| 3 | batas 300 karakter per *code point* | diterapkan; emoji dihitung 1 |
| 4 | satu notifikasi per Warga per perubahan status | diterapkan; `reportId` = laporan terbaru Warga pada kejadian |
| 5 | `assignedAt` paling awal | `GET /api/assignments` mengirim waktu paling awal dari penugasan dan disposisi untuk petugas itu |
| 6 | penerima notifikasi penugasan dan penarikan personel Polsek | sudah sesuai: hanya personel yang ditugaskan; disposisi ke seluruh Petugas Instansi termasuk personel Polsek wilayah kejadian |

Teks catatan riwayat "Ditutup otomatis setelah 3 hari tanpa konfirmasi Warga" tidak diubah.

### Tambahan 2 Desember 2026 (b): siaga darurat

Saat Admin Polsek menetapkan prioritas **Darurat**, seluruh personel Polsek aktif di wilayah kejadian menerima notifikasi (dan push) berjudul `Siaga darurat: laporan LA-xxxx`. Personel itu boleh membuka `GET /api/reports/:id` (bentuk petugas, tanpa nomor HP pelapor) selama kejadian berprioritas Darurat, walau belum ditugaskan. Kejadian ini belum muncul di `GET /api/assignments` sampai personel ditugaskan atau kejadian didisposisikan.

### Tambahan 3 Desember 2026 (butir 7): `GET /api/areas/check` — Pemeriksaan wilayah sebelum melapor

Hanya Warga. Untuk lencana di Beranda: apakah koordinat Warga berada di Kabupaten Sekadau.

```http
GET /api/areas/check?lat=-0.0312&lng=110.9876
Authorization: Bearer <token>
```

Respons `200`: `{ "inside": true, "district": { "name": "Sekadau Hilir" } }`; di luar wilayah `{ "inside": false, "district": null }`.

| Kode | Arti |
|---|---|
| `200` | hasil pemeriksaan (`inside` selalu boolean) |
| `422 VALIDATION_ERROR` | `fields.lat` / `fields.lng`: "… wajib diisi", "… harus berupa angka", atau "… harus di antara -90 dan 90" / "-180 dan 180" |
| `401` | token tidak sah |
| `403` | bukan Warga |

Memakai pemeriksaan yang sama dengan `POST /api/reports`: titik `inside: true` tidak ditolak `OUTSIDE_SERVICE_AREA`, dan sebaliknya. Tanpa efek samping; koordinat tidak disimpan (jawaban `Cache-Control: no-store`).
