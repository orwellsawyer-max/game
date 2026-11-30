import { SectorDefinition, SectorId, WaveDefinition } from '../types';

export const SECTORS: Record<SectorId, SectorDefinition> = {
  foundry: {
    id: 'foundry',
    name: 'Sector 01: Foundry Hangar',
    location: 'Orbital Smelting Deck B',
    environmentType: 'indoor',
    description:
      'Heavy industrial refinery hall anchored by a central slag reactor, twin elevated gantry catwalks, and stacked tungsten shipping containers.',
    tacticalSummary:
      'Tight mid-range sightlines with high-ground catwalks, explosive fuel drums near choke points, and ample pillar cover.',
    arenaWidth: 64,
    arenaDepth: 64,
    skyColor: 0x2a364a,
    fogColor: 0x2a364a,
    fogDensity: 0.0028,
    ambientSkyColor: 0xe2e8f0,
    ambientGroundColor: 0x64748b,
    sunColor: 0xffedd5,
    sunIntensity: 2.6,
    sunPosition: { x: 18, y: 34, z: 14 },
    accentColorHex: '#F59E0B',
    playerSpawn: { x: 0, y: 0, z: 23 },
    playerYaw: 0,
    colliders: [
      { id: 'f_wall_n', x: 0, y: 0, z: -32, width: 66, height: 12, depth: 2, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'f_wall_s', x: 0, y: 0, z: 32, width: 66, height: 12, depth: 2, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'f_wall_w', x: -32, y: 0, z: 0, width: 2, height: 12, depth: 64, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'f_wall_e', x: 32, y: 0, z: 0, width: 2, height: 12, depth: 64, materialType: 'wall', walkableTop: false, castsShadow: true },

      { id: 'f_center_deck', x: 0, y: 0, z: 0, width: 14, height: 1.2, depth: 14, materialType: 'steel', walkableTop: true, castsShadow: true, trimColor: 0xf59e0b },
      { id: 'f_center_core', x: 0, y: 1.2, z: 0, width: 3.4, height: 7.5, depth: 3.4, materialType: 'pillar', walkableTop: false, castsShadow: true, trimColor: 0xf59e0b },

      { id: 'f_pillar_nw', x: -13, y: 0, z: -13, width: 3.2, height: 11, depth: 3.2, materialType: 'pillar', walkableTop: false, castsShadow: true },
      { id: 'f_pillar_ne', x: 13, y: 0, z: -13, width: 3.2, height: 11, depth: 3.2, materialType: 'pillar', walkableTop: false, castsShadow: true },
      { id: 'f_pillar_sw', x: -13, y: 0, z: 13, width: 3.2, height: 11, depth: 3.2, materialType: 'pillar', walkableTop: false, castsShadow: true },
      { id: 'f_pillar_se', x: 13, y: 0, z: 13, width: 3.2, height: 11, depth: 3.2, materialType: 'pillar', walkableTop: false, castsShadow: true },

      { id: 'f_catwalk_w', x: -24, y: 0, z: 0, width: 8, height: 3.2, depth: 34, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0xf59e0b },
      { id: 'f_catwalk_e', x: 24, y: 0, z: 0, width: 8, height: 3.2, depth: 34, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0xf59e0b },
      { id: 'f_bridge_n', x: 0, y: 0, z: -23, width: 28, height: 3.2, depth: 6, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0xf59e0b },

      { id: 'f_crate_1', x: -9, y: 0, z: 18, width: 4.5, height: 2.2, depth: 2.6, materialType: 'crate', walkableTop: true, castsShadow: true },
      { id: 'f_crate_2', x: 9, y: 0, z: 18, width: 4.5, height: 2.2, depth: 2.6, materialType: 'crate', walkableTop: true, castsShadow: true },
      { id: 'f_crate_3', x: -16, y: 0, z: 3, width: 2.6, height: 2.1, depth: 5.2, materialType: 'crate', walkableTop: true, castsShadow: true },
      { id: 'f_crate_4', x: 16, y: 0, z: -3, width: 2.6, height: 2.1, depth: 5.2, materialType: 'crate', walkableTop: true, castsShadow: true },
      { id: 'f_crate_5', x: -5, y: 0, z: -12, width: 3.5, height: 1.8, depth: 2.2, materialType: 'crate', walkableTop: true, castsShadow: true },
      { id: 'f_crate_6', x: 5, y: 0, z: -12, width: 3.5, height: 1.8, depth: 2.2, materialType: 'crate', walkableTop: true, castsShadow: true },
      { id: 'f_crate_high_w', x: -24, y: 3.2, z: -6, width: 2.4, height: 1.4, depth: 2.4, materialType: 'crate', walkableTop: true, castsShadow: true },
      { id: 'f_crate_high_e', x: 24, y: 3.2, z: 6, width: 2.4, height: 1.4, depth: 2.4, materialType: 'crate', walkableTop: true, castsShadow: true },

      { id: 'f_bar_s', x: 0, y: 0, z: 12.5, width: 5.6, height: 1.25, depth: 0.9, materialType: 'steel', walkableTop: true, castsShadow: true },
      { id: 'f_bar_n', x: 0, y: 0, z: -12.5, width: 5.6, height: 1.25, depth: 0.9, materialType: 'steel', walkableTop: true, castsShadow: true },
    ],
    ramps: [
      { id: 'f_ramp_center_s', x: 0, yBottom: 0, yTop: 1.2, z: 9, width: 4.5, length: 4, axis: 'z', direction: -1, materialType: 'steel' },
      { id: 'f_ramp_center_n', x: 0, yBottom: 0, yTop: 1.2, z: -9, width: 4.5, length: 4, axis: 'z', direction: 1, materialType: 'steel' },
      { id: 'f_ramp_w_s', x: -24, yBottom: 0, yTop: 3.2, z: 21.5, width: 5.2, length: 9, axis: 'z', direction: -1, materialType: 'steel' },
      { id: 'f_ramp_e_s', x: 24, yBottom: 0, yTop: 3.2, z: 21.5, width: 5.2, length: 9, axis: 'z', direction: -1, materialType: 'steel' },
      { id: 'f_ramp_n_w', x: -18, yBottom: 0, yTop: 3.2, z: -23, width: 5, length: 8, axis: 'x', direction: 1, materialType: 'steel' },
      { id: 'f_ramp_n_e', x: 18, yBottom: 0, yTop: 3.2, z: -23, width: 5, length: 8, axis: 'x', direction: -1, materialType: 'steel' },
    ],
    jumpPads: [
      { id: 'f_jp_w', x: -17, y: 0, z: -18, radius: 1.6, boostY: 13.5, boostForward: 4, color: 0xf59e0b },
      { id: 'f_jp_e', x: 17, y: 0, z: -18, radius: 1.6, boostY: 13.5, boostForward: 4, color: 0xf59e0b },
    ],
    barrels: [
      { id: 'f_brl_1', x: -8, y: 0, z: 6 },
      { id: 'f_brl_2', x: 8, y: 0, z: -6 },
      { id: 'f_brl_3', x: -17.5, y: 0, z: 12 },
      { id: 'f_brl_4', x: 17.5, y: 0, z: 12 },
      { id: 'f_brl_5', x: 0, y: 3.2, z: -21 },
    ],
    pickups: [
      { id: 'f_pk_hp_1', kind: 'health', x: -24, y: 3.2, z: 0, respawnTime: 18, amount: 40 },
      { id: 'f_pk_sh_1', kind: 'shield', x: 24, y: 3.2, z: 0, respawnTime: 18, amount: 45 },
      { id: 'f_pk_am_1', kind: 'ammo', x: -10, y: 0, z: 22, respawnTime: 14, amount: 1 },
      { id: 'f_pk_am_2', kind: 'ammo', x: 10, y: 0, z: -17, respawnTime: 14, amount: 1 },
      { id: 'f_pk_od_1', kind: 'overdrive', x: 0, y: 1.2, z: 5.2, respawnTime: 32, amount: 12 },
    ],
    enemySpawns: [
      { id: 'f_sp_1', x: -20, y: 0, z: -26, tier: 'ground' },
      { id: 'f_sp_2', x: 20, y: 0, z: -26, tier: 'ground' },
      { id: 'f_sp_3', x: 0, y: 3.2, z: -23, tier: 'elevated' },
      { id: 'f_sp_4', x: -24, y: 3.2, z: -11, tier: 'elevated' },
      { id: 'f_sp_5', x: 24, y: 3.2, z: -11, tier: 'elevated' },
      { id: 'f_sp_6', x: -19, y: 0, z: 0, tier: 'ground' },
      { id: 'f_sp_7', x: 19, y: 0, z: 0, tier: 'ground' },
      { id: 'f_sp_8', x: -12, y: 4.5, z: -18, tier: 'air' },
      { id: 'f_sp_9', x: 12, y: 4.5, z: -18, tier: 'air' },
      { id: 'f_sp_boss', x: 0, y: 0, z: -17, tier: 'boss' },
    ],
    accentLights: [
      { x: 0, y: 7, z: 0, color: 0xf59e0b, intensity: 22, distance: 26 },
      { x: -24, y: 6.5, z: 0, color: 0xfb923c, intensity: 14, distance: 22 },
      { x: 24, y: 6.5, z: 0, color: 0xfb923c, intensity: 14, distance: 22 },
      { x: 0, y: 7, z: -22, color: 0x38bdf8, intensity: 16, distance: 24 },
    ],
    waves: [
      {
        waveNumber: 1,
        title: 'Perimeter Breach',
        subtitle: 'Recon drones and forward infantry entering the refinery floor.',
        entries: [
          { enemyType: 'drone', count: 2, spawnDelay: 0.4 },
          { enemyType: 'interceptor', count: 2, spawnDelay: 0.5 },
          { enemyType: 'trooper', count: 3, spawnDelay: 0.7 },
        ],
        bonusScore: 400,
      },
      {
        waveNumber: 2,
        title: 'Shock Phalanx',
        subtitle: 'Riot Breachers and Phantom Stalkers flanking from the side gantries.',
        entries: [
          { enemyType: 'trooper', count: 3, spawnDelay: 0.5 },
          { enemyType: 'stalker', count: 2, spawnDelay: 0.8 },
          { enemyType: 'breacher', count: 2, spawnDelay: 0.9 },
          { enemyType: 'sniper', count: 1, spawnDelay: 1.2 },
        ],
        bonusScore: 650,
      },
      {
        waveNumber: 3,
        title: 'Heavy Suppression',
        subtitle: 'Aegis Juggernaut and Valkyrie Gunship converging on the reactor lane.',
        entries: [
          { enemyType: 'interceptor', count: 3, spawnDelay: 0.4 },
          { enemyType: 'gunship', count: 1, spawnDelay: 0.9 },
          { enemyType: 'breacher', count: 2, spawnDelay: 0.8 },
          { enemyType: 'heavy', count: 1, spawnDelay: 1.4 },
          { enemyType: 'sniper', count: 1, spawnDelay: 1.1 },
        ],
        bonusScore: 950,
      },
      {
        waveNumber: 4,
        title: 'Foundry Lockdown',
        subtitle: 'Overseer Warden command unit active with siege mortar support.',
        entries: [
          { enemyType: 'warden', count: 1, spawnDelay: 0.5 },
          { enemyType: 'artillery', count: 1, spawnDelay: 1.0 },
          { enemyType: 'trooper', count: 4, spawnDelay: 0.8 },
          { enemyType: 'drone', count: 3, spawnDelay: 1.0 },
        ],
        bonusScore: 1800,
      },
    ],
  },

  cryo: {
    id: 'cryo',
    name: 'Sector 02: Cryo Conduit',
    location: 'Sub-Zero Research Atrium',
    environmentType: 'atrium',
    description:
      'High-ceiling thermal research atrium split by twin coolant channels, central crystal containment deck, and elevated sniper balconies.',
    tacticalSummary:
      'Long cross-atrium sightlines reward Railgun and DMR precision while jump pads allow rapid vertical escapes across the coolant bridge.',
    arenaWidth: 70,
    arenaDepth: 70,
    skyColor: 0x26384e,
    fogColor: 0x26384e,
    fogDensity: 0.0028,
    ambientSkyColor: 0xe0f2fe,
    ambientGroundColor: 0x64748b,
    sunColor: 0xf0fdfa,
    sunIntensity: 2.5,
    sunPosition: { x: -16, y: 38, z: 18 },
    accentColorHex: '#06B6D4',
    playerSpawn: { x: 0, y: 0, z: 26 },
    playerYaw: 0,
    colliders: [
      { id: 'c_wall_n', x: 0, y: 0, z: -35, width: 72, height: 14, depth: 2, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'c_wall_s', x: 0, y: 0, z: 35, width: 72, height: 14, depth: 2, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'c_wall_w', x: -35, y: 0, z: 0, width: 2, height: 14, depth: 70, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'c_wall_e', x: 35, y: 0, z: 0, width: 2, height: 14, depth: 70, materialType: 'wall', walkableTop: false, castsShadow: true },

      { id: 'c_hub', x: 0, y: 0, z: 0, width: 14, height: 2.4, depth: 14, materialType: 'cryo', walkableTop: true, castsShadow: true, trimColor: 0x06b6d4 },
      { id: 'c_hub_spire', x: 0, y: 2.4, z: 0, width: 2.6, height: 9, depth: 2.6, materialType: 'glass', walkableTop: false, castsShadow: false, trimColor: 0x22d3ee },

      { id: 'c_canal_w', x: -11, y: 0, z: -12, width: 2.2, height: 1.5, depth: 10, materialType: 'cryo', walkableTop: true, castsShadow: true },
      { id: 'c_canal_e', x: 11, y: 0, z: 12, width: 2.2, height: 1.5, depth: 10, materialType: 'cryo', walkableTop: true, castsShadow: true },
      { id: 'c_canal_w2', x: -11, y: 0, z: 12, width: 2.2, height: 1.5, depth: 10, materialType: 'cryo', walkableTop: true, castsShadow: true },
      { id: 'c_canal_e2', x: 11, y: 0, z: -12, width: 2.2, height: 1.5, depth: 10, materialType: 'cryo', walkableTop: true, castsShadow: true },

      { id: 'c_balc_nw', x: -24, y: 0, z: -18, width: 16, height: 4.0, depth: 14, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0x06b6d4 },
      { id: 'c_balc_ne', x: 24, y: 0, z: -18, width: 16, height: 4.0, depth: 14, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0x06b6d4 },
      { id: 'c_balc_bridge', x: 0, y: 3.4, z: -22, width: 32, height: 0.6, depth: 4.5, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0x06b6d4 },

      { id: 'c_pil_1', x: -20, y: 0, z: 8, width: 3, height: 12, depth: 3, materialType: 'pillar', walkableTop: false, castsShadow: true, trimColor: 0x06b6d4 },
      { id: 'c_pil_2', x: 20, y: 0, z: 8, width: 3, height: 12, depth: 3, materialType: 'pillar', walkableTop: false, castsShadow: true, trimColor: 0x06b6d4 },
      { id: 'c_crate_1', x: -6, y: 0, z: 20, width: 4, height: 1.8, depth: 2, materialType: 'crate', walkableTop: true, castsShadow: true },
      { id: 'c_crate_2', x: 6, y: 0, z: 20, width: 4, height: 1.8, depth: 2, materialType: 'crate', walkableTop: true, castsShadow: true },
    ],
    ramps: [
      { id: 'c_ramp_hub_s', x: 0, yBottom: 0, yTop: 2.4, z: 10.5, width: 5, length: 7, axis: 'z', direction: -1, materialType: 'steel' },
      { id: 'c_ramp_hub_n', x: 0, yBottom: 0, yTop: 2.4, z: -10.5, width: 5, length: 7, axis: 'z', direction: 1, materialType: 'steel' },
      { id: 'c_ramp_w', x: -24, yBottom: 0, yTop: 4.0, z: -5, width: 5, length: 12, axis: 'z', direction: -1, materialType: 'steel' },
      { id: 'c_ramp_e', x: 24, yBottom: 0, yTop: 4.0, z: -5, width: 5, length: 12, axis: 'z', direction: -1, materialType: 'steel' },
    ],
    jumpPads: [
      { id: 'c_jp_1', x: -24, y: 0, z: 18, radius: 1.7, boostY: 15, boostForward: 5, color: 0x06b6d4 },
      { id: 'c_jp_2', x: 24, y: 0, z: 18, radius: 1.7, boostY: 15, boostForward: 5, color: 0x06b6d4 },
      { id: 'c_jp_3', x: 0, y: 2.4, z: -5.5, radius: 1.4, boostY: 13, boostForward: 4, color: 0x06b6d4 },
    ],
    barrels: [
      { id: 'c_brl_1', x: -6, y: 0, z: 11 },
      { id: 'c_brl_2', x: 6, y: 0, z: 11 },
      { id: 'c_brl_3', x: -16, y: 0, z: -3 },
      { id: 'c_brl_4', x: 16, y: 0, z: -3 },
    ],
    pickups: [
      { id: 'c_pk_hp_1', kind: 'health', x: -26, y: 4.0, z: -18, respawnTime: 18, amount: 45 },
      { id: 'c_pk_sh_1', kind: 'shield', x: 26, y: 4.0, z: -18, respawnTime: 18, amount: 50 },
      { id: 'c_pk_am_1', kind: 'ammo', x: -18, y: 0, z: 22, respawnTime: 14, amount: 1 },
      { id: 'c_pk_am_2', kind: 'ammo', x: 18, y: 0, z: 22, respawnTime: 14, amount: 1 },
      { id: 'c_pk_od_1', kind: 'overdrive', x: 0, y: 2.4, z: 4.8, respawnTime: 30, amount: 12 },
    ],
    enemySpawns: [
      { id: 'c_sp_1', x: -24, y: 4.0, z: -20, tier: 'elevated' },
      { id: 'c_sp_2', x: 24, y: 4.0, z: -20, tier: 'elevated' },
      { id: 'c_sp_3', x: 0, y: 4.0, z: -22, tier: 'elevated' },
      { id: 'c_sp_4', x: -22, y: 0, z: 2, tier: 'ground' },
      { id: 'c_sp_5', x: 22, y: 0, z: 2, tier: 'ground' },
      { id: 'c_sp_6', x: 0, y: 0, z: -29, tier: 'ground' },
      { id: 'c_sp_7', x: -14, y: 5.5, z: -8, tier: 'air' },
      { id: 'c_sp_8', x: 14, y: 5.5, z: -8, tier: 'air' },
      { id: 'c_sp_boss', x: 0, y: 0, z: -16, tier: 'boss' },
    ],
    accentLights: [
      { x: 0, y: 8, z: 0, color: 0x06b6d4, intensity: 26, distance: 30 },
      { x: -24, y: 7, z: -18, color: 0x38bdf8, intensity: 16, distance: 24 },
      { x: 24, y: 7, z: -18, color: 0x38bdf8, intensity: 16, distance: 24 },
      { x: 0, y: 6, z: 20, color: 0x93c5fd, intensity: 12, distance: 24 },
    ],
    waves: [
      {
        waveNumber: 1,
        title: 'Thermal Breach',
        subtitle: 'Aerial drones and Specter snipers taking balcony positions.',
        entries: [
          { enemyType: 'drone', count: 3, spawnDelay: 0.4 },
          { enemyType: 'interceptor', count: 2, spawnDelay: 0.45 },
          { enemyType: 'trooper', count: 3, spawnDelay: 0.6 },
          { enemyType: 'sniper', count: 1, spawnDelay: 1.0 },
        ],
        bonusScore: 500,
      },
      {
        waveNumber: 2,
        title: 'Crossfire Protocol',
        subtitle: 'Phantom Stalkers flanking while snipers and gunships cover the atrium.',
        entries: [
          { enemyType: 'sniper', count: 2, spawnDelay: 0.7 },
          { enemyType: 'stalker', count: 2, spawnDelay: 0.75 },
          { enemyType: 'breacher', count: 2, spawnDelay: 0.8 },
          { enemyType: 'gunship', count: 1, spawnDelay: 1.0 },
        ],
        bonusScore: 800,
      },
      {
        waveNumber: 3,
        title: 'Armored Vanguard',
        subtitle: 'Juggernauts and Bastion Siege Walkers shelling the cryo hub.',
        entries: [
          { enemyType: 'heavy', count: 2, spawnDelay: 1.1 },
          { enemyType: 'artillery', count: 2, spawnDelay: 1.0 },
          { enemyType: 'interceptor', count: 4, spawnDelay: 0.4 },
          { enemyType: 'sniper', count: 1, spawnDelay: 1.0 },
        ],
        bonusScore: 1150,
      },
      {
        waveNumber: 4,
        title: 'Absolute Zero',
        subtitle: 'Overseer Warden commanding full Cryo Sector strike force.',
        entries: [
          { enemyType: 'warden', count: 1, spawnDelay: 0.5 },
          { enemyType: 'gunship', count: 1, spawnDelay: 0.9 },
          { enemyType: 'stalker', count: 2, spawnDelay: 0.8 },
          { enemyType: 'sniper', count: 2, spawnDelay: 1.0 },
          { enemyType: 'drone', count: 3, spawnDelay: 0.5 },
        ],
        bonusScore: 2200,
      },
    ],
  },

  obsidian: {
    id: 'obsidian',
    name: 'Sector 03: Obsidian Spire',
    location: 'High-Altitude Basalt Defense Pad',
    environmentType: 'outdoor',
    description:
      'Open-air twilight defense fortress perched atop jagged basalt ridges. Stepped terraces, exposed flank routes, and panoramic horizon.',
    tacticalSummary:
      'Dynamic vertical terrain with perimeter cliff barriers, fast slide lanes, and high-intensity multi-front engagements.',
    arenaWidth: 76,
    arenaDepth: 76,
    skyColor: 0x334155,
    fogColor: 0x334155,
    fogDensity: 0.0026,
    ambientSkyColor: 0xe0e7ff,
    ambientGroundColor: 0x64748b,
    sunColor: 0xffedd5,
    sunIntensity: 2.7,
    sunPosition: { x: 26, y: 28, z: -22 },
    accentColorHex: '#EF4444',
    playerSpawn: { x: 0, y: 0, z: 28 },
    playerYaw: 0,
    colliders: [
      { id: 'o_parapet_n', x: 0, y: 0, z: -37, width: 76, height: 1.6, depth: 2, materialType: 'obsidian', walkableTop: false, castsShadow: true },
      { id: 'o_parapet_s', x: 0, y: 0, z: 37, width: 76, height: 1.6, depth: 2, materialType: 'obsidian', walkableTop: false, castsShadow: true },
      { id: 'o_parapet_w', x: -37, y: 0, z: 0, width: 2, height: 1.6, depth: 74, materialType: 'obsidian', walkableTop: false, castsShadow: true },
      { id: 'o_parapet_e', x: 37, y: 0, z: 0, width: 2, height: 1.6, depth: 74, materialType: 'obsidian', walkableTop: false, castsShadow: true },

      { id: 'o_terrace_n', x: 0, y: 0, z: -24, width: 34, height: 2.6, depth: 16, materialType: 'obsidian', walkableTop: true, castsShadow: true, trimColor: 0xef4444 },
      { id: 'o_citadel_tower', x: 0, y: 2.6, z: -30, width: 8, height: 9, depth: 6, materialType: 'obsidian', walkableTop: false, castsShadow: true, trimColor: 0xef4444 },

      { id: 'o_monolith', x: 0, y: 0, z: 0, width: 5, height: 6.5, depth: 5, materialType: 'obsidian', walkableTop: false, castsShadow: true, trimColor: 0xef4444 },
      { id: 'o_bunker_w', x: -18, y: 0, z: 4, width: 10, height: 2.2, depth: 10, materialType: 'concrete', walkableTop: true, castsShadow: true },
      { id: 'o_bunker_e', x: 18, y: 0, z: 4, width: 10, height: 2.2, depth: 10, materialType: 'concrete', walkableTop: true, castsShadow: true },

      { id: 'o_cov_1', x: -10, y: 0, z: 16, width: 4.5, height: 2.4, depth: 2.2, materialType: 'obsidian', walkableTop: true, castsShadow: true },
      { id: 'o_cov_2', x: 10, y: 0, z: 16, width: 4.5, height: 2.4, depth: 2.2, materialType: 'obsidian', walkableTop: true, castsShadow: true },
      { id: 'o_cov_3', x: -12, y: 0, z: -10, width: 3.2, height: 3.4, depth: 3.2, materialType: 'pillar', walkableTop: false, castsShadow: true },
      { id: 'o_cov_4', x: 12, y: 0, z: -10, width: 3.2, height: 3.4, depth: 3.2, materialType: 'pillar', walkableTop: false, castsShadow: true },
    ],
    ramps: [
      { id: 'o_ramp_n_w', x: -11, yBottom: 0, yTop: 2.6, z: -12.5, width: 5.5, length: 7, axis: 'z', direction: -1, materialType: 'obsidian' },
      { id: 'o_ramp_n_e', x: 11, yBottom: 0, yTop: 2.6, z: -12.5, width: 5.5, length: 7, axis: 'z', direction: -1, materialType: 'obsidian' },
      { id: 'o_ramp_bw', x: -18, yBottom: 0, yTop: 2.2, z: 12, width: 5, length: 6, axis: 'z', direction: -1, materialType: 'concrete' },
      { id: 'o_ramp_be', x: 18, yBottom: 0, yTop: 2.2, z: 12, width: 5, length: 6, axis: 'z', direction: -1, materialType: 'concrete' },
    ],
    jumpPads: [
      { id: 'o_jp_w', x: -28, y: 0, z: -10, radius: 1.8, boostY: 14.5, boostForward: 6, color: 0xef4444 },
      { id: 'o_jp_e', x: 28, y: 0, z: -10, radius: 1.8, boostY: 14.5, boostForward: 6, color: 0xef4444 },
      { id: 'o_jp_s', x: 0, y: 0, z: 14, radius: 1.6, boostY: 13.5, boostForward: 5, color: 0xef4444 },
    ],
    barrels: [
      { id: 'o_brl_1', x: -7, y: 0, z: 5 },
      { id: 'o_brl_2', x: 7, y: 0, z: 5 },
      { id: 'o_brl_3', x: -22, y: 0, z: -4 },
      { id: 'o_brl_4', x: 22, y: 0, z: -4 },
      { id: 'o_brl_5', x: 0, y: 2.6, z: -19 },
    ],
    pickups: [
      { id: 'o_pk_hp_1', kind: 'health', x: -18, y: 2.2, z: 4, respawnTime: 18, amount: 50 },
      { id: 'o_pk_sh_1', kind: 'shield', x: 18, y: 2.2, z: 4, respawnTime: 18, amount: 50 },
      { id: 'o_pk_am_1', kind: 'ammo', x: -24, y: 0, z: 22, respawnTime: 13, amount: 1 },
      { id: 'o_pk_am_2', kind: 'ammo', x: 24, y: 0, z: 22, respawnTime: 13, amount: 1 },
      { id: 'o_pk_od_1', kind: 'overdrive', x: 0, y: 2.6, z: -23, respawnTime: 28, amount: 14 },
    ],
    enemySpawns: [
      { id: 'o_sp_1', x: -14, y: 2.6, z: -24, tier: 'elevated' },
      { id: 'o_sp_2', x: 14, y: 2.6, z: -24, tier: 'elevated' },
      { id: 'o_sp_3', x: -28, y: 0, z: -22, tier: 'ground' },
      { id: 'o_sp_4', x: 28, y: 0, z: -22, tier: 'ground' },
      { id: 'o_sp_5', x: -28, y: 0, z: 4, tier: 'ground' },
      { id: 'o_sp_6', x: 28, y: 0, z: 4, tier: 'ground' },
      { id: 'o_sp_7', x: -16, y: 6.0, z: -14, tier: 'air' },
      { id: 'o_sp_8', x: 16, y: 6.0, z: -14, tier: 'air' },
      { id: 'o_sp_boss', x: 0, y: 2.6, z: -22, tier: 'boss' },
    ],
    accentLights: [
      { x: 0, y: 8, z: 0, color: 0xef4444, intensity: 18, distance: 28 },
      { x: 0, y: 9, z: -25, color: 0xf97316, intensity: 22, distance: 32 },
      { x: -18, y: 5, z: 4, color: 0x60a5fa, intensity: 12, distance: 22 },
      { x: 18, y: 5, z: 4, color: 0x60a5fa, intensity: 12, distance: 22 },
    ],
    waves: [
      {
        waveNumber: 1,
        title: 'Twilight Drop',
        subtitle: 'Fast aerial drones and infantry landing across the outer pad.',
        entries: [
          { enemyType: 'drone', count: 3, spawnDelay: 0.35 },
          { enemyType: 'interceptor', count: 3, spawnDelay: 0.4 },
          { enemyType: 'trooper', count: 4, spawnDelay: 0.6 },
        ],
        bonusScore: 600,
      },
      {
        waveNumber: 2,
        title: 'Spire Siege',
        subtitle: 'Stalkers, Breachers, and Bastion mortar walkers contesting the ridge.',
        entries: [
          { enemyType: 'breacher', count: 3, spawnDelay: 0.7 },
          { enemyType: 'stalker', count: 2, spawnDelay: 0.75 },
          { enemyType: 'artillery', count: 1, spawnDelay: 1.0 },
          { enemyType: 'sniper', count: 2, spawnDelay: 0.9 },
        ],
        bonusScore: 950,
      },
      {
        waveNumber: 3,
        title: 'Iron Tempest',
        subtitle: 'Valkyrie Gunships and Heavy armor converging on the monolith.',
        entries: [
          { enemyType: 'heavy', count: 2, spawnDelay: 1.0 },
          { enemyType: 'gunship', count: 2, spawnDelay: 0.95 },
          { enemyType: 'breacher', count: 2, spawnDelay: 0.8 },
          { enemyType: 'interceptor', count: 4, spawnDelay: 0.35 },
        ],
        bonusScore: 1400,
      },
      {
        waveNumber: 4,
        title: 'Apex Protocol',
        subtitle: 'Dual-threat command assault led by the Overseer Warden.',
        entries: [
          { enemyType: 'warden', count: 1, spawnDelay: 0.5 },
          { enemyType: 'artillery', count: 2, spawnDelay: 1.0 },
          { enemyType: 'gunship', count: 1, spawnDelay: 0.9 },
          { enemyType: 'sniper', count: 2, spawnDelay: 1.0 },
          { enemyType: 'trooper', count: 3, spawnDelay: 0.6 },
        ],
        bonusScore: 3000,
      },
    ],
  },

  dock: {
    id: 'dock',
    name: 'Sector 04: Orbital Cargo Dock',
    location: 'Freight Berth 09 · Low-Orbit Yard',
    environmentType: 'indoor',
    description:
      'High-speed container freight yard with parallel shipping lanes, overhead gantry bridges, and wide open alleys built for kinetic slide-hops.',
    tacticalSummary:
      'Long parallel shipping container corridors favor aggressive SMG/Shotgun slide-flanking and grenade bounces off cargo walls.',
    arenaWidth: 74,
    arenaDepth: 74,
    skyColor: 0x283648,
    fogColor: 0x283648,
    fogDensity: 0.0028,
    ambientSkyColor: 0xdbeafe,
    ambientGroundColor: 0x64748b,
    sunColor: 0xfef9c3,
    sunIntensity: 2.6,
    sunPosition: { x: -20, y: 36, z: 16 },
    accentColorHex: '#10B981',
    playerSpawn: { x: 0, y: 0, z: 29 },
    playerYaw: 0,
    colliders: [
      { id: 'd_wall_n', x: 0, y: 0, z: -37, width: 76, height: 13, depth: 2, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'd_wall_s', x: 0, y: 0, z: 37, width: 76, height: 13, depth: 2, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'd_wall_w', x: -37, y: 0, z: 0, width: 2, height: 13, depth: 74, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'd_wall_e', x: 37, y: 0, z: 0, width: 2, height: 13, depth: 74, materialType: 'wall', walkableTop: false, castsShadow: true },

      // Parallel Heavy Shipping Containers (walkable tops!)
      { id: 'd_cont_w1', x: -16, y: 0, z: 10, width: 5, height: 3.0, depth: 14, materialType: 'crate', walkableTop: true, castsShadow: true, trimColor: 0x10b981 },
      { id: 'd_cont_w2', x: -16, y: 0, z: -12, width: 5, height: 3.0, depth: 14, materialType: 'crate', walkableTop: true, castsShadow: true, trimColor: 0x10b981 },
      { id: 'd_cont_e1', x: 16, y: 0, z: 10, width: 5, height: 3.0, depth: 14, materialType: 'crate', walkableTop: true, castsShadow: true, trimColor: 0x10b981 },
      { id: 'd_cont_e2', x: 16, y: 0, z: -12, width: 5, height: 3.0, depth: 14, materialType: 'crate', walkableTop: true, castsShadow: true, trimColor: 0x10b981 },

      // Stacked Double-Height Containers
      { id: 'd_cont_stack_w', x: -27, y: 0, z: -2, width: 4.5, height: 5.8, depth: 12, materialType: 'crate', walkableTop: false, castsShadow: true },
      { id: 'd_cont_stack_e', x: 27, y: 0, z: -2, width: 4.5, height: 5.8, depth: 12, materialType: 'crate', walkableTop: false, castsShadow: true },

      // Central Crane Gantry Bridge connecting West & East Containers
      { id: 'd_bridge_mid', x: 0, y: 2.5, z: -1, width: 27, height: 0.5, depth: 4.5, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0x10b981 },
      { id: 'd_crane_pil_l', x: -6, y: 0, z: -1, width: 2.4, height: 12, depth: 2.4, materialType: 'pillar', walkableTop: false, castsShadow: true },
      { id: 'd_crane_pil_r', x: 6, y: 0, z: -1, width: 2.4, height: 12, depth: 2.4, materialType: 'pillar', walkableTop: false, castsShadow: true },

      // Loading Bay Cover Crates
      { id: 'd_cov_s1', x: -6, y: 0, z: 20, width: 4.2, height: 1.6, depth: 2.0, materialType: 'steel', walkableTop: true, castsShadow: true },
      { id: 'd_cov_s2', x: 6, y: 0, z: 20, width: 4.2, height: 1.6, depth: 2.0, materialType: 'steel', walkableTop: true, castsShadow: true },
      { id: 'd_cov_n1', x: 0, y: 0, z: -26, width: 12, height: 2.2, depth: 3.0, materialType: 'steel', walkableTop: true, castsShadow: true },
    ],
    ramps: [
      { id: 'd_ramp_w_s', x: -16, yBottom: 0, yTop: 3.0, z: 21, width: 4.6, length: 8, axis: 'z', direction: -1, materialType: 'steel' },
      { id: 'd_ramp_e_s', x: 16, yBottom: 0, yTop: 3.0, z: 21, width: 4.6, length: 8, axis: 'z', direction: -1, materialType: 'steel' },
      { id: 'd_ramp_w_n', x: -16, yBottom: 0, yTop: 3.0, z: -23, width: 4.6, length: 8, axis: 'z', direction: 1, materialType: 'steel' },
      { id: 'd_ramp_e_n', x: 16, yBottom: 0, yTop: 3.0, z: -23, width: 4.6, length: 8, axis: 'z', direction: 1, materialType: 'steel' },
    ],
    jumpPads: [
      { id: 'd_jp_1', x: 0, y: 0, z: 12, radius: 1.7, boostY: 13.5, boostForward: 6, color: 0x10b981 },
      { id: 'd_jp_2', x: -27, y: 0, z: -22, radius: 1.7, boostY: 14.5, boostForward: 5, color: 0x10b981 },
      { id: 'd_jp_3', x: 27, y: 0, z: -22, radius: 1.7, boostY: 14.5, boostForward: 5, color: 0x10b981 },
    ],
    barrels: [
      { id: 'd_brl_1', x: -10, y: 0, z: 8 },
      { id: 'd_brl_2', x: 10, y: 0, z: 8 },
      { id: 'd_brl_3', x: -10, y: 0, z: -12 },
      { id: 'd_brl_4', x: 10, y: 0, z: -12 },
      { id: 'd_brl_5', x: 0, y: 3.0, z: -1 },
    ],
    pickups: [
      { id: 'd_pk_hp_1', kind: 'health', x: -16, y: 3.0, z: -12, respawnTime: 18, amount: 45 },
      { id: 'd_pk_sh_1', kind: 'shield', x: 16, y: 3.0, z: -12, respawnTime: 18, amount: 50 },
      { id: 'd_pk_am_1', kind: 'ammo', x: -24, y: 0, z: 18, respawnTime: 13, amount: 1 },
      { id: 'd_pk_am_2', kind: 'ammo', x: 24, y: 0, z: 18, respawnTime: 13, amount: 1 },
      { id: 'd_pk_od_1', kind: 'overdrive', x: 0, y: 3.0, z: -1, respawnTime: 28, amount: 14 },
    ],
    enemySpawns: [
      { id: 'd_sp_1', x: -24, y: 0, z: -28, tier: 'ground' },
      { id: 'd_sp_2', x: 24, y: 0, z: -28, tier: 'ground' },
      { id: 'd_sp_3', x: 0, y: 0, z: -31, tier: 'ground' },
      { id: 'd_sp_4', x: -16, y: 3.0, z: -14, tier: 'elevated' },
      { id: 'd_sp_5', x: 16, y: 3.0, z: -14, tier: 'elevated' },
      { id: 'd_sp_6', x: -28, y: 0, z: 8, tier: 'ground' },
      { id: 'd_sp_7', x: 28, y: 0, z: 8, tier: 'ground' },
      { id: 'd_sp_8', x: -10, y: 5.5, z: -18, tier: 'air' },
      { id: 'd_sp_9', x: 10, y: 5.5, z: -18, tier: 'air' },
      { id: 'd_sp_boss', x: 0, y: 0, z: -19, tier: 'boss' },
    ],
    accentLights: [
      { x: 0, y: 8, z: -1, color: 0x10b981, intensity: 22, distance: 30 },
      { x: -16, y: 7, z: 10, color: 0xf59e0b, intensity: 14, distance: 24 },
      { x: 16, y: 7, z: 10, color: 0xf59e0b, intensity: 14, distance: 24 },
      { x: 0, y: 7, z: -26, color: 0x38bdf8, intensity: 16, distance: 26 },
    ],
    waves: [
      {
        waveNumber: 1,
        title: 'Dockside Ambush',
        subtitle: 'Hostile squads fanning out between freight containers.',
        entries: [
          { enemyType: 'drone', count: 3, spawnDelay: 0.35 },
          { enemyType: 'interceptor', count: 2, spawnDelay: 0.45 },
          { enemyType: 'trooper', count: 4, spawnDelay: 0.6 },
        ],
        bonusScore: 550,
      },
      {
        waveNumber: 2,
        title: 'Container Sweep',
        subtitle: 'Phantom Stalkers and Breachers weaving through freight alleys.',
        entries: [
          { enemyType: 'stalker', count: 3, spawnDelay: 0.65 },
          { enemyType: 'breacher', count: 2, spawnDelay: 0.7 },
          { enemyType: 'sniper', count: 2, spawnDelay: 0.9 },
          { enemyType: 'trooper', count: 3, spawnDelay: 0.5 },
        ],
        bonusScore: 850,
      },
      {
        waveNumber: 3,
        title: 'Heavy Manifest',
        subtitle: 'Siege Walkers and Gunships locking down the freight yard.',
        entries: [
          { enemyType: 'heavy', count: 2, spawnDelay: 1.0 },
          { enemyType: 'artillery', count: 2, spawnDelay: 0.95 },
          { enemyType: 'gunship', count: 1, spawnDelay: 0.9 },
          { enemyType: 'interceptor', count: 4, spawnDelay: 0.4 },
        ],
        bonusScore: 1300,
      },
      {
        waveNumber: 4,
        title: 'Freight Command',
        subtitle: 'Overseer Warden seizing the central crane corridor.',
        entries: [
          { enemyType: 'warden', count: 1, spawnDelay: 0.5 },
          { enemyType: 'gunship', count: 1, spawnDelay: 0.9 },
          { enemyType: 'stalker', count: 2, spawnDelay: 0.75 },
          { enemyType: 'sniper', count: 2, spawnDelay: 0.9 },
          { enemyType: 'trooper', count: 4, spawnDelay: 0.6 },
        ],
        bonusScore: 2600,
      },
    ],
  },

  reactor: {
    id: 'reactor',
    name: 'Sector 05: Reactor Core Abyss',
    location: 'Deep Fusion Containment Chamber',
    environmentType: 'atrium',
    description:
      'Vertical fusion containment shaft featuring concentric turbine platforms, quad jump-pad launch rings, and an elevated perimeter gallery.',
    tacticalSummary:
      'High-verticality arena rewarding jump-pad aerials, Thermite area denial on ramps, and aggressive Hypershot slide-hops around the core.',
    arenaWidth: 72,
    arenaDepth: 72,
    skyColor: 0x362b45,
    fogColor: 0x362b45,
    fogDensity: 0.0028,
    ambientSkyColor: 0xf3e8ff,
    ambientGroundColor: 0x6b5b7b,
    sunColor: 0xfdf4ff,
    sunIntensity: 2.6,
    sunPosition: { x: 14, y: 40, z: -18 },
    accentColorHex: '#A855F7',
    playerSpawn: { x: 0, y: 0, z: 27 },
    playerYaw: 0,
    colliders: [
      { id: 'r_wall_n', x: 0, y: 0, z: -36, width: 74, height: 15, depth: 2, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'r_wall_s', x: 0, y: 0, z: 36, width: 74, height: 15, depth: 2, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'r_wall_w', x: -36, y: 0, z: 0, width: 2, height: 15, depth: 72, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'r_wall_e', x: 36, y: 0, z: 0, width: 2, height: 15, depth: 72, materialType: 'wall', walkableTop: false, castsShadow: true },

      // Multi-Tier Central Fusion Core
      { id: 'r_tier_1', x: 0, y: 0, z: 0, width: 20, height: 1.8, depth: 20, materialType: 'obsidian', walkableTop: true, castsShadow: true, trimColor: 0xa855f7 },
      { id: 'r_tier_2', x: 0, y: 1.8, z: 0, width: 10, height: 1.8, depth: 10, materialType: 'steel', walkableTop: true, castsShadow: true, trimColor: 0xc084fc },
      { id: 'r_core_beam', x: 0, y: 3.6, z: 0, width: 3.2, height: 11, depth: 3.2, materialType: 'glass', walkableTop: false, castsShadow: false, trimColor: 0xd946ef },

      // Four Corner Elevated Galleries (Height = 4.2m)
      { id: 'r_gal_nw', x: -25, y: 0, z: -25, width: 14, height: 4.2, depth: 14, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0xa855f7 },
      { id: 'r_gal_ne', x: 25, y: 0, z: -25, width: 14, height: 4.2, depth: 14, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0xa855f7 },
      { id: 'r_gal_sw', x: -25, y: 0, z: 25, width: 14, height: 4.2, depth: 14, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0xa855f7 },
      { id: 'r_gal_se', x: 25, y: 0, z: 25, width: 14, height: 4.2, depth: 14, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0xa855f7 },

      // Turbine Pillars & Low Cover
      { id: 'r_pil_w', x: -16, y: 0, z: 0, width: 3.4, height: 12, depth: 3.4, materialType: 'pillar', walkableTop: false, castsShadow: true, trimColor: 0xa855f7 },
      { id: 'r_pil_e', x: 16, y: 0, z: 0, width: 3.4, height: 12, depth: 3.4, materialType: 'pillar', walkableTop: false, castsShadow: true, trimColor: 0xa855f7 },
      { id: 'r_cov_s', x: 0, y: 0, z: 18, width: 6, height: 1.4, depth: 1.2, materialType: 'steel', walkableTop: true, castsShadow: true },
      { id: 'r_cov_n', x: 0, y: 0, z: -18, width: 6, height: 1.4, depth: 1.2, materialType: 'steel', walkableTop: true, castsShadow: true },
    ],
    ramps: [
      { id: 'r_ramp_s', x: 0, yBottom: 0, yTop: 1.8, z: 13.5, width: 6, length: 7, axis: 'z', direction: -1, materialType: 'obsidian' },
      { id: 'r_ramp_n', x: 0, yBottom: 0, yTop: 1.8, z: -13.5, width: 6, length: 7, axis: 'z', direction: 1, materialType: 'obsidian' },
      { id: 'r_ramp_t2_w', x: -7.5, yBottom: 1.8, yTop: 3.6, z: 0, width: 4.5, length: 5, axis: 'x', direction: 1, materialType: 'steel' },
      { id: 'r_ramp_t2_e', x: 7.5, yBottom: 1.8, yTop: 3.6, z: 0, width: 4.5, length: 5, axis: 'x', direction: -1, materialType: 'steel' },
    ],
    jumpPads: [
      { id: 'r_jp_nw', x: -14, y: 0, z: -14, radius: 1.7, boostY: 15.5, boostForward: 5, color: 0xa855f7 },
      { id: 'r_jp_ne', x: 14, y: 0, z: -14, radius: 1.7, boostY: 15.5, boostForward: 5, color: 0xa855f7 },
      { id: 'r_jp_sw', x: -14, y: 0, z: 14, radius: 1.7, boostY: 15.5, boostForward: 5, color: 0xa855f7 },
      { id: 'r_jp_se', x: 14, y: 0, z: 14, radius: 1.7, boostY: 15.5, boostForward: 5, color: 0xa855f7 },
    ],
    barrels: [
      { id: 'r_brl_1', x: -10, y: 0, z: 11 },
      { id: 'r_brl_2', x: 10, y: 0, z: 11 },
      { id: 'r_brl_3', x: -10, y: 0, z: -11 },
      { id: 'r_brl_4', x: 10, y: 0, z: -11 },
      { id: 'r_brl_5', x: 0, y: 1.8, z: -8 },
    ],
    pickups: [
      { id: 'r_pk_hp_1', kind: 'health', x: -25, y: 4.2, z: -25, respawnTime: 18, amount: 50 },
      { id: 'r_pk_sh_1', kind: 'shield', x: 25, y: 4.2, z: -25, respawnTime: 18, amount: 55 },
      { id: 'r_pk_am_1', kind: 'ammo', x: -25, y: 4.2, z: 25, respawnTime: 13, amount: 1 },
      { id: 'r_pk_am_2', kind: 'ammo', x: 25, y: 4.2, z: 25, respawnTime: 13, amount: 1 },
      { id: 'r_pk_od_1', kind: 'overdrive', x: 0, y: 3.6, z: 3.8, respawnTime: 26, amount: 15 },
    ],
    enemySpawns: [
      { id: 'r_sp_1', x: -25, y: 4.2, z: -25, tier: 'elevated' },
      { id: 'r_sp_2', x: 25, y: 4.2, z: -25, tier: 'elevated' },
      { id: 'r_sp_3', x: 0, y: 0, z: -28, tier: 'ground' },
      { id: 'r_sp_4', x: -28, y: 0, z: 0, tier: 'ground' },
      { id: 'r_sp_5', x: 28, y: 0, z: 0, tier: 'ground' },
      { id: 'r_sp_6', x: -18, y: 6.2, z: -8, tier: 'air' },
      { id: 'r_sp_7', x: 18, y: 6.2, z: -8, tier: 'air' },
      { id: 'r_sp_boss', x: 0, y: 1.8, z: -7, tier: 'boss' },
    ],
    accentLights: [
      { x: 0, y: 10, z: 0, color: 0xc084fc, intensity: 30, distance: 34 },
      { x: -25, y: 8, z: -25, color: 0xa855f7, intensity: 16, distance: 26 },
      { x: 25, y: 8, z: -25, color: 0xa855f7, intensity: 16, distance: 26 },
      { x: 0, y: 7, z: 22, color: 0x38bdf8, intensity: 14, distance: 24 },
    ],
    waves: [
      {
        waveNumber: 1,
        title: 'Containment Surge',
        subtitle: 'Drones swarming the upper core rings while troopers secure ramps.',
        entries: [
          { enemyType: 'drone', count: 3, spawnDelay: 0.35 },
          { enemyType: 'interceptor', count: 3, spawnDelay: 0.4 },
          { enemyType: 'trooper', count: 4, spawnDelay: 0.55 },
        ],
        bonusScore: 650,
      },
      {
        waveNumber: 2,
        title: 'Gallery Lock',
        subtitle: 'Snipers and Gunships pinning the corner galleries as Stalkers rush.',
        entries: [
          { enemyType: 'sniper', count: 3, spawnDelay: 0.7 },
          { enemyType: 'stalker', count: 3, spawnDelay: 0.7 },
          { enemyType: 'breacher', count: 3, spawnDelay: 0.75 },
          { enemyType: 'gunship', count: 1, spawnDelay: 1.0 },
        ],
        bonusScore: 1000,
      },
      {
        waveNumber: 3,
        title: 'Core Meltdown',
        subtitle: 'Juggernauts and Bastion Siege Walkers shelling the fusion pedestal.',
        entries: [
          { enemyType: 'heavy', count: 2, spawnDelay: 0.9 },
          { enemyType: 'artillery', count: 2, spawnDelay: 0.95 },
          { enemyType: 'interceptor', count: 5, spawnDelay: 0.35 },
          { enemyType: 'sniper', count: 2, spawnDelay: 1.0 },
        ],
        bonusScore: 1550,
      },
      {
        waveNumber: 4,
        title: 'Abyss Sovereign',
        subtitle: 'Overseer Warden commanding full fusion-chamber defense force.',
        entries: [
          { enemyType: 'warden', count: 1, spawnDelay: 0.5 },
          { enemyType: 'gunship', count: 2, spawnDelay: 1.0 },
          { enemyType: 'heavy', count: 2, spawnDelay: 1.2 },
          { enemyType: 'stalker', count: 3, spawnDelay: 0.8 },
          { enemyType: 'drone', count: 4, spawnDelay: 0.4 },
        ],
        bonusScore: 3400,
      },
    ],
  },
  spire: {
    id: 'spire',
    name: 'Sector 06 · Stratosphere Relay',
    location: 'Upper Atmosphere Array',
    environmentType: 'outdoor',
    description:
      'High-altitude orbital comms array suspended above the cloud deck. Twin catwalk bridges and central radar tower reward slide-hop velocity.',
    tacticalSummary:
      'Use four diagonal jump-pads and twin skybridges to stay ahead of Breachers while picking off Snipers perched on the north array.',
    arenaWidth: 74,
    arenaDepth: 74,
    skyColor: 0x2a3e60,
    fogColor: 0x2a3e60,
    fogDensity: 0.0026,
    ambientSkyColor: 0xe0f2fe,
    ambientGroundColor: 0x64748b,
    sunColor: 0xfffbeb,
    sunIntensity: 2.8,
    sunPosition: { x: 26, y: 42, z: 22 },
    accentColorHex: '#38BDF8',
    playerSpawn: { x: 0, y: 0, z: 29 },
    playerYaw: 0,
    colliders: [
      // Boundary retaining parapets
      { id: 's_wall_n', x: 0, y: 0, z: -37, width: 74, height: 3.8, depth: 2, materialType: 'steel', walkableTop: false, castsShadow: true },
      { id: 's_wall_s', x: 0, y: 0, z: 37, width: 74, height: 3.8, depth: 2, materialType: 'steel', walkableTop: false, castsShadow: true },
      { id: 's_wall_w', x: -37, y: 0, z: 0, width: 2, height: 3.8, depth: 74, materialType: 'steel', walkableTop: false, castsShadow: true },
      { id: 's_wall_e', x: 37, y: 0, z: 0, width: 2, height: 3.8, depth: 74, materialType: 'steel', walkableTop: false, castsShadow: true },

      // Central Telemetry Dish Pedestal (Height = 2.4m)
      { id: 's_center', x: 0, y: 0, z: 0, width: 16, height: 2.4, depth: 16, materialType: 'steel', walkableTop: true, castsShadow: true, trimColor: 0x38bdf8 },
      { id: 's_hub_core', x: 0, y: 2.4, z: 0, width: 4.5, height: 5.5, depth: 4.5, materialType: 'pillar', walkableTop: false, castsShadow: true, trimColor: 0x0ea5e9 },

      // Twin Elevated Skybridges (West & East, Height = 3.8m)
      { id: 's_bridge_w', x: -20, y: 0, z: 0, width: 8, height: 3.8, depth: 36, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0x38bdf8 },
      { id: 's_bridge_e', x: 20, y: 0, z: 0, width: 8, height: 3.8, depth: 36, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0x38bdf8 },

      // North Comms Array Sniper Balcony
      { id: 's_bal_n', x: 0, y: 0, z: -26, width: 24, height: 4.4, depth: 8, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0xf59e0b },

      // Low Sliding Cover Blocks
      { id: 's_cov_sw', x: -10, y: 0, z: 16, width: 5, height: 1.4, depth: 1.5, materialType: 'crate', walkableTop: true, castsShadow: true },
      { id: 's_cov_se', x: 10, y: 0, z: 16, width: 5, height: 1.4, depth: 1.5, materialType: 'crate', walkableTop: true, castsShadow: true },
      { id: 's_cov_nw', x: -10, y: 0, z: -15, width: 5, height: 1.4, depth: 1.5, materialType: 'crate', walkableTop: true, castsShadow: true },
      { id: 's_cov_ne', x: 10, y: 0, z: -15, width: 5, height: 1.4, depth: 1.5, materialType: 'crate', walkableTop: true, castsShadow: true },
    ],
    ramps: [
      { id: 's_ramp_c_s', x: 0, yBottom: 0, yTop: 2.4, z: 11.5, width: 6, length: 7, axis: 'z', direction: -1, materialType: 'steel' },
      { id: 's_ramp_c_n', x: 0, yBottom: 0, yTop: 2.4, z: -11.5, width: 6, length: 7, axis: 'z', direction: 1, materialType: 'steel' },
      { id: 's_ramp_bw', x: -20, yBottom: 0, yTop: 3.8, z: 22.5, width: 5.5, length: 9, axis: 'z', direction: -1, materialType: 'steel' },
      { id: 's_ramp_be', x: 20, yBottom: 0, yTop: 3.8, z: 22.5, width: 5.5, length: 9, axis: 'z', direction: -1, materialType: 'steel' },
    ],
    jumpPads: [
      { id: 's_jp_sw', x: -28, y: 0, z: 24, radius: 1.7, boostY: 16, boostForward: 6, color: 0x38bdf8 },
      { id: 's_jp_se', x: 28, y: 0, z: 24, radius: 1.7, boostY: 16, boostForward: 6, color: 0x38bdf8 },
      { id: 's_jp_nw', x: -28, y: 0, z: -22, radius: 1.7, boostY: 16, boostForward: 6, color: 0x38bdf8 },
      { id: 's_jp_ne', x: 28, y: 0, z: -22, radius: 1.7, boostY: 16, boostForward: 6, color: 0x38bdf8 },
    ],
    barrels: [
      { id: 's_brl_1', x: -12, y: 0, z: 9 },
      { id: 's_brl_2', x: 12, y: 0, z: 9 },
      { id: 's_brl_3', x: -20, y: 3.8, z: -6 },
      { id: 's_brl_4', x: 20, y: 3.8, z: -6 },
      { id: 's_brl_5', x: 0, y: 2.4, z: -6 },
    ],
    pickups: [
      { id: 's_pk_hp_1', kind: 'health', x: -20, y: 3.8, z: 0, respawnTime: 18, amount: 50 },
      { id: 's_pk_sh_1', kind: 'shield', x: 20, y: 3.8, z: 0, respawnTime: 18, amount: 55 },
      { id: 's_pk_am_1', kind: 'ammo', x: -10, y: 0, z: 24, respawnTime: 12, amount: 1 },
      { id: 's_pk_am_2', kind: 'ammo', x: 10, y: 0, z: -20, respawnTime: 12, amount: 1 },
      { id: 's_pk_od_1', kind: 'overdrive', x: 0, y: 4.4, z: -26, respawnTime: 26, amount: 15 },
    ],
    enemySpawns: [
      { id: 's_sp_1', x: -12, y: 4.4, z: -26, tier: 'elevated' },
      { id: 's_sp_2', x: 12, y: 4.4, z: -26, tier: 'elevated' },
      { id: 's_sp_3', x: -20, y: 3.8, z: -12, tier: 'elevated' },
      { id: 's_sp_4', x: 20, y: 3.8, z: -12, tier: 'elevated' },
      { id: 's_sp_5', x: 0, y: 0, z: -20, tier: 'ground' },
      { id: 's_sp_6', x: -29, y: 0, z: 0, tier: 'ground' },
      { id: 's_sp_7', x: 29, y: 0, z: 0, tier: 'ground' },
      { id: 's_sp_8', x: -15, y: 7.5, z: -8, tier: 'air' },
      { id: 's_sp_9', x: 15, y: 7.5, z: -8, tier: 'air' },
      { id: 's_sp_boss', x: 0, y: 2.4, z: -6, tier: 'boss' },
    ],
    accentLights: [
      { x: 0, y: 12, z: 0, color: 0x38bdf8, intensity: 28, distance: 38 },
      { x: -20, y: 8, z: 0, color: 0x0ea5e9, intensity: 16, distance: 26 },
      { x: 20, y: 8, z: 0, color: 0x0ea5e9, intensity: 16, distance: 26 },
      { x: 0, y: 8, z: -26, color: 0xf59e0b, intensity: 16, distance: 24 },
    ],
    waves: [
      {
        waveNumber: 1,
        title: 'Airspace Breach',
        subtitle: 'Recon drones and vanguard troopers dropping onto the skybridges.',
        entries: [
          { enemyType: 'drone', count: 3, spawnDelay: 0.35 },
          { enemyType: 'interceptor', count: 3, spawnDelay: 0.4 },
          { enemyType: 'trooper', count: 4, spawnDelay: 0.55 },
        ],
        bonusScore: 700,
      },
      {
        waveNumber: 2,
        title: 'Crosswind Crossfire',
        subtitle: 'Valkyrie Gunships and Rail Snipers pinning the twin skybridges.',
        entries: [
          { enemyType: 'sniper', count: 3, spawnDelay: 0.8 },
          { enemyType: 'gunship', count: 2, spawnDelay: 0.9 },
          { enemyType: 'breacher', count: 3, spawnDelay: 0.75 },
          { enemyType: 'stalker', count: 2, spawnDelay: 0.65 },
        ],
        bonusScore: 1100,
      },
      {
        waveNumber: 3,
        title: 'Array Siege',
        subtitle: 'Heavy enforcers and Bastion mortars shelling the radar pedestal.',
        entries: [
          { enemyType: 'heavy', count: 2, spawnDelay: 0.9 },
          { enemyType: 'artillery', count: 2, spawnDelay: 0.9 },
          { enemyType: 'trooper', count: 4, spawnDelay: 0.45 },
          { enemyType: 'interceptor', count: 4, spawnDelay: 0.35 },
        ],
        bonusScore: 1650,
      },
      {
        waveNumber: 4,
        title: 'Stratosphere Warden',
        subtitle: 'Apex Overseer Warden deploying full aerial gunship escort.',
        entries: [
          { enemyType: 'warden', count: 1, spawnDelay: 0.5 },
          { enemyType: 'gunship', count: 2, spawnDelay: 0.95 },
          { enemyType: 'heavy', count: 2, spawnDelay: 1.1 },
          { enemyType: 'interceptor', count: 5, spawnDelay: 0.35 },
        ],
        bonusScore: 3600,
      },
    ],
  },
  vault: {
    id: 'vault',
    name: 'Sector 07 · Obsidian Vault Core',
    location: 'Sub-Zero Monolith Sanctum',
    environmentType: 'indoor',
    description:
      'Armored subterranean monolith vault engineered with stepped obsidian bastions, flanking alcoves, and zero-blindspot crossfire lanes.',
    tacticalSummary:
      'Chain wall-cover slides between the four obsidian pillars and use EMP or Thermite ordnance to shatter Heavy squads on the vault steps.',
    arenaWidth: 72,
    arenaDepth: 72,
    skyColor: 0x3a2c40,
    fogColor: 0x3a2c40,
    fogDensity: 0.0028,
    ambientSkyColor: 0xffe4e6,
    ambientGroundColor: 0x604f66,
    sunColor: 0xfff1f2,
    sunIntensity: 2.7,
    sunPosition: { x: 18, y: 28, z: 16 },
    accentColorHex: '#F43F5E',
    playerSpawn: { x: 0, y: 0, z: 28 },
    playerYaw: 0,
    colliders: [
      // Vault Perimeter Walls
      { id: 'v_wall_n', x: 0, y: 0, z: -36, width: 72, height: 14, depth: 2, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'v_wall_s', x: 0, y: 0, z: 36, width: 72, height: 14, depth: 2, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'v_wall_w', x: -36, y: 0, z: 0, width: 2, height: 14, depth: 72, materialType: 'wall', walkableTop: false, castsShadow: true },
      { id: 'v_wall_e', x: 36, y: 0, z: 0, width: 2, height: 14, depth: 72, materialType: 'wall', walkableTop: false, castsShadow: true },

      // Stepped Obsidian Sanctum Platform
      { id: 'v_base', x: 0, y: 0, z: 0, width: 22, height: 2.0, depth: 22, materialType: 'obsidian', walkableTop: true, castsShadow: true, trimColor: 0xf43f5e },
      { id: 'v_crown', x: 0, y: 2.0, z: 0, width: 10, height: 2.0, depth: 10, materialType: 'obsidian', walkableTop: true, castsShadow: true, trimColor: 0xfb7185 },

      // Four Corner Obsidian Monolith Pillars
      { id: 'v_pil_nw', x: -19, y: 0, z: -19, width: 4.5, height: 13, depth: 4.5, materialType: 'obsidian', walkableTop: false, castsShadow: true, trimColor: 0xf43f5e },
      { id: 'v_pil_ne', x: 19, y: 0, z: -19, width: 4.5, height: 13, depth: 4.5, materialType: 'obsidian', walkableTop: false, castsShadow: true, trimColor: 0xf43f5e },
      { id: 'v_pil_sw', x: -19, y: 0, z: 19, width: 4.5, height: 13, depth: 4.5, materialType: 'obsidian', walkableTop: false, castsShadow: true, trimColor: 0xf43f5e },
      { id: 'v_pil_se', x: 19, y: 0, z: 19, width: 4.5, height: 13, depth: 4.5, materialType: 'obsidian', walkableTop: false, castsShadow: true, trimColor: 0xf43f5e },

      // Flanking Sniper Alcoves (West & East)
      { id: 'v_alc_w', x: -29, y: 0, z: 0, width: 8, height: 4.0, depth: 20, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0xf43f5e },
      { id: 'v_alc_e', x: 29, y: 0, z: 0, width: 8, height: 4.0, depth: 20, materialType: 'catwalk', walkableTop: true, castsShadow: true, trimColor: 0xf43f5e },
    ],
    ramps: [
      { id: 'v_ramp_s', x: 0, yBottom: 0, yTop: 2.0, z: 14.5, width: 7, length: 7, axis: 'z', direction: -1, materialType: 'obsidian' },
      { id: 'v_ramp_n', x: 0, yBottom: 0, yTop: 2.0, z: -14.5, width: 7, length: 7, axis: 'z', direction: 1, materialType: 'obsidian' },
      { id: 'v_ramp_aw', x: -29, yBottom: 0, yTop: 4.0, z: 14, width: 5.5, length: 8, axis: 'z', direction: -1, materialType: 'steel' },
      { id: 'v_ramp_ae', x: 29, yBottom: 0, yTop: 4.0, z: 14, width: 5.5, length: 8, axis: 'z', direction: -1, materialType: 'steel' },
    ],
    jumpPads: [
      { id: 'v_jp_w', x: -16, y: 0, z: 0, radius: 1.7, boostY: 15, boostForward: 5, color: 0xf43f5e },
      { id: 'v_jp_e', x: 16, y: 0, z: 0, radius: 1.7, boostY: 15, boostForward: 5, color: 0xf43f5e },
      { id: 'v_jp_n', x: 0, y: 0, z: -24, radius: 1.7, boostY: 15, boostForward: 5, color: 0xf43f5e },
    ],
    barrels: [
      { id: 'v_brl_1', x: -13, y: 0, z: 12 },
      { id: 'v_brl_2', x: 13, y: 0, z: 12 },
      { id: 'v_brl_3', x: -13, y: 0, z: -12 },
      { id: 'v_brl_4', x: 13, y: 0, z: -12 },
      { id: 'v_brl_5', x: 0, y: 2.0, z: -8 },
    ],
    pickups: [
      { id: 'v_pk_hp_1', kind: 'health', x: -29, y: 4.0, z: 0, respawnTime: 18, amount: 50 },
      { id: 'v_pk_sh_1', kind: 'shield', x: 29, y: 4.0, z: 0, respawnTime: 18, amount: 55 },
      { id: 'v_pk_am_1', kind: 'ammo', x: 0, y: 0, z: 22, respawnTime: 12, amount: 1 },
      { id: 'v_pk_am_2', kind: 'ammo', x: 0, y: 0, z: -20, respawnTime: 12, amount: 1 },
      { id: 'v_pk_od_1', kind: 'overdrive', x: 0, y: 4.0, z: 0, respawnTime: 26, amount: 16 },
    ],
    enemySpawns: [
      { id: 'v_sp_1', x: -29, y: 4.0, z: -6, tier: 'elevated' },
      { id: 'v_sp_2', x: 29, y: 4.0, z: -6, tier: 'elevated' },
      { id: 'v_sp_3', x: -24, y: 0, z: -26, tier: 'ground' },
      { id: 'v_sp_4', x: 24, y: 0, z: -26, tier: 'ground' },
      { id: 'v_sp_5', x: 0, y: 0, z: -28, tier: 'ground' },
      { id: 'v_sp_6', x: -14, y: 7.0, z: -10, tier: 'air' },
      { id: 'v_sp_7', x: 14, y: 7.0, z: -10, tier: 'air' },
      { id: 'v_sp_boss', x: 0, y: 4.0, z: -2, tier: 'boss' },
    ],
    accentLights: [
      { x: 0, y: 11, z: 0, color: 0xf43f5e, intensity: 30, distance: 34 },
      { x: -29, y: 8, z: 0, color: 0xfb7185, intensity: 16, distance: 26 },
      { x: 29, y: 8, z: 0, color: 0xfb7185, intensity: 16, distance: 26 },
      { x: 0, y: 7, z: -24, color: 0xf59e0b, intensity: 16, distance: 24 },
    ],
    waves: [
      {
        waveNumber: 1,
        title: 'Vault Lockdown',
        subtitle: 'Security troopers and drones converging from all four obsidian pillars.',
        entries: [
          { enemyType: 'drone', count: 3, spawnDelay: 0.35 },
          { enemyType: 'interceptor', count: 3, spawnDelay: 0.4 },
          { enemyType: 'stalker', count: 3, spawnDelay: 0.55 },
          { enemyType: 'trooper', count: 4, spawnDelay: 0.5 },
        ],
        bonusScore: 750,
      },
      {
        waveNumber: 2,
        title: 'Alcove Overmatch',
        subtitle: 'Snipers and Gunships holding the alcoves while Breachers and Stalkers rush.',
        entries: [
          { enemyType: 'sniper', count: 3, spawnDelay: 0.7 },
          { enemyType: 'gunship', count: 2, spawnDelay: 0.9 },
          { enemyType: 'breacher', count: 4, spawnDelay: 0.7 },
          { enemyType: 'stalker', count: 3, spawnDelay: 0.6 },
        ],
        bonusScore: 1200,
      },
      {
        waveNumber: 3,
        title: 'Obsidian Vanguard',
        subtitle: 'Juggernauts and Bastion Siege Walkers fortified atop the sanctum steps.',
        entries: [
          { enemyType: 'heavy', count: 3, spawnDelay: 0.85 },
          { enemyType: 'artillery', count: 3, spawnDelay: 0.9 },
          { enemyType: 'sniper', count: 2, spawnDelay: 0.9 },
          { enemyType: 'interceptor', count: 5, spawnDelay: 0.35 },
        ],
        bonusScore: 1750,
      },
      {
        waveNumber: 4,
        title: 'Vault Sovereign',
        subtitle: 'Overseer Warden commanding maximum containment force.',
        entries: [
          { enemyType: 'warden', count: 1, spawnDelay: 0.5 },
          { enemyType: 'gunship', count: 2, spawnDelay: 0.9 },
          { enemyType: 'artillery', count: 2, spawnDelay: 1.0 },
          { enemyType: 'heavy', count: 2, spawnDelay: 1.0 },
          { enemyType: 'stalker', count: 3, spawnDelay: 0.7 },
        ],
        bonusScore: 3900,
      },
    ],
  },
};

