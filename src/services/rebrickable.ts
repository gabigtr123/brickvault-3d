import { LEGO_COLORS, BRICK_CATALOG } from '../data/legoCatalog';
import { computeManifestFromBricks, normalizeSetCode } from '../data/setsDatabase';
import type { LegoSet, PlacedBrick } from '../types/lego';

const REBRICKABLE_BASE = 'https://rebrickable.com/api/v3/lego';

interface RebrickableSetResponse {
  set_num: string;
  name: string;
  year: number;
  theme_id: number;
  num_parts: number;
  set_img_url?: string;
}

interface RebrickablePartsResponse {
  results: Array<{
    part: { part_num: string; name: string };
    color: { id: number; name: string; rgb: string };
    quantity: number;
  }>;
}

function mapToClosestCatalogColor(rebrickableColorId: number, rgbHex?: string): number {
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

function mapToCatalogPart(partNum: string): string {
  const exact = BRICK_CATALOG.find((b) => b.partId === partNum);
  if (exact) return exact.partId;
  // Deterministic mapping to recognizable structural bricks for 3D visualization
  const structural = ['3001', '3003', '3004', '3010', '3020', '3022', '3039', '3068'];
  let hash = 0;
  for (let i = 0; i < partNum.length; i++) {
    hash = (hash * 31 + partNum.charCodeAt(i)) % 997;
  }
  return structural[hash % structural.length];
}

/**
 * Procedurally arranges real set parts from Rebrickable into a layered 3D display sculpture
 * so any of the 20,000+ official LEGO sets can be inspected in 3D.
 */
function generateProceduralAssembly(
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
          id: `rb-${code}-${idx}`,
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

export async function fetchSetFromRebrickable(
  rawCode: string,
  apiKey: string
): Promise<LegoSet> {
  const cleanCode = normalizeSetCode(rawCode);
  const setNum = cleanCode.includes('-') ? cleanCode : `${cleanCode}-1`;

  const headers: HeadersInit = {
    Authorization: `key ${apiKey.trim()}`,
    Accept: 'application/json',
  };

  const setRes = await fetch(`${REBRICKABLE_BASE}/sets/${encodeURIComponent(setNum)}/`, {
    headers,
  });

  if (setRes.status === 404) {
    throw new Error(`Setul cu codul "${cleanCode}" nu a fost găsit în baza de date Rebrickable.`);
  }
  if (setRes.status === 401 || setRes.status === 403) {
    throw new Error('Cheia API Rebrickable nu este validă. Verifică setările bazei de date.');
  }
  if (!setRes.ok) {
    throw new Error(`Eroare Rebrickable API (${setRes.status}).`);
  }

  const setData: RebrickableSetResponse = await setRes.json();

  let mappedParts: Array<{ partId: string; colorId: number; quantity: number }> = [];
  try {
    const partsRes = await fetch(
      `${REBRICKABLE_BASE}/sets/${encodeURIComponent(setNum)}/parts/?page_size=60`,
      { headers }
    );
    if (partsRes.ok) {
      const partsJson: RebrickablePartsResponse = await partsRes.json();
      mappedParts = partsJson.results.map((r) => ({
        partId: mapToCatalogPart(r.part.part_num),
        colorId: mapToClosestCatalogColor(r.color.id, r.color.rgb),
        quantity: r.quantity,
      }));
    }
  } catch {
    // Fallback to minimal parts if parts endpoint fails
  }

  if (mappedParts.length === 0) {
    mappedParts = [
      { partId: '3001', colorId: 4, quantity: 10 },
      { partId: '3003', colorId: 71, quantity: 10 },
      { partId: '3020', colorId: 0, quantity: 8 },
    ];
  }

  const bricks = generateProceduralAssembly(cleanCode, mappedParts);

  return {
    code: cleanCode,
    name: setData.name,
    theme: `Rebrickable #${setData.theme_id}`,
    year: setData.year,
    officialPieceCount: setData.num_parts,
    description: `Set oficial importat live din baza de date Rebrickable (${setData.num_parts} piese oficiale).`,
    source: 'rebrickable',
    imageUrl: setData.set_img_url,
    bricks,
    partsManifest: computeManifestFromBricks(bricks),
  };
}
