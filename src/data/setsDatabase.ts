import type { LegoSet, PlacedBrick, SetPartRequirement } from '../types/lego';
import { partKey } from './legoCatalog';

let idCounter = 1;
function b(
  partId: string,
  colorId: number,
  x: number,
  y: number,
  z: number,
  rotation: 0 | 1 | 2 | 3 = 0
): PlacedBrick {
  return {
    id: `set-brick-${idCounter++}`,
    partId,
    colorId,
    x,
    y,
    z,
    rotation,
  };
}

function buildBonsaiTree(): PlacedBrick[] {
  const bricks: PlacedBrick[] = [];
  // Wooden display stand feet (y=0)
  bricks.push(b('3004', 70, -4, 0, -2, 0));
  bricks.push(b('3004', 70, 2, 0, -2, 0));
  bricks.push(b('3004', 70, -4, 0, 1, 0));
  bricks.push(b('3004', 70, 2, 0, 1, 0));

  // Stand top slats (y=3, plate height 1)
  bricks.push(b('3020', 70, -4, 3, -2, 0));
  bricks.push(b('3020', 70, 0, 3, -2, 0));
  bricks.push(b('3020', 70, -4, 3, 0, 0));
  bricks.push(b('3020', 70, 0, 3, 0, 0));

  // Black rectangular pot base (y=4)
  bricks.push(b('3001', 0, -4, 4, -2, 0));
  bricks.push(b('3001', 0, 0, 4, -2, 0));
  bricks.push(b('3001', 0, -4, 4, 0, 0));
  bricks.push(b('3001', 0, 0, 4, 0, 0));

  // Pot rim + gravel soil (y=7)
  bricks.push(b('3010', 0, -4, 7, -2, 0));
  bricks.push(b('3010', 0, 0, 7, -2, 0));
  bricks.push(b('3010', 0, -4, 7, 1, 0));
  bricks.push(b('3010', 0, 0, 7, 1, 0));
  bricks.push(b('3004', 0, -4, 7, -1, 1));
  bricks.push(b('3004', 0, 3, 7, -1, 1));
  // Soil pebbles inside
  bricks.push(b('3020', 19, -3, 7, -1, 0));
  bricks.push(b('3023', 71, 1, 7, -1, 0));
  bricks.push(b('3023', 72, 1, 7, 0, 0));

  // Gnarled brown trunk rising up (y=8..17)
  bricks.push(b('3003', 70, -1, 8, -1, 0));
  bricks.push(b('3003', 70, -1, 11, -1, 0));
  bricks.push(b('3004', 70, 0, 14, -1, 0));
  bricks.push(b('3004', 70, -2, 14, -1, 0));
  bricks.push(b('3062', 70, 1, 17, -1, 0));
  bricks.push(b('3062', 70, -2, 17, 0, 0));
  bricks.push(b('3005', 70, 0, 17, -1, 0));

  // Foliage canopy (Dark Green + Bright Green + Cherry Blossom Pink accents!)
  // Lower branch plates (y=17..20)
  bricks.push(b('3031', 288, -4, 17, -2, 0));
  bricks.push(b('3020', 288, 0, 17, -2, 0));
  bricks.push(b('3020', 2, -2, 18, -2, 0));
  bricks.push(b('3022', 2, 2, 18, -1, 0));

  // Mid canopy (y=20)
  bricks.push(b('3031', 2, -3, 20, -2, 0));
  bricks.push(b('3020', 288, 1, 20, -2, 0));
  bricks.push(b('3022', 2, -4, 21, -1, 0));
  bricks.push(b('3022', 29, 2, 21, -1, 0)); // Pink blossoms
  bricks.push(b('3024', 29, -3, 21, 1, 0));
  bricks.push(b('3024', 29, 0, 21, -2, 0));

  // Crown canopy (y=21..23)
  bricks.push(b('3020', 2, -2, 21, -1, 0));
  bricks.push(b('3022', 288, -1, 22, -1, 0));
  bricks.push(b('3023', 29, -1, 23, -1, 0));
  bricks.push(b('3024', 15, 1, 22, 0, 0)); // White blossom dot

  return bricks;
}

