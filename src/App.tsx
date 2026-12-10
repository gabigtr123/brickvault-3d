import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BuilderStudioView } from './components/BuilderStudioView';
import { Header } from './components/Header';
import { SetExplorerView } from './components/SetExplorerView';
import { SettingsModal } from './components/SettingsModal';
import { StorageView } from './components/StorageView';
import { partKey } from './data/legoCatalog';
import {
  BUILTIN_LEGO_SETS,
  computeManifestFromBricks,
  findBuiltinSet,
} from './data/setsDatabase';
import {
  type DatabaseSnapshot,
  importDatabaseSnapshot,
  loadDatabase,
  removeMOC,
  removeOwnedSet,
  resetToStarterData,
  saveLoosePart,
  saveMOC,
  saveOwnedSet,
  saveSettings,
} from './db/storageDb';
import { getSupabaseClient } from './services/supabaseClient';
import {
  deleteMocFromCloud,
  deleteOwnedSetFromCloud,
  pushLoosePartToCloud,
  pushMocToCloud,
  pushOwnedSetToCloud,
  pushSettingsToCloud,
  syncAllWithCloud,
} from './services/syncService';
import type {
  ActiveTab,
  AppSettings,
  LegoSet,
  LoosePartRecord,
  OwnedSetRecord,
  PlacedBrick,
  SavedMOC,
  SyncStatus,
} from './types/lego';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('explorer');
  const [selectedSet, setSelectedSet] = useState<LegoSet>(BUILTIN_LEGO_SETS[0]);

  const [ownedSets, setOwnedSets] = useState<OwnedSetRecord[]>([]);
  const [looseParts, setLooseParts] = useState<LoosePartRecord[]>([]);
  const [mocs, setMocs] = useState<SavedMOC[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    rebrickableApiKey: '',
    defaultBaseplateSize: 16,
    apiBaseUrl: '',
  });
  const [dbLoaded, setDbLoaded] = useState(false);

  // Supabase cloud sync state
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');

  // Latest snapshot ref for async sync calls
  const snapshotRef = useRef<DatabaseSnapshot>({
    ownedSets: [],
    looseParts: [],
    mocs: [],
    settings: { rebrickableApiKey: '', defaultBaseplateSize: 16, apiBaseUrl: '' },
  });
  snapshotRef.current = { ownedSets, looseParts, mocs, settings };

  // Studio session state (allows loading a saved MOC or remixing an official set)
  const [studioBricks, setStudioBricks] = useState<PlacedBrick[]>([]);
  const [studioMocName, setStudioMocName] = useState<string>('Creația Mea 3D');
  const [studioMocId, setStudioMocId] = useState<string | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<
    (Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }) | null
  >(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(
        e as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
      );
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  const handleInstallPWA = useCallback(async () => {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') {
      showToast('BrickVault 3D a fost instalat ca aplicație!');
    }
    setDeferredInstallPrompt(null);
  }, [deferredInstallPrompt, showToast]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3000);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Load persisted IndexedDB state on startup
  useEffect(() => {
    loadDatabase()
      .then((snap) => {
        setOwnedSets(snap.ownedSets);
        setLooseParts(snap.looseParts);
        setMocs(snap.mocs);
        setSettings(snap.settings);
        setDbLoaded(true);
      })
      .catch((err) => {
        console.error('Failed to load IndexedDB:', err);
        setDbLoaded(true);
      });
  }, []);

  // Full bidirectional cloud sync helper
  const runCloudSync = useCallback(
    async (uid: string, silent = false) => {
      if (!navigator.onLine) {
        setSyncStatus('offline');
        return;
      }
      setSyncStatus('syncing');
      try {
        const merged = await syncAllWithCloud(uid, snapshotRef.current);
        setOwnedSets(merged.ownedSets);
        setLooseParts(merged.looseParts);
        setMocs(merged.mocs);
        setSettings(merged.settings);
        setSyncStatus('synced');
        if (!silent) {
          showToast('Colecția a fost sincronizată cu cloud-ul Supabase!');
        }
      } catch (err) {
        console.error('Cloud sync failed:', err);
        setSyncStatus('error');
        if (!silent) {
          showToast('Eroare la sincronizarea cloud. Datele locale sunt în siguranță.');
        }
      }
    },
    [showToast]
  );

  // Listen to Supabase Auth session changes
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user ?? null;
      setUserId(user?.id ?? null);
      setUserEmail(user?.email ?? null);
      if (!user) setSyncStatus('local');
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      setUserId(user?.id ?? null);
      setUserEmail(user?.email ?? null);
      if (!user) {
        setSyncStatus('local');
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  // Trigger initial sync once both IndexedDB is loaded and user is signed in
  useEffect(() => {
    if (!dbLoaded || !userId) return;
    runCloudSync(userId, true);
  }, [dbLoaded, userId, runCloudSync]);

  // Auto-sync when browser reconnects to internet
  useEffect(() => {
    if (!userId) return;
    const onOnline = () => runCloudSync(userId, true);
    const onOffline = () => setSyncStatus('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [userId, runCloudSync]);

  // Helper to run background cloud write without blocking local UI
  const pushInBackground = useCallback(
    (op: (uid: string) => Promise<void>) => {
      if (!userId) return;
      if (!navigator.onLine) {
        setSyncStatus('offline');
        return;
      }
      setSyncStatus('syncing');
      op(userId)
        .then(() => setSyncStatus('synced'))
        .catch((err) => {
          console.error('Background cloud push error:', err);
          setSyncStatus('error');
        });
    },
    [userId]
  );

  // Aggregate total owned parts = parts from owned sets + loose parts
  const ownedInventoryMap = useMemo(() => {
    const map = new Map<string, number>();

    for (const lp of looseParts) {
      map.set(lp.key, (map.get(lp.key) ?? 0) + lp.quantity);
    }

    for (const owned of ownedSets) {
      const setObj = owned.customSet ?? findBuiltinSet(owned.code);
      if (!setObj) continue;
      const manifest =
        setObj.partsManifest ?? computeManifestFromBricks(setObj.bricks);
      for (const req of manifest) {
        const k = partKey(req.partId, req.colorId);
        map.set(k, (map.get(k) ?? 0) + req.quantity * owned.quantity);
      }
    }

    return map;
  }, [ownedSets, looseParts]);

  const totalOwnedParts = useMemo(() => {
    let sum = 0;
    ownedInventoryMap.forEach((qty) => {
      sum += qty;
    });
    return sum;
  }, [ownedInventoryMap]);

  const handleAddSetToStorage = useCallback(
    async (set: LegoSet) => {
      const nowIso = new Date().toISOString();
      const existing = ownedSets.find((s) => s.code === set.code);
      const nextRecord: OwnedSetRecord = existing
        ? { ...existing, quantity: existing.quantity + 1, updatedAt: nowIso }
        : {
            code: set.code,
            addedAt: nowIso,
            updatedAt: nowIso,
            quantity: 1,
            customSet: set.source === 'builtin' ? undefined : set,
          };

      await saveOwnedSet(nextRecord);
      setOwnedSets((prev) => {
        const filtered = prev.filter((s) => s.code !== set.code);
        return [...filtered, nextRecord];
      });
      pushInBackground((uid) => pushOwnedSetToCloud(uid, nextRecord));
      showToast(`Set #${set.code} (${set.name}) adăugat în Depozit (+${set.bricks.length} piese)!`);
    },
    [ownedSets, pushInBackground, showToast]
  );

  const handleRemoveOwnedSet = useCallback(
    async (code: string) => {
      await removeOwnedSet(code);
      setOwnedSets((prev) => prev.filter((s) => s.code !== code));
      pushInBackground((uid) => deleteOwnedSetFromCloud(uid, code));
      showToast(`Setul #${code} a fost eliminat din Depozit.`);
    },
    [pushInBackground, showToast]
  );

  const handleUpdateLoosePart = useCallback(
    async (partId: string, colorId: number, delta: number) => {
      const key = partKey(partId, colorId);
      const existing = looseParts.find((p) => p.key === key);
      const nextQty = Math.max(0, (existing?.quantity ?? 0) + delta);
      const record: LoosePartRecord = {
        key,
        partId,
        colorId,
        quantity: nextQty,
        updatedAt: new Date().toISOString(),
      };
      await saveLoosePart(record);
      setLooseParts((prev) => {
        const without = prev.filter((p) => p.key !== key);
        return nextQty > 0 ? [...without, record] : without;
      });
      pushInBackground((uid) => pushLoosePartToCloud(uid, record));
    },
    [looseParts, pushInBackground]
  );

  const handleOpenSetInStudio = useCallback(
    (set: LegoSet) => {
      setStudioBricks(set.bricks.map((b) => ({ ...b })));
      setStudioMocName(`Remix ${set.name}`);
      setStudioMocId(null);
      setActiveTab('studio');
      showToast(`Modelul #${set.code} încărcat în Studio 3D pentru editare!`);
    },
    [showToast]
  );

  const handleSaveMOC = useCallback(
    async (moc: SavedMOC) => {
      await saveMOC(moc);
      setMocs((prev) => {
        const without = prev.filter((m) => m.id !== moc.id);
        return [moc, ...without];
      });
      pushInBackground((uid) => pushMocToCloud(uid, moc));
      showToast(`Creația "${moc.name}" a fost salvată în Depozit!`);
    },
    [pushInBackground, showToast]
  );

  const handleDeleteMOC = useCallback(
    async (id: string) => {
      await removeMOC(id);
      setMocs((prev) => prev.filter((m) => m.id !== id));
      pushInBackground((uid) => deleteMocFromCloud(uid, id));
      showToast('Creația MOC a fost ștearsă.');
    },
    [pushInBackground, showToast]
  );

  const handleLoadMOCInStudio = useCallback(
    (moc: SavedMOC) => {
      setStudioBricks(moc.bricks.map((b) => ({ ...b })));
      setStudioMocName(moc.name);
      setStudioMocId(moc.id);
      setActiveTab('studio');
      showToast(`Creația "${moc.name}" încărcată în Studio 3D.`);
    },
    [showToast]
  );

  const handleSaveSettings = useCallback(
    async (next: AppSettings) => {
      await saveSettings(next);
      setSettings(next);
      pushInBackground((uid) => pushSettingsToCloud(uid, next));
      showToast('Setările bazei de date au fost salvate.');
    },
    [pushInBackground, showToast]
  );

  const handleImportSnapshot = useCallback(
    async (snap: DatabaseSnapshot) => {
      await importDatabaseSnapshot(snap);
      setOwnedSets(snap.ownedSets);
      setLooseParts(snap.looseParts);
      setMocs(snap.mocs);
      if (snap.settings) setSettings(snap.settings);
      if (userId) {
        snapshotRef.current = snap;
        runCloudSync(userId, true);
      }
      showToast('Backup-ul JSON a fost restaurat cu succes!');
    },
    [userId, runCloudSync, showToast]
  );

  const handleResetDemo = useCallback(async () => {
    const snap = await resetToStarterData();
    setOwnedSets(snap.ownedSets);
    setLooseParts(snap.looseParts);
    setMocs(snap.mocs);
    showToast('Colecția a fost resetată la datele de demonstrație.');
  }, [showToast]);

  return (
    <div className="app-shell">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        ownedSetCount={ownedSets.reduce((acc, s) => acc + s.quantity, 0)}
        totalOwnedParts={totalOwnedParts}
        onOpenSettings={() => setShowSettings(true)}
        canInstallPWA={Boolean(deferredInstallPrompt)}
        onInstallPWA={handleInstallPWA}
        syncStatus={syncStatus}
        userEmail={userEmail}
      />

      {activeTab === 'explorer' && (
        <SetExplorerView
          selectedSet={selectedSet}
          onSelectSet={setSelectedSet}
          ownedSets={ownedSets}
          onAddSetToStorage={handleAddSetToStorage}
          onOpenInStudio={handleOpenSetInStudio}
          rebrickableApiKey={settings.rebrickableApiKey}
          apiBaseUrl={settings.apiBaseUrl}
          onOpenSettings={() => setShowSettings(true)}
          onToast={showToast}
        />
      )}

      {activeTab === 'studio' && (
        <BuilderStudioView
          ownedInventoryMap={ownedInventoryMap}
          initialBricks={studioBricks}
          initialMocName={studioMocName}
          initialMocId={studioMocId}
          baseplateSize={settings.defaultBaseplateSize}
          onSaveMOC={handleSaveMOC}
          onToast={showToast}
        />
      )}

      {activeTab === 'storage' && (
        <StorageView
          ownedSets={ownedSets}
          looseParts={looseParts}
          ownedInventoryMap={ownedInventoryMap}
          mocs={mocs}
          onViewSet3D={(set) => {
            setSelectedSet(set);
            setActiveTab('explorer');
          }}
          onRemoveOwnedSet={handleRemoveOwnedSet}
          onUpdateLoosePart={handleUpdateLoosePart}
          onLoadMOCInStudio={handleLoadMOCInStudio}
          onDeleteMOC={handleDeleteMOC}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          snapshot={{ ownedSets, looseParts, mocs, settings }}
          userEmail={userEmail}
          syncStatus={syncStatus}
          onSyncNow={() => {
            if (userId) runCloudSync(userId, false);
          }}
          onSaveSettings={handleSaveSettings}
          onImportSnapshot={handleImportSnapshot}
          onResetDemo={handleResetDemo}
          onClose={() => setShowSettings(false)}
        />
      )}

      {toastMsg && <div className="toast">{toastMsg}</div>}
    </div>
  );
}

export default App;
