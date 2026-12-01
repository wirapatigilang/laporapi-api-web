<script lang="ts">
	import { onMount } from 'svelte';
	import 'leaflet/dist/leaflet.css';
	import { STATUS_COLORS, type ReportStatus } from '#lib/status.js';

	export interface MapPoint {
		id: string;
		latitude: number;
		longitude: number;
		status?: ReportStatus;
		color?: string;
		label: string;
		href?: string;
		isNew?: boolean;
		kind?: string;
	}

	/** Batas kecamatan dari `GET /api/districts/boundaries` (GeoJSON FeatureCollection). */
	export interface DistrictAreas {
		type: 'FeatureCollection';
		features: {
			type: 'Feature';
			properties: { id: string; code: string; name: string; policeSector: { id: string; name: string } | null };
			geometry: { type: string; coordinates: unknown };
		}[];
	}

	let {
		points,
		lines = [],
		height = '420px',
		testid = 'map',
		fitPadding = 40,
		areas = null,
		highlightSectorId = null
	}: {
		points: MapPoint[];
		lines?: [[number, number], [number, number]][];
		height?: string;
		testid?: string;
		fitPadding?: number;
		areas?: DistrictAreas | null;
		/** Admin Polsek: wilayah Polseknya ditonjolkan. */
		highlightSectorId?: string | null;
	} = $props();

	let el: HTMLDivElement;
	let L: typeof import('leaflet') | null = null;
	let map: import('leaflet').Map | null = null;
	let layer: import('leaflet').LayerGroup | null = null;
	let areaLayer: import('leaflet').LayerGroup | null = null;
	let areaBounds: import('leaflet').LatLngBounds | null = null;
	const SEKADAU: [number, number] = [0.03, 110.9];

	function draw() {
		if (!L || !map || !layer) return;
		layer.clearLayers();
		for (const p of points) {
			const color = p.color ?? (p.status ? STATUS_COLORS[p.status] : '#e5341a');
			const marker = L.circleMarker([p.latitude, p.longitude], {
				radius: p.isNew ? 10 : 8,
				color: '#ffffff',
				weight: 2,
				fillColor: color,
				fillOpacity: 0.95,
				className: `map-marker marker-${p.status ?? p.kind ?? 'point'}${p.isNew ? ' marker-new' : ''}`
			});
			marker.bindTooltip(p.label);
			if (p.href) marker.on('click', () => (window.location.href = p.href!));
			marker.addTo(layer);
		}
		for (const [a, b] of lines) L.polyline([a, b], { color: '#5b524d', dashArray: '4 4', weight: 2 }).addTo(layer);
		if (points.length === 0 && areaBounds?.isValid()) map.fitBounds(areaBounds, { padding: [10, 10] });
		else if (points.length === 1) map.setView([points[0].latitude, points[0].longitude], 15);
		else if (points.length > 1)
			map.fitBounds(L.latLngBounds(points.map((p) => [p.latitude, p.longitude] as [number, number])), {
				padding: [fitPadding, fitPadding],
				maxZoom: 16
			});
	}

	/** Lapisan batas kecamatan: garis terang di atas citra satelit, label nama, dan keterangan Polsek saat diklik. */
	function drawAreas() {
		if (!L || !map || !areaLayer) return;
		areaLayer.clearLayers();
		areaBounds = null;
		if (!areas) return;
		const leaflet = L;
		const geo = leaflet.geoJSON(areas as unknown as Parameters<typeof leaflet.geoJSON>[0], {
			pane: 'areas',
			style: (feature) => {
				const own = !!highlightSectorId && feature?.properties?.policeSector?.id === highlightSectorId;
				return {
					color: own ? '#ff7a45' : '#ffffff',
					weight: own ? 3.5 : 2,
					opacity: 0.95,
					dashArray: own ? undefined : '6 4',
					fillColor: own ? '#ff7a45' : '#ffffff',
					fillOpacity: own ? 0.14 : 0.02,
					className: `district-boundary district-${feature?.properties?.code}${own ? ' district-own' : ''}`
				};
			},
			onEachFeature: (feature, shape) => {
				const props = feature.properties as DistrictAreas['features'][number]['properties'];
				shape.bindTooltip(props.name, { permanent: true, direction: 'center', className: 'district-label' });
				const popup = document.createElement('div');
				popup.className = 'district-popup';
				const title = document.createElement('strong');
				title.textContent = `Kecamatan ${props.name}`;
				const sector = document.createElement('span');
				sector.textContent = props.policeSector ? props.policeSector.name : 'Polsek belum ditentukan';
				popup.append(title, document.createElement('br'), sector);
				shape.bindPopup(popup);
			}
		});
		geo.addTo(areaLayer);
		areaBounds = geo.getBounds();
		el.dataset.areas = String(areas.features.length);
	}

	onMount(() => {
		let destroyed = false;
		import('leaflet').then((mod) => {
			if (destroyed) return;
			L = mod.default ?? mod;
			map = L.map(el, { zoomControl: true }).setView(SEKADAU, 10);
			// Masukan dosen 25 Nov 2026: peta dasar citra satelit agar hutan, sawah, dan kebun terlihat.
			const satellite = L.tileLayer(
				'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
				{ maxZoom: 19, maxNativeZoom: 18, attribution: 'Citra &copy; Esri, Maxar, Earthstar Geographics' }
			);
			// Label nama tempat di atas citra, di bawah penanda laporan.
			const labelPane = map.createPane('labels');
			labelPane.style.zIndex = '350';
			labelPane.style.pointerEvents = 'none';
			const labels = L.tileLayer(
				'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
				{ maxZoom: 19, maxNativeZoom: 18, pane: 'labels', opacity: 0.9 }
			);
			const street = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
				maxZoom: 19,
				attribution: '&copy; kontributor OpenStreetMap'
			});
			const satelliteWithLabels = L.layerGroup([satellite, labels]).addTo(map);
			// Batas kecamatan di atas ubin dan label tempat, di bawah penanda laporan.
			const areaPane = map.createPane('areas');
			areaPane.style.zIndex = '390';
			areaLayer = L.layerGroup().addTo(map);
			const overlays = areas ? { 'Batas kecamatan': areaLayer } : undefined;
			L.control.layers({ Satelit: satelliteWithLabels, Jalan: street }, overlays, { position: 'topright' }).addTo(map);
			layer = L.layerGroup().addTo(map);
			drawAreas();
			draw();
			el.dataset.ready = 'true';
		});
		return () => {
			destroyed = true;
			map?.remove();
		};
	});

	$effect(() => {
		// gambar ulang bila titik berubah
		void points;
		void lines;
		draw();
	});

	$effect(() => {
		void areas;
		void highlightSectorId;
		drawAreas();
	});
</script>

<div class="map" bind:this={el} style={`height:${height}`} data-testid={testid}></div>

<style>
	.map { width: 100%; border-radius: 12px; border: 1px solid #f0dcd2; z-index: 0; }
	:global(.marker-new) { animation: pulse 1.2s ease-in-out infinite; }
	@keyframes pulse { 50% { stroke-width: 6; } }
	:global(.leaflet-tooltip.district-label) {
		background: transparent;
		border: 0;
		box-shadow: none;
		color: #ffffff;
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.02em;
		text-shadow: 0 0 3px #000, 0 0 2px #000;
		pointer-events: none;
	}
	:global(.leaflet-tooltip.district-label::before) { display: none; }
</style>
