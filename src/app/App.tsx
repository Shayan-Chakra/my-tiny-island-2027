import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Minus,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Drawer } from '../components/common/Drawer';
import { FeedbackOverlays } from '../components/common/FeedbackOverlays';
import { Modal } from '../components/common/Modal';
import { ShareDayModal } from '../components/common/ShareDayModal';
import { WarmthGauge } from '../components/common/WarmthGauge';
import { MobileBottomNav } from '../components/navigation/MobileBottomNav';
import { SidebarNav } from '../components/navigation/SidebarNav';
import { BuildingDrawerContent } from '../features/buildings/BuildingDrawerContent';
import { CalendarView } from '../features/calendar/CalendarView';
import { FriendsView } from '../features/friends/FriendsView';
import { GoalsView } from '../features/goals/GoalsView';
import { LandingPage } from '../features/landing/LandingPage';
import { MyIslandView } from '../features/my-island/MyIslandView';
import { HowItWorksModal } from '../features/onboarding/HowItWorksModal';
import { OnboardingWizard } from '../features/onboarding/OnboardingWizard';
import {
  SettingsModal,
  type BeforeInstallPromptEvent,
} from '../features/settings/SettingsModal';
import { TodayDashboard } from '../features/today/TodayDashboard';
import { WorkbenchView } from '../features/workbench/WorkbenchView';
import { MyYearView } from '../features/year/MyYearView';
import { IslandCanvas } from '../island/IslandCanvas';
import type {
  IslandHoverInfo,
  IslandSceneHandle,
  IslandStateSnapshot,
} from '../island/types';
import { audioEngine } from '../services/audio';
import { useIslandStore } from '../state/useIslandStore';
import type { AppTab, BeachGiftId, BuildingId } from '../types/island';
import {
  formatDisplayDate,
  getGreetingForKolkata,
  getKolkataParts,
  pad2,
} from '../utils/date';
import {
  BEACH_GIFTS_CATALOG,
  BUILDINGS_CATALOG,
  LEVELS,
  XP_AWARDS,
  getLevelForXp,
} from '../utils/xp';
import { QuickAddModal } from './QuickAddModal';

type ShellRoute = 'landing' | 'onboarding' | 'app';

