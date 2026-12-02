<script lang="ts">
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { debounce, live, subscribeLive } from '#lib/live.svelte.js';
	import AppHeader from '#lib/components/AppHeader.svelte';
	import LeafletMap, { type MapPoint } from '#lib/components/LeafletMap.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { STATUS_COLORS, STATUS_LABELS, STATUS_ORDER, formatDateTime } from '#lib/status.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const unit = $derived(data.user.agency?.name ?? data.user.policeSector?.name ?? 'Polres Sekadau');
	let newIds = $state<string[]>([]);
	const unread = $derived(live.unread ?? data.unread);

	const today = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
		.format(new Date())
		.replace(',', '');

	const points: MapPoint[] = $derived(
		data.incidents.map((i) => ({
			id: i.incidentId,
			latitude: i.latitude,
			longitude: i.longitude,
			status: i.status,
			label: `${i.reportNumber} · ${STATUS_LABELS[i.status as keyof typeof STATUS_LABELS]}`,
			href: `/reports/${i.reportId}`,
			isNew: newIds.includes(i.incidentId)
		}))
	);

	// Kartu ringkasan (Figma W4 / DS 2.0 Kartu/Statistik), dihitung dari Kejadian yang tampil sesuai saringan.
	const count = (...statuses: string[]) => data.incidents.filter((i) => statuses.includes(i.status)).length;
	const emergency = $derived(data.incidents.filter((i) => i.status === 'RECEIVED' && i.priority === 'EMERGENCY').length);
	const stats = $derived([
		{
			key: 'received',
			label: 'Menunggu verifikasi',
			value: count('RECEIVED'),
			note: emergency > 0 ? `${emergency} berprioritas Darurat` : 'Status Laporan Diterima'
		},
		{ key: 'verified', label: 'Diverifikasi', value: count('VERIFIED'), note: 'Menunggu disposisi dan penugasan' },
		{ key: 'handling', label: 'Sedang ditangani', value: count('ASSIGNED', 'IN_PROGRESS'), note: 'Petugas Polres ditugaskan dan berlangsung' },
		{ key: 'resolved', label: 'Selesai dan ditutup', value: count('RESOLVED', 'CLOSED'), note: `${count('RESOLVED')} menunggu konfirmasi Warga` }
	]);

	// Laporan per kecamatan (DS 2.0): jumlah Kejadian per kecamatan, terbanyak di atas.
	const perDistrict = $derived.by(() => {
		const totals = new Map<string, number>(data.districts.map((d: { name: string }) => [d.name, 0]));
		for (const i of data.incidents) totals.set(i.district.name, (totals.get(i.district.name) ?? 0) + 1);
		const rows = [...totals.entries()].map(([name, total]) => ({ name, total }));
		rows.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'id'));
		const max = Math.max(1, ...rows.map((r) => r.total));
		return rows.map((r) => ({ ...r, pct: (r.total / max) * 100 }));
	});
	const districtCount = $derived(new Set(data.incidents.map((i) => i.district.name)).size);
	const filtered = $derived(Object.keys(data.filter).length > 0);

	onMount(() => {
		// UC-06 2a dan amandemen 2026-12-02: Laporan baru dan setiap perubahan Kejadian tampil tanpa memuat ulang halaman.
		const refresh = debounce(() => invalidateAll());
		return subscribeLive({
			'report-created': ({ incidentId }) => {
				if (incidentId && !newIds.includes(incidentId)) newIds = [incidentId, ...newIds];
				refresh();
			},
			'incident-updated': refresh,
			reconnected: refresh
		});
	});
</script>

<svelte:head><title>Dasbor Laporan · Lapor Api</title></svelte:head>

<AppHeader user={data.user} active="dashboard" unread={data.unread} />

