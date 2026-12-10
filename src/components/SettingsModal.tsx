import React, { useRef, useState } from 'react';
import { Download, KeyRound, RefreshCw, Upload, X } from 'lucide-react';
import type { DatabaseSnapshot } from '../db/storageDb';
import type { AppSettings } from '../types/lego';

interface SettingsModalProps {
  settings: AppSettings;
  snapshot: DatabaseSnapshot;
  onSaveSettings: (settings: AppSettings) => void;
  onImportSnapshot: (snapshot: DatabaseSnapshot) => void;
  onResetDemo: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  snapshot,
  onSaveSettings,
  onImportSnapshot,
  onResetDemo,
  onClose,
}) => {
  const [apiKey, setApiKey] = useState(settings.rebrickableApiKey);
  const [baseplate, setBaseplate] = useState(settings.defaultBaseplateSize);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      rebrickableApiKey: apiKey.trim(),
      defaultBaseplateSize: baseplate,
    });
    onClose();
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `brickvault-3d-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as DatabaseSnapshot;
      if (!Array.isArray(parsed.ownedSets) || !Array.isArray(parsed.looseParts)) {
        throw new Error('Fișierul JSON nu are structura BrickVault 3D.');
      }
      onImportSnapshot(parsed);
      onClose();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Eroare la importul JSON.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Baza de Date &amp; Integrare LEGO</h2>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onClose}
            aria-label="Închide"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSave}>
          <div className="modal-body">
            <div>
              <div className="section-label">Arhitectură Bază de Date Locală</div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                Colecția ta de seturi, inventarul de piese și creațiile 3D (MOC) sunt salvate automat și persistent în{' '}
                <strong>IndexedDB</strong> direct în browser, cu export/import JSON.
              </p>
              <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                <span className="badge badge-neutral">
                  {snapshot.ownedSets.length} seturi salvate
                </span>
                <span className="badge badge-neutral">
                  {snapshot.looseParts.length} tipuri piese libere
                </span>
                <span className="badge badge-neutral">
                  {snapshot.mocs.length} creații MOC
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="input-rebrickable-key"
                className="section-label"
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <KeyRound size={13} />
                Rebrickable API Key (Opțional — 20.000+ seturi oficiale)
              </label>
              <input
                id="input-rebrickable-key"
                type="password"
                className="input-field input-mono"
                placeholder="Introdu cheia API de pe rebrickable.com/api/"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
              <p style={{ margin: '6px 0 0 0', fontSize: 12, color: 'var(--text-muted)' }}>
                Fără cheie API ai acces instant la catalogul 3D integrat (8 seturi emblematice). Cu o cheie gratuită Rebrickable poți căuta orice cod LEGO oficial.
              </p>
            </div>

            <div>
              <label htmlFor="select-baseplate" className="section-label" style={{ display: 'block' }}>
                Dimensiune Placă de Bază (Studio 3D)
              </label>
              <select
                id="select-baseplate"
                className="input-field"
                value={baseplate}
                onChange={(e) => setBaseplate(Number(e.target.value))}
              >
                <option value={16}>16 × 16 studs (Compact &amp; Rapid)</option>
                <option value={24}>24 × 24 studs (Spațiu Mare MOC)</option>
              </select>
            </div>

            <div>
              <div className="section-label">Backup &amp; Restaurare</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn" onClick={handleExportJson}>
                  <Download size={14} />
                  <span>Exportă JSON</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} />
                  <span>Importă JSON</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  style={{ display: 'none' }}
                  onChange={handleImportFile}
                />
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    if (window.confirm('Resetezi colecția la datele inițiale de demonstrație?')) {
                      onResetDemo();
                      onClose();
                    }
                  }}
                >
                  <RefreshCw size={14} />
                  <span>Resetează Demo</span>
                </button>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              Anulează
            </button>
            <button type="submit" className="btn btn-primary">
              Salvează Setările
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
