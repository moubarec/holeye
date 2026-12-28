export type VatCheckState = 'VALID' | 'INVALID' | 'UNAVAILABLE' | 'NOT_CHECKED';

interface VatLike {
  vatValidated?: boolean | null;
  vatCheckStatus?: string | null;
}

/** One clear VIES state for the screens. A validated flag always wins over an older status. */
export function vatCheckState(profile: VatLike | null | undefined): VatCheckState {
  if (!profile) return 'NOT_CHECKED';
  if (profile.vatValidated) return 'VALID';
  switch (profile.vatCheckStatus) {
    case 'INVALID':
    case 'UNAVAILABLE':
      return profile.vatCheckStatus;
    default:
      return 'NOT_CHECKED';
  }
}

/** Tailwind tone classes by state (box border/background, text). */
export function vatCheckTone(state: VatCheckState): { box: string; text: string } {
  switch (state) {
    case 'VALID': return { box: 'border-emerald-200 bg-emerald-50', text: 'text-emerald-700' };
    case 'INVALID': return { box: 'border-red-200 bg-red-50', text: 'text-red-700' };
    default: return { box: 'border-amber-200 bg-amber-50', text: 'text-amber-700' };
  }
}