<main class="content">
	<header class="top">
		<div>
			<p class="eyebrow">{today} · Kabupaten Sekadau</p>
			<h1>Dasbor Laporan</h1>
			{#if data.user.role === 'SECTOR_ADMIN'}
				<p class="scope" data-testid="scope-note">Menampilkan laporan di wilayah {unit}.</p>
			{:else}
				<p class="scope" data-testid="scope-note">Menampilkan semua laporan di Kabupaten Sekadau.</p>
			{/if}
		</div>
		<div class="top-actions">
			<span class="live" data-testid="live-indicator" data-live={live.connected}>{live.connected ? 'Terhubung langsung' : 'Menghubungkan…'}</span>
			<a class="bell" href="/notifications" data-testid="bell" aria-label={unread > 0 ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Zm4 4a2 2 0 0 0 4 0" /></svg>
				{#if unread > 0}<span class="dot" data-testid="bell-dot"></span>{/if}
			</a>
		</div>
	</header>

	<form class="filters" method="GET" data-testid="filters" aria-label="Saring laporan">
		<div class="filter-fields" class:compact={data.user.role === 'SECTOR_ADMIN'}>
			<label class="field">
				<span class="field-label">Status</span>
				<select name="status" value={data.filter.status ?? ''}>
					<option value="">Semua</option>
					{#each STATUS_ORDER as s}<option value={s}>{STATUS_LABELS[s]}</option>{/each}
				</select>
			</label>
			{#if data.user.role !== 'SECTOR_ADMIN'}
				<label class="field">
					<span class="field-label">Kecamatan</span>
					<select name="districtId" value={data.filter.districtId ?? ''}>
						<option value="">Semua</option>
						{#each data.districts as d}<option value={d.id}>{d.name}</option>{/each}
					</select>
				</label>
				<label class="field">
					<span class="field-label">Polsek</span>
					<select name="policeSectorId" value={data.filter.policeSectorId ?? ''}>
						<option value="">Semua</option>
						{#each data.policeSectors as p}<option value={p.id}>{p.name}</option>{/each}
					</select>
				</label>
			{/if}
			<label class="field">
				<span class="field-label">Dari tanggal</span>
				<input type="date" name="from" value={data.filter.from ?? ''} />
			</label>
			<label class="field">
				<span class="field-label">Sampai tanggal</span>
				<input type="date" name="to" value={data.filter.to ?? ''} />
			</label>
		</div>
		<div class="filter-actions">
			<a href="/dashboard" class="btn-reset" aria-disabled={!filtered}>Atur ulang</a>
			<button type="submit" class="btn-apply">Terapkan</button>
		</div>
	</form>
	{#if data.filterError}<p class="alert" role="alert">{data.filterError}</p>{/if}

	<section class="stats" aria-label="Ringkasan laporan" data-testid="stat-cards">
		{#each stats as s, idx (s.key)}
			<article class="stat" class:hero={idx === 0} data-testid={`stat-${s.key}`}>
				<p class="stat-label">{s.label}</p>
				<p class="stat-value"><span data-testid="stat-value">{s.value}</span>{#if idx === 0}<small>kejadian</small>{/if}</p>
				<p class="stat-note">{s.note}</p>
			</article>
		{/each}
	</section>

	<div class="panels">
		<section class="card map-card" aria-label="Peta laporan">
			<div class="card-head">
				<div>
					<h2>Peta kejadian</h2>
					<p class="sub">{data.incidents.length} kejadian · {districtCount} kecamatan{filtered ? ' · sesuai saringan' : ''}</p>
				</div>
			</div>
			<div class="map-wrap"><LeafletMap {points} height="440px" testid="incident-map" areas={data.areas} highlightSectorId={data.user.role === 'SECTOR_ADMIN' ? (data.user.policeSector?.id ?? null) : null} /></div>
			<ul class="legend" aria-label="Keterangan warna">
				{#each STATUS_ORDER as s}<li><span style={`background:${STATUS_COLORS[s]}`}></span>{STATUS_LABELS[s]}</li>{/each}
			</ul>
		</section>

		<section class="card district-card" aria-label="Laporan per kecamatan" data-testid="district-summary">
			<div class="card-head">
				<h2>Laporan per kecamatan</h2>
				<span class="mono">{filtered ? 'SARINGAN' : 'SEMUA'}</span>
			</div>
			{#if perDistrict.length === 0}
				<p class="sub">Belum ada data kecamatan.</p>
			{:else}
				<ul class="bars">
					{#each perDistrict as d, idx (d.name)}
						<li data-testid="district-row" data-district={d.name}>
							<div class="bar-label"><span>{d.name}</span><span class="mono" data-testid="district-total">{d.total}</span></div>
							<div class="track"><div class="fill" class:lead={idx === 0 && d.total > 0} style={`width:${d.pct}%`}></div></div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>

	<section class="card list-card" aria-label="Daftar laporan">
		<div class="card-head">
			<div>
				<h2>Laporan masuk terbaru</h2>
				<p class="sub">Satu baris per kejadian · laporan ganda digabung ke laporan utama</p>
			</div>
			<span class="mono">{data.incidents.length} KEJADIAN</span>
		</div>
		{#if data.incidents.length === 0}
			<p class="empty" data-testid="empty-state">Tidak ada laporan</p>
		{:else}
			<div class="table-wrap">
				<table data-testid="incident-list">
					<thead>
						<tr><th>Nomor</th><th>Lokasi</th><th>Waktu lapor</th><th>Ganda</th><th>Status</th></tr>
					</thead>
					<tbody>
						{#each data.incidents as i (i.incidentId)}
							<tr data-testid="incident-row" data-report-number={i.reportNumber} class:is-new={newIds.includes(i.incidentId)}>
								<td class="num"><a href={`/reports/${i.reportId}`}>{i.reportNumber}</a></td>
								<td>
									<strong>{i.district.name}</strong>
									<span class="place">{i.policeSector ? i.policeSector.name : ''}{#if !i.policeSector}<span class="warn">Polsek belum ditentukan</span>{/if}</span>
									<span class="tags">
										{#if newIds.includes(i.incidentId)}<span class="tag new" data-testid="new-tag">baru</span>{/if}
										{#if i.priority === 'EMERGENCY'}<span class="tag overdue" data-testid="flag-emergency">Darurat</span>{:else if i.priority === 'NON_EMERGENCY'}<span class="tag muted-tag" data-testid="flag-non-emergency">Tidak Darurat</span>{/if}
										{#if i.sectorPersonnelDeployed}<span class="tag standby" data-testid="flag-personnel">Personel Polsek dikerahkan</span>{/if}
									</span>
								</td>
								<td class="time">{formatDateTime(i.reportedAt)}</td>
								<td data-testid="duplicate-count" class="mono-cell">{i.duplicateCount}</td>
								<td><StatusBadge status={i.status} /></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
</main>

<style>
	.content { padding: 28px 32px 40px; max-width: 1280px; margin: 0 auto; display: grid; gap: 20px; }
	.top { display: flex; align-items: flex-start; gap: 16px; }
	.eyebrow { margin: 0 0 6px; font-size: 12px; font-weight: 700; letter-spacing: 0.9px; text-transform: uppercase; color: var(--brand-teks); }
	h1 { margin: 0; font-family: var(--font-judul); font-weight: 800; font-size: 34px; letter-spacing: -0.7px; line-height: 1.1; }
	.scope { margin: 6px 0 0; color: var(--teks-sekunder); font-size: 14px; }
	.top-actions { margin-left: auto; display: flex; align-items: center; gap: 12px; }
	.live {
		display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; font-size: 13px; font-weight: 500;
		background: var(--latar-permukaan); border: 1px solid var(--garis-default); color: var(--teks-sekunder);
	}
	.live::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--teks-redup); }
	.live[data-live='true'] { background: #e3f3e8; border-color: #e3f3e8; color: #1b6b3f; }
	.live[data-live='true']::before { background: #2e9b5f; }
	.bell {
		position: relative; display: grid; place-items: center; width: 46px; height: 46px; box-sizing: border-box; border-radius: 12px;
		border: 1.5px solid var(--garis-kuat); background: var(--latar-permukaan); color: var(--teks-utama);
	}
	.bell svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linejoin: round; }
	.dot { position: absolute; top: 10px; right: 11px; width: 8px; height: 8px; border-radius: 50%; background: var(--brand-primer); border: 2px solid #fff; }

	.filters {
		display: flex; align-items: flex-end; gap: 16px; padding: 16px 18px; border-radius: 16px;
		background: var(--latar-permukaan); border: 1px solid var(--garis-default);
	}
	.filter-fields { flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
	.filter-fields.compact { grid-template-columns: repeat(3, minmax(0, 1fr)); }
	.field { display: grid; gap: 6px; min-width: 0; }
	.field-label { font-size: 11px; font-weight: 700; letter-spacing: 0.88px; text-transform: uppercase; color: var(--teks-sekunder); }
	.field select, .field input {
		box-sizing: border-box; width: 100%; height: 44px; padding: 0 12px; border-radius: 10px;
		font: inherit; font-size: 14px; font-weight: 600; color: var(--teks-utama);
		background-color: var(--latar-permukaan); border: 1px solid var(--garis-kuat);
		transition: border-color 0.15s, box-shadow 0.15s;
	}
	.field select {
		appearance: none; -webkit-appearance: none; padding-right: 36px; text-overflow: ellipsis; cursor: pointer;
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236b5d57' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
		background-repeat: no-repeat; background-position: right 12px center; background-size: 16px;
	}
	.field input[type='date'] { cursor: text; }
	.field select:hover, .field input:hover { border-color: var(--brand-aksen); }
	.field select:focus, .field input:focus { outline: none; border-color: var(--brand-aksen); box-shadow: 0 0 0 3px var(--brand-lembut); }
	.filter-actions { display: flex; gap: 8px; flex-shrink: 0; }
	.btn-apply, .btn-reset {
		box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; height: 44px; padding: 0 20px;
		border-radius: 10px; font: inherit; font-size: 14px; font-weight: 600; white-space: nowrap; cursor: pointer; text-decoration: none;
	}
	.btn-apply { color: #fff; border: 0; background: var(--brand-gradasi); box-shadow: 0 8px 18px -10px rgba(229, 52, 26, 0.6); }
	.btn-apply:hover { filter: brightness(1.05); }
	.btn-reset { color: var(--brand-teks); background: var(--latar-permukaan); border: 1px solid var(--garis-kuat); }
	.btn-reset:hover { background: var(--brand-lembut); border-color: var(--brand-aksen); }
	.btn-reset[aria-disabled='true'] { color: var(--teks-redup); }
	.btn-apply:focus-visible, .btn-reset:focus-visible { outline: 2px solid var(--brand-aksen); outline-offset: 2px; }
	.alert { margin: 0; background: #fdecea; color: #a1180f; border-radius: 10px; padding: 10px 14px; }

	.stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
	.stat {
		display: grid; gap: 10px; align-content: start; padding: 18px 20px; border-radius: 16px;
		background: var(--latar-permukaan); border: 1px solid var(--garis-default);
	}
	.stat p { margin: 0; }
	.stat-label { font-size: 11px; font-weight: 700; letter-spacing: 0.88px; text-transform: uppercase; color: var(--teks-sekunder); }
	.stat-value { display: flex; align-items: baseline; gap: 10px; font-family: var(--font-judul); font-weight: 800; font-size: 36px; letter-spacing: -0.7px; line-height: 1; }
	.stat-value small { font-family: var(--font-isi); font-size: 14px; font-weight: 600; letter-spacing: 0; }
	.stat-note { font-size: 14px; color: var(--teks-sekunder); line-height: 1.45; }
	.stat.hero { background: var(--brand-gradasi); border-color: transparent; color: #fff; box-shadow: 0 12px 28px -10px rgba(229, 52, 26, 0.3); }
	.stat.hero .stat-label, .stat.hero .stat-note { color: #fff; }

	.panels { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 16px; align-items: stretch; }
	.card { background: var(--latar-permukaan); border: 1px solid var(--garis-default); border-radius: 20px; padding: 22px 24px; display: grid; gap: 16px; align-content: start; }
	.card-head { display: flex; align-items: center; gap: 8px; }
	.card-head > :first-child { flex: 1; min-width: 0; }
	h2 { margin: 0; font-family: var(--font-judul); font-weight: 700; font-size: 20px; letter-spacing: -0.1px; }
	.sub { margin: 4px 0 0; font-size: 14px; color: var(--teks-sekunder); }
	.mono { font-family: var(--font-mono); font-size: 12px; color: var(--teks-redup); letter-spacing: 0.4px; }
	.map-wrap { border-radius: 14px; overflow: hidden; background: var(--latar-lembut); }
	.legend { list-style: none; display: flex; flex-wrap: wrap; gap: 8px 16px; padding: 0; margin: 0; font-size: 12px; color: var(--teks-sekunder); }
	.legend span { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; }

	.bars { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px; }
	.bars li { display: grid; gap: 6px; }
	.bar-label { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; }
	.bar-label .mono { color: var(--teks-utama); }
	.track { height: 6px; border-radius: 3px; background: var(--latar-kanvas); overflow: hidden; }
	.fill { height: 100%; border-radius: 3px; background: var(--brand-aksen); }
	.fill.lead { background: linear-gradient(90deg, #ff7a45, #e81a12); }

	.list-card { padding: 22px 0 0; gap: 12px; overflow: hidden; }
	.list-card .card-head { padding: 0 24px; }
	.table-wrap { overflow: auto; max-height: 560px; }
	table { width: 100%; border-collapse: collapse; font-size: 14px; }
	th {
		position: sticky; top: 0; z-index: 1; text-align: left; padding: 12px 16px; background: var(--latar-lembut);
		font-family: var(--font-mono); font-size: 11px; font-weight: 500; letter-spacing: 0.6px; text-transform: uppercase; color: var(--teks-sekunder);
	}
	td { padding: 14px 16px; border-top: 1px solid var(--garis-default); vertical-align: middle; }
	th:first-child, td:first-child { padding-left: 24px; }
	th:last-child, td:last-child { padding-right: 24px; }
	td strong { display: block; font-weight: 600; }
	.place { display: block; font-size: 12px; color: var(--teks-sekunder); }
	.num a { font-family: var(--font-mono); font-size: 13px; color: var(--teks-utama); text-decoration: none; font-weight: 500; }
	.num a:hover { color: var(--brand-teks); text-decoration: underline; }
	.time, .mono-cell { font-family: var(--font-mono); font-size: 13px; color: var(--teks-sekunder); white-space: nowrap; }
	tr.is-new { background: var(--latar-lembut); box-shadow: inset 3px 0 0 var(--brand-primer); }
	tr.is-new .num a { color: var(--brand-teks); }
	.tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
	.tags:empty { display: none; }
	.tag { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; }
	.tag.new { background: var(--brand-primer); color: #fff; }
	.tag.standby { background: #e3f3e8; color: #1b6b3f; }
	.tag.muted-tag { background: #f1f3f5; color: #495057; }
	.tag.overdue { background: var(--brand-lembut); color: var(--brand-teks); }
	.warn { color: var(--brand-teks); }
	.empty { padding: 32px; text-align: center; color: var(--teks-redup); margin: 0; border-top: 1px solid var(--garis-default); }

	@media (max-width: 1280px) {
		.filters { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; align-items: end; }
		.filter-fields, .filter-fields.compact { display: contents; }
		.filter-actions { grid-column: -2 / -1; }
		.filter-actions > * { flex: 1; }
	}
	@media (max-width: 1100px) {
		.stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.panels { grid-template-columns: 1fr; }
	}
	@media (max-width: 640px) {
		.content { padding: 20px 16px 32px; }
		.top { flex-direction: column; }
		.top-actions { margin-left: 0; }
		.stats { grid-template-columns: 1fr; }
		.filters { padding: 14px; }
		.filters { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.filter-fields .field:first-child, .filter-actions { grid-column: 1 / -1; }
	}
</style>
