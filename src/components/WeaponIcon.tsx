import React from 'react';
import { getWeaponArchetype } from '../engine/data/weapons';
import { GrenadeId, WeaponId } from '../engine/types';

interface WeaponIconProps {
  sourceKind: 'weapon' | 'grenade' | 'barrel' | 'knife' | 'vehicle';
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
  if (sourceKind === 'knife') {
    return (
      <svg viewBox="0 0 32 16" fill="none" className={className} aria-hidden="true">
        <path
          d="M3 10.5H10.5V12.5H12.2V4.5H10.5V6.5H3V10.5Z"
          fill="currentColor"
          opacity="0.72"
        />
        <path
          d="M12.2 5.2L29.5 6.8L25.5 10.6H12.2V5.2Z"
          fill="currentColor"
        />
      </svg>
    );
  }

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

  const arch = getWeaponArchetype(weaponId);

  switch (arch) {
    case 'revolver':
      return (
        <svg viewBox="0 0 32 16" fill="none" className={className} aria-hidden="true">
          <path d="M5 12.5L7.8 7H12V4H26V6.2H18.5V8.6H12.4L9.2 13.2L5 12.5Z" fill="currentColor" />
          <circle cx="15" cy="6.6" r="2.1" fill="currentColor" opacity="0.55" />
        </svg>
      );
    case 'pistol':
      return (
        <svg viewBox="0 0 30 16" fill="none" className={className} aria-hidden="true">
          <path d="M6 5.2H24V7.8H14L11.5 13.4H8.2L10.3 8.2H6V5.2Z" fill="currentColor" />
          <rect x="24" y="5.6" width="3.5" height="1.8" fill="currentColor" opacity="0.7" />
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
    case 'p90':
      return (
        <svg viewBox="0 0 34 16" fill="none" className={className} aria-hidden="true">
          <path d="M4 6.2H25V8.8H21L19 12.5H14.5L13 9.2H9.5L7.5 12.5H4.2V6.2Z" fill="currentColor" />
          <rect x="9" y="4.2" width="14" height="1.7" fill="currentColor" opacity="0.75" />
          <rect x="25" y="6.8" width="4" height="1.4" fill="currentColor" opacity="0.85" />
        </svg>
      );
    case 'pump_shotgun':
      return (
        <svg viewBox="0 0 36 16" fill="none" className={className} aria-hidden="true">
          <path d="M3 10.5L7.5 6.5H20V4.5H33V6.8H21V9H14.5L10.5 12.5H3V10.5Z" fill="currentColor" />
          <rect x="20" y="7.5" width="9" height="1.8" fill="currentColor" opacity="0.7" />
        </svg>
      );
    case 'mag_shotgun':
      return (
        <svg viewBox="0 0 38 16" fill="none" className={className} aria-hidden="true">
          <path d="M3 6.2H24V5.2H33V7.1H24V8.8H19.5L21 13.5H17.5L16.2 8.8H10.5L8.4 12.8H5.5L7.2 8.8H3V6.2Z" fill="currentColor" />
          <rect x="24" y="7.5" width="5.5" height="1.5" fill="currentColor" opacity="0.65" />
        </svg>
      );
    case 'double_barrel':
      return (
        <svg viewBox="0 0 38 16" fill="none" className={className} aria-hidden="true">
          <path d="M2 10.8L7.5 6.8H16.5V4.8H35V6.2H18V6.8H35V8.2H17.5L13.2 9.4L8.5 12.6H2V10.8Z" fill="currentColor" />
        </svg>
      );
    case 'ak':
      return (
        <svg viewBox="0 0 38 16" fill="none" className={className} aria-hidden="true">
          <path d="M2 10.2L7.5 6.4H22.5V5.5H34V7H23V8.6H19.5C19.5 11.2 21 12.6 22.8 13.8L19.8 14.3C17.8 12.8 16.8 11 16.6 8.6H11.5L9.6 12.8H6.8L8.2 8.6H4L2 10.2Z" fill="currentColor" />
        </svg>
      );
    case 'bullpup':
      return (
        <svg viewBox="0 0 36 16" fill="none" className={className} aria-hidden="true">
          <path d="M4 6.2H24V5.2H32V7H24V8.8H15.5L14 12.8H11L12.4 8.8H8.5L9.5 13H6.5L5.4 8.8H4V6.2Z" fill="currentColor" />
          <rect x="13" y="3.8" width="6.5" height="1.6" fill="currentColor" opacity="0.8" />
        </svg>
      );
    case 'dmr':
      return (
        <svg viewBox="0 0 40 16" fill="none" className={className} aria-hidden="true">
          <path d="M2 10L7 6.5H21V5.4H37V6.8H22V8.6H17.5L18.2 12.4H15.4L14.8 8.6H10L7.8 12.4H4.8L6.4 8.6H2V10Z" fill="currentColor" />
          <rect x="12" y="3.2" width="7.5" height="1.8" rx="0.5" fill="currentColor" opacity="0.85" />
        </svg>
      );
    case 'lmg':
      return (
        <svg viewBox="0 0 40 16" fill="none" className={className} aria-hidden="true">
          <path d="M2 6.2H25V5.2H36V6.8H25V8.8H22V13.4H14.5V8.8H10.5L8.6 12.8H5.8L7.4 8.8H2V6.2Z" fill="currentColor" />
          <rect x="15.5" y="9.2" width="5.5" height="3.6" rx="0.6" fill="currentColor" opacity="0.5" />
          <line x1="28" y1="8.8" x2="31" y2="12.6" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case 'minigun':
      return (
        <svg viewBox="0 0 42 16" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="4.5" width="14" height="7" rx="1.2" fill="currentColor" />
          <rect x="18" y="5" width="20" height="1.4" fill="currentColor" opacity="0.9" />
          <rect x="18" y="7.2" width="20" height="1.4" fill="currentColor" opacity="0.9" />
          <rect x="18" y="9.4" width="20" height="1.4" fill="currentColor" opacity="0.9" />
          <path d="M8 11.5H15L14 14H9L8 11.5Z" fill="currentColor" opacity="0.7" />
        </svg>
      );
    case 'launcher':
      return (
        <svg viewBox="0 0 42 16" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="5" width="32" height="4.4" rx="1" fill="currentColor" />
          <path d="M35 4.2L39 7.2L35 10.2V4.2Z" fill="currentColor" opacity="0.85" />
          <path d="M12 9.4H15L14 13.4H11L12 9.4Z" fill="currentColor" />
          <path d="M22 9.4H25L24.5 12.8H21.5L22 9.4Z" fill="currentColor" />
        </svg>
      );
    case 'railgun':
      return (
        <svg viewBox="0 0 38 16" fill="none" className={className} aria-hidden="true">
          <path d="M2 7H16V4.5H35V6.2H19V7.5H35V9.2H18L14 11.5H8L6 13H2.5L4.5 9.2H2V7Z" fill="currentColor" />
          <rect x="14" y="2.8" width="7" height="1.4" fill="currentColor" opacity="0.8" />
        </svg>
      );
    case 'sniper':
      return (
        <svg viewBox="0 0 42 16" fill="none" className={className} aria-hidden="true">
          <path d="M2 10.5L6.5 6.8H19V5.4H39V6.8H21V8.8H15.5L14.5 12H12L12.8 8.8H9L6.8 12.2H2V10.5Z" fill="currentColor" />
          <rect x="11" y="2.5" width="9.5" height="2" rx="0.6" fill="currentColor" opacity="0.88" />
          <rect x="37" y="4.8" width="3" height="2.4" fill="currentColor" opacity="0.75" />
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
