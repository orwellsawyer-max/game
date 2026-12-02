import React from 'react';
import {
  ArrowRight,
  Bomb,
  Coins,
  Crosshair,
  Flame,
  Gauge,
  Heart,
  Shield,
  ShoppingBag,
  Wind,
  Zap,
} from 'lucide-react';
import {
  GRENADES,
  WAR20_SUPPORT_CALLINS,
  WEAPONS,
} from '../engine/data/weapons';
import { formatKeyCode } from '../engine/storage';
import {
  GameSettings,
  HudSnapshot,
  KeybindAction,
  War20SupportId,
} from '../engine/types';
import { WeaponIcon } from './WeaponIcon';

interface HUDProps {
  hud: HudSnapshot;
  settings: GameSettings;
  crosshairRef?: React.RefObject<HTMLDivElement | null>;
  onRequestPointerLock: () => void;
  onSelectHotbarSlot: (slotIndex: number) => void;
  onSelectGrenade: () => void;
  onOpenWar20Shop?: () => void;
  onBuyWar20Support?: (kind: War20SupportId, price: number) => void;
}

export const HUD: React.FC<HUDProps> = ({
  hud,
  settings,
  crosshairRef,
  onRequestPointerLock,
  onSelectHotbarSlot,
  onSelectGrenade,
  onOpenWar20Shop,
  onBuyWar20Support,
}) => {
  const activeWeapon = WEAPONS[hud.activeWeaponId];
  const activeRuntime =
    hud.weapons.find((w) => w.id === hud.activeWeaponId) ?? hud.weapons[0];
  const activeGrenade = GRENADES[hud.activeGrenadeId];

  const healthRatio = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const shieldRatio = Math.max(0, Math.min(100, (hud.shield / hud.maxShield) * 100));
  const lowAmmo =
    activeRuntime &&
    activeRuntime.magAmmo <= Math.max(2, Math.ceil(activeWeapon.handling.magazineSize * 0.2));
  const scopeMode = hud.isAds ? hud.activeScopeMode : 'none';
  const isScoped = scopeMode !== 'none';
  const isAcogScope = scopeMode === 'acog';
  const isSniperScope = scopeMode === 'sniper';
  const isThermalScope = scopeMode === 'thermal';
  const kb = settings.keybinds;
  const holdingKnife = hud.mode !== 'war20' && hud.activeHotbarKind === 'knife';
  const holdingGrenade = hud.mode !== 'war20' && hud.activeHotbarKind === 'grenade';

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Damage / Heal Vignette */}
      {hud.damageFlashTimer > 0 && (
        <div
          className="absolute inset-0 transition-opacity duration-75"
          style={{
            opacity: Math.min(0.65, hud.damageFlashTimer * 2.2),
            background:
              'radial-gradient(circle at center, transparent 50%, rgba(255, 59, 92, 0.55) 100%)',
          }}
        />
      )}
      {hud.healFlashTimer > 0 && (
        <div
          className="absolute inset-0 transition-opacity duration-75"
          style={{
            opacity: Math.min(0.38, hud.healFlashTimer * 1.4),
            background:
              'radial-gradient(circle at center, transparent 58%, rgba(16, 185, 129, 0.35) 100%)',
          }}
        />
      )}

      {/* Attachment & Weapon Magnified Scope Overlays */}
      {isScoped && (
        <div className="absolute inset-0 flex items-center justify-center">
          {isThermalScope && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle at center, rgba(6, 182, 212, 0.14) 0%, rgba(15, 23, 42, 0.35) 55%, rgba(4, 7, 12, 0.96) 100%)',
              }}
            />
          )}
          <div
            className="w-full h-full"
            style={{
              background: isThermalScope
                ? 'radial-gradient(circle at center, transparent min(232px, 39vmin), rgba(4, 8, 14, 0.98) min(238px, 40vmin))'
                : isSniperScope
                  ? 'radial-gradient(circle at center, transparent min(226px, 38vmin), rgba(5, 8, 12, 0.98) min(232px, 39vmin))'
                  : isAcogScope
                    ? 'radial-gradient(circle at center, transparent min(192px, 32.5vmin), rgba(8, 10, 15, 0.9) min(202px, 34vmin))'
                    : 'radial-gradient(circle at center, transparent min(208px, 35.5vmin), rgba(9, 12, 18, 0.96) min(214px, 36.5vmin))',
            }}
          />
          <div
            className={`absolute rounded-full border-2 flex items-center justify-center ${
              isThermalScope
                ? 'w-[min(468px,79vmin)] h-[min(468px,79vmin)] border-cyan-300/75'
                : isSniperScope
                  ? 'w-[min(456px,77vmin)] h-[min(456px,77vmin)] border-emerald-400/70'
                  : isAcogScope
                    ? 'w-[min(392px,66vmin)] h-[min(392px,66vmin)] border-amber-400/70'
                    : 'w-[min(420px,72vmin)] h-[min(420px,72vmin)] border-[#00D2FF]/65'
            }`}
          >
            <div className="absolute inset-6 rounded-full border border-white/10" />
            <div
              className={`absolute inset-x-0 h-px ${
                isThermalScope
                  ? 'bg-cyan-300/50'
                  : isSniperScope
                    ? 'bg-emerald-300/45'
                    : isAcogScope
                      ? 'bg-amber-300/35'
                      : 'bg-[#00D2FF]/35'
              }`}
            />
            <div
              className={`absolute inset-y-0 w-px ${
                isThermalScope
                  ? 'bg-cyan-300/50'
                  : isSniperScope
                    ? 'bg-emerald-300/45'
                    : isAcogScope
                      ? 'bg-amber-300/35'
                      : 'bg-[#00D2FF]/35'
              }`}
            />
            {[-120, -84, -50, -24, 24, 50, 84, 120].map((offset) => (
              <React.Fragment key={offset}>
                <div
                  className={`absolute ${
                    isThermalScope
                      ? 'w-px h-2.5 bg-cyan-200/75'
                      : isSniperScope
                        ? 'w-px h-2.5 bg-emerald-200/70'
                        : isAcogScope
                          ? 'w-px h-2 bg-amber-200/65'
                          : 'w-px h-2 bg-white/50'
                  }`}
                  style={{ transform: `translateX(${offset}px)` }}
                />
                <div
                  className={`absolute ${
                    isThermalScope
                      ? 'h-px w-2.5 bg-cyan-200/75'
                      : isSniperScope
                        ? 'h-px w-2.5 bg-emerald-200/70'
                        : isAcogScope
                          ? 'h-px w-2 bg-amber-200/65'
                          : 'h-px w-2 bg-white/50'
                  }`}
                  style={{ transform: `translateY(${offset}px)` }}
                />
              </React.Fragment>
            ))}
            {isAcogScope && (
              <>
                <span className="absolute top-6 font-mono-tabular text-[10px] font-bold text-amber-300/90 tracking-widest">
                  {activeWeapon.code} · 4X PRISM ACOG
                </span>
                <div className="w-2.5 h-2.5 border-t-2 border-l-2 border-amber-400 rotate-45 translate-y-1" />
              </>
            )}
            {isSniperScope && (
              <>
                <span className="absolute top-6 font-mono-tabular text-[10px] font-bold text-emerald-300/90 tracking-widest">
                  {activeWeapon.code} · 8X MIL-DOT
                </span>
                <span className="absolute bottom-6 font-mono-tabular text-[10px] font-bold text-amber-300/80">
                  ZERO 300M · PRECISION BALLISTIC
                </span>
              </>
            )}
            {isThermalScope && (
              <>
                <span className="absolute top-6 font-mono-tabular text-[10px] font-bold text-cyan-300 tracking-widest">
                  {activeWeapon.code} · 12X FLIR THERMAL
                </span>
                <span className="absolute bottom-6 font-mono-tabular text-[10px] font-bold text-rose-300/90">
                  IR SIGNATURE LOCK · {hud.war20?.uavRemaining ? 'UAV LINKED' : 'OPTIC ACTIVE'}
                </span>
              </>
            )}
            {!isAcogScope && (
              <div
                className={`w-1.5 h-1.5 rounded-full ${
                  isThermalScope ? 'bg-rose-400' : isSniperScope ? 'bg-[#FF3B5C]' : 'bg-[#00D2FF]'
                }`}
              />
            )}
          </div>
        </div>
      )}

      {/* Floating Damage Numbers */}
      {hud.floatingDamages.map((fd) => (
        <div
          key={fd.id}
          className="absolute font-mono-tabular text-sm font-extrabold tracking-tight"
          style={{
            left: `${fd.screenX}px`,
            top: `${fd.screenY}px`,
            transform: 'translate(-50%, -100%)',
            opacity: fd.opacity,
            color: fd.isHeadshot ? '#FF3B5C' : fd.isShield ? '#00D2FF' : '#FFFFFF',
            textShadow: '0 2px 4px rgba(0, 0, 0, 0.95)',
          }}
        >
          {fd.amount}
          {fd.isHeadshot ? '!' : ''}
        </div>
      ))}

      {/* Directional Damage Indicators */}
      {hud.damageIndicators.map((ind) => (
        <div
          key={ind.id}
          className="absolute left-1/2 top-1/2 w-56 h-56 -ml-28 -mt-28"
          style={{
            transform: `rotate(${ind.angleRad}rad)`,
            opacity: ind.intensity * 0.9,
          }}
        >
          <div className="mx-auto w-14 h-2.5 rounded-sm bg-[#FF3B5C]" />
        </div>
      ))}

      {/* Dynamic Crosshair (Hidden while ADS or Scoped) */}
      {!hud.isAds && !isScoped && (
        <div
          ref={crosshairRef}
          className="xhair-root absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        >
          {settings.crosshairStyle === 'tactical' && (
            <div className="relative w-1 h-1">
              <div
                className="xhair-tick absolute w-[3px] h-[3px] -left-[1.5px] -top-[1.5px] rounded-full"
                style={{ backgroundColor: settings.crosshairColor }}
              />
              <div
                className="xhair-tick absolute w-3 h-[2px] -top-px rounded-[0.5px]"
                style={{
                  right: 'calc(var(--xhair-gap, 10px))',
                  backgroundColor: settings.crosshairColor,
                }}
              />
              <div
                className="xhair-tick absolute w-3 h-[2px] -top-px rounded-[0.5px]"
                style={{
                  left: 'calc(var(--xhair-gap, 10px))',
                  backgroundColor: settings.crosshairColor,
                }}
              />
              <div
                className="xhair-tick absolute h-3 w-[2px] -left-px rounded-[0.5px]"
                style={{
                  bottom: 'calc(var(--xhair-gap, 10px))',
                  backgroundColor: settings.crosshairColor,
                }}
              />
              <div
                className="xhair-tick absolute h-3 w-[2px] -left-px rounded-[0.5px]"
                style={{
                  top: 'calc(var(--xhair-gap, 10px))',
                  backgroundColor: settings.crosshairColor,
                }}
              />
              <div
                className="xhair-stance-ring absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border pointer-events-none"
                style={{
                  width: 'calc(var(--xhair-circle-size, 22px) + 10px)',
                  height: 'calc(var(--xhair-circle-size, 22px) + 10px)',
                  borderColor: settings.crosshairColor,
                  opacity: 'calc(var(--xhair-ring-opacity, 0.78) * 0.24)',
                }}
              />
            </div>
          )}

          {settings.crosshairStyle === 'dot' && (
            <div className="relative flex items-center justify-center">
              <div
                className="xhair-stance-ring absolute rounded-full border"
                style={{
                  width: 'var(--xhair-circle-size, 20px)',
                  height: 'var(--xhair-circle-size, 20px)',
                  borderColor: settings.crosshairColor,
                  opacity: 'calc(var(--xhair-ring-opacity, 0.78) * 0.42)',
                }}
              />
              <div
                className="xhair-tick w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: settings.crosshairColor }}
              />
            </div>
          )}

          {settings.crosshairStyle === 'circle' && (
            <div
              className="xhair-stance-ring relative rounded-full border-[1.75px] flex items-center justify-center"
              style={{
                width: 'var(--xhair-circle-size, 24px)',
                height: 'var(--xhair-circle-size, 24px)',
                borderColor: settings.crosshairColor,
                opacity: 'var(--xhair-ring-opacity, 0.8)',
              }}
            >
              <div
                className="xhair-tick w-1 h-1 rounded-full"
                style={{ backgroundColor: settings.crosshairColor }}
              />
            </div>
          )}

          {settings.crosshairStyle === 'chevron' && (
            <div className="relative flex items-center justify-center">
              <div
                className="w-2.5 h-2.5 border-t-2 border-l-2 rotate-45 translate-y-1"
                style={{ borderColor: settings.crosshairColor }}
              />
              <div
                className="xhair-tick absolute w-2 h-[2px] -top-px"
                style={{
                  right: 'calc(var(--xhair-gap, 10px) + 2px)',
                  backgroundColor: settings.crosshairColor,
                }}
              />
              <div
                className="xhair-tick absolute w-2 h-[2px] -top-px"
                style={{
                  left: 'calc(var(--xhair-gap, 10px) + 2px)',
                  backgroundColor: settings.crosshairColor,
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Center Feedback (Hitmarkers, Rail Charge, Reload Bar) */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        {hud.hitMarkerTimer > 0 && (
          <div className="relative w-8 h-8">
            <div
              className="absolute left-1/2 top-1/2 w-6 h-[2px] -ml-3 -mt-px rotate-45"
              style={{
                backgroundColor: hud.hitMarkerHeadshot ? '#FF3B5C' : '#FFFFFF',
              }}
            />
            <div
              className="absolute left-1/2 top-1/2 w-6 h-[2px] -ml-3 -mt-px -rotate-45"
              style={{
                backgroundColor: hud.hitMarkerHeadshot ? '#FF3B5C' : '#FFFFFF',
              }}
            />
          </div>
        )}

        {hud.chargeProgress > 0.02 && (
          <div className="absolute left-1/2 top-8 -translate-x-1/2 w-16 h-1.5 rounded bg-[#141925] border border-[#2B3750] overflow-hidden">
            <div
              className="h-full bg-[#00D2FF]"
              style={{ width: `${Math.round(hud.chargeProgress * 100)}%` }}
            />
          </div>
        )}

        {hud.isReloading && !hud.isAimingGrenade && !holdingKnife && !holdingGrenade && (
          <div className="absolute left-1/2 top-9 -translate-x-1/2 w-24 h-1.5 rounded bg-[#141925] border border-[#2B3750] overflow-hidden">
            <div
              className="h-full bg-[#F59E0B]"
              style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
            />
          </div>
        )}
      </div>

      {/* Top Left: Compact Radar & FPS */}
      <div className="absolute top-4 left-4 flex flex-col gap-2">
        {settings.showMinimap && (
          <div className="w-34 h-34 rounded-xl bg-[#131824]/92 border-2 border-[#263147] relative overflow-hidden">
            <div className="absolute inset-3 rounded-full border border-[#263147]" />
            <div className="absolute inset-x-0 top-1/2 h-px bg-[#263147]/70" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-[#263147]/70" />
            <span className="absolute top-1 left-1/2 -translate-x-1/2 font-mono-tabular text-[9px] font-bold text-[#F59E0B]">
              N
            </span>
            <div className="absolute left-1/2 top-1/2 w-0 h-0 -translate-x-1/2 -translate-y-full border-l-[18px] border-r-[18px] border-t-[42px] border-l-transparent border-r-transparent border-t-[#00D2FF]/15" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-0 h-0 border-l-[4px] border-r-[4px] border-b-[7px] border-l-transparent border-r-transparent border-b-white" />

            {hud.radarBlips.map((blip, idx) => (
              <div
                key={idx}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${50 + blip.x * 44}%`,
                  top: `${50 + blip.z * 44}%`,
                }}
              >
                <div
                  className={
                    blip.kind === 'boss'
                      ? 'w-2.5 h-2.5 rotate-45'
                      : blip.kind === 'knife'
                        ? 'w-2 h-2 rotate-45 ring-1 ring-white/80'
                        : blip.kind === 'rival'
                          ? 'w-2.5 h-2.5 rounded-full ring-1 ring-white/70'
                          : blip.kind === 'pickup' || blip.kind === 'grenade' || blip.kind === 'barrel'
                            ? 'w-1.5 h-1.5 rounded-sm'
                            : 'w-2 h-2 rounded-full'
                  }
                  style={{ backgroundColor: blip.color }}
                />
              </div>
            ))}
          </div>
        )}

        {settings.showFps && (
          <div className="px-3 py-1 rounded-lg bg-[#131824]/92 border-2 border-[#263147] text-xs font-mono-tabular font-bold text-slate-200 w-fit">
            {hud.fps} FPS · {formatTimer(hud.elapsedSeconds)}
          </div>
        )}
      </div>

      {/* Top Center: 1v1 Duel Scoreboard OR 20v20 Battle Bar OR Combat Ops Wave Strip */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        {hud.mode === 'duel' && hud.duelState ? (
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-4 px-5 py-2 rounded-xl bg-[#131824]/95 border-2 border-[#FF3B5C]">
              <div className="flex items-center gap-2">
                <span className="font-display font-extrabold text-sm text-[#00D2FF]">
                  {hud.playerCallsign}
                </span>
                <span className="font-mono-tabular font-extrabold text-xl text-white">
                  {hud.duelState.playerWins}
                </span>
              </div>

              <div className="flex flex-col items-center px-2">
                <span className="font-mono-tabular text-[10px] font-bold text-[#F59E0B]">
                  ROUND {hud.duelState.currentRound} · FT{hud.duelState.roundsToWin} ·{' '}
                  {hud.duelState.difficultyLabel}
                </span>
                <span className="font-mono-tabular text-[10px] text-slate-400">
                  {hud.duelState.roundPhase === 'intro'
                    ? `STARTING ${hud.duelState.roundCountdown.toFixed(1)}s`
                    : hud.duelState.roundPhase === 'fighting'
                      ? '1V1 LIVE DUEL'
                      : 'ROUND COMPLETE'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono-tabular font-extrabold text-xl text-white">
                  {hud.duelState.rivalWins}
                </span>
                <span className="font-display font-extrabold text-sm text-[#FF3B5C]">
                  {hud.duelState.rivalName}
                </span>
              </div>
            </div>

            <div className="w-72 px-3 py-1.5 rounded-lg bg-[#131824]/90 border border-[#263147]">
              <div className="flex items-center justify-between text-[10px] font-mono-tabular font-bold mb-1">
                <span className="text-[#FF3B5C]">
                  {hud.duelState.rivalName} ({hud.duelState.rivalTitle})
                </span>
                <span className="text-slate-300">
                  {hud.duelState.rivalHp + hud.duelState.rivalShield} HP/SHD
                </span>
              </div>
              <div className="w-full h-1.5 rounded bg-[#0D111A] overflow-hidden flex gap-0.5">
                <div
                  className="h-full bg-[#FF3B5C]"
                  style={{
                    width: `${Math.max(0, (hud.duelState.rivalHp / Math.max(1, hud.duelState.rivalMaxHp)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>
        ) : hud.mode === 'war20' && hud.war20 ? (
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-4 px-5 py-2 rounded-xl bg-[#131824]/95 border-2 border-[#263147]">
              <div className="flex items-center gap-2.5">
                <div className="text-right">
                  <div className="font-display text-xs font-extrabold text-[#38BDF8]">
                    BLUE FORCE
                  </div>
                  <div className="font-mono-tabular text-[10px] text-slate-400">
                    {hud.war20.blueAlive}/20 ALIVE
                  </div>
                </div>
                <span className="font-mono-tabular font-extrabold text-2xl text-[#38BDF8]">
                  {hud.war20.blueTickets}
                </span>
              </div>

              <div className="h-7 w-0.5 bg-[#263147]" />

              <div className="flex flex-col items-center">
                <span className="font-display text-[11px] font-extrabold text-white tracking-wide">
                  {hud.war20.sectorObjectiveLabel}
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono-tabular text-xs font-bold text-emerald-400">
                    ${hud.war20.warCash.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenWar20Shop}
                    className="pointer-events-auto px-2 py-0.5 rounded bg-[#1E2A40] hover:bg-[#293957] border border-[#38BDF8]/50 font-mono-tabular text-[10px] font-bold text-[#38BDF8] flex items-center gap-1 cursor-pointer"
                  >
                    <ShoppingBag className="w-3 h-3" />
                    [{formatKeyCode(kb.shop)}] SHOP
                  </button>
                </div>
              </div>

              <div className="h-7 w-0.5 bg-[#263147]" />

              <div className="flex items-center gap-2.5">
                <span className="font-mono-tabular font-extrabold text-2xl text-[#FF3B5C]">
                  {hud.war20.redTickets}
                </span>
                <div className="text-left">
                  <div className="font-display text-xs font-extrabold text-[#FF3B5C]">
                    RED FORCE
                  </div>
                  <div className="font-mono-tabular text-[10px] text-slate-400">
                    {hud.war20.redAlive}/20 ALIVE
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {hud.war20.sectors.map((sec) => (
                <div
                  key={sec.id}
                  className={`px-2.5 py-1 rounded-md border font-mono-tabular text-[10px] font-extrabold flex items-center gap-1.5 ${
                    sec.owner === 'blue'
                      ? 'bg-[#11253B]/95 border-[#38BDF8] text-[#38BDF8]'
                      : sec.owner === 'red'
                        ? 'bg-[#2B121D]/95 border-[#FF3B5C] text-[#FF3B5C]'
                        : 'bg-[#171E2E]/95 border-[#FACC15]/60 text-[#FACC15]'
                  }`}
                >
                  <span>SECTOR {sec.code}</span>
                  <span className="text-[9px] text-slate-300">
                    {sec.owner === 'neutral' ? `${Math.round(Math.abs(sec.progress))}%` : sec.owner.toUpperCase()}
                  </span>
                </div>
              ))}

              <div className="px-2.5 py-1 rounded-md bg-[#131824]/95 border border-[#263147] font-mono-tabular text-[10px] font-bold text-slate-200">
                [V] SQUAD: <span className="text-[#38BDF8]">{hud.war20.squadOrder.toUpperCase()}</span>
              </div>

              {hud.war20.uavRemaining > 0 && (
                <div className="px-2.5 py-1 rounded-md bg-[#11253B]/95 border border-[#38BDF8] font-mono-tabular text-[10px] font-extrabold text-[#38BDF8]">
                  UAV SWEEP {hud.war20.uavRemaining.toFixed(0)}s
                </div>
              )}
            </div>

            {hud.war20.activeContract && (
              <div className="px-3.5 py-1 rounded-lg bg-[#131824]/92 border border-[#F59E0B]/55 font-mono-tabular text-[10px] flex items-center gap-2">
                <span className="font-bold text-[#F59E0B]">CONTRACT:</span>
                <span className="text-slate-200">{hud.war20.activeContract.description}</span>
                <span className="font-bold text-emerald-400">
                  ({hud.war20.activeContract.progress}/{hud.war20.activeContract.target}) · +${hud.war20.activeContract.rewardCash}
                </span>
              </div>
            )}

            {hud.war20.playerRespawnTimer > 0 && (
              <div className="px-4 py-1.5 rounded-lg bg-[#2B121D]/95 border-2 border-[#FF3B5C] font-display text-xs font-extrabold text-white tracking-wide">
                KIA · REDEPLOYING AT BLUE FOB IN {hud.war20.playerRespawnTimer.toFixed(1)}s
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-4 px-5 py-2 rounded-xl bg-[#131824]/95 border-2 border-[#263147]">
            <span className="font-display font-bold text-sm text-[#F59E0B]">
              WAVE {hud.waveNumber}
              {hud.totalWaves < 90 ? `/${hud.totalWaves}` : ''}
            </span>
            <div className="h-4 w-0.5 bg-[#263147]" />
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-400 font-semibold">LEFT</span>
              <span className="font-mono-tabular font-bold text-white text-sm">
                {hud.enemiesRemaining}
              </span>
            </div>
            <div className="h-4 w-0.5 bg-[#263147]" />
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-mono-tabular font-bold text-white text-sm">
                {hud.score.toLocaleString()}
              </span>
              {hud.combo > 1 && (
                <span className="font-mono-tabular font-bold text-[#00D2FF] text-xs">
                  ×{hud.combo}
                </span>
              )}
            </div>
            <div className="h-4 w-0.5 bg-[#263147]" />
            <div className="flex items-center gap-1 text-xs font-mono-tabular font-bold text-[#F59E0B]">
              <Coins className="w-3.5 h-3.5" />
              <span>+{hud.creditsEarned}</span>
            </div>
          </div>
        )}

        {/* Boss HP Bar */}
        {hud.activeBoss && (
          <div className="w-96 max-w-[90vw] px-4 py-2 rounded-xl bg-[#131824]/95 border-2 border-[#FF3B5C]">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-display font-bold text-[#FF3B5C]">
                {hud.activeBoss.name}
              </span>
              <span className="font-mono-tabular font-bold text-white">
                {hud.activeBoss.hp + hud.activeBoss.shield}
              </span>
            </div>
            {hud.activeBoss.maxShield > 0 && (
              <div className="w-full h-1.5 bg-[#0D111A] rounded overflow-hidden mb-1">
                <div
                  className="h-full bg-[#00D2FF]"
                  style={{
                    width: `${Math.max(
                      0,
                      (hud.activeBoss.shield / hud.activeBoss.maxShield) * 100,
                    )}%`,
                  }}
                />
              </div>
            )}
            <div className="w-full h-2.5 bg-[#0D111A] rounded overflow-hidden">
              <div
                className="h-full bg-[#FF3B5C]"
                style={{
                  width: `${Math.max(
                    0,
                    (hud.activeBoss.hp / hud.activeBoss.maxHp) * 100,
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Wave / Callout Banner */}
        {hud.waveBannerText && (
          <div className="mt-2 px-5 py-2 rounded-xl bg-[#131824]/95 border-2 border-[#F59E0B] text-center">
            <div className="font-display text-base font-bold text-white">
              {hud.waveBannerText}
            </div>
            {hud.waveBannerSubtext && (
              <div className="text-xs text-slate-300 mt-0.5">{hud.waveBannerSubtext}</div>
            )}
          </div>
        )}

        {hud.calloutText && !hud.waveBannerText && (
          <div className="mt-2 px-4 py-1 rounded-lg bg-[#131824]/95 border-2 border-[#00D2FF] text-center">
            <span className="font-display text-xs font-bold text-[#00D2FF]">
              {hud.calloutText}
            </span>
          </div>
        )}
      </div>

      {/* Top Right: Kill Feed */}
      <div className="absolute top-4 right-4 flex flex-col items-end gap-1.5 max-w-[42vw]">
        {hud.overdriveRemaining > 0 && (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#2B121D] border-2 border-[#FF3B5C] text-xs font-mono-tabular font-bold text-[#FF3B5C]">
            <Flame className="w-3.5 h-3.5" />
            <span>{hud.overdriveRemaining.toFixed(1)}s</span>
          </div>
        )}

        {hud.killFeed.slice(0, 5).map((item) => {
          const playerKill = item.killerTeam === 'player';
          const allyKill = item.killerTeam === 'ally';
          return (
            <div
              key={item.id}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border-2 text-xs bg-[#131824]/95 ${
                item.isHeadshot
                  ? 'border-[#FF3B5C]'
                  : item.isSlidingKill
                    ? 'border-[#00D2FF]'
                    : playerKill || allyKill
                      ? 'border-[#263147]'
                      : 'border-[#FF3B5C]/70'
              }`}
            >
              <span
                className={`font-display font-bold tracking-wide ${
                  playerKill
                    ? 'text-[#00D2FF]'
                    : allyKill
                      ? 'text-[#38BDF8]'
                      : 'text-[#FF3B5C]'
                }`}
              >
                {item.killerName}
              </span>
              <WeaponIcon
                sourceKind={item.sourceKind}
                weaponId={item.weaponId}
                grenadeId={item.grenadeId}
                className="w-6 h-3 shrink-0 text-[#F59E0B]"
              />
              {item.isHeadshot && (
                <Crosshair className="w-3.5 h-3.5 text-[#FF3B5C] shrink-0" />
              )}
              {item.isSlidingKill && (
                <Wind className="w-3.5 h-3.5 text-[#00D2FF] shrink-0" />
              )}
              <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
              <span
                className={`font-semibold ${
                  item.victimTeam === 'player'
                    ? 'text-[#00D2FF]'
                    : item.victimTeam === 'ally'
                      ? 'text-[#38BDF8]'
                      : 'text-white'
                }`}
              >
                {item.victimName}
              </span>
              {item.creditsAwarded > 0 && (
                <span className="font-mono-tabular text-[11px] font-bold text-emerald-400">
                  +{item.creditsAwarded}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Click-to-Lock Prompt */}
      {!hud.pointerLocked && !hud.war20?.shopOpen && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={onRequestPointerLock}
            className="rivals-btn px-5 py-2 rounded-xl bg-[#FF3B5C] hover:bg-[#FF5270] border-2 border-[#BE123C] border-b-[3px] text-xs font-display font-bold text-white cursor-pointer whitespace-nowrap"
          >
            CLICK TO LOCK AIM
          </button>
        </div>
      )}

      {/* Bottom Left: Health, Shield, Dash & Speed */}
      <div className="absolute bottom-5 left-5 w-68 p-3.5 rounded-xl bg-[#131824]/95 border-2 border-[#263147] flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Heart className="w-4 h-4 text-emerald-400" />
            <span className="font-mono-tabular font-extrabold text-2xl leading-none text-white">
              {hud.health}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-[#00D2FF]" />
            <span className="font-mono-tabular font-bold text-sm text-[#00D2FF]">
              {hud.shield}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <div className="w-full h-2.5 bg-[#0D111A] rounded overflow-hidden">
            <div
              className={`h-full transition-all duration-75 ${
                hud.health <= 30 ? 'bg-[#FF3B5C]' : 'bg-emerald-500'
              }`}
              style={{ width: `${healthRatio}%` }}
            />
          </div>
          <div className="w-full h-1.5 bg-[#0D111A] rounded overflow-hidden">
            <div
              className="h-full bg-[#00D2FF] transition-all duration-75"
              style={{ width: `${shieldRatio}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1 text-xs">
          <div className="flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-[#F59E0B]" />
            {Array.from({ length: hud.maxDashCharges }).map((_, idx) => (
              <div
                key={idx}
                className={`w-5 h-2 rounded-sm ${
                  idx < hud.dashCharges ? 'bg-[#F59E0B]' : 'bg-[#263147]'
                }`}
              />
            ))}
          </div>

          {settings.showSpeedometer && (
            <div className="flex items-center gap-2 font-mono-tabular font-bold text-slate-200">
              <Wind
                className={`w-3.5 h-3.5 ${
                  hud.isSliding ? 'text-[#00D2FF]' : 'text-slate-400'
                }`}
              />
              <span className="flex items-center gap-1">
                <Gauge className="w-3 h-3 text-[#00D2FF]" />
                {hud.moveSpeedMps.toFixed(1)}
              </span>
            </div>
          )}
        </div>

        {(hud.isCrouching || hud.isSliding) && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#232D42]">
            {hud.isSliding && (
              <span className="px-1.5 py-0.5 rounded bg-[#16283B] border border-[#00D2FF]/60 font-mono-tabular text-[9px] font-extrabold text-[#00D2FF]">
                SLIDE
              </span>
            )}
            {hud.isCrouching && !hud.isSliding && (
              <span className="px-1.5 py-0.5 rounded bg-[#1C2436] border border-slate-500/60 font-mono-tabular text-[9px] font-extrabold text-slate-300">
                CROUCH
              </span>
            )}
          </div>
        )}
      </div>

      {/* Interaction / Knife Pickup Prompt */}
      {hud.interactionPrompt && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="px-4 py-1.5 rounded-lg bg-[#131824]/95 border-2 border-[#22D3EE] font-display text-xs font-extrabold tracking-wide text-white uppercase">
            {hud.interactionPrompt}
          </div>
        </div>
      )}

      {/* Bottom Center: 20v20 Single-Gun Hotbar OR Rearrangeable 5-Slot Combat Ops Hotbar */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-end gap-2 pointer-events-auto">
        {hud.mode === 'war20' ? (
          <>
            <div className="rivals-btn relative w-32 h-15 rounded-xl border-2 border-b-[3px] bg-[#232D42] border-[#38BDF8] -translate-y-1 flex flex-col items-center justify-center gap-1">
              <span className="absolute top-1 left-2 font-mono-tabular text-[9px] font-bold text-[#38BDF8]">
                {hud.activeOpticShortName}{hud.war20?.isSuppressedWeapon ? '·SIL' : ''}
              </span>
              <span className="absolute top-1 right-2 font-mono-tabular text-[10px] font-bold text-slate-200">
                {activeRuntime?.magAmmo ?? 0}
              </span>
              <WeaponIcon
                sourceKind="weapon"
                weaponId={hud.activeWeaponId}
                className="w-11 h-4 mt-2 text-white"
              />
              <span className="font-display text-[10px] font-bold tracking-wide text-slate-200 leading-none">
                {activeWeapon.code}
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenWar20Shop}
              className="rivals-btn relative w-22 h-15 rounded-xl border-2 border-b-[3px] bg-[#131824]/95 border-[#F59E0B]/70 hover:border-[#F59E0B] flex flex-col items-center justify-center gap-1 cursor-pointer"
            >
              <span className="absolute top-1 left-2 font-mono-tabular text-[10px] font-bold text-[#F59E0B]">
                {formatKeyCode(kb.shop)}
              </span>
              <ShoppingBag className="w-4 h-4 mt-2 text-[#F59E0B]" />
              <span className="font-display text-[10px] font-bold leading-none text-white">
                ARMORY
              </span>
            </button>

            {WAR20_SUPPORT_CALLINS.map((sup) => {
              const cash = hud.war20?.warCash ?? 0;
              const onCd = sup.id === 'airstrike' && (hud.war20?.airstrikeCooldown ?? 0) > 0;
              const canBuy = cash >= sup.price && !onCd;
              return (
                <button
                  key={sup.id}
                  type="button"
                  disabled={!canBuy}
                  onClick={() => onBuyWar20Support?.(sup.id, sup.price)}
                  className={`rivals-btn relative w-19 h-15 rounded-xl border-2 border-b-[3px] flex flex-col items-center justify-center gap-0.5 ${
                    canBuy
                      ? 'bg-[#131824]/95 border-[#2C3A54] hover:border-white/60 cursor-pointer'
                      : 'bg-[#0E121B]/80 border-[#1E2638] opacity-50 cursor-not-allowed'
                  }`}
                >
                  <span
                    className="absolute top-1 left-1.5 font-mono-tabular text-[10px] font-bold"
                    style={{ color: sup.accentHex }}
                  >
                    {sup.keyHint}
                  </span>
                  <span className="font-mono-tabular text-[10px] font-extrabold text-emerald-400 mt-2">
                    {onCd ? `${Math.ceil(hud.war20?.airstrikeCooldown ?? 0)}s` : `$${sup.price}`}
                  </span>
                  <span className="font-display text-[9px] font-bold text-slate-200 leading-none uppercase">
                    {sup.id === 'overdrive' ? 'STIM' : sup.id === 'airstrike' ? 'MORTAR' : sup.id}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onSelectGrenade}
              className={`rivals-btn relative w-22 h-15 rounded-xl border-2 border-b-[3px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
                hud.isAimingGrenade
                  ? 'bg-[#232D42] border-[#FF3B5C] -translate-y-1'
                  : 'bg-[#131824]/95 border-[#263147] hover:border-[#3A4A66] opacity-90 hover:opacity-100'
              }`}
            >
              <span
                className={`absolute top-1 left-2 font-mono-tabular text-[10px] font-bold ${
                  hud.isAimingGrenade ? 'text-[#FF3B5C]' : 'text-slate-400'
                }`}
              >
                {formatKeyCode(kb.grenade)}
              </span>
              <span className="absolute top-1 right-2 font-mono-tabular text-[10px] font-bold text-white">
                ×{hud.grenadeCount}
              </span>
              <Bomb
                className="w-4 h-4 mt-2"
                style={{ color: activeGrenade.accentHexStr }}
              />
              <span
                className="font-display text-[10px] font-bold leading-none"
                style={{ color: activeGrenade.accentHexStr }}
              >
                {hud.isAimingGrenade ? 'THROW' : activeGrenade.code}
              </span>
            </button>
          </>
        ) : (
          hud.hotbarSlots.map((slot) => {
            const slotKeyAction = `slot${slot.slotIndex + 1}` as KeybindAction;
            const slotKeyLabel = formatKeyCode(kb[slotKeyAction] ?? `Digit${slot.slotIndex + 1}`);
            const isKnife = slot.kind === 'knife';
            const isGrenade = slot.kind === 'grenade';
            const emptyKnives = isKnife && slot.ammoCount <= 0;

            return (
              <button
                key={`${slot.item}-${slot.slotIndex}`}
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectHotbarSlot(slot.slotIndex);
                }}
                className={`rivals-btn relative w-22 h-15 rounded-xl border-2 border-b-[3px] flex flex-col items-center justify-center gap-1 cursor-pointer overflow-hidden ${
                  slot.isActive
                    ? isKnife
                      ? 'bg-[#132935] border-[#22D3EE] -translate-y-1'
                      : 'bg-[#232D42] border-[#FF3B5C] -translate-y-1'
                    : 'bg-[#131824]/95 border-[#263147] hover:border-[#3A4A66] opacity-90 hover:opacity-100'
                }`}
              >
                <span
                  className={`absolute top-1 left-2 font-mono-tabular text-[10px] font-bold ${
                    slot.isActive
                      ? isKnife
                        ? 'text-[#22D3EE]'
                        : 'text-[#FF3B5C]'
                      : 'text-slate-400'
                  }`}
                >
                  {slotKeyLabel}
                </span>

                <span
                  className={`absolute top-1 right-2 font-mono-tabular text-[10px] font-bold ${
                    emptyKnives ? 'text-[#FF3B5C]' : 'text-slate-200'
                  }`}
                >
                  {isKnife
                    ? `${slot.ammoCount}/${slot.maxAmmo}`
                    : isGrenade
                      ? `×${slot.ammoCount}`
                      : slot.ammoCount}
                </span>

                {isKnife ? (
                  <WeaponIcon
                    sourceKind="knife"
                    className={`w-8 h-4 mt-2 ${emptyKnives ? 'text-[#FF3B5C]' : 'text-[#22D3EE]'}`}
                  />
                ) : isGrenade ? (
                  <Bomb
                    className="w-4 h-4 mt-2"
                    style={{ color: activeGrenade.accentHexStr }}
                  />
                ) : (
                  <WeaponIcon
                    sourceKind="weapon"
                    weaponId={slot.weaponId ?? 'carbine'}
                    className={`w-9 h-4 mt-2 ${slot.isActive ? 'text-white' : 'text-slate-300'}`}
                  />
                )}

                <span
                  className="font-display text-[10px] font-bold tracking-wide leading-none"
                  style={isGrenade ? { color: activeGrenade.accentHexStr } : undefined}
                >
                  {emptyKnives ? 'PICK UP' : slot.label}
                </span>

                {isGrenade && hud.grenadeCount < hud.maxGrenades && hud.grenadeRechargeRatio > 0 && (
                  <div className="absolute bottom-0 inset-x-0 h-1 bg-[#0D111A]">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.round(hud.grenadeRechargeRatio * 100)}%`,
                        backgroundColor: activeGrenade.accentHexStr,
                      }}
                    />
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>

      {hud.isAimingGrenade && !holdingGrenade && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg bg-[#131824]/90 border border-[#FF3B5C]/70 font-display text-[11px] font-bold tracking-wider text-white uppercase">
          {formatKeyCode(kb.fire)} / Release {formatKeyCode(kb.grenade)} to Throw ·{' '}
          {formatKeyCode(kb.cycleGrenade)} Swap · {formatKeyCode(kb.ads)} Cancel
        </div>
      )}

      {/* Bottom Right: Active Weapon / Grenade / Combat Knife Readout */}
      <div className="absolute bottom-5 right-5 w-60 p-3.5 rounded-xl bg-[#131824]/95 border-2 border-[#263147] flex items-center justify-between">
        {holdingKnife ? (
          <>
            <div className="flex flex-col min-w-0 pr-2">
              <span className="font-display font-bold text-sm text-[#22D3EE] truncate">
                K-TAC COMBAT KNIFE
              </span>
              <span className="font-mono-tabular text-[10px] font-semibold text-slate-300">
                {formatKeyCode(kb.fire)} THROW · {formatKeyCode(kb.ads)} STAB
              </span>
            </div>
            <div className="flex items-baseline gap-1 shrink-0">
              <span
                className={`font-mono-tabular font-extrabold text-3xl leading-none ${
                  hud.throwingKnifeCount <= 0 ? 'text-[#FF3B5C]' : 'text-[#22D3EE]'
                }`}
              >
                {hud.throwingKnifeCount}
              </span>
              <span className="font-mono-tabular text-sm font-bold text-slate-400">
                /{hud.maxThrowingKnives}
              </span>
            </div>
          </>
        ) : holdingGrenade ? (
          <>
            <div className="flex flex-col min-w-0 pr-2">
              <span
                className="font-display font-bold text-sm truncate"
                style={{ color: activeGrenade.accentHexStr }}
              >
                {activeGrenade.name}
              </span>
              <span className="font-mono-tabular text-[10px] font-semibold text-slate-300">
                {formatKeyCode(kb.fire)} THROW · {formatKeyCode(kb.cycleGrenade)} SWAP
              </span>
            </div>
            <div className="flex items-baseline gap-1 shrink-0">
              <span className="font-mono-tabular font-extrabold text-3xl leading-none text-white">
                {hud.grenadeCount}
              </span>
              <span className="font-mono-tabular text-sm font-bold text-slate-400">
                /{hud.maxGrenades}
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col min-w-0 pr-2">
              <span className="font-display font-bold text-sm text-white truncate">
                {activeWeapon.name}
              </span>
              <span className="font-mono-tabular text-[11px] font-semibold text-slate-400">
                {activeWeapon.fireModeLabel} · {hud.activeOpticShortName}
              </span>
            </div>

            <div className="flex items-baseline gap-1 shrink-0">
              <span
                className={`font-mono-tabular font-extrabold text-3xl leading-none ${
                  lowAmmo ? 'text-[#FF3B5C]' : 'text-white'
                }`}
              >
                {activeRuntime?.magAmmo ?? 0}
              </span>
              <span className="font-mono-tabular text-sm font-bold text-slate-400">
                /{activeRuntime?.reserveAmmo ?? 0}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
