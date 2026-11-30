import React from 'react';
import { GrenadeId, WeaponId } from '../engine/types';

interface WeaponIconProps {
  sourceKind: 'weapon' | 'grenade' | 'barrel' | 'vehicle';
  weaponId?: WeaponId;
  grenadeId?: GrenadeId;
  className?: string;
}

export const WeaponIcon: React.FC<WeaponIconProps> = ({
  sourceKind,
  weaponId = 'carbine',
  grenadeId,
  className = 'w-7 h-3.5',
}) => {
  if (sourceKind === 'vehicle') {
    return (
      <svg viewBox="0 0 36 16" fill="none" className={className} aria-hidden="true">
        <path
          d="M4 10.5H7.5L10.5 5H22.5L26 8.5H32V11.2H28.5C28.5 12.8 27.2 14 25.6 14C24 14 22.7 12.8 22.7 11.2H12.3C12.3 12.8 11 14 9.4 14C7.8 14 6.5 12.8 6.5 11.2H4V10.5Z"
          fill="currentColor"
        />
        <circle cx="9.4" cy="11.5" r="2.1" fill="#0D111A" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="25.6" cy="11.5" r="2.1" fill="#0D111A" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    );
  }

  if (sourceKind === 'barrel') {
    return (
      <svg viewBox="0 0 28 16" fill="none" className={className} aria-hidden="true">
        <rect x="7" y="2" width="14" height="12" rx="1.5" fill="currentColor" opacity="0.28" stroke="currentColor" strokeWidth="1.4" />
        <line x1="7" y1="6" x2="21" y2="6" stroke="currentColor" strokeWidth="1.3" />
        <line x1="7" y1="10" x2="21" y2="10" stroke="currentColor" strokeWidth="1.3" />
        <path d="M14 4L16.5 8H14.2L15 11.5L11.5 7.5H13.8L14 4Z" fill="currentColor" />
      </svg>
    );
  }

  if (sourceKind === 'grenade') {
    if (grenadeId === 'emp') {
      return (
        <svg viewBox="0 0 24 16" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="9" r="5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 3H14V5H10V3Z" fill="currentColor" />
          <path d="M12.5 6.2L10.5 9.2H12.2L11.5 11.8L13.8 8.7H12L12.5 6.2Z" fill="currentColor" />
        </svg>
      );
    }
    if (grenadeId === 'thermite') {
      return (
        <svg viewBox="0 0 24 16" fill="none" className={className} aria-hidden="true">
          <rect x="8.5" y="4" width="7" height="10" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 2H14V4H10V2Z" fill="currentColor" />
          <path d="M12 6.5C13.2 8 13.6 9.2 13.3 10.4C13 11.4 12.2 12 11.9 12C11.2 12 10.6 11.1 10.7 10.1C10.8 9.2 11.4 8.3 12 6.5Z" fill="currentColor" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 24 16" fill="none" className={className} aria-hidden="true">
        <ellipse cx="12" cy="9.5" rx="4.5" ry="5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M9.5 3H14.5V4.8H9.5V3Z" fill="currentColor" />
        <line x1="8" y1="9.5" x2="16" y2="9.5" stroke="currentColor" strokeWidth="1.2" />
        <line x1="12" y1="5" x2="12" y2="14" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    );
  }

  switch (weaponId) {
    case 'revolver':
      return (
        <svg viewBox="0 0 32 16" fill="none" className={className} aria-hidden="true">
          <path d="M5 12.5L7.8 7H12V4H26V6.2H18.5V8.6H12.4L9.2 13.2L5 12.5Z" fill="currentColor" />
          <circle cx="15" cy="6.6" r="2.1" fill="currentColor" opacity="0.55" />
        </svg>
      );
    case 'smg':
      return (
        <svg viewBox="0 0 34 16" fill="none" className={className} aria-hidden="true">
          <path d="M4 5.5H24V8.5H19V13H16.2V8.5H11.5L9.8 13H7L8.4 8.5H4V5.5Z" fill="currentColor" />
          <rect x="24" y="6" width="5.5" height="1.8" fill="currentColor" opacity="0.85" />
          <rect x="11" y="3.5" width="5" height="1.5" fill="currentColor" opacity="0.7" />
        </svg>
      );
    case 'shotgun':
      return (
        <svg viewBox="0 0 36 16" fill="none" className={className} aria-hidden="true">
          <path d="M3 10.5L7.5 6.5H20V4.5H33V6.8H21V9H14.5L10.5 12.5H3V10.5Z" fill="currentColor" />
          <rect x="20" y="7.5" width="9" height="1.8" fill="currentColor" opacity="0.7" />
        </svg>
      );
    case 'railgun':
      return (
        <svg viewBox="0 0 38 16" fill="none" className={className} aria-hidden="true">
          <path d="M2 7H16V4.5H35V6.2H19V7.5H35V9.2H18L14 11.5H8L6 13H2.5L4.5 9.2H2V7Z" fill="currentColor" />
          <rect x="14" y="2.8" width="7" height="1.4" fill="currentColor" opacity="0.8" />
        </svg>
      );
    case 'carbine':
    default:
      return (
        <svg viewBox="0 0 36 16" fill="none" className={className} aria-hidden="true">
          <path d="M3 6.5H23V5.5H32V7.2H23V9H17.5L19.5 13H16.5L14.8 9H9.5L7.5 12.8H4.5L6.2 9H3V6.5Z" fill="currentColor" />
          <rect x="11" y="4" width="6.5" height="1.6" fill="currentColor" opacity="0.8" />
        </svg>
      );
  }
};
