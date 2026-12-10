import type { BrickDefinition, LegoColor } from '../types/lego';

export const LEGO_COLORS: LegoColor[] = [
  { id: 4, name: 'Bright Red', roName: 'Roșu LEGO', hex: '#D01012' },
  { id: 1, name: 'Bright Blue', roName: 'Albastru LEGO', hex: '#0055BF' },
  { id: 14, name: 'Bright Yellow', roName: 'Galben LEGO', hex: '#F5CD2F' },
  { id: 2, name: 'Bright Green', roName: 'Verde Clasic', hex: '#237841' },
  { id: 15, name: 'White', roName: 'Alb', hex: '#F4F4F4' },
  { id: 0, name: 'Black', roName: 'Negru', hex: '#1B2A34' },
  { id: 71, name: 'Light Bluish Gray', roName: 'Gri Deschis', hex: '#A0A5A9' },
  { id: 72, name: 'Dark Bluish Gray', roName: 'Gri Închis', hex: '#6C6E68' },
  { id: 19, name: 'Tan', roName: 'Bej / Nisip', hex: '#E4CD9E' },
  { id: 70, name: 'Reddish Brown', roName: 'Maro Lemn', hex: '#582A12' },
  { id: 288, name: 'Dark Green', roName: 'Verde Pădure', hex: '#184632' },
  { id: 25, name: 'Orange', roName: 'Portocaliu', hex: '#FE8A18' },
  { id: 379, name: 'Sand Blue', roName: 'Albastru Nisip', hex: '#6074A1' },
  { id: 29, name: 'Bright Pink', roName: 'Roz Flori', hex: '#E4ADC8' },
  { id: 41, name: 'Trans-Light Blue', roName: 'Albastru Translucid', hex: '#68BCC5', translucent: true },
  { id: 297, name: 'Pearl Gold', roName: 'Auriu Perlat', hex: '#AA7F2E', metallic: true },
];

export const COLOR_BY_ID: Record<number, LegoColor> = Object.fromEntries(
  LEGO_COLORS.map((c) => [c.id, c])
);

export const BRICK_CATALOG: BrickDefinition[] = [
  // Standard Bricks (heightPlates = 3)
  { partId: '3005', name: 'Brick 1×1', roName: 'Cărămidă 1×1', kind: 'brick', width: 1, depth: 1, heightPlates: 3, category: 'Caramizi' },
  { partId: '3004', name: 'Brick 1×2', roName: 'Cărămidă 1×2', kind: 'brick', width: 2, depth: 1, heightPlates: 3, category: 'Caramizi' },
  { partId: '3622', name: 'Brick 1×3', roName: 'Cărămidă 1×3', kind: 'brick', width: 3, depth: 1, heightPlates: 3, category: 'Caramizi' },
  { partId: '3010', name: 'Brick 1×4', roName: 'Cărămidă 1×4', kind: 'brick', width: 4, depth: 1, heightPlates: 3, category: 'Caramizi' },
  { partId: '3003', name: 'Brick 2×2', roName: 'Cărămidă 2×2', kind: 'brick', width: 2, depth: 2, heightPlates: 3, category: 'Caramizi' },
  { partId: '3002', name: 'Brick 2×3', roName: 'Cărămidă 2×3', kind: 'brick', width: 3, depth: 2, heightPlates: 3, category: 'Caramizi' },
  { partId: '3001', name: 'Brick 2×4', roName: 'Cărămidă 2×4', kind: 'brick', width: 4, depth: 2, heightPlates: 3, category: 'Caramizi' },
  { partId: '2456', name: 'Brick 2×6', roName: 'Cărămidă 2×6', kind: 'brick', width: 6, depth: 2, heightPlates: 3, category: 'Caramizi' },

  // Plates (heightPlates = 1)
  { partId: '3024', name: 'Plate 1×1', roName: 'Placă 1×1', kind: 'plate', width: 1, depth: 1, heightPlates: 1, category: 'Placi' },
  { partId: '3023', name: 'Plate 1×2', roName: 'Placă 1×2', kind: 'plate', width: 2, depth: 1, heightPlates: 1, category: 'Placi' },
  { partId: '3022', name: 'Plate 2×2', roName: 'Placă 2×2', kind: 'plate', width: 2, depth: 2, heightPlates: 1, category: 'Placi' },
  { partId: '3020', name: 'Plate 2×4', roName: 'Placă 2×4', kind: 'plate', width: 4, depth: 2, heightPlates: 1, category: 'Placi' },
  { partId: '3031', name: 'Plate 4×4', roName: 'Placă 4×4', kind: 'plate', width: 4, depth: 4, heightPlates: 1, category: 'Placi' },

  // Tiles (heightPlates = 1, no studs)
  { partId: '3069', name: 'Tile 1×2', roName: 'Placă Netedă 1×2', kind: 'tile', width: 2, depth: 1, heightPlates: 1, category: 'Netede' },
  { partId: '3068', name: 'Tile 2×2', roName: 'Placă Netedă 2×2', kind: 'tile', width: 2, depth: 2, heightPlates: 1, category: 'Netede' },

  // Slopes (heightPlates = 3)
  { partId: '3040', name: 'Slope 45° 1×2', roName: 'Pantă 45° 1×2', kind: 'slope', width: 2, depth: 1, heightPlates: 3, category: 'Pante' },
  { partId: '3039', name: 'Slope 45° 2×2', roName: 'Pantă 45° 2×2', kind: 'slope', width: 2, depth: 2, heightPlates: 3, category: 'Pante' },

  // Round Bricks (heightPlates = 3)
  { partId: '3062', name: 'Round Brick 1×1', roName: 'Cilindru 1×1', kind: 'round', width: 1, depth: 1, heightPlates: 3, category: 'Rotunde' },
  { partId: '3941', name: 'Round Brick 2×2', roName: 'Cilindru 2×2', kind: 'round', width: 2, depth: 2, heightPlates: 3, category: 'Rotunde' },
];

export const BRICK_BY_ID: Record<string, BrickDefinition> = Object.fromEntries(
  BRICK_CATALOG.map((b) => [b.partId, b])
);

export function getColor(colorId: number): LegoColor {
  return COLOR_BY_ID[colorId] ?? LEGO_COLORS[6]; // fallback Light Bluish Gray
}

export function getBrickDef(partId: string): BrickDefinition {
  return BRICK_BY_ID[partId] ?? BRICK_CATALOG[0]; // fallback 1x1 brick
}

export function getRotatedFootprint(
  partId: string,
  rotation: 0 | 1 | 2 | 3
): { w: number; d: number; h: number } {
  const def = getBrickDef(partId);
  const rotated = rotation % 2 === 1;
  return {
    w: rotated ? def.depth : def.width,
    d: rotated ? def.width : def.depth,
    h: def.heightPlates,
  };
}

export function partKey(partId: string, colorId: number): string {
  return `${partId}:${colorId}`;
}
