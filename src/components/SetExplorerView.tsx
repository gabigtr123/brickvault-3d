import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Hammer,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { getBrickDef, getColor } from '../data/legoCatalog';
import {
  BUILTIN_LEGO_SETS,
  computeManifestFromBricks,
  findBuiltinSet,
  normalizeSetCode,
} from '../data/setsDatabase';
import { LegoSceneEngine } from '../engine/LegoSceneEngine';
import { fetchSetFromRebrickable } from '../services/rebrickable';
import type { LegoSet, OwnedSetRecord } from '../types/lego';

interface SetExplorerViewProps {
  selectedSet: LegoSet;
  onSelectSet: (set: LegoSet) => void;
  ownedSets: OwnedSetRecord[];
  onAddSetToStorage: (set: LegoSet) => void;
  onOpenInStudio: (set: LegoSet) => void;
  rebrickableApiKey: string;
  onOpenSettings: () => void;
  onToast: (msg: string) => void;
}

export const SetExplorerView: React.FC<SetExplorerViewProps> = ({
  selectedSet,
  onSelectSet,
  ownedSets,
  onAddSetToStorage,
  onOpenInStudio,
  rebrickableApiKey,
  onOpenSettings,
  onToast,
}) => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LegoSceneEngine | null>(null);

  const [codeInput, setCodeInput] = useState(selectedSet.code);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [assemblyStep, setAssemblyStep] = useState(selectedSet.bricks.length);
  const [isPlaying, setIsPlaying] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);

  const ownedRecord = ownedSets.find((s) => s.code === selectedSet.code);
  const manifest =
    selectedSet.partsManifest ?? computeManifestFromBricks(selectedSet.bricks);

  // Initialize Three.js Viewer Engine
  useEffect(() => {
    if (!canvasHostRef.current) return;
    const engine = new LegoSceneEngine(canvasHostRef.current, {
      mode: 'viewer',
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Load selected set into 3D viewer
  useEffect(() => {
    setCodeInput(selectedSet.code);
    setAssemblyStep(selectedSet.bricks.length);
    setIsPlaying(false);
    setExploded(false);
    setSearchError(null);

    const engine = engineRef.current;
    if (engine) {
      engine.setExplodedFactor(0);
      engine.setBricks(selectedSet.bricks, true);
      engine.setAssemblyCount(selectedSet.bricks.length);
    }
  }, [selectedSet]);

  // Sync assembly step
  useEffect(() => {
    engineRef.current?.setAssemblyCount(assemblyStep);
  }, [assemblyStep]);

  // Sync exploded view
  useEffect(() => {
    engineRef.current?.setExplodedFactor(exploded ? 0.85 : 0);
  }, [exploded]);

  // Sync auto-rotate
  useEffect(() => {
    engineRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  // Auto-play assembly animation
  useEffect(() => {
    if (!isPlaying) return;
    const total = selectedSet.bricks.length;
    if (assemblyStep >= total) {
      setAssemblyStep(1);
    }
    const timer = window.setInterval(() => {
      setAssemblyStep((prev) => {
        if (prev >= total) {
          setIsPlaying(false);
          return total;
        }
        return prev + 1;
      });
    }, 110);
    return () => window.clearInterval(timer);
  }, [isPlaying, selectedSet.bricks.length]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeSetCode(codeInput);
    if (!clean) return;

    setSearchError(null);

    // 1. Check built-in 3D catalog
    const builtin = findBuiltinSet(clean);
    if (builtin) {
      onSelectSet(builtin);
      onToast(`Set #${builtin.code} (${builtin.name}) încărcat în 3D`);
      return;
    }

    // 2. Check custom sets already saved in user's storage
    const savedCustom = ownedSets.find((s) => s.code === clean && s.customSet)?.customSet;
    if (savedCustom) {
      onSelectSet(savedCustom);
      return;
    }

    // 3. Try live Rebrickable API if key is configured
    if (rebrickableApiKey.trim()) {
      setSearching(true);
      try {
        const fetched = await fetchSetFromRebrickable(clean, rebrickableApiKey);
        onSelectSet(fetched);
        onToast(`Set #${fetched.code} importat live din Rebrickable!`);
      } catch (err) {
        setSearchError(
          err instanceof Error ? err.message : 'Nu am putut căuta setul în Rebrickable.'
        );
      } finally {
        setSearching(false);
      }
      return;
    }

    setSearchError(
      `Codul "${clean}" nu este în catalogul demo integrat (8 seturi 3D). Poți activa căutarea live pentru toate cele 20.000+ seturi LEGO adăugând o cheie gratuită Rebrickable în "Baza de Date".`
    );
  };

  return (
    <div className="workspace">
      {/* Left Sidebar: Code Lookup & Set Catalog */}
      <aside className="sidebar-left">
        <div className="panel-section">
          <h1 className="section-label">Caută după Cod LEGO</h1>
          <form className="code-search-form" onSubmit={handleLookup}>
            <input
              id="input-set-code"
              type="text"
              className="input-field input-mono"
              placeholder="ex: 75192, 10281..."
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
            />
            <button
              id="btn-search-set"
              type="submit"
              className="btn btn-primary"
              disabled={searching}
            >
              <Search size={15} />
              <span>{searching ? '...' : 'Vezi 3D'}</span>
            </button>
          </form>

          {searchError && (
            <div
              style={{
                marginTop: 10,
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--lego-yellow-soft)',
                border: '1px solid #eab308',
                fontSize: 12,
                color: '#713f12',
              }}
            >
              <div>{searchError}</div>
              {!rebrickableApiKey && (
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ marginTop: 8 }}
                  onClick={onOpenSettings}
                >
                  Configurează Rebrickable API
                </button>
              )}
            </div>
          )}
        </div>

        <div className="panel-scroll">
          <div className="section-label">
            Catalog 3D Integrat ({BUILTIN_LEGO_SETS.length} seturi)
          </div>
          <div className="set-chip-grid">
            {BUILTIN_LEGO_SETS.map((set) => {
              const isOwned = ownedSets.some((o) => o.code === set.code);
              const isSelected = selectedSet.code === set.code;
              return (
                <button
                  key={set.code}
                  id={`set-card-${set.code}`}
                  type="button"
                  className={`set-list-item ${isSelected ? 'selected' : ''}`}
                  onClick={() => onSelectSet(set)}
                >
                  <span className="set-code-badge">#{set.code}</span>
                  <div className="set-item-meta">
                    <div className="set-item-name">{set.name}</div>
                    <div className="set-item-sub">
                      {set.theme} · {set.year}
                    </div>
                  </div>
                  {isOwned && (
                    <span className="owned-dot" title="În colecția ta" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Center: Interactive 3D Viewport */}
      <main className="viewport-stage">
        <div ref={canvasHostRef} className="viewport-canvas-host" />

        {/* Top Floating Info & Camera Controls */}
        <div className="viewport-overlay-top">
          <div className="floating-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="set-code-badge" style={{ background: 'var(--lego-red)', color: '#fff', borderColor: 'var(--lego-red)' }}>
                #{selectedSet.code}
              </span>
              <strong style={{ fontFamily: 'var(--font-display)', fontSize: 16 }}>
                {selectedSet.name}
              </strong>
              {ownedRecord && (
                <span className="badge badge-green">
                  <Check size={12} /> În Depozit (×{ownedRecord.quantity})
                </span>
              )}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
              {selectedSet.theme} · {selectedSet.year} ·{' '}
              {selectedSet.officialPieceCount.toLocaleString()} piese oficiale ({selectedSet.bricks.length} piese în modelul 3D)
            </div>
          </div>

          <div className="toolbar-pill">
            <button
              id="btn-exploded-view"
              type="button"
              className={`btn btn-sm ${exploded ? 'btn-active' : ''}`}
              onClick={() => setExploded((v) => !v)}
              title="Vedere explodată pe straturi"
            >
              <Layers size={14} />
              <span>Explodat</span>
            </button>
            <button
              id="btn-auto-rotate"
              type="button"
              className={`btn btn-sm ${autoRotate ? 'btn-active' : ''}`}
              onClick={() => setAutoRotate((v) => !v)}
              title="Rotire automată 360°"
            >
              <RotateCw size={14} />
              <span>360°</span>
            </button>
            <button
              type="button"
              className="btn btn-sm btn-icon"
              onClick={() => engineRef.current?.resetCamera()}
              title="Resetează camera"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>

        {/* Bottom Assembly Step Slider */}
        <div className="viewport-overlay-bottom">
          <div className="floating-card assembly-bar">
            <button
              id="btn-play-assembly"
              type="button"
              className="btn btn-sm btn-dark"
              onClick={() => setIsPlaying((p) => !p)}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              <span>{isPlaying ? 'Pauză' : 'Asamblează'}</span>
            </button>
            <input
              id="slider-assembly"
              type="range"
              className="range-slider"
              min={1}
              max={Math.max(1, selectedSet.bricks.length)}
              value={assemblyStep}
              onChange={(e) => {
                setIsPlaying(false);
                setAssemblyStep(Number(e.target.value));
              }}
            />
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 12,
                fontWeight: 600,
                minWidth: 64,
                textAlign: 'right',
              }}
            >
              {assemblyStep}/{selectedSet.bricks.length}
            </span>
          </div>

          <div className="floating-card" style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
            Drag: 3D · Scroll: Zoom
          </div>
        </div>
      </main>

      {/* Right Sidebar: Set Details, Actions & Parts BOM */}
      <aside className="sidebar-right">
        <div className="panel-section">
          <div className="section-label">Acțiuni Set</div>
          <p style={{ margin: '0 0 12px 0', fontSize: 13, color: 'var(--text-secondary)' }}>
            {selectedSet.description}
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              id="btn-add-set-storage"
              type="button"
              className="btn btn-success"
              onClick={() => onAddSetToStorage(selectedSet)}
            >
              <Plus size={15} />
              <span>
                {ownedRecord
                  ? `Adaugă încă 1 set (deții ${ownedRecord.quantity})`
                  : 'Adaugă în Depozitul Meu'}
              </span>
            </button>
            <button
              id="btn-remix-in-studio"
              type="button"
              className="btn btn-dark"
              onClick={() => onOpenInStudio(selectedSet)}
            >
              <Hammer size={15} />
              <span>Modifică / Remix în Studio 3D</span>
            </button>
          </div>
        </div>

        <div className="panel-scroll">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 10,
            }}
          >
            <span className="section-label" style={{ margin: 0 }}>
              Lista de Piese ({manifest.length} tipuri)
            </span>
            <span className="badge badge-neutral">
              <Sparkles size={11} /> 3D BOM
            </span>
          </div>
          <div className="bom-list">
            {manifest.map((req) => {
              const def = getBrickDef(req.partId);
              const col = getColor(req.colorId);
              return (
                <div key={`${req.partId}:${req.colorId}`} className="bom-row">
                  <div className="bom-left">
                    <span
                      className="color-dot"
                      style={{ background: col.hex }}
                      title={col.roName}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {def.roName}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {col.roName} · #{def.partId}
                      </div>
                    </div>
                  </div>
                  <span className="bom-qty">×{req.quantity}</span>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
};
