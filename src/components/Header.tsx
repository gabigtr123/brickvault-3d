import React from 'react';
import {
  Box,
  Boxes,
  Cloud,
  CloudOff,
  Database,
  Download,
  Hammer,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { ActiveTab, SyncStatus } from '../types/lego';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  ownedSetCount: number;
  totalOwnedParts: number;
  onOpenSettings: () => void;
  canInstallPWA?: boolean;
  onInstallPWA?: () => void;
  syncStatus?: SyncStatus;
  userEmail?: string | null;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  ownedSetCount,
  totalOwnedParts,
  onOpenSettings,
  canInstallPWA,
  onInstallPWA,
  syncStatus = 'local',
  userEmail,
}) => {
  const renderSyncIcon = () => {
    if (syncStatus === 'syncing') return <RefreshCw size={15} className="spin-icon" />;
    if (syncStatus === 'synced') return <Cloud size={15} />;
    if (syncStatus === 'offline' || syncStatus === 'error') return <CloudOff size={15} />;
    return <Database size={15} />;
  };

  const syncLabel =
    syncStatus === 'synced'
      ? 'Cloud Sync'
      : syncStatus === 'syncing'
        ? 'Sincronizare...'
        : syncStatus === 'offline'
          ? 'Offline'
          : syncStatus === 'error'
            ? 'Eroare Sync'
            : 'Baza de Date';

  return (
    <header className="top-header">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className="brand-text">
          <span className="brand-title">BrickVault 3D</span>
          <span className="brand-sub">LEGO Studio &amp; Storage</span>
        </div>
      </div>

      <nav className="nav-tabs" aria-label="Navigare principală">
        <button
          id="nav-explorer"
          type="button"
          className={`nav-tab ${activeTab === 'explorer' ? 'active' : ''}`}
          onClick={() => onTabChange('explorer')}
        >
          <Search size={15} />
          <span>Explorator Seturi</span>
        </button>
        <button
          id="nav-studio"
          type="button"
          className={`nav-tab ${activeTab === 'studio' ? 'active' : ''}`}
          onClick={() => onTabChange('studio')}
        >
          <Hammer size={15} />
          <span>Studio 3D (MOC)</span>
        </button>
        <button
          id="nav-storage"
          type="button"
          className={`nav-tab ${activeTab === 'storage' ? 'active' : ''}`}
          onClick={() => onTabChange('storage')}
        >
          <Boxes size={15} />
          <span>Depozit &amp; Colecție</span>
        </button>
      </nav>

      <div className="header-right">
        <div className="stat-chip" title="Seturi și piese în depozitul tău">
          <Box size={14} />
          <strong>{ownedSetCount}</strong> {ownedSetCount === 1 ? 'set' : 'seturi'} ·{' '}
          <strong>{totalOwnedParts}</strong> {totalOwnedParts === 1 ? 'piesă' : 'piese'}
        </div>
        {canInstallPWA && onInstallPWA && (
          <button
            id="btn-install-pwa"
            type="button"
            className="btn btn-primary"
            onClick={onInstallPWA}
            title="Instalează BrickVault 3D ca aplicație (PWA)"
          >
            <Download size={15} />
            <span>Instalează App</span>
          </button>
        )}
        <button
          id="btn-open-settings"
          type="button"
          className="btn"
          onClick={onOpenSettings}
          title={
            userEmail
              ? `Conectat ca ${userEmail} — Baza de date, Cloud Sync & API`
              : 'Baza de date, Cloud Sync & API LEGO'
          }
        >
          {renderSyncIcon()}
          <span>{syncLabel}</span>
        </button>
      </div>
    </header>
  );
};
