<script lang="ts">
	import LogoMark from '#lib/components/LogoMark.svelte';
	import { STATUS_LABELS, STATUS_ORDER } from '#lib/status.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const apkHref = $derived(data.apkUrl ?? '#unduh');

	const facts = ['Foto wajib', 'GPS + EXIF', 'Radius ganda 50 m', '7 status laporan', 'Peta citra satelit', 'Hotspot NASA FIRMS'];

	const comparison = [
		{ label: 'Cara melapor', old: 'Telepon atau pesan berantai', now: 'Formulir di aplikasi Android' },
		{ label: 'Lokasi kejadian', old: 'Dijelaskan lisan, sering kabur', now: 'Koordinat GPS, EXIF foto sebagai pembanding' },
		{ label: 'Bukti di lapangan', old: 'Tidak selalu ada', now: 'Foto wajib dilampirkan' },
		{ label: 'Laporan ganda', old: 'Dicatat berkali-kali', now: 'Ditandai otomatis dalam radius 50 m' },
		{ label: 'Bahan verifikasi', old: 'Hanya keterangan pelapor', now: 'Citra satelit dan hotspot NASA FIRMS' },
		{ label: 'Kabar tindak lanjut', old: 'Warga menunggu tanpa kabar', now: 'Status dan notifikasi di setiap tahap' }
	];

	const steps = [
		{ title: 'Warga mengirim laporan', text: 'Foto titik api dan lokasi GPS terkirim dari aplikasi Android. Status: Laporan Diterima.' },
		{ title: 'Admin Polres memverifikasi', text: 'Laporan dicek di peta citra satelit dengan bantuan hotspot NASA FIRMS, lalu diverifikasi atau ditolak.' },
		{ title: 'Instansi dikerahkan', text: 'Admin meneruskan laporan ke instansi terkait dan menugaskan petugas ke lokasi.' },
		{ title: 'Penanganan sampai tuntas', text: 'Petugas memperbarui penanganan dari lapangan. Warga mengonfirmasi, atau laporan ditutup otomatis setelah 3 hari.' }
	];

	// Contoh riwayat pada kartu ilustrasi: empat tahap pertama sudah dilalui.
	const timeline = STATUS_ORDER.filter((s) => s !== 'REJECTED').map((s, i) => ({
		label: STATUS_LABELS[s],
		state: i < 3 ? 'done' : i === 3 ? 'current' : 'next'
	}));
</script>

<svelte:head>
	<title>Lapor Api · Pelaporan Titik Kebakaran Hutan dan Lahan Kabupaten Sekadau</title>
	<meta
		name="description"
		content="Lapor Api membantu Warga Kabupaten Sekadau melaporkan titik kebakaran hutan dan lahan kepada Polres Sekadau lewat foto dan lokasi GPS, lalu memantau tindak lanjutnya."
	/>
</svelte:head>

