import type { DatabaseSnapshot } from '../db/storageDb';
import { importDatabaseSnapshot } from '../db/storageDb';
import type {
  AppSettings,
  LegoSet,
  LoosePartRecord,
  OwnedSetRecord,
  PlacedBrick,
  SavedMOC,
} from '../types/lego';
import { getSupabaseClient } from './supabaseClient';

interface CloudOwnedSetRow {
  user_id: string;
  code: string;
  quantity: number;
  added_at: string;
  custom_set: LegoSet | null;
  updated_at: string;
  deleted: boolean;
}

interface CloudLoosePartRow {
  user_id: string;
  part_key: string;
  part_id: string;
  color_id: number;
  quantity: number;
  updated_at: string;
}

interface CloudMocRow {
  user_id: string;
  id: string;
  name: string;
  description: string;
  baseplate_size: number;
  bricks: PlacedBrick[];
  created_at: string;
  updated_at: string;
  deleted: boolean;
}

interface CloudSettingsRow {
  user_id: string;
  default_baseplate_size: number;
  updated_at: string;
}

function ts(iso?: string): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Bidirectional offline-first merge between local IndexedDB snapshot and Supabase cloud tables.
 * Uses last-write-wins per record so phone <-> PC edits merge cleanly without losing data.
 */
export async function syncAllWithCloud(
  userId: string,
  local: DatabaseSnapshot
): Promise<DatabaseSnapshot> {
  const supabase = getSupabaseClient();
  if (!supabase) return local;

  const [setsRes, partsRes, mocsRes, settingsRes] = await Promise.all([
    supabase.from('owned_sets').select('*').eq('user_id', userId),
    supabase.from('loose_parts').select('*').eq('user_id', userId),
    supabase.from('mocs').select('*').eq('user_id', userId),
    supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
  ]);

  if (setsRes.error) throw setsRes.error;
  if (partsRes.error) throw partsRes.error;
  if (mocsRes.error) throw mocsRes.error;
  if (settingsRes.error) throw settingsRes.error;

  const cloudSets = (setsRes.data ?? []) as CloudOwnedSetRow[];
  const cloudParts = (partsRes.data ?? []) as CloudLoosePartRow[];
  const cloudMocs = (mocsRes.data ?? []) as CloudMocRow[];
  const cloudSettings = (settingsRes.data ?? null) as CloudSettingsRow | null;

  const nowIso = new Date().toISOString();

  // --- 1. Merge Owned Sets ---
  const mergedSetsMap = new Map<string, OwnedSetRecord>();
  const setsToPush: CloudOwnedSetRow[] = [];

  const cloudSetMap = new Map(cloudSets.map((r) => [r.code, r]));
  const localSetMap = new Map(local.ownedSets.map((r) => [r.code, r]));
  const allSetCodes = new Set([...cloudSetMap.keys(), ...localSetMap.keys()]);

  for (const code of allSetCodes) {
    const l = localSetMap.get(code);
    const c = cloudSetMap.get(code);

    if (c && !l) {
      if (!c.deleted && c.quantity > 0) {
        mergedSetsMap.set(code, {
          code: c.code,
          quantity: c.quantity,
          addedAt: c.added_at,
          updatedAt: c.updated_at,
          customSet: c.custom_set ?? undefined,
        });
      }
    } else if (l && !c) {
      const updated = l.updatedAt ?? l.addedAt ?? nowIso;
      mergedSetsMap.set(code, { ...l, updatedAt: updated });
      setsToPush.push({
        user_id: userId,
        code: l.code,
        quantity: l.quantity,
        added_at: l.addedAt,
        custom_set: l.customSet ?? null,
        updated_at: updated,
        deleted: false,
      });
    } else if (l && c) {
      const lTime = ts(l.updatedAt ?? l.addedAt);
      const cTime = ts(c.updated_at);
      if (cTime >= lTime) {
        if (!c.deleted && c.quantity > 0) {
          mergedSetsMap.set(code, {
            code: c.code,
            quantity: c.quantity,
            addedAt: c.added_at,
            updatedAt: c.updated_at,
            customSet: c.custom_set ?? undefined,
          });
        }
      } else {
        const updated = l.updatedAt ?? nowIso;
        mergedSetsMap.set(code, { ...l, updatedAt: updated });
        setsToPush.push({
          user_id: userId,
          code: l.code,
          quantity: l.quantity,
          added_at: l.addedAt,
          custom_set: l.customSet ?? null,
          updated_at: updated,
          deleted: false,
        });
      }
    }
  }

  // --- 2. Merge Loose Parts ---
  const mergedPartsMap = new Map<string, LoosePartRecord>();
  const partsToPush: CloudLoosePartRow[] = [];

  const cloudPartMap = new Map(cloudParts.map((r) => [r.part_key, r]));
  const localPartMap = new Map(local.looseParts.map((r) => [r.key, r]));
  const allPartKeys = new Set([...cloudPartMap.keys(), ...localPartMap.keys()]);

  for (const key of allPartKeys) {
    const l = localPartMap.get(key);
    const c = cloudPartMap.get(key);

    if (c && !l) {
      if (c.quantity > 0) {
        mergedPartsMap.set(key, {
          key: c.part_key,
          partId: c.part_id,
          colorId: c.color_id,
          quantity: c.quantity,
          updatedAt: c.updated_at,
        });
      }
    } else if (l && !c) {
      const updated = l.updatedAt ?? nowIso;
      if (l.quantity > 0) {
        mergedPartsMap.set(key, { ...l, updatedAt: updated });
        partsToPush.push({
          user_id: userId,
          part_key: l.key,
          part_id: l.partId,
          color_id: l.colorId,
          quantity: l.quantity,
          updated_at: updated,
        });
      }
    } else if (l && c) {
      const lTime = ts(l.updatedAt);
      const cTime = ts(c.updated_at);
      if (cTime >= lTime) {
        if (c.quantity > 0) {
          mergedPartsMap.set(key, {
            key: c.part_key,
            partId: c.part_id,
            colorId: c.color_id,
            quantity: c.quantity,
            updatedAt: c.updated_at,
          });
        }
      } else {
        const updated = l.updatedAt ?? nowIso;
        if (l.quantity > 0) {
          mergedPartsMap.set(key, { ...l, updatedAt: updated });
        }
        partsToPush.push({
          user_id: userId,
          part_key: l.key,
          part_id: l.partId,
          color_id: l.colorId,
          quantity: l.quantity,
          updated_at: updated,
        });
      }
    }
  }

  // --- 3. Merge MOCs ---
  const mergedMocsMap = new Map<string, SavedMOC>();
  const mocsToPush: CloudMocRow[] = [];

  const cloudMocMap = new Map(cloudMocs.map((r) => [r.id, r]));
  const localMocMap = new Map(local.mocs.map((r) => [r.id, r]));
  const allMocIds = new Set([...cloudMocMap.keys(), ...localMocMap.keys()]);

  for (const id of allMocIds) {
    const l = localMocMap.get(id);
    const c = cloudMocMap.get(id);

    if (c && !l) {
      if (!c.deleted) {
        mergedMocsMap.set(id, {
          id: c.id,
          name: c.name,
          description: c.description,
          baseplateSize: c.baseplate_size,
          bricks: Array.isArray(c.bricks) ? c.bricks : [],
          createdAt: c.created_at,
          updatedAt: c.updated_at,
        });
      }
    } else if (l && !c) {
      mergedMocsMap.set(id, l);
      mocsToPush.push({
        user_id: userId,
        id: l.id,
        name: l.name,
        description: l.description,
        baseplate_size: l.baseplateSize,
        bricks: l.bricks,
        created_at: l.createdAt,
        updated_at: l.updatedAt,
        deleted: false,
      });
    } else if (l && c) {
      if (ts(c.updated_at) >= ts(l.updatedAt)) {
        if (!c.deleted) {
          mergedMocsMap.set(id, {
            id: c.id,
            name: c.name,
            description: c.description,
            baseplateSize: c.baseplate_size,
            bricks: Array.isArray(c.bricks) ? c.bricks : [],
            createdAt: c.created_at,
            updatedAt: c.updated_at,
          });
        }
      } else {
        mergedMocsMap.set(id, l);
        mocsToPush.push({
          user_id: userId,
          id: l.id,
          name: l.name,
          description: l.description,
          baseplate_size: l.baseplateSize,
          bricks: l.bricks,
          created_at: l.createdAt,
          updated_at: l.updatedAt,
          deleted: false,
        });
      }
    }
  }

  // --- 4. Merge Settings (only baseplate size is synced; keys remain local) ---
  const mergedSettings: AppSettings = {
    ...local.settings,
    defaultBaseplateSize:
      cloudSettings?.default_baseplate_size ?? local.settings.defaultBaseplateSize,
  };

  // Push any local-newer items up to Supabase
  const pushOps: PromiseLike<unknown>[] = [];
  if (setsToPush.length > 0) {
    pushOps.push(supabase.from('owned_sets').upsert(setsToPush, { onConflict: 'user_id,code' }));
  }
  if (partsToPush.length > 0) {
    pushOps.push(
      supabase.from('loose_parts').upsert(partsToPush, { onConflict: 'user_id,part_key' })
    );
  }
  if (mocsToPush.length > 0) {
    pushOps.push(supabase.from('mocs').upsert(mocsToPush, { onConflict: 'user_id,id' }));
  }
  if (!cloudSettings) {
    pushOps.push(
      supabase.from('user_settings').upsert(
        {
          user_id: userId,
          default_baseplate_size: mergedSettings.defaultBaseplateSize,
          updated_at: nowIso,
        },
        { onConflict: 'user_id' }
      )
    );
  }

  if (pushOps.length > 0) {
    await Promise.all(pushOps);
  }

  const mergedSnapshot: DatabaseSnapshot = {
    ownedSets: Array.from(mergedSetsMap.values()),
    looseParts: Array.from(mergedPartsMap.values()),
    mocs: Array.from(mergedMocsMap.values()).sort((a, b) => ts(b.updatedAt) - ts(a.updatedAt)),
    settings: mergedSettings,
  };

  await importDatabaseSnapshot(mergedSnapshot);
  return mergedSnapshot;
}

