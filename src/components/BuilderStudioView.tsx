import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eraser,
  Hammer,
  Paintbrush,
  Pipette,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  BRICK_CATALOG,
  getBrickDef,
  getColor,
  LEGO_COLORS,
  partKey,
} from '../data/legoCatalog';
import {
  type BuilderPlacementCandidate,
  LegoSceneEngine,
} from '../engine/LegoSceneEngine';
import type {
  BrickDefinition,
  BuilderInventoryMode,
  BuilderTool,
  PlacedBrick,
  SavedMOC,
} from '../types/lego';

interface BuilderStudioViewProps {
  ownedInventoryMap: Map<string, number>;
  initialBricks: PlacedBrick[];
  initialMocName: string;
  initialMocId: string | null;
  baseplateSize: number;
  onSaveMOC: (moc: SavedMOC) => void;
  onToast: (msg: string) => void;
}

const CATEGORIES: Array<'Toate' | BrickDefinition['category']> = [
  'Toate',
  'Caramizi',
  'Placi',
  'Netede',
  'Pante',
  'Rotunde',
];

export const BuilderStudioView: React.FC<BuilderStudioViewProps> = ({
  ownedInventoryMap,
  initialBricks,
  initialMocName,
  initialMocId,
  baseplateSize: defaultBaseplateSize,
  onSaveMOC,
  onToast,
}) => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LegoSceneEngine | null>(null);

  const [bricks, setBricks] = useState<PlacedBrick[]>(initialBricks);
  const [history, setHistory] = useState<PlacedBrick[][]>([initialBricks]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const [mocId, setMocId] = useState<string | null>(initialMocId);
  const [mocName, setMocName] = useState<string>(initialMocName || 'Creația Mea 3D');
  const [baseplateSize, setBaseplateSize] = useState<number>(defaultBaseplateSize);

  const [inventoryMode, setInventoryMode] = useState<BuilderInventoryMode>('owned');
  const [tool, setTool] = useState<BuilderTool>('place');
  const [selectedPartId, setSelectedPartId] = useState<string>('3001');
  const [selectedColorId, setSelectedColorId] = useState<number>(4);
  const [rotation, setRotation] = useState<0 | 1 | 2 | 3>(0);
  const [activeCategory, setActiveCategory] = useState<'Toate' | BrickDefinition['category']>('Toate');
  const [showMissingDrawer, setShowMissingDrawer] = useState(false);

  // Sync when loading a different MOC or remixing a set
  useEffect(() => {
    setBricks(initialBricks);
    setHistory([initialBricks]);
    setHistoryIndex(0);
    setMocName(initialMocName || 'Creația Mea 3D');
    setMocId(initialMocId);
  }, [initialBricks, initialMocName, initialMocId]);

  const commitBricks = useCallback(
    (next: PlacedBrick[]) => {
      setBricks(next);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        return [...sliced, next];
      });
      setHistoryIndex((idx) => idx + 1);
    },
    [historyIndex]
  );

  // Count bricks currently used in this MOC
  const usedInMocMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of bricks) {
      const k = partKey(b.partId, b.colorId);
      map.set(k, (map.get(k) ?? 0) + 1);
    }
    return map;
  }, [bricks]);

  const getRemainingStock = useCallback(
    (partId: string, colorId: number): number => {
      const k = partKey(partId, colorId);
      const owned = ownedInventoryMap.get(k) ?? 0;
      const used = usedInMocMap.get(k) ?? 0;
      return owned - used;
    },
    [ownedInventoryMap, usedInMocMap]
  );

  const canPlaceSelected = useMemo(() => {
    if (inventoryMode === 'all') return true;
    return getRemainingStock(selectedPartId, selectedColorId) > 0;
  }, [inventoryMode, getRemainingStock, selectedPartId, selectedColorId]);

  // Missing parts list (bricks used in MOC beyond owned stock)
  const missingParts = useMemo(() => {
    const list: Array<{ partId: string; colorId: number; missing: number }> = [];
    usedInMocMap.forEach((usedQty, key) => {
      const ownedQty = ownedInventoryMap.get(key) ?? 0;
      if (usedQty > ownedQty) {
        const [partId, colorStr] = key.split(':');
        list.push({
          partId,
          colorId: Number(colorStr),
          missing: usedQty - ownedQty,
        });
      }
    });
    return list.sort((a, b) => b.missing - a.missing);
  }, [usedInMocMap, ownedInventoryMap]);

  const totalMissingCount = useMemo(
    () => missingParts.reduce((acc, item) => acc + item.missing, 0),
    [missingParts]
  );

  // Keep latest handlers in refs for Three.js engine callbacks
  const bricksRef = useRef(bricks);
  bricksRef.current = bricks;
  const commitRef = useRef(commitBricks);
  commitRef.current = commitBricks;
  const selectedColorRef = useRef(selectedColorId);
  selectedColorRef.current = selectedColorId;
  const inventoryModeRef = useRef(inventoryMode);
  inventoryModeRef.current = inventoryMode;
  const getRemainingRef = useRef(getRemainingStock);
  getRemainingRef.current = getRemainingStock;

  // Initialize Three.js Builder Engine
  useEffect(() => {
    if (!canvasHostRef.current) return;
    const engine = new LegoSceneEngine(canvasHostRef.current, {
      mode: 'builder',
      baseplateSize,
      callbacks: {
        onPlaceBrick: (cand: BuilderPlacementCandidate) => {
          if (
            inventoryModeRef.current === 'owned' &&
            getRemainingRef.current(cand.partId, cand.colorId) <= 0
          ) {
            onToast('Nu mai ai această piesă pe stoc! Comută pe "Toate piesele" sau alege alta.');
            return;
          }
          const newBrick: PlacedBrick = {
            id: `moc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            ...cand,
          };
          commitRef.current([...bricksRef.current, newBrick]);
        },
        onDeleteBrick: (brickId: string) => {
          commitRef.current(bricksRef.current.filter((b) => b.id !== brickId));
        },
        onPaintBrick: (brickId: string) => {
          const target = bricksRef.current.find((b) => b.id === brickId);
          if (!target) return;
          const nextColor = selectedColorRef.current;
          if (target.colorId === nextColor) return;
          if (
            inventoryModeRef.current === 'owned' &&
            getRemainingRef.current(target.partId, nextColor) <= 0
          ) {
            onToast('Nu deții această piesă în culoarea selectată.');
            return;
          }
          commitRef.current(
            bricksRef.current.map((b) =>
              b.id === brickId ? { ...b, colorId: nextColor } : b
            )
          );
        },
        onEyedropBrick: (brick: PlacedBrick) => {
          setSelectedPartId(brick.partId);
          setSelectedColorId(brick.colorId);
          setRotation(brick.rotation);
          setTool('place');
          onToast(`Selectat: ${getBrickDef(brick.partId).roName} (${getColor(brick.colorId).roName})`);
        },
      },
    });
    engineRef.current = engine;
    engine.setBricks(bricksRef.current, false);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [onToast]);

  // Sync baseplate size
  useEffect(() => {
    engineRef.current?.setBaseplateSize(baseplateSize);
  }, [baseplateSize]);

  // Sync bricks into Three.js
  useEffect(() => {
    engineRef.current?.setBricks(bricks, false);
  }, [bricks]);

  // Sync builder tool/selection state into Three.js
  useEffect(() => {
    engineRef.current?.setBuilderState({
      tool,
      partId: selectedPartId,
      colorId: selectedColorId,
      rotation,
      canPlaceCurrentPart: canPlaceSelected,
    });
  }, [tool, selectedPartId, selectedColorId, rotation, canPlaceSelected]);

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    setBricks(history[nextIdx]);
  }, [history, historyIndex]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    setBricks(history[nextIdx]);
  }, [history, historyIndex]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        setRotation((r) => ((r + 1) % 4) as 0 | 1 | 2 | 3);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === '1') {
        setTool('place');
      } else if (e.key === '2') {
        setTool('paint');
      } else if (e.key === '3') {
        setTool('eyedropper');
      } else if (e.key === '4') {
        setTool('delete');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const handleSave = () => {
    const now = new Date().toISOString();
    const id = mocId ?? `moc-${Date.now()}`;
    const trimmedName = mocName.trim() || 'Creație MOC fără nume';
    const saved: SavedMOC = {
      id,
      name: trimmedName,
      description: `${bricks.length} piese construite pe placă ${baseplateSize}×${baseplateSize}`,
      createdAt: now,
      updatedAt: now,
      baseplateSize,
      bricks,
    };
    setMocId(id);
    onSaveMOC(saved);
  };

  const filteredCatalog = useMemo(() => {
    return BRICK_CATALOG.filter(
      (b) => activeCategory === 'Toate' || b.category === activeCategory
    );
  }, [activeCategory]);

  // Helper: does user own ANY brick in this color?
  const colorHasOwnedParts = useCallback(
    (colorId: number) => {
      for (const b of BRICK_CATALOG) {
        if (getRemainingStock(b.partId, colorId) > 0) return true;
      }
      return false;
    },
    [getRemainingStock]
  );

  return (
    <div className="workspace">
      {/* Left Dock: Mode Switch, Color Swatches & Brick Palette */}
      <aside className="sidebar-left">
        <div className="panel-section">
          <div className="section-label">Sursă Piese Construcție</div>
          <div className="mode-switch">
            <button
              id="mode-owned-only"
              type="button"
              className={`mode-switch-btn owned-mode ${
                inventoryMode === 'owned' ? 'active' : ''
              }`}
              onClick={() => setInventoryMode('owned')}
            >
              Doar piesele mele
            </button>
            <button
              id="mode-all-pieces"
              type="button"
              className={`mode-switch-btn ${
                inventoryMode === 'all' ? 'active' : ''
              }`}
              onClick={() => setInventoryMode('all')}
            >
              Toate piesele
            </button>
          </div>
          <p style={{ margin: '8px 0 0 0', fontSize: 12, color: 'var(--text-muted)' }}>
            {inventoryMode === 'owned'
              ? 'Poți folosi strict piesele disponibile în Depozitul tău.'
              : 'Mod liber: folosește orice piesă LEGO. Piesele lipsă sunt calculate automat.'}
          </p>
        </div>

        <div className="panel-section">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <span className="section-label" style={{ margin: 0 }}>
              Culoare LEGO
            </span>
            <span style={{ fontSize: 12, fontWeight: 600 }}>
              {getColor(selectedColorId).roName}
            </span>
          </div>
          <div className="color-grid">
            {LEGO_COLORS.map((c) => {
              const hasStock = colorHasOwnedParts(c.id);
              const unavailable = inventoryMode === 'owned' && !hasStock;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`color-swatch ${
                    selectedColorId === c.id ? 'selected' : ''
                  } ${unavailable ? 'unavailable' : ''}`}
                  style={{ background: c.hex }}
                  title={`${c.roName} (${c.name})`}
                  onClick={() => setSelectedColorId(c.id)}
                />
              );
            })}
          </div>
        </div>

        <div className="panel-scroll">
          <div className="section-label">Piese ({filteredCatalog.length})</div>
          <div className="category-pills">
            {CATEGORIES.map((cat) => {
              const label =
                cat === 'Caramizi'
                  ? 'Cărămizi'
                  : cat === 'Placi'
                  ? 'Plăci'
                  : cat;
              return (
                <button
                  key={cat}
                  type="button"
                  className={`cat-pill ${activeCategory === cat ? 'active' : ''}`}
                  onClick={() => setActiveCategory(cat)}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="brick-grid">
            {filteredCatalog.map((brick) => {
              const remaining = getRemainingStock(brick.partId, selectedColorId);
              const outOfStock = inventoryMode === 'owned' && remaining <= 0;
              return (
                <button
                  key={brick.partId}
                  id={`palette-brick-${brick.partId}`}
                  type="button"
                  className={`brick-card ${
                    selectedPartId === brick.partId ? 'selected' : ''
                  } ${outOfStock ? 'out-of-stock' : ''}`}
                  onClick={() => {
                    setSelectedPartId(brick.partId);
                    setTool('place');
                  }}
                >
                  <div className="brick-card-top">
                    <span className="brick-part-id">#{brick.partId}</span>
                    {inventoryMode === 'owned' ? (
                      <span
                        className={`brick-stock-badge ${
                          remaining <= 0 ? 'zero' : ''
                        }`}
                      >
                        ×{Math.max(0, remaining)}
                      </span>
                    ) : (
                      <span className="brick-part-id">
                        {remaining > 0 ? `stoc ${remaining}` : '∞'}
                      </span>
                    )}
                  </div>
                  <div className="brick-card-name">{brick.roName}</div>
                  <div className="brick-card-dims">
                    {brick.width}×{brick.depth} · {brick.heightPlates === 1 ? 'placă' : 'cărămidă'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Center: Interactive 3D Building Canvas */}
      <main className="viewport-stage">
        <div ref={canvasHostRef} className="viewport-canvas-host" />

        {/* Top Floating Studio Toolbar */}
        <div className="viewport-overlay-top">
          <div className="toolbar-pill">
            <button
              id="tool-place"
              type="button"
              className={`btn btn-sm ${tool === 'place' ? 'btn-active' : ''}`}
              onClick={() => setTool('place')}
              title="Plasează piesă (1)"
            >
              <Hammer size={14} />
              <span>Plasează</span>
            </button>
            <button
              id="tool-paint"
              type="button"
              className={`btn btn-sm ${tool === 'paint' ? 'btn-active' : ''}`}
              onClick={() => setTool('paint')}
              title="Colorează piesă (2)"
            >
              <Paintbrush size={14} />
              <span>Colorează</span>
            </button>
            <button
              id="tool-eyedropper"
              type="button"
              className={`btn btn-sm ${tool === 'eyedropper' ? 'btn-active' : ''}`}
              onClick={() => setTool('eyedropper')}
              title="Pipetă (3)"
            >
              <Pipette size={14} />
            </button>
            <button
              id="tool-delete"
              type="button"
              className={`btn btn-sm ${tool === 'delete' ? 'btn-active' : ''}`}
              onClick={() => setTool('delete')}
              title="Șterge piesă (4)"
            >
              <Eraser size={14} />
              <span>Șterge</span>
            </button>

            <span className="toolbar-divider" />

            <button
              id="btn-rotate-brick"
              type="button"
              className="btn btn-sm"
              onClick={() => setRotation((r) => ((r + 1) % 4) as 0 | 1 | 2 | 3)}
              title="Rotește piesa 90° (tasta R)"
            >
              <RotateCw size={14} />
              <span>{rotation * 90}°</span>
            </button>
            <button
              type="button"
              className="btn btn-sm btn-icon"
              onClick={handleUndo}
              disabled={historyIndex <= 0}
              title="Anulează (Ctrl+Z)"
            >
              <Undo2 size={14} />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-icon"
              onClick={handleRedo}
              disabled={historyIndex >= history.length - 1}
              title="Refă (Ctrl+Y)"
            >
              <Redo2 size={14} />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-icon"
              onClick={() => engineRef.current?.resetCamera()}
              title="Resetează camera"
            >
              <RotateCcw size={14} />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-icon"
              onClick={() => {
                if (bricks.length === 0) return;
                if (window.confirm('Golești placa de construcție?')) {
                  commitBricks([]);
                }
              }}
              title="Golește scena"
            >
              <Trash2 size={14} />
            </button>
          </div>

          {/* Right Save MOC Box */}
          <div className="toolbar-pill" style={{ gap: 6, padding: '5px 7px' }}>
            <input
              id="input-moc-name"
              type="text"
              className="input-field"
              style={{ width: 132, padding: '5px 8px' }}
              value={mocName}
              onChange={(e) => setMocName(e.target.value)}
              placeholder="Nume creație MOC..."
            />
            <select
              className="input-field"
              style={{ width: 76, padding: '5px 6px' }}
              value={baseplateSize}
              onChange={(e) => setBaseplateSize(Number(e.target.value))}
              title="Dimensiune placă de bază"
            >
              <option value={16}>16×16</option>
              <option value={24}>24×24</option>
            </select>
            <button
              id="btn-save-moc"
              type="button"
              className="btn btn-sm btn-primary"
              onClick={handleSave}
            >
              <Save size={14} />
              <span>Salvează</span>
            </button>
          </div>
        </div>

        {/* Bottom Status Bar: Owned vs Missing Parts */}
        <div className="viewport-overlay-bottom">
          <div className="floating-card" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: 13 }}>
              {bricks.length} {bricks.length === 1 ? 'piesă plasată' : 'piese plasate'}
            </span>
            {totalMissingCount === 0 ? (
              <span className="badge badge-green">
                <CheckCircle2 size={13} /> 100% din piesele tale
              </span>
            ) : (
              <button
                type="button"
                className="badge badge-red"
                style={{ border: 'none', cursor: 'pointer' }}
                onClick={() => setShowMissingDrawer((v) => !v)}
              >
                <AlertTriangle size={13} /> {totalMissingCount} piese lipsă (vezi lista)
              </button>
            )}
          </div>

          <div className="floating-card" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Click stânga: {tool === 'place' ? 'Plasează' : tool === 'delete' ? 'Șterge' : tool === 'paint' ? 'Colorează' : 'Pipetă'} · <strong>R</strong>: Rotește · Drag: Orbit
          </div>
        </div>

        {/* Optional Missing Parts Floating Drawer */}
        {showMissingDrawer && missingParts.length > 0 && (
          <div
            className="floating-card"
            style={{
              position: 'absolute',
              bottom: 68,
              left: 16,
              width: 310,
              maxHeight: 280,
              overflowY: 'auto',
              zIndex: 10,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
              }}
            >
              <span className="section-label" style={{ margin: 0 }}>
                Piese necesare pentru cumpărare
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowMissingDrawer(false)}
              >
                Închide
              </button>
            </div>
            <div className="bom-list">
              {missingParts.map((item) => {
                const def = getBrickDef(item.partId);
                const col = getColor(item.colorId);
                return (
                  <div key={`${item.partId}:${item.colorId}`} className="bom-row">
                    <div className="bom-left">
                      <span className="color-dot" style={{ background: col.hex }} />
                      <span>
                        {def.roName} · {col.roName}
                      </span>
                    </div>
                    <span className="bom-qty" style={{ color: 'var(--lego-red)' }}>
                      lipsă ×{item.missing}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