<div class="landing">
	<!-- ============ HERO ============ -->
	<header class="hero">
		<div class="smoke s1" aria-hidden="true"></div>
		<div class="smoke s2" aria-hidden="true"></div>
		<div class="smoke s3" aria-hidden="true"></div>

		<nav class="topnav wrap" aria-label="Navigasi halaman">
			<a class="brand" href="/" aria-label="Lapor Api, beranda">
				<LogoMark size={30} />
				<span>Lapor Api</span>
			</a>
			<div class="pill-nav">
				<a href="#fitur">Fitur</a>
				<a href="#perbandingan">Perbedaan</a>
				<a href="#alur">Alur</a>
				<a href="#unduh">Unduh</a>
			</div>
			<a class="nav-login" href="/login" data-testid="landing-login">
				Masuk petugas
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
			</a>
		</nav>

		<div class="hero-copy wrap">
			<a class="eyebrow-link" href="#alur">
				Polres Sekadau · Kalimantan Barat
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
			</a>
			<h1>Laporkan titik api<br />sebelum meluas.</h1>
			<p class="lead">
				Lapor Api menghubungkan Warga Kabupaten Sekadau dengan Polres Sekadau. Kirim foto dan lokasi GPS kebakaran
				hutan dan lahan dari ponsel, lalu pantau tindak lanjutnya sampai laporan ditutup.
			</p>
			<div class="cta-row">
				<a class="btn btn-white" href={apkHref} data-testid="landing-download">
					Unduh aplikasi Android
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v12m-5-5 5 5 5-5M5 20h14" /></svg>
				</a>
				<a class="btn-link" href="/login">
					Masuk sebagai petugas
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
				</a>
			</div>
		</div>

		<div class="stage wrap">
			<div class="stage-panel">
				<ul class="chips chips-left" aria-label="Keunggulan">
					<li class="chip chip-strong">
						<span class="chip-icon"><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg></span>
						Lokasi otomatis dari GPS perangkat, EXIF foto sebagai pembanding.
					</li>
					<li class="chip">
						<span class="chip-icon"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /></svg></span>
						Laporan berdekatan dalam 50 m digabung ke satu kejadian.
					</li>
					<li class="chip chip-faint">
						<span class="chip-icon"><svg viewBox="0 0 24 24"><path d="M4 12h4l3-7 4 14 3-7h2" /></svg></span>
						Notifikasi di setiap perubahan status.
					</li>
				</ul>

				<div class="phone" aria-hidden="true">
					<div class="phone-notch"></div>
					<div class="screen">
						<div class="statusbar"><span>09.41</span><span class="sb-icons">▮▮▮ ◔</span></div>
						<div class="app-top">
							<div>
								<p class="hello">Selamat siang,</p>
								<p class="name">Warga Sekadau</p>
							</div>
							<span class="bell"></span>
						</div>
						<div class="report-card">
							<p class="rc-id">LA-0142 · Sekadau Hilir</p>
							<p class="rc-title">Laporan Anda sedang ditangani</p>
							<span class="rc-pill">Penanganan Berlangsung</span>
							<div class="rc-progress"><span style="width: 66%"></span></div>
							<p class="rc-foot">Tahap 4 dari 6</p>
						</div>
						<div class="sat-map">
							<span class="river"></span>
							<span class="pin"></span>
							<span class="coord">0.0331, 110.9510</span>
						</div>
						<div class="mini-list">
							<span>Petugas Ditugaskan</span><em>10.12</em>
						</div>
						<div class="mini-list">
							<span>Laporan Diverifikasi</span><em>09.58</em>
						</div>
					</div>
				</div>

				<ul class="chips chips-right" aria-label="Keunggulan lainnya">
					<li class="chip chip-strong">
						<span class="chip-icon"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3" /><circle cx="12" cy="12.5" r="3.5" /><path d="M9 6l1.5-2h3L15 6" /></svg></span>
						Foto bukti wajib, dikirim langsung dari lokasi.
					</li>
					<li class="chip">
						<span class="chip-icon"><svg viewBox="0 0 24 24"><path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3z" /><path d="M9 4v13m6-10v13" /></svg></span>
						Admin memeriksa di peta citra satelit.
					</li>
					<li class="chip chip-faint">
						<span class="chip-icon"><svg viewBox="0 0 24 24"><path d="M12 3c3 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3-1-3 0-5 0-7Z" /></svg></span>
						Hotspot NASA FIRMS sebagai petunjuk.
					</li>
				</ul>
			</div>
		</div>

		<svg class="wave" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
			<path d="M0 46c120-22 240 18 360 10s210-38 330-30 220 40 350 34 240-36 400-24v54H0Z" />
		</svg>
	</header>

	<!-- ============ STRIP FAKTA ============ -->
	<section class="facts" aria-label="Ringkasan kemampuan">
		<ul class="wrap">
			{#each facts as fact (fact)}
				<li><LogoMark size={16} />{fact}</li>
			{/each}
		</ul>
	</section>

	<main>
		<!-- ============ FITUR ============ -->
		<section id="fitur" class="section wrap">
			<p class="eyebrow">
				Fitur utama
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3 5 14h6l-1 7 8-11h-6z" /></svg>
			</p>
			<h2>Semua yang dibutuhkan untuk<br /><span class="grad-text">menindak titik api lebih cepat</span></h2>

			<div class="feature-grid">
				<article class="feature wide">
					<div class="viz viz-report">
						<div class="vr-photo"><span class="flame"></span></div>
						<div class="vr-meta">
							<p><b>Foto</b> titik_api.jpg</p>
							<p><b>GPS</b> <code>0.0331, 110.9510</code></p>
							<p><b>EXIF</b> <code>0.0334, 110.9508</code></p>
							<p class="ok">Selisih 37 m · sesuai</p>
						</div>
					</div>
					<div class="f-text"><h3>Laporan dengan foto dan GPS</h3>
					<p>Warga memotret api dan lokasi terisi dari GPS perangkat. Koordinat EXIF foto menjadi pembanding; selisih lebih dari 50 m ditandai untuk Admin.</p></div>
				</article>

				<article class="feature">
					<span class="f-icon"><svg viewBox="0 0 24 24"><path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3z" /><path d="M9 4v13m6-10v13" /></svg></span>
					<h3>Peta citra satelit</h3>
					<p>Semua laporan tampil di peta dasar citra satelit, sehingga kondisi lahan di sekitar titik api terlihat jelas.</p>
				</article>

				<article class="feature">
					<span class="f-icon"><svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" /><path d="m8.5 12 2.5 2.5 4.5-5" /></svg></span>
					<h3>Verifikasi Admin Polres</h3>
					<p>Setiap laporan diperiksa sebelum ditindaklanjuti. Laporan yang tidak sesuai ditolak dengan alasan yang jelas.</p>
				</article>

				<article class="feature wide">
					<div class="viz viz-radius" aria-hidden="true">
						<span class="ring"></span>
						<span class="dot d1"></span><span class="dot d2"></span><span class="dot d3"></span>
						<span class="r-label">50 m</span>
					</div>
					<div class="f-text"><h3>Deteksi laporan ganda</h3>
					<p>Laporan baru dalam radius 50 m dari kejadian aktif dihitung dengan rumus Haversine dan digabung ke kejadian yang sama.</p></div>
				</article>

				<article class="feature">
					<span class="f-icon"><svg viewBox="0 0 24 24"><path d="M12 3c3 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3-1-3 0-5 0-7Z" /></svg></span>
					<h3>Hotspot NASA FIRMS</h3>
					<p>Titik panas satelit di sekitar laporan ditampilkan sebagai petunjuk saat verifikasi, bukan penentu otomatis.</p>
				</article>

				<article class="feature wide">
					<div class="viz viz-status" aria-hidden="true">
						{#each timeline.slice(0, 4) as item (item.label)}
							<span class={item.state}><i></i>{item.label}</span>
						{/each}
					</div>
					<div class="f-text"><h3>Pelacakan status</h3>
					<p>Warga dan petugas melihat tahap laporan yang sama, lengkap dengan riwayat waktu setiap perubahan status.</p></div>
				</article>
			</div>
		</section>

		<!-- ============ PERBANDINGAN ============ -->
		<section id="perbandingan" class="compare">
			<svg class="wave wave-top" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
				<path d="M0 40c160 26 300-20 460-12s260 40 420 30 300-44 560-22V0H0Z" />
			</svg>
			<div class="wrap">
				<div class="compare-head">
					<div>
						<p class="eyebrow eyebrow-light">Perbedaannya</p>
						<h2 class="light">Cara lama vs.<br />cara Lapor Api</h2>
					</div>
					<div class="compare-aside">
						<p>Laporan lisan sulit dipastikan lokasinya dan Warga jarang tahu kelanjutannya. Lapor Api mencatat setiap laporan lengkap dengan bukti dan jejak statusnya.</p>
						<a class="btn btn-white btn-sm" href={apkHref}>Mulai melapor</a>
					</div>
				</div>

				<div class="compare-cards">
					<div class="c-card c-old">
						<div class="c-title">
							<span class="c-badge">
								<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2Z" /></svg>
							</span>
							<div><p class="c-name">Cara lama</p><p class="c-sub">Telepon, pesan berantai</p></div>
						</div>
						<dl>
							{#each comparison as row (row.label)}
								<div><dt>{row.label}</dt><dd class="x">{row.old}</dd></div>
							{/each}
						</dl>
					</div>
					<div class="c-card c-new">
						<div class="c-title">
							<span class="c-badge c-badge-brand"><LogoMark size={20} /></span>
							<div><p class="c-name brand-name">Lapor Api</p><p class="c-sub">Aplikasi Android + web petugas</p></div>
						</div>
						<dl>
							{#each comparison as row (row.label)}
								<div><dt>{row.label}</dt><dd class="v">{row.now}</dd></div>
							{/each}
						</dl>
					</div>
				</div>
			</div>
			<svg class="wave wave-bottom" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
				<path d="M0 46c120-22 240 18 360 10s210-38 330-30 220 40 350 34 240-36 400-24v54H0Z" />
			</svg>
		</section>

		<!-- ============ ALUR & STATUS ============ -->
		<section id="alur" class="section wrap flow">
			<div class="flow-visual" aria-hidden="true">
				<div class="fv-top">
					<div class="fv-stat">
						<p class="fv-k">Kejadian</p>
						<p class="fv-v">LA-0142</p>
						<p class="fv-s">3 laporan Warga digabung</p>
					</div>
					<div class="fv-stat">
						<p class="fv-k">Jarak terjauh</p>
						<p class="fv-v">42 m</p>
						<p class="fv-s">di dalam radius 50 m</p>
					</div>
				</div>
				<div class="fv-history">
					<p class="fv-h">Riwayat status</p>
					<ol>
						{#each timeline as item (item.label)}
							<li class={item.state}>
								<span class="tl-dot"></span>
								<span class="tl-label">{item.label}</span>
								{#if item.state === 'current'}<span class="tl-now">sekarang</span>{/if}
							</li>
						{/each}
					</ol>
				</div>
			</div>

			<div class="flow-copy">
				<p class="eyebrow">
					Alur laporan
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h4l3-7 4 14 3-7h2" /></svg>
				</p>
				<h2>Pantau laporan dari<br /><span class="grad-text">diterima sampai ditutup</span></h2>
				<ol class="steps">
					{#each steps as step, i (step.title)}
						<li>
							<span class="step-n">{i + 1}</span>
							<div>
								<h3>{step.title}</h3>
								<p>{step.text}</p>
							</div>
						</li>
					{/each}
				</ol>
			</div>
		</section>

		<section class="section wrap statuses" aria-labelledby="judul-status">
			<h2 id="judul-status" class="h-small">Tujuh status yang dilihat semua pihak</h2>
			<ul>
				{#each STATUS_ORDER as status, i (status)}
					<li class:end={status === 'CLOSED' || status === 'REJECTED'}>
						<span class="s-n">{String(i + 1).padStart(2, '0')}</span>
						{STATUS_LABELS[status]}
					</li>
				{/each}
			</ul>
			<p class="s-note">Laporan Ditutup dan Laporan Ditolak adalah status akhir.</p>
		</section>

		<!-- ============ UNDUH ============ -->
		<section id="unduh" class="download wrap">
			<div class="dl-card">
				<div class="dl-mark" aria-hidden="true"><LogoMark size={260} /></div>
				<div class="dl-copy">
					<h2 class="light">Melihat api di sekitar Anda?<br />Laporkan sekarang.</h2>
					<p>Aplikasi Android Lapor Api untuk Warga Kabupaten Sekadau. Daftar dengan nomor HP, lalu kirim laporan dalam beberapa langkah.</p>
					<div class="cta-row">
						<a class="btn btn-white" href={apkHref}>
							Unduh APK Android
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v12m-5-5 5 5 5-5M5 20h14" /></svg>
						</a>
						<a class="btn-link" href="/login">Petugas? Masuk ke web</a>
					</div>
					{#if !data.apkUrl}
						<p class="dl-note" data-testid="apk-placeholder">Tautan unduhan APK segera tersedia.</p>
					{/if}
				</div>
			</div>
		</section>
	</main>

	<footer class="footer wrap">
		<div class="brand brand-dark">
			<LogoMark size={26} />
			<span>Lapor Api</span>
		</div>
		<p>Pelaporan titik kebakaran hutan dan lahan · Polres Sekadau, Kalimantan Barat</p>
		<p class="emergency">Dalam keadaan darurat, tetap hubungi <b>112</b>.</p>
	</footer>
</div>

<style>
	.landing {
		--wrap: 1180px;
		background: var(--latar-permukaan);
		overflow-x: clip;
	}
	.wrap {
		width: min(var(--wrap), 100% - 32px);
		margin-inline: auto;
	}
	svg {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	a {
		color: inherit;
		text-decoration: none;
	}
	h1,
	h2,
	h3 {
		font-family: var(--font-judul);
		letter-spacing: -0.02em;
		margin: 0;
	}

	/* ---------- Hero ---------- */
	.hero {
		position: relative;
		color: #fff;
		background:
			radial-gradient(120% 70% at 85% 0%, rgb(255 200 160 / 0.35), transparent 55%),
			linear-gradient(165deg, #ff7a45 0%, #f85a2e 30%, #e8361a 70%, #d4170f 100%);
		padding-bottom: 90px;
		isolation: isolate;
	}
	.smoke {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(closest-side, rgb(255 255 255 / 0.55), rgb(255 255 255 / 0));
		filter: blur(8px);
		z-index: -1;
		pointer-events: none;
	}
	.s1 { width: 620px; height: 260px; left: -160px; top: 420px; }
	.s2 { width: 480px; height: 200px; right: -120px; top: 180px; opacity: 0.7; }
	.s3 { width: 360px; height: 160px; left: 38%; top: 90px; opacity: 0.45; }

	.topnav {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 22px 0;
	}
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		font-family: var(--font-judul);
		font-weight: 800;
		font-size: 20px;
		letter-spacing: -0.01em;
	}
	.pill-nav {
		display: flex;
		gap: 4px;
		padding: 5px;
		border-radius: 999px;
		background: rgb(255 255 255 / 0.16);
		border: 1px solid rgb(255 255 255 / 0.35);
		backdrop-filter: blur(8px);
	}
	.pill-nav a {
		padding: 7px 16px;
		border-radius: 999px;
		font-size: 14px;
		font-weight: 600;
	}
	.pill-nav a:hover { background: rgb(255 255 255 / 0.22); }
	.nav-login,
	.btn-link,
	.eyebrow-link {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-weight: 600;
		font-size: 15px;
		border-bottom: 1.5px solid rgb(255 255 255 / 0.7);
		padding-bottom: 2px;
	}
	.nav-login svg,
	.btn-link svg,
	.eyebrow-link svg,
	.btn svg { width: 18px; height: 18px; }

	.hero-copy {
		padding-top: 56px;
		max-width: min(820px, 100% - 32px);
		margin-left: max(16px, (100% - var(--wrap)) / 2 + 96px);
	}
	.eyebrow-link { font-size: 14px; }
	h1 {
		font-size: clamp(42px, 7vw, 84px);
		line-height: 0.98;
		font-weight: 800;
		margin: 22px 0 22px;
		text-wrap: balance;
	}
	.lead {
		max-width: 560px;
		font-size: 17px;
		line-height: 1.6;
		color: rgb(255 255 255 / 0.92);
		margin: 0;
	}
	.cta-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 14px 28px;
		margin-top: 30px;
	}
	.btn {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		padding: 14px 22px;
		border-radius: 12px;
		font-weight: 700;
		font-size: 15px;
		transition: transform 0.15s ease, box-shadow 0.15s ease;
	}
	.btn:hover { transform: translateY(-1px); }
	.btn-white {
		background: #fff;
		color: var(--brand-teks);
		box-shadow: 0 10px 28px rgb(120 20 5 / 0.25), inset 0 -2px 0 rgb(232 26 18 / 0.12);
	}
	.btn-sm { padding: 10px 16px; font-size: 14px; }

	/* Panggung ponsel */
	.stage { margin-top: 56px; }
	.stage-panel {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 300px 1fr;
		gap: 28px;
		align-items: end;
		padding: 0 28px;
		border-radius: 28px 28px 0 0;
		background: linear-gradient(180deg, rgb(255 255 255 / 0.28), rgb(255 255 255 / 0.08));
		border: 1px solid rgb(255 255 255 / 0.4);
		border-bottom: 0;
		backdrop-filter: blur(6px);
		margin-top: 230px;
	}
	.chips {
		list-style: none;
		margin: 0;
		padding: 0 0 48px;
		display: grid;
		gap: 18px;
		color: var(--teks-utama);
	}
	.chip {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 16px;
		border-radius: 14px;
		background: rgb(255 255 255 / 0.92);
		box-shadow: 0 10px 30px rgb(120 20 5 / 0.12);
		font-size: 13.5px;
		line-height: 1.45;
	}
	.chips-left .chip:nth-child(2) { margin-left: 32px; }
	.chips-right .chip:nth-child(2) { margin-right: 32px; }
	.chip-faint { opacity: 0.62; }
	.chip-icon {
		flex: none;
		width: 34px;
		height: 34px;
		display: grid;
		place-items: center;
		border-radius: 10px;
		background: var(--brand-lembut);
		color: var(--brand-primer);
	}
	.chip-strong .chip-icon { background: var(--brand-gradasi); color: #fff; }
	.chip-icon svg { width: 19px; height: 19px; }

	.phone {
		position: relative;
		margin-top: -190px;
		height: 470px;
		border-radius: 44px 44px 0 0;
		background: #1d120d;
		padding: 12px 12px 0;
		box-shadow: 0 30px 60px rgb(90 15 5 / 0.35), inset 0 0 0 2px #3b2a22;
	}
	.phone-notch {
		position: absolute;
		top: 20px;
		left: 50%;
		translate: -50% 0;
		width: 92px;
		height: 24px;
		border-radius: 20px;
		background: #1d120d;
		z-index: 2;
	}
	.screen {
		height: 100%;
		border-radius: 34px 34px 0 0;
		background: var(--latar-kanvas);
		padding: 14px 16px 0;
		color: var(--teks-utama);
		overflow: hidden;
	}
	.statusbar {
		display: flex;
		justify-content: space-between;
		font-size: 11px;
		font-weight: 700;
		padding: 0 8px;
	}
	.sb-icons { letter-spacing: -1px; font-size: 9px; }
	.app-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin: 22px 0 12px;
	}
	.hello { margin: 0; font-size: 11px; color: var(--teks-sekunder); }
	.name { margin: 0; font-weight: 700; font-family: var(--font-judul); font-size: 16px; }
	.bell {
		width: 30px;
		height: 30px;
		border-radius: 50%;
		background: var(--brand-lembut);
		position: relative;
	}
	.bell::after {
		content: '';
		position: absolute;
		top: 6px;
		right: 7px;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--brand-primer);
	}
	.report-card {
		border-radius: 18px;
		padding: 14px;
		background: var(--brand-gradasi);
		color: #fff;
	}
	.rc-id { margin: 0; font-family: var(--font-mono); font-size: 10px; opacity: 0.85; }
	.rc-title { margin: 6px 0 10px; font-family: var(--font-judul); font-weight: 700; font-size: 17px; line-height: 1.2; }
	.rc-pill {
		display: inline-block;
		font-size: 10.5px;
		font-weight: 700;
		padding: 4px 9px;
		border-radius: 999px;
		background: rgb(255 255 255 / 0.22);
		border: 1px solid rgb(255 255 255 / 0.45);
	}
	.rc-progress { margin-top: 12px; height: 6px; border-radius: 6px; background: rgb(255 255 255 / 0.3); }
	.rc-progress span { display: block; height: 100%; border-radius: inherit; background: #fff; }
	.rc-foot { margin: 6px 0 0; font-size: 10px; opacity: 0.85; }
	.sat-map {
		position: relative;
		margin-top: 12px;
		height: 96px;
		border-radius: 14px;
		overflow: hidden;
		background:
			radial-gradient(40% 60% at 20% 30%, #3f5a2a 0, transparent 70%),
			radial-gradient(35% 50% at 80% 70%, #2d4a22 0, transparent 70%),
			radial-gradient(30% 40% at 60% 20%, #7a6a3e 0, transparent 70%),
			radial-gradient(25% 35% at 35% 80%, #8b7448 0, transparent 70%),
			#4b5e32;
	}
	.river {
		position: absolute;
		inset: 0;
		background: linear-gradient(115deg, transparent 44%, #6f8d8f 45%, #6f8d8f 49%, transparent 50%);
		opacity: 0.8;
	}
	.pin {
		position: absolute;
		left: 58%;
		top: 30%;
		width: 18px;
		height: 18px;
		border-radius: 50% 50% 50% 0;
		rotate: -45deg;
		background: var(--brand-primer);
		box-shadow: 0 0 0 5px rgb(229 52 26 / 0.35), 0 0 0 12px rgb(229 52 26 / 0.15);
	}
	.coord {
		position: absolute;
		left: 8px;
		bottom: 8px;
		font-family: var(--font-mono);
		font-size: 9.5px;
		color: #fff;
		background: rgb(0 0 0 / 0.45);
		padding: 2px 6px;
		border-radius: 6px;
	}
	.mini-list {
		display: flex;
		justify-content: space-between;
		margin-top: 10px;
		padding: 10px 12px;
		border-radius: 12px;
		background: #fff;
		border: 1px solid var(--garis-default);
		font-size: 11.5px;
		font-weight: 600;
	}
	.mini-list em { font-style: normal; font-family: var(--font-mono); color: var(--teks-redup); font-size: 10.5px; }

	.wave {
		position: absolute;
		left: 0;
		bottom: -1px;
		width: 100%;
		height: 90px;
		fill: var(--latar-permukaan);
		stroke: none;
	}

	/* ---------- Strip fakta ---------- */
	.facts ul {
		list-style: none;
		margin: 0 auto;
		padding: 26px 0 8px;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 12px 34px;
	}
	.facts li {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-family: var(--font-judul);
		font-weight: 700;
		font-size: 18px;
		color: var(--teks-redup);
	}
	.facts li :global(svg) { color: var(--brand-aksen); stroke: none; fill: currentColor; }

	/* ---------- Bagian umum ---------- */
	.section { padding: 96px 0 40px; }
	.eyebrow {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin: 0 0 14px;
		font-size: 14px;
		font-weight: 600;
		color: var(--teks-sekunder);
	}
	.eyebrow svg { width: 16px; height: 16px; color: var(--brand-primer); }
	h2 {
		font-size: clamp(32px, 4.4vw, 50px);
		line-height: 1.06;
		font-weight: 700;
		color: var(--teks-utama);
	}
	h2.light { color: #fff; }
	.grad-text {
		background: var(--brand-gradasi);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
	}

	/* Fitur */
	.feature-grid {
		margin-top: 48px;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 18px;
	}
	.feature {
		padding: 22px;
		border-radius: 20px;
		background: var(--latar-kanvas);
		border: 1px solid var(--garis-default);
		display: flex;
		flex-direction: column;
	}
	.feature.wide {
		grid-column: span 2;
		display: grid;
		grid-template-columns: 1.1fr 1fr;
		gap: 24px;
		align-items: center;
	}
	.feature h3 { font-size: 19px; font-weight: 700; }
	.feature p { margin: 8px 0 0; font-size: 14.5px; line-height: 1.6; color: var(--teks-sekunder); }
	.f-icon {
		width: 42px;
		height: 42px;
		display: grid;
		place-items: center;
		border-radius: 12px;
		background: #fff;
		border: 1px solid var(--garis-default);
		color: var(--brand-primer);
	}
	.f-icon svg { width: 22px; height: 22px; }
	.feature:not(.wide) .f-icon { margin-bottom: 42px; }

	.viz {
		border-radius: 14px;
		background: #fff;
		border: 1px solid var(--garis-default);
	}
	.viz-report { display: grid; grid-template-columns: 120px 1fr; gap: 14px; padding: 14px; }
	.vr-photo {
		border-radius: 10px;
		min-height: 150px;
		position: relative;
		background:
			linear-gradient(180deg, #f6c39a 0%, #e97c48 45%, #5a3d22 46%, #3c2a16 100%);
		overflow: hidden;
	}
	.flame {
		position: absolute;
		left: 50%;
		bottom: 34%;
		translate: -50% 0;
		width: 46px;
		height: 62px;
		border-radius: 50% 50% 45% 45% / 62% 62% 38% 38%;
		background: radial-gradient(circle at 50% 75%, #fff3c4 0, #ffb347 30%, #e81a12 75%);
		filter: blur(0.5px);
	}
	.vr-meta { display: grid; align-content: center; gap: 8px; font-size: 13px; }
	.vr-meta p { margin: 0; color: var(--teks-sekunder); }
	.vr-meta b { display: inline-block; width: 42px; color: var(--teks-utama); }
	.vr-meta code { font-family: var(--font-mono); font-size: 12px; }
	.vr-meta .ok {
		justify-self: start;
		margin-top: 4px;
		padding: 4px 10px;
		border-radius: 999px;
		background: var(--brand-lembut);
		color: var(--brand-teks);
		font-weight: 700;
		font-size: 12px;
	}
	.viz-radius {
		position: relative;
		height: 150px;
		overflow: hidden;
		background:
			radial-gradient(circle, rgb(229 52 26 / 0.06) 1px, transparent 1px) 0 0 / 14px 14px,
			#fff;
	}
	.ring {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 140px;
		height: 140px;
		translate: -50% -50%;
		border-radius: 50%;
		border: 1.5px dashed var(--brand-aksen);
		background: rgb(255 122 69 / 0.08);
	}
	.dot {
		position: absolute;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--brand-primer);
		box-shadow: 0 0 0 4px rgb(229 52 26 / 0.2);
	}
	.d1 { left: calc(50% - 6px); top: calc(50% - 6px); }
	.d2 { left: calc(50% + 22px); top: calc(50% - 26px); background: var(--brand-aksen); }
	.d3 { left: calc(50% - 38px); top: calc(50% + 12px); background: var(--brand-aksen); }
	.r-label {
		position: absolute;
		right: 12px;
		bottom: 10px;
		font-family: var(--font-mono);
		font-size: 11px;
		color: var(--brand-teks);
	}
	.viz-status { padding: 14px; display: grid; gap: 8px; }
	.viz-status span {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 13px;
		font-weight: 600;
		color: var(--teks-redup);
	}
	.viz-status i { width: 10px; height: 10px; border-radius: 50%; border: 2px solid var(--garis-kuat); }
	.viz-status .done { color: var(--teks-utama); }
	.viz-status .done i { border: 0; background: var(--brand-gradasi); width: 14px; height: 14px; }
	.viz-status .current { color: var(--brand-teks); }
	.viz-status .current i { border-color: var(--brand-primer); box-shadow: 0 0 0 3px rgb(229 52 26 / 0.18); }

	/* ---------- Perbandingan ---------- */
	.compare {
		position: relative;
		margin-top: 72px;
		padding: 150px 0 160px;
		color: #fff;
		background:
			radial-gradient(70% 60% at 100% 0%, rgb(255 180 120 / 0.35), transparent 60%),
			linear-gradient(160deg, #f0491f 0%, #d9200f 60%, #b5150b 100%);
	}
	.wave-top { top: -1px; bottom: auto; }
	.wave-bottom { bottom: -1px; }
	.compare-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: 32px;
		flex-wrap: wrap;
	}
	.eyebrow-light { color: rgb(255 255 255 / 0.85); }
	.compare-aside { max-width: 380px; }
	.compare-aside p { margin: 0 0 16px; font-size: 14.5px; line-height: 1.6; color: rgb(255 255 255 / 0.9); }
	.compare-cards {
		margin-top: 40px;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 20px;
	}
	.c-card {
		border-radius: 22px;
		background: #fff;
		color: var(--teks-utama);
		padding: 8px 8px 12px;
		box-shadow: 0 24px 50px rgb(90 10 0 / 0.25);
	}
	.c-old { background: #fbf6f3; }
	.c-title {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px;
		border-radius: 16px;
		background: var(--latar-kanvas);
		border: 1px solid var(--garis-default);
	}
	.c-badge {
		width: 38px;
		height: 38px;
		display: grid;
		place-items: center;
		border-radius: 11px;
		background: #fff;
		border: 1px solid var(--garis-default);
		color: var(--teks-sekunder);
	}
	.c-badge svg { width: 19px; height: 19px; }
	.c-badge-brand { background: var(--brand-gradasi); color: #fff; border: 0; }
	.c-name { margin: 0; font-weight: 700; font-size: 15px; color: var(--teks-sekunder); }
	.brand-name { color: var(--brand-primer); }
	.c-sub { margin: 2px 0 0; font-size: 12px; color: var(--teks-redup); }
	.c-card dl { margin: 10px 0 0; padding: 0 14px; }
	.c-card dl div {
		display: flex;
		justify-content: space-between;
		gap: 16px;
		padding: 13px 0;
		border-bottom: 1px solid var(--garis-default);
		font-size: 14px;
	}
	.c-card dl div:last-child { border-bottom: 0; }
	dt { font-weight: 600; flex: none; }
	dd { margin: 0; text-align: right; display: inline-flex; gap: 7px; align-items: baseline; justify-content: flex-end; }
	dd.x { color: var(--teks-redup); }
	dd.x::before { content: '✕'; font-size: 11px; color: #b9a79c; }
	dd.v { color: var(--brand-teks); font-weight: 600; }
	dd.v::before {
		content: '✓';
		flex: none;
		width: 16px;
		height: 16px;
		display: inline-grid;
		place-items: center;
		border-radius: 50%;
		font-size: 10px;
		color: #fff;
		background: var(--brand-gradasi);
		translate: 0 2px;
	}

	/* ---------- Alur ---------- */
	.flow {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 64px;
		align-items: center;
	}
	.flow-visual {
		padding: 18px;
		border-radius: 24px;
		background: var(--latar-lembut);
		border: 1px solid #f6dccf;
		display: grid;
		gap: 14px;
	}
	.fv-top { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
	.fv-stat, .fv-history {
		background: #fff;
		border-radius: 16px;
		padding: 16px;
		border: 1px solid var(--garis-default);
	}
	.fv-k, .fv-h { margin: 0; font-size: 12px; color: var(--teks-redup); font-weight: 600; }
	.fv-v { margin: 6px 0 2px; font-family: var(--font-judul); font-weight: 800; font-size: 28px; }
	.fv-s { margin: 0; font-size: 12px; color: var(--teks-sekunder); }
	.fv-history ol { list-style: none; margin: 14px 0 0; padding: 0; }
	.fv-history li {
		position: relative;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 7px 0 7px 2px;
		font-size: 14px;
		color: var(--teks-redup);
	}
	.fv-history li:not(:last-child)::after {
		content: '';
		position: absolute;
		left: 8px;
		top: 26px;
		height: 18px;
		width: 2px;
		background: var(--garis-default);
	}
	.fv-history li.done::after { background: var(--brand-aksen); }
	.tl-dot {
		width: 14px;
		height: 14px;
		border-radius: 50%;
		border: 2px solid var(--garis-kuat);
		background: #fff;
		flex: none;
	}
	.done { color: var(--teks-utama); }
	.done .tl-dot { border: 0; background: var(--brand-gradasi); }
	.current { color: var(--brand-teks); font-weight: 700; }
	.current .tl-dot { border-color: var(--brand-primer); box-shadow: 0 0 0 4px rgb(229 52 26 / 0.18); }
	.tl-now {
		margin-left: auto;
		font-size: 11px;
		font-weight: 700;
		padding: 3px 8px;
		border-radius: 999px;
		background: var(--brand-lembut);
	}

	.steps { list-style: none; padding: 0; margin: 32px 0 0; display: grid; gap: 22px; }
	.steps li { display: flex; gap: 16px; }
	.step-n {
		flex: none;
		width: 34px;
		height: 34px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		font-family: var(--font-judul);
		font-weight: 800;
		color: var(--brand-primer);
		background: var(--brand-lembut);
	}
	.steps h3 { font-size: 17px; font-weight: 700; }
	.steps p { margin: 4px 0 0; font-size: 14.5px; line-height: 1.6; color: var(--teks-sekunder); }

	/* ---------- Tujuh status ---------- */
	.statuses { padding-top: 56px; text-align: center; }
	.h-small { font-size: clamp(22px, 2.6vw, 28px); }
	.statuses ul {
		list-style: none;
		padding: 0;
		margin: 24px 0 0;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 10px;
	}
	.statuses li {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 9px 14px;
		border-radius: 999px;
		background: var(--latar-kanvas);
		border: 1px solid var(--garis-default);
		font-weight: 600;
		font-size: 14px;
	}
	.statuses li.end { background: var(--latar-lembut); border-color: #f6dccf; color: var(--brand-teks); }
	.s-n { font-family: var(--font-mono); font-size: 11px; color: var(--brand-aksen); }
	.s-note { margin: 16px 0 0; font-size: 13px; color: var(--teks-redup); }

	/* ---------- Unduh ---------- */
	.download { padding: 96px 0 40px; }
	.dl-card {
		position: relative;
		overflow: hidden;
		border-radius: 28px;
		padding: 56px;
		color: #fff;
		background:
			radial-gradient(80% 90% at 0% 0%, rgb(255 220 190 / 0.4), transparent 55%),
			var(--brand-gradasi);
	}
	.dl-mark {
		position: absolute;
		right: -30px;
		bottom: -50px;
		color: rgb(255 255 255 / 0.14);
	}
	.dl-copy { position: relative; max-width: 620px; }
	.dl-copy > p { margin: 16px 0 0; font-size: 16px; line-height: 1.6; color: rgb(255 255 255 / 0.92); }
	.dl-copy .dl-note { margin-top: 14px; font-size: 13px; color: rgb(255 255 255 / 0.8); }

	/* ---------- Footer ---------- */
	.footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 24px;
		padding: 32px 0 40px;
		border-top: 1px solid var(--garis-default);
		margin-top: 56px;
		font-size: 13.5px;
		color: var(--teks-sekunder);
	}
	.footer p { margin: 0; }
	.brand-dark { color: var(--brand-primer); font-size: 17px; }
	.brand-dark span { color: var(--teks-utama); }
	.emergency { margin-left: auto !important; }
	.emergency b { color: var(--brand-primer); }

	/* ---------- Responsif ---------- */
	@media (max-width: 980px) {
		.pill-nav { display: none; }
		.stage-panel { grid-template-columns: 1fr 280px; }
		.chips-right { display: none; }
		.feature-grid { grid-template-columns: 1fr 1fr; }
		.flow { grid-template-columns: 1fr; gap: 40px; }
		.flow-visual { order: 2; }
	}
	@media (max-width: 680px) {
		.hero-copy { margin-left: auto; padding-top: 28px; }
		.lead { font-size: 16px; }
		.nav-login { font-size: 14px; }
		.stage { margin-top: 24px; }
		.stage-panel {
			grid-template-columns: 1fr;
			justify-items: center;
			padding: 0 16px;
			margin-top: 150px;
		}
		.chips-left { display: none; }
		.phone { width: min(280px, 100%); margin-top: -110px; height: 430px; }
		.hero { padding-bottom: 60px; }
		.feature-grid { grid-template-columns: 1fr; }
		.feature.wide { grid-column: auto; grid-template-columns: 1fr; gap: 18px; }
		.feature:not(.wide) .f-icon { margin-bottom: 24px; }
		.viz-report { grid-template-columns: 96px 1fr; }
		.compare { padding: 110px 0 120px; }
		.compare-cards { grid-template-columns: 1fr; }
		.c-card dl div { flex-direction: column; gap: 4px; }
		dd { text-align: left; justify-content: flex-start; }
		.fv-top { grid-template-columns: 1fr; }
		.dl-card { padding: 36px 24px; }
		.emergency { margin-left: 0 !important; }
		.facts li { font-size: 15px; }
	}
</style>
