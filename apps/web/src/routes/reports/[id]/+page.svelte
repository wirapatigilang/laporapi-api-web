<script lang="ts">
	import AppHeader from '#lib/components/AppHeader.svelte';
	import LeafletMap, { type MapPoint } from '#lib/components/LeafletMap.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { formatCoord, formatDateTime, formatMeters, STATUS_COLORS, type ReportStatus } from '#lib/status.js';
	import { ROLE_LABELS } from '#lib/roles.js';
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { debounce, live, subscribeLive } from '#lib/live.svelte.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const r = $derived(data.report);
	const h = $derived(data.hotspots);
	const role = $derived(data.user.role);
	// Admin Polres (BPMN lane Admin Polres): verifikasi atau tolak saat Laporan Diterima, lalu disposisi + penugasan.
	const isAdmin = $derived(role === 'ADMIN');
	const canDecide = $derived(isAdmin && r.status === 'RECEIVED');
	const lastStatusIndex = $derived(r.history.findLastIndex((e: { type: string }) => e.type === 'STATUS'));
	const canDispose = $derived(isAdmin && r.status === 'VERIFIED');
	// Admin Polsek (BPMN lane Admin Polsek): prioritas dan personel Polsek.
	const isSectorAdmin = $derived(role === 'SECTOR_ADMIN');
	const canSetPriority = $derived(isSectorAdmin && r.status === 'RECEIVED');
	const canAssignPersonnel = $derived(canSetPriority && r.priority?.value === 'EMERGENCY');
	const activePersonnel = $derived((r.sectorPersonnel ?? []).filter((p: any) => !p.withdrawnAt));
	const canWithdraw = $derived(isSectorAdmin && r.status === 'REJECTED' && activePersonnel.length > 0);

	let confirming = $state<null | 'verify' | 'reject' | 'dispose' | 'priority' | 'personnel' | 'withdraw'>(null);
	let pendingPriority = $state<'EMERGENCY' | 'NON_EMERGENCY'>('EMERGENCY');
	const dupNote = $derived(r.duplicates.length ? ` dan ${r.duplicates.length} laporan ganda` : '');

	// Dialog Tugaskan Personel Polsek: pilih semua dan hitungan pilihan.
	const assignedIds = $derived(new Set<string>((r.sectorPersonnel ?? []).map((p: any) => p.id)));
	const available = $derived(data.personnel.filter((p: any) => !assignedIds.has(p.id)));
	let selected = $state<string[]>([]);
	const allSelected = $derived(available.length > 0 && available.every((p: any) => selected.includes(p.id)));
	const toggleAll = () => (selected = allSelected ? [] : available.map((p: any) => p.id));
	const openPersonnel = () => {
		selected = [];
		confirming = 'personnel';
	};
	const openPriority = (p: 'EMERGENCY' | 'NON_EMERGENCY') => {
		pendingPriority = p;
		confirming = 'priority';
	};
	let officerChoice = $state('');
	let showPhone = $state(false);
	let showFieldCheck = $state(false);
	let busy = $state(false);

	/** Setelah tindakan: tutup dialog dan muat ulang data halaman. */
	const submitting = () => {
		busy = true;
		return async ({ result, update }: { result: { type: string }; update: (o?: { reset?: boolean }) => Promise<void> }) => {
			busy = false;
			// Dialog tetap terbuka bila isian ditolak (422) agar pesan tampil di dalamnya.
			if (!(result.type === 'failure' && (confirming === 'reject' || confirming === 'dispose' || confirming === 'personnel') && (result as any).status === 422)) confirming = null;
			await update({ reset: false });
		};
	};

	// Amandemen UC-06 2026-12-02: perubahan pada Kejadian ini (status, prioritas, penugasan, disposisi, riwayat)
	// tampil tanpa memuat ulang. Isian formulir dan dialog yang sedang terbuka tetap.
	onMount(() => {
		const refresh = debounce(() => invalidateAll());
		return subscribeLive({
			'incident-updated': ({ incidentId }) => {
				if (incidentId === data.report.incident?.id) refresh();
			},
			reconnected: refresh
		});
	});

	const points: MapPoint[] = $derived.by(() => {
		const list: MapPoint[] = [
			{ id: 'report', latitude: r.latitude, longitude: r.longitude, status: r.status, label: `Lokasi laporan (${r.locationSource === 'PHOTO' ? 'koordinat foto' : 'GPS perangkat'})` }
		];
		if (r.photoCoordinate && r.locationSource === 'DEVICE')
			list.push({ id: 'photo', latitude: r.photoCoordinate.latitude, longitude: r.photoCoordinate.longitude, color: '#212529', kind: 'photo', label: 'Koordinat foto (EXIF)' });
		for (const [i, hs] of (h?.hotspots ?? []).entries())
			list.push({ id: `hs-${i}`, latitude: hs.latitude, longitude: hs.longitude, color: '#fab005', kind: 'hotspot', label: `Titik panas ${formatMeters(hs.distanceMeters)}` });
		return list;
	});
	const lines = $derived(
		r.photoCoordinate && r.locationSource === 'DEVICE'
			? ([[[r.latitude, r.longitude], [r.photoCoordinate.latitude, r.photoCoordinate.longitude]]] as [[number, number], [number, number]][])
			: []
	);
	const AGENCY_TYPE_LABELS: Record<string, string> = {
		BPBD: 'Penanggulangan bencana',
		ENVIRONMENT_AGENCY: 'Lingkungan hidup',
		MANGGALA_AGNI: 'Pengendalian karhutla',
		FIRE_DEPARTMENT: 'Pemadam kebakaran',
		MILITARY: 'TNI'
	};