function buildMillenniumFalcon(): PlacedBrick[] {
  const bricks: PlacedBrick[] = [];
  // Landing gear (y=0)
  bricks.push(b('3062', 72, -3, 0, -2, 0));
  bricks.push(b('3062', 72, 2, 0, -2, 0));
  bricks.push(b('3062', 72, -3, 0, 2, 0));
  bricks.push(b('3062', 72, 2, 0, 2, 0));

  // Lower saucer chassis (y=3, plates)
  bricks.push(b('3031', 72, -4, 3, -2, 0));
  bricks.push(b('3031', 72, 0, 3, -2, 0));
  bricks.push(b('3020', 71, -2, 3, -4, 0));
  bricks.push(b('3020', 71, -2, 3, 2, 0));

  // Main saucer hull body (y=4, bricks)
  bricks.push(b('3001', 71, -4, 4, -2, 0));
  bricks.push(b('3001', 71, 0, 4, -2, 0));
  bricks.push(b('3001', 71, -4, 4, 0, 0));
  bricks.push(b('3001', 71, 0, 4, 0, 0));
  bricks.push(b('3010', 71, -2, 4, -3, 0));
  bricks.push(b('3010', 71, -2, 4, 2, 0));

  // Iconic twin front mandibles extending in +X (y=4)
  bricks.push(b('3010', 71, 4, 4, -2, 0));
  bricks.push(b('3010', 71, 4, 4, 1, 0));
  bricks.push(b('3040', 71, 8, 4, -2, 0));
  bricks.push(b('3040', 71, 8, 4, 1, 0));
  // Red hull stripe details on mandibles (y=7)
  bricks.push(b('3069', 4, 5, 7, -2, 0));
  bricks.push(b('3069', 4, 5, 7, 1, 0));

  // Offset cockpit corridor on starboard (+Z, +X)
  bricks.push(b('3004', 71, 2, 4, 3, 0));
  bricks.push(b('3062', 72, 4, 4, 3, 0));
  bricks.push(b('3024', 41, 5, 5, 3, 0)); // Cockpit glass

  // Rear hyperdrive glowing blue engine vents (-X)
  bricks.push(b('3023', 41, -5, 5, -2, 1));
  bricks.push(b('3023', 41, -5, 5, 0, 1));

  // Upper sloped hull plating (y=7)
  bricks.push(b('3031', 71, -3, 7, -2, 0));
  bricks.push(b('3020', 72, 1, 7, -1, 0));
  bricks.push(b('3068', 71, -2, 8, -1, 0));
  bricks.push(b('3068', 72, 0, 8, -1, 0));
  // Dorsal quad laser turret + sensor dish
  bricks.push(b('3941', 72, -1, 9, -1, 0));
  bricks.push(b('3024', 15, 2, 8, -2, 0)); // Radar dish mount
  bricks.push(b('3062', 71, 2, 9, -2, 0)); // Sensor dish

  return bricks;
}

