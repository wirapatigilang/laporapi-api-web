/**
 * Pembaruan langsung aplikasi web lewat Server-Sent Events (UC-06 amandemen 2026-12-02).
 * Satu `EventSource` bersama per tab ke penerus `/stream`; halaman berlangganan peristiwa yang relevan.
 * Bila peramban berhenti menyambung ulang (koneksi CLOSED), dibuka koneksi baru dengan jeda bertahap.
 */
const browser = typeof window !== 'undefined';

export type LiveEvent = 'report-created' | 'incident-updated' | 'reconnected';
export interface LivePayload {
	incidentId?: string;
	reportId?: string;
}
type Listener = (payload: LivePayload) => void;

const MIN_DELAY_MS = 2000;
const MAX_DELAY_MS = 30000;

export const live = $state({ connected: false, unread: null as number | null });

const listeners = new Map<LiveEvent, Set<Listener>>();
let source: EventSource | null = null;
let users = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let delay = MIN_DELAY_MS;
let everConnected = false;

function emit(event: LiveEvent, payload: LivePayload) {
	for (const fn of listeners.get(event) ?? []) fn(payload);
}

function connect() {
	if (!browser || source) return;
	const es = new EventSource('/stream');
	source = es;
	es.onopen = () => {
		live.connected = true;
		delay = MIN_DELAY_MS;
		// Tersambung kembali: muat ulang data sekali agar perubahan selama terputus tidak terlewat.
		if (everConnected) emit('reconnected', {});
		everConnected = true;
	};
	es.onerror = () => {
		live.connected = false;
		if (es.readyState === EventSource.CLOSED) {
			source = null;
			if (users > 0) {
				retryTimer = setTimeout(() => {
					retryTimer = null;
					connect();
				}, delay);
				delay = Math.min(delay * 2, MAX_DELAY_MS);
			}
		}
	};
	for (const name of ['report-created', 'incident-updated'] as const) {
		es.addEventListener(name, (e) => emit(name, JSON.parse((e as MessageEvent).data)));
	}
	es.addEventListener('notification', (e) => {
		live.unread = JSON.parse((e as MessageEvent).data).unread;
	});
}

function disconnect() {
	if (retryTimer) clearTimeout(retryTimer);
	retryTimer = null;
	source?.close();
	source = null;
	live.connected = false;
}

/**
 * Berlangganan pembaruan langsung; panggil di `onMount` dan kembalikan hasilnya sebagai fungsi pembersih.
 * `handlers` dipanggil untuk peristiwa yang cocok.
 */
export function subscribeLive(handlers: Partial<Record<LiveEvent, Listener>> = {}): () => void {
	if (!browser) return () => {};
	const entries = Object.entries(handlers) as [LiveEvent, Listener][];
	for (const [event, fn] of entries) {
		if (!listeners.has(event)) listeners.set(event, new Set());
		listeners.get(event)!.add(fn);
	}
	users += 1;
	connect();
	return () => {
		for (const [event, fn] of entries) listeners.get(event)?.delete(fn);
		users -= 1;
		// Tunda sebentar: saat pindah halaman, halaman baru langsung berlangganan lagi dengan koneksi yang sama.
		setTimeout(() => {
			if (users === 0) disconnect();
		}, 1000);
	};
}

/** Menunda pemanggilan beruntun (mis. beberapa peristiwa dari satu tindakan) menjadi satu. */
export function debounce(fn: () => void, ms = 250): () => void {
	let t: ReturnType<typeof setTimeout> | null = null;
	return () => {
		if (t) clearTimeout(t);
		t = setTimeout(fn, ms);
	};
}
