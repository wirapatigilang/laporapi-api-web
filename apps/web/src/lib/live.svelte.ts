/**
 * Pembaruan langsung aplikasi web (UC-06 amandemen 2026-12-02).
 * Utama: satu `EventSource` bersama per tab ke penerus `/stream`; halaman berlangganan peristiwa yang relevan.
 * Bila peramban berhenti menyambung ulang (koneksi CLOSED), dibuka koneksi baru dengan jeda bertahap.
 * Cadangan (amandemen 2026-12-02 b): bila SSE tidak menyampaikan peristiwa dalam 10 detik (mis. Cloudflare
 * quick tunnel tidak mendukung SSE), klien beralih ke tarik berkala `/stream/poll` tiap 5 detik.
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
const WATCHDOG_MS = 10000;
const POLL_MS = 5000;

export const live = $state({ connected: false, unread: null as number | null, mode: 'sse' as 'sse' | 'poll' });

const listeners = new Map<LiveEvent, Set<Listener>>();
let source: EventSource | null = null;
let users = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let watchdog: ReturnType<typeof setTimeout> | null = null;
let pollTimer: ReturnType<typeof setTimeout> | null = null;
let delay = MIN_DELAY_MS;
let everConnected = false;
let receivedAny = false;
let pollSeq: number | null = null;

function emit(event: LiveEvent, payload: LivePayload) {
	for (const fn of listeners.get(event) ?? []) fn(payload);
}

function markAlive() {
	receivedAny = true;
	if (watchdog) clearTimeout(watchdog);
	watchdog = null;
}

function connect() {
	if (!browser || source || live.mode === 'poll') return;
	const es = new EventSource('/stream');
	source = es;
	receivedAny = false;
	// Aliran sehat selalu mengirim `notification` segera; bila tidak ada apa pun, jaringan menahan SSE.
	watchdog = setTimeout(() => {
		watchdog = null;
		if (!receivedAny && users > 0) startPolling();
	}, WATCHDOG_MS);
	es.onopen = () => {
		delay = MIN_DELAY_MS;
	};
	es.onerror = () => {
		live.connected = false;
		if (es.readyState === EventSource.CLOSED) {
			source = null;
			if (users > 0 && live.mode === 'sse') {
				retryTimer = setTimeout(() => {
					retryTimer = null;
					connect();
				}, delay);
				delay = Math.min(delay * 2, MAX_DELAY_MS);
			}
		}
	};
	const alive = () => {
		markAlive();
		if (!live.connected) {
			live.connected = true;
			// Tersambung kembali: muat ulang data sekali agar perubahan selama terputus tidak terlewat.
			if (everConnected) emit('reconnected', {});
			everConnected = true;
		}
	};
	for (const name of ['report-created', 'incident-updated'] as const) {
		es.addEventListener(name, (e) => {
			alive();
			emit(name, JSON.parse((e as MessageEvent).data));
		});
	}
	es.addEventListener('notification', (e) => {
		alive();
		live.unread = JSON.parse((e as MessageEvent).data).unread;
	});
	es.addEventListener('ping', alive);
}

function startPolling() {
	source?.close();
	source = null;
	if (retryTimer) clearTimeout(retryTimer);
	retryTimer = null;
	live.mode = 'poll';
	void pollOnce();
}

async function pollOnce() {
	pollTimer = null;
	if (users === 0 || live.mode !== 'poll') return;
	try {
		const res = await fetch(`/stream/poll${pollSeq !== null ? `?after=${pollSeq}` : ''}`, { cache: 'no-store' });
		if (!res.ok) throw new Error(String(res.status));
		const body = (await res.json()) as { seq: number; unread: number; reset: boolean; events: { event: LiveEvent; data: LivePayload }[] };
		const wasConnected = live.connected;
		live.connected = true;
		live.unread = body.unread;
		// Pertama kali beralih ke tarik berkala atau API dimulai ulang: muat ulang data sekali.
		if (body.reset || pollSeq === null || (!wasConnected && everConnected)) emit('reconnected', {});
		for (const e of body.events) emit(e.event, e.data);
		everConnected = true;
		pollSeq = body.seq;
	} catch {
		live.connected = false;
	}
	if (users > 0 && live.mode === 'poll') pollTimer = setTimeout(pollOnce, POLL_MS);
}

function disconnect() {
	for (const t of [retryTimer, watchdog, pollTimer]) if (t) clearTimeout(t);
	retryTimer = watchdog = pollTimer = null;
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
	if (live.mode === 'poll') {
		if (!pollTimer) void pollOnce();
	} else connect();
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