function buildLionKnightsCastle(): PlacedBrick[] {
  const bricks: PlacedBrick[] = [];
  // Blue moat & green grass foundation (y=0, plates)
  bricks.push(b('3031', 2, -6, 0, -4, 0));
  bricks.push(b('3031', 2, -2, 0, -4, 0));
  bricks.push(b('3031', 2, 2, 0, -4, 0));
  bricks.push(b('3031', 1, -6, 0, 0, 0));
  bricks.push(b('3031', 1, -2, 0, 0, 0));
  bricks.push(b('3031', 1, 2, 0, 0, 0));

  // Wooden drawbridge over moat (y=1)
  bricks.push(b('3020', 70, -2, 1, 0, 0));
  bricks.push(b('3069', 70, -1, 2, 1, 0));

  // Left & Right Stone Towers (y=1..13)
  for (const tx of [-5, 3]) {
    bricks.push(b('3003', 71, tx, 1, -3, 0));
    bricks.push(b('3003', 72, tx, 4, -3, 0));
    bricks.push(b('3003', 71, tx, 7, -3, 0));
    bricks.push(b('3003', 71, tx, 10, -3, 0));
    // Battlements (crenellations)
    bricks.push(b('3005', 72, tx, 13, -3, 0));
    bricks.push(b('3005', 72, tx + 1, 13, -2, 0));
    // Red castle flags on towers
    bricks.push(b('3062', 70, tx, 16, -3, 0));
    bricks.push(b('3023', 4, tx, 19, -3, 0));
  }

  // Curtain wall & gatehouse arch between towers
  bricks.push(b('3004', 71, -3, 1, -3, 0));
  bricks.push(b('3004', 71, 1, 1, -3, 0));
  bricks.push(b('3004', 71, -3, 4, -3, 0));
  bricks.push(b('3004', 71, 1, 4, -3, 0));
  // Gate lintel above open doorway
  bricks.push(b('2456', 71, -3, 7, -3, 0));
  bricks.push(b('3010', 72, -2, 10, -3, 0));
  // Lion Knights golden shield & red roof accent
  bricks.push(b('3022', 297, -1, 10, -2, 0));
  bricks.push(b('3039', 4, -1, 13, -3, 0));
  bricks.push(b('3039', 1, 1, 13, -3, 0));

  return bricks;
}

function buildGalaxyExplorer(): PlacedBrick[] {
  const bricks: PlacedBrick[] = [];
  // Classic Space delta wings (y=0, plates)
  bricks.push(b('3031', 71, -4, 0, -2, 0));
  bricks.push(b('3031', 71, 0, 0, -2, 0));
  bricks.push(b('3020', 1, -4, 0, -4, 0));
  bricks.push(b('3020', 1, -4, 0, 2, 0));
  bricks.push(b('3020', 71, 4, 0, -1, 0));

  // Fuselage body in Classic Blue & Light Gray (y=1)
  bricks.push(b('2456', 1, -4, 1, -1, 0));
  bricks.push(b('3001', 1, 2, 1, -1, 0));
  bricks.push(b('3010', 71, -4, 1, -2, 0));
  bricks.push(b('3010', 71, -4, 1, 1, 0));

  // Nose cone slopes
  bricks.push(b('3039', 1, 6, 1, -1, 0));
  bricks.push(b('3069', 14, 4, 4, -1, 0)); // Classic Space Yellow stripe

  // Cockpit canopy (translucent blue/yellow style)
  bricks.push(b('3039', 41, 2, 4, -1, 0));
  bricks.push(b('3003', 41, 0, 4, -1, 0));

  // Rear cargo bay & twin thrusters
  bricks.push(b('3001', 71, -4, 4, -1, 0));
  bricks.push(b('3941', 72, -6, 1, -2, 0));
  bricks.push(b('3941', 72, -6, 1, 0, 0));
  bricks.push(b('3024', 25, -6, 2, -2, 0)); // Thruster glow
  bricks.push(b('3024', 25, -6, 2, 0, 0));

  // Wingtip blasters & stabilizers
  bricks.push(b('3040', 1, -3, 1, -4, 0));
  bricks.push(b('3040', 1, -3, 1, 3, 0));
  bricks.push(b('3024', 4, -1, 1, -4, 0)); // Red nav light
  bricks.push(b('3024', 2, -1, 1, 3, 0)); // Green nav light

  return bricks;
}

