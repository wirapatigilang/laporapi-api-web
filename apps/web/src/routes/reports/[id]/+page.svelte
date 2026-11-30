<script lang="ts">
	import AppHeader from '#lib/components/AppHeader.svelte';
	import LeafletMap, { type MapPoint } from '#lib/components/LeafletMap.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { formatCoord, formatDateTime, formatMeters, STATUS_COLORS, STATUS_LABELS, type ReportStatus } from '#lib/status.js';
	import { ROLE_LABELS } from '#lib/roles.js';
	import { enhance } from '$app/forms';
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
	// Rel status pada dialog konfirmasi: alur utama tanpa cabang Ditolak.
	const RAIL: { status: ReportStatus; short: string }[] = [
		{ status: 'RECEIVED', short: 'Diterima' },
		{ status: 'VERIFIED', short: 'Diverifikasi' },
		{ status: 'ASSIGNED', short: 'Ditugaskan' },
		{ status: 'IN_PROGRESS', short: 'Berlangsung' },
		{ status: 'RESOLVED', short: 'Selesai' },
		{ status: 'CLOSED', short: 'Ditutup' }
	];
	const railIndex = $derived(RAIL.findIndex((x) => x.status === r.status));

	// Riwayat Status bergaya buku catatan: dikelompokkan per hari (WIB), jam di kolom kiri.
	const dayFmt = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
	const timeFmt = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false });
	const dayOf = (v: string) => dayFmt.format(new Date(v));
	const timeOf = (v: string) => timeFmt.format(new Date(v)).replace(':', '.');
	const statusCount = $derived(r.history.filter((e: { type: string }) => e.type === 'STATUS').length);
	const closeOnEscape = (ev: KeyboardEvent) => {
		if (ev.key === 'Escape' && confirming && !busy) confirming = null;
	};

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

<svelte:window onkeydown={closeOnEscape} />
<AppHeader user={data.user} />

