import { useCallback, useEffect, useMemo, useState } from 'react';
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
import type {
  ActiveTab,
  AppSettings,
  LegoSet,
  LoosePartRecord,
  OwnedSetRecord,
  PlacedBrick,
  SavedMOC,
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
  });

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
      })
      .catch((err) => {
        console.error('Failed to load IndexedDB:', err);
      });
  }, []);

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
      const existing = ownedSets.find((s) => s.code === set.code);
      const nextRecord: OwnedSetRecord = existing
        ? { ...existing, quantity: existing.quantity + 1 }
        : {
            code: set.code,
            addedAt: new Date().toISOString(),
            quantity: 1,
            customSet: set.source === 'builtin' ? undefined : set,
          };

      await saveOwnedSet(nextRecord);
      setOwnedSets((prev) => {
        const filtered = prev.filter((s) => s.code !== set.code);
        return [...filtered, nextRecord];
      });
      showToast(`Set #${set.code} (${set.name}) adăugat în Depozit (+${set.bricks.length} piese)!`);
    },
    [ownedSets, showToast]
  );

  const handleRemoveOwnedSet = useCallback(
    async (code: string) => {
      await removeOwnedSet(code);
      setOwnedSets((prev) => prev.filter((s) => s.code !== code));
      showToast(`Setul #${code} a fost eliminat din Depozit.`);
    },
    [showToast]
  );

  const handleUpdateLoosePart = useCallback(
    async (partId: string, colorId: number, delta: number) => {
      const key = partKey(partId, colorId);
      const existing = looseParts.find((p) => p.key === key);
      const nextQty = Math.max(0, (existing?.quantity ?? 0) + delta);
      const record: LoosePartRecord = { key, partId, colorId, quantity: nextQty };
      await saveLoosePart(record);
      setLooseParts((prev) => {
        const without = prev.filter((p) => p.key !== key);
        return nextQty > 0 ? [...without, record] : without;
      });
    },
    [looseParts]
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
      showToast(`Creația "${moc.name}" a fost salvată în Depozit!`);
    },
    [showToast]
  );

  const handleDeleteMOC = useCallback(
    async (id: string) => {
      await removeMOC(id);
      setMocs((prev) => prev.filter((m) => m.id !== id));
      showToast('Creația MOC a fost ștearsă.');
    },
    [showToast]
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
      showToast('Setările bazei de date au fost salvate.');
    },
    [showToast]
  );

  const handleImportSnapshot = useCallback(
    async (snap: DatabaseSnapshot) => {
      await importDatabaseSnapshot(snap);
      setOwnedSets(snap.ownedSets);
      setLooseParts(snap.looseParts);
      setMocs(snap.mocs);
      if (snap.settings) setSettings(snap.settings);
      showToast('Backup-ul JSON a fost restaurat cu succes!');
    },
    [showToast]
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
      />

      {activeTab === 'explorer' && (
        <SetExplorerView
          selectedSet={selectedSet}
          onSelectSet={setSelectedSet}
          ownedSets={ownedSets}
          onAddSetToStorage={handleAddSetToStorage}
          onOpenInStudio={handleOpenSetInStudio}
          rebrickableApiKey={settings.rebrickableApiKey}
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