function buildFerrariDaytona(): PlacedBrick[] {
  const bricks: PlacedBrick[] = [];
  // 4 Black wheels (round 2x2 or 1x1 wheels on axles)
  bricks.push(b('3003', 0, -4, 0, -2, 0));
  bricks.push(b('3003', 0, -4, 0, 1, 0));
  bricks.push(b('3003', 0, 2, 0, -2, 0));
  bricks.push(b('3003', 0, 2, 0, 1, 0));

  // Low-slung black chassis floor (y=1)
  bricks.push(b('3020', 0, -2, 1, -1, 0));
  bricks.push(b('3020', 0, -2, 1, 0, 0));
  bricks.push(b('3020', 0, 0, 1, -1, 0));

  // Ferrari Red bodywork (y=2..5)
  bricks.push(b('2456', 4, -5, 2, -2, 0));
  bricks.push(b('2456', 4, -5, 2, 1, 0));
  bricks.push(b('3001', 4, 1, 2, -2, 0));
  bricks.push(b('3001', 4, 1, 2, 1, 0));
  bricks.push(b('3001', 4, -2, 2, -1, 0));

  // Hood slopes + yellow Ferrari badge (front +X)
  bricks.push(b('3039', 4, 3, 5, -1, 0));
  bricks.push(b('3024', 14, 5, 5, 0, 0)); // Yellow Ferrari shield
  bricks.push(b('3024', 15, 5, 3, -2, 0)); // Headlight L
  bricks.push(b('3024', 15, 5, 3, 2, 0)); // Headlight R

  // Cockpit cabin & windshield
  bricks.push(b('3039', 41, 1, 5, -1, 0));
  bricks.push(b('3003', 0, -1, 5, -1, 0));
  bricks.push(b('3068', 4, -1, 8, -1, 0)); // Roof panel

  // Rear engine deck & spoiler (-X)
  bricks.push(b('3068', 72, -3, 5, -1, 0));
  bricks.push(b('3005', 0, -5, 5, -2, 0));
  bricks.push(b('3005', 0, -5, 5, 2, 0));
  bricks.push(b('3010', 4, -5, 8, -1, 1)); // Rear wing

  return bricks;
}

function buildMedievalBlacksmith(): PlacedBrick[] {
  const bricks: PlacedBrick[] = [];
  // Green yard + stone cobbles (y=0)
  bricks.push(b('3031', 2, -4, 0, -3, 0));
  bricks.push(b('3031', 2, 0, 0, -3, 0));
  bricks.push(b('3020', 71, -2, 0, 1, 0));

  // Ground floor stone workshop (y=1..6)
  bricks.push(b('3010', 71, -3, 1, -2, 0));
  bricks.push(b('3010', 72, -3, 1, 1, 0));
  bricks.push(b('3004', 71, -3, 1, -1, 1));
  bricks.push(b('3004', 72, 0, 1, -1, 1));
  bricks.push(b('3010', 72, -3, 4, -2, 0));
  bricks.push(b('3010', 71, -3, 4, 1, 0));
  bricks.push(b('3004', 71, -3, 4, -1, 1));
  bricks.push(b('3004', 71, 0, 4, -1, 1));

  // Glowing Forge outside (+X)
  bricks.push(b('3003', 72, 1, 1, -2, 0));
  bricks.push(b('3005', 25, 2, 4, -1, 0)); // Orange fire glow
  bricks.push(b('3005', 14, 2, 4, -2, 0)); // Yellow flame

  // Second floor Tudor timber-framed walls (white + brown beams, y=7..12)
  bricks.push(b('3001', 70, -4, 7, -2, 0));
  bricks.push(b('3001', 70, 0, 7, -2, 0));
  bricks.push(b('3001', 70, -4, 7, 0, 0));
  bricks.push(b('3001', 70, 0, 7, 0, 0));

  bricks.push(b('3010', 15, -3, 10, -2, 0));
  bricks.push(b('3010', 15, -3, 10, 1, 0));
  bricks.push(b('3005', 70, -3, 10, -1, 0));
  bricks.push(b('3005', 70, 0, 10, -1, 0));

  // Iconic pitched Sand Blue & Dark Gray roof (y=13..18)
  bricks.push(b('3039', 379, -3, 13, -2, 0));
  bricks.push(b('3039', 72, -1, 13, -2, 0));
  bricks.push(b('3039', 379, -3, 13, 0, 2));
  bricks.push(b('3039', 379, -1, 13, 0, 2));
  bricks.push(b('3010', 70, -3, 16, -1, 0)); // Roof ridge
  // Stone chimney
  bricks.push(b('3005', 72, 1, 10, -2, 0));
  bricks.push(b('3005', 71, 1, 13, -2, 0));
  bricks.push(b('3005', 72, 1, 16, -2, 0));

  return bricks;
}