export async function pushOwnedSetToCloud(userId: string, record: OwnedSetRecord): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const { error } = await supabase.from('owned_sets').upsert(
    {
      user_id: userId,
      code: record.code,
      quantity: record.quantity,
      added_at: record.addedAt,
      custom_set: record.customSet ?? null,
      updated_at: record.updatedAt ?? new Date().toISOString(),
      deleted: false,
    },
    { onConflict: 'user_id,code' }
  );
  if (error) throw error;
}

export async function deleteOwnedSetFromCloud(userId: string, code: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const { error } = await supabase.from('owned_sets').upsert(
    {
      user_id: userId,
      code,
      quantity: 0,
      updated_at: new Date().toISOString(),
      deleted: true,
    },
    { onConflict: 'user_id,code' }
  );
  if (error) throw error;
}

export async function pushLoosePartToCloud(userId: string, record: LoosePartRecord): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const { error } = await supabase.from('loose_parts').upsert(
    {
      user_id: userId,
      part_key: record.key,
      part_id: record.partId,
      color_id: record.colorId,
      quantity: record.quantity,
      updated_at: record.updatedAt ?? new Date().toISOString(),
    },
    { onConflict: 'user_id,part_key' }
  );
  if (error) throw error;
}

export async function pushMocToCloud(userId: string, moc: SavedMOC): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const { error } = await supabase.from('mocs').upsert(
    {
      user_id: userId,
      id: moc.id,
      name: moc.name,
      description: moc.description,
      baseplate_size: moc.baseplateSize,
      bricks: moc.bricks,
      created_at: moc.createdAt,
      updated_at: moc.updatedAt,
      deleted: false,
    },
    { onConflict: 'user_id,id' }
  );
  if (error) throw error;
}

export async function deleteMocFromCloud(userId: string, mocId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const { error } = await supabase.from('mocs').upsert(
    {
      user_id: userId,
      id: mocId,
      name: '',
      description: '',
      baseplate_size: 16,
      bricks: [],
      updated_at: new Date().toISOString(),
      deleted: true,
    },
    { onConflict: 'user_id,id' }
  );
  if (error) throw error;
}

export async function pushSettingsToCloud(userId: string, settings: AppSettings): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const { error } = await supabase.from('user_settings').upsert(
    {
      user_id: userId,
      default_baseplate_size: settings.defaultBaseplateSize,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  if (error) throw error;
}
