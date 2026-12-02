import { useCallback, useEffect, useRef, useState } from 'react';
import { HUD } from './components/HUD';
import { MainMenu } from './components/MainMenu';
import {
  EndMatchScreen,
  FieldUpgradeModal,
  PauseModal,
  SettingsModal,
} from './components/PauseAndEndScreens';
import { War20Hub } from './components/War20Hub';
import { War20ShopModal } from './components/War20ShopModal';
import { SoundEngine } from './engine/audio/SoundEngine';
import { GameEngine } from './engine/core/GameEngine';
import {
  addCareerCredits,
  claimCommendationReward,
  DEFAULT_KEYBINDS,
  DEFAULT_SETTINGS,
  formatKeyCode,
  getWar20EquippedAttachments,
  getWar20UnlockedAttachments,
  loadCareer,
  loadSettings,
  loadWar20Profile,
  purchaseNormalWeapon,
  purchaseOrEquipNormalAttachment,
  purchaseSuitUpgrade,
  purchaseWeaponUpgrade,
  recordMatchToCareer,
  saveSettings,
  saveWar20Profile,
  setNormalHotbarOrder,
  setNormalLoadoutGuns,
  War20ShopProfile,
} from './engine/storage';
import {
  ArenaModifierId,
  AttachmentId,
  AttachmentSlot,
  CareerRecord,
  DifficultyId,
  DuelDifficultyId,
  GameMode,
  GameScreen,
  GameSettings,
  HotbarSlotItem,
  HudSnapshot,
  MatchStats,
  RivalPersonaId,
  SectorId,
  SuitUpgradeStat,
  War20SupportId,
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
  const [selectedDuelDifficulty, setSelectedDuelDifficulty] =
    useState<DuelDifficultyId>('veteran');
  const [selectedModifier, setSelectedModifier] = useState<ArenaModifierId>('standard');
  const [selectedRivalId, setSelectedRivalId] = useState<RivalPersonaId>('kraken');
  const [duelRoundsToWin, setDuelRoundsToWin] = useState<number>(4);

  const [war20Profile, setWar20Profile] = useState<War20ShopProfile>(() => loadWar20Profile());
  const [war20ShopOpen, setWar20ShopOpen] = useState(false);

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
            engine.setWar20ShopOpen(false);
            setWar20ShopOpen(false);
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
      onWar20CashChange: (newCash) => {
        setWar20Profile((prev) => {
          const next = { ...prev, warCash: newCash };
          saveWar20Profile(next);
          return next;
        });
      },
      onWar20WeaponUnlocked: (weaponId) => {
        setWar20Profile((prev) => {
          const unlockedWeapons = prev.unlockedWeapons.includes(weaponId)
            ? prev.unlockedWeapons
            : [...prev.unlockedWeapons, weaponId];
          const next = { ...prev, unlockedWeapons, equippedWeaponId: weaponId };
          saveWar20Profile(next);
          return next;
        });
      },
      onWar20ShopToggle: () => {
        setWar20ShopOpen((prev) => {
          const next = !prev;
          engine.setWar20ShopOpen(next);
          if (!next) {
            engine.requestPointerLock();
          }
          return next;
        });
      },
      onMatchEnd: (stats) => {
        const updatedCareer = recordMatchToCareer(stats, true);
        setCareer(updatedCareer);
        setMatchStats(stats);
        setUpgradesOpen(false);
        setSettingsOpen(false);
        setWar20ShopOpen(false);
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

  const handleLaunchMatch = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    soundRef.current?.playUiClick();
    setMatchStats(null);
    setUpgradesOpen(false);
    setSettingsOpen(false);
    setWar20ShopOpen(false);
    setScreen('playing');

    const loadout = {
      guns: career.selectedLoadoutGuns,
      hotbarOrder: career.hotbarOrder,
      attachments: career.equippedAttachments,
    };

    if (selectedMode === 'duel') {
      engine.startDuel(
        selectedSector,
        selectedDuelDifficulty,
        selectedRivalId,
        duelRoundsToWin,
        loadout,
      );
    } else {
      engine.startMatch(
        selectedSector,
        selectedMode === 'war20' ? 'campaign' : selectedMode,
        selectedDifficulty,
        selectedModifier,
        loadout,
      );
    }
    engine.requestPointerLock();
  }, [
    career.equippedAttachments,
    career.hotbarOrder,
    career.selectedLoadoutGuns,
    duelRoundsToWin,
    selectedDifficulty,
    selectedDuelDifficulty,
    selectedMode,
    selectedModifier,
    selectedRivalId,
    selectedSector,
  ]);

  const handleDeployWar20 = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    soundRef.current?.playUiClick();
    setMatchStats(null);
    setUpgradesOpen(false);
    setSettingsOpen(false);
    setWar20ShopOpen(false);
    setScreen('playing');
    engine.startWar20(
      selectedDifficulty,
      war20Profile.equippedWeaponId,
      war20Profile.warCash,
      war20Profile.equippedAttachments,
    );
    engine.requestPointerLock();
  }, [
    selectedDifficulty,
    war20Profile.equippedWeaponId,
    war20Profile.warCash,
    war20Profile.equippedAttachments,
  ]);

  const handleHubBuyOrEquipWar20Weapon = useCallback(
    (weaponId: WeaponId, price: number, alreadyOwned: boolean) => {
      setWar20Profile((prev) => {
        if (!alreadyOwned && prev.warCash < price) {
          soundRef.current?.playUpgradeError();
          return prev;
        }
        soundRef.current?.playUpgradePurchase();
        const nextCash = alreadyOwned ? prev.warCash : prev.warCash - price;
        const unlockedWeapons = prev.unlockedWeapons.includes(weaponId)
          ? prev.unlockedWeapons
          : [...prev.unlockedWeapons, weaponId];
        const next: War20ShopProfile = {
          ...prev,
          warCash: nextCash,
          unlockedWeapons,
          equippedWeaponId: weaponId,
        };
        saveWar20Profile(next);
        return next;
      });
    },
    [],
  );

  const handleInMatchBuyOrEquipWar20Weapon = useCallback(
    (weaponId: WeaponId, price: number, alreadyOwned: boolean) => {
      const engine = engineRef.current;
      if (!engine) return;
      const ok = engine.war20BuyOrEquipWeapon(weaponId, price, alreadyOwned);
      if (ok) {
        setWar20Profile((prev) => {
          const unlockedWeapons = prev.unlockedWeapons.includes(weaponId)
            ? prev.unlockedWeapons
            : [...prev.unlockedWeapons, weaponId];
          const next: War20ShopProfile = {
            ...prev,
            unlockedWeapons,
            equippedWeaponId: weaponId,
          };
          saveWar20Profile(next);
          return next;
        });
      }
    },
    [],
  );

  const handleBuyOrEquipWar20Attachment = useCallback(
    (
      weaponId: WeaponId,
      slot: AttachmentSlot,
      attachmentId: AttachmentId,
      price: number,
      alreadyOwned: boolean,
    ) => {
      setWar20Profile((prev) => {
        if (!alreadyOwned && prev.warCash < price) {
          soundRef.current?.playUpgradeError();
          return prev;
        }
        soundRef.current?.playUpgradePurchase();
        const nextCash = alreadyOwned ? prev.warCash : prev.warCash - price;
        const currentOwned = getWar20UnlockedAttachments(prev, weaponId);
        const nextOwned = currentOwned.includes(attachmentId)
          ? currentOwned
          : [...currentOwned, attachmentId];
        const currentEquipped = getWar20EquippedAttachments(prev, weaponId);
        const nextEquipped = {
          ...currentEquipped,
          [slot]: attachmentId,
        };
        const next: War20ShopProfile = {
          ...prev,
          warCash: nextCash,
          unlockedAttachments: {
            ...prev.unlockedAttachments,
            [weaponId]: nextOwned,
          },
          equippedAttachments: {
            ...prev.equippedAttachments,
            [weaponId]: nextEquipped,
          },
        };
        saveWar20Profile(next);
        engineRef.current?.war20UpdateAttachment(weaponId, nextEquipped);
        return next;
      });
    },
    [],
  );

  const handleInMatchBuySupply = useCallback(
    (kind: 'armor' | 'ammo' | 'health', price: number) => {
      engineRef.current?.war20BuySupply(kind, price);
    },
    [],
  );

  const handleInMatchBuySupport = useCallback(
    (kind: War20SupportId, price: number) => {
      engineRef.current?.war20BuySupport(kind, price);
    },
    [],
  );

  const handleResume = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    soundRef.current?.playUiClick();
    setSettingsOpen(false);
    setUpgradesOpen(false);
    setWar20ShopOpen(false);
    engine.setWar20ShopOpen(false);
    setScreen('playing');
    engine.setPaused(false);
    engine.requestPointerLock();
  }, []);

  const handleExitToMenu = useCallback(() => {
    const engine = engineRef.current;
    soundRef.current?.playUiClick();
    soundRef.current?.stopAmbient();
    const wasWar20 = hud?.mode === 'war20';
    engine?.setWar20ShopOpen(false);
    engine?.setPaused(true);
    setSettingsOpen(false);
    setUpgradesOpen(false);
    setWar20ShopOpen(false);
    setMatchStats(null);
    setScreen(wasWar20 ? 'war20_hub' : 'menu');
  }, [hud?.mode]);

  const handleReplay = useCallback(() => {
    if (hud?.mode === 'war20' || matchStats?.mode === 'war20') {
      handleDeployWar20();
    } else {
      handleLaunchMatch();
    }
  }, [handleDeployWar20, handleLaunchMatch, hud?.mode, matchStats?.mode]);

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

  const handleSelectHotbarSlot = useCallback((slotIndex: number) => {
    engineRef.current?.selectHotbarSlot(slotIndex);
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

  const handleBuyNormalWeapon = useCallback(
    (weaponId: WeaponId) => {
      const updated = purchaseNormalWeapon(career, weaponId);
      if (!updated) {
        soundRef.current?.playUpgradeError();
        return;
      }
      soundRef.current?.playUpgradePurchase();
      setCareer(updated);
    },
    [career],
  );

  const handleBuyOrEquipNormalAttachment = useCallback(
    (weaponId: WeaponId, slot: AttachmentSlot, attachmentId: AttachmentId) => {
      const updated = purchaseOrEquipNormalAttachment(career, weaponId, slot, attachmentId);
      if (!updated) {
        soundRef.current?.playUpgradeError();
        return;
      }
      soundRef.current?.playUpgradePurchase();
      setCareer(updated);
    },
    [career],
  );

  const handleSetNormalLoadoutGuns = useCallback(
    (guns: [WeaponId, WeaponId, WeaponId]) => {
      soundRef.current?.playUiClick();
      const updated = setNormalLoadoutGuns(career, guns);
      setCareer(updated);
    },
    [career],
  );

  const handleSetNormalHotbarOrder = useCallback(
    (order: HotbarSlotItem[]) => {
      soundRef.current?.playUiClick();
      const updated = setNormalHotbarOrder(career, order);
      setCareer(updated);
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

      {/* Main Command Menu (Combat Ops & 1v1 Duel Modes) */}
      {screen === 'menu' && (
        <MainMenu
          selectedSector={selectedSector}
          selectedMode={selectedMode}
          selectedDifficulty={selectedDifficulty}
          selectedDuelDifficulty={selectedDuelDifficulty}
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
          onSelectDuelDifficulty={(diff) => {
            soundRef.current?.playUiClick();
            setSelectedDuelDifficulty(diff);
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
          onBuyNormalWeapon={handleBuyNormalWeapon}
          onBuyOrEquipNormalAttachment={handleBuyOrEquipNormalAttachment}
          onSetNormalLoadoutGuns={handleSetNormalLoadoutGuns}
          onSetNormalHotbarOrder={handleSetNormalHotbarOrder}
          onClaimCommendation={handleClaimCommendation}
          onOpenWar20Hub={() => {
            soundRef.current?.playUiClick();
            setScreen('war20_hub');
          }}
          onLaunch={handleLaunchMatch}
          onOpenSettings={() => {
            soundRef.current?.playUiClick();
            setSettingsOpen(true);
          }}
        />
      )}

      {/* Standalone 20v20 Battlefield Warfare Hub & Gun Shop */}
      {screen === 'war20_hub' && (
        <War20Hub
          profile={war20Profile}
          selectedDifficulty={selectedDifficulty}
          settings={settings}
          onSelectDifficulty={(d) => {
            soundRef.current?.playUiClick();
            setSelectedDifficulty(d);
          }}
          onBuyOrEquipWeapon={handleHubBuyOrEquipWar20Weapon}
          onBuyOrEquipAttachment={handleBuyOrEquipWar20Attachment}
          onDeploy={handleDeployWar20}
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
          onSelectHotbarSlot={handleSelectHotbarSlot}
          onSelectGrenade={handleSelectGrenade}
          onOpenWar20Shop={() => {
            if (hud.mode !== 'war20') return;
            soundRef.current?.playUiClick();
            setScreen('playing');
            engineRef.current?.setPaused(false);
            setWar20ShopOpen(true);
            engineRef.current?.setWar20ShopOpen(true);
          }}
          onBuyWar20Support={handleInMatchBuySupport}
        />
      )}

      {/* In-Match 20v20 Field Gun Shop Modal */}
      {screen === 'playing' && hud?.mode === 'war20' && war20ShopOpen && (() => {
        const eqId = hud.war20?.equippedWeaponId ?? war20Profile.equippedWeaponId;
        return (
          <War20ShopModal
            warCash={hud.war20?.warCash ?? war20Profile.warCash}
            unlockedWeapons={war20Profile.unlockedWeapons}
            equippedWeaponId={eqId}
            unlockedAttachments={getWar20UnlockedAttachments(war20Profile, eqId)}
            equippedAttachments={getWar20EquippedAttachments(war20Profile, eqId)}
            health={hud.health}
            maxHealth={hud.maxHealth}
            shield={hud.shield}
            maxShield={hud.maxShield}
            shopKeyLabel={formatKeyCode(settings.keybinds.shop)}
            onBuyOrEquipWeapon={handleInMatchBuyOrEquipWar20Weapon}
            onBuyOrEquipAttachment={handleBuyOrEquipWar20Attachment}
            onBuySupply={handleInMatchBuySupply}
            onBuySupport={handleInMatchBuySupport}
            onClose={() => {
              soundRef.current?.playUiClick();
              setWar20ShopOpen(false);
              engineRef.current?.setWar20ShopOpen(false);
              engineRef.current?.requestPointerLock();
            }}
          />
        );
      })()}

      {/* Pause Overlay */}
      {screen === 'paused' && !settingsOpen && !upgradesOpen && (
        <PauseModal
          credits={career.credits}
          isWar20={hud?.mode === 'war20'}
          onResume={handleResume}
          onRestart={handleReplay}
          onOpenWar20Shop={() => {
            soundRef.current?.playUiClick();
            setScreen('playing');
            engineRef.current?.setPaused(false);
            setWar20ShopOpen(true);
            engineRef.current?.setWar20ShopOpen(true);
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

      {/* Mid-Match Field Upgrade Modal (Combat Ops) */}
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
          onReplay={handleReplay}
          onExitToMenu={handleExitToMenu}
        />
      )}
    </div>
  );
}
