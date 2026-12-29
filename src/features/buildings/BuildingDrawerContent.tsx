import React from 'react';
import { X } from 'lucide-react';
import { useIslandStore } from '../../state/useIslandStore';
import type { AppTab, BuildingId } from '../../types/island';
import { BUILDINGS_CATALOG } from '../../utils/xp';
import {
  CafeInterior,
  GymInterior,
  HomeInterior,
  LibraryInterior,
} from './BuildingInteriorsPart1';
import {
  FriendInterior,
  GoalInterior,
  MoneyInterior,
  SkyInterior,
} from './BuildingInteriorsPart2';

export interface BuildingDrawerContentProps {
  buildingId: BuildingId | null;
  friendId: string | null;
  onClose: () => void;
  onNavigateTab: (tab: AppTab) => void;
}

const BUILDING_EMOJI: Record<BuildingId, string> = {
  home: '🏡',
  library: '📚',
  gym: '🏋️',
  cafe: '☕',
  sky: '🔭',
  money: '🌿',
  goal: '🚨',
};

export const BuildingDrawerContent: React.FC<BuildingDrawerContentProps> = ({
  buildingId,
  friendId,
  onClose,
  onNavigateTab,
}) => {
  const friendName = useIslandStore((s) =>
    friendId ? s.friends.list.find((f) => f.id === friendId)?.name : undefined
  );

  const meta = buildingId ? BUILDINGS_CATALOG.find((b) => b.id === buildingId) : undefined;

  const title = friendId
    ? `⛵ ${friendName ?? 'Friend Island'}`
    : meta
      ? `${BUILDING_EMOJI[meta.id]} ${meta.name}`
      : 'Island Drawer';

  const subtitle = friendId
    ? 'Local horizon friend island'
    : meta?.subtitle ?? '';

  const handleNavigate = (tab: AppTab) => {
    onNavigateTab(tab);
    onClose();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 22 }}>{title}</h2>
          {subtitle && <p className="xs mut" style={{ marginTop: 2 }}>{subtitle}</p>}
        </div>
        <button
          type="button"
          className="chip"
          onClick={onClose}
          aria-label="Close building drawer"
          style={{ width: 38, height: 38, padding: 0, justifyContent: 'center', flexShrink: 0 }}
        >
          <X size={18} />
        </button>
      </div>

      {friendId ? (
        <FriendInterior friendId={friendId} onNavigateTab={handleNavigate} />
      ) : buildingId === 'home' ? (
        <HomeInterior />
      ) : buildingId === 'library' ? (
        <LibraryInterior />
      ) : buildingId === 'gym' ? (
        <GymInterior />
      ) : buildingId === 'cafe' ? (
        <CafeInterior />
      ) : buildingId === 'sky' ? (
        <SkyInterior onNavigateTab={handleNavigate} />
      ) : buildingId === 'money' ? (
        <MoneyInterior />
      ) : buildingId === 'goal' ? (
        <GoalInterior onNavigateTab={handleNavigate} />
      ) : null}
    </div>
  );
};
