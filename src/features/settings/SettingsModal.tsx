import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  Database,
  Download,
  Info,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { audioEngine } from '../../services/audio';
import { useIslandStore } from '../../state/useIslandStore';
import {
  exportAcademicCsv,
  exportBankingCsv,
  exportCalendarCsv,
  exportCareerCsv,
  exportResearchCsv,
  exportStateToJson,
  importBackupJson,
  previewBackupJson,
  triggerFileDownload,
  type ImportPreviewSummary,
} from '../../storage/backup';
import {
  loadSnapshotFromIndexedDb,
  saveSnapshotToIndexedDb,
} from '../../storage/indexedDb';
import { readBackupBeforeOverwrite } from '../../storage/localStorage';
import { migrateIslandState } from '../../storage/migrations';
import type { IslandState, ThemeMode } from '../../types/island';

export interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenHowItWorks: () => void;
  onAfterReset: () => void;
  deferredInstallPrompt: BeforeInstallPromptEvent | null;
  onTriggerInstallPrompt: () => void;
}

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type SettingsTab = 'profile' | 'prefs' | 'data' | 'reset';

const NOTIF_PREF_KEY = 'tiny-island-notifications-enabled';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  onOpenHowItWorks,
  onAfterReset,
  deferredInstallPrompt,
  onTriggerInstallPrompt,
}) => {
  const store = useIslandStore();
  const [tab, setTab] = useState<SettingsTab>('profile');

  // Profile form state
  const [name, setName] = useState(store.profile.name);
  const [identities, setIdentities] = useState<string[]>(store.profile.identities);
  const [newIdentity, setNewIdentity] = useState('');
  const primaryGoal = store.goals[0];
  const [lighthouseGoal, setLighthouseGoal] = useState(primaryGoal?.title ?? '');

  // Notifications local state
  const [notificationsWanted, setNotificationsWanted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(NOTIF_PREF_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  // Import state
  const [importRaw, setImportRaw] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreviewSummary | null>(null);
  const [importMigrated, setImportMigrated] = useState<IslandState | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // IndexedDB state
  const [idbInfo, setIdbInfo] = useState<string | null>(null);

  // Reset confirmation
  const [resetAck, setResetAck] = useState(false);
  const [resetTyped, setResetTyped] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(store.profile.name);
    setIdentities(store.profile.identities);
    setLighthouseGoal(store.goals[0]?.title ?? '');
    setImportRaw(null);
    setImportPreview(null);
    setImportMigrated(null);
    setImportError(null);
    setResetAck(false);
    setResetTyped('');
    if (typeof Notification !== 'undefined') {
      setNotifPermission(Notification.permission);
    }
  }, [open, store.profile.name, store.profile.identities, store.goals]);

  const currentSnapshot: IslandState = useMemo(
    () => ({
      schemaVersion: store.schemaVersion,
      profile: store.profile,
      onboarding: store.onboarding,
      progression: store.progression,
      today: store.today,
      dailyLogs: store.dailyLogs,
      habits: store.habits,
      calendar: store.calendar,
      goals: store.goals,
      lifeWheel: store.lifeWheel,
      buildingData: store.buildingData,
      avatarAndPet: store.avatarAndPet,
      friends: store.friends,
      academic: store.academic,
      banking: store.banking,
      research: store.research,
      career: store.career,
      routine: store.routine,
      journal: store.journal,
      notes: store.notes,
      xpLedger: store.xpLedger,
      yearLetter: store.yearLetter,
      settings: store.settings,
    }),
    [store]
  );

  const duplicateSummary = useMemo(() => {
    if (!importMigrated) return null;
    const curHabitNames = new Set(store.habits.map((h) => h.name.toLowerCase()));
    const curEventIds = new Set(store.calendar.map((e) => e.id));
    const curGoalIds = new Set(store.goals.map((g) => g.id));
    const curSubjectIds = new Set(store.academic.subjects.map((s) => s.id));
    return {
      overlappingHabits: importMigrated.habits.filter((h) =>
        curHabitNames.has(h.name.toLowerCase())
      ).length,
      overlappingEvents: importMigrated.calendar.filter((e) => curEventIds.has(e.id)).length,
      overlappingGoals: importMigrated.goals.filter((g) => curGoalIds.has(g.id)).length,
      overlappingSubjects: importMigrated.academic.subjects.filter((s) =>
        curSubjectIds.has(s.id)
      ).length,
    };
  }, [importMigrated, store.habits, store.calendar, store.goals, store.academic.subjects]);

  const hasPreOverwriteBackup = Boolean(readBackupBeforeOverwrite());

  const handleSaveProfile = () => {
    const cleanName = name.trim() || 'Shayan';
    store.updateProfile({ name: cleanName, identities });

    const cleanGoal = lighthouseGoal.trim();
    if (cleanGoal) {
      if (store.goals[0]) {
        store.updateGoal(store.goals[0].id, { title: cleanGoal });
      } else {
        store.addGoal({
          title: cleanGoal,
          category: 'Work',
          icon: '🚨',
          deadline: '2027-12-31',
          measureMode: 'steps',
          steps: [
            { id: 'step-1', text: 'First milestone', done: false },
            { id: 'step-2', text: 'Halfway checkpoint', done: false },
            { id: 'step-3', text: 'Final completion', done: false },
          ],
          numberTarget: { have: 0, goal: 1, unit: 'goal' },
          visual: 'mountain',
          why: 'My 2027 Lighthouse goal.',
        });
      }
    }

    audioEngine.playComplete();
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: { title: 'Profile saved', subtitle: `Updated for ${cleanName}`, kind: 'success' },
      })
    );
  };

  const handleToggleNotifications = async () => {
    const next = !notificationsWanted;
    if (next && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        const perm = await Notification.requestPermission();
        setNotifPermission(perm);
      } catch {
        // Ignore browser errors
      }
    }
    setNotificationsWanted(next);
    try {
      window.localStorage.setItem(NOTIF_PREF_KEY, String(next));
    } catch {
      // Ignore storage error
    }
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: {
          title: next ? 'Calendar reminders enabled' : 'Calendar reminders muted',
          kind: 'info',
        },
      })
    );
  };

  const handleExportJson = () => {
    const json = exportStateToJson(currentSnapshot);
    triggerFileDownload(
      `tiny-island-backup-${store.today.dateKey}.json`,
      json,
      'application/json'
    );
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: { title: 'JSON backup exported', kind: 'success' },
      })
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = previewBackupJson(text);
      if (!res.ok) {
        setImportError(res.error);
        setImportRaw(null);
        setImportPreview(null);
        setImportMigrated(null);
      } else {
        setImportError(null);
        setImportRaw(text);
        setImportPreview(res.preview);
        setImportMigrated(res.migratedState);
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = () => {
    if (!importRaw) return;
    const res = importBackupJson(importRaw, currentSnapshot);
    if (!res.ok) {
      setImportError(res.error);
      return;
    }
    store.replaceState(res.state);
    setImportRaw(null);
    setImportPreview(null);
    setImportMigrated(null);
    audioEngine.playLevelUp();
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: {
          title: 'Backup restored',
          subtitle: `Loaded ${res.preview.profileName}'s planner (pre-import backup saved).`,
          kind: 'success',
        },
      })
    );
  };

  const handleRestorePreImportBackup = () => {
    const raw = readBackupBeforeOverwrite();
    if (!raw) return;
    const migrated = migrateIslandState(raw);
    store.replaceState(migrated);
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: { title: 'Reverted to pre-import backup', kind: 'info' },
      })
    );
  };

  const handleSaveIndexedDb = async () => {
    const ok = await saveSnapshotToIndexedDb('manual-backup', currentSnapshot);
    setIdbInfo(
      ok
        ? `Saved manual IndexedDB snapshot at ${new Date().toLocaleTimeString()}`
        : 'IndexedDB is unavailable in this browser context.'
    );
  };

  const handleLoadIndexedDb = async () => {
    const snap =
      (await loadSnapshotFromIndexedDb('manual-backup')) ??
      (await loadSnapshotFromIndexedDb('primary'));
    if (!snap) {
      setIdbInfo('No IndexedDB snapshot found yet.');
      return;
    }
    store.replaceState(snap.state);
    setIdbInfo(`Restored IndexedDB snapshot from ${new Date(snap.updatedAt).toLocaleString()}`);
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: { title: 'Restored from IndexedDB', kind: 'success' },
      })
    );
  };

  const handleResetAll = () => {
    if (!resetAck || resetTyped.trim().toUpperCase() !== 'RESET') return;
    store.resetAll();
    onClose();
    onAfterReset();
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: { title: 'Planner reset cleanly', kind: 'info' },
      })
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings & Data"
      subtitle="100% local-first • Asia/Kolkata • INR (₹)"
      maxWidth={680}
    >
      {/* Tab switcher */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
        {(
          [
            ['profile', 'Profile'],
            ['prefs', 'Preferences & PWA'],
            ['data', 'Backup & Exports'],
            ['reset', 'Reset & Privacy'],
          ] as Array<[SettingsTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`btn sm ${tab === id ? '' : 'q'}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* PROFILE TAB */}
      {tab === 'profile' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label className="xs mut" htmlFor="settings-name" style={{ display: 'block', marginBottom: 4 }}>
              Display Name
            </label>
            <input
              id="settings-name"
              className="field"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label className="xs mut" htmlFor="settings-goal" style={{ display: 'block', marginBottom: 4 }}>
              Main 2027 Lighthouse Goal
            </label>
            <input
              id="settings-goal"
              className="field"
              value={lighthouseGoal}
              onChange={(e) => setLighthouseGoal(e.target.value)}
              placeholder="Your primary 2027 lighthouse goal"
            />
          </div>

          <div>
            <div className="xs mut" style={{ marginBottom: 6 }}>Who you are becoming (Identities)</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
              {identities.map((id) => (
                <span
                  key={id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '5px 10px',
                    borderRadius: 999,
                    background: 'var(--in)',
                    border: '1px solid var(--line)',
                    fontSize: 13,
                  }}
                >
                  {id}
                  <button
                    type="button"
                    aria-label={`Remove ${id}`}
                    onClick={() => setIdentities(identities.filter((x) => x !== id))}
                    style={{ opacity: 0.7 }}
                  >
                    ×
                  </button>
                </span>
              ))}
              {identities.length === 0 && (
                <span className="xs mut">No identities added yet.</span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="field"
                value={newIdentity}
                onChange={(e) => setNewIdentity(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newIdentity.trim()) {
                    setIdentities([...new Set([...identities, newIdentity.trim()])]);
                    setNewIdentity('');
                  }
                }}
                placeholder="Add identity..."
              />
              <button
                type="button"
                className="btn q"
                onClick={() => {
                  if (!newIdentity.trim()) return;
                  setIdentities([...new Set([...identities, newIdentity.trim()])]);
                  setNewIdentity('');
                }}
              >
                <Plus size={15} />
                Add
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 }}>
            <button type="button" className="btn ghost sm" onClick={onOpenHowItWorks}>
              <Info size={15} />
              How it works
            </button>
            <button type="button" className="btn" onClick={handleSaveProfile}>
              <Check size={16} />
              Save profile
            </button>
          </div>
        </div>
      )}

      {/* PREFERENCES & PWA TAB */}
      {tab === 'prefs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <div className="xs mut" style={{ marginBottom: 6 }}>Theme Mode</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['auto', 'day', 'night'] as ThemeMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`btn sm ${store.settings.themeMode === mode ? '' : 'q'}`}
                  onClick={() => store.updateSettings({ themeMode: mode })}
                >
                  {mode === 'auto' ? 'Auto (Warmth + IST)' : mode === 'day' ? 'Day' : 'Night'}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                borderRadius: 14,
                background: 'var(--in)',
                border: '1px solid var(--line)',
                cursor: 'pointer',
              }}
            >
              <span className="sm">Lo-fi Music & Waves</span>
              <input
                type="checkbox"
                checked={store.settings.musicOn}
                onChange={(e) => {
                  audioEngine.unlockFromGesture();
                  store.updateSettings({ musicOn: e.target.checked });
                }}
              />
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                borderRadius: 14,
                background: 'var(--in)',
                border: '1px solid var(--line)',
                cursor: 'pointer',
              }}
            >
              <span className="sm">Tap & XP Sounds</span>
              <input
                type="checkbox"
                checked={store.settings.tapSoundsOn}
                onChange={(e) => {
                  audioEngine.unlockFromGesture();
                  store.updateSettings({ tapSoundsOn: e.target.checked });
                }}
              />
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                borderRadius: 14,
                background: 'var(--in)',
                border: '1px solid var(--line)',
                cursor: 'pointer',
              }}
            >
              <span className="sm">Hide 3D Island Stage</span>
              <input
                type="checkbox"
                checked={store.settings.hideIsland}
                onChange={(e) => store.updateSettings({ hideIsland: e.target.checked })}
              />
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                borderRadius: 14,
                background: 'var(--in)',
                border: '1px solid var(--line)',
                cursor: 'pointer',
              }}
            >
              <span className="sm">Show Friend Islands</span>
              <input
                type="checkbox"
                checked={store.friends.showFriendIslands}
                onChange={(e) =>
                  store.updateFriendsSettings({ showFriendIslands: e.target.checked })
                }
              />
            </label>
          </div>

          {/* Privacy */}
          <div
            style={{
              padding: 14,
              borderRadius: 16,
              background: 'var(--in)',
              border: '1px solid var(--line)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 14 }}>Friends Privacy</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <span className="xs mut">Visibility:</span>
              <button
                type="button"
                className={`btn sm ${store.friends.visibility === 'friends' ? '' : 'q'}`}
                onClick={() => store.updateFriendsSettings({ visibility: 'friends' })}
              >
                Friends
              </button>
              <button
                type="button"
                className={`btn sm ${store.friends.visibility === 'me' ? '' : 'q'}`}
                onClick={() => store.updateFriendsSettings({ visibility: 'me' })}
              >
                Only me
              </button>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
                <input
                  type="checkbox"
                  checked={store.friends.hideColdDays}
                  onChange={(e) =>
                    store.updateFriendsSettings({ hideColdDays: e.target.checked })
                  }
                />
                <span className="xs">Hide cold days</span>
              </label>
            </div>
          </div>

          {/* Rollover, Timezone, Currency, Notifications */}
          <div
            style={{
              padding: 14,
              borderRadius: 16,
              background: 'var(--in)',
              border: '1px solid var(--line)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Rollover & Locale</div>
                <div className="xs mut">
                  Timezone: <strong>Asia/Kolkata</strong> • Currency: <strong>INR (₹)</strong> • Active day: <strong>{store.today.dateKey}</strong>
                </div>
                <div className="xs mut" style={{ marginTop: 2 }}>
                  Stage A pre-college ends <strong>{store.routine.stageAEndDate}</strong> • MSc & SQLiteVerify begin <strong>{store.academic.startDate}</strong>
                </div>
              </div>
              <button
                type="button"
                className="btn q sm"
                onClick={() => {
                  const rolled = store.checkRollover();
                  window.dispatchEvent(
                    new CustomEvent('island:toast', {
                      detail: {
                        title: rolled ? 'Midnight rollover applied' : 'Already on latest IST date',
                        subtitle: `Current key: ${useIslandStore.getState().today.dateKey}`,
                        kind: 'info',
                      },
                    })
                  );
                }}
              >
                <RefreshCw size={14} />
                Check rollover
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTop: '1px solid var(--line)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Bell size={16} color="var(--acc)" />
                <div>
                  <div className="sm" style={{ fontWeight: 600 }}>Calendar Reminders</div>
                  <div className="xs mut">Browser permission: {notifPermission}</div>
                </div>
              </div>
              <button
                type="button"
                className={`btn sm ${notificationsWanted ? '' : 'q'}`}
                onClick={handleToggleNotifications}
              >
                {notificationsWanted ? 'Notifications On' : 'Enable Notifications'}
              </button>
            </div>
          </div>

          {/* PWA Install Guide */}
          <div
            style={{
              padding: 14,
              borderRadius: 16,
              background: 'var(--in)',
              border: '1px solid var(--line)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Smartphone size={16} color="var(--gold)" />
                <span style={{ fontWeight: 700, fontSize: 14 }}>Install as Offline App (PWA)</span>
              </div>
              {deferredInstallPrompt && (
                <button type="button" className="btn sm" onClick={onTriggerInstallPrompt}>
                  Install App
                </button>
              )}
            </div>
            <p className="xs mut">
              Desktop Chrome/Edge: click the install icon in the address bar. Android Chrome: Menu → Add to Home screen. iOS Safari: Share → Add to Home Screen.
            </p>
          </div>
        </div>
      )}

      {/* DATA, BACKUPS & EXPORTS TAB */}
      {tab === 'data' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* JSON Export & Import */}
          <div
            style={{
              padding: 14,
              borderRadius: 16,
              background: 'var(--in)',
              border: '1px solid var(--line)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 14 }}>Full JSON Backup & Restore</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn sm" onClick={handleExportJson}>
                <Download size={15} />
                Export JSON backup
              </button>

              <label className="btn q sm" style={{ cursor: 'pointer' }}>
                <Upload size={15} />
                Import JSON backup
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
              </label>

              {hasPreOverwriteBackup && (
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={handleRestorePreImportBackup}
                >
                  <RotateCcw size={14} />
                  Undo last import
                </button>
              )}
            </div>

            {importError && (
              <div
                role="alert"
                style={{
                  padding: 10,
                  borderRadius: 12,
                  background: 'rgba(255, 122, 122, 0.14)',
                  border: '1px solid var(--err)',
                  color: 'var(--err)',
                  fontSize: 13,
                }}
              >
                {importError}
              </div>
            )}

            {importPreview && (
              <div
                style={{
                  padding: 12,
                  borderRadius: 14,
                  background: 'var(--card)',
                  border: '1px solid var(--acc)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 14 }}>
                  Import Preview: {importPreview.profileName} (Schema v{importPreview.schemaVersion})
                </div>
                <div className="xs mut">
                  Level {importPreview.level} • {importPreview.xp.toLocaleString()} XP • {importPreview.habitsCount} habits • {importPreview.calendarCount} events • {importPreview.goalsCount} goals • {importPreview.academicSubjectsCount} college subjects • {importPreview.bankingSessionsCount} banking logs • {importPreview.researchProjectsCount} research projects • {importPreview.careerApplicationsCount} job apps
                </div>
                {duplicateSummary && (
                  <div className="xs" style={{ color: 'var(--gold)' }}>
                    Duplicate / overlap check: {duplicateSummary.overlappingHabits} matching habits, {duplicateSummary.overlappingEvents} calendar IDs, {duplicateSummary.overlappingGoals} goal IDs, {duplicateSummary.overlappingSubjects} subject IDs. Restoring replaces current state after saving an automatic pre-overwrite backup.
                  </div>
                )}
                {importPreview.warnings.map((w) => (
                  <div key={w} className="xs" style={{ color: 'var(--warn)' }}>
                    • {w}
                  </div>
                ))}
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => {
                      setImportRaw(null);
                      setImportPreview(null);
                      setImportMigrated(null);
                    }}
                  >
                    Cancel
                  </button>
                  <button type="button" className="btn sm" onClick={handleConfirmImport}>
                    Confirm & Restore Backup
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* CSV Exports */}
          <div
            style={{
              padding: 14,
              borderRadius: 16,
              background: 'var(--in)',
              border: '1px solid var(--line)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 14 }}>CSV Exports by Module</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="btn q sm"
                onClick={() =>
                  triggerFileDownload(
                    `calendar-${store.today.dateKey}.csv`,
                    exportCalendarCsv(store.calendar),
                    'text/csv;charset=utf-8'
                  )
                }
              >
                Calendar CSV
              </button>
              <button
                type="button"
                className="btn q sm"
                onClick={() =>
                  triggerFileDownload(
                    `banking-${store.today.dateKey}.csv`,
                    exportBankingCsv(store.banking),
                    'text/csv;charset=utf-8'
                  )
                }
              >
                Banking CSV
              </button>
              <button
                type="button"
                className="btn q sm"
                onClick={() =>
                  triggerFileDownload(
                    `research-sqliteverify-${store.today.dateKey}.csv`,
                    exportResearchCsv(store.research),
                    'text/csv;charset=utf-8'
                  )
                }
              >
                Research CSV
              </button>
              <button
                type="button"
                className="btn q sm"
                onClick={() =>
                  triggerFileDownload(
                    `career-pipeline-${store.today.dateKey}.csv`,
                    exportCareerCsv(store.career),
                    'text/csv;charset=utf-8'
                  )
                }
              >
                Career CSV
              </button>
              <button
                type="button"
                className="btn q sm"
                onClick={() =>
                  triggerFileDownload(
                    `academic-attendance-${store.today.dateKey}.csv`,
                    exportAcademicCsv(store.academic),
                    'text/csv;charset=utf-8'
                  )
                }
              >
                Academic CSV
              </button>
            </div>
          </div>

          {/* IndexedDB Snapshots */}
          <div
            style={{
              padding: 14,
              borderRadius: 16,
              background: 'var(--in)',
              border: '1px solid var(--line)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Database size={16} color="var(--acc)" />
              <span style={{ fontWeight: 700, fontSize: 14 }}>IndexedDB Snapshot Mirror</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn q sm" onClick={handleSaveIndexedDb}>
                Save IndexedDB Snapshot
              </button>
              <button type="button" className="btn q sm" onClick={handleLoadIndexedDb}>
                Restore from IndexedDB
              </button>
            </div>
            {idbInfo && <div className="xs mut">{idbInfo}</div>}
          </div>
        </div>
      )}

      {/* RESET & ABOUT TAB */}
      {tab === 'reset' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              padding: 14,
              borderRadius: 16,
              background: 'var(--in)',
              border: '1px solid var(--line)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={17} color="var(--ok)" />
              <span style={{ fontWeight: 700, fontSize: 14 }}>About & Data Privacy</span>
            </div>
            <p className="sm mut">
              My Tiny Island — Shayan's 2027 Planner runs 100% locally in your browser. All habits, academic attendance, SQLiteVerify research logs, banking sessions, career applications, and journal notes live in your localStorage and IndexedDB—with zero external tracking, zero accounts, and zero paywalls.
            </p>
          </div>

          <div
            style={{
              padding: 16,
              borderRadius: 16,
              background: 'rgba(255, 122, 122, 0.08)',
              border: '1px solid rgba(255, 122, 122, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--err)' }}>
              <AlertTriangle size={17} />
              <span style={{ fontWeight: 700, fontSize: 15 }}>Reset Application</span>
            </div>
            <p className="xs mut">
              This permanently clears all localStorage and IndexedDB planner data on this device. Export a JSON backup first if you want to keep your records.
            </p>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={resetAck}
                onChange={(e) => setResetAck(e.target.checked)}
              />
              <span className="xs">I understand this erases all local 2027 planner data.</span>
            </label>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                className="field"
                value={resetTyped}
                onChange={(e) => setResetTyped(e.target.value)}
                placeholder='Type "RESET" to confirm'
                aria-label="Type RESET to confirm reset"
                style={{ flex: 1, minWidth: 180 }}
              />
              <button
                type="button"
                className="btn sm"
                disabled={!resetAck || resetTyped.trim().toUpperCase() !== 'RESET'}
                onClick={handleResetAll}
                style={{ background: 'var(--err)', color: '#12080a' }}
              >
                <Trash2 size={15} />
                Reset Everything
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};
