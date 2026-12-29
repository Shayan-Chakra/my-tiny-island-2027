import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Flame,
  Hand,
  Heart,
  ShieldCheck,
  Trash2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { PetSvg } from '../../island/fallbacks/PetSvg';
import { audioEngine } from '../../services/audio';
import { useIslandStore } from '../../state/useIslandStore';
import { computeWarmth } from '../../utils/warmth';

export interface FriendsViewProps {
  onOpenFriendDrawer: (friendId: string) => void;
}

const FRIEND_REWARD_MILESTONES = [
  { count: 1, title: 'Best friends tee', reward: 'Avatar outfit unlocked' },
  { count: 3, title: 'My Crew & Heart headband', reward: 'Trophy + Hat unlocked' },
  { count: 5, title: 'Balloons', reward: 'Avatar extra unlocked' },
];

export const FriendsView: React.FC<FriendsViewProps> = ({ onOpenFriendDrawer }) => {
  const profile = useIslandStore((s) => s.profile);
  const progression = useIslandStore((s) => s.progression);
  const today = useIslandStore((s) => s.today);
  const habits = useIslandStore((s) => s.habits);
  const friends = useIslandStore((s) => s.friends);

  const addFriendByCode = useIslandStore((s) => s.addFriendByCode);
  const removeFriend = useIslandStore((s) => s.removeFriend);
  const waveAtFriend = useIslandStore((s) => s.waveAtFriend);
  const sendWarmthToFriend = useIslandStore((s) => s.sendWarmthToFriend);
  const updateFriendsSettings = useIslandStore((s) => s.updateFriendsSettings);

  const [codeInput, setCodeInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const myWarmth = computeWarmth(today, habits);

  // Sum of last 7 logged days (or current today warmth if log empty)
  const myWeeklyWarmth = useMemo(() => {
    const entries = Object.entries(progression.log)
      .map(([day, w]) => ({ day: Number(day), w }))
      .sort((a, b) => b.day - a.day)
      .slice(0, 7);
    if (entries.length === 0) return myWarmth;
    return entries.reduce((acc, e) => acc + e.w, 0);
  }, [progression.log, myWarmth]);

  const leaderboard = useMemo(() => {
    const rows = [
      {
        id: 'me',
        name: `${profile.name} (You)`,
        level: progression.level,
        todayWarmth: myWarmth,
        weeklyWarmth: myWeeklyWarmth,
        isMe: true,
      },
      ...friends.list.map((f) => ({
        id: f.id,
        name: f.name,
        level: f.level,
        todayWarmth: f.todayWarmth,
        weeklyWarmth: f.weeklyWarmth,
        isMe: false,
      })),
    ];
    return rows.sort((a, b) => b.weeklyWarmth - a.weeklyWarmth);
  }, [profile.name, progression.level, myWarmth, myWeeklyWarmth, friends.list]);

  const handleCopyCode = async () => {
    audioEngine.playTap();
    try {
      await navigator.clipboard.writeText(friends.myCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      window.dispatchEvent(
        new CustomEvent('island:toast', {
          detail: { title: 'Island code copied', subtitle: friends.myCode, kind: 'success' },
        })
      );
    } catch {
      window.dispatchEvent(
        new CustomEvent('island:toast', {
          detail: { title: 'Your island code', subtitle: friends.myCode, kind: 'info' },
        })
      );
    }
  };

  const handleAddFriend = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addFriendByCode(codeInput, nameInput);
    if (!res.ok) {
      setError(res.error ?? 'Could not add friend.');
      return;
    }
    audioEngine.playComplete();
    setError('');
    setCodeInput('');
    setNameInput('');
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: {
          title: 'Friend island anchored!',
          subtitle: 'Added locally across your horizon.',
          kind: 'success',
        },
      })
    );
  };

  return (
    <div className="grid" aria-label="Friends view">
      {/* Local / Private Mode Notice Banner */}
      <section className="card c12" aria-label="Local private mode notice">
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 12,
            padding: 12,
            borderRadius: 16,
            background: 'rgba(142, 197, 255, 0.12)',
            border: '1px solid rgba(142, 197, 255, 0.35)',
          }}
        >
          <ShieldCheck size={22} color="var(--acc)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong style={{ fontSize: 15 }}>Local / Private Mode Active</strong>
            <p className="sm mut" style={{ marginTop: 2 }}>
              My Tiny Island runs 100% locally on your device with zero cloud servers or third-party tracking.
              Friend codes pair and preview friend islands locally on your horizon.
            </p>
          </div>
        </div>
      </section>

      {/* My Code & Add Friend */}
      <section className="card c5" aria-label="Island code pairing">
        <h3 style={{ fontSize: 19, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Users size={18} color="var(--acc)" />
          Your Island Code
        </h3>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '12px 14px',
            borderRadius: 16,
            background: 'var(--in)',
            border: '1px solid var(--line)',
          }}
        >
          <code style={{ fontSize: 19, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--gold)' }}>
            {friends.myCode}
          </code>
          <button type="button" className="btn q sm" onClick={handleCopyCode}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        <form onSubmit={handleAddFriend} style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6 }}>
          <div className="xs mut">Paste a friend&apos;s island code (or try a local code like <code>PAL-2027</code>)</div>
          <input
            type="text"
            className="field"
            placeholder="Friend island code (e.g., PAL-7K9M2X)"
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value);
              if (error) setError('');
            }}
          />
          <input
            type="text"
            className="field"
            placeholder="Friend display name (optional)"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
          />
          {error && (
            <div className="xs" role="alert" style={{ color: 'var(--err)', fontWeight: 600 }}>
              {error}
            </div>
          )}
          <button type="submit" className="btn">
            <UserPlus size={15} />
            Add friend island
          </button>
        </form>
      </section>

      {/* Friend Rewards (1 / 3 / 5) & Privacy Settings */}
      <section className="card c7" aria-label="Friend rewards and privacy">
        <div>
          <h3 style={{ fontSize: 19, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Trophy size={18} color="var(--gold)" />
            Crew Milestones
          </h3>
          <p className="xs mut">{friends.list.length} friend{friends.list.length === 1 ? '' : 's'} on your horizon</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
          {FRIEND_REWARD_MILESTONES.map((m) => {
            const unlocked = friends.list.length >= m.count;
            return (
              <div
                key={m.count}
                style={{
                  padding: 10,
                  borderRadius: 14,
                  background: unlocked ? 'rgba(91, 224, 165, 0.14)' : 'var(--in)',
                  border: unlocked ? '1px solid var(--ok)' : '1px solid var(--line)',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13 }}>
                  {unlocked ? '✅' : '🔒'} {m.count} Friend{m.count > 1 ? 's' : ''}
                </div>
                <div className="sm" style={{ fontWeight: 600, marginTop: 2 }}>{m.title}</div>
                <div className="xs mut">{m.reward}</div>
              </div>
            );
          })}
        </div>

        <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h4 style={{ fontSize: 15 }}>Privacy &amp; Horizon Preferences</h4>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <label className="sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input
                type="radio"
                name="friend-visibility"
                checked={friends.visibility === 'friends'}
                onChange={() => updateFriendsSettings({ visibility: 'friends' })}
              />
              Share warmth summary with friends
            </label>
            <label className="sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input
                type="radio"
                name="friend-visibility"
                checked={friends.visibility === 'me'}
                onChange={() => updateFriendsSettings({ visibility: 'me' })}
              />
              Only me (hidden)
            </label>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label className="sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={friends.hideColdDays}
                onChange={(e) => updateFriendsSettings({ hideColdDays: e.target.checked })}
              />
              Hide cold days (below 25 warmth) from horizon summary
            </label>
            <label className="sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={friends.showFriendIslands}
                onChange={(e) => updateFriendsSettings({ showFriendIslands: e.target.checked })}
              />
              Show friend islands in the 3D ocean
            </label>
            <label className="sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={friends.weeklyRaceOptIn}
                onChange={(e) => updateFriendsSettings({ weeklyRaceOptIn: e.target.checked })}
              />
              Participate in weekly warmth leaderboard
            </label>
          </div>
        </div>
      </section>

      {/* Friend Islands List */}
      <section className="card c7" aria-label="Friends list">
        <h3 style={{ fontSize: 19 }}>Islands Across the Water</h3>
        {friends.list.length === 0 ? (
          <div className="sm mut" style={{ padding: 20, borderRadius: 16, background: 'var(--in)', textAlign: 'center' }}>
            No friends added yet. Paste a friend code above to anchor their island in your ocean.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {friends.list.map((f) => (
              <div
                key={f.id}
                style={{
                  padding: 12,
                  borderRadius: 18,
                  background: 'var(--in)',
                  border: '1px solid var(--line)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: 14,
                    background: `${f.avatarColor}28`,
                    border: `1.5px solid ${f.avatarColor}`,
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <PetSvg petType={f.petType} warmth={f.todayWarmth} size={46} />
                </div>

                <div style={{ flex: 1, minWidth: 150 }}>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{f.name}</div>
                  <div className="xs mut">
                    Code <code>{f.code}</code> • Lv {f.level} • Today {f.todayWarmth} warmth
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn q sm"
                    onClick={() => {
                      waveAtFriend(f.id);
                      window.dispatchEvent(
                        new CustomEvent('island:toast', {
                          detail: { title: `Waved at ${f.name}!`, kind: 'info' },
                        })
                      );
                    }}
                  >
                    <Hand size={13} />
                    Wave
                  </button>
                  <button
                    type="button"
                    className="btn q sm"
                    onClick={() => {
                      sendWarmthToFriend(f.id);
                      window.dispatchEvent(
                        new CustomEvent('island:toast', {
                          detail: { title: `Sent +5 warmth to ${f.name}`, kind: 'success' },
                        })
                      );
                    }}
                  >
                    <Heart size={13} color="#ff7eb6" />
                    Warmth
                  </button>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => {
                      audioEngine.playTap();
                      onOpenFriendDrawer(f.id);
                    }}
                  >
                    Visit
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    aria-label={`Remove ${f.name}`}
                    onClick={() => {
                      audioEngine.playUndo();
                      removeFriend(f.id);
                    }}
                    style={{ color: 'var(--err)' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Weekly Warmth Leaderboard */}
      <section className="card c5" aria-label="Weekly warmth leaderboard">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h3 style={{ fontSize: 19, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Flame size={18} color="var(--hot)" />
            Weekly Warmth
          </h3>
          <span className="xs mut">{friends.weeklyRaceOptIn ? 'Active' : 'Opted out'}</span>
        </div>

        {!friends.weeklyRaceOptIn ? (
          <div className="sm mut" style={{ padding: 16, borderRadius: 14, background: 'var(--in)' }}>
            Weekly warmth leaderboard is paused in your privacy preferences.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {leaderboard.map((row, idx) => (
              <div
                key={row.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '9px 12px',
                  borderRadius: 14,
                  background: row.isMe ? 'color-mix(in srgb, var(--gold) 16%, var(--in))' : 'var(--in)',
                  border: row.isMe ? '1px solid var(--gold)' : '1px solid var(--line)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontWeight: 700, width: 22, color: idx === 0 ? 'var(--gold)' : 'var(--mut)' }}>
                    #{idx + 1}
                  </span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{row.name}</div>
                    <div className="xs mut">Lv {row.level} • Today {row.todayWarmth}</div>
                  </div>
                </div>
                <strong style={{ color: 'var(--gold)' }}>{row.weeklyWarmth}</strong>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
