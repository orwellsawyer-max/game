import { useCallback, useEffect, useRef, useState } from 'react';
import { CampaignHub } from './components/CampaignHub';
import { CityInteractionsModal } from './components/CityInteractionsModal';
import { HUD } from './components/HUD';
import { MainMenu } from './components/MainMenu';
import { OpenWorldMapModal } from './components/OpenWorldMapModal';
import {
  EndMatchScreen,
  FieldUpgradeModal,
  PauseModal,
  SettingsModal,
} from './components/PauseAndEndScreens';
import { SoundEngine } from './engine/audio/SoundEngine';
import { GameEngine } from './engine/core/GameEngine';
import {
  addCareerCredits,
  claimCommendationReward,
  createCampaignSlot,
  DEFAULT_KEYBINDS,
  DEFAULT_SETTINGS,
  deleteCampaignSlot,
  loadCampaignSlots,
  loadCareer,
  loadSettings,
  purchaseSuitUpgrade,
  purchaseWeaponUpgrade,
  recordMatchToCareer,
  saveSettings,
  updateCampaignSlot,
} from './engine/storage';
import {
  ArenaModifierId,
  CampaignSaveSlot,
  CareerRecord,
  DifficultyId,
  GameMode,
  GameScreen,
  GameSettings,
  HudSnapshot,
  MatchStats,
  OpenWorldRegionId,
  RivalPersonaId,
  SectorId,
  SuitUpgradeStat,
  WeaponId,
  WeaponUpgradeStat,
} from './engine/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const crosshairRef = useRef<HTMLDivElement | null>(null);

  const [screen, setScreen] = useState<GameScreen>('menu');
  const [selectedSector, setSelectedSector] = useState<SectorId>('foundry');
  const [selectedMode, setSelectedMode] = useState<GameMode>('campaign');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyId>('veteran');
  const [selectedModifier, setSelectedModifier] = useState<ArenaModifierId>('standard');
  const [selectedRivalId, setSelectedRivalId] = useState<RivalPersonaId>('kraken');
  const [duelRoundsToWin, setDuelRoundsToWin] = useState<number>(4);

  const [campaignSlots, setCampaignSlots] = useState<CampaignSaveSlot[]>(() =>
    loadCampaignSlots(),
  );
  const [activeCampaignSlotId, setActiveCampaignSlotId] = useState<1 | 2 | 3 | null>(null);
  const [worldMapOpen, setWorldMapOpen] = useState(false);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [upgradesOpen, setUpgradesOpen] = useState(false);
  const [career, setCareer] = useState<CareerRecord>(() => loadCareer());

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [matchStats, setMatchStats] = useState<MatchStats | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const sound = new SoundEngine();
    sound.setVolumes(
      settings.masterVolume,
      settings.sfxVolume,
      settings.ambientVolume,
    );
    soundRef.current = sound;

    const initialCareer = loadCareer();
    const engine = new GameEngine(mount, sound, settings, initialCareer, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onCrosshairFrame: (frame) => {
        const el = crosshairRef.current;
        if (!el) return;
        const gap = Math.max(4, Math.min(54, frame.spreadPx));
        el.style.setProperty('--xhair-gap', `${gap.toFixed(1)}px`);
        el.style.setProperty('--xhair-circle-size', `${Math.max(16, gap * 1.95).toFixed(1)}px`);
        el.style.setProperty('--xhair-ads', frame.adsBlend.toFixed(3));
        el.style.setProperty(
          '--xhair-ring-opacity',
          (frame.isCrouching && !frame.isMoving ? 0.38 : 0.78 - frame.adsBlend * 0.3).toFixed(2),
        );
        el.dataset.stance = frame.isCrouching
          ? 'crouch'
          : frame.isSliding
            ? 'slide'
            : !frame.isGrounded
              ? 'air'
              : frame.isMoving
                ? 'move'
                : 'steady';
      },
      onPauseRequested: () => {
        setScreen((prev) => {
          if (prev === 'playing') {
            engine.setPaused(true);
            return 'paused';
          }
          return prev;
        });
      },
      onCreditDelta: (delta) => {
        const updated = addCareerCredits(delta);
        setCareer(updated);
      },
      onCampaignSaveUpdate: (updatedSlot) => {
        const nextList = updateCampaignSlot(updatedSlot);
        setCampaignSlots(nextList);
      },
      onMatchEnd: (stats) => {
        const updatedCareer = recordMatchToCareer(stats, true);
        setCareer(updatedCareer);
        setMatchStats(stats);
        setUpgradesOpen(false);
        setSettingsOpen(false);
        setWorldMapOpen(false);
        setScreen(stats.victory ? 'victory' : 'gameover');
      },
      onContextLost: () => {
        setContextLost(true);
      },
      onContextRestored: () => {
        setContextLost(false);
      },
    });

    engineRef.current = engine;

    return () => {
      engine.dispose();
      sound.dispose();
      engineRef.current = null;
      soundRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global [M] Tactical Map toggle while in Open-World Campaign
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyM') return;
      if (!hud?.openWorld || hud.cutscene) return;
      if (hud.openWorld.activeChoice || hud.openWorld.activeShop) return;
      if (screen !== 'playing' && !worldMapOpen) return;

      e.preventDefault();
      const engine = engineRef.current;
      if (!engine) return;

      setWorldMapOpen((prev) => {
        const next = !prev;
        if (next) {
          engine.setPaused(true);
          setScreen('paused');
        } else {
          engine.setPaused(false);
          setScreen('playing');
          engine.requestPointerLock();
        }
        return next;
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud?.openWorld, hud?.cutscene, screen, worldMapOpen]);

  const handleLaunchMatch = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    soundRef.current?.playUiClick();
    setMatchStats(null);
    setUpgradesOpen(false);
    setSettingsOpen(false);
    setWorldMapOpen(false);
    setActiveCampaignSlotId(null);
    setScreen('playing');

    if (selectedMode === 'duel') {
      engine.startDuel(selectedSector, selectedDifficulty, selectedRivalId, duelRoundsToWin);
    } else {
      engine.startMatch(selectedSector, selectedMode, selectedDifficulty, selectedModifier);
    }
    engine.requestPointerLock();
  }, [
    selectedSector,
    selectedMode,
    selectedDifficulty,
    selectedModifier,
    selectedRivalId,
    duelRoundsToWin,
  ]);

  const handleLaunchCampaign = useCallback(
    (slot: CampaignSaveSlot) => {
      const engine = engineRef.current;
      if (!engine) return;
      soundRef.current?.playUiClick();
      setMatchStats(null);
      setUpgradesOpen(false);
      setSettingsOpen(false);
      setWorldMapOpen(false);
      setActiveCampaignSlotId(slot.slotId);
      setScreen('playing');
      engine.startOpenWorld(slot, slot.difficulty);
      engine.requestPointerLock();
    },
    [],
  );

  const handleCreateCampaignSlot = useCallback(
    (slotId: 1 | 2 | 3, callsign: string, difficulty: DifficultyId) => {
      const nextList = createCampaignSlot(slotId, callsign, difficulty);
      setCampaignSlots(nextList);
      const created = nextList.find((s) => s.slotId === slotId);
      if (created) {
        handleLaunchCampaign(created);
      }
    },
    [handleLaunchCampaign],
  );

  const handleDeleteCampaignSlot = useCallback((slotId: 1 | 2 | 3) => {
    soundRef.current?.playUiClick();
    setCampaignSlots(deleteCampaignSlot(slotId));
  }, []);

  const handleResume = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    soundRef.current?.playUiClick();
    setSettingsOpen(false);
    setUpgradesOpen(false);
    setWorldMapOpen(false);
    setScreen('playing');
    engine.setPaused(false);
    engine.requestPointerLock();
  }, []);

  const handleExitToMenu = useCallback(() => {
    const engine = engineRef.current;
    soundRef.current?.playUiClick();
    soundRef.current?.stopAmbient();
    const wasCampaign = hud?.mode === 'open_world';
    if (wasCampaign) {
      engine?.persistOpenWorldSave();
    }
    engine?.setPaused(true);
    setSettingsOpen(false);
    setUpgradesOpen(false);
    setWorldMapOpen(false);
    setMatchStats(null);
    setScreen(wasCampaign ? 'campaign_hub' : 'menu');
  }, [hud?.mode]);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleResetSettings = useCallback(() => {
    const defaults: GameSettings = {
      ...DEFAULT_SETTINGS,
      keybinds: { ...DEFAULT_KEYBINDS },
    };
    setSettings(defaults);
    saveSettings(defaults);
    engineRef.current?.updateSettings(defaults);
  }, []);

  const handleSelectWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.switchWeapon(id);
  }, []);

  const handleSelectGrenade = useCallback(() => {
    engineRef.current?.toggleGrenadeEquip();
  }, []);

  const handleUpgradeWeapon = useCallback(
    (weaponId: WeaponId, stat: WeaponUpgradeStat) => {
      const updated = purchaseWeaponUpgrade(career, weaponId, stat);
      if (!updated) {
        soundRef.current?.playUpgradeError();
        return;
      }
      soundRef.current?.playUpgradePurchase();
      setCareer(updated);
      engineRef.current?.updateCareerUpgrades(
        updated.weaponUpgrades,
        updated.suitUpgrades,
      );
    },
    [career],
  );

  const handleUpgradeSuit = useCallback(
    (stat: SuitUpgradeStat) => {
      const updated = purchaseSuitUpgrade(career, stat);
      if (!updated) {
        soundRef.current?.playUpgradeError();
        return;
      }
      soundRef.current?.playUpgradePurchase();
      setCareer(updated);
      engineRef.current?.updateCareerUpgrades(
        updated.weaponUpgrades,
        updated.suitUpgrades,
      );
    },
    [career],
  );

  const handleClaimCommendation = useCallback(
    (commendationId: string) => {
      const updated = claimCommendationReward(career, commendationId);
      if (!updated) {
        soundRef.current?.playUpgradeError();
        return;
      }
      soundRef.current?.playUpgradePurchase();
      setCareer(updated);
    },
    [career],
  );

  const activeCampaignSlot =
    campaignSlots.find((s) => s.slotId === activeCampaignSlotId) ?? null;

  return (
    <div className="relative w-full h-full bg-[#0A0D12] overflow-hidden">
      {/* Isolated WebGL Viewport Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 bg-[#0A0D12]/95 flex flex-col items-center justify-center p-6 text-center">
          <h2 className="font-display text-2xl font-bold text-white">
            Graphics Context Interrupted
          </h2>
          <p className="text-sm text-slate-400 mt-2 max-w-md">
            Your browser suspended the 3D rendering context. Waiting for automatic recovery, or reload to reinitialize the arena.
          </p>
        </div>
      )}

      {/* Main Command Menu (Normal Mode) */}
      {screen === 'menu' && (
        <MainMenu
          selectedSector={selectedSector}
          selectedMode={selectedMode}
          selectedDifficulty={selectedDifficulty}
          selectedModifier={selectedModifier}
          selectedRivalId={selectedRivalId}
          duelRoundsToWin={duelRoundsToWin}
          career={career}
          settings={settings}
          onSelectSector={(id) => {
            soundRef.current?.playUiClick();
            setSelectedSector(id);
          }}
          onSelectMode={(mode) => {
            soundRef.current?.playUiClick();
            setSelectedMode(mode);
          }}
          onSelectDifficulty={(diff) => {
            soundRef.current?.playUiClick();
            setSelectedDifficulty(diff);
          }}
          onSelectModifier={(mod) => {
            soundRef.current?.playUiClick();
            setSelectedModifier(mod);
          }}
          onSelectRival={(rid) => {
            soundRef.current?.playUiClick();
            setSelectedRivalId(rid);
          }}
          onSelectDuelRounds={(r) => {
            soundRef.current?.playUiClick();
            setDuelRoundsToWin(r);
          }}
          onUpgradeWeapon={handleUpgradeWeapon}
          onUpgradeSuit={handleUpgradeSuit}
          onClaimCommendation={handleClaimCommendation}
          onOpenCampaignHub={() => {
            soundRef.current?.playUiClick();
            setScreen('campaign_hub');
          }}
          onLaunch={handleLaunchMatch}
          onOpenSettings={() => {
            soundRef.current?.playUiClick();
            setSettingsOpen(true);
          }}
        />
      )}

      {/* Standalone Open-World Story Campaign Hub */}
      {screen === 'campaign_hub' && (
        <CampaignHub
          slots={campaignSlots}
          defaultCallsign={settings.playerCallsign}
          selectedDifficulty={selectedDifficulty}
          onSelectDifficulty={(d) => {
            soundRef.current?.playUiClick();
            setSelectedDifficulty(d);
          }}
          onCreateSlot={handleCreateCampaignSlot}
          onDeleteSlot={handleDeleteCampaignSlot}
          onLaunchCampaign={handleLaunchCampaign}
          onBackToMenu={() => {
            soundRef.current?.playUiClick();
            setScreen('menu');
          }}
        />
      )}

      {/* Active In-Game HUD */}
      {(screen === 'playing' || screen === 'paused') && hud && (
        <HUD
          hud={hud}
          settings={settings}
          crosshairRef={crosshairRef}
          onRequestPointerLock={() => engineRef.current?.requestPointerLock()}
          onSelectWeapon={handleSelectWeapon}
          onSelectGrenade={handleSelectGrenade}
          onSkipCutscene={() => engineRef.current?.skipCutscene()}
          onOpenWorldMap={() => {
            if (hud.openWorld) {
              engineRef.current?.setPaused(true);
              setScreen('paused');
              setWorldMapOpen(true);
            }
          }}
        />
      )}

      {/* City Shop Counters & Branching Story Choice Encounters */}
      {screen === 'playing' &&
        hud?.mode === 'open_world' &&
        hud.openWorld &&
        (hud.openWorld.activeChoice || hud.openWorld.activeShop) && (
          <CityInteractionsModal
            activeChoice={hud.openWorld.activeChoice}
            activeShop={hud.openWorld.activeShop}
            cash={hud.openWorld.cash}
            ownedWeapons={hud.weapons.filter((w) => w.unlocked).map((w) => w.id)}
            onSelectChoice={(optionId) => engineRef.current?.selectDialogueChoice(optionId)}
            onBuyItem={(itemId) => engineRef.current?.buyShopItem(itemId)}
            onRobShop={() => engineRef.current?.robActiveShop()}
            onSafehouseRest={() => engineRef.current?.safehouseRest()}
            onCloseShop={() => engineRef.current?.closeCityModal()}
          />
        )}

      {/* In-Game Open-World Tactical Map Modal */}
      {worldMapOpen && hud?.openWorld && (
        <OpenWorldMapModal
          slot={activeCampaignSlot}
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          playerYaw={hud.playerYaw}
          activeMissionId={hud.openWorld.activeMissionId}
          onFastTravel={(regionId: OpenWorldRegionId) => {
            engineRef.current?.openWorldFastTravel(regionId);
            handleResume();
          }}
          onTrackMission={(missionId: string) => {
            engineRef.current?.trackOpenWorldMission(missionId);
            handleResume();
          }}
          onLaunchMission={(missionId: string) => {
            engineRef.current?.launchOpenWorldMission(missionId);
            handleResume();
          }}
          onSetWaypoint={(x: number, z: number, label: string) => {
            engineRef.current?.setOpenWorldWaypoint(x, z, label);
          }}
          onClose={handleResume}
        />
      )}

      {/* Pause Overlay */}
      {screen === 'paused' && !settingsOpen && !upgradesOpen && !worldMapOpen && (
        <PauseModal
          credits={career.credits}
          isOpenWorld={hud?.mode === 'open_world'}
          onResume={handleResume}
          onRestart={handleLaunchMatch}
          onOpenWorldMap={() => {
            soundRef.current?.playUiClick();
            setWorldMapOpen(true);
          }}
          onOpenUpgrades={() => {
            soundRef.current?.playUiClick();
            setUpgradesOpen(true);
          }}
          onOpenSettings={() => {
            soundRef.current?.playUiClick();
            setSettingsOpen(true);
          }}
          onExitToMenu={handleExitToMenu}
        />
      )}

      {/* Mid-Match Field Upgrade Modal */}
      {screen === 'paused' && upgradesOpen && (
        <FieldUpgradeModal
          career={career}
          onUpgradeWeapon={handleUpgradeWeapon}
          onUpgradeSuit={handleUpgradeSuit}
          onClose={() => {
            soundRef.current?.playUiClick();
            setUpgradesOpen(false);
          }}
        />
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleUpdateSettings}
          onResetDefaults={handleResetSettings}
          onClose={() => {
            soundRef.current?.playUiClick();
            setSettingsOpen(false);
          }}
        />
      )}

      {/* Victory / Game Over Debrief */}
      {(screen === 'victory' || screen === 'gameover') && matchStats && (
        <EndMatchScreen
          stats={matchStats}
          onReplay={handleLaunchMatch}
          onExitToMenu={handleExitToMenu}
        />
      )}
    </div>
  );
}