export const SECTOR_ORDER: SectorId[] = [
  'foundry',
  'cryo',
  'obsidian',
  'dock',
  'reactor',
  'spire',
  'vault',
];

export function generateEndlessWave(waveNumber: number): WaveDefinition {
  const scale = waveNumber;
  const fullEntries: WaveDefinition['entries'] = [
    { enemyType: 'drone', count: Math.min(7, 2 + Math.floor(scale * 0.6)), spawnDelay: 0.35 },
    { enemyType: 'interceptor', count: Math.min(6, 1 + Math.floor(scale * 0.55)), spawnDelay: 0.4 },
    { enemyType: 'trooper', count: Math.min(8, 2 + Math.floor(scale * 0.7)), spawnDelay: 0.55 },
  ];

  if (waveNumber >= 2) {
    fullEntries.push({
      enemyType: 'stalker',
      count: Math.min(5, Math.floor(scale * 0.55)),
      spawnDelay: 0.7,
    });
    fullEntries.push({
      enemyType: 'breacher',
      count: Math.min(4, Math.floor(scale * 0.5)),
      spawnDelay: 0.8,
    });
  }
  if (waveNumber >= 3) {
    fullEntries.push({
      enemyType: 'sniper',
      count: Math.min(4, Math.floor((scale - 1) * 0.45)),
      spawnDelay: 1.0,
    });
    fullEntries.push({
      enemyType: 'gunship',
      count: Math.min(3, Math.floor((scale - 1) * 0.4)),
      spawnDelay: 1.05,
    });
  }
  if (waveNumber >= 4) {
    fullEntries.push({
      enemyType: 'artillery',
      count: Math.min(3, Math.floor((scale - 2) * 0.4)),
      spawnDelay: 1.15,
    });
    fullEntries.push({
      enemyType: 'heavy',
      count: Math.min(4, Math.floor((scale - 2) * 0.42)),
      spawnDelay: 1.2,
    });
  }
  if (waveNumber % 4 === 0) {
    fullEntries.push({
      enemyType: 'warden',
      count: Math.min(2, Math.floor(waveNumber / 4)),
      spawnDelay: 1.0,
    });
  }

  return {
    waveNumber,
    title: waveNumber % 4 === 0 ? `Boss Surge ${waveNumber}` : `Endless Wave ${waveNumber}`,
    subtitle:
      waveNumber % 4 === 0
        ? 'Apex Overseer Warden detected in sector!'
        : `Hostile escalation tier ${waveNumber} inbound.`,
    entries: fullEntries,
    bonusScore: 400 + waveNumber * 250,
  };
}
