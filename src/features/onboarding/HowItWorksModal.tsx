import React from 'react';
import { Briefcase, Clock, Flame, Sparkles } from 'lucide-react';
import { Modal } from '../../components/common/Modal';

export interface HowItWorksModalProps {
  open: boolean;
  onClose: () => void;
  profileName: string;
}

export const HowItWorksModal: React.FC<HowItWorksModalProps> = ({
  open,
  onClose,
  profileName,
}) => {
  const cards = [
    {
      icon: <Flame size={20} color="#ff8a5c" />,
      title: '1. Daily Warmth melts the snow',
      body: 'Check off your habits, drink water, pick Top 3 priorities, and log sleep & mood. Reaching 100 Warmth turns your island sunny and bright.',
    },
    {
      icon: <Sparkles size={20} color="#ffd15c" />,
      title: '2. XP unlocks your 3D town',
      body: 'Every action earns XP across 12 levels—raising Your Home, Library, Gym, Café, Observatory, Greenhouse, and finally the Lighthouse.',
    },
    {
      icon: <Briefcase size={20} color="#8ec5ff" />,
      title: '3. Built-in 2027 Workbench',
      body: 'Track MSc Digital Forensics attendance (from Jan 19, 2027), 5 Banking subjects, SQLiteVerify research stopwatch, Cybersecurity applications, Routine & Journal.',
    },
    {
      icon: <Clock size={20} color="#5be0a5" />,
      title: '4. Midnight rollover in IST',
      body: 'At midnight Asia/Kolkata, today’s warmth is archived into your 365-day mosaic while your cumulative XP, streaks, and workbench logs stay safe.',
    },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Welcome to your island, ${profileName}`}
      subtitle="Here is how your 2027 planner works in 30 seconds"
      maxWidth={600}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          Step onto Today Dashboard
        </button>
      }
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 12,
        }}
      >
        {cards.map((card) => (
          <div
            key={card.title}
            style={{
              padding: 16,
              borderRadius: 18,
              background: 'var(--in)',
              border: '1px solid var(--line)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {card.icon}
              <h3 style={{ fontSize: 15 }}>{card.title}</h3>
            </div>
            <p className="sm mut">{card.body}</p>
          </div>
        ))}
      </div>
    </Modal>
  );
};
