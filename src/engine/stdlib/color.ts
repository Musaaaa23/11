const NAMED_COLORS: Record<string, string> = {
  blue: '#2962FF',
  red: '#F23645',
  green: '#089981',
  lime: '#00E676',
  orange: '#FF6D00',
  yellow: '#EAB308',
  purple: '#A855F7',
  fuchsia: '#EC4899',
  aqua: '#38BDF8',
  teal: '#14B8A6',
  white: '#F8FAFC',
  black: '#0B0E14',
  gray: '#94A3B8',
  silver: '#CBD5E1',
  navy: '#1E3A8A',
  maroon: '#881337',
  olive: '#65A30D',
};

function hexToRgba(hex: string): [number, number, number, number] | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) ? [r, g, b, 1] : null;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) ? [r, g, b, 1] : null;
  }
  if (clean.length === 8) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const a = parseInt(clean.slice(6, 8), 16) / 255;
    return Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) && Number.isFinite(a)
      ? [r, g, b, a]
      : null;
  }
  return null;
}

function parseColorComponents(input: unknown): [number, number, number, number] | null {
  const resolved = resolveScriptColor(input, '');
  if (!resolved) return null;
  if (resolved.startsWith('#')) {
    return hexToRgba(resolved);
  }
  const rgbaMatch = resolved.match(/^rgba?\(([^)]+)\)$/i);
  if (rgbaMatch) {
    const parts = rgbaMatch[1].split(',').map((s) => Number(s.trim()));
    if (parts.length >= 3 && parts.slice(0, 3).every((v) => Number.isFinite(v))) {
      const a = parts.length >= 4 && Number.isFinite(parts[3]) ? parts[3] : 1;
      return [parts[0], parts[1], parts[2], Math.max(0, Math.min(1, a))];
    }
  }
  return null;
}

export function resolveScriptColor(input: unknown, fallback = '#2962FF'): string {
  if (input === null || input === undefined) return fallback;
  const raw = String(input).trim();
  if (!raw || raw === 'na' || raw === 'null') return fallback;
  const stripped = raw.replace(/^color\./, '').toLowerCase();
  if (NAMED_COLORS[stripped]) return NAMED_COLORS[stripped];
  if (/^#[0-9a-fA-F]{8}$/.test(raw)) {
    const rgba = hexToRgba(raw);
    if (rgba) {
      return `rgba(${rgba[0]}, ${rgba[1]}, ${rgba[2]}, ${rgba[3].toFixed(3)})`;
    }
  }
  if (/^#[0-9a-fA-F]{3,6}$/.test(raw)) return raw;
  if (/^rgba?\(/i.test(raw) || /^hsla?\(/i.test(raw)) return raw;
  return fallback;
}

export function makeColorNamespace() {
  return {
    ...NAMED_COLORS,
    new(baseColor: unknown, transp = 0): string | null {
      if (baseColor === null || baseColor === undefined) return null;
      const resolved = resolveScriptColor(baseColor, '');
      if (!resolved) return null;
      const alpha = Math.max(0, Math.min(1, 1 - Number(transp || 0) / 100));
      const rgba = parseColorComponents(resolved);
      if (rgba) {
        return `rgba(${Math.round(rgba[0])}, ${Math.round(rgba[1])}, ${Math.round(rgba[2])}, ${alpha.toFixed(3)})`;
      }
      return resolved;
    },
    rgb(r: number, g: number, b: number, transp = 0): string {
      const rr = Math.max(0, Math.min(255, Math.round(Number(r) || 0)));
      const gg = Math.max(0, Math.min(255, Math.round(Number(g) || 0)));
      const bb = Math.max(0, Math.min(255, Math.round(Number(b) || 0)));
      const alpha = Math.max(0, Math.min(1, 1 - Number(transp || 0) / 100));
      return `rgba(${rr}, ${gg}, ${bb}, ${alpha.toFixed(3)})`;
    },
    from_gradient(
      value: number | null,
      bottomVal: number,
      topVal: number,
      bottomColor: unknown,
      topColor: unknown
    ): string {
      const c1 = resolveScriptColor(bottomColor, '#F23645');
      const c2 = resolveScriptColor(topColor, '#089981');
      if (value === null || !Number.isFinite(value)) return c1;
      const span = topVal - bottomVal;
      const t = span === 0 ? 0.5 : Math.max(0, Math.min(1, (value - bottomVal) / span));
      const rgb1 = parseColorComponents(c1) ?? [242, 54, 69, 1];
      const rgb2 = parseColorComponents(c2) ?? [8, 153, 129, 1];
      const r = Math.round(rgb1[0] + (rgb2[0] - rgb1[0]) * t);
      const g = Math.round(rgb1[1] + (rgb2[1] - rgb1[1]) * t);
      const b = Math.round(rgb1[2] + (rgb2[2] - rgb1[2]) * t);
      const a = rgb1[3] + (rgb2[3] - rgb1[3]) * t;
      return a < 0.999 ? `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})` : `rgb(${r}, ${g}, ${b})`;
    },
    r(c: unknown): number | null {
      const p = parseColorComponents(c);
      return p ? Math.round(p[0]) : null;
    },
    g(c: unknown): number | null {
      const p = parseColorComponents(c);
      return p ? Math.round(p[1]) : null;
    },
    b(c: unknown): number | null {
      const p = parseColorComponents(c);
      return p ? Math.round(p[2]) : null;
    },
    t(c: unknown): number | null {
      const p = parseColorComponents(c);
      return p ? Math.round((1 - p[3]) * 100) : null;
    },
  };
}
