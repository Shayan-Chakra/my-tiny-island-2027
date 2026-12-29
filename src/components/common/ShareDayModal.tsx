import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Flame, Sparkles } from 'lucide-react';
import { useIslandStore } from '../../state/useIslandStore';
import { formatDisplayDate } from '../../utils/date';
import { getWarmthStatusLabel } from '../../utils/warmth';
import { getLevelForXp, PETS_CATALOG } from '../../utils/xp';
import { Modal } from './Modal';

export interface ShareDayModalProps {
  open: boolean;
  onClose: () => void;
  captureSnapshot: () => string | null;
}

const MOOD_LABELS = ['Rough', 'Low', 'Okay', 'Good', 'Bright'] as const;

export const ShareDayModal: React.FC<ShareDayModalProps> = ({
  open,
  onClose,
  captureSnapshot,
}) => {
  const profile = useIslandStore((s) => s.profile);
  const progression = useIslandStore((s) => s.progression);
  const today = useIslandStore((s) => s.today);
  const habits = useIslandStore((s) => s.habits);
  const avatarAndPet = useIslandStore((s) => s.avatarAndPet);
  const getWarmth = useIslandStore((s) => s.getWarmth);

  const [copied, setCopied] = useState(false);

  const snapshotUrl = useMemo(() => {
    if (!open) return null;
    return captureSnapshot();
  }, [open, captureSnapshot]);

  const warmth = getWarmth();
  const levelDef = getLevelForXp(progression.xp);
  const habitsDone = habits.filter((h) => (today.habitProgress[h.id] ?? 0) >= h.target).length;
  const top3Done = today.top3.filter((t) => t.done).length;
  const petMeta = PETS_CATALOG.find((p) => p.id === avatarAndPet.petType);

  const dayLabel =
    progression.dayIndex > 0 ? `Day ${progression.dayIndex} of 365` : 'Pre-2027 Prep';

  const summaryText = [
    `🏝️ ${profile.name}'s Tiny Island — ${formatDisplayDate(today.dateKey)} (${dayLabel})`,
    `🔥 Warmth: ${warmth}/100 (${getWarmthStatusLabel(warmth)})`,
    `⭐ Level ${levelDef.level} (${levelDef.name}) • ${progression.xp.toLocaleString()} XP`,
    `✅ Habits: ${habitsDone}/${habits.length} • 💧 Water: ${today.water}/8 • 🎯 Top 3: ${top3Done}/3`,
    today.sleep > 0 ? `🌙 Sleep: ${today.sleep}h` : null,
    today.mood !== null ? `😊 Mood: ${MOOD_LABELS[today.mood]}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      window.dispatchEvent(
        new CustomEvent('island:toast', {
          detail: { title: 'Day summary copied to clipboard', kind: 'success' },
        })
      );
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.dispatchEvent(
        new CustomEvent('island:toast', {
          detail: { title: 'Could not access clipboard', kind: 'warn' },
        })
      );
    }
  };

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const finishDraw = (img?: HTMLImageElement) => {
      const grad = ctx.createLinearGradient(0, 0, 960, 600);
      grad.addColorStop(0, '#0b1220');
      grad.addColorStop(1, '#1d2b49');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 960, 600);

      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(36, 36, 520, 528, 28);
        ctx.clip();
        ctx.drawImage(img, 36, 36, 520, 528);
        ctx.restore();
      }

      const rightX = img ? 588 : 56;
      ctx.fillStyle = '#ffd15c';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`MY TINY ISLAND • ${dayLabel.toUpperCase()}`, rightX, 78);

      ctx.fillStyle = '#eef3fb';
      ctx.font = '700 34px Georgia, serif';
      ctx.fillText(`${profile.name}'s Day`, rightX, 126);

      ctx.fillStyle = '#9fb0c8';
      ctx.font = '500 18px system-ui, sans-serif';
      ctx.fillText(formatDisplayDate(today.dateKey), rightX, 160);

      ctx.fillStyle = '#141e30';
      ctx.beginPath();
      ctx.roundRect(rightX, 190, img ? 332 : 848, 124, 20);
      ctx.fill();

      ctx.fillStyle = '#ff8a5c';
      ctx.font = '700 46px Georgia, serif';
      ctx.fillText(`${warmth}/100`, rightX + 24, 256);

      ctx.fillStyle = '#eef3fb';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(getWarmthStatusLabel(warmth), rightX + 24, 290);

      const lines = [
        `Level ${levelDef.level} • ${levelDef.name} (${progression.xp.toLocaleString()} XP)`,
        `Habits: ${habitsDone}/${habits.length} completed`,
        `Water: ${today.water}/8 glasses • Top 3: ${top3Done}/3`,
        today.sleep > 0 ? `Sleep logged: ${today.sleep} hours` : 'Sleep: not logged yet',
        avatarAndPet.petType !== 'none'
          ? `Companion: ${avatarAndPet.petName || petMeta?.name || avatarAndPet.petType}`
          : 'Solo explorer',
      ];
      ctx.fillStyle = '#dbe5f5';
      ctx.font = '500 18px system-ui, sans-serif';
      lines.forEach((line, idx) => {
        ctx.fillText(line, rightX, 362 + idx * 38);
      });

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `tiny-island-${today.dateKey}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };

    if (snapshotUrl) {
      const img = new Image();
      img.onload = () => finishDraw(img);
      img.onerror = () => finishDraw();
      img.src = snapshotUrl;
    } else {
      finishDraw();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share my day"
      subtitle={`${formatDisplayDate(today.dateKey)} • ${dayLabel}`}
      maxWidth={620}
      footer={
        <>
          <button type="button" className="btn q" onClick={handleCopy}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Copied' : 'Copy summary'}
          </button>
          <button type="button" className="btn" onClick={handleDownloadPng}>
            <Download size={16} />
            Download card PNG
          </button>
        </>
      }
    >
      <div
        style={{
          borderRadius: 22,
          overflow: 'hidden',
          border: '1px solid var(--line)',
          background: 'linear-gradient(155deg, #101a2e, #1d2b48)',
        }}
      >
        {snapshotUrl && (
          <div style={{ height: 220, overflow: 'hidden', position: 'relative' }}>
            <img
              src={snapshotUrl}
              alt="3D island snapshot"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(to top, rgba(16,26,46,0.92), transparent 55%)',
              }}
            />
          </div>
        )}

        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div>
              <div className="xs" style={{ color: 'var(--gold)', fontWeight: 700, letterSpacing: '0.06em' }}>
                {dayLabel.toUpperCase()}
              </div>
              <h3 style={{ fontSize: 24, marginTop: 2 }}>{profile.name}'s Tiny Island</h3>
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 14px',
                borderRadius: 999,
                background: 'rgba(255, 209, 92, 0.14)',
                border: '1px solid rgba(255, 209, 92, 0.35)',
              }}
            >
              <Flame size={18} color="#ffd15c" />
              <span style={{ fontWeight: 800, fontSize: 18 }}>{warmth}/100</span>
              <span className="xs mut">{getWarmthStatusLabel(warmth)}</span>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: 10,
            }}
          >
            <div style={{ padding: 12, borderRadius: 14, background: 'rgba(255,255,255,0.05)' }}>
              <div className="xs mut">Level</div>
              <div style={{ fontWeight: 700, marginTop: 2 }}>
                Lv {levelDef.level} • {levelDef.name}
              </div>
            </div>
            <div style={{ padding: 12, borderRadius: 14, background: 'rgba(255,255,255,0.05)' }}>
              <div className="xs mut">Total XP</div>
              <div style={{ fontWeight: 700, marginTop: 2 }}>
                <Sparkles size={13} style={{ display: 'inline', marginRight: 4 }} color="#ffd15c" />
                {progression.xp.toLocaleString()} XP
              </div>
            </div>
            <div style={{ padding: 12, borderRadius: 14, background: 'rgba(255,255,255,0.05)' }}>
              <div className="xs mut">Habits & Top 3</div>
              <div style={{ fontWeight: 700, marginTop: 2 }}>
                {habitsDone}/{habits.length} • {top3Done}/3
              </div>
            </div>
            <div style={{ padding: 12, borderRadius: 14, background: 'rgba(255,255,255,0.05)' }}>
              <div className="xs mut">Hydration & Sleep</div>
              <div style={{ fontWeight: 700, marginTop: 2 }}>
                {today.water}/8 💧 {today.sleep > 0 ? `• ${today.sleep}h 🌙` : ''}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