function buildColosseum(): PlacedBrick[] {
  const bricks: PlacedBrick[] = [];
  // Elliptical dark gray display base (y=0)
  bricks.push(b('3031', 72, -4, 0, -2, 0));
  bricks.push(b('3031', 72, 0, 0, -2, 0));
  bricks.push(b('3020', 72, -2, 0, -4, 0));
  bricks.push(b('3020', 72, -2, 0, 2, 0));

  // Inner arena sand floor (y=1)
  bricks.push(b('3031', 19, -2, 1, -2, 0));

  // Tier 1 Tan perimeter arches (y=1)
  const ringCoords: Array<[number, number]> = [
    [-4, -2], [-4, 0], [-3, -3], [-1, -3], [1, -3], [2, -2],
    [3, -1], [3, 1], [1, 2], [-1, 2], [-3, 2],
  ];
  for (const [rx, rz] of ringCoords) {
    bricks.push(b('3005', 19, rx, 1, rz, 0));
    bricks.push(b('3005', 19, rx, 4, rz, 0));
  }
  // Upper iconic taller north wall (y=7..12)
  for (const [rx, rz] of [[-3, -3], [-1, -3], [1, -3], [-4, -2], [2, -2]]) {
    bricks.push(b('3005', 19, rx, 7, rz, 0));
    bricks.push(b('3005', 19, rx, 10, rz, 0));
  }
  // Olive/green cypress trees outside
  bricks.push(b('3062', 288, -5, 1, 2, 0));
  bricks.push(b('3062', 288, 4, 1, -2, 0));

  return bricks;
}

function buildTreeHouse(): PlacedBrick[] {
  const bricks: PlacedBrick[] = [];
  // Lush grass base + blue creek (y=0)
  bricks.push(b('3031', 2, -4, 0, -3, 0));
  bricks.push(b('3031', 2, 0, 0, -3, 0));
  bricks.push(b('3020', 1, -4, 0, 1, 0));
  bricks.push(b('3020', 41, 0, 0, 1, 0));

  // Sturdy brown tree trunk (y=1..15)
  bricks.push(b('3003', 70, -1, 1, -2, 0));
  bricks.push(b('3003', 70, -1, 4, -2, 0));
  bricks.push(b('3003', 70, -1, 7, -2, 0));
  bricks.push(b('3003', 70, -1, 10, -2, 0));

  // Wooden cabin platform 1 (left, y=10)
  bricks.push(b('3020', 19, -4, 10, -2, 0));
  bricks.push(b('3004', 70, -4, 11, -2, 0));
  bricks.push(b('3004', 70, -4, 11, -1, 0));
  bricks.push(b('3039', 4, -4, 14, -2, 0)); // Cozy red cabin roof

  // Wooden cabin platform 2 (right, y=13)
  bricks.push(b('3020', 19, 1, 13, -2, 0));
  bricks.push(b('3003', 70, 1, 14, -2, 0));
  bricks.push(b('3039', 14, 1, 17, -2, 0));

  // Dense leafy canopy (green + autumn orange option!)
  bricks.push(b('3031', 288, -3, 17, -3, 0));
  bricks.push(b('3031', 2, -1, 18, -2, 0));
  bricks.push(b('3020', 2, -2, 19, -3, 0));
  bricks.push(b('3022', 25, 2, 19, -1, 0)); // Autumn accent
  bricks.push(b('3022', 288, -2, 20, -2, 0));

  return bricks;
}

