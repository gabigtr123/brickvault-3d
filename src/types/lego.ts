export type BrickShapeKind = 'brick' | 'plate' | 'tile' | 'slope' | 'round';

export interface LegoColor {
  id: number; // Official Rebrickable / LEGO color ID
  name: string;
  roName: string;
  hex: string;
  translucent?: boolean;
  metallic?: boolean;
}

export interface BrickDefinition {
  partId: string; // Official LEGO Design ID (e.g. "3001")
  name: string;
  roName: string;
  kind: BrickShapeKind;
  width: number; // studs along X
  depth: number; // studs along Z
  heightPlates: number; // 3 = standard brick, 1 = plate/tile
  category: 'Caramizi' | 'Placi' | 'Netede' | 'Pante' | 'Rotunde';
}

export interface PlacedBrick {
  id: string;
  partId: string;
  colorId: number;
  /** Grid X coordinate in studs (can be negative or positive) */
  x: number;
  /** Vertical coordinate in plate units (0 = resting on baseplate) */
  y: number;
  /** Grid Z coordinate in studs */
  z: number;
  /** Rotation in 90-degree increments: 0, 1, 2, 3 */
  rotation: 0 | 1 | 2 | 3;
}

export interface SetPartRequirement {
  partId: string;
  colorId: number;
  quantity: number;
}

export interface LegoSet {
  code: string; // e.g. "7140", "10174", "10281"
  name: string;
  theme: string;
  year: number;
  officialPieceCount: number;
  description: string;
  source: 'builtin' | 'ldraw' | 'rebrickable' | 'custom';
  imageUrl?: string;
  /** Path to a packed 1:1 official LDraw .mpd/.ldr model */
  ldrawUrl?: string;
  /** Raw text content of a user-imported .mpd/.ldr model */
  ldrawText?: string;
  bricks: PlacedBrick[];
  partsManifest?: SetPartRequirement[];
}

export interface OwnedSetRecord {
  code: string;
  addedAt: string;
  updatedAt?: string;
  quantity: number;
  customSet?: LegoSet;
}

export interface LoosePartRecord {
  /** Composite key: `${partId}:${colorId}` */
  key: string;
  partId: string;
  colorId: number;
  quantity: number;
  updatedAt?: string;
}

export interface SavedMOC {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  baseplateSize: number;
  bricks: PlacedBrick[];
}

export interface AppSettings {
  rebrickableApiKey: string;
  defaultBaseplateSize: number;
  apiBaseUrl?: string;
}

export type SyncStatus = 'local' | 'synced' | 'syncing' | 'offline' | 'error';

export type ActiveTab = 'explorer' | 'studio' | 'storage';
export type BuilderTool = 'place' | 'paint' | 'eyedropper' | 'delete';
export type BuilderInventoryMode = 'owned' | 'all';
