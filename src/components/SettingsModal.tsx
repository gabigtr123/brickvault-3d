import React, { useRef, useState } from 'react';
import {
  Cloud,
  Download,
  Globe,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import type { DatabaseSnapshot } from '../db/storageDb';
import { getEffectiveApiBaseUrl } from '../services/brickApi';
import { getSupabaseClient, isSupabaseConfigured } from '../services/supabaseClient';
import type { AppSettings, SyncStatus } from '../types/lego';

interface SettingsModalProps {
  settings: AppSettings;
  snapshot: DatabaseSnapshot;
  userEmail: string | null;
  syncStatus: SyncStatus;
  onSyncNow: () => void;
  onSaveSettings: (settings: AppSettings) => void;
  onImportSnapshot: (snapshot: DatabaseSnapshot) => void;
  onResetDemo: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  snapshot,
  userEmail,
  syncStatus,
  onSyncNow,
  onSaveSettings,
  onImportSnapshot,
  onResetDemo,
  onClose,
}) => {
  const [apiKey, setApiKey] = useState(settings.rebrickableApiKey);
  const [apiBaseUrl, setApiBaseUrl] = useState(settings.apiBaseUrl ?? '');
  const [baseplate, setBaseplate] = useState(settings.defaultBaseplateSize);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Supabase Auth state
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const supabaseEnabled = isSupabaseConfigured();
  const effectiveApiUrl = getEffectiveApiBaseUrl(apiBaseUrl);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      rebrickableApiKey: apiKey.trim(),
      defaultBaseplateSize: baseplate,
      apiBaseUrl: apiBaseUrl.trim().replace(/\/+$/, ''),
    });
    onClose();
  };

  const handleSignInPassword = async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !authEmail.trim() || !authPassword) return;
    setAuthBusy(true);
    setAuthError(null);
    setAuthMessage(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: authEmail.trim(),
        password: authPassword,
      });
      if (error) throw error;
      setAuthMessage('Autentificat! Colecția se sincronizează automat.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Eroare la autentificare.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignUpPassword = async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !authEmail.trim() || authPassword.length < 6) {
      setAuthError('Introdu un email valid și o parolă de minim 6 caractere.');
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    setAuthMessage(null);
    try {
      const { error } = await supabase.auth.signUp({
        email: authEmail.trim(),
        password: authPassword,
      });
      if (error) throw error;
      setAuthMessage('Cont creat! Verifică emailul pentru confirmare (sau autentifică-te direct).');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Eroare la crearea contului.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSendMagicLink = async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !authEmail.trim()) {
      setAuthError('Introdu adresa de email pentru Magic Link.');
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    setAuthMessage(null);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: authEmail.trim(),
        options: { emailRedirectTo: window.location.href },
      });
      if (error) throw error;
      setAuthMessage('Link-ul magic a fost trimis pe email! Deschide-l pe telefon sau PC.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Eroare la trimiterea link-ului.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setAuthBusy(true);
    try {
      await supabase.auth.signOut();
      setAuthMessage('Deconectat. Datele locale rămân salvate în IndexedDB.');
    } finally {
      setAuthBusy(false);
    }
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
          <h2 className="modal-title">Baza de Date, Cloud Sync &amp; API LEGO</h2>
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
            {/* Local IndexedDB stats */}
            <div>
              <div className="section-label">Stocare Locală (Offline-First)</div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                Colecția ta de seturi, inventarul de piese și creațiile 3D (MOC) sunt salvate instant în{' '}
                <strong>IndexedDB</strong> direct în browser, funcționând 100% offline.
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

            {/* Supabase Cloud Sync Section */}
            <div
              style={{
                padding: 12,
                borderRadius: 10,
                border: '1px solid var(--border-subtle, #e2e0d8)',
                background: 'var(--bg-subtle, rgba(0,0,0,0.02))',
              }}
            >
              <div
                className="section-label"
                style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}
              >
                <Cloud size={14} />
                <span>Cont &amp; Sincronizare Telefon ↔ PC (Supabase)</span>
              </div>

              {!supabaseEnabled ? (
                <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
                  Sincronizarea cloud nu este configurată încă în acest build. Adaugă{' '}
                  <code>VITE_SUPABASE_URL</code> și <code>VITE_SUPABASE_ANON_KEY</code> în GitHub
                  Repository Variables și rulează <code>supabase/schema.sql</code> în proiectul tău
                  Supabase gratuit.
                </p>
              ) : userEmail ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 13 }}>
                    Conectat ca <strong>{userEmail}</strong>{' '}
                    <span className="badge badge-neutral" style={{ marginLeft: 6 }}>
                      {syncStatus === 'synced'
                        ? 'Sincronizat'
                        : syncStatus === 'syncing'
                          ? 'Se sincronizează...'
                          : syncStatus === 'offline'
                            ? 'Offline'
                            : 'Local'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn"
                      disabled={authBusy || syncStatus === 'syncing'}
                      onClick={onSyncNow}
                    >
                      <RefreshCw size={14} />
                      <span>Sincronizează acum</span>
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={authBusy}
                      onClick={handleSignOut}
                    >
                      <LogOut size={14} />
                      <span>Deconectare</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <input
                    type="email"
                    className="input-field"
                    placeholder="Email (ex: nume@exemplu.ro)"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                  />
                  <input
                    type="password"
                    className="input-field"
                    placeholder="Parolă (opțională dacă folosești Magic Link)"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={authBusy}
                      onClick={handleSignInPassword}
                    >
                      <span>Autentificare</span>
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={authBusy}
                      onClick={handleSignUpPassword}
                    >
                      <span>Creează Cont</span>
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={authBusy}
                      onClick={handleSendMagicLink}
                    >
                      <Mail size={14} />
                      <span>Magic Link</span>
                    </button>
                  </div>
                </div>
              )}

              {authMessage && (
                <p style={{ margin: '8px 0 0 0', fontSize: 12, color: '#16794c' }}>{authMessage}</p>
              )}
              {authError && (
                <p style={{ margin: '8px 0 0 0', fontSize: 12, color: '#c62828' }}>{authError}</p>
              )}
            </div>

            {/* Cloudflare Worker API URL */}
            <div>
              <label
                htmlFor="input-worker-url"
                className="section-label"
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <Globe size={13} />
                BrickVault API (Cloudflare Worker — LDraw OMR 1:1 + Parts Cache)
              </label>
              <input
                id="input-worker-url"
                type="url"
                className="input-field input-mono"
                placeholder="https://brickvault-api.<user>.workers.dev"
                value={apiBaseUrl}
                onChange={(e) => setApiBaseUrl(e.target.value)}
              />
              <p style={{ margin: '6px 0 0 0', fontSize: 12, color: 'var(--text-muted)' }}>
                {effectiveApiUrl
                  ? `Activ: ${effectiveApiUrl} — caută automat modele 3D 1:1 în LDraw OMR și încarcă piese externe cu cache.`
                  : 'Opțional: conectează Worker-ul din folderul worker/ pentru căutare automată LDraw OMR 1:1 și cache gratuit pe Cloudflare.'}
              </p>
            </div>

            {/* Rebrickable API Key */}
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
                Dacă ai setat cheia ca secret în Cloudflare Worker, poți lăsa acest câmp gol. Altfel,
                o poți introduce aici pentru căutare directă în Rebrickable.
              </p>
            </div>

            {/* Baseplate size */}
            <div>
              <label
                htmlFor="select-baseplate"
                className="section-label"
                style={{ display: 'block' }}
              >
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

            {/* Backup & Restore */}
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
                    if (
                      window.confirm('Resetezi colecția la datele inițiale de demonstrație?')
                    ) {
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
