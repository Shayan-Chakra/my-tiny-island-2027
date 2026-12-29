import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { IslandCanvas } from '../../island/IslandCanvas';
import type { IslandSceneHandle, IslandStateSnapshot } from '../../island/types';
import { audioEngine } from '../../services/audio';
import { useIslandStore } from '../../state/useIslandStore';

export interface LandingPageProps {
  onStartIsland: () => void;
  onBackToIsland: () => void;
}

interface StageCopy {
  headline: string;
  subline: string;
  badge: string;
}

function getCopyForDay(day: number): StageCopy {
  if (day <= 30) {
    return {
      headline: 'This is you on Day 1',
      subline: 'Cold. Dark. Just you and a tent. Now drag it.',
      badge: 'Frozen shore • Level 1',
    };
  }
  if (day <= 100) {
    return {
      headline: 'The snow starts to melt',
      subline: 'Small daily habits light the campfire. Your first cozy cabin appears.',
      badge: 'First light • Home unlocked',
    };
  }
  if (day <= 180) {
    return {
      headline: 'A harbor takes shape',
      subline: 'Books, workouts, and calm mornings turn ice into green hills and pine groves.',
      badge: 'Harbor town • Library & Gym',
    };
  }
  if (day <= 260) {
    return {
      headline: 'Golden hour on the water',
      subline: 'Cherry blossoms bloom, the café warms up, and the observatory watches the sky.',
      badge: 'Golden hour • Café & Observatory',
    };
  }
  if (day <= 330) {
    return {
      headline: 'Almost to the summit',
      subline: 'The greenhouse glows, the windmill turns, and every day leaves a mark on the year.',
      badge: 'Hillside • Greenhouse & Windmill',
    };
  }
  return {
    headline: 'You are not the same person',
    subline: 'The lighthouse is on. You finished the big one.',
    badge: 'Day 365 • Full 2027 Island Town',
  };
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onStartIsland,
  onBackToIsland,
}) => {
  const onboardingCompleted = useIslandStore((s) => s.onboarding.completed);
  const avatarAndPet = useIslandStore((s) => s.avatarAndPet);
  const musicOn = useIslandStore((s) => s.settings.musicOn);
  const updateSettings = useIslandStore((s) => s.updateSettings);
  const year = useIslandStore((s) => s.profile.year);

  const [day, setDay] = useState(1);
  const sceneRef = useRef<IslandSceneHandle | null>(null);

  useEffect(() => {
    document.body.classList.add('land');
    return () => {
      document.body.classList.remove('land');
    };
  }, []);

  const previewProgress = useMemo(() => (day - 1) / 364, [day]);
  const copy = useMemo(() => getCopyForDay(day), [day]);

  const snapshot: IslandStateSnapshot = useMemo(
    () => ({
      xp: Math.round(Math.pow(previewProgress, 1.35) * 45000),
      warmth: Math.round(4 + previewProgress * 96),
      dayProgress: previewProgress,
      themeMode: previewProgress < 0.14 ? 'night' : previewProgress < 0.36 ? 'auto' : 'day',
      year,
      avatar: avatarAndPet,
      pet: { type: avatarAndPet.petType, name: avatarAndPet.petName },
      goalCompleted: previewProgress >= 0.9,
      hasBeachChest: previewProgress >= 0.5,
      collectibles:
        previewProgress >= 0.75
          ? ['umbrella', 'sailboat', 'swan', 'balloon']
          : previewProgress >= 0.45
            ? ['umbrella', 'sailboat']
            : [],
      showFriendIslands: false,
    }),
    [previewProgress, year, avatarAndPet]
  );

  const handleToggleSound = () => {
    audioEngine.unlockFromGesture();
    updateSettings({ musicOn: !musicOn });
  };

  const handleSliderChange = (nextDay: number) => {
    setDay(nextDay);
    const p = (nextDay - 1) / 364;
    sceneRef.current?.previewDayProgress(p);
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100dvh', overflow: 'hidden' }}>
      <div id="stage" style={{ height: '100dvh', borderRadius: 0, border: 'none' }}>
        <IslandCanvas
          ref={sceneRef}
          state={snapshot}
          showBuiltInTooltip={false}
          onAvatarClick={() => sceneRef.current?.waveAvatar(true)}
          onPetClick={() => sceneRef.current?.hopPet()}
        />
      </div>

      {/* Top Bar */}
      <header
        style={{
          position: 'absolute',
          top: 16,
          left: 18,
          right: 18,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          pointerEvents: 'none',
          zIndex: 10,
        }}
      >
        <div className="chip" style={{ pointerEvents: 'auto' }}>
          <Sparkles size={15} color="#ffd15c" />
          <span>My Tiny Island • 2027</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, pointerEvents: 'auto' }}>
          <button
            type="button"
            className="chip"
            onClick={handleToggleSound}
            aria-label={musicOn ? 'Mute ambient sound' : 'Turn on ambient sound'}
          >
            {musicOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span className="chip-label">{musicOn ? 'Sound on' : 'Sound'}</span>
          </button>

          {onboardingCompleted && (
            <button type="button" className="btn sm" onClick={onBackToIsland}>
              <RotateCcw size={14} />
              Back to my island
            </button>
          )}
        </div>
      </header>

      {/* Bottom Interactive Story & Scrubber */}
      <section
        aria-label="Island 365-day transformation preview"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          padding: '48px 20px max(24px, env(safe-area-inset-bottom))',
          background:
            'linear-gradient(to top, rgba(7, 12, 24, 0.92) 0%, rgba(7, 12, 24, 0.65) 55%, transparent 100%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 14,
          zIndex: 10,
        }}
      >
        <div
          style={{
            padding: '5px 12px',
            borderRadius: 999,
            background: 'rgba(255, 209, 92, 0.16)',
            border: '1px solid rgba(255, 209, 92, 0.35)',
            color: '#ffd15c',
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          Day {day} of 365 • {copy.badge}
        </div>

        <h1
          style={{
            fontSize: 'clamp(28px, 5vw, 48px)',
            color: '#ffffff',
            maxWidth: 680,
          }}
        >
          {copy.headline}
        </h1>

        <p
          style={{
            fontSize: 'clamp(14px, 2.2vw, 17px)',
            color: '#d8e3f4',
            maxWidth: 540,
          }}
        >
          {copy.subline}
        </p>

        {/* Day 1 -> Day 365 Scrubber */}
        <div
          style={{
            width: 'min(520px, 100%)',
            padding: '12px 18px',
            borderRadius: 20,
            background: 'rgba(13, 21, 38, 0.78)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12,
              fontWeight: 700,
              color: '#9fb0c8',
            }}
          >
            <span>Day 1</span>
            <span style={{ color: '#ffd15c' }}>Drag through 2027</span>
            <span>Day 365</span>
          </div>
          <input
            id="yr"
            type="range"
            min={1}
            max={365}
            value={day}
            onChange={(e) => handleSliderChange(Number(e.target.value))}
            aria-label="Preview island progress from Day 1 to Day 365"
            style={{
              width: '100%',
              accentColor: '#ffd15c',
              cursor: 'pointer',
              height: 8,
            }}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 4 }}>
          {onboardingCompleted ? (
            <>
              <button
                type="button"
                className="btn w"
                onClick={onBackToIsland}
              >
                Back to my island
                <ArrowRight size={18} />
              </button>
              <button
                type="button"
                className="btn q"
                onClick={onStartIsland}
                style={{ minHeight: 50, padding: '12px 20px' }}
              >
                Re-run setup wizard
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn w"
              onClick={() => {
                audioEngine.unlockFromGesture();
                onStartIsland();
              }}
            >
              Start my island
              <ArrowRight size={18} />
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
