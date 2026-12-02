import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Flame, RotateCw, Sparkles, Swords } from 'lucide-react';
import {
  ATTACHMENTS,
  getDefaultAttachmentsForWeapon,
  WEAPONS,
} from '../engine/data/weapons';
import { WeaponViewmodelController } from '../engine/graphics/WeaponModels';
import {
  EquippedAttachments,
  WeaponId,
  WeaponUpgradeLevels,
} from '../engine/types';

interface ArmoryPreview3DProps {
  weaponId: WeaponId;
  weaponUpgrades: Record<WeaponId, WeaponUpgradeLevels>;
  equippedAttachments?: Partial<EquippedAttachments>;
  previewMode?: 'weapon' | 'knife';
}

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const ArmoryPreview3D: React.FC<ArmoryPreview3DProps> = ({
  weaponId,
  weaponUpgrades,
  equippedAttachments,
  previewMode = 'weapon',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<WeaponViewmodelController | null>(null);
  const knifeModelRef = useRef<THREE.Group | null>(null);
  const yawRef = useRef(Math.PI * 0.72);
  const pitchRef = useRef(0.14);
  const autoRotateRef = useRef(true);
  const recoilKickRef = useRef(0);
  const knifeSlashTimerRef = useRef(0);
  const draggingRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const activeWeaponRef = useRef<WeaponId>(weaponId);
  const previewModeRef = useRef<'weapon' | 'knife'>(previewMode);

  const [autoRotate, setAutoRotate] = useState(true);
  const [contextError, setContextError] = useState(false);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    previewModeRef.current = previewMode;
    activeWeaponRef.current = weaponId;
    const ctrl = controllerRef.current;
    const knifeGroup = knifeModelRef.current;
    if (ctrl) {
      ctrl.container.visible = previewMode === 'weapon';
      ctrl.setActiveWeapon(weaponId, true);
      ctrl.applyWeaponUpgrades(weaponUpgrades);
      const resolvedAtt: EquippedAttachments = {
        ...getDefaultAttachmentsForWeapon(weaponId),
        ...(equippedAttachments ?? {}),
      };
      ctrl.applyWeaponAttachments(weaponId, resolvedAtt);
    }
    if (knifeGroup) {
      knifeGroup.visible = previewMode === 'knife';
    }
  }, [weaponId, weaponUpgrades, equippedAttachments, previewMode]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.45;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.25));

    const w = Math.max(320, mount.clientWidth || 560);
    const h = Math.max(220, mount.clientHeight || 260);
    renderer.setSize(w, h);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1e2738);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, w / h, 0.05, 30);
    camera.position.set(0, 0.14, 1.05);
    camera.lookAt(0, 0.01, 0);

    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x475569, 1.6);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e0, 2.6);
    keyLight.position.set(2.5, 3.2, 2.8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00d2ff, 1.45);
    rimLight.position.set(-2.4, 1.4, -2.2);
    scene.add(rimLight);

    const pedGroup = new THREE.Group();
    pedGroup.position.set(0, -0.22, 0);
    const baseRingGeo = new THREE.CylinderGeometry(0.46, 0.5, 0.028, 28);
    const baseRingMat = new THREE.MeshStandardMaterial({
      color: 0x1b2436,
      roughness: 0.45,
      metalness: 0.65,
    });
    const baseMesh = new THREE.Mesh(baseRingGeo, baseRingMat);
    pedGroup.add(baseMesh);

    const accentRingGeo = new THREE.RingGeometry(0.41, 0.44, 36);
    const accentRingMat = new THREE.MeshBasicMaterial({
      color: 0xff3b5c,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    });
    const accentRing = new THREE.Mesh(accentRingGeo, accentRingMat);
    accentRing.rotation.x = -Math.PI / 2;
    accentRing.position.y = 0.016;
    pedGroup.add(accentRing);
    scene.add(pedGroup);

    const pivot = new THREE.Group();
    scene.add(pivot);

    const controller = new WeaponViewmodelController({ showHands: false });
    controller.setActiveWeapon(activeWeaponRef.current, true);
    controller.applyWeaponUpgrades(weaponUpgrades);
    controller.applyWeaponAttachments(activeWeaponRef.current, {
      ...getDefaultAttachmentsForWeapon(activeWeaponRef.current),
      ...(equippedAttachments ?? {}),
    });
    controller.container.visible = previewModeRef.current === 'weapon';
    controllerRef.current = controller;
    pivot.add(controller.container);

    const knifeModel = controller.getKnifeForShowcase();
    knifeModel.position.set(0, 0.03, 0);
    knifeModel.rotation.set(0.25, 0.35, -0.42);
    knifeModel.visible = previewModeRef.current === 'knife';
    knifeModelRef.current = knifeModel;
    pivot.add(knifeModel);

    let disposed = false;
    let frameId = 0;
    let lastMs = performance.now();

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !mount) return;
      const rw = Math.max(240, mount.clientWidth);
      const rh = Math.max(200, mount.clientHeight);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
    });
    resizeObserver.observe(mount);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
      lastMs = now;

      if (autoRotateRef.current && !draggingRef.current) {
        yawRef.current += dt * 0.55;
      }
      recoilKickRef.current = THREE.MathUtils.damp(recoilKickRef.current, 0, 12, dt);

      if (previewModeRef.current === 'knife') {
        if (knifeSlashTimerRef.current > 0) {
          knifeSlashTimerRef.current = Math.max(0, knifeSlashTimerRef.current - dt);
          const p = 1 - knifeSlashTimerRef.current / 0.35;
          const arc = Math.sin(p * Math.PI);
          knifeModel.rotation.set(0.25 + arc * 0.85, 0.35 + arc * 1.15, -0.42 - arc * 0.65);
          knifeModel.position.set(0, 0.03 + arc * 0.05, arc * 0.14);
        } else {
          knifeModel.rotation.set(0.25, 0.35, -0.42);
          knifeModel.position.set(0, 0.03 + Math.sin(now * 0.0022) * 0.014, 0);
        }
        accentRingMat.color.setHex(0x22d3ee);
      } else {
        const rigModel = controller.getRigForShowcase(activeWeaponRef.current);
        controller.update(dt, {
          isAds: false,
          isSprinting: false,
          isSliding: false,
          isAimingGrenade: false,
          activeItemMode: 'weapon',
          moveSpeedRatio: 0,
          isGrounded: true,
          weaponBobEnabled: false,
          ammoRatio: 1,
          chargeRatio: 0.7,
          spinUpRatio: 0,
        });

        if (rigModel?.parent) {
          rigModel.parent.position.set(0, 0.02, 0.14 + recoilKickRef.current);
          rigModel.parent.rotation.set(0, 0, 0);
        }
        accentRingMat.color.setHex(WEAPONS[activeWeaponRef.current].visual.accentColor);
      }

      pivot.rotation.y = yawRef.current;
      pivot.rotation.x = pitchRef.current;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controller.dispose();
      controllerRef.current = null;
      knifeModelRef.current = null;
      baseRingGeo.dispose();
      baseRingMat.dispose();
      accentRingGeo.dispose();
      accentRingMat.dispose();
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const upg = weaponUpgrades[weaponId];
  const resolvedAtt: EquippedAttachments = {
    ...getDefaultAttachmentsForWeapon(weaponId),
    ...(equippedAttachments ?? {}),
  };
  const parts: string[] = [];
  if (previewMode === 'knife') {
    parts.push('M9 Karambit Clip-Point', 'Cryo Fuller', 'Tungsten Pommel');
  } else {
    parts.push(ATTACHMENTS[resolvedAtt.optic]?.shortName ?? 'IRON');
    if (resolvedAtt.muzzle !== 'muz_std') {
      parts.push(ATTACHMENTS[resolvedAtt.muzzle]?.shortName ?? 'MUZZLE');
    }
    if (resolvedAtt.underbarrel !== 'ub_none') {
      parts.push(ATTACHMENTS[resolvedAtt.underbarrel]?.shortName ?? 'GRIP');
    }
    if (resolvedAtt.magazine !== 'mag_std') {
      parts.push(ATTACHMENTS[resolvedAtt.magazine]?.shortName ?? 'MAG');
    }
    if (upg.damage >= 2) parts.push('Overclock');
  }

  return (
    <div className="rivals-panel rounded-xl overflow-hidden flex flex-col">
      <div className="relative h-64 w-full select-none bg-[#111622]">
        {contextError ? (
          <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
            3D Preview unavailable
          </div>
        ) : (
          <div
            ref={mountRef}
            className="w-full h-full cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              draggingRef.current = true;
              lastPointerRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              const dx = e.clientX - lastPointerRef.current.x;
              const dy = e.clientY - lastPointerRef.current.y;
              lastPointerRef.current = { x: e.clientX, y: e.clientY };
              yawRef.current += dx * 0.011;
              pitchRef.current = THREE.MathUtils.clamp(pitchRef.current + dy * 0.008, -0.55, 0.65);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            onPointerLeave={() => {
              draggingRef.current = false;
            }}
          />
        )}

        <div className="absolute top-3 left-3.5 text-xs font-medium text-slate-400 pointer-events-none">
          Drag to rotate · {previewMode === 'knife' ? 'K-TAC Combat Knife' : WEAPONS[weaponId].code}
        </div>

        <div className="absolute bottom-3 right-3 flex items-center gap-2">
          {previewMode === 'knife' ? (
            <button
              type="button"
              onClick={() => {
                knifeSlashTimerRef.current = 0.35;
              }}
              className="rivals-btn px-3 py-1.5 rounded-lg bg-[#1D2538] hover:bg-[#27324B] border-2 border-[#32405D] border-b-[3px] text-xs font-bold text-[#22D3EE] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Swords className="w-3.5 h-3.5" />
              Slash
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  controllerRef.current?.triggerFire();
                  recoilKickRef.current = 0.055;
                }}
                className="rivals-btn px-3 py-1.5 rounded-lg bg-[#1D2538] hover:bg-[#27324B] border-2 border-[#32405D] border-b-[3px] text-xs font-bold text-[#FF3B5C] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Flame className="w-3.5 h-3.5" />
                Fire
              </button>
              <button
                type="button"
                onClick={() => controllerRef.current?.triggerInspect()}
                className="rivals-btn px-3 py-1.5 rounded-lg bg-[#1D2538] hover:bg-[#27324B] border-2 border-[#32405D] border-b-[3px] text-xs font-bold text-[#00D2FF] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Inspect
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`rivals-btn px-3 py-1.5 rounded-lg border-2 border-b-[3px] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              autoRotate
                ? 'bg-[#F59E0B] border-[#D97706] text-[#0E121B]'
                : 'bg-[#1D2538] border-[#32405D] text-slate-300 hover:text-white'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            Spin
          </button>
        </div>
      </div>

      {parts.length > 0 && (
        <div className="px-4 py-2 border-t-2 border-[#263147] bg-[#141925] flex items-center justify-between text-xs">
          <span className="text-slate-400 font-medium">
            {previewMode === 'knife' ? 'Blade Specs' : 'Active Build'}
          </span>
          <span className="font-mono-tabular font-semibold text-white">
            {parts.join(' · ')}
          </span>
        </div>
      )}
    </div>
  );
};
