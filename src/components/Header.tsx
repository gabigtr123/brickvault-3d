import React from 'react';
import {
  Box,
  Boxes,
  Database,
  Download,
  Hammer,
  Search,
} from 'lucide-react';
import type { ActiveTab } from '../types/lego';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  ownedSetCount: number;
  totalOwnedParts: number;
  onOpenSettings: () => void;
  canInstallPWA?: boolean;
  onInstallPWA?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  ownedSetCount,
  totalOwnedParts,
  onOpenSettings,
  canInstallPWA,
  onInstallPWA,
}) => {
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
          title="Baza de date, Backup & Rebrickable API"
        >
          <Database size={15} />
          <span>Baza de Date</span>
        </button>
      </div>
    </header>
  );
};
