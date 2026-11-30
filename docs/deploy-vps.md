# Panduan Deploy Lapor Api ke VPS

Panduan ini membawa repo `laporapi-api-web` (cabang `main`) dari VPS kosong yang baru berisi Bun sampai API dan aplikasi web berjalan di HTTPS, hidup otomatis setelah VPS dinyalakan ulang, dan siap dipakai aplikasi Android.

## Asumsi

- VPS memakai **Ubuntu 24.04 LTS** (22.04 juga bisa; bedanya hanya versi PostgreSQL dari apt). Repo tidak menunjuk sistem operasi tertentu.
- Anda masuk lewat SSH sebagai pengguna yang punya `sudo`.
- Anda punya **domain** dan bisa menambah DNS record. Contoh di panduan ini:
  - `lapor.contoh.id` untuk aplikasi web (Admin Polres dan Admin Polsek)
  - `api.lapor.contoh.id` untuk API (dipakai web dan aplikasi Android)

  Ganti keduanya dengan domain Anda. Bila belum punya domain, lihat [Tanpa domain](#tanpa-domain).
- Bun sudah terpasang (versi 1.4 atau lebih baru; cek dengan `bun --version`).

## Gambaran susunan

```
Internet ──443──> Caddy (HTTPS otomatis)
                   ├── lapor.contoh.id      ──> web SvelteKit  127.0.0.1:3001
                   └── api.lapor.contoh.id  ──> API Elysia     127.0.0.1:3000 ──> PostgreSQL :5432 (lokal)
                                                     └── foto laporan: /var/lib/laporapi/uploads
```

Web memanggil API dari sisi server (`API_URL`), jadi peramban Admin tidak langsung memanggil API. Aplikasi Android memanggil API langsung lewat `https://api.lapor.contoh.id`.

Hal yang perlu diketahui dari kode:

| Hal | Nilai di repo |
|---|---|
| Variabel API | `PORT` (bawaan 3000), `DATABASE_URL`, `JWT_SECRET`, `TOKEN_TTL_SECONDS` (bawaan 43200 = 12 jam), `UPLOAD_DIR` (bawaan `apps/api/uploads`), `MAX_PHOTO_BYTES` (bawaan 10 MB), `FIRMS_MAP_KEY` (opsional, hotspot NASA FIRMS), `AUTO_CLOSE_HOURS` (bawaan 72, jangan diubah di produksi) |
| Variabel seed | `SEED_PASSWORD` (kata sandi akun petugas awal; bawaan `LaporApi#2026`) |
| Variabel web | `API_URL`, ditambah variabel adapter-node: `PORT`, `HOST`, `ORIGIN` |
| Penutupan otomatis 3 hari | Berjalan **di dalam proses API** (dicek tiap 1 menit). Tidak perlu cron, cukup API tetap hidup. |
| Foto laporan | Disimpan sebagai berkas di `UPLOAD_DIR/reports/`, path-nya dicatat di basis data. Folder ini wajib ikut dicadangkan. |
| Siaran langsung dasbor | API `/api/stream` dan web `/dashboard/stream` memakai Server-Sent Events, jadi proxy tidak boleh menahan (buffer) respons. Caddy sudah menangani ini. |
| Migrasi | `bun run db:migrate` menjalankan berkas `apps/api/migrations/*.sql` yang belum tercatat di tabel `schema_migrations`. Aman dijalankan berulang. |
| Seed | `bun run db:seed` mengisi 7 Polsek, 5 Instansi, 7 kecamatan, dan 5 akun petugas. Idempoten, akun yang sudah ada tidak ditimpa. |

---

## 1. Siapkan sistem

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl ufw
sudo timedatectl set-timezone Asia/Jakarta   # Sekadau WIB
```

Buat pengguna khusus aplikasi (tanpa login) dan folder kerjanya:

```bash
sudo useradd --system --create-home --home-dir /opt/laporapi --shell /usr/sbin/nologin laporapi
sudo chmod 755 /opt/laporapi     # agar Anda bisa `cd` ke folder aplikasi
sudo mkdir -p /var/lib/laporapi/uploads /etc/laporapi
sudo chown -R laporapi:laporapi /var/lib/laporapi
```

Pastikan Bun bisa dipakai oleh layanan sistem. Bun biasanya terpasang di `~/.bun/bin/bun` milik pengguna Anda, yang tidak terbaca oleh pengguna `laporapi`. Salin ke lokasi umum:

```bash
command -v bun                                   # mis. /home/gilang/.bun/bin/bun
sudo install -m 755 "$(command -v bun)" /usr/local/bin/bun
/usr/local/bin/bun --version
```

> Bila nanti Bun di-upgrade (`bun upgrade`), ulangi perintah `sudo install ...` di atas.

## 2. Pasang dan siapkan PostgreSQL

```bash
sudo apt install -y postgresql
sudo systemctl enable --now postgresql
psql --version     # Ubuntu 24.04: PostgreSQL 16
```

Tidak perlu PostGIS. Fungsi `gen_random_uuid()` yang dipakai migrasi sudah bawaan PostgreSQL 13 ke atas.

Buat kata sandi basis data yang kuat, lalu pengguna dan basis datanya:

```bash
DB_PASS=$(openssl rand -hex 24); echo "Simpan baik-baik: $DB_PASS"

sudo -u postgres psql -c "CREATE ROLE lapor LOGIN PASSWORD '$DB_PASS';"
sudo -u postgres psql -c "CREATE DATABASE lapor_api OWNER lapor;"
```

Uji koneksinya:

```bash
psql "postgres://lapor:$DB_PASS@localhost:5432/lapor_api" -c "select version();"
```

PostgreSQL di Ubuntu hanya mendengarkan `localhost` secara bawaan. Biarkan begitu; port 5432 tidak perlu dibuka ke internet.

## 3. Ambil kode

```bash
sudo -u laporapi git clone https://github.com/wirapatigilang/laporapi-api-web.git /opt/laporapi/app
cd /opt/laporapi/app
sudo -u laporapi /usr/local/bin/bun install --frozen-lockfile
```

## 4. Tulis berkas lingkungan (.env)

Berkas ditaruh di `/etc/laporapi/`, di luar folder repo, supaya tidak ikut tertimpa `git pull` dan tidak bisa ter-commit.

Buat rahasia JWT:

```bash
openssl rand -hex 48
```

**API** — `sudo nano /etc/laporapi/api.env`:

```ini
PORT=3000
DATABASE_URL=postgres://lapor:ISI_DB_PASS@localhost:5432/lapor_api
JWT_SECRET=ISI_HASIL_openssl_rand_hex_48
TOKEN_TTL_SECONDS=43200
UPLOAD_DIR=/var/lib/laporapi/uploads
MAX_PHOTO_BYTES=10485760
# Kata sandi akun petugas yang dibuat seed. WAJIB diganti, jangan pakai bawaan repo.
SEED_PASSWORD=ISI_KATA_SANDI_AWAL_YANG_KUAT
# Opsional: MAP_KEY dari https://firms.modaps.eosdis.nasa.gov/api/map_key/ untuk petunjuk hotspot
FIRMS_MAP_KEY=
```

**Web** — `sudo nano /etc/laporapi/web.env`:

```ini
# Port web harus beda dengan API (adapter-node juga memakai PORT, bawaannya 3000)
PORT=3001
HOST=127.0.0.1
# Alamat publik web, persis seperti yang diketik di peramban (tanpa garis miring di akhir).
# Wajib: tanpa ORIGIN, SvelteKit menolak kiriman formulir (login) di balik proxy.
ORIGIN=https://lapor.contoh.id
# Web memanggil API lewat jaringan lokal VPS, tidak lewat internet
API_URL=http://127.0.0.1:3000
```

Kunci hak aksesnya (hanya root dan pengguna `laporapi` yang bisa membaca):

```bash
sudo chown root:laporapi /etc/laporapi/*.env
sudo chmod 640 /etc/laporapi/*.env
```

## 5. Migrasi dan seed basis data

```bash
cd /opt/laporapi/app
sudo -u laporapi bash -c 'set -a; . /etc/laporapi/api.env; set +a; /usr/local/bin/bun run db:migrate'
sudo -u laporapi bash -c 'set -a; . /etc/laporapi/api.env; set +a; /usr/local/bin/bun run db:seed'
```

Keluaran migrasi berupa baris `migrated 001_users.sql` sampai `migrated 013_...sql`. Seed diakhiri `seed selesai`.

Akun yang dibuat seed (kata sandi = `SEED_PASSWORD` di atas):

| Peran | Nomor HP | Kanal |
|---|---|---|
| Admin Polres | 081100000001 | web |
| Admin Polsek Sekadau Hilir | 081100000002 | web |
| Petugas Instansi (BPBD) | 081100000003 | android |
| Petugas Polres Sekadau | 081100000004 | android |
| Personel Polsek Sekadau Hilir | 081100000005 | android |

> Akun-akun ini adalah akun contoh. Untuk pemakaian nyata oleh Polres, buat akun petugas sungguhan lewat menu Kelola Akun Petugas di web, lalu nonaktifkan akun contoh yang tidak dipakai.

## 6. Build aplikasi web

```bash
cd /opt/laporapi/app/apps/web
sudo -u laporapi /usr/local/bin/bun run build
```

Hasilnya ada di `apps/web/build/` (SvelteKit adapter-node). API tidak perlu di-build; Bun menjalankan TypeScript langsung.

## 7. Jalankan sebagai layanan systemd

Systemd menjalankan ulang aplikasi bila crash dan menyalakannya otomatis setelah VPS reboot.

**API** — `sudo nano /etc/systemd/system/laporapi-api.service`:

```ini
[Unit]
Description=Lapor Api - API (ElysiaJS)
After=network.target postgresql.service
Requires=postgresql.service

[Service]
User=laporapi
Group=laporapi
WorkingDirectory=/opt/laporapi/app/apps/api
EnvironmentFile=/etc/laporapi/api.env
ExecStart=/usr/local/bin/bun src/index.ts
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

**Web** — `sudo nano /etc/systemd/system/laporapi-web.service`:

```ini
[Unit]
Description=Lapor Api - Web (SvelteKit)
After=network.target laporapi-api.service

[Service]
User=laporapi
Group=laporapi
WorkingDirectory=/opt/laporapi/app/apps/web
EnvironmentFile=/etc/laporapi/web.env
ExecStart=/usr/local/bin/bun build/index.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

Nyalakan:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now laporapi-api laporapi-web
sudo systemctl status laporapi-api laporapi-web --no-pager
```

Cek dari dalam VPS:

```bash
curl http://127.0.0.1:3000/api/health          # {"status":"ok"}
curl -I http://127.0.0.1:3001/login             # HTTP/1.1 200
```

Melihat log:

```bash
journalctl -u laporapi-api -f
journalctl -u laporapi-web -f
```

> Lebih suka pm2? Bisa (`bunx pm2 start ...`), tetapi systemd sudah ada di Ubuntu, tidak perlu memasang apa pun lagi, dan langsung membaca berkas `/etc/laporapi/*.env`. Panduan ini memakai systemd.

## 8. Arahkan domain

Di pengelola DNS domain Anda, buat dua **A record** ke IP publik VPS:

| Nama | Tipe | Nilai |
|---|---|---|
| `lapor` | A | IP VPS |
| `api.lapor` | A | IP VPS |

Cek dari laptop: `ping api.lapor.contoh.id` harus menjawab dengan IP VPS. Lanjutkan setelah DNS ini sudah aktif, karena sertifikat HTTPS baru bisa diterbitkan bila domain sudah mengarah ke VPS.

## 9. Firewall

Buka SSH **lebih dulu**, supaya Anda tidak terkunci dari VPS:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status
```

Port 3000, 3001, dan 5432 sengaja tidak dibuka. Semua lalu lintas dari luar lewat Caddy di port 443.

> Bila penyedia VPS punya firewall sendiri di panel web (misalnya "Security Group"), buka juga port 80 dan 443 di sana.

## 10. Reverse proxy dan HTTPS dengan Caddy

Caddy mengurus sertifikat Let's Encrypt dan perpanjangannya secara otomatis.

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```

`sudo nano /etc/caddy/Caddyfile`, ganti seluruh isinya:

```caddy
lapor.contoh.id {
	encode zstd gzip
	reverse_proxy 127.0.0.1:3001
}

api.lapor.contoh.id {
	# Foto laporan maksimal 10 MB; beri sedikit kelonggaran untuk isian formulir lain
	request_body {
		max_size 12MB
	}
	reverse_proxy 127.0.0.1:3000
}
```

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Cek dari laptop:

```bash
curl https://api.lapor.contoh.id/api/health    # {"status":"ok"}
```

Lalu buka `https://lapor.contoh.id`, masuk dengan `081100000001` dan `SEED_PASSWORD`.

### Alternatif: Nginx + Certbot

Bila Anda lebih memilih Nginx, lewati langkah Caddy dan pakai ini:

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

`sudo nano /etc/nginx/sites-available/laporapi`:

```nginx
server {
    listen 80;
    server_name lapor.contoh.id;
    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;            # siaran langsung dasbor (SSE)
        proxy_read_timeout 1h;
    }
}

server {
    listen 80;
    server_name api.lapor.contoh.id;
    client_max_body_size 12m;           # foto laporan maks 10 MB
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;            # /api/stream (SSE)
        proxy_read_timeout 1h;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/laporapi /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d lapor.contoh.id -d api.lapor.contoh.id
```

Certbot menambahkan blok HTTPS dan memasang perpanjangan otomatis.

## 11. Untuk aplikasi Android (Khoirul)

Kirimkan ke Khoirul:

- **Base URL:** `https://api.lapor.contoh.id` (semua endpoint diawali `/api/...`, misalnya `POST https://api.lapor.contoh.id/api/auth/login` dengan `channel: "android"`).
- Uji cepat: `GET https://api.lapor.contoh.id/api/health`.
- Unggah foto laporan maksimal 10 MB.
- Akun uji Petugas Polres dan Petugas Instansi dari tabel di langkah 5, dengan kata sandi `SEED_PASSWORD` yang Anda tetapkan. Akun Warga dibuat sendiri lewat `POST /api/auth/register`.

Catatan:

- **HTTPS penting.** Android 9 ke atas menolak HTTP biasa kecuali aplikasi mengaktifkan `usesCleartextTraffic`. Dengan HTTPS dari Caddy, tidak perlu pengaturan apa pun di Android.
- **CORS.** API memasang `@elysiajs/cors` dengan setelan bawaan, yaitu menerima semua asal (origin). Aplikasi Android native tidak terkena aturan CORS sama sekali, dan web tidak terkena karena memanggil API dari sisi server. Jadi tidak ada yang perlu diatur. CORS baru relevan kalau kelak ada halaman web lain yang memanggil API langsung dari peramban.

## 12. Cara update setelah ada perubahan di `main`

```bash
cd /opt/laporapi/app
sudo -u laporapi git pull --ff-only
sudo -u laporapi /usr/local/bin/bun install --frozen-lockfile
sudo -u laporapi bash -c 'set -a; . /etc/laporapi/api.env; set +a; /usr/local/bin/bun run db:migrate'
cd apps/web && sudo -u laporapi /usr/local/bin/bun run build && cd ../..
sudo systemctl restart laporapi-api laporapi-web
curl -s http://127.0.0.1:3000/api/health
```

- `db:migrate` hanya menjalankan migrasi baru, jadi aman dijalankan setiap update.
- `db:seed` tidak perlu dijalankan lagi, kecuali ada data awal baru (Polsek, Instansi, kecamatan). Akun yang sudah ada tidak ditimpa.
- Sebelum update yang membawa migrasi baru, ambil cadangan dulu (langkah 13).

Bisa disimpan sebagai skrip `/opt/laporapi/update.sh` agar cukup satu perintah.

## 13. Cadangan (backup)

Dua hal yang harus dicadangkan: **basis data** dan **folder foto**.

```bash
sudo mkdir -p /var/backups/laporapi
# basis data
sudo -u postgres pg_dump -Fc lapor_api > /var/backups/laporapi/db-$(date +%F).dump
# foto laporan
sudo tar czf /var/backups/laporapi/uploads-$(date +%F).tgz -C /var/lib/laporapi uploads
```

Pemulihan basis data: `sudo -u postgres pg_restore -d lapor_api --clean /var/backups/laporapi/db-YYYY-MM-DD.dump`.

Agar otomatis tiap malam, tambahkan ke `sudo crontab -e`:

```cron
30 2 * * * sudo -u postgres pg_dump -Fc lapor_api > /var/backups/laporapi/db-$(date +\%F).dump && tar czf /var/backups/laporapi/uploads-$(date +\%F).tgz -C /var/lib/laporapi uploads && find /var/backups/laporapi -mtime +14 -delete
```

Salin cadangan ke luar VPS sesekali (misalnya `scp` ke laptop), karena cadangan di VPS yang sama ikut hilang bila VPS rusak.

## Tanpa domain

Caddy dan Let's Encrypt butuh nama domain. Bila belum punya, pakai layanan DNS gratis berbasis IP seperti **sslip.io**: untuk IP `203.0.113.5`, nama `lapor.203-0-113-5.sslip.io` dan `api.203-0-113-5.sslip.io` otomatis mengarah ke IP itu. Pakai nama tersebut di Caddyfile dan `ORIGIN`, lalu lewati langkah 8. Cocok untuk uji coba dan sidang; untuk pemakaian Polres sebaiknya domain sendiri.

## Pemecahan masalah

| Gejala | Penyebab yang mungkin | Yang dicek |
|---|---|---|
| Login web gagal dengan pesan "Cross-site POST form submissions are forbidden" | `ORIGIN` di `web.env` tidak sama persis dengan alamat di peramban | Samakan (termasuk `https://`, tanpa `/` di akhir), lalu `sudo systemctl restart laporapi-web` |
| `laporapi-web` gagal start, "address already in use" | `PORT` web sama dengan API | `PORT=3001` di `web.env` |
| API gagal start, error koneksi basis data | `DATABASE_URL` salah atau PostgreSQL mati | `journalctl -u laporapi-api -n 50`, `systemctl status postgresql` |
| `status=203/EXEC` di systemd | Bun tidak ada di `/usr/local/bin/bun` | Ulangi langkah `sudo install ...` di bagian 1 |
| Unggah foto gagal dengan 413 | Batas ukuran di proxy | `max_size` (Caddy) atau `client_max_body_size` (Nginx) |
| Foto laporan tidak muncul | `UPLOAD_DIR` tidak bisa ditulis | `sudo chown -R laporapi:laporapi /var/lib/laporapi` |
| Peta dasbor tidak memperbarui sendiri | Proxy menahan SSE | Nginx: `proxy_buffering off` |
| Sertifikat HTTPS tidak terbit | DNS belum mengarah ke VPS, atau port 80/443 tertutup | `ping` domain, `sudo ufw status`, firewall panel VPS, `journalctl -u caddy -n 50` |

## Ringkasan perintah status

```bash
sudo systemctl status laporapi-api laporapi-web caddy postgresql --no-pager
journalctl -u laporapi-api -n 100 --no-pager
```
