import React, { useState } from 'react';
import { Award, Check, Eye, EyeOff, Hand, Lock, Sparkles } from 'lucide-react';
import { AvatarPreview } from '../../island/AvatarPreview';
import { PetSvg } from '../../island/fallbacks/PetSvg';
import { AVATAR_HAIR_STYLES } from '../../island/types';
import { audioEngine } from '../../services/audio';
import { useIslandStore } from '../../state/useIslandStore';
import type { BuildingId } from '../../types/island';
import { computeWarmth } from '../../utils/warmth';
import {
  BUILDINGS_CATALOG,
  EXTRAS_CATALOG,
  HATS_CATALOG,
  LEVELS,
  OUTFITS_CATALOG,
  PETS_CATALOG,
  TROPHIES_CATALOG,
  getLevelForXp,
  getNextLevel,
  isBuildingUnlocked,
  isClosetItemUnlocked,
} from '../../utils/xp';

export interface MyIslandViewProps {
  onOpenBuildingDrawer: (id: BuildingId) => void;
}

const SKIN_TONES = [
  { id: '#fae0cb', label: 'Porcelain' },
  { id: '#f2c1a0', label: 'Light' },
  { id: '#e8b999', label: 'Warm' },
  { id: '#cf9268', label: 'Caramel' },
  { id: '#a46944', label: 'Chestnut' },
  { id: '#6c422c', label: 'Espresso' },
];

const HAIR_COLORS = [
  { id: '#231b18', label: 'Jet' },
  { id: '#4b3224', label: 'Espresso' },
  { id: '#7d4d2f', label: 'Chestnut' },
  { id: '#c68a46', label: 'Honey' },
  { id: '#d8c28a', label: 'Blonde' },
  { id: '#9e3e36', label: 'Auburn' },
  { id: '#6e7b8b', label: 'Silver' },
];

const OUTFIT_COLORS = [
  '#5b83c9',
  '#e8604c',
  '#4fc1b2',
  '#ffd15c',
  '#b9a2ff',
  '#ff7eb6',
  '#33415c',
  '#5be0a5',
];

const FACE_OPTIONS = [
  { id: 'smile', label: 'Smile' },
  { id: 'wink', label: 'Wink' },
  { id: 'grin', label: 'Grin' },
  { id: 'calm', label: 'Calm' },
];

const BEARD_OPTIONS = [
  { id: 'none', label: 'Clean' },
  { id: 'stubble', label: 'Stubble' },
  { id: 'mustache', label: 'Mustache' },
  { id: 'goatee', label: 'Goatee' },
  { id: 'full', label: 'Full beard' },
];

const BUILDING_ICONS: Record<BuildingId, string> = {
  home: '🏡',
  library: '📚',
  gym: '🏋️',
  cafe: '☕',
  sky: '🔭',
  money: '🌿',
  goal: '🚨',
};

