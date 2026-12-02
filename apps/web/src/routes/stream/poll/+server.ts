import { error, json } from '@sveltejs/kit';
import { callApi } from '#lib/server/api.js';
import type { RequestHandler } from './$types';

/** Penerus cadangan tarik berkala (UC-06 amandemen 2026-12-02 b); token tetap di cookie server. */
export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.token) error(401, 'Silakan masuk terlebih dahulu');
	const after = url.searchParams.get('after');
	const res = await callApi('GET', `/api/stream/poll${after ? `?after=${encodeURIComponent(after)}` : ''}`, { token: locals.token });
	if (res.status !== 200) error(res.status, res.body?.error?.message ?? 'Pembaruan tidak tersedia');
	return json(res.body, { headers: { 'Cache-Control': 'no-store' } });
};