</script>

<svelte:head><title>{r.reportNumber} · Lapor Api</title></svelte:head>

<AppHeader user={data.user} />

<main class="content">
	<a class="back" href="/dashboard">← Dasbor Laporan</a>
	<div class="head">
		<h1 data-testid="report-number">{r.reportNumber}</h1>
		<span data-testid="report-status"><StatusBadge status={r.status} /></span>
		{#if r.priority}<span class="tag" class:overdue={r.priority.value === 'EMERGENCY'} class:plain={r.priority.value !== 'EMERGENCY'} data-testid="priority-flag" data-priority={r.priority.value}>{r.priority.label}</span>{/if}
		{#if activePersonnel.length}<span class="tag standby" data-testid="personnel-flag">Personel Polsek dikerahkan</span>{/if}
		{#if r.isDuplicate}<span class="note" data-testid="duplicate-of">Tergabung dengan laporan <a href={`/reports/${r.primaryReport.id}`}>{r.primaryReport.reportNumber}</a></span>{/if}
		<span class="live" data-testid="live-indicator" data-live={live.connected}>{live.connected ? 'Terhubung langsung' : 'Menghubungkan…'}</span>
	</div>

	{#if form?.message && !(confirming && form.action === confirming)}
		<p class={form.success ? 'result ok' : 'result err'} role={form.success ? 'status' : 'alert'} data-testid="action-result" data-action={form.action}>{form.message}</p>
	{/if}

	{#if isAdmin}
		<section class="card actions" data-testid="admin-actions" aria-label="Tindakan Admin Polres">
			<div class="action-bar">
				<div class="group" role="group" aria-labelledby="grp-flow">
					<span class="group-label" id="grp-flow">Alur penanganan</span>
					<div class="buttons">
						<button type="button" class="primary" data-testid="verify-button" disabled={!canDecide || busy} title={canDecide ? undefined : 'Hanya untuk laporan berstatus Laporan Diterima'} onclick={() => (confirming = 'verify')}>Verifikasi</button>
						<button type="button" class="primary" data-testid="dispose-button" disabled={!canDispose || busy} title={canDispose ? undefined : 'Hanya untuk laporan berstatus Laporan Diverifikasi'} onclick={() => { officerChoice = ''; confirming = 'dispose'; }}>Disposisi dan Tugaskan</button>
					</div>
				</div>
				<div class="group" role="group" aria-labelledby="grp-contact">
					<span class="group-label" id="grp-contact">Komunikasi</span>
					<div class="buttons">
						<button type="button" class="ghost" data-testid="contact-button" aria-pressed={showPhone} onclick={() => (showPhone = !showPhone)}>Hubungi Warga</button>
						<button type="button" class="ghost" data-testid="field-check-button" disabled={!canDecide} aria-pressed={showFieldCheck} title={canDecide ? undefined : 'Hanya untuk laporan berstatus Laporan Diterima'} onclick={() => (showFieldCheck = !showFieldCheck)}>Minta Cek Lapangan</button>
					</div>
				</div>
				<div class="group danger-zone" role="group" aria-labelledby="grp-danger">
					<span class="group-label" id="grp-danger">Penolakan</span>
					<div class="buttons">
						<button type="button" class="danger" data-testid="reject-button" disabled={!canDecide || busy} title={canDecide ? 'Status menjadi Laporan Ditolak' : 'Hanya untuk laporan berstatus Laporan Diterima'} onclick={() => (confirming = 'reject')}>Tolak Laporan</button>
					</div>
				</div>
			</div>
			{#if showPhone}
				<p class="contact" data-testid="contact-info">Hubungi {r.reporter.name}:
					<a href={`tel:${r.reporter.phoneNumber}`} data-testid="contact-phone">{r.reporter.phoneNumber}</a></p>
			{/if}
			{#if showFieldCheck && canDecide}
				<form method="POST" action="?/fieldCheck" use:enhance={() => { const done = submitting(); return async (o) => { await done(o); if (o.result.type === 'success') showFieldCheck = false; }; }} data-testid="field-check-form" class="stack">
					<label for="fc-note">Catatan untuk Admin Polsek</label>
					<textarea id="fc-note" name="note" rows="3" maxlength="500" placeholder="Contoh: mohon pastikan asap di lokasi berasal dari lahan terbakar"></textarea>
					{#if form?.action === 'fieldCheck' && form?.fields?.note}<small class="field-error" data-testid="note-error">{form.fields.note}</small>{/if}
					<div><button type="submit" class="primary" disabled={busy}>Kirim permintaan</button></div>
				</form>
			{/if}
		</section>
	{/if}

	{#if isSectorAdmin}
		<section class="card actions" data-testid="sector-actions" aria-label="Tindakan Admin Polsek">
			<div class="action-bar">
				<div class="group" role="group" aria-labelledby="grp-priority">
					<span class="group-label" id="grp-priority">Kondisi darurat</span>
					<div class="buttons">
						<button type="button" class="danger" data-testid="priority-emergency" disabled={!canSetPriority || busy || r.priority?.value === 'EMERGENCY'} onclick={() => openPriority('EMERGENCY')}>Darurat</button>
						<button type="button" class="ghost" data-testid="priority-non-emergency" disabled={!canSetPriority || busy || r.priority?.value === 'NON_EMERGENCY'} onclick={() => openPriority('NON_EMERGENCY')}>Tidak Darurat</button>
					</div>
				</div>
				<div class="group" role="group" aria-labelledby="grp-personnel">
					<span class="group-label" id="grp-personnel">Personel Polsek</span>
					<div class="buttons">
						<button type="button" class="primary" data-testid="assign-personnel-button" disabled={!canAssignPersonnel || busy} title={canAssignPersonnel ? undefined : 'Hanya untuk kejadian Darurat yang belum diverifikasi'} onclick={openPersonnel}>Tugaskan Personel ke Lokasi</button>
						<button type="button" class="ghost" data-testid="withdraw-personnel-button" disabled={!canWithdraw || busy} title={canWithdraw ? undefined : 'Hanya bila laporan ditolak dan personel masih dikerahkan'} onclick={() => (confirming = 'withdraw')}>Tarik Personel</button>
					</div>
				</div>
			</div>
			{#if !canSetPriority}<p class="muted small" data-testid="sector-locked">Prioritas dan penugasan personel hanya diatur saat Laporan Diterima.</p>{/if}
		</section>
	{/if}

	{#snippet transition(next: 'VERIFIED' | 'REJECTED' | 'ASSIGNED')}
		<div class="transition" data-testid="status-transition" aria-label="Perubahan status">
			<div><small>Status sekarang</small><StatusBadge status={r.status} /></div>
			<span class="arrow" aria-hidden="true">→</span>
			<div><small>Status baru</small><StatusBadge status={next} /></div>
		</div>
	{/snippet}

	{#if confirming === 'reject'}
		{@const fields = form?.action === 'reject' ? (form?.fields ?? {}) : {}}
		{@const values = form?.action === 'reject' ? ((form as any)?.values ?? {}) : {}}
		<div class="backdrop" role="presentation">
			<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="reject-title" data-testid="reject-dialog">
				<p class="eyebrow danger-text">Ubah status</p>
				<h2 id="reject-title">Tolak laporan {r.reportNumber}?</h2>
				{@render transition('REJECTED')}
				<form method="POST" action="?/reject" use:enhance={submitting} class="stack">
					<fieldset class="reasons">
						<legend>Alasan penolakan</legend>
						{#each data.rejectionReasons as reason}
							<label class="radio"><input type="radio" name="reasonId" value={reason.id} checked={values.reasonId === reason.id} data-testid="reason-option" />{reason.label}</label>
						{/each}
					</fieldset>
					{#if fields.reasonId}<small class="field-error" data-testid="reason-error">{fields.reasonId}</small>{/if}
					<label for="reject-note">Catatan tambahan <small class="muted">(wajib untuk alasan Lainnya)</small></label>
					<textarea id="reject-note" name="note" rows="3" maxlength="500">{values.note ?? ''}</textarea>
					{#if fields.note}<small class="field-error" data-testid="reject-note-error">{fields.note}</small>{/if}
					<ul class="effects">
						<li>Laporan{dupNote} berstatus <strong>Laporan Ditolak</strong> dan tiket kejadian ditutup. Status ini tidak dapat diubah lagi.</li>
						<li>Warga menerima notifikasi beserta alasan penolakan.</li>
						<li>Admin Polsek diberi tahu{activePersonnel.length ? ` dan diminta menarik ${activePersonnel.length} personel Polsek yang dikerahkan` : ''}.</li>
					</ul>
					<div class="buttons end">
						<button type="button" class="ghost" data-testid="reject-cancel" onclick={() => (confirming = null)}>Batal</button>
						<button type="submit" class="danger-solid" data-testid="reject-submit" disabled={busy}>Ya, tolak laporan</button>
					</div>
				</form>
			</div>
		</div>
	{/if}

	{#if confirming === 'dispose'}
		{@const fields = form?.action === 'dispose' ? (form?.fields ?? {}) : {}}
		<div class="backdrop" role="presentation">
			<div class="dialog wide" role="dialog" aria-modal="true" aria-labelledby="dispose-title" data-testid="dispose-dialog">
				<p class="eyebrow">Ubah status</p>
				<h2 id="dispose-title">Disposisikan laporan {r.reportNumber} dan tugaskan Petugas Polres</h2>
				{@render transition('ASSIGNED')}
				<form method="POST" action="?/dispose" use:enhance={submitting} class="stack">
					<span class="legend-title">Disposisi ke seluruh instansi ({data.agencies.length}{r.policeSector ? ' + personel Polsek wilayah' : ''})</span>
					<div class="agency-grid" data-testid="disposition-agencies">
						{#each data.agencies as a (a.id)}
							<div class="agency checked sent">
								<span class="agency-text">
									<span class="agency-name" data-testid="disposition-agency">{a.name}</span>
									{#if a.type}<small class="muted">{AGENCY_TYPE_LABELS[a.type] ?? a.type}</small>{/if}
								</span>
							</div>
						{/each}
					</div>
					<label for="police-officer">Petugas Polres yang ditugaskan</label>
					<select id="police-officer" name="policeOfficerId" data-testid="police-officer-select" class:empty={!officerChoice} bind:value={officerChoice}>
						<option value="">Pilih Petugas Polres</option>
						{#each data.policeOfficers as o (o.id)}
							<option value={o.id}>{o.name}{o.activeAssignments ? ` (${o.activeAssignments} kejadian aktif)` : ''}</option>
						{/each}
					</select>
					{#if fields.policeOfficerId}<small class="field-error" data-testid="police-officer-error">{fields.policeOfficerId}</small>{/if}
					<label for="dispose-note">Catatan untuk petugas <small class="muted">(opsional)</small></label>
					<textarea id="dispose-note" name="note" rows="2" maxlength="500" placeholder="Contoh: akses lewat jalan desa, lahan gambut"></textarea>
					<ul class="effects">
						<li>Laporan{dupNote} berstatus <strong>Petugas Ditugaskan</strong>.</li>
						<li>Seluruh Petugas Instansi{r.policeSector ? ` dan personel ${r.policeSector.name}` : ''} menerima notifikasi disposisi.</li>
						<li>Petugas Polres terpilih menerima notifikasi penugasan dan memperbarui status dari aplikasi Android.</li>
						<li>Warga menerima notifikasi bahwa petugas sudah ditugaskan.</li>
					</ul>
					<div class="buttons end">
						<button type="button" class="ghost" data-testid="dispose-cancel" onclick={() => (confirming = null)}>Batal</button>
						<button type="submit" class="primary" data-testid="dispose-submit" disabled={busy}>Ya, disposisikan dan tugaskan</button>
					</div>
				</form>
			</div>
		</div>
	{/if}

	{#if confirming === 'verify'}
		<div class="backdrop" role="presentation">
			<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="verify-title" data-testid="confirm-dialog">
				<p class="eyebrow">Ubah status</p>
				<h2 id="verify-title">Verifikasi laporan {r.reportNumber}?</h2>
				{@render transition('VERIFIED')}
				<ul class="effects">
					<li data-testid="verify-priority-note">
						{#if r.priority}Prioritas dari Admin Polsek: <strong>{r.priority.label}</strong>.{:else}Admin Polsek belum menetapkan prioritas.{/if}
					</li>
					<li>Laporan dinyatakan valid berdasarkan foto, lokasi, prioritas, dan petunjuk titik panas.</li>
					<li>Laporan{dupNote} berstatus <strong>Laporan Diverifikasi</strong>, lalu didisposisikan ke seluruh instansi.</li>
					<li>Warga dan Admin Polsek menerima notifikasi.</li>
				</ul>
				<form method="POST" action="?/verify" use:enhance={submitting} class="buttons end">
					<button type="button" class="ghost" data-testid="confirm-cancel" onclick={() => (confirming = null)}>Batal</button>
					<button type="submit" class="primary" data-testid="confirm-yes" disabled={busy}>Ya, verifikasi</button>
				</form>
			</div>
		</div>
	{/if}

	{#if confirming === 'priority'}
		<div class="backdrop" role="presentation">
			<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="priority-title" data-testid="priority-dialog">
				<p class="eyebrow">Prioritas kejadian</p>
				<h2 id="priority-title">Tetapkan prioritas {pendingPriority === 'EMERGENCY' ? 'Darurat' : 'Tidak Darurat'} untuk laporan {r.reportNumber}?</h2>
				<form method="POST" action="?/priority" use:enhance={submitting} class="stack">
					<input type="hidden" name="priority" value={pendingPriority} />
					<label for="priority-note">Catatan <small class="muted">(opsional)</small></label>
					<textarea id="priority-note" name="note" rows="2" maxlength="500" placeholder="Contoh: api dekat permukiman"></textarea>
					<ul class="effects">
						<li>Status tetap <strong>{r.statusLabel}</strong>. Prioritas menjadi bahan pertimbangan Admin Polres saat verifikasi.</li>
						{#if pendingPriority === 'EMERGENCY'}<li>Setelah itu Anda dapat menugaskan personel Polsek ke lokasi sebelum verifikasi.</li>{/if}
						<li>Admin Polres menerima notifikasi.</li>
					</ul>
					<div class="buttons end">
						<button type="button" class="ghost" data-testid="priority-cancel" onclick={() => (confirming = null)}>Batal</button>
						<button type="submit" class="primary" data-testid="priority-yes" disabled={busy}>Ya, tetapkan</button>
					</div>
				</form>
			</div>
		</div>
	{/if}

	{#if confirming === 'personnel'}
		{@const fields = form?.action === 'personnel' ? (form?.fields ?? {}) : {}}
		<div class="backdrop" role="presentation">
			<div class="dialog wide" role="dialog" aria-modal="true" aria-labelledby="personnel-title" data-testid="personnel-dialog">
				<p class="eyebrow">Kejadian Darurat</p>
				<h2 id="personnel-title">Tugaskan personel Polsek ke lokasi laporan {r.reportNumber}</h2>
				<form method="POST" action="?/personnel" use:enhance={submitting} class="stack">
					<div class="pick-head">
						<span id="personnel-legend" class="legend-title">Personel {data.user.policeSector?.name ?? 'Polsek'}</span>
						<span class="muted small-inline" data-testid="personnel-selected-count">{selected.length} dari {available.length} dipilih</span>
						<button type="button" class="link" data-testid="select-all-personnel" disabled={available.length === 0} onclick={toggleAll}>
							{allSelected ? 'Batalkan semua' : 'Pilih semua'}
						</button>
					</div>
					<div class="agency-grid" role="group" aria-labelledby="personnel-legend">
						{#each data.personnel as p (p.id)}
							{@const already = assignedIds.has(p.id)}
							<label class="agency" class:checked={selected.includes(p.id)} class:sent={already}>
								<input type="checkbox" name="officerIds" value={p.id} bind:group={selected} disabled={already} data-testid="personnel-option" />
								<span class="agency-text">
									<span class="agency-name">{p.name}</span>
									{#if already}<small class="muted">sudah ditugaskan</small>{/if}
								</span>
							</label>
						{/each}
						{#if data.personnel.length === 0}<p class="muted">Belum ada akun personel Polsek. Minta Admin Polres membuatnya.</p>{/if}
					</div>
					{#if fields.officerIds}<small class="field-error" data-testid="personnel-error">{fields.officerIds}</small>{/if}
					<label for="personnel-note">Catatan <small class="muted">(opsional)</small></label>
					<textarea id="personnel-note" name="note" rows="2" maxlength="500"></textarea>
					<ul class="effects">
						<li>Status tetap <strong>{r.statusLabel}</strong>.</li>
						<li>Personel terpilih menerima notifikasi penugasan di aplikasi Android. Bila laporan ditolak, personel ditarik.</li>
					</ul>
					<div class="buttons end">
						<button type="button" class="ghost" data-testid="personnel-cancel" onclick={() => (confirming = null)}>Batal</button>
						<button type="submit" class="primary" data-testid="personnel-submit" disabled={busy}>
							{selected.length ? `Tugaskan ${selected.length} personel` : 'Tugaskan'}
						</button>
					</div>
				</form>
			</div>
		</div>
	{/if}

	{#if confirming === 'withdraw'}
		<div class="backdrop" role="presentation">
			<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="withdraw-title" data-testid="withdraw-dialog">
				<p class="eyebrow">Laporan ditolak</p>
				<h2 id="withdraw-title">Tarik {activePersonnel.length} personel Polsek dari lokasi?</h2>
				<form method="POST" action="?/withdraw" use:enhance={submitting} class="stack">
					<ul class="effects">
						{#each activePersonnel as p}<li>{p.name}</li>{/each}
						<li>Personel menerima notifikasi penarikan. Status tetap <strong>Laporan Ditolak</strong>.</li>
					</ul>
					<div class="buttons end">
						<button type="button" class="ghost" data-testid="withdraw-cancel" onclick={() => (confirming = null)}>Batal</button>
						<button type="submit" class="primary" data-testid="withdraw-yes" disabled={busy}>Ya, tarik personel</button>
					</div>
				</form>
			</div>
		</div>
	{/if}

	<div class="grid">
		<div class="main-col">
			<section class="card">
				<img class="photo" src={`/reports/${r.id}/photo`} alt={`Foto laporan ${r.reportNumber}`} data-testid="report-photo" />
				<dl class="facts" data-testid="report-facts">
					<dt>Waktu lapor</dt><dd data-testid="reported-at">{formatDateTime(r.reportedAt)}</dd>
					<dt>Diterima sistem</dt><dd>{formatDateTime(r.receivedAt)}</dd>
					<dt>Kecamatan</dt><dd data-testid="district">{r.district.name}</dd>
					<dt>Polsek wilayah</dt><dd>{r.policeSector?.name ?? r.policeSectorNote}</dd>
					<dt>Koordinat laporan</dt><dd data-testid="coordinate">{formatCoord(r)} <small>({r.locationSource === 'PHOTO' ? 'koordinat foto' : 'GPS perangkat'})</small></dd>
					<dt>Akurasi GPS</dt><dd data-testid="gps-accuracy">{r.gpsAccuracy === null ? '–' : `± ${formatMeters(r.gpsAccuracy)}`}</dd>
					<dt>Koordinat foto (EXIF)</dt>
					<dd data-testid="photo-coordinate">
						{#if r.photoCoordinate}{formatCoord(r.photoCoordinate)}{:else}{r.photoCoordinateNote}{/if}
						{#if r.hasLocationMismatch}
							<span class="flag" data-testid="mismatch-flag">{r.locationMismatchNote}: {formatMeters(r.locationMismatchMeters)}</span>
						{:else if r.locationMismatchMeters !== null}
							<small>(selisih {formatMeters(r.locationMismatchMeters)})</small>
						{/if}
					</dd>
					<dt>Keterangan</dt><dd data-testid="description">{r.description ?? '–'}</dd>
					{#if r.rejection}
						<dt>Alasan penolakan</dt><dd data-testid="rejection-reason">{r.rejection.reason}{r.rejection.note ? `: ${r.rejection.note}` : ''}</dd>
					{/if}
				</dl>
			</section>
			<div class="card" data-testid="duplicates">
				<h2>Laporan ganda ({r.duplicates.length})</h2>
				{#if r.duplicates.length === 0}
					<p class="muted">Tidak ada laporan ganda.</p>
				{:else}
					<ul>
						{#each r.duplicates as d}
							<li data-testid="duplicate-item"><a href={`/reports/${d.id}`}>{d.reportNumber}</a> · {d.reporterName} · {formatDateTime(d.reportedAt)}</li>
						{/each}
					</ul>
				{/if}
			</div>
		</div>

		<section class="side">
			<div>
				<LeafletMap {points} {lines} height="300px" testid="detail-map" fitPadding={30} areas={data.areas} highlightSectorId={r.policeSector?.id ?? null} />
				<ul class="legend">
					<li><span style="background:#e5341a"></span>Lokasi laporan (warna sesuai status)</li>
					{#if r.photoCoordinate && r.locationSource === 'DEVICE'}<li><span style="background:#212529"></span>Koordinat foto (EXIF)</li>{/if}
					{#if h?.count}<li><span style="background:#fab005"></span>Titik panas FIRMS</li>{/if}
				</ul>
			</div>

			<div class="card" data-testid="hotspot-hint">
				<h2>Petunjuk titik panas NASA FIRMS</h2>
				{#if !h}
					<p>–</p>
				{:else if !h.available}
					<p class="muted" data-testid="hotspot-unavailable">{h.note}</p>
				{:else if h.count === 0}
					<p data-testid="hotspot-summary">Tidak ada titik panas dalam radius {h.radiusKm} km ({h.dayRange} hari terakhir).</p>
				{:else}
					<p data-testid="hotspot-summary">
						<strong data-testid="hotspot-count">{h.count}</strong> titik panas dalam radius {h.radiusKm} km ({h.dayRange} hari terakhir).
						Terdekat <strong data-testid="hotspot-nearest">{formatMeters(h.nearestMeters)}</strong>.
					</p>
				{/if}
				<p class="muted small">Hanya petunjuk untuk pertimbangan Admin Polres, bukan penentu keputusan.</p>
			</div>

			<div class="card" data-testid="assignment">
				<h2>Penugasan</h2>
				<dl class="facts compact">
					<dt>Prioritas</dt>
					<dd data-testid="priority-info">{#if r.priority}{r.priority.label} <small class="muted">· {r.priority.setBy ?? ''} {formatDateTime(r.priority.setAt)}</small>{:else}Belum ditetapkan Admin Polsek{/if}</dd>
					<dt>Petugas Polres</dt>
					<dd data-testid="police-officer">{#if r.policeOfficer}{r.policeOfficer.name}{#if r.policeOfficer.phoneNumber} · <a href={`tel:${r.policeOfficer.phoneNumber}`}>{r.policeOfficer.phoneNumber}</a>{/if}{:else}–{/if}</dd>
					<dt>Personel Polsek</dt>
					<dd>
						{#if r.sectorPersonnel?.length}
							<ul class="plain-list">
								{#each r.sectorPersonnel as p}<li data-testid="personnel-item" data-withdrawn={!!p.withdrawnAt}>{p.name}{#if p.withdrawnAt} <small class="muted">(ditarik {formatDateTime(p.withdrawnAt)})</small>{/if}</li>{/each}
							</ul>
						{:else}–{/if}
					</dd>
					{#if r.status === 'RESOLVED' && r.autoCloseAt}
						<dt>Konfirmasi Warga</dt><dd data-testid="close-deadline">Menunggu; ditutup otomatis {formatDateTime(r.autoCloseAt)}</dd>
					{/if}
				</dl>
			</div>

			{#if r.dispositions?.length}
				<div class="card" data-testid="dispositions">
					<div class="dispatch-head">
						<h2>Instansi penerima disposisi</h2>
						<span class="dispatch-count" data-testid="disposition-summary">{r.dispositions.length} instansi · {formatDateTime(r.dispositions[0].dispatchedAt)}</span>
					</div>
					<ul class="plain-list">
						{#each r.dispositions as d}<li data-testid="disposition-item">{d.agency.name}</li>{/each}
					</ul>
				</div>
			{/if}

			<div class="card" data-testid="reporter">
				<h2>Warga pelapor</h2>
				<p><span data-testid="reporter-name">{r.reporter.name}</span>
					{#if r.reporter.phoneNumber}· <a href={`tel:${r.reporter.phoneNumber}`} data-testid="reporter-phone">{r.reporter.phoneNumber}</a>{/if}</p>
			</div>
		<div class="card" data-testid="history">
			<div class="history-head">
				<h2>Riwayat Status</h2>
				<span class="muted small-inline">Terbaru di atas</span>
			</div>
			<!-- Urutan DOM tetap kronologis (lama → baru); tampilan dibalik agar yang terbaru di atas. -->
			<ol class="timeline">
				{#each r.history as e, i}
					{@const isStatus = e.type === 'STATUS'}
					{@const isCurrent = isStatus && i === lastStatusIndex}
					<li data-testid="history-item" data-type={e.type} data-activity={e.activity ?? ''} class:is-status={isStatus} class:is-current={isCurrent}>
						<span class="tl-marker" aria-hidden="true">
							{#if isStatus}
								<span class="tl-pill" style={isCurrent ? `background: ${STATUS_COLORS[e.status as ReportStatus] ?? '#e5341a'}` : ''}>{isCurrent ? 'Saat ini' : 'Status'}</span>
							{:else}
								<span class="tl-dot"></span>
							{/if}
						</span>
						<div class="tl-body">
							<strong class="tl-title">{isStatus ? e.statusLabel : (e.activityLabel ?? 'Kegiatan')}</strong>
							{#if e.note}<p class="tl-note">{e.note}</p>{/if}
							<span class="tl-meta">
								{#if e.actorName}<span>{e.actorName}{e.actorRole && ROLE_LABELS[e.actorRole] ? ` (${ROLE_LABELS[e.actorRole]})` : ''}</span><span class="tl-sep" aria-hidden="true">•</span>{/if}
								<time datetime={e.createdAt}>{formatDateTime(e.createdAt)}</time>
							</span>
						</div>
					</li>
				{/each}
			</ol>
		</div>
		</section>
	</div>
</main>

<style>
	.content { padding: 20px; max-width: 1180px; margin: 0 auto; }
	.back { color: #b4442a; font-size: 14px; text-decoration: none; }
	.head { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; margin: 8px 0 16px; }
	.live {
		margin-left: auto; display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 999px; font-size: 13px; font-weight: 500;
		background: var(--latar-permukaan); border: 1px solid var(--garis-default); color: var(--teks-sekunder);
	}
	.live::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--teks-redup); }
	.live[data-live='true'] { background: #e3f3e8; border-color: #e3f3e8; color: #1b6b3f; }
	.live[data-live='true']::before { background: #2e9b5f; }
	h1 { margin: 0; font-size: 26px; }
	h2 { font-size: 15px; margin: 0 0 8px; }
	.note { font-size: 14px; color: #5b524d; }
	.grid { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 16px; margin-bottom: 16px; align-items: start; }
	@media (max-width: 900px) { .grid { grid-template-columns: 1fr; } }
	.side, .main-col { display: grid; gap: 16px; align-content: start; }
	.card { background: #fff; border: 1px solid #f0dcd2; border-radius: 12px; padding: 16px; }
	.photo { width: 100%; max-height: 360px; object-fit: contain; background: #f8f1ed; border-radius: 8px; }
	.facts { display: grid; grid-template-columns: max-content 1fr; gap: 6px 16px; font-size: 14px; margin: 12px 0 0; }
	dt { color: #7a6f69; }
	dd { margin: 0; }
	.flag { display: inline-block; margin-left: 6px; background: #fff3bf; color: #8a5a00; font-weight: 600; font-size: 12px; padding: 2px 6px; border-radius: 6px; }
	.muted { color: #8a807a; }
	.small { font-size: 12px; margin: 4px 0 0; }
	ul { margin: 0; padding-left: 18px; font-size: 14px; }
	a { color: #b4442a; }
	.legend { list-style: none; display: flex; flex-wrap: wrap; gap: 12px; padding: 0; margin: 6px 0 0; font-size: 12px; color: #5b524d; }
	.legend span { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 4px; }
	.actions { margin-bottom: 16px; display: grid; gap: 12px; }
	.buttons { display: flex; flex-wrap: wrap; gap: 8px; }
	.buttons.end { justify-content: flex-end; }
	button { font: inherit; font-size: 14px; font-weight: 600; border-radius: 8px; padding: 8px 14px; cursor: pointer; border: 1px solid transparent; }
	button.primary { color: #fff; background: linear-gradient(90deg, #ff7a45, #e81a12); }
	button.ghost { background: #fff; color: #b4442a; border-color: #f0c4b2; }
	button.danger { background: #c92a2a; color: #fff; box-shadow: 0 6px 14px -8px rgba(201, 42, 42, 0.7); }
	button.danger:not(:disabled):hover { background: #a61e1e; }
	button.primary:not(:disabled):hover { filter: brightness(0.95); }
	button.ghost:not(:disabled):hover, button.ghost[aria-pressed='true'] { background: #fff6f1; border-color: #e5341a; }
	button:disabled, button.primary:disabled, button.danger:disabled { background: #f4f1ef; color: #a39892; border-color: #e6e0dc; box-shadow: none; filter: none; cursor: not-allowed; }
	button:focus-visible { outline: 2px solid #e5341a; outline-offset: 2px; }
	.action-bar { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 24px; }
	.group { display: grid; gap: 6px; }
	.group + .group { padding-left: 24px; border-left: 1px solid #f0dcd2; }
	.group-label { font-size: 11px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; color: #8a807a; }
	.danger-zone { margin-left: auto; }
	.danger-zone .group-label { color: #c92a2a; }
	@media (max-width: 720px) {
		.group + .group { padding-left: 0; border-left: 0; padding-top: 12px; border-top: 1px solid #f0dcd2; }
		.action-bar { flex-direction: column; align-items: stretch; }
		.danger-zone { margin-left: 0; }
	}
	.stack { display: grid; gap: 6px; font-size: 14px; }
	textarea { font: inherit; font-size: 14px; padding: 10px 12px; border: 1px solid #dccfc8; border-radius: 8px; background: #fffdfc; }
	select {
		font: inherit; font-size: 14px; color: #22140f; width: 100%; box-sizing: border-box;
		padding: 10px 40px 10px 12px; border: 1px solid #dccfc8; border-radius: 8px; cursor: pointer;
		appearance: none; -webkit-appearance: none;
		background: #fffdfc url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%23c2240f' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 14px center;
	}
	select:hover, textarea:hover { border-color: #ffb08f; }
	select:focus-visible, textarea:focus-visible { outline: none; border-color: #ff7a45; box-shadow: 0 0 0 3px rgba(255, 122, 69, 0.22); }
	select.empty { color: #a8978c; }
	select option { color: #22140f; }
	.stack > label { font-weight: 600; margin-top: 6px; }
	.field-error { color: #c92a2a; }
	.tag { display: inline-block; font-size: 12px; font-weight: 700; padding: 2px 8px; border-radius: 6px; }
	.tag.standby { background: #d3f9d8; color: #2b8a3e; }
	.tag.overdue { background: #ffe3e3; color: #c92a2a; margin-left: 6px; }
	.tag.plain { background: #f1f3f5; color: #495057; }
	.plain-list { list-style: none; padding: 0; margin: 0; display: grid; gap: 4px; }
	.facts.compact { margin-top: 0; }
	.reasons { border: 0; padding: 0; margin: 0; display: grid; gap: 6px; }
	.reasons legend { font-weight: 600; margin-bottom: 4px; }
	.radio { display: flex; gap: 8px; align-items: center; }
	.contact { margin: 0; font-size: 14px; }
	.result { border-radius: 8px; padding: 8px 12px; font-size: 14px; }
	.result.ok { background: #ebfbee; color: #2b8a3e; }
	.result.err { background: #fdecea; color: #a1180f; }
	.backdrop { position: fixed; inset: 0; background: rgba(33, 24, 20, 0.45); display: grid; place-items: center; z-index: 2000; padding: 16px; }
	.dialog { background: #fff; border-radius: 12px; padding: 20px; max-width: 440px; width: 100%; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2); }
	.dialog p { font-size: 14px; color: #5b524d; }
	.dialog { display: grid; gap: 14px; max-height: calc(100vh - 32px); overflow-y: auto; box-sizing: border-box; }
	.dialog.wide { max-width: 600px; }
	.dialog h2 { font-size: 19px; margin: 0; }
	.eyebrow { margin: 0 0 -8px; font-size: 11px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; color: #c2240f; }
	.danger-text { color: #c92a2a; }
	.transition { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 10px; background: #fff6f1; border: 1px solid #f6dccf; }
	.transition div { display: grid; gap: 4px; }
	.transition small { font-size: 11px; color: #8a807a; }
	.arrow { font-size: 18px; color: #c2240f; font-weight: 700; }
	.effects { margin: 0; padding: 12px 14px 12px 30px; border-radius: 10px; background: #fbf8f6; font-size: 13px; color: #5a4a41; display: grid; gap: 4px; }
	button.danger-solid { color: #fff; background: #c92a2a; }
	button.link { background: none; border: 0; padding: 0; color: #c2240f; font-weight: 700; text-decoration: underline; }
	.pick-head { display: flex; align-items: center; gap: 10px; }
	.legend-title { font-weight: 600; }
	.small-inline { font-size: 12px; margin-left: auto; }
	.agency-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; }
	.agency { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border: 1.5px solid #e9e0da; border-radius: 10px; cursor: pointer; background: #fff; }
	.agency:hover { border-color: #ffb08f; }
	.agency.checked { border-color: #e5341a; background: #fff6f1; }
	.agency.sent { cursor: not-allowed; background: #f6f3f1; opacity: 0.75; }
	.agency input { margin-top: 3px; accent-color: #e5341a; }
	.agency-text { display: grid; gap: 2px; }
	.agency-name { font-weight: 600; }
	.dispatch-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
	.dispatch-head h2 { margin: 0; }
	.dispatch-count { font-size: 13px; font-weight: 600; color: #5b524d; }
	.history-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 12px; }
	.history-head h2 { margin: 0; }
	.timeline { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column-reverse; position: relative; }
	.timeline li { position: relative; display: grid; grid-template-columns: 76px 1fr; gap: 12px; padding-bottom: 18px; }
	/* garis vertikal menyambung antar entri */
	.timeline li::before { content: ''; position: absolute; left: 37.25px; top: 0; bottom: 0; width: 1.5px; background: #ece3de; }
	.timeline li:last-child::before { top: 14px; }
	.timeline li:first-child { padding-bottom: 0; }
	.timeline li:first-child::before { bottom: calc(100% - 14px); }
	.tl-marker { position: relative; z-index: 1; display: flex; justify-content: center; align-items: flex-start; padding-top: 1px; }
	.tl-pill { display: inline-block; min-width: 54px; text-align: center; font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: 999px; background: #f4efec; color: #7a6f69; }
	.is-current .tl-pill { color: #fff; font-weight: 700; }
	.tl-dot { width: 9px; height: 9px; margin-top: 4px; border-radius: 50%; background: #c9bfba; box-shadow: 0 0 0 4px #fff; }
	.tl-body { display: grid; gap: 3px; min-width: 0; }
	.tl-title { font-size: 14px; font-weight: 500; color: #3b302b; }
	.is-status .tl-title { font-weight: 600; }
	.is-current .tl-title { font-weight: 700; color: #1f1612; }
	.tl-note { margin: 0; font-size: 13px; color: #5b524d; }
	.tl-meta { font-size: 12px; color: #8a807a; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
	.tl-sep { font-size: 8px; }
	@media (max-width: 560px) {
		.timeline li { grid-template-columns: 64px 1fr; }
		.timeline li::before { left: 31.25px; }
		.tl-meta { flex-direction: column; align-items: flex-start; gap: 0; }
		.tl-sep { display: none; }
	}
</style>
