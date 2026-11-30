import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/**
 * Halaman muka publik. Pengguna yang sudah masuk tetap langsung ke Dasbor Laporan
 * seperti sebelumnya; tamu melihat landing page.
 */
export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) redirect(303, '/dashboard');
	// Tautan APK Android diisi lewat process.env.APK_URL saat rilis; kosong = placeholder.
	return { apkUrl: process.env.APK_URL?.trim() || null };
};
