import React from 'react';
import {
  ArrowRight,
  Bomb,
  Coins,
  Compass,
  Crosshair,
  Flame,
  Fuel,
  Gauge,
  Heart,
  Lock,
  MapPin,
  Radio,
  Shield,
  SkipForward,
  Star,
  Wind,
  Zap,
} from 'lucide-react';
import { GRENADES, WEAPON_ORDER, WEAPONS } from '../engine/data/weapons';
import { formatKeyCode } from '../engine/storage';
import { GameSettings, HudSnapshot, WeaponId } from '../engine/types';
import { WeaponIcon } from './WeaponIcon';

interface HUDProps {
  hud: HudSnapshot;
  settings: GameSettings;
  crosshairRef?: React.RefObject<HTMLDivElement | null>;
  onRequestPointerLock: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onSelectGrenade: () => void;
  onSkipCutscene?: () => void;
  onOpenWorldMap?: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  hud,
  settings,
  crosshairRef,
  onRequestPointerLock,
  onSelectWeapon,
  onSelectGrenade,
  onSkipCutscene,
  onOpenWorldMap,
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
  const isScoped = hud.activeWeaponId === 'railgun' && hud.isAds;
  const kb = settings.keybinds;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Cinematic In-Engine 3D Cutscene Overlay
  if (hud.cutscene) {
    const dlg = hud.cutscene.dialogue;
    return (
      <div className="fixed inset-0 z-20 pointer-events-none select-none flex flex-col justify-between">
        {/* Top Letterbox Bar */}
        <div className="h-20 bg-[#070A0F] border-b border-[#232D42] px-8 flex items-center justify-between">
          <div>
            <div className="font-mono-tabular text-[11px] font-bold text-[#F59E0B] tracking-widest">
              IN-ENGINE TACTICAL FEED · {hud.cutscene.locationLabel.toUpperCase()}
            </div>
            <h2 className="font-display text-xl font-extrabold text-white tracking-wide">
              {hud.cutscene.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onSkipCutscene}
            className="pointer-events-auto rivals-btn px-4 py-2 rounded-lg bg-[#171E2E] hover:bg-[#232D42] border border-[#2E3C56] text-xs font-display font-bold text-slate-200 flex items-center gap-2 cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5 text-[#00D2FF]" />
            SKIP CUTSCENE (SPACE)
          </button>
        </div>

        {/* Bottom Letterbox Bar + Radio Subtitles */}
        <div className="min-h-28 bg-[#070A0F] border-t border-[#232D42] px-8 py-4 flex flex-col items-center justify-center gap-3">
          {dlg ? (
            <div className="max-w-3xl w-full flex items-center gap-4 px-5 py-3 rounded-xl bg-[#111726] border-2" style={{ borderColor: dlg.accentColor }}>
              <div className="w-11 h-11 rounded-lg bg-[#171E2E] border border-[#2E3C56] flex items-center justify-center shrink-0">
                <Radio className="w-5 h-5" style={{ color: dlg.accentColor }} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-xs font-extrabold tracking-wide" style={{ color: dlg.accentColor }}>
                    {dlg.callsign}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-slate-400">
                    {dlg.role}
                  </span>
                </div>
                <p className="text-sm text-white font-medium mt-0.5 leading-snug">
                  {dlg.text}
                </p>
              </div>
            </div>
          ) : (
            <div className="text-xs font-mono-tabular text-slate-400 tracking-wider">
              ESTABLISHING TACTICAL UPLINK...
            </div>
          )}

          <div className="w-64 h-1 rounded bg-[#141A29] overflow-hidden">
            <div
              className="h-full bg-[#F59E0B] transition-all duration-100"
              style={{ width: `${Math.round(hud.cutscene.progress * 100)}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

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

      {/* Railgun Scope Overlay */}
      {isScoped && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(circle at center, transparent min(208px, 35.5vmin), rgba(9, 12, 18, 0.96) min(214px, 36.5vmin))',
            }}
          />
          <div className="absolute w-[min(420px,72vmin)] h-[min(420px,72vmin)] rounded-full border-2 border-[#00D2FF]/65 flex items-center justify-center">
            <div className="absolute inset-6 rounded-full border border-white/10" />
            <div className="absolute inset-x-0 h-px bg-[#00D2FF]/35" />
            <div className="absolute inset-y-0 w-px bg-[#00D2FF]/35" />
            {[-84, -50, -24, 24, 50, 84].map((offset) => (
              <React.Fragment key={offset}>
                <div
                  className="absolute w-px h-2 bg-white/50"
                  style={{ transform: `translateX(${offset}px)` }}
                />
                <div
                  className="absolute h-px w-2 bg-white/50"
                  style={{ transform: `translateY(${offset}px)` }}
                />
              </React.Fragment>
            ))}
            <div className="w-2 h-2 rounded-full bg-[#00D2FF]" />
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

      {/* Open-World 3D Screen-Space Waypoint Markers */}
      {hud.openWorld?.screenMarkers.map((mk, idx) => (
        <div
          key={`${mk.label}-${idx}`}
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
          style={{ left: `${mk.screenX}px`, top: `${mk.screenY}px` }}
        >
          <div
            className="px-2 py-0.5 rounded bg-[#0A0D12]/90 border text-[10px] font-display font-bold whitespace-nowrap flex items-center gap-1"
            style={{ borderColor: mk.color, color: '#FFFFFF' }}
          >
            <MapPin className="w-3 h-3 shrink-0" style={{ color: mk.color }} />
            <span>{mk.label}</span>
            <span className="font-mono-tabular" style={{ color: mk.color }}>
              {mk.distanceM}m
            </span>
          </div>
        </div>
      ))}

      {/* Floating 3D Speech Bubble Anchored Above Speaking NPC */}
      {hud.openWorld?.speechBubble && hud.openWorld.speechBubble.inFront && (
        <div
          className="absolute -translate-x-1/2 -translate-y-full pointer-events-none z-20 flex flex-col items-center max-w-xs"
          style={{
            left: `${hud.openWorld.speechBubble.screenX}px`,
            top: `${hud.openWorld.speechBubble.screenY}px`,
          }}
        >
          <div
            className="px-3.5 py-2 rounded-xl bg-[#0D1320]/95 border-2 shadow-lg"
            style={{ borderColor: hud.openWorld.speechBubble.accentColor }}
          >
            <div className="flex items-center justify-between gap-2 mb-0.5">
              <span
                className="font-display text-[11px] font-extrabold tracking-wide uppercase"
                style={{ color: hud.openWorld.speechBubble.accentColor }}
              >
                {hud.openWorld.speechBubble.speakerName}
              </span>
              <span className="flex items-center gap-0.5">
                <span
                  className="w-1 h-2.5 rounded-full animate-pulse"
                  style={{ backgroundColor: hud.openWorld.speechBubble.accentColor }}
                />
                <span
                  className="w-1 h-3.5 rounded-full animate-pulse"
                  style={{ backgroundColor: hud.openWorld.speechBubble.accentColor }}
                />
                <span
                  className="w-1 h-2 rounded-full animate-pulse"
                  style={{ backgroundColor: hud.openWorld.speechBubble.accentColor }}
                />
              </span>
            </div>
            <p className="text-xs text-white font-medium leading-snug">
              {hud.openWorld.speechBubble.text}
            </p>
          </div>
          <div
            className="w-2.5 h-2.5 rotate-45 -mt-1.5 bg-[#0D1320] border-r-2 border-b-2"
            style={{ borderColor: hud.openWorld.speechBubble.accentColor }}
          />
        </div>
      )}

      {/* Dynamic Crosshair */}
      {!hud.isAds && !isScoped && !hud.openWorld?.inVehicle && (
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

          {/* Hitmarker */}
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

        {hud.isReloading && !hud.isAimingGrenade && (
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
                      : blip.kind === 'shop'
                        ? 'w-2 h-2 rounded-xs border border-white/70'
                        : blip.kind === 'police'
                          ? 'w-2.5 h-2.5 rounded-full animate-pulse ring-2 ring-[#38BDF8]/60'
                          : blip.kind === 'pickup' || blip.kind === 'npc'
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

        {/* Open-World Objective & Hustle Tracker */}
        {hud.openWorld && (
          <div className="w-72 p-3 rounded-xl bg-[#131824]/95 border-2 border-[#263147] flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono-tabular font-bold">
              <span className={hud.openWorld.activeMissionTitle ? 'text-[#00D2FF]' : 'text-emerald-400'}>
                {hud.openWorld.activeMissionTitle ? 'ACTIVE CONTRACT' : 'FREE MODE · NEW VERIDIA'}
              </span>
              <span className="text-[#F59E0B]">
                {hud.openWorld.completedMissionsCount}/{hud.openWorld.totalStoryMissionsCount} JOBS · {hud.openWorld.collectedIntelCount}/{hud.openWorld.totalIntelCount} STASHES
              </span>
            </div>

            {hud.openWorld.activeMissionTitle ? (
              <>
                <div className="font-display text-xs font-extrabold text-white">
                  {hud.openWorld.activeMissionTitle}
                </div>
                <div className="text-[11px] text-slate-300 leading-snug">
                  {hud.openWorld.stageInstruction}
                </div>
                {hud.openWorld.stageProgressRatio !== null && (
                  <div className="w-full h-1.5 rounded bg-[#0D111A] overflow-hidden mt-1">
                    <div
                      className="h-full bg-[#00D2FF]"
                      style={{ width: `${Math.round(hud.openWorld.stageProgressRatio * 100)}%` }}
                    />
                  </div>
                )}
                {hud.openWorld.stageProgressLabel && (
                  <div className="font-mono-tabular text-[11px] font-bold text-[#F59E0B]">
                    {hud.openWorld.stageProgressLabel}
                  </div>
                )}
              </>
            ) : (
              <div className="text-[11px] text-slate-300 leading-snug">
                {hud.openWorld.waypointLabel
                  ? `GPS: ${hud.openWorld.waypointLabel} (${hud.openWorld.waypointDistanceM ?? 0}m)`
                  : 'Free Mode: Enter shops & houses, jack cars or Metro Bus, talk to NPCs, or open City Map [M].'}
              </div>
            )}

            <button
              type="button"
              onClick={onOpenWorldMap}
              className="pointer-events-auto mt-1 px-2.5 py-1 rounded bg-[#1A2234] hover:bg-[#232D42] border border-[#2E3C56] font-display text-[10px] font-bold text-[#00D2FF] flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-1">
                <Compass className="w-3 h-3" />
                NEW VERIDIA CITY MAP
              </span>
              <span className="font-mono-tabular text-slate-300">[M]</span>
            </button>
          </div>
        )}
      </div>

      {/* Top Center: 1v1 Duel Scoreboard OR Open-World Region Banner OR Standard Wave Strip */}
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
                  ROUND {hud.duelState.currentRound} · FT{hud.duelState.roundsToWin}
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

            {/* Rival Status Bar */}
            <div className="w-72 px-3 py-1.5 rounded-lg bg-[#131824]/90 border border-[#263147]">
              <div className="flex items-center justify-between text-[10px] font-mono-tabular font-bold mb-1">
                <span className="text-[#FF3B5C]">{hud.duelState.rivalName} ({hud.duelState.rivalTitle})</span>
                <span className="text-slate-300">
                  {hud.duelState.rivalHp + hud.duelState.rivalShield} HP/SHD
                </span>
              </div>
              <div className="w-full h-1.5 rounded bg-[#0D111A] overflow-hidden flex gap-0.5">
                <div
                  className="h-full bg-[#FF3B5C]"
                  style={{ width: `${Math.max(0, (hud.duelState.rivalHp / Math.max(1, hud.duelState.rivalMaxHp)) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        ) : hud.openWorld ? (
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-4 px-5 py-2 rounded-xl bg-[#131824]/95 border-2 border-[#263147]">
              <span className="font-display font-bold text-sm text-white">
                {hud.openWorld.regionName.toUpperCase()}
              </span>
              <div className="h-4 w-0.5 bg-[#263147]" />
              <span
                className={`font-mono-tabular text-xs font-bold ${
                  hud.openWorld.activeMissionId ? 'text-[#F59E0B]' : 'text-[#00D2FF]'
                }`}
              >
                {hud.openWorld.activeMissionId ? 'ACTIVE JOB' : 'FREE MODE'}
              </span>
              <div className="h-4 w-0.5 bg-[#263147]" />
              <div className="flex items-center gap-1 text-xs font-mono-tabular font-bold text-emerald-400">
                <Coins className="w-3.5 h-3.5" />
                <span>${hud.openWorld.cash.toLocaleString()}</span>
              </div>
              <div className="h-4 w-0.5 bg-[#263147]" />
              <div className="text-xs font-mono-tabular font-bold text-[#F59E0B]">
                {hud.openWorld.streetRep} REP
              </div>
            </div>

            {/* Wanted Level & NVPD Arrest / Pursuit Indicator */}
            {hud.openWorld.wanted.stars > 0 && (
              <div
                className={`px-4 py-1.5 rounded-xl bg-[#111520]/95 border-2 flex items-center gap-3 ${
                  hud.openWorld.wanted.policeMode === 'lethal'
                    ? 'border-[#FF3B5C]'
                    : hud.openWorld.wanted.policeMode === 'arresting'
                      ? 'border-[#F59E0B]'
                      : 'border-[#38BDF8]'
                }`}
              >
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((starIdx) => {
                    const lit = starIdx <= hud.openWorld!.wanted.stars;
                    return (
                      <Star
                        key={starIdx}
                        className={`w-4 h-4 ${
                          lit
                            ? hud.openWorld!.wanted.stars >= 2
                              ? 'text-[#FF3B5C] fill-[#FF3B5C] animate-pulse'
                              : 'text-[#F59E0B] fill-[#F59E0B] animate-pulse'
                            : 'text-[#263147]'
                        }`}
                      />
                    );
                  })}
                </div>

                <span
                  className={`font-display text-[11px] font-extrabold tracking-wide ${
                    hud.openWorld.wanted.policeMode === 'lethal'
                      ? 'text-[#FF3B5C]'
                      : hud.openWorld.wanted.policeMode === 'arresting'
                        ? 'text-[#F59E0B]'
                        : 'text-[#38BDF8]'
                  }`}
                >
                  {hud.openWorld.wanted.policeMode === 'arresting'
                    ? 'NVPD ARRESTING — RUN OR RESIST!'
                    : hud.openWorld.wanted.policeMode === 'lethal'
                      ? 'NVPD LETHAL PURSUIT'
                      : 'EVADING POLICE'}
                </span>

                {hud.openWorld.wanted.policeMode === 'arresting' &&
                  hud.openWorld.wanted.arrestProgress > 0.02 && (
                    <div className="w-24 h-2 rounded bg-[#090C12] overflow-hidden border border-[#F59E0B]/50">
                      <div
                        className="h-full bg-[#FF3B5C]"
                        style={{
                          width: `${Math.round(hud.openWorld.wanted.arrestProgress * 100)}%`,
                        }}
                      />
                    </div>
                  )}

                {hud.openWorld.wanted.policeMode === 'searching' && (
                  <div className="w-20 h-1.5 rounded bg-[#090C12] overflow-hidden">
                    <div
                      className="h-full bg-[#38BDF8]"
                      style={{
                        width: `${Math.round(hud.openWorld.wanted.searchTimerRatio * 100)}%`,
                      }}
                    />
                  </div>
                )}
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

      {/* Top Right: Real-Time Player-Named Kill Feed */}
      <div className="absolute top-4 right-4 flex flex-col items-end gap-1.5 max-w-[42vw]">
        {hud.overdriveRemaining > 0 && (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#2B121D] border-2 border-[#FF3B5C] text-xs font-mono-tabular font-bold text-[#FF3B5C]">
            <Flame className="w-3.5 h-3.5" />
            <span>{hud.overdriveRemaining.toFixed(1)}s</span>
          </div>
        )}

        {hud.killFeed.slice(0, 5).map((item) => {
          const playerKill = item.killerTeam === 'player';
          return (
            <div
              key={item.id}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border-2 text-xs bg-[#131824]/95 ${
                item.isHeadshot
                  ? 'border-[#FF3B5C]'
                  : item.isSlidingKill
                    ? 'border-[#00D2FF]'
                    : playerKill
                      ? 'border-[#263147]'
                      : 'border-[#FF3B5C]/70'
              }`}
            >
              <span
                className={`font-display font-bold tracking-wide ${
                  playerKill ? 'text-[#00D2FF]' : 'text-[#FF3B5C]'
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
                  item.victimTeam === 'player' ? 'text-[#00D2FF]' : 'text-white'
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

      {/* Live Radio Dialogue Portrait Banner (in-mission comms) */}
      {hud.activeDialogue && (
        <div
          className="absolute bottom-28 left-1/2 -translate-x-1/2 max-w-xl w-[90vw] px-4 py-2.5 rounded-xl bg-[#111622]/95 border-2 flex items-center gap-3"
          style={{ borderColor: hud.activeDialogue.accentColor }}
        >
          <div className="w-9 h-9 rounded-lg bg-[#1A2234] flex items-center justify-center shrink-0">
            <Radio className="w-4 h-4" style={{ color: hud.activeDialogue.accentColor }} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="font-display text-xs font-extrabold"
                style={{ color: hud.activeDialogue.accentColor }}
              >
                {hud.activeDialogue.callsign}
              </span>
              <span className="text-[10px] font-mono-tabular text-slate-400">
                {hud.activeDialogue.role}
              </span>
            </div>
            <p className="text-xs text-white leading-snug mt-0.5">{hud.activeDialogue.text}</p>
          </div>
        </div>
      )}

      {/* Open-World Context Interaction Prompt */}
      {hud.interactionPrompt && (
        <div className="absolute bottom-44 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg bg-[#131824]/95 border-2 border-[#F59E0B] font-display text-xs font-bold text-white tracking-wide">
          {hud.interactionPrompt}
        </div>
      )}

      {/* Click-to-Lock Prompt (suppressed while shop or dialogue choice modal is open) */}
      {!hud.pointerLocked && !hud.openWorld?.activeChoice && !hud.openWorld?.activeShop && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={onRequestPointerLock}
            className="rivals-btn px-5 py-2 rounded-xl bg-[#FF3B5C] hover:bg-[#FF5270] border-2 border-[#BE123C] border-b-[3px] text-xs font-display font-bold text-white cursor-pointer"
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
      </div>

      {/* Bottom Center: City Vehicle Telemetry Strip OR 5-Slot Weapon Hotbar */}
      {hud.openWorld?.inVehicle ? (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-5 py-3 rounded-xl bg-[#131824]/95 border-2 border-[#00D2FF] flex items-center gap-5">
          <div>
            <div className="font-display text-xs font-bold text-[#00D2FF] uppercase">
              {hud.openWorld.vehicleLabel ?? 'CITY VEHICLE'}
            </div>
            <div className="font-mono-tabular text-2xl font-extrabold text-white">
              {hud.openWorld.vehicleSpeedKph} <span className="text-xs text-slate-400">KPH</span>
            </div>
          </div>

          <div className="w-28 flex flex-col gap-1">
            <div className="flex justify-between text-[10px] font-mono-tabular text-slate-400">
              <span>TURBO</span>
              <span>{Math.round(hud.openWorld.vehicleBoostRatio * 100)}%</span>
            </div>
            <div className="w-full h-2 rounded bg-[#0D111A] overflow-hidden">
              <div
                className="h-full bg-[#F59E0B]"
                style={{ width: `${Math.round(hud.openWorld.vehicleBoostRatio * 100)}%` }}
              />
            </div>
          </div>

          <div className="w-28 flex flex-col gap-1">
            <div className="flex justify-between text-[10px] font-mono-tabular text-slate-400">
              <span className="flex items-center gap-1">
                <Fuel className="w-3 h-3 text-emerald-400" />
                FUEL
              </span>
              <span className={hud.openWorld.vehicleFuelRatio < 0.25 ? 'text-[#FF3B5C] font-bold' : ''}>
                {Math.round(hud.openWorld.vehicleFuelRatio * 100)}%
              </span>
            </div>
            <div className="w-full h-2 rounded bg-[#0D111A] overflow-hidden">
              <div
                className={`h-full ${
                  hud.openWorld.vehicleFuelRatio < 0.25 ? 'bg-[#FF3B5C]' : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.round(hud.openWorld.vehicleFuelRatio * 100)}%` }}
              />
            </div>
          </div>

          <div className="text-[11px] font-mono-tabular text-slate-300 leading-tight">
            W/S Drive · A/D Steer
            <br />
            Shift Boost · H Horn · E Exit
          </div>
        </div>
      ) : (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-end gap-2 pointer-events-auto">
          {WEAPON_ORDER.map((id) => {
            const w = WEAPONS[id];
            const rt = hud.weapons.find((item) => item.id === id);
            const active = id === hud.activeWeaponId;
            const locked = rt ? !rt.unlocked : false;
            return (
              <button
                key={id}
                type="button"
                disabled={locked}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectWeapon(id);
                }}
                className={`rivals-btn relative w-22 h-15 rounded-xl border-2 border-b-[3px] flex flex-col items-center justify-center gap-1 ${
                  locked
                    ? 'bg-[#0E121B]/80 border-[#1E2638] opacity-45 cursor-not-allowed'
                    : active
                      ? 'bg-[#232D42] border-[#FF3B5C] -translate-y-1 cursor-pointer'
                      : 'bg-[#131824]/95 border-[#263147] hover:border-[#3A4A66] opacity-85 hover:opacity-100 cursor-pointer'
                }`}
              >
                <span
                  className={`absolute top-1 left-2 font-mono-tabular text-[10px] font-bold ${
                    active ? 'text-[#FF3B5C]' : 'text-slate-400'
                  }`}
                >
                  {w.slot}
                </span>
                <span className="absolute top-1 right-2 font-mono-tabular text-[10px] font-bold text-slate-300">
                  {locked ? <Lock className="w-3 h-3 text-slate-500" /> : (rt?.magAmmo ?? 0)}
                </span>
                <WeaponIcon
                  sourceKind="weapon"
                  weaponId={id}
                  className={`w-9 h-4 mt-2 ${active ? 'text-white' : 'text-slate-300'}`}
                />
                <span className="font-display text-[10px] font-bold tracking-wide text-slate-200 leading-none">
                  {locked ? 'SHOP' : w.code}
                </span>
              </button>
            );
          })}

          {/* Grenade Slot */}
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
              {formatKeyCode(kb.grenade)}/6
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
        </div>
      )}

      {hud.isAimingGrenade && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg bg-[#131824]/90 border border-[#FF3B5C]/70 font-display text-[11px] font-bold tracking-wider text-white uppercase">
          LMB / Release {formatKeyCode(kb.grenade)} to Throw · {formatKeyCode(kb.cycleGrenade)} Swap · RMB Cancel
        </div>
      )}

      {/* Bottom Right: Clean Ammo Block */}
      {!hud.openWorld?.inVehicle && (
        <div className="absolute bottom-5 right-5 w-56 p-3.5 rounded-xl bg-[#131824]/95 border-2 border-[#263147] flex items-center justify-between">
          <div className="flex flex-col min-w-0 pr-2">
            <span className="font-display font-bold text-sm text-white truncate">
              {activeWeapon.name}
            </span>
            <span className="font-mono-tabular text-[11px] font-semibold text-slate-400">
              {activeWeapon.fireModeLabel}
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
        </div>
      )}
    </div>
  );
};
