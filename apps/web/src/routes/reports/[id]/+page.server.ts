import { error, fail, redirect } from '@sveltejs/kit';
import { callApi } from '#lib/server/api.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	if (!locals.user) redirect(303, locals.sessionExpired ? '/login?expired=1' : '/login');
	const res = await callApi('GET', `/api/reports/${params.id}`, { token: locals.token });
	if (res.status === 401) redirect(303, '/login?expired=1');
	if (res.status !== 200) error(res.status, res.body?.error?.message ?? 'Laporan tidak dapat dibuka');
	const status = res.body.report.status;
	const role = locals.user.role;
	const get = async (path: string, key: string) => {
		const r = await callApi('GET', path, { token: locals.token });
		return r.status === 200 ? (r.body[key] as any[]) : [];
	};
	// Admin Polres: alasan penolakan (Laporan Diterima); instansi dan Petugas Polres (Laporan Diverifikasi).
	const rejectionReasons = role === 'ADMIN' && status === 'RECEIVED' ? await get('/api/rejection-reasons', 'reasons') : [];
	const agencies = role === 'ADMIN' && status === 'VERIFIED' ? await get('/api/agencies', 'agencies') : [];
	const policeOfficers = role === 'ADMIN' && status === 'VERIFIED' ? await get('/api/police-officers', 'officers') : [];
	// Admin Polsek: personel Polseknya (Laporan Diterima).
	const personnel = role === 'SECTOR_ADMIN' && status === 'RECEIVED' ? await get('/api/sector-personnel', 'personnel') : [];
	// Batas kecamatan di peta detail membantu Admin melihat posisi laporan terhadap wilayah Polsek.
	const boundaries = await callApi('GET', '/api/districts/boundaries', { token: locals.token });
	const areas = boundaries.status === 200 ? boundaries.body : null;
	return { user: locals.user, report: res.body.report as any, hotspots: res.body.hotspots as any, rejectionReasons, agencies, policeOfficers, personnel, areas };
};

/** Meneruskan tindakan di Halaman Detail Laporan ke API dan mengembalikan pesan hasil/galat. */
async function act(
	locals: App.Locals,
	action: string,
	path: string,
	json: unknown,
	okMessage?: string
) {
	if (!locals.user) redirect(303, '/login');
	const res = await callApi('POST', path, { token: locals.token, json });
	if (res.status === 401) redirect(303, '/login?expired=1');
	if (res.status >= 400) {
		const e = res.body?.error;
		return fail(res.status, { action, message: e?.message ?? 'Tindakan gagal, coba lagi', fields: e?.fields ?? {}, values: json });
	}
	return { action, success: true, message: okMessage ?? res.body?.message ?? 'Berhasil', result: res.body };
}

export const actions: Actions = {
	// UC-07 langkah 2–6
	verify: async ({ locals, params }) => act(locals, 'verify', `/api/reports/${params.id}/verify`, {}),
	// UC-07 alternate 1a
	fieldCheck: async ({ locals, params, request }) => {
		const form = await request.formData();
		return act(locals, 'fieldCheck', `/api/reports/${params.id}/notes`, { note: String(form.get('note') ?? '') });
	},
	// UC-10: disposisi ke seluruh instansi dan penugasan Petugas Polres
	dispose: async ({ locals, params, request }) => {
		const form = await request.formData();
		return act(locals, 'dispose', `/api/reports/${params.id}/disposition`, {
			policeOfficerId: String(form.get('policeOfficerId') ?? '') || null,
			note: String(form.get('note') ?? '')
		});
	},
	// UC-09: prioritas, penugasan, dan penarikan personel Polsek (Admin Polsek)
	priority: async ({ locals, params, request }) => {
		const form = await request.formData();
		return act(locals, 'priority', `/api/reports/${params.id}/priority`, { priority: String(form.get('priority') ?? ''), note: String(form.get('note') ?? '') });
	},
	personnel: async ({ locals, params, request }) => {
		const form = await request.formData();
		return act(locals, 'personnel', `/api/reports/${params.id}/sector-personnel`, {
			officerIds: form.getAll('officerIds').map(String),
			note: String(form.get('note') ?? '')
		});
	},
	withdraw: async ({ locals, params }) => act(locals, 'withdraw', `/api/reports/${params.id}/sector-personnel/withdraw`, {}),
	// UC-08 langkah 3–6
	reject: async ({ locals, params, request }) => {
		const form = await request.formData();
		const reasonId = String(form.get('reasonId') ?? '');
		return act(locals, 'reject', `/api/reports/${params.id}/reject`, {
			reasonId: reasonId || null,
			note: String(form.get('note') ?? '')
		});
	}
};
