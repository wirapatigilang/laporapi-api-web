<script lang="ts">
	/** Simbol logo Pohon A dengan warna mengikuti `currentColor` (untuk latar gradasi maupun terang). */
	let { size = 32, title = '' }: { size?: number; title?: string } = $props();
</script>

<svg
	viewBox="0 0 256 256"
	width={size}
	height={size}
	fill="currentColor"
	role={title ? 'img' : undefined}
	aria-hidden={title ? undefined : 'true'}
	aria-label={title || undefined}
>
	<path
		fill-rule="evenodd"
		d="M181 234 L218.85 234 A8 8 0 0 0 225.78 222 L171.51 128 A4 4 0 0 1 174.97 122 L179.04 122 A5.2 5.2 0 0 0 183.54 114.21 L134.06 28.5 A7 7 0 0 0 121.94 28.5 L72.46 114.21 A5.2 5.2 0 0 0 76.96 122 L81.03 122 A4 4 0 0 1 84.49 128 L30.22 222 A8 8 0 0 0 37.15 234 L75 234 Q80 234 80 229 C80 213 74 197 82 180 C88 167 98 158 100 142 C105 152 110 157 116 160 C112 132 121 104 138 84 C142 113 178 137 180 186 C181 202 176 215 176 229 Q176 234 181 234 Z"
	/>
	<path fill-rule="evenodd" d="M130 166 C138 183 152 191 152 205 A22 22 0 0 1 108 205 C108 191 122 183 130 166 Z" />
</svg>