export const MyIslandView: React.FC<MyIslandViewProps> = ({ onOpenBuildingDrawer }) => {
  const store = useIslandStore();
  const {
    progression,
    today,
    habits,
    avatarAndPet,
    settings,
    updateAvatarAndPet,
    updateSettings,
  } = store;

  const [waving, setWaving] = useState(false);
  const [closetTab, setClosetTab] = useState<'look' | 'outfits' | 'hats' | 'extras'>('look');

  const currentLevel = getLevelForXp(progression.xp);
  const nextLevel = getNextLevel(progression.xp);
  const warmth = computeWarmth(today, habits);

  const xpIntoLevel = progression.xp - currentLevel.xp;
  const xpSpan = nextLevel ? Math.max(1, nextLevel.xp - currentLevel.xp) : 1;
  const levelPct = nextLevel ? Math.min(100, Math.round((xpIntoLevel / xpSpan) * 100)) : 100;

  const handleWave = () => {
    audioEngine.playTap();
    setWaving(true);
    setTimeout(() => setWaving(false), 1200);
  };

  const handleBuildingCardClick = (bId: BuildingId, bName: string, unlockXp: number) => {
    const unlocked = isBuildingUnlocked(bId, progression.xp);
    if (unlocked) {
      audioEngine.playTap();
      onOpenBuildingDrawer(bId);
    } else {
      const remaining = Math.max(0, unlockXp - progression.xp);
      audioEngine.playUndo();
      window.dispatchEvent(
        new CustomEvent('island:toast', {
          detail: {
            title: `${bName} is locked`,
            subtitle: `${remaining.toLocaleString()} XP needed to unlock (at ${unlockXp.toLocaleString()} XP)`,
            kind: 'warn',
          },
        })
      );
    }
  };

  const visibleOutfits = settings.showAllCloset
    ? OUTFITS_CATALOG
    : OUTFITS_CATALOG.filter((o) => isClosetItemUnlocked(o, store) || o.id === avatarAndPet.outfit);
  const visibleHats = settings.showAllCloset
    ? HATS_CATALOG
    : HATS_CATALOG.filter((h) => isClosetItemUnlocked(h, store) || h.id === avatarAndPet.hat);
  const visibleExtras = settings.showAllCloset
    ? EXTRAS_CATALOG
    : EXTRAS_CATALOG.filter((ex) => isClosetItemUnlocked(ex, store) || ex.id === avatarAndPet.extra);

  const earnedTrophyCount = TROPHIES_CATALOG.filter((t) => progression.trophies[t.id]).length;

  return (
    <div className="grid" aria-label="My Island view">
      {/* 12-Level Progression Strip */}
      <section className="card c12" aria-label="12-level progression">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ fontSize: 22, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={20} color="var(--gold)" />
              Level {currentLevel.level} — {currentLevel.name}
            </h2>
            <p className="xs mut">
              {progression.xp.toLocaleString()} XP total
              {nextLevel
                ? ` • ${(nextLevel.xp - progression.xp).toLocaleString()} XP until Lv ${nextLevel.level} (${nextLevel.name})`
                : ' • Maximum Island Town unlocked!'}
            </p>
          </div>
          <span className="chip" style={{ borderColor: 'var(--gold)' }}>
            {levelPct}% to {nextLevel ? `Lv ${nextLevel.level}` : 'Legend'}
          </span>
        </div>

        <div style={{ height: 8, borderRadius: 999, background: 'var(--in)', overflow: 'hidden' }}>
          <div
            style={{
              width: `${levelPct}%`,
              height: '100%',
              background: 'linear-gradient(90deg, var(--acc), var(--gold))',
              transition: 'width 350ms ease',
            }}
          />
        </div>

        <div className="ideas" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(120px, 1fr))', gap: 8 }}>
          {LEVELS.map((lvl) => {
            const reached = progression.xp >= lvl.xp;
            const isCurrent = currentLevel.level === lvl.level;
            return (
              <div
                key={lvl.level}
                style={{
                  padding: '8px 10px',
                  borderRadius: 14,
                  background: isCurrent ? 'color-mix(in srgb, var(--gold) 18%, var(--in))' : 'var(--in)',
                  border: isCurrent
                    ? '1.5px solid var(--gold)'
                    : reached
                      ? '1px solid var(--acc)'
                      : '1px solid var(--line)',
                  opacity: reached ? 1 : 0.58,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700 }}>
                  <span>Lv {lvl.level}</span>
                  <span style={{ color: reached ? 'var(--gold)' : 'var(--mut)' }}>
                    {lvl.xp.toLocaleString()}
                  </span>
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{lvl.name}</div>
                <div className="xs mut" style={{ fontSize: 11 }}>{lvl.unlocks}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Town Development Cards (All 7 Buildings) */}
      <section className="card c12" aria-label="Town buildings">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h3 style={{ fontSize: 19 }}>Town Development</h3>
            <p className="xs mut">Click any unlocked building to step inside its interactive drawer.</p>
          </div>
          <span className="xs mut">
            {BUILDINGS_CATALOG.filter((b) => isBuildingUnlocked(b.id, progression.xp)).length}/7 unlocked
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 10 }}>
          {BUILDINGS_CATALOG.map((b) => {
            const unlocked = isBuildingUnlocked(b.id, progression.xp);
            const remaining = Math.max(0, b.unlockXp - progression.xp);

            return (
              <button
                key={b.id}
                type="button"
                onClick={() => handleBuildingCardClick(b.id, b.name, b.unlockXp)}
                style={{
                  textAlign: 'left',
                  padding: 14,
                  borderRadius: 18,
                  background: 'var(--in)',
                  border: unlocked ? `1.5px solid ${b.accentColor}` : '1px solid var(--line)',
                  opacity: unlocked ? 1 : 0.72,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 24 }}>{BUILDING_ICONS[b.id]}</span>
                  <span
                    className="chip"
                    style={{
                      fontSize: 11,
                      minHeight: 24,
                      padding: '1px 9px',
                      borderColor: unlocked ? 'var(--ok)' : undefined,
                    }}
                  >
                    {unlocked ? 'Open' : `🔒 ${b.unlockXp.toLocaleString()} XP`}
                  </span>
                </div>
                <strong style={{ fontSize: 15 }}>{b.name}</strong>
                <span className="xs mut">{b.subtitle}</span>
                {!unlocked && (
                  <span className="xs" style={{ color: 'var(--warn)' }}>
                    {remaining.toLocaleString()} XP left (Lv {b.unlockLevel})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Avatar Editor */}
      <section className="card c7" aria-label="Avatar editor">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h3 style={{ fontSize: 19 }}>Your Islander</h3>
            <p className="xs mut">21 outfits, 17 hats &amp; 12 extras</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn q sm"
              onClick={() => {
                audioEngine.playTap();
                updateSettings({ showAllCloset: !settings.showAllCloset });
              }}
            >
              {settings.showAllCloset ? <EyeOff size={14} /> : <Eye size={14} />}
              {settings.showAllCloset ? 'Unlocked only' : 'Show everything'}
            </button>
            <button type="button" className="btn sm" onClick={handleWave}>
              <Hand size={14} />
              Wave
            </button>
          </div>
        </div>

        <div className="you" style={{ display: 'grid', gridTemplateColumns: '190px 1fr', gap: 16, alignItems: 'start' }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
              padding: 12,
              borderRadius: 20,
              background: 'var(--in)',
              border: '1px solid var(--line)',
            }}
          >
            <AvatarPreview avatar={avatarAndPet} size={166} waving={waving} />
            <div style={{ display: 'flex', gap: 6, width: '100%' }}>
              {(['guy', 'girl'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  className={avatarAndPet.gender === g ? 'btn sm' : 'btn q sm'}
                  style={{ flex: 1 }}
                  onClick={() => {
                    audioEngine.playTap();
                    updateAvatarAndPet({ gender: g });
                  }}
                >
                  {g === 'guy' ? 'Guy' : 'Girl'}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Closet Category Tabs */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'look', label: 'Face & Hair' },
                  { id: 'outfits', label: `Outfits (${OUTFITS_CATALOG.length})` },
                  { id: 'hats', label: `Hats (${HATS_CATALOG.length})` },
                  { id: 'extras', label: `Extras (${EXTRAS_CATALOG.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={closetTab === t.id ? 'btn sm' : 'btn q sm'}
                  onClick={() => {
                    audioEngine.playTap();
                    setClosetTab(t.id);
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {closetTab === 'look' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <div className="xs mut" style={{ marginBottom: 4 }}>Skin tone</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {SKIN_TONES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        aria-label={s.label}
                        onClick={() => updateAvatarAndPet({ skin: s.id })}
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 999,
                          background: s.id,
                          border: avatarAndPet.skin === s.id ? '3px solid var(--acc)' : '1px solid var(--line)',
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="xs mut" style={{ marginBottom: 4 }}>Hair color</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {HAIR_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        aria-label={c.label}
                        onClick={() => updateAvatarAndPet({ hairColor: c.id })}
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 999,
                          background: c.id,
                          border: avatarAndPet.hairColor === c.id ? '3px solid var(--acc)' : '1px solid var(--line)',
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="xs mut" style={{ marginBottom: 4 }}>Hairstyle</div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {AVATAR_HAIR_STYLES.map((hr) => (
                      <button
                        key={hr}
                        type="button"
                        className={avatarAndPet.hair === hr ? 'btn sm' : 'btn q sm'}
                        style={{ minHeight: 30, padding: '2px 10px', fontSize: 12, textTransform: 'capitalize' }}
                        onClick={() => updateAvatarAndPet({ hair: hr })}
                      >
                        {hr}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <div className="xs mut" style={{ marginBottom: 4 }}>Expression</div>
                    <select
                      className="field"
                      value={avatarAndPet.face}
                      onChange={(e) => updateAvatarAndPet({ face: e.target.value })}
                    >
                      {FACE_OPTIONS.map((f) => (
                        <option key={f.id} value={f.id}>{f.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="xs mut" style={{ marginBottom: 4 }}>Facial hair</div>
                    <select
                      className="field"
                      value={avatarAndPet.beard}
                      onChange={(e) => updateAvatarAndPet({ beard: e.target.value })}
                    >
                      {BEARD_OPTIONS.map((b) => (
                        <option key={b.id} value={b.id}>{b.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {closetTab === 'outfits' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <div className="xs mut" style={{ marginBottom: 4 }}>Outfit accent color</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {OUTFIT_COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        aria-label={`Outfit color ${col}`}
                        onClick={() => updateAvatarAndPet({ outfitColor: col })}
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 999,
                          background: col,
                          border: avatarAndPet.outfitColor === col ? '3px solid var(--ink)' : '1px solid var(--line)',
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div className="closet" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 7, maxHeight: 240, overflowY: 'auto' }}>
                  {visibleOutfits.map((item) => {
                    const unlocked = isClosetItemUnlocked(item, store);
                    const active = avatarAndPet.outfit === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          if (!unlocked) {
                            window.dispatchEvent(
                              new CustomEvent('island:toast', {
                                detail: { title: `${item.name} locked`, subtitle: item.unlockLabel, kind: 'warn' },
                              })
                            );
                            return;
                          }
                          audioEngine.playTap();
                          updateAvatarAndPet({ outfit: item.id });
                        }}
                        style={{
                          padding: 8,
                          borderRadius: 12,
                          background: active ? 'color-mix(in srgb, var(--acc) 22%, var(--in))' : 'var(--in)',
                          border: active ? '1.5px solid var(--acc)' : '1px solid var(--line)',
                          opacity: unlocked ? 1 : 0.55,
                          textAlign: 'left',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 2,
                        }}
                      >
                        <div style={{ fontSize: 12, fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>{item.name}</span>
                          {!unlocked ? <Lock size={11} /> : active ? <Check size={12} /> : null}
                        </div>
                        <span className="xs mut" style={{ fontSize: 10 }}>{item.unlockLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {closetTab === 'hats' && (
              <div className="closet" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 7, maxHeight: 270, overflowY: 'auto' }}>
                {visibleHats.map((item) => {
                  const unlocked = isClosetItemUnlocked(item, store);
                  const active = avatarAndPet.hat === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (!unlocked) {
                          window.dispatchEvent(
                            new CustomEvent('island:toast', {
                              detail: { title: `${item.name} locked`, subtitle: item.unlockLabel, kind: 'warn' },
                            })
                          );
                          return;
                        }
                        audioEngine.playTap();
                        updateAvatarAndPet({ hat: item.id });
                      }}
                      style={{
                        padding: 8,
                        borderRadius: 12,
                        background: active ? 'color-mix(in srgb, var(--acc) 22%, var(--in))' : 'var(--in)',
                        border: active ? '1.5px solid var(--acc)' : '1px solid var(--line)',
                        opacity: unlocked ? 1 : 0.55,
                        textAlign: 'left',
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>{item.name}</span>
                        {!unlocked ? <Lock size={11} /> : active ? <Check size={12} /> : null}
                      </div>
                      <div className="xs mut" style={{ fontSize: 10 }}>{item.unlockLabel}</div>
                    </button>
                  );
                })}
              </div>
            )}

            {closetTab === 'extras' && (
              <div className="closet" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 7, maxHeight: 270, overflowY: 'auto' }}>
                {visibleExtras.map((item) => {
                  const unlocked = isClosetItemUnlocked(item, store);
                  const active = avatarAndPet.extra === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (!unlocked) {
                          window.dispatchEvent(
                            new CustomEvent('island:toast', {
                              detail: { title: `${item.name} locked`, subtitle: item.unlockLabel, kind: 'warn' },
                            })
                          );
                          return;
                        }
                        audioEngine.playTap();
                        updateAvatarAndPet({ extra: item.id });
                      }}
                      style={{
                        padding: 8,
                        borderRadius: 12,
                        background: active ? 'color-mix(in srgb, var(--acc) 22%, var(--in))' : 'var(--in)',
                        border: active ? '1.5px solid var(--acc)' : '1px solid var(--line)',
                        opacity: unlocked ? 1 : 0.55,
                        textAlign: 'left',
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>{item.name}</span>
                        {!unlocked ? <Lock size={11} /> : active ? <Check size={12} /> : null}
                      </div>
                      <div className="xs mut" style={{ fontSize: 10 }}>{item.unlockLabel}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Companion Pet Selector */}
      <section className="card c5" aria-label="Companion pet selector">
        <div>
          <h3 style={{ fontSize: 19 }}>Companion Pet</h3>
          <p className="xs mut">Curled up below 50 warmth, playful above 50.</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          {PETS_CATALOG.map((pet) => {
            const active = avatarAndPet.petType === pet.id;
            return (
              <button
                key={pet.id}
                type="button"
                onClick={() => {
                  audioEngine.playTap();
                  updateAvatarAndPet({
                    petType: pet.id,
                    petName:
                      pet.id === 'none'
                        ? ''
                        : avatarAndPet.petName || pet.defaultName,
                  });
                }}
                style={{
                  padding: 8,
                  borderRadius: 16,
                  background: active ? 'color-mix(in srgb, var(--acc) 22%, var(--in))' : 'var(--in)',
                  border: active ? '1.5px solid var(--acc)' : '1px solid var(--line)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <PetSvg petType={pet.id} warmth={warmth} size={54} />
                <span className="xs" style={{ fontWeight: 600 }}>{pet.name}</span>
              </button>
            );
          })}
        </div>

        {avatarAndPet.petType !== 'none' && (
          <div>
            <div className="xs mut" style={{ marginBottom: 4 }}>Companion name</div>
            <input
              type="text"
              className="field"
              value={avatarAndPet.petName}
              placeholder="Name your companion..."
              onChange={(e) => updateAvatarAndPet({ petName: e.target.value })}
            />
          </div>
        )}
      </section>

      {/* 15-Trophy Shelf */}
      <section className="card c12" aria-label="15-trophy shelf">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ fontSize: 19, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Award size={19} color="var(--gold)" />
              Trophy Shelf
            </h3>
            <p className="xs mut">{earnedTrophyCount} of {TROPHIES_CATALOG.length} trophies earned</p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 10 }}>
          {TROPHIES_CATALOG.map((t) => {
            const earned = Boolean(progression.trophies[t.id]);
            return (
              <div
                key={t.id}
                style={{
                  padding: 12,
                  borderRadius: 16,
                  background: earned ? 'color-mix(in srgb, var(--gold) 14%, var(--in))' : 'var(--in)',
                  border: earned ? '1.5px solid var(--gold)' : '1px solid var(--line)',
                  opacity: earned ? 1 : 0.6,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                }}
              >
                <span style={{ fontSize: 26, filter: earned ? 'none' : 'grayscale(1)' }}>{t.icon}</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span>{t.name}</span>
                    {!earned && <Lock size={11} />}
                  </div>
                  <div className="xs mut" style={{ marginTop: 2 }}>{t.description}</div>
                  {t.unlockHint && (
                    <div className="xs" style={{ color: 'var(--gold)', marginTop: 3 }}>
                      {t.unlockHint}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