<main class="content">
	<a class="back" href="/dashboard">← Dasbor Laporan</a>
	<div class="head">
		<h1 data-testid="report-number">{r.reportNumber}</h1>
		<span data-testid="report-status"><StatusBadge status={r.status} /></span>
		{#if r.priority}<span class="tag" class:overdue={r.priority.value === 'EMERGENCY'} class:plain={r.priority.value !== 'EMERGENCY'} data-testid="priority-flag" data-priority={r.priority.value}>{r.priority.label}</span>{/if}
		{#if activePersonnel.length}<span class="tag standby" data-testid="personnel-flag">Personel Polsek dikerahkan</span>{/if}
		{#if r.isDuplicate}<span class="note" data-testid="duplicate-of">Tergabung dengan laporan <a href={`/reports/${r.primaryReport.id}`}>{r.primaryReport.reportNumber}</a></span>{/if}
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
						<button type="button" class="primary" data-testid="dispose-button" disabled={!canDispose || busy} title={canDispose ? undefined : 'Hanya untuk laporan berstatus Laporan Diverifikasi'} onclick={() => (confirming = 'dispose')}>Disposisi dan Tugaskan</button>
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
		{@const nextIndex = RAIL.findIndex((x) => x.status === next)}
		<div class="shift" class:branch={next === 'REJECTED'} data-testid="status-transition" aria-label="Perubahan status">
			<div class="shift-pair">
				<span class="shift-from"><small>Sekarang</small>{STATUS_LABELS[r.status as ReportStatus]}</span>
				<span class="shift-arrow" aria-hidden="true"></span>
				<span class="shift-to"><small>Menjadi</small>{STATUS_LABELS[next]}</span>
			</div>
			{#if next === 'REJECTED'}
				<p class="shift-final">Status akhir. Laporan keluar dari alur penanganan dan tidak dapat dibuka kembali.</p>
			{:else}
				<ol class="rail" aria-hidden="true">
					{#each RAIL as step, k}
						<li class:done={k < railIndex} class:now={k === railIndex} class:next={k === nextIndex}><span class="rail-tick"></span><span class="rail-label">{step.short}</span></li>
					{/each}
				</ol>
			{/if}
		</div>
	{/snippet}

	{#if confirming === 'reject'}
		{@const fields = form?.action === 'reject' ? (form?.fields ?? {}) : {}}
		{@const values = form?.action === 'reject' ? ((form as any)?.values ?? {}) : {}}
		<div class="backdrop" role="presentation">
			<div class="dialog danger" role="dialog" aria-modal="true" aria-labelledby="reject-title" data-testid="reject-dialog">
				<p class="eyebrow"><span>Ubah status</span><span class="eyebrow-ref">{r.reportNumber}</span></p>
				<h2 id="reject-title">Tolak laporan ini?</h2>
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
					<ol class="effects" aria-label="Setelah dikonfirmasi">
						<li>Laporan{dupNote} berstatus <strong>Laporan Ditolak</strong> dan tiket kejadian ditutup. Status ini tidak dapat diubah lagi.</li>
						<li>Warga menerima notifikasi beserta alasan penolakan.</li>
						<li>Admin Polsek diberi tahu{activePersonnel.length ? ` dan diminta menarik ${activePersonnel.length} personel Polsek yang dikerahkan` : ''}.</li>
					</ol>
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
				<p class="eyebrow"><span>Ubah status</span><span class="eyebrow-ref">{r.reportNumber}</span></p>
				<h2 id="dispose-title">Disposisikan dan tugaskan Petugas Polres</h2>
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
					<select id="police-officer" name="policeOfficerId" data-testid="police-officer-select">
						<option value="">Pilih Petugas Polres</option>
						{#each data.policeOfficers as o (o.id)}
							<option value={o.id}>{o.name}{o.activeAssignments ? ` (${o.activeAssignments} kejadian aktif)` : ''}</option>
						{/each}
					</select>
					{#if fields.policeOfficerId}<small class="field-error" data-testid="police-officer-error">{fields.policeOfficerId}</small>{/if}
					<label for="dispose-note">Catatan untuk petugas <small class="muted">(opsional)</small></label>
					<textarea id="dispose-note" name="note" rows="2" maxlength="500" placeholder="Contoh: akses lewat jalan desa, lahan gambut"></textarea>
					<ol class="effects" aria-label="Setelah dikonfirmasi">
						<li>Laporan{dupNote} berstatus <strong>Petugas Ditugaskan</strong>.</li>
						<li>Seluruh Petugas Instansi{r.policeSector ? ` dan personel ${r.policeSector.name}` : ''} menerima notifikasi disposisi.</li>
						<li>Petugas Polres terpilih menerima notifikasi penugasan dan memperbarui status dari aplikasi Android.</li>
						<li>Warga menerima notifikasi bahwa petugas sudah ditugaskan.</li>
					</ol>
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
				<p class="eyebrow"><span>Ubah status</span><span class="eyebrow-ref">{r.reportNumber}</span></p>
				<h2 id="verify-title">Verifikasi laporan ini?</h2>
				{@render transition('VERIFIED')}
				<ol class="effects" aria-label="Setelah dikonfirmasi">
					<li data-testid="verify-priority-note">
						{#if r.priority}Prioritas dari Admin Polsek: <strong>{r.priority.label}</strong>.{:else}Admin Polsek belum menetapkan prioritas.{/if}
					</li>
					<li>Laporan dinyatakan valid berdasarkan foto, lokasi, prioritas, dan petunjuk titik panas.</li>
					<li>Laporan{dupNote} berstatus <strong>Laporan Diverifikasi</strong>, lalu didisposisikan ke seluruh instansi.</li>
					<li>Warga dan Admin Polsek menerima notifikasi.</li>
				</ol>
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
				<p class="eyebrow"><span>Prioritas kejadian</span><span class="eyebrow-ref">{r.reportNumber}</span></p>
				<h2 id="priority-title">Tetapkan sebagai <em>{pendingPriority === 'EMERGENCY' ? 'Darurat' : 'Tidak Darurat'}</em>?</h2>
				<form method="POST" action="?/priority" use:enhance={submitting} class="stack">
					<input type="hidden" name="priority" value={pendingPriority} />
					<label for="priority-note">Catatan <small class="muted">(opsional)</small></label>
					<textarea id="priority-note" name="note" rows="2" maxlength="500" placeholder="Contoh: api dekat permukiman"></textarea>
					<ol class="effects" aria-label="Setelah dikonfirmasi">
						<li>Status tetap <strong>{r.statusLabel}</strong>. Prioritas menjadi bahan pertimbangan Admin Polres saat verifikasi.</li>
						{#if pendingPriority === 'EMERGENCY'}<li>Setelah itu Anda dapat menugaskan personel Polsek ke lokasi sebelum verifikasi.</li>{/if}
						<li>Admin Polres menerima notifikasi.</li>
					</ol>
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
				<p class="eyebrow"><span>Kejadian Darurat</span><span class="eyebrow-ref">{r.reportNumber}</span></p>
				<h2 id="personnel-title">Kerahkan personel Polsek ke lokasi</h2>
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
					<ol class="effects" aria-label="Setelah dikonfirmasi">
						<li>Status tetap <strong>{r.statusLabel}</strong>.</li>
						<li>Personel terpilih menerima notifikasi penugasan di aplikasi Android. Bila laporan ditolak, personel ditarik.</li>
					</ol>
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
				<p class="eyebrow"><span>Laporan ditolak</span><span class="eyebrow-ref">{r.reportNumber}</span></p>
				<h2 id="withdraw-title">Tarik {activePersonnel.length} personel Polsek dari lokasi?</h2>
				<form method="POST" action="?/withdraw" use:enhance={submitting} class="stack">
					<ul class="roster">
						{#each activePersonnel as p}<li>{p.name}</li>{/each}
					</ul>
					<ol class="effects" aria-label="Setelah dikonfirmasi">
						<li>Personel menerima notifikasi penarikan. Status tetap <strong>Laporan Ditolak</strong>.</li>
					</ol>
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
				<LeafletMap {points} {lines} height="300px" testid="detail-map" fitPadding={30} />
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
		<div class="ledger" data-testid="history">
			<div class="ledger-head">
				<h2>Riwayat Status</h2>
				<span class="ledger-count">{statusCount} status · {r.history.length - statusCount} kegiatan · terbaru di atas</span>
			</div>
			<!-- Urutan DOM tetap kronologis (lama → baru); tampilan dibalik agar yang terbaru di atas. -->
			<ol class="ledger-list">
				{#each r.history as e, i}
					{@const isStatus = e.type === 'STATUS'}
					{@const isCurrent = isStatus && i === lastStatusIndex}
					{@const day = dayOf(e.createdAt)}
					{@const showDay = i === r.history.length - 1 || dayOf(r.history[i + 1].createdAt) !== day}
					<li data-testid="history-item" data-type={e.type} data-activity={e.activity ?? ''} class:is-status={isStatus} class:is-current={isCurrent} style={isStatus ? `--c: ${STATUS_COLORS[e.status as ReportStatus] ?? '#e5341a'}` : undefined}>
						{#if showDay}<div class="ledger-day">{day}</div>{/if}
						<div class="ledger-row">
							<time class="ledger-time" datetime={e.createdAt} title={formatDateTime(e.createdAt)}>{timeOf(e.createdAt)} <span class="ledger-tz">WIB</span></time>
							<span class="ledger-mark" aria-hidden="true"></span>
							<div class="ledger-body">
								{#if isCurrent}<span class="ledger-now">Status saat ini</span>{/if}
								<strong class="ledger-title">{isStatus ? e.statusLabel : (e.activityLabel ?? 'Kegiatan')}</strong>
								{#if e.note}<p class="ledger-note">{e.note}</p>{/if}
								<span class="ledger-actor">{#if e.actorName}{e.actorName}{#if e.actorRole && ROLE_LABELS[e.actorRole]}<span class="ledger-role">{ROLE_LABELS[e.actorRole]}</span>{/if}{:else}Sistem{/if}</span>
							</div>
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
	textarea { font: inherit; font-size: 14px; padding: 8px; border: 1px solid #dccfc8; border-radius: 8px; background: #fffdfc; }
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
	/* ---------- Dialog konfirmasi: lembar perintah, bukan kotak peringatan generik ---------- */
	.backdrop {
		position: fixed; inset: 0; z-index: 2000; padding: 16px; display: grid; place-items: center;
		background:
			radial-gradient(120% 70% at 50% 110%, rgba(232, 26, 18, 0.28), transparent 60%),
			rgba(26, 14, 10, 0.62);
		backdrop-filter: blur(3px) saturate(0.8);
	}
	.dialog {
		--ink: #22140f; --muted: #7a6a60; --rule: #ece2dc; --act: #e5341a; --act-deep: #c2240f;
		position: relative; width: 100%; max-width: 460px; box-sizing: border-box;
		max-height: calc(100vh - 32px); overflow-y: auto;
		display: grid; gap: 18px; padding: 26px 28px 22px;
		background: #fffdfb; border-radius: 4px 4px 14px 14px;
		border-top: 5px solid var(--act);
		box-shadow: 0 2px 0 rgba(255, 255, 255, 0.6) inset, 0 40px 80px -24px rgba(20, 8, 4, 0.7), 0 12px 24px -12px rgba(20, 8, 4, 0.4);
		font-family: var(--font-isi);
	}
	.dialog.danger { --act: #b3200f; --act-deep: #8f1709; }
	.dialog.wide { max-width: 620px; }
	.dialog > :global(*), .dialog > form > :global(*) { animation: rise 0.42s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
	.dialog > :nth-child(2) { animation-delay: 40ms; }
	.dialog > :nth-child(3) { animation-delay: 90ms; }
	.dialog > :nth-child(4), .dialog > form > :nth-child(1) { animation-delay: 140ms; }
	.dialog > form > :nth-child(n + 2) { animation-delay: 190ms; }
	@keyframes rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
	@media (prefers-reduced-motion: reduce) { .dialog > :global(*), .dialog > form > :global(*) { animation: none; } }

	.eyebrow { margin: 0; display: flex; justify-content: space-between; align-items: baseline; gap: 12px; font-family: var(--font-mono); font-size: 11px; letter-spacing: 1.4px; text-transform: uppercase; color: var(--act-deep); }
	.eyebrow-ref { color: var(--muted); letter-spacing: 0.6px; font-weight: 500; }
	.dialog h2 { margin: -6px 0 0; font-family: var(--font-judul); font-size: 30px; line-height: 1.05; font-weight: 800; letter-spacing: -0.8px; color: var(--ink); }
	.dialog h2 :global(em) { font-style: normal; color: var(--act); }
	.dialog p { font-size: 14px; color: #5b524d; }

	/* perubahan status: sekarang (tipis) → menjadi (tebal) + rel alur */
	.shift { display: grid; gap: 14px; padding: 14px 0 16px; border-block: 1px solid var(--rule); }
	.shift-pair { display: grid; grid-template-columns: minmax(0, 1fr) 36px minmax(0, 1.25fr); align-items: end; gap: 10px; }
	.shift-pair small { display: block; font-family: var(--font-mono); font-size: 10px; letter-spacing: 1.2px; text-transform: uppercase; color: var(--muted); margin-bottom: 4px; font-weight: 500; }
	.shift-from { font-family: var(--font-judul); font-size: 17px; font-weight: 300; color: var(--muted); line-height: 1.15; }
	.shift-to { font-family: var(--font-judul); font-size: 21px; font-weight: 800; color: var(--act); line-height: 1.1; letter-spacing: -0.3px; }
	.shift-arrow { position: relative; height: 2px; margin-bottom: 9px; background: var(--ink); }
	.shift-arrow::after { content: ''; position: absolute; right: -1px; top: -4px; border: 5px solid transparent; border-left: 7px solid var(--ink); border-right: 0; }
	.shift-final { margin: 0; font-size: 12.5px !important; color: var(--act-deep) !important; padding-left: 12px; border-left: 2px solid var(--act); }
	.rail { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(6, 1fr); }
	.rail li { position: relative; display: grid; justify-items: start; gap: 6px; }
	.rail li::before { content: ''; position: absolute; left: 0; right: 0; top: 4px; height: 2px; background: var(--rule); }
	.rail li.done::before, .rail li.now::before { background: var(--ink); }
	.rail-tick { position: relative; width: 10px; height: 10px; box-sizing: border-box; border: 2px solid #d4c7bf; background: #fffdfb; transform: rotate(45deg); }
	.rail li.done .rail-tick { background: var(--ink); border-color: var(--ink); }
	.rail li.now .rail-tick { background: #fffdfb; border-color: var(--ink); }
	.rail li.next .rail-tick { width: 14px; height: 14px; margin: -2px 0 0 -2px; background: var(--act); border-color: var(--act); box-shadow: 0 0 0 4px rgba(229, 52, 26, 0.18); }
	.rail-label { font-size: 10.5px; color: #a8978c; white-space: nowrap; }
	.rail li.now .rail-label { color: var(--ink); }
	.rail li.next .rail-label { color: var(--act); font-weight: 800; }

	/* akibat tindakan: baris bernomor bergaris rambut */
	.effects { list-style: none; margin: 0; padding: 0; counter-reset: fx; display: grid; font-size: 13.5px; color: #4a3c34; line-height: 1.45; }
	.effects::before { content: 'Setelah dikonfirmasi'; font-family: var(--font-mono); font-size: 10px; letter-spacing: 1.2px; text-transform: uppercase; color: var(--muted); padding-bottom: 6px; }
	.effects li { counter-increment: fx; position: relative; padding: 8px 0 8px 36px; border-top: 1px solid var(--rule); }
	.effects li::before { content: counter(fx, decimal-leading-zero); position: absolute; left: 0; top: 10px; font-family: var(--font-mono); font-size: 11px; color: var(--act-deep); }
	.effects :global(strong) { color: var(--ink); }
	.roster { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
	.roster li { font-size: 13px; font-weight: 600; padding: 4px 10px; border: 1px solid var(--rule); border-radius: 3px; background: #fff; }

	.dialog .buttons.end { align-items: center; gap: 18px; padding-top: 4px; }
	.dialog button.ghost { background: none; border: 0; padding: 8px 2px; color: var(--muted); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; text-decoration-color: #d4c7bf; }
	.dialog button.ghost:not(:disabled):hover { background: none; color: var(--ink); text-decoration-color: currentColor; }
	.dialog button.primary, .dialog button.danger-solid { padding: 11px 20px; border-radius: 3px; font-family: var(--font-judul); font-size: 15px; font-weight: 700; letter-spacing: 0.1px; color: #fff; background: var(--act); }
	.dialog button.primary:not(:disabled):hover, .dialog button.danger-solid:not(:disabled):hover { background: var(--act-deep); filter: none; }
	.dialog textarea, .dialog select { border-radius: 3px; border-color: #dccfc8; }

	/* ---------- Riwayat Status: buku catatan kejadian ---------- */
	.ledger {
		--paper: #1d110c; --ink-l: #f6ece5; --dim: #a8978c; --hair: rgba(246, 236, 229, 0.09);
		color: var(--ink-l); border-radius: 14px; padding: 22px 22px 10px; overflow: hidden;
		background:
			radial-gradient(140% 60% at 100% 0%, rgba(255, 122, 69, 0.16), transparent 55%),
			repeating-linear-gradient(0deg, transparent 0 27px, rgba(246, 236, 229, 0.025) 27px 28px),
			var(--paper);
		box-shadow: 0 22px 40px -28px rgba(34, 20, 15, 0.9);
	}
	.ledger-head { display: grid; gap: 4px; margin-bottom: 14px; }
	.ledger-head h2 { margin: 0; font-family: var(--font-judul); font-size: 34px; font-weight: 800; letter-spacing: -1px; line-height: 1; color: var(--ink-l); }
	.ledger-count { font-family: var(--font-mono); font-size: 11px; color: var(--dim); letter-spacing: 0.4px; }
	.ledger-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column-reverse; }
	.ledger-day { margin: 14px 0 2px; padding-bottom: 6px; font-family: var(--font-mono); font-size: 10.5px; letter-spacing: 1.3px; text-transform: uppercase; color: #ff9a6e; border-bottom: 1px solid rgba(255, 122, 69, 0.35); }
	.ledger-row { display: grid; grid-template-columns: 62px 14px minmax(0, 1fr); gap: 10px; padding: 11px 0; border-bottom: 1px solid var(--hair); }
	.ledger-list li:first-child .ledger-row { border-bottom: 0; }
	.ledger-time { font-family: var(--font-mono); font-size: 12px; color: var(--dim); padding-top: 2px; font-variant-numeric: tabular-nums; }
	.ledger-tz { font-size: 9px; letter-spacing: 0.6px; color: #7f6d62; }
	.ledger-mark { width: 9px; height: 9px; margin: 5px 0 0 2px; border-radius: 50%; border: 1.5px solid #6e5a4f; box-sizing: border-box; }
	.is-status .ledger-mark { width: 10px; height: 10px; border-radius: 1px; border: 0; background: var(--c); transform: rotate(45deg); }
	.ledger-body { display: grid; gap: 3px; min-width: 0; }
	.ledger-title { font-size: 13.5px; font-weight: 400; color: #d9cbc2; }
	.is-status .ledger-title { font-family: var(--font-judul); font-size: 16px; font-weight: 700; color: var(--ink-l); letter-spacing: -0.2px; }
	.ledger-note { margin: 2px 0 0; padding-left: 10px; border-left: 2px solid rgba(246, 236, 229, 0.18); font-size: 13px; line-height: 1.45; color: #cbbcb2; }
	.ledger-actor { font-size: 12px; color: var(--dim); display: flex; flex-wrap: wrap; gap: 0 8px; }
	.ledger-role { color: #7f6d62; }
	.ledger-role::before { content: '/ '; }
	.is-current .ledger-row { margin: 4px -12px; padding: 14px 12px; border-radius: 6px; border-bottom: 0; background: rgba(255, 122, 69, 0.1); box-shadow: inset 3px 0 0 var(--c), inset 0 0 0 1px rgba(255, 122, 69, 0.18); }
	.is-current .ledger-time { color: var(--ink-l); }
	.is-current .ledger-title { font-size: 19px; font-weight: 800; }
	.is-current .ledger-mark { width: 12px; height: 12px; box-shadow: 0 0 0 4px color-mix(in srgb, var(--c) 30%, transparent); }
	.ledger-now { font-family: var(--font-mono); font-size: 10px; letter-spacing: 1.4px; text-transform: uppercase; color: #fff; opacity: 0.85; }
	@media (max-width: 560px) {
		.dialog { padding: 22px 18px 18px; }
		.dialog h2 { font-size: 25px; }
		.rail-label { font-size: 9px; }
		.ledger-head h2 { font-size: 28px; }
	}
</style>
