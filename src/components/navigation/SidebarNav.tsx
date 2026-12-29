import React from 'react';
import {
  Briefcase,
  Calendar,
  Compass,
  Grid3X3,
  MapPin,
  Plus,
  Settings,
  Share2,
  Sparkles,
  Sun,
  Target,
  Users,
} from 'lucide-react';
import type { AppTab } from '../../types/island';

export interface SidebarNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenQuickAdd: () => void;
  onOpenShare: () => void;
  onOpenSettings: () => void;
  onOpenYearPreview: () => void;
  profileName: string;
}

const WORKBENCH_TABS: ReadonlySet<AppTab> = new Set([
  'academic',
  'banking',
  'research',
  'career',
  'routine',
  'notes',
]);

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenQuickAdd,
  onOpenShare,
  onOpenSettings,
  onOpenYearPreview,
  profileName,
}) => {
  const isWorkbenchActive = WORKBENCH_TABS.has(activeTab);

  const navItems: Array<{
    id: AppTab;
    label: string;
    icon: React.ReactNode;
    active: boolean;
  }> = [
    { id: 'today', label: 'Today', icon: <Sun size={18} />, active: activeTab === 'today' },
    { id: 'cal', label: 'Calendar', icon: <Calendar size={18} />, active: activeTab === 'cal' },
    { id: 'goals', label: 'Goals', icon: <Target size={18} />, active: activeTab === 'goals' },
    { id: 'isle', label: 'My Island', icon: <MapPin size={18} />, active: activeTab === 'isle' },
    { id: 'pals', label: 'Friends', icon: <Users size={18} />, active: activeTab === 'pals' },
    { id: 'year', label: 'My 2027', icon: <Grid3X3 size={18} />, active: activeTab === 'year' },
    {
      id: 'academic',
      label: 'My Workbench',
      icon: <Briefcase size={18} />,
      active: isWorkbenchActive,
    },
  ];

  return (
    <nav className="side" aria-label="Primary navigation">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '6px 8px 10px',
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 12,
            background: 'linear-gradient(135deg, var(--gold), var(--hot))',
            color: '#0b1220',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            fontWeight: 800,
          }}
          aria-hidden="true"
        >
          <Sparkles size={18} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16 }}>
            Tiny Island
          </div>
          <div className="xs mut" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {profileName}'s 2027
          </div>
        </div>
      </div>

      <button
        type="button"
        className="btn"
        onClick={onOpenQuickAdd}
        style={{ width: '100%', marginBottom: 8 }}
      >
        <Plus size={17} />
        Quick add
      </button>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            aria-current={item.active ? 'page' : undefined}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 11,
              width: '100%',
              padding: '10px 14px',
              borderRadius: 16,
              fontWeight: item.active ? 700 : 500,
              fontSize: 14,
              textAlign: 'left',
              background: item.active
                ? 'color-mix(in srgb, var(--acc) 18%, transparent)'
                : 'transparent',
              color: item.active ? 'var(--acc)' : 'var(--ink)',
              border: item.active
                ? '1px solid color-mix(in srgb, var(--acc) 36%, transparent)'
                : '1px solid transparent',
              transition: 'background-color 0.18s ease, color 0.18s ease',
            }}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      <div
        style={{
          marginTop: 'auto',
          paddingTop: 14,
          borderTop: '1px solid var(--line)',
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
        }}
      >
        <button
          type="button"
          onClick={onOpenShare}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '9px 12px',
            borderRadius: 14,
            fontSize: 13,
            color: 'var(--mut)',
          }}
        >
          <Share2 size={16} />
          <span>Share my day</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '9px 12px',
            borderRadius: 14,
            fontSize: 13,
            color: 'var(--mut)',
          }}
        >
          <Settings size={16} />
          <span>Settings</span>
        </button>

        <button
          type="button"
          onClick={onOpenYearPreview}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '9px 12px',
            borderRadius: 14,
            fontSize: 13,
            color: 'var(--mut)',
          }}
        >
          <Compass size={16} />
          <span>See the whole year</span>
        </button>
      </div>
    </nav>
  );
};
