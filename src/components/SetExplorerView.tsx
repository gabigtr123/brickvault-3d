import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  FileUp,
  Hammer,
  Layers,
  Loader2,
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
import { getLDrawPartsLibraryUrl, searchLegoSetOnline } from '../services/brickApi';
import type { LegoSet, OwnedSetRecord } from '../types/lego';

interface SetExplorerViewProps {
  selectedSet: LegoSet;
  onSelectSet: (set: LegoSet) => void;
  ownedSets: OwnedSetRecord[];
  onAddSetToStorage: (set: LegoSet) => void;
  onOpenInStudio: (set: LegoSet) => void;
  rebrickableApiKey: string;
  apiBaseUrl?: string;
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
  apiBaseUrl,
  onOpenSettings,
  onToast,
}) => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LegoSceneEngine | null>(null);
  const ldrawInputRef = useRef<HTMLInputElement | null>(null);

  const [codeInput, setCodeInput] = useState(selectedSet.code);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [loadingModel, setLoadingModel] = useState(false);
  const [maxSteps, setMaxSteps] = useState(Math.max(1, selectedSet.bricks.length));
  const [assemblyStep, setAssemblyStep] = useState(Math.max(1, selectedSet.bricks.length));
  const [isPlaying, setIsPlaying] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);

  const isLDraw = Boolean(selectedSet.ldrawUrl || selectedSet.ldrawText);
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

  // Load selected set into 3D viewer (supports both 1:1 LDraw and Brick-built sets)
  useEffect(() => {
    setCodeInput(selectedSet.code);
    setIsPlaying(false);
    setExploded(false);
    setSearchError(null);

    const engine = engineRef.current;
    if (!engine) return;

    let cancelled = false;

    if (selectedSet.ldrawUrl || selectedSet.ldrawText) {
      setLoadingModel(true);
      const isLocalPacked = Boolean(
        selectedSet.ldrawUrl && !/^https?:\/\//i.test(selectedSet.ldrawUrl)
      );
      const partsLibraryUrl = isLocalPacked ? undefined : getLDrawPartsLibraryUrl(apiBaseUrl);

      engine
        .loadLDrawModel({
          url: selectedSet.ldrawUrl,
          text: selectedSet.ldrawText,
          partsLibraryUrl,
        })
        .then(({ numBuildingSteps }) => {
          if (cancelled) return;
          const steps = Math.max(1, numBuildingSteps);
          setMaxSteps(steps);
          setAssemblyStep(steps);
          setLoadingModel(false);
        })
        .catch((err) => {
          if (cancelled) return;
          console.error('LDraw load error:', err);
          setLoadingModel(false);
          setSearchError(
            'Nu am putut încărca modelul LDraw 1:1. Verifică fișierul .mpd/.ldr sau conectarea Cloudflare Worker pentru piese externe.'
          );
        });
    } else {
      setLoadingModel(false);
      const count = Math.max(1, selectedSet.bricks.length);
      setMaxSteps(count);
      setAssemblyStep(count);
      engine.setExplodedFactor(0);
      engine.setBricks(selectedSet.bricks, true);
      engine.setAssemblyCount(count);
    }

    return () => {
      cancelled = true;
    };
  }, [selectedSet, apiBaseUrl]);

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
    const intervalMs = isLDraw ? (maxSteps > 50 ? 120 : 220) : 100;
    const timer = window.setInterval(() => {
      setAssemblyStep((prev) => {
        if (prev >= maxSteps) {
          setIsPlaying(false);
          return maxSteps;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, maxSteps, isLDraw]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeSetCode(codeInput);
    if (!clean) return;

    setSearchError(null);

    // 1. Check built-in catalog (includes 1:1 LDraw models + brick models)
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

    // 3. Try live BrickVault API (Cloudflare Worker: LDraw OMR 1:1 + Rebrickable) or direct Rebrickable
    setSearching(true);
    try {
      const fetched = await searchLegoSetOnline(clean, {
        apiBaseUrl,
        rebrickableApiKey,
      });
      onSelectSet(fetched);
      onToast(
        fetched.ldrawUrl
          ? `Set #${fetched.code} găsit în LDraw OMR 1:1!`
          : `Set #${fetched.code} importat live din Rebrickable!`
      );
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Nu am putut căuta setul online.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleImportLDrawFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const baseName = file.name.replace(/\.(mpd|ldr)$/i, '');
      const codeMatch = baseName.match(/^(\d{3,6})/);
      const code = codeMatch ? codeMatch[1] : baseName.slice(0, 10).toUpperCase();

      const customLDrawSet: LegoSet = {
        code,
        name: baseName,
        theme: 'Import LDraw 1:1',
        year: new Date().getFullYear(),
        officialPieceCount: 0,
        description: `Model 3D 1:1 importat din fișierul ${file.name}.`,
        source: 'ldraw',
        ldrawText: text,
        bricks: [],
      };
      onSelectSet(customLDrawSet);
      onToast(`Fișierul LDraw "${file.name}" încărcat 1:1 în 3D!`);
    } catch {
      setSearchError('Nu am putut citi fișierul LDraw.');
    } finally {
      e.target.value = '';
    }
  };

  const ldrawSets = BUILTIN_LEGO_SETS.filter((s) => s.source === 'ldraw');
  const studioSets = BUILTIN_LEGO_SETS.filter((s) => s.source !== 'ldraw');

  return (
    <div className="workspace">
      {/* Left Sidebar: Code Lookup, LDraw Import & Set Catalog */}
      <aside className="sidebar-left">
        <div className="panel-section">
          <h1 className="section-label">Caută după Cod LEGO</h1>
          <form className="code-search-form" onSubmit={handleLookup}>
            <input
              id="input-set-code"
              type="text"
              className="input-field input-mono"
              placeholder="ex: 7140, 10174, 5935..."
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

          <button
            id="btn-import-ldraw"
            type="button"
            className="btn btn-sm"
            style={{ width: '100%', marginTop: 8 }}
            onClick={() => ldrawInputRef.current?.click()}
          >
            <FileUp size={14} />
            <span>Importă model 1:1 (.mpd / .ldr)</span>
          </button>
          <input
            ref={ldrawInputRef}
            type="file"
            accept=".mpd,.ldr"
            style={{ display: 'none' }}
            onChange={handleImportLDrawFile}
          />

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
            Seturi Oficiale 1:1 LDraw ({ldrawSets.length})
          </div>
          <div className="set-chip-grid" style={{ marginBottom: 16 }}>
            {ldrawSets.map((set) => {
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
                    <div className="set-item-name">{set.name.replace(' (1:1 Real)', '')}</div>
                    <div className="set-item-sub">
                      1:1 Real · {set.officialPieceCount} piese · {set.year}
                    </div>
                  </div>
                  {isOwned && (
                    <span className="owned-dot" title="În colecția ta" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="section-label">
            Mini-modele Editabile în Studio ({studioSets.length})
          </div>
          <div className="set-chip-grid">
            {studioSets.map((set) => {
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

        {loadingModel && (
          <div
            className="floating-card"
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              zIndex: 12,
            }}
          >
            <Loader2 size={18} className="spin-icon" />
            <strong>Se încarcă geometria 1:1 LDraw...</strong>
          </div>
        )}

        {/* Top Floating Info & Camera Controls */}
        <div className="viewport-overlay-top">
          <div className="floating-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span
                className="set-code-badge"
                style={{
                  background: 'var(--lego-red)',
                  color: '#fff',
                  borderColor: 'var(--lego-red)',
                }}
              >
                #{selectedSet.code}
              </span>
              <strong style={{ fontFamily: 'var(--font-display)', fontSize: 16 }}>
                {selectedSet.name.replace(' (1:1 Real)', '')}
              </strong>
              {isLDraw && (
                <span className="badge badge-yellow">1:1 LDraw Oficial</span>
              )}
              {ownedRecord && (
                <span className="badge badge-green">
                  <Check size={12} /> În Depozit (×{ownedRecord.quantity})
                </span>
              )}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
              {selectedSet.theme} · {selectedSet.year}
              {selectedSet.officialPieceCount > 0 &&
                ` · ${selectedSet.officialPieceCount.toLocaleString()} piese oficiale`}
              {isLDraw && ` · ${maxSteps} pași reali de asamblare`}
            </div>
          </div>

          <div className="toolbar-pill">
            <button
              id="btn-exploded-view"
              type="button"
              className={`btn btn-sm ${exploded ? 'btn-active' : ''}`}
              onClick={() => setExploded((v) => !v)}
              title="Vedere explodată"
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
              onClick={() => {
                if (!isPlaying && assemblyStep >= maxSteps) {
                  setAssemblyStep(1);
                }
                setIsPlaying((p) => !p);
              }}
              disabled={loadingModel}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              <span>{isPlaying ? 'Pauză' : 'Asamblează'}</span>
            </button>
            <input
              id="slider-assembly"
              type="range"
              className="range-slider"
              min={1}
              max={Math.max(1, maxSteps)}
              value={Math.min(assemblyStep, maxSteps)}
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
                minWidth: 72,
                textAlign: 'right',
              }}
            >
              {isLDraw ? `Pas ${assemblyStep}/${maxSteps}` : `${assemblyStep}/${maxSteps}`}
            </span>
          </div>

          <div
            className="floating-card"
            style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}
          >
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
            {!isLDraw && (
              <button
                id="btn-remix-in-studio"
                type="button"
                className="btn btn-dark"
                onClick={() => onOpenInStudio(selectedSet)}
              >
                <Hammer size={15} />
                <span>Modifică / Remix în Studio 3D</span>
              </button>
            )}
          </div>
        </div>

        <div className="panel-scroll">
          {isLDraw ? (
            <div>
              <div className="section-label">Model 1:1 LDraw Oficial</div>
              <p style={{ margin: '0 0 10px 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Acest model folosește geometria oficială <strong>LDraw</strong> la scară 1:1 — fiecare aripă, cabină, roată și piesă specială este randată exact ca în setul real, cu pașii originali din instrucțiuni.
              </p>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
                Poți încărca orice alt set oficial descărcând fișiere <code>.mpd</code> packed (ex: din LDraw OMR sau exportate din BrickLink Studio) folosind butonul <strong>Importă model 1:1</strong> din stânga.
              </p>
            </div>
          ) : (
            <>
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
                          <div
                            style={{
                              fontWeight: 600,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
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
            </>
          )}
        </div>
      </aside>
    </div>
  );
};