export const App: React.FC = () => {
  const store = useIslandStore();
  const {
    profile,
    onboarding,
    progression,
    today,
    goals,
    avatarAndPet,
    friends,
    calendar,
    settings,
    lastLeveledUpTo,
    clearNotifications,
  } = store;

  const [route, setRoute] = useState<ShellRoute>(() =>
    onboarding.completed ? 'app' : onboarding.step > 1 ? 'onboarding' : 'landing'
  );

  const [howItWorksOpen, setHowItWorksOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [drawerTarget, setDrawerTarget] = useState<{
    buildingId: BuildingId | null;
    friendId: string | null;
  }>({ buildingId: null, friendId: null });
  const [chestReward, setChestReward] = useState<BeachGiftId | 'bonus_xp' | null>(null);
  const [hoverInfo, setHoverInfo] = useState<IslandHoverInfo | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const islandRef = useRef<IslandSceneHandle | null>(null);
  const notifiedRemindersRef = useRef<Set<string>>(new Set());

  // Hydrate store on mount & capture PWA install prompt
  useEffect(() => {
    store.hydrateStore();
    store.checkRollover();

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync visual theme class on <body>
  const warmth = store.getWarmth();
  const visualTheme = store.getVisualTheme(now);
  useEffect(() => {
    document.body.classList.remove('cold', 'warm', 'dawn', 'glow');
    document.body.classList.add(visualTheme);
  }, [visualTheme]);

  // 60-second Asia/Kolkata midnight rollover check + live clock + calendar reminder polling
  useEffect(() => {
    const checkTick = () => {
      const current = new Date();
      setNow(current);
      const rolled = useIslandStore.getState().checkRollover(current);
      if (rolled) {
        window.dispatchEvent(
          new CustomEvent('island:toast', {
            detail: {
              title: 'New day in Asia/Kolkata',
              subtitle: 'Yesterday was archived to your 2027 mosaic.',
              kind: 'info',
            },
          })
        );
      }

      // Calendar reminder polling
      const parts = getKolkataParts(current);
      const currentHhmm = `${pad2(parts.hour)}:${pad2(parts.minute)}`;
      const events = useIslandStore.getState().calendar;
      for (const evt of events) {
        if (!evt.reminder || evt.completed) continue;
        if (evt.date === parts.dateKey && evt.time === currentHhmm) {
          const dedupeKey = `${evt.id}:${evt.date}:${evt.time}`;
          if (!notifiedRemindersRef.current.has(dedupeKey)) {
            notifiedRemindersRef.current.add(dedupeKey);
            window.dispatchEvent(
              new CustomEvent('island:toast', {
                detail: {
                  title: `Reminder: ${evt.title}`,
                  subtitle: `Scheduled for ${evt.time} IST`,
                  kind: 'info',
                },
              })
            );
            if (
              typeof Notification !== 'undefined' &&
              Notification.permission === 'granted'
            ) {
              try {
                new Notification(`Tiny Island: ${evt.title}`, {
                  body: `Scheduled for ${evt.time} IST`,
                });
              } catch {
                // Ignore browser notification failure
              }
            }
          }
        }
      }
    };

    const interval = window.setInterval(checkTick, 60_000);
    return () => window.clearInterval(interval);
  }, [calendar.length]);

  // 1-second Lock-in focus timer ticker
  useEffect(() => {
    if (!today.focusTimer.running) return;
    const id = window.setInterval(() => {
      useIslandStore.getState().tickFocusTimer(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [today.focusTimer.running]);

  const levelInfo = getLevelForXp(progression.xp);
  const kolkataParts = useMemo(() => getKolkataParts(now), [now]);
  const timeString = `${pad2(kolkataParts.hour)}:${pad2(kolkataParts.minute)} IST`;
  const greeting = getGreetingForKolkata(now);

  const islandSnapshot: IslandStateSnapshot = useMemo(
    () => ({
      xp: progression.xp,
      warmth,
      themeMode: settings.themeMode,
      year: profile.year,
      avatar: avatarAndPet,
      pet: { type: avatarAndPet.petType, name: avatarAndPet.petName },
      goalCompleted: goals.some((g) => Boolean(g.completedAt)),
      hasBeachChest: progression.hasBeachChest,
      collectibles: progression.collectedGifts,
      friends: friends.list.map((f) => ({
        id: f.id,
        name: f.name,
        warmth: f.todayWarmth,
        xp: f.xp,
        pet: f.petType,
      })),
      showFriendIslands: friends.showFriendIslands,
      hideIsland: settings.hideIsland,
    }),
    [
      progression.xp,
      progression.hasBeachChest,
      progression.collectedGifts,
      warmth,
      settings.themeMode,
      settings.hideIsland,
      profile.year,
      avatarAndPet,
      goals,
      friends.list,
      friends.showFriendIslands,
    ]
  );

  const handleOpenBuildingDrawer = useCallback((id: BuildingId) => {
    audioEngine.playTap();
    setDrawerTarget({ buildingId: id, friendId: null });
    islandRef.current?.focusBuilding(id);
  }, []);

  const handleOpenFriendDrawer = useCallback((friendId: string) => {
    audioEngine.playTap();
    setDrawerTarget({ buildingId: null, friendId });
    islandRef.current?.focusBuilding(friendId);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setDrawerTarget({ buildingId: null, friendId: null });
    islandRef.current?.focusBuilding(null);
  }, []);

  const handleBuildingClick = useCallback((id: BuildingId, unlocked: boolean) => {
    if (unlocked) {
      audioEngine.playTap();
      setDrawerTarget({ buildingId: id, friendId: null });
      return;
    }
    const meta = BUILDINGS_CATALOG.find((b) => b.id === id);
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: {
          title: `${meta?.name ?? 'Building'} is locked`,
          subtitle: `Unlocks at Level ${meta?.unlockLevel ?? '?'} (${meta?.unlockXp.toLocaleString() ?? '?'} XP)`,
          kind: 'warn',
        },
      })
    );
  }, []);

  const handleAvatarClick = useCallback(() => {
    audioEngine.playTap();
    islandRef.current?.waveAvatar(true);
    store.setActiveTab('isle');
  }, [store]);

  const handlePetClick = useCallback(() => {
    audioEngine.playTap();
    islandRef.current?.hopPet();
    const petLabel = avatarAndPet.petName || avatarAndPet.petType;
    if (avatarAndPet.petType !== 'none') {
      window.dispatchEvent(
        new CustomEvent('island:toast', {
          detail: {
            title: `${petLabel} hopped with joy!`,
            kind: 'success',
          },
        })
      );
    }
  }, [avatarAndPet.petName, avatarAndPet.petType]);

  const handleChestClick = useCallback(() => {
    const reward = store.openBeachChest();
    if (!reward) return;
    window.dispatchEvent(new CustomEvent('island:confetti'));
    if (reward === 'bonus_xp') {
      window.dispatchEvent(
        new CustomEvent('island:xp', {
          detail: { amount: XP_AWARDS.BEACH_CHEST, label: 'Beach chest' },
        })
      );
    }
    setChestReward(reward);
  }, [store]);

  const cycleTheme = () => {
    audioEngine.playTap();
    const order: Array<'auto' | 'day' | 'night'> = ['auto', 'day', 'night'];
    const idx = order.indexOf(settings.themeMode);
    store.updateSettings({ themeMode: order[(idx + 1) % order.length] });
  };

  const toggleMusic = () => {
    audioEngine.unlockFromGesture();
    store.updateSettings({ musicOn: !settings.musicOn });
  };

  const handleSelectTab = (tab: AppTab) => {
    audioEngine.playTap();
    store.setActiveTab(tab);
  };

  const captureSnapshot = useCallback(
    () => islandRef.current?.captureSnapshot() ?? null,
    []
  );

  const handleTriggerInstall = async () => {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    setDeferredInstallPrompt(null);
  };

  // Level-up details
  const leveledUpDef =
    lastLeveledUpTo !== null
      ? LEVELS.find((l) => l.level === lastLeveledUpTo) ?? null
      : null;

  const chestGiftDef =
    chestReward && chestReward !== 'bonus_xp'
      ? BEACH_GIFTS_CATALOG.find((g) => g.id === chestReward) ?? null
      : null;

  const drawerBuildingMeta = drawerTarget.buildingId
    ? BUILDINGS_CATALOG.find((b) => b.id === drawerTarget.buildingId)
    : null;
  const drawerFriendMeta = drawerTarget.friendId
    ? friends.list.find((f) => f.id === drawerTarget.friendId)
    : null;

  const activeWorkbenchSection =
    settings.activeTab === 'academic' ||
    settings.activeTab === 'banking' ||
    settings.activeTab === 'research' ||
    settings.activeTab === 'career' ||
    settings.activeTab === 'routine' ||
    settings.activeTab === 'notes'
      ? settings.activeTab === 'notes'
        ? 'journal'
        : settings.activeTab
      : undefined;

  return (
    <>
      <FeedbackOverlays />

      {route === 'landing' && (
        <LandingPage
          onStartIsland={() => setRoute('onboarding')}
          onBackToIsland={() => setRoute('app')}
        />
      )}

      {route === 'onboarding' && (
        <OnboardingWizard
          onBackToLanding={() => setRoute('landing')}
          onComplete={() => {
            store.setActiveTab('today');
            setRoute('app');
            if (!useIslandStore.getState().onboarding.introSeen) {
              setHowItWorksOpen(true);
            }
          }}
        />
      )}

      {route === 'app' && (
        <div className="app">
          <SidebarNav
            activeTab={settings.activeTab}
            onSelectTab={handleSelectTab}
            onOpenQuickAdd={() => setQuickAddOpen(true)}
            onOpenShare={() => setShareOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenYearPreview={() => setRoute('landing')}
            profileName={profile.name}
          />

          <main className="main-content">
            {/* Persistent 3D #stage header */}
            {!settings.hideIsland ? (
              <section id="stage" aria-label="3D Island Stage">
                <IslandCanvas
                  ref={islandRef}
                  state={islandSnapshot}
                  showBuiltInTooltip={false}
                  onBuildingClick={handleBuildingClick}
                  onAvatarClick={handleAvatarClick}
                  onPetClick={handlePetClick}
                  onChestClick={handleChestClick}
                  onFriendClick={handleOpenFriendDrawer}
                  onHoverChange={setHoverInfo}
                />

                {/* Top HUD bar (date/greeting + #chips) in non-overlapping flex layout */}
                <div
                  style={{
                    position: 'absolute',
                    top: 12,
                    left: 14,
                    right: 14,
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 8,
                    pointerEvents: 'none',
                    zIndex: 10,
                  }}
                >
                  {/* Top-left date & greeting */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                      minWidth: 0,
                      flex: '1 1 180px',
                    }}
                  >
                    <div
                      id="gd"
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        letterSpacing: '0.03em',
                        color: '#eef3fb',
                        textShadow: '0 2px 10px rgba(0,0,0,0.65)',
                      }}
                    >
                      {formatDisplayDate(today.dateKey)}{' '}
                      <u style={{ textDecoration: 'none', opacity: 0.85 }}>• {timeString}</u>
                    </div>
                    <h1
                      id="hi"
                      style={{
                        fontSize: 'clamp(18px, 2.8vw, 28px)',
                        color: '#ffffff',
                        textShadow: '0 2px 14px rgba(0,0,0,0.65)',
                      }}
                    >
                      {greeting}, {profile.name}
                    </h1>
                  </div>

                  {/* Top-right #chips */}
                  <div
                    id="chips"
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'flex-end',
                      gap: 6,
                      marginLeft: 'auto',
                      pointerEvents: 'auto',
                      maxWidth: '100%',
                    }}
                  >
                    <button
                      type="button"
                      className="chip"
                      onClick={() => handleSelectTab('isle')}
                      title="View My Island & Trophies"
                    >
                      <Sparkles size={14} color="#ffd15c" />
                      <span>Lv {levelInfo.level}</span>
                    </button>

                    <div className="chip xp" title="Cumulative Experience Points">
                      <span>{progression.xp.toLocaleString()} XP</span>
                    </div>

                    <button
                      type="button"
                      className="chip icon-only-mobile"
                      onClick={cycleTheme}
                      aria-label={`Theme mode: ${settings.themeMode}`}
                      title={`Theme: ${settings.themeMode}`}
                    >
                      {settings.themeMode === 'night' ? <Moon size={14} /> : <Sun size={14} />}
                      <span className="chip-label" style={{ textTransform: 'capitalize' }}>
                        {settings.themeMode}
                      </span>
                    </button>

                    <button
                      type="button"
                      className="chip icon-only-mobile"
                      onClick={toggleMusic}
                      aria-label={settings.musicOn ? 'Mute music' : 'Play lo-fi music'}
                      title={settings.musicOn ? 'Music On' : 'Music Off'}
                    >
                      {settings.musicOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
                      <span className="chip-label">{settings.musicOn ? 'Music' : 'Muted'}</span>
                    </button>

                    <button
                      type="button"
                      className="chip icon-only-mobile"
                      onClick={() => store.updateSettings({ hideIsland: true })}
                      aria-label="Hide 3D island"
                      title="Hide 3D island"
                    >
                      <EyeOff size={14} />
                      <span className="chip-label">Hide</span>
                    </button>

                    <button
                      type="button"
                      className="chip ln"
                      onClick={() => handleSelectTab('pals')}
                      title="View Friends"
                    >
                      <Users size={14} />
                      <span>{friends.list.length}</span>
                    </button>

                    <button
                      type="button"
                      className="chip ph"
                      onClick={() => setQuickAddOpen(true)}
                      aria-label="Quick add event"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                {/* Bottom-left WarmthGauge */}
                <div style={{ position: 'absolute', left: 16, bottom: 14, zIndex: 10 }}>
                  <WarmthGauge
                    warmth={warmth}
                    onClick={() => handleSelectTab('today')}
                  />
                </div>

                {/* Bottom-right #zm zoom controls */}
                <div
                  id="zm"
                  style={{
                    position: 'absolute',
                    right: 16,
                    bottom: 14,
                    display: 'flex',
                    gap: 6,
                    zIndex: 10,
                  }}
                >
                  <button
                    type="button"
                    className="chip"
                    onClick={() => islandRef.current?.zoomIn()}
                    aria-label="Zoom in island"
                    style={{ width: 38, height: 38, padding: 0, justifyContent: 'center' }}
                  >
                    <Plus size={16} />
                  </button>
                  <button
                    type="button"
                    className="chip"
                    onClick={() => islandRef.current?.zoomOut()}
                    aria-label="Zoom out island"
                    style={{ width: 38, height: 38, padding: 0, justifyContent: 'center' }}
                  >
                    <Minus size={16} />
                  </button>
                </div>

                {/* Hover #tip */}
                {hoverInfo && (
                  <div
                    id="tip"
                    role="tooltip"
                    style={{
                      left: hoverInfo.screenX + 16,
                      top: Math.max(12, hoverInfo.screenY - 20),
                      position: 'absolute',
                    }}
                  >
                    <div>{hoverInfo.label}</div>
                    {hoverInfo.subtitle && (
                      <div className="xs mut" style={{ fontWeight: 500 }}>
                        {hoverInfo.subtitle}
                      </div>
                    )}
                  </div>
                )}
              </section>
            ) : (
              <div
                className="card"
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 18px',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div>
                  <div className="xs mut">{formatDisplayDate(today.dateKey)} • {timeString}</div>
                  <div style={{ fontWeight: 700, fontSize: 17 }}>
                    {greeting}, {profile.name} • Warmth {warmth}/100 • Lv {levelInfo.level}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn q sm"
                  onClick={() => store.updateSettings({ hideIsland: false })}
                >
                  <Eye size={15} />
                  Show 3D Island
                </button>
              </div>
            )}

            {/* Active Destination */}
            <div style={{ minWidth: 0 }}>
              {settings.activeTab === 'today' && (
                <TodayDashboard
                  onOpenQuickAdd={() => setQuickAddOpen(true)}
                  onOpenBuildingDrawer={handleOpenBuildingDrawer}
                />
              )}

              {settings.activeTab === 'cal' && <CalendarView />}
              {settings.activeTab === 'goals' && <GoalsView />}
              {settings.activeTab === 'isle' && (
                <MyIslandView onOpenBuildingDrawer={handleOpenBuildingDrawer} />
              )}
              {settings.activeTab === 'pals' && (
                <FriendsView onOpenFriendDrawer={handleOpenFriendDrawer} />
              )}
              {settings.activeTab === 'year' && <MyYearView />}
              {activeWorkbenchSection && (
                <WorkbenchView initialSection={activeWorkbenchSection} />
              )}
            </div>
          </main>

          <MobileBottomNav
            activeTab={settings.activeTab}
            onSelectTab={handleSelectTab}
            onOpenQuickAdd={() => setQuickAddOpen(true)}
            onOpenShare={() => setShareOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenYearPreview={() => setRoute('landing')}
          />
        </div>
      )}

      {/* Building / Friend Side Drawer */}
      <Drawer
        open={Boolean(drawerTarget.buildingId || drawerTarget.friendId)}
        onClose={handleCloseDrawer}
        title={
          drawerBuildingMeta?.name ??
          (drawerFriendMeta ? `${drawerFriendMeta.name}'s Island` : 'Details')
        }
        subtitle={
          drawerBuildingMeta?.subtitle ??
          (drawerFriendMeta ? `Level ${drawerFriendMeta.level} • ${drawerFriendMeta.code}` : undefined)
        }
      >
        <BuildingDrawerContent
          buildingId={drawerTarget.buildingId}
          friendId={drawerTarget.friendId}
          onClose={handleCloseDrawer}
          onNavigateTab={(tab: AppTab) => {
            handleCloseDrawer();
            handleSelectTab(tab);
          }}
        />
      </Drawer>

      {/* Modals */}
      <QuickAddModal open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />

      <ShareDayModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        captureSnapshot={captureSnapshot}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenHowItWorks={() => {
          setSettingsOpen(false);
          setHowItWorksOpen(true);
        }}
        onAfterReset={() => setRoute('landing')}
        deferredInstallPrompt={deferredInstallPrompt}
        onTriggerInstallPrompt={handleTriggerInstall}
      />

      <HowItWorksModal
        open={howItWorksOpen}
        onClose={() => {
          store.markIntroSeen();
          setHowItWorksOpen(false);
        }}
        profileName={profile.name}
      />

      {/* Level-Up Celebration Modal */}
      <Modal
        open={Boolean(leveledUpDef)}
        onClose={clearNotifications}
        title={leveledUpDef ? `Level ${leveledUpDef.level}: ${leveledUpDef.name}!` : ''}
        subtitle="Your island grew warmer and brighter"
        maxWidth={440}
        footer={
          <button type="button" className="btn" onClick={clearNotifications}>
            Awesome!
          </button>
        }
      >
        {leveledUpDef && (
          <div style={{ textAlign: 'center', padding: '10px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 48 }}>🏝️</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--gold)' }}>
              Unlocked: {leveledUpDef.unlocks}
            </div>
            <p className="sm mut">
              Keep logging your habits, academics, banking prep, research, and career milestones to reach the next tier.
            </p>
          </div>
        )}
      </Modal>

      {/* Beach Chest Celebration Modal */}
      <Modal
        open={chestReward !== null}
        onClose={() => setChestReward(null)}
        title="Beach chest opened!"
        subtitle="A gift washed up on your shore"
        maxWidth={420}
        footer={
          <button type="button" className="btn" onClick={() => setChestReward(null)}>
            Collect
          </button>
        }
      >
        <div style={{ textAlign: 'center', padding: '10px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {chestGiftDef ? (
            <>
              <div style={{ fontSize: 52 }}>{chestGiftDef.icon}</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--gold)' }}>
                {chestGiftDef.name}
              </div>
              <p className="sm mut">{chestGiftDef.description}</p>
            </>
          ) : (
            <>
              <div style={{ fontSize: 52 }}>✨</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--gold)' }}>
                +{XP_AWARDS.BEACH_CHEST} Bonus XP!
              </div>
              <p className="sm mut">
                You have collected every shore gift—this treasure chest holds extra XP for your island.
              </p>
            </>
          )}
        </div>
      </Modal>
    </>
  );
};

export default App;
