import { RivalPersonaDef, RivalPersonaId } from '../types';

export const RIVAL_PERSONAS: Record<RivalPersonaId, RivalPersonaDef> = {
  kraken: {
    id: 'kraken',
    callsign: 'KRAKEN-09',
    title: 'Kinetic Vanguard Duelist',
    description:
      'Aggressive mid-range duelist who chains dashes between cover, pressures angles with the MK-IV Carbine, and swaps to the Enforcer Shotgun up close.',
    preferredWeapons: ['carbine', 'shotgun', 'revolver'],
    agilityMult: 1.08,
    accuracyMult: 1.0,
    dashCooldown: 3.4,
    armorColor: 0x3b82f6,
    visorColor: 0x00d2ff,
    accentHex: '#00D2FF',
  },
  valkyrie: {
    id: 'valkyrie',
    callsign: 'VALKYRIE-X',
    title: 'Apex Railgun Marksman',
    description:
      'High-ground specialist who takes jump-pads for elevated sightlines, snaps Railgun shots from range, and punishes predictable peeks.',
    preferredWeapons: ['railgun', 'revolver', 'carbine'],
    agilityMult: 1.15,
    accuracyMult: 1.18,
    dashCooldown: 3.0,
    armorColor: 0x8b5cf6,
    visorColor: 0xf59e0b,
    accentHex: '#A855F7',
  },
  reaper: {
    id: 'reaper',
    callsign: 'REAPER-7',
    title: 'Close-Quarters Breacher',
    description:
      'Relentless rush operative wielding the Vector SMG and SG-12 Shotgun, using slide-dashes and flank routes to collapse distance fast.',
    preferredWeapons: ['smg', 'shotgun', 'revolver'],
    agilityMult: 1.24,
    accuracyMult: 0.96,
    dashCooldown: 2.5,
    armorColor: 0xef4444,
    visorColor: 0xff3b5c,
    accentHex: '#FF3B5C',
  },
};

export const RIVAL_PERSONA_ORDER: RivalPersonaId[] = ['kraken', 'valkyrie', 'reaper'];
