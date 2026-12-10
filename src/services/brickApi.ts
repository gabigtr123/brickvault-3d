import { BRICK_CATALOG, LEGO_COLORS } from '../data/legoCatalog';
import { computeManifestFromBricks, normalizeSetCode } from '../data/setsDatabase';
import { fetchSetFromRebrickable } from './rebrickable';
import type { LegoSet, PlacedBrick } from '../types/lego';

const ENV_API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ?? '';

export interface WorkerSetResponse {
  code: string;
  setNum: string;
  name: string;
  year: number;
  theme: string;
  officialPieceCount: number;
  imageUrl?: string;
  hasLdrawModel: boolean;
  ldrawUrl?: string;
  ldrawFileName?: string;
  partsLibraryUrl?: string;
  parts: Array<{
    partNum: string;
    name: string;
    colorId: number;
    colorRgb: string;
    quantity: number;
  }>;
  sources: {
    omr: boolean;
    rebrickable: boolean;
  };
}

export function getEffectiveApiBaseUrl(settingsOverride?: string): string {
  const raw = (settingsOverride?.trim() || ENV_API_BASE || '').replace(/\/+$/, '');
  return raw;
}

export function getLDrawPartsLibraryUrl(settingsOverride?: string): string | undefined {
  const base = getEffectiveApiBaseUrl(settingsOverride);
  return base ? `${base}/ldraw/` : undefined;
}

function mapClosestColor(rebrickableColorId: number, rgbHex?: string): number {
  const exact = LEGO_COLORS.find((c) => c.id === rebrickableColorId);
  if (exact) return exact.id;
  if (!rgbHex) return 71;

  const clean = rgbHex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 128;
  const g = parseInt(clean.slice(2, 4), 16) || 128;
  const b = parseInt(clean.slice(4, 6), 16) || 128;

  let bestId = 71;
  let bestDist = Infinity;
  for (const c of LEGO_COLORS) {
    const ch = c.hex.replace('#', '');
    const cr = parseInt(ch.slice(0, 2), 16);
    const cg = parseInt(ch.slice(2, 4), 16);
    const cb = parseInt(ch.slice(4, 6), 16);
    const dist = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      bestId = c.id;
    }
  }
  return bestId;
}

function mapCatalogPart(partNum: string): string {
  const exact = BRICK_CATALOG.find((b) => b.partId === partNum);
  if (exact) return exact.partId;
  const structural = ['3001', '3003', '3004', '3010', '3020', '3022', '3039', '3068'];
  let hash = 0;
  for (let i = 0; i < partNum.length; i++) {
    hash = (hash * 31 + partNum.charCodeAt(i)) % 997;
  }
  return structural[hash % structural.length];
}

function buildProceduralFallbackBricks(
  code: string,
  parts: Array<{ partId: string; colorId: number; quantity: number }>
): PlacedBrick[] {
  const expanded: Array<{ partId: string; colorId: number }> = [];
  for (const p of parts) {
    const count = Math.min(p.quantity, 8);
    for (let i = 0; i < count; i++) {
      expanded.push({ partId: p.partId, colorId: p.colorId });
      if (expanded.length >= 96) break;
    }
    if (expanded.length >= 96) break;
  }

  const placed: PlacedBrick[] = [];
  const gridRadius = 4;
  let idx = 0;
  let layerY = 0;

  while (idx < expanded.length && layerY < 24) {
    const shrink = Math.floor(layerY / 6);
    const r = Math.max(1, gridRadius - shrink);
    for (let z = -r; z <= r && idx < expanded.length; z += 2) {
      for (let x = -r; x <= r && idx < expanded.length; x += 2) {
        const item = expanded[idx++];
        placed.push({
          id: `api-${code}-${idx}`,
          partId: item.partId,
          colorId: item.colorId,
          x,
          y: layerY,
          z,
          rotation: ((idx % 2) as 0 | 1),
        });
      }
    }
    layerY += 3;
  }
  return placed;
}

/**
 * Searches for a LEGO set online:
 * 1. If Cloudflare Worker API URL is configured, queries `/api/set/:code` (LDraw OMR 1:1 + Rebrickable).
 * 2. Otherwise falls back to direct Rebrickable API if user has an API key.
 */
export async function searchLegoSetOnline(
  rawCode: string,
  options: {
    apiBaseUrl?: string;
    rebrickableApiKey?: string;
  }
): Promise<LegoSet> {
  const cleanCode = normalizeSetCode(rawCode);
  const apiBase = getEffectiveApiBaseUrl(options.apiBaseUrl);

  if (apiBase) {
    const headers: HeadersInit = { Accept: 'application/json' };
    if (options.rebrickableApiKey?.trim()) {
      headers['X-Rebrickable-Key'] = options.rebrickableApiKey.trim();
    }

    const res = await fetch(`${apiBase}/api/set/${encodeURIComponent(cleanCode)}`, {
      headers,
    });

    if (res.ok) {
      const data = (await res.json()) as WorkerSetResponse;

      const mappedParts = (data.parts ?? []).map((p) => ({
        partId: mapCatalogPart(p.partNum),
        colorId: mapClosestColor(p.colorId, p.colorRgb),
        quantity: p.quantity,
      }));

      const bricks = data.hasLdrawModel
        ? []
        : buildProceduralFallbackBricks(
            cleanCode,
            mappedParts.length > 0
              ? mappedParts
              : [
                  { partId: '3001', colorId: 4, quantity: 10 },
                  { partId: '3003', colorId: 71, quantity: 10 },
                  { partId: '3020', colorId: 0, quantity: 8 },
                ]
          );

      const partsManifest =
        mappedParts.length > 0
          ? mappedParts
          : bricks.length > 0
            ? computeManifestFromBricks(bricks)
            : undefined;

      const sourceLabel = data.hasLdrawModel
        ? data.sources.rebrickable
          ? 'Model 3D 1:1 din LDraw OMR + metadate oficiale Rebrickable.'
          : 'Model 3D 1:1 descărcat automat din LDraw Official Model Repository (OMR).'
        : `Set oficial importat prin BrickVault API (${data.officialPieceCount} piese oficiale).`;

      return {
        code: data.code || cleanCode,
        name: data.name,
        theme: data.theme,
        year: data.year,
        officialPieceCount: data.officialPieceCount,
        description: sourceLabel,
        source: data.hasLdrawModel ? 'ldraw' : 'rebrickable',
        imageUrl: data.imageUrl,
        ldrawUrl: data.ldrawUrl,
        bricks,
        partsManifest,
      };
    }

    if (res.status === 404) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(
        body.error || `Setul "${cleanCode}" nu a fost găsit în LDraw OMR sau Rebrickable.`
      );
    }

    throw new Error(`Eroare BrickVault API (${res.status}).`);
  }

  // Fallback: direct Rebrickable API when no Worker is configured
  if (options.rebrickableApiKey?.trim()) {
    return fetchSetFromRebrickable(cleanCode, options.rebrickableApiKey);
  }

  throw new Error(
    `Codul "${cleanCode}" nu este în catalogul integrat. Încearcă un set 1:1 (ex: 7140, 10174, 5935, 1621, 889), încarcă un fișier .mpd/.ldr sau configurează Cloudflare Worker API / cheia Rebrickable în "Baza de Date".`
  );
}
