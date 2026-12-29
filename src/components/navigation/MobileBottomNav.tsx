import React, { useState } from 'react';
import {
  Briefcase,
  Calendar,
  Compass,
  Grid3X3,
  MapPin,
  MoreHorizontal,
  Plus,
  Settings,
  Share2,
  Sun,
  Target,
  Users,
  X,
} from 'lucide-react';
import type { AppTab } from '../../types/island';

export interface MobileBottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenQuickAdd: () => void;
  onOpenShare: () => void;
  onOpenSettings: () => void;
  onOpenYearPreview: () => void;
}

const WORKBENCH_TABS: ReadonlySet<AppTab> = new Set([
  'academic',
  'banking',
  'research',
  'career',
  'routine',
  'notes',
]);

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenQuickAdd,
  onOpenShare,
  onOpenSettings,
  onOpenYearPreview,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const isWorkbenchActive = WORKBENCH_TABS.has(activeTab);
  const isMoreTabActive = activeTab === 'goals' || activeTab === 'pals' || activeTab === 'year';

  const primaryTabs: Array<{
    id: AppTab;
    label: string;
    icon: React.ReactNode;
    active: boolean;
  }> = [
    { id: 'today', label: 'Today', icon: <Sun size={18} />, active: activeTab === 'today' },
    { id: 'cal', label: 'Calendar', icon: <Calendar size={18} />, active: activeTab === 'cal' },
    { id: 'academic', label: 'Workbench', icon: <Briefcase size={18} />, active: isWorkbenchActive },
    { id: 'isle', label: 'Island', icon: <MapPin size={18} />, active: activeTab === 'isle' },
  ];

  const handleNav = (tab: AppTab) => {
    setMoreOpen(false);
    onSelectTab(tab);
  };

  return (
    <>
      <nav className="tabs" aria-label="Mobile navigation">
        {primaryTabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleNav(item.id)}
            aria-current={item.active ? 'page' : undefined}
            style={{
              flex: 1,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              padding: '7px 4px',
              borderRadius: 999,
              fontSize: 11,
              fontWeight: item.active ? 700 : 500,
              background: item.active
                ? 'color-mix(in srgb, var(--acc) 20%, transparent)'
                : 'transparent',
              color: item.active ? 'var(--acc)' : 'var(--mut)',
            }}
          >
            {item.icon}
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
              {item.label}
            </span>
          </button>
        ))}

        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          aria-label="More destinations and actions"
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            padding: '7px 4px',
            borderRadius: 999,
            fontSize: 11,
            fontWeight: moreOpen || isMoreTabActive ? 700 : 500,
            background:
              moreOpen || isMoreTabActive
                ? 'color-mix(in srgb, var(--acc) 20%, transparent)'
                : 'transparent',
            color: moreOpen || isMoreTabActive ? 'var(--acc)' : 'var(--mut)',
          }}
        >
          <MoreHorizontal size={18} />
          <span>More</span>
        </button>
      </nav>

      {moreOpen && (
        <div
          className="modal-backdrop"
          style={{ alignItems: 'flex-end', padding: 12 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div
            className="modal-card"
            style={{
              width: 'min(480px, 100%)',
              marginBottom: 72,
              padding: 18,
              borderRadius: 24,
            }}
            role="dialog"
            aria-label="More destinations"
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <h3 style={{ fontSize: 18 }}>More</h3>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                style={{ minWidth: 34, minHeight: 34, padding: 0, borderRadius: 999 }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              <button
                type="button"
                className="btn"
                style={{ gridColumn: 'span 2' }}
                onClick={() => {
                  setMoreOpen(false);
                  onOpenQuickAdd();
                }}
              >
                <Plus size={16} />
                Quick add event
              </button>

              <button
                type="button"
                className="btn q"
                onClick={() => handleNav('goals')}
              >
                <Target size={16} />
                Goals
              </button>

              <button
                type="button"
                className="btn q"
                onClick={() => handleNav('pals')}
              >
                <Users size={16} />
                Friends
              </button>

              <button
                type="button"
                className="btn q"
                onClick={() => handleNav('year')}
              >
                <Grid3X3 size={16} />
                My 2027
              </button>

              <button
                type="button"
                className="btn q"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenShare();
                }}
              >
                <Share2 size={16} />
                Share day
              </button>

              <button
                type="button"
                className="btn q"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenSettings();
                }}
              >
                <Settings size={16} />
                Settings
              </button>

              <button
                type="button"
                className="btn q"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenYearPreview();
                }}
              >
                <Compass size={16} />
                Whole year
              </button>
            </div>

            <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
              <div className="xs mut" style={{ marginBottom: 8, fontWeight: 600 }}>
                WORKBENCH TRACKS
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {(
                  [
                    ['academic', 'Academic'],
                    ['banking', 'Banking'],
                    ['research', 'SQLiteVerify'],
                    ['career', 'Career'],
                    ['routine', 'Routine'],
                    ['notes', 'Journal & Notes'],
                  ] as Array<[AppTab, string]>
                ).map(([tabId, label]) => (
                  <button
                    key={tabId}
                    type="button"
                    className={`btn sm ${activeTab === tabId ? '' : 'q'}`}
                    onClick={() => handleNav(tabId)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
