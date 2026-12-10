import React, { useMemo, useState } from 'react';
import {
  Box,
  Eye,
  Hammer,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  BRICK_CATALOG,
  getBrickDef,
  getColor,
  LEGO_COLORS,
  partKey,
} from '../data/legoCatalog';
import { findBuiltinSet } from '../data/setsDatabase';
import type {
  LegoSet,
  LoosePartRecord,
  OwnedSetRecord,
  SavedMOC,
} from '../types/lego';

interface StorageViewProps {
  ownedSets: OwnedSetRecord[];
  looseParts: LoosePartRecord[];
  ownedInventoryMap: Map<string, number>;
  mocs: SavedMOC[];
  onViewSet3D: (set: LegoSet) => void;
  onRemoveOwnedSet: (code: string) => void;
  onUpdateLoosePart: (partId: string, colorId: number, delta: number) => void;
  onLoadMOCInStudio: (moc: SavedMOC) => void;
  onDeleteMOC: (id: string) => void;
}

export const StorageView: React.FC<StorageViewProps> = ({
  ownedSets,
  looseParts,
  ownedInventoryMap,
  mocs,
  onViewSet3D,
  onRemoveOwnedSet,
  onUpdateLoosePart,
  onLoadMOCInStudio,
  onDeleteMOC,
}) => {
  const [subTab, setSubTab] = useState<'sets' | 'parts' | 'mocs'>('sets');
  const [partFilter, setPartFilter] = useState('');
  const [colorFilter, setColorFilter] = useState<number | 'all'>('all');

  // Add loose part form state
  const [newPartId, setNewPartId] = useState('3001');
  const [newColorId, setNewColorId] = useState(4);
  const [newQty, setNewQty] = useState(10);

  const looseMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const lp of looseParts) m.set(lp.key, lp.quantity);
    return m;
  }, [looseParts]);

  const inventoryRows = useMemo(() => {
    const rows: Array<{
      key: string;
      partId: string;
      colorId: number;
      totalQty: number;
      looseQty: number;
      fromSetsQty: number;
    }> = [];

    ownedInventoryMap.forEach((totalQty, key) => {
      if (totalQty <= 0) return;
      const [partId, colorStr] = key.split(':');
      const colorId = Number(colorStr);
      const looseQty = looseMap.get(key) ?? 0;
      const fromSetsQty = Math.max(0, totalQty - looseQty);

      if (colorFilter !== 'all' && colorId !== colorFilter) return;

      const def = getBrickDef(partId);
      const col = getColor(colorId);
      if (partFilter.trim()) {
        const q = partFilter.toLowerCase();
        const matches =
          def.roName.toLowerCase().includes(q) ||
          def.name.toLowerCase().includes(q) ||
          def.partId.includes(q) ||
          col.roName.toLowerCase().includes(q);
        if (!matches) return;
      }

      rows.push({ key, partId, colorId, totalQty, looseQty, fromSetsQty });
    });

    return rows.sort((a, b) => b.totalQty - a.totalQty);
  }, [ownedInventoryMap, looseMap, colorFilter, partFilter]);

  const handleAddLooseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newQty <= 0) return;
    onUpdateLoosePart(newPartId, newColorId, newQty);
  };

  return (
    <div className="storage-container">
      <div className="storage-inner">
        <div className="storage-header">
          <div>
            <h1 className="page-title">Depozit &amp; Colecție LEGO</h1>
            <p className="page-subtitle">
              Gestionează seturile tale, piesele libere și creațiile MOC salvate. Toate piesele sunt disponibile automat în Studio 3D.
            </p>
          </div>

          <div className="subtabs">
            <button
              id="storage-tab-sets"
              type="button"
              className={`subtab ${subTab === 'sets' ? 'active' : ''}`}
              onClick={() => setSubTab('sets')}
            >
              Seturile Mele ({ownedSets.length})
            </button>
            <button
              id="storage-tab-parts"
              type="button"
              className={`subtab ${subTab === 'parts' ? 'active' : ''}`}
              onClick={() => setSubTab('parts')}
            >
              Inventar Piese ({inventoryRows.length})
            </button>
            <button
              id="storage-tab-mocs"
              type="button"
              className={`subtab ${subTab === 'mocs' ? 'active' : ''}`}
              onClick={() => setSubTab('mocs')}
            >
              Creații MOC ({mocs.length})
            </button>
          </div>
        </div>

        {/* SUB-TAB 1: OWNED SETS */}
        {subTab === 'sets' && (
          <>
            {ownedSets.length === 0 ? (
              <div className="storage-card" style={{ alignItems: 'center', padding: 40, textAlign: 'center' }}>
                <Box size={32} color="var(--text-muted)" />
                <strong>Nu ai încă seturi în colecție</strong>
                <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                  Mergi în Explorator Seturi, introdu codul LEGO al unui set și apasă „Adaugă în Depozitul Meu”.
                </span>
              </div>
            ) : (
              <div className="cards-grid">
                {ownedSets.map((record) => {
                  const setObj = record.customSet ?? findBuiltinSet(record.code);
                  if (!setObj) return null;
                  return (
                    <div key={record.code} className="storage-card">
                      <div className="storage-card-head">
                        <div>
                          <span
                            className="set-code-badge"
                            style={{
                              background: 'var(--lego-red)',
                              color: '#fff',
                              borderColor: 'var(--lego-red)',
                            }}
                          >
                            #{setObj.code}
                          </span>
                          <h3 className="storage-card-title" style={{ marginTop: 8 }}>
                            {setObj.name}
                          </h3>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {setObj.theme} · {setObj.year}
                          </div>
                        </div>
                        <span className="badge badge-green">×{record.quantity}</span>
                      </div>

                      <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        Contribuie cu <strong>{setObj.bricks.length * record.quantity}</strong> piese 3D în inventarul tău de construcție.
                      </div>

                      <div className="storage-card-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-dark"
                          style={{ flex: 1 }}
                          onClick={() => onViewSet3D(setObj)}
                        >
                          <Eye size={14} />
                          <span>Vezi în 3D</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => onRemoveOwnedSet(record.code)}
                          title="Elimină setul din colecție"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* SUB-TAB 2: PARTS INVENTORY */}
        {subTab === 'parts' && (
          <div>
            {/* Quick Add Loose Parts Bar */}
            <form
              onSubmit={handleAddLooseSubmit}
              className="storage-card"
              style={{
                marginBottom: 18,
                flexDirection: 'row',
                alignItems: 'flex-end',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div style={{ flex: '1 1 190px' }}>
                <label className="section-label" style={{ display: 'block' }}>
                  Adaugă piese libere în Depozit
                </label>
                <select
                  className="input-field"
                  value={newPartId}
                  onChange={(e) => setNewPartId(e.target.value)}
                >
                  {BRICK_CATALOG.map((b) => (
                    <option key={b.partId} value={b.partId}>
                      #{b.partId} — {b.roName}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ flex: '1 1 170px' }}>
                <label className="section-label" style={{ display: 'block' }}>
                  Culoare
                </label>
                <select
                  className="input-field"
                  value={newColorId}
                  onChange={(e) => setNewColorId(Number(e.target.value))}
                >
                  {LEGO_COLORS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.roName} ({c.name})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ width: 95 }}>
                <label className="section-label" style={{ display: 'block' }}>
                  Cantitate
                </label>
                <input
                  type="number"
                  min={1}
                  max={999}
                  className="input-field input-mono"
                  value={newQty}
                  onChange={(e) => setNewQty(Number(e.target.value))}
                />
              </div>

              <button type="submit" className="btn btn-primary">
                <Plus size={15} />
                <span>Adaugă în Stoc</span>
              </button>
            </form>

            {/* Filter Toolbar */}
            <div className="inventory-toolbar">
              <input
                type="text"
                className="input-field"
                style={{ maxWidth: 300 }}
                placeholder="Filtrează după nume, cod piesă sau culoare..."
                value={partFilter}
                onChange={(e) => setPartFilter(e.target.value)}
              />
              <select
                className="input-field"
                style={{ maxWidth: 220 }}
                value={colorFilter}
                onChange={(e) =>
                  setColorFilter(
                    e.target.value === 'all' ? 'all' : Number(e.target.value)
                  )
                }
              >
                <option value="all">Toate culorile</option>
                {LEGO_COLORS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.roName}
                  </option>
                ))}
              </select>
            </div>

            <div className="inventory-table-wrap">
              <table className="inventory-table">
                <thead>
                  <tr>
                    <th>Piesă</th>
                    <th>Culoare</th>
                    <th>Din Seturi</th>
                    <th>Piese Libere</th>
                    <th>Total Disponibil</th>
                  </tr>
                </thead>
                <tbody>
                  {inventoryRows.map((row) => {
                    const def = getBrickDef(row.partId);
                    const col = getColor(row.colorId);
                    return (
                      <tr key={row.key}>
                        <td>
                          <strong>{def.roName}</strong>{' '}
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
                            #{def.partId}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span className="color-dot" style={{ background: col.hex }} />
                            <span>{col.roName}</span>
                          </div>
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)' }}>{row.fromSetsQty}</td>
                        <td>
                          <div className="qty-stepper">
                            <button
                              type="button"
                              className="qty-btn"
                              onClick={() => onUpdateLoosePart(row.partId, row.colorId, -1)}
                              disabled={row.looseQty <= 0}
                            >
                              −
                            </button>
                            <span style={{ fontFamily: 'var(--font-mono)', minWidth: 26, textAlign: 'center' }}>
                              {row.looseQty}
                            </span>
                            <button
                              type="button"
                              className="qty-btn"
                              onClick={() => onUpdateLoosePart(row.partId, row.colorId, 1)}
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td>
                          <span className="badge badge-green" style={{ fontFamily: 'var(--font-mono)' }}>
                            ×{row.totalQty}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUB-TAB 3: SAVED MOCS */}
        {subTab === 'mocs' && (
          <>
            {mocs.length === 0 ? (
              <div className="storage-card" style={{ alignItems: 'center', padding: 40, textAlign: 'center' }}>
                <Hammer size={32} color="var(--text-muted)" />
                <strong>Nu ai salvat încă nicio creație MOC</strong>
                <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                  Deschide Studio 3D, construiește ceva cu piesele tale (sau din catalogul complet) și apasă „Salvează MOC”.
                </span>
              </div>
            ) : (
              <div className="cards-grid">
                {mocs.map((moc) => {
                  // Check if user owns all parts for this MOC
                  const counts = new Map<string, number>();
                  for (const b of moc.bricks) {
                    const k = partKey(b.partId, b.colorId);
                    counts.set(k, (counts.get(k) ?? 0) + 1);
                  }
                  let missing = 0;
                  counts.forEach((qty, k) => {
                    const owned = ownedInventoryMap.get(k) ?? 0;
                    if (qty > owned) missing += qty - owned;
                  });

                  return (
                    <div key={moc.id} className="storage-card">
                      <div className="storage-card-head">
                        <div>
                          <h3 className="storage-card-title">{moc.name}</h3>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {moc.bricks.length} piese · Placă {moc.baseplateSize}×{moc.baseplateSize}
                          </div>
                        </div>
                        {missing === 0 ? (
                          <span className="badge badge-green">Construibil 100%</span>
                        ) : (
                          <span className="badge badge-red">Lipsă {missing} piese</span>
                        )}
                      </div>

                      <div className="storage-card-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-dark"
                          style={{ flex: 1 }}
                          onClick={() => onLoadMOCInStudio(moc)}
                        >
                          <Hammer size={14} />
                          <span>Deschide în Studio 3D</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => onDeleteMOC(moc.id)}
                          title="Șterge creația"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
