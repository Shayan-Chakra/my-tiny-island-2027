import type { IslandState } from '../types/island';

export const STORAGE_KEYS = {
  PRIMARY: 'locked-in-island-v2',
  BACKUP_BEFORE: 'locked-in-island-v2-before',
  ONBOARDING_DRAFT: 'tiny-island-answers',
  PASS: 'tiny-island-pass',
} as const;

export interface OnboardingDraft {
  step: number;
  answers: Record<string, unknown>;
  updatedAt: number;
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function clearAllPlannerStorage(): void {
  const ls = getSafeStorage();
  if (!ls) return;
  ls.removeItem(STORAGE_KEYS.PRIMARY);
  ls.removeItem(STORAGE_KEYS.BACKUP_BEFORE);
  ls.removeItem(STORAGE_KEYS.ONBOARDING_DRAFT);
  ls.removeItem(STORAGE_KEYS.PASS);
}

/**
 * Checks for `?new` query param on startup and resets localStorage cleanly.
 */
export function consumeResetQueryParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (!params.has('new')) return false;
    clearAllPlannerStorage();
    params.delete('new');
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
    return true;
  } catch {
    return false;
  }
}

export function readRawState(): unknown | null {
  const ls = getSafeStorage();
  if (!ls) return null;
  try {
    const raw = ls.getItem(STORAGE_KEYS.PRIMARY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writePrimaryState(state: IslandState): boolean {
  const ls = getSafeStorage();
  if (!ls) return false;
  try {
    ls.setItem(STORAGE_KEYS.PRIMARY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function saveBackupBeforeOverwrite(state: IslandState): boolean {
  const ls = getSafeStorage();
  if (!ls) return false;
  try {
    ls.setItem(STORAGE_KEYS.BACKUP_BEFORE, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function readBackupBeforeOverwrite(): unknown | null {
  const ls = getSafeStorage();
  if (!ls) return null;
  try {
    const raw = ls.getItem(STORAGE_KEYS.BACKUP_BEFORE);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function readOnboardingDraft(): OnboardingDraft | null {
  const ls = getSafeStorage();
  if (!ls) return null;
  try {
    const raw = ls.getItem(STORAGE_KEYS.ONBOARDING_DRAFT);
    return raw ? (JSON.parse(raw) as OnboardingDraft) : null;
  } catch {
    return null;
  }
}

export function writeOnboardingDraft(draft: OnboardingDraft): void {
  const ls = getSafeStorage();
  if (!ls) return;
  try {
    ls.setItem(STORAGE_KEYS.ONBOARDING_DRAFT, JSON.stringify(draft));
  } catch {
    // Ignore quota errors on draft
  }
}

export function clearOnboardingDraft(): void {
  const ls = getSafeStorage();
  if (!ls) return;
  ls.removeItem(STORAGE_KEYS.ONBOARDING_DRAFT);
}

export function subscribeCrossTabSync(onExternalUpdate: (raw: unknown) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: StorageEvent) => {
    if (event.key === STORAGE_KEYS.PRIMARY && event.newValue) {
      try {
        onExternalUpdate(JSON.parse(event.newValue));
      } catch {
        // Ignore malformed external value
      }
    }
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}