export function computeManifestFromBricks(bricks: PlacedBrick[]): SetPartRequirement[] {
  const counts = new Map<string, SetPartRequirement>();
  for (const brick of bricks) {
    const k = partKey(brick.partId, brick.colorId);
    const existing = counts.get(k);
    if (existing) {
      existing.quantity += 1;
    } else {
      counts.set(k, {
        partId: brick.partId,
        colorId: brick.colorId,
        quantity: 1,
      });
    }
  }
  return Array.from(counts.values()).sort((a, b) => b.quantity - a.quantity);
}

const RAW_BUILTIN_SETS: Omit<LegoSet, 'partsManifest'>[] = [
  {
    code: '7140',
    name: 'X-wing Fighter (1:1 Real)',
    theme: 'Star Wars · LDraw 1:1',
    year: 1999,
    officialPieceCount: 266,
    description:
      'Model oficial LDraw 1:1 cu toate piesele reale: aripi S-foils, cabină transparentă, tunuri laser, R2-D2 și pașii reali de asamblare.',
    source: 'ldraw',
    ldrawUrl: './models/7140.mpd',
    bricks: [],
  },
  {
    code: '10174',
    name: 'Imperial AT-ST UCS (1:1 Real)',
    theme: 'Star Wars UCS · LDraw 1:1',
    year: 2006,
    officialPieceCount: 1068,
    description:
      'Set Ultimate Collector Series reconstruit 1:1 piesă cu piesă în format LDraw, cu picioare articulate, cabină detaliată și armamente laterale.',
    source: 'ldraw',
    ldrawUrl: './models/10174.mpd',
    bricks: [],
  },
  {
    code: '5935',
    name: 'Island Hopper (1:1 Real)',
    theme: 'Adventurers · LDraw 1:1',
    year: 2000,
    officialPieceCount: 201,
    description:
      'Hidroavion clasic LEGO reconstruit 1:1 cu flotoare duble, elice, aripi reale și detalii din biblioteca oficială LDraw.',
    source: 'ldraw',
    ldrawUrl: './models/5935.mpd',
    bricks: [],
  },
  {
    code: '1621',
    name: 'Lunar MPV Vehicle (1:1 Real)',
    theme: 'Classic Space · LDraw 1:1',
    year: 1989,
    officialPieceCount: 115,
    description:
      'Vehicul lunar Classic Space 1:1 cu roți reale, antenă radar, braț articulat și parbriz transparent.',
    source: 'ldraw',
    ldrawUrl: './models/1621.mpd',
    bricks: [],
  },
  {
    code: '889',
    name: 'Radar Truck (1:1 Real)',
    theme: 'Classic Space · LDraw 1:1',
    year: 1979,
    officialPieceCount: 59,
    description:
      'Camion radar Classic Space din 1979, randat 1:1 cu piese oficiale LDraw.',
    source: 'ldraw',
    ldrawUrl: './models/889.mpd',
    bricks: [],
  },
  {
    code: '4489',
    name: 'AT-AT Mini (1:1 Real)',
    theme: 'Star Wars · LDraw 1:1',
    year: 2003,
    officialPieceCount: 98,
    description:
      'Imperial AT-AT Mini oficial reconstruit 1:1 cu articulații și plăci înclinate reale.',
    source: 'ldraw',
    ldrawUrl: './models/4489.mpd',
    bricks: [],
  },
  {
    code: '30023',
    name: 'Lighthouse (1:1 Real)',
    theme: 'Creator · LDraw 1:1',
    year: 2011,
    officialPieceCount: 44,
    description:
      'Far maritim LEGO Creator 1:1 cu stâncă, cabină luminoasă și acoperiș conic real.',
    source: 'ldraw',
    ldrawUrl: './models/30023.mpd',
    bricks: [],
  },
  {
    code: '6965',
    name: 'TIE Interceptor (1:1 Real)',
    theme: 'Star Wars · LDraw 1:1',
    year: 2004,
    officialPieceCount: 32,
    description:
      'TIE Interceptor oficial Star Wars 1:1 cu aripi unghiulare și cabină sferică.',
    source: 'ldraw',
    ldrawUrl: './models/6965.mpd',
    bricks: [],
  },
  {
    code: '10281',
    name: 'Bonsai Tree',
    theme: 'Icons · Botanical',
    year: 2021,
    officialPieceCount: 878,
    description:
      'Bonsai clasic pe suport din lemn, cu ghiveci negru mat, trunchi sculptural și coroană verde cu accente de flori de cireș.',
    source: 'builtin',
    bricks: buildBonsaiTree(),
  },
  {
    code: '75192',
    name: 'Millennium Falcon (UCS)',
    theme: 'Star Wars',
    year: 2017,
    officialPieceCount: 7541,
    description:
      'Celebra navă corelliană cu corp discoidal, mandibule frontale duble, cockpit lateral, radar dorsal și motoare albastre translucide.',
    source: 'builtin',
    bricks: buildMillenniumFalcon(),
  },
  {
    code: '10305',
    name: "Lion Knights' Castle",
    theme: 'Icons · Castle',
    year: 2022,
    officialPieceCount: 4514,
    description:
      'Cetate medievală cu două turnuri crenelate, steaguri roșii, pod mobil din lemn peste șanțul cu apă și blazon auriu.',
    source: 'builtin',
    bricks: buildLionKnightsCastle(),
  },
  {
    code: '10497',
    name: 'Galaxy Explorer',
    theme: 'Icons · Classic Space',
    year: 2022,
    officialPieceCount: 1254,
    description:
      'Navă spațială retro cu aripi delta în albastru și gri clasic, cabină translucidă și propulsoare duble.',
    source: 'builtin',
    bricks: buildGalaxyExplorer(),
  },
  {
    code: '42143',
    name: 'Ferrari Daytona SP3',
    theme: 'Technic · Supercar',
    year: 2022,
    officialPieceCount: 3778,
    description:
      'Supercar italian roșu LEGO cu profil aerodinamic jos, eleron spate, siglă galbenă și compartiment motor.',
    source: 'builtin',
    bricks: buildFerrariDaytona(),
  },
  {
    code: '21325',
    name: 'Medieval Blacksmith',
    theme: 'LEGO Ideas',
    year: 2021,
    officialPieceCount: 2164,
    description:
      'Fierărie medievală pe două niveluri cu parter din piatră, etaj cu grinzi din lemn, acoperiș albastru și forjă aprinsă.',
    source: 'builtin',
    bricks: buildMedievalBlacksmith(),
  },
  {
    code: '10276',
    name: 'Colosseum',
    theme: 'Creator Expert',
    year: 2020,
    officialPieceCount: 9036,
    description:
      'Amfiteatrul roman în nuanțe de nisip și bej, cu zidul nordic înalt pe mai multe niveluri și bază ovală.',
    source: 'builtin',
    bricks: buildColosseum(),
  },
  {
    code: '21318',
    name: 'Tree House',
    theme: 'LEGO Ideas',
    year: 2019,
    officialPieceCount: 3036,
    description:
      'Căsuță în copac cu trunchi masiv, două cabane suspendate, pârâu albastru și coroană bogată de frunze.',
    source: 'builtin',
    bricks: buildTreeHouse(),
  },
];

export const BUILTIN_LEGO_SETS: LegoSet[] = RAW_BUILTIN_SETS.map((set) => ({
  ...set,
  partsManifest: computeManifestFromBricks(set.bricks),
}));

export function normalizeSetCode(raw: string): string {
  return raw.trim().replace(/-1$/i, '').replace(/\s+/g, '');
}

export function findBuiltinSet(rawCode: string): LegoSet | undefined {
  const code = normalizeSetCode(rawCode);
  return BUILTIN_LEGO_SETS.find((s) => s.code === code);
}
