-- Permintaan tim mobile 2 Desember 2026: pendaftaran perangkat dan notifikasi push FCM (UC-05 amandemen 2026-12-02).

-- Perangkat Android penerima push. Satu token hanya milik akun yang terakhir masuk di perangkat itu.
CREATE TABLE devices (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token      text NOT NULL UNIQUE,
  user_id    uuid NOT NULL REFERENCES users(id),
  platform   text NOT NULL CHECK (platform IN ('android')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX devices_user_idx ON devices (user_id);

-- Waktu Notifikasi diambil untuk dikirim lewat FCM (NULL = belum). Notifikasi lama dianggap sudah lewat.
ALTER TABLE notifications ADD COLUMN pushed_at timestamptz;
UPDATE notifications SET pushed_at = created_at;
CREATE INDEX notifications_unpushed_idx ON notifications (created_at) WHERE pushed_at IS NULL;
