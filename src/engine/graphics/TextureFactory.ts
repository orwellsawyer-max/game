import * as THREE from 'three';

export interface ProceduralTextureSet {
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  steelDeckMap: THREE.CanvasTexture;
  steelDeckBump: THREE.CanvasTexture;
  wallPanelMap: THREE.CanvasTexture;
  wallPanelBump: THREE.CanvasTexture;
  crateMap: THREE.CanvasTexture;
  hazardStripeMap: THREE.CanvasTexture;
  cryoTileMap: THREE.CanvasTexture;
  obsidianMap: THREE.CanvasTexture;
  chevronMap: THREE.CanvasTexture;
  holoGridMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  particleGlowMap: THREE.CanvasTexture;
  cityAsphaltMap: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  skyscraperGlassMap: THREE.CanvasTexture;
  brickStorefrontMap: THREE.CanvasTexture;
  houseStuccoMap: THREE.CanvasTexture;
  woodFloorMap: THREE.CanvasTexture;
  interiorTileMap: THREE.CanvasTexture;
  grassParkMap: THREE.CanvasTexture;
}

export class TextureFactory {
  private maxAnisotropy: number;
  private textures: THREE.Texture[] = [];

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = Math.min(4, Math.max(1, maxAnisotropy));
  }

  public createAll(): ProceduralTextureSet {
    return {
      concreteMap: this.buildConcreteMap(),
      concreteBump: this.buildConcreteBump(),
      steelDeckMap: this.buildSteelDeckMap(),
      steelDeckBump: this.buildSteelDeckBump(),
      wallPanelMap: this.buildWallPanelMap(),
      wallPanelBump: this.buildWallPanelBump(),
      crateMap: this.buildCrateMap(),
      hazardStripeMap: this.buildHazardStripeMap(),
      cryoTileMap: this.buildCryoTileMap(),
      obsidianMap: this.buildObsidianMap(),
      chevronMap: this.buildChevronMap(),
      holoGridMap: this.buildHoloGridMap(),
      contactShadowMap: this.buildRadialShadowMap(),
      particleGlowMap: this.buildParticleGlowMap(),
      cityAsphaltMap: this.buildCityAsphaltMap(),
      sidewalkMap: this.buildSidewalkMap(),
      skyscraperGlassMap: this.buildSkyscraperGlassMap(),
      brickStorefrontMap: this.buildBrickStorefrontMap(),
      houseStuccoMap: this.buildHouseStuccoMap(),
      woodFloorMap: this.buildWoodFloorMap(),
      interiorTileMap: this.buildInteriorTileMap(),
      grassParkMap: this.buildGrassParkMap(),
    };
  }

  private register(
    canvas: HTMLCanvasElement,
    isColor: boolean,
    repeatX = 1,
    repeatY = 1,
  ): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    this.textures.push(tex);
    return tex;
  }

  private buildConcreteMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#5c6b82';
    ctx.fillRect(0, 0, size, size);

    const pad = 4;
    const slabW = 128 - pad * 2;
    const slabs = [
      { x: pad, y: pad },
      { x: 128 + pad, y: pad },
      { x: pad, y: 128 + pad },
      { x: 128 + pad, y: 128 + pad },
    ];

    for (const { x, y } of slabs) {
      const grad = ctx.createLinearGradient(x, y, x + slabW, y + slabW);
      grad.addColorStop(0, '#71819b');
      grad.addColorStop(1, '#63738b');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, slabW, slabW);

      ctx.strokeStyle = '#899bb8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2, y + 2, slabW - 4, slabW - 4);

      ctx.fillStyle = 'rgba(40, 48, 62, 0.35)';
      for (let dx = 16; dx < slabW; dx += 24) {
        for (let dy = 16; dy < slabW; dy += 24) {
          ctx.beginPath();
          ctx.arc(x + dx, y + dy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.fillStyle = '#343f50';
      const corners = [
        { bx: x + 8, by: y + 8 },
        { bx: x + slabW - 8, by: y + 8 },
        { bx: x + 8, by: y + slabW - 8 },
        { bx: x + slabW - 8, by: y + slabW - 8 },
      ];
      for (const { bx, by } of corners) {
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#97a7c2';
        ctx.fillRect(bx - 1, by - 1, 2, 2);
        ctx.fillStyle = '#343f50';
      }
    }

    ctx.strokeStyle = '#2d3748';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(size, 128);
    ctx.moveTo(128, 0);
    ctx.lineTo(128, size);
    ctx.stroke();

    ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
    ctx.fillRect(124, 60, 8, 8);
    ctx.fillRect(124, 188, 8, 8);
    ctx.fillRect(60, 124, 8, 8);
    ctx.fillRect(188, 124, 8, 8);

    return this.register(canvas, true, 16, 16);
  }

  private buildConcreteBump(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#a8a8a8';
    ctx.fillRect(0, 0, size, size);

    const pad = 4;
    const slabW = 128 - pad * 2;
    const slabs = [
      { x: pad, y: pad },
      { x: 128 + pad, y: pad },
      { x: pad, y: 128 + pad },
      { x: 128 + pad, y: 128 + pad },
    ];
    for (const { x, y } of slabs) {
      ctx.fillStyle = '#cccccc';
      ctx.fillRect(x, y, slabW, slabW);
      ctx.strokeStyle = '#e5e5e5';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, slabW - 4, slabW - 4);
      ctx.fillStyle = '#707070';
      for (let dx = 16; dx < slabW; dx += 24) {
        for (let dy = 16; dy < slabW; dy += 24) {
          ctx.beginPath();
          ctx.arc(x + dx, y + dy, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.strokeStyle = '#303030';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(size, 128);
    ctx.moveTo(128, 0);
    ctx.lineTo(128, size);
    ctx.stroke();

    return this.register(canvas, false, 16, 16);
  }

  private buildSteelDeckMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#55657d';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#344052';
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, size - 6, size - 6);

    ctx.strokeStyle = '#7c90ad';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(8, 8, size - 16, size - 16);

    ctx.fillStyle = '#7487a4';
    for (let x = 16; x < size; x += 32) {
      for (let y = 16; y < size; y += 32) {
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x + 10, y);
        ctx.lineTo(x, y + 6);
        ctx.lineTo(x - 10, y);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#3b4759';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = '#92a5c4';
        ctx.fillRect(x - 4, y - 1, 8, 2);
        ctx.fillStyle = '#7487a4';
      }
    }

    ctx.fillStyle = '#2d3746';
    for (let i = 16; i < size; i += 32) {
      ctx.beginPath();
      ctx.arc(i, 6, 2.5, 0, Math.PI * 2);
      ctx.arc(i, size - 6, 2.5, 0, Math.PI * 2);
      ctx.arc(6, i, 2.5, 0, Math.PI * 2);
      ctx.arc(size - 6, i, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    return this.register(canvas, true, 4, 4);
  }

  private buildSteelDeckBump(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#787878';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#404040';
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, size - 6, size - 6);

    ctx.fillStyle = '#efefef';
    for (let x = 16; x < size; x += 32) {
      for (let y = 16; y < size; y += 32) {
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x + 10, y);
        ctx.lineTo(x, y + 6);
        ctx.lineTo(x - 10, y);
        ctx.closePath();
        ctx.fill();
      }
    }

    return this.register(canvas, false, 4, 4);
  }

  private buildWallPanelMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#48576d';
    ctx.fillRect(0, 0, size, size);

    const plates = [
      { y: 8, h: 110 },
      { y: 138, h: 110 },
    ];

    for (const { y, h } of plates) {
      const grad = ctx.createLinearGradient(8, y, size - 8, y + h);
      grad.addColorStop(0, '#5f708a');
      grad.addColorStop(1, '#52627a');
      ctx.fillStyle = grad;
      ctx.fillRect(8, y, size - 16, h);

      ctx.strokeStyle = '#7b8fa9';
      ctx.lineWidth = 2;
      ctx.strokeRect(9, y + 1, size - 18, h - 2);

      ctx.fillStyle = '#293545';
      for (let vy = y + 14; vy < y + h - 14; vy += 14) {
        ctx.fillRect(20, vy, size - 40, 4);
        ctx.fillStyle = '#3d4c61';
        ctx.fillRect(20, vy + 4, size - 40, 1);
        ctx.fillStyle = '#293545';
      }

      ctx.fillStyle = '#334052';
      ctx.fillRect(12, y + 4, 14, 6);
      ctx.fillRect(size - 26, y + 4, 14, 6);
      ctx.fillRect(12, y + h - 10, 14, 6);
      ctx.fillRect(size - 26, y + h - 10, 14, 6);
    }

    ctx.fillStyle = '#232d3b';
    ctx.fillRect(0, 120, size, 16);

    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 8;
    ctx.fillRect(16, 126, size - 32, 4);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(size - 48, 125, 28, 6);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(size - 40, 126, 4, 4);

    return this.register(canvas, true, 2, 1);
  }

  private buildWallPanelBump(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    const plates = [
      { y: 8, h: 110 },
      { y: 138, h: 110 },
    ];
    for (const { y, h } of plates) {
      ctx.fillStyle = '#d4d4d4';
      ctx.fillRect(8, y, size - 16, h);
      ctx.fillStyle = '#404040';
      for (let vy = y + 14; vy < y + h - 14; vy += 14) {
        ctx.fillRect(20, vy, size - 40, 5);
      }
    }

    ctx.fillStyle = '#303030';
    ctx.fillRect(0, 120, size, 16);

    return this.register(canvas, false, 2, 1);
  }

  private buildCrateMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#826d56';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#493929';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, size - 14, size - 14);

    ctx.fillStyle = '#968068';
    ctx.fillRect(16, 16, size - 32, size - 32);

    ctx.strokeStyle = '#5f4c38';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(16, 16);
    ctx.lineTo(size - 16, size - 16);
    ctx.moveTo(size - 16, 16);
    ctx.lineTo(16, size - 16);
    ctx.stroke();

    ctx.fillStyle = '#33291f';
    ctx.beginPath();
    ctx.arc(128, 128, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4f4233';
    ctx.beginPath();
    ctx.arc(128, 128, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#10b981';
    ctx.shadowColor = '#34d399';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#f59e0b';
    const cornerBoxes = [
      { x: 18, y: 18 },
      { x: size - 62, y: 18 },
      { x: 18, y: size - 36 },
      { x: size - 62, y: size - 36 },
    ];
    for (const { x, y } of cornerBoxes) {
      ctx.fillRect(x, y, 44, 18);
      ctx.fillStyle = '#261e15';
      for (let i = 0; i < 44; i += 10) {
        ctx.beginPath();
        ctx.moveTo(x + i, y);
        ctx.lineTo(x + i + 5, y);
        ctx.lineTo(x + i - 3, y + 18);
        ctx.lineTo(x + i - 8, y + 18);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#f59e0b';
    }

    return this.register(canvas, true, 1, 1);
  }

  private buildHazardStripeMap(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#1e2430';
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#f59e0b';
    for (let i = -size; i < size * 2; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 16, 0);
      ctx.lineTo(i + 16 - size, size);
      ctx.lineTo(i - size, size);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, size - 4, size - 4);

    return this.register(canvas, true, 3, 1);
  }

  private buildCryoTileMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#d4e6f4';
    ctx.fillRect(0, 0, size, size);

    const tiles = [
      { x: 4, y: 4 },
      { x: 132, y: 4 },
      { x: 4, y: 132 },
      { x: 132, y: 132 },
    ];

    for (const { x, y } of tiles) {
      const grad = ctx.createLinearGradient(x, y, x + 120, y + 120);
      grad.addColorStop(0, '#f0f7fd');
      grad.addColorStop(1, '#d8eaf7');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, 120, 120);

      ctx.strokeStyle = '#b0cbe2';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 3, y + 3, 114, 114);

      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 6;
      ctx.strokeRect(x + 18, y + 18, 84, 84);
      ctx.shadowBlur = 0;
    }

    ctx.strokeStyle = '#6289a8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(size, 128);
    ctx.moveTo(128, 0);
    ctx.lineTo(128, size);
    ctx.stroke();

    ctx.fillStyle = '#06b6d4';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(128, 128, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0fdfa';
    ctx.beginPath();
    ctx.arc(128, 128, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    return this.register(canvas, true, 14, 14);
  }

  private buildObsidianMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#384357';
    ctx.fillRect(0, 0, size, size);

    const panels = [
      { x: 4, y: 4 },
      { x: 132, y: 4 },
      { x: 4, y: 132 },
      { x: 132, y: 132 },
    ];

    for (const { x, y } of panels) {
      const grad = ctx.createLinearGradient(x, y, x + 120, y + 120);
      grad.addColorStop(0, '#4c5b75');
      grad.addColorStop(1, '#3b475d');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, 120, 120);

      ctx.strokeStyle = '#657a99';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, 116, 116);

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.shadowColor = '#f87171';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.moveTo(x + 12, y + 60);
      ctx.lineTo(x + 60, y + 60);
      ctx.lineTo(x + 60, y + 12);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    ctx.strokeStyle = '#1e2430';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(size, 128);
    ctx.moveTo(128, 0);
    ctx.lineTo(128, size);
    ctx.stroke();

    ctx.fillStyle = '#f43f5e';
    ctx.shadowColor = '#fb7185';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    return this.register(canvas, true, 12, 12);
  }

  private buildChevronMap(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);

    ctx.fillStyle = '#ffffff';
    for (let y = 16; y < size; y += 64) {
      ctx.beginPath();
      ctx.moveTo(16, y + 36);
      ctx.lineTo(64, y);
      ctx.lineTo(112, y + 36);
      ctx.lineTo(96, y + 48);
      ctx.lineTo(64, y + 24);
      ctx.lineTo(32, y + 48);
      ctx.closePath();
      ctx.fill();
    }

    return this.register(canvas, true, 1, 2);
  }

  private buildHoloGridMap(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, size - 4, size - 4);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (let y = 8; y < size; y += 10) {
      ctx.fillRect(6, y, size - 12, 2);
    }

    return this.register(canvas, true, 1, 1);
  }

  private buildRadialShadowMap(): THREE.CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    this.textures.push(tex);
    return tex;
  }

  private buildParticleGlowMap(): THREE.CanvasTexture {
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.55)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    this.textures.push(tex);
    return tex;
  }

  private buildCityAsphaltMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    // Deep charcoal asphalt so road vs sidewalk contrast is unmistakable
    ctx.fillStyle = '#141820';
    ctx.fillRect(0, 0, size, size);

    // Fine aggregate grit
    for (let i = 0; i < 1800; i++) {
      const gx = (i * 73) % size;
      const gy = (i * 137) % size;
      const v = 18 + ((i * 29) % 20);
      ctx.fillStyle = `rgb(${v}, ${v + 3}, ${v + 8})`;
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Subtle dark tire wear lanes
    ctx.fillStyle = 'rgba(8, 10, 14, 0.42)';
    ctx.fillRect(28, 0, 38, size);
    ctx.fillRect(190, 0, 38, size);

    // Crisp Double Yellow Center Line
    ctx.fillStyle = '#facc15';
    ctx.fillRect(121, 0, 5, size);
    ctx.fillRect(130, 0, 5, size);

    // Bright White Edge Curb Lines & Dashed Lane Dividers
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(5, 0, 5, size);
    ctx.fillRect(size - 10, 0, 5, size);
    for (let y = 10; y < size; y += 64) {
      ctx.fillRect(63, y, 4, 34);
      ctx.fillRect(189, y, 4, 34);
    }

    return this.register(canvas, true, 1, 1);
  }

  private buildSidewalkMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    // Bright warm light-stone pedestrian paving slabs (high contrast vs dark asphalt)
    ctx.fillStyle = '#bcc6d4';
    ctx.fillRect(0, 0, size, size);

    const tile = 64;
    for (let x = 0; x < size; x += tile) {
      for (let y = 0; y < size; y += tile) {
        const shade = ((x + y) / tile) % 2 === 0 ? '#cdd6e2' : '#bfc9d6';
        ctx.fillStyle = shade;
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 1, y + 1, tile - 2, tile - 2);
        // Subtle paver joint highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 4, y + 4, tile - 8, tile - 8);
      }
    }
    return this.register(canvas, true, 6, 6);
  }

  private buildSkyscraperGlassMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#1b2638';
    ctx.fillRect(0, 0, size, size);

    const cols = 4;
    const rows = 6;
    const cw = size / cols;
    const rh = size / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw + 5;
        const y = r * rh + 5;
        const w = cw - 10;
        const h = rh - 10;
        const hash = (r * 17 + c * 31) % 10;
        if (hash < 3) {
          ctx.fillStyle = '#fde68a'; // warm lit office
        } else if (hash < 6) {
          ctx.fillStyle = '#7dd3fc'; // cool cyan lit floor
        } else {
          ctx.fillStyle = '#2b3c54'; // dark reflective glass
        }
        ctx.fillRect(x, y, w, h);

        // Glass reflection highlight & blinds
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(x, y, w, 6);
        ctx.fillStyle = 'rgba(15,23,42,0.28)';
        ctx.fillRect(x, y + h * 0.65, w, h * 0.35);
      }
    }

    // Horizontal spandrel beams
    ctx.fillStyle = '#0f172a';
    for (let r = 0; r <= rows; r++) {
      ctx.fillRect(0, r * rh - 2, size, 4);
    }

    return this.register(canvas, true, 2, 4);
  }

  private buildBrickStorefrontMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#8b4536';
    ctx.fillRect(0, 0, size, size);

    const rowH = 16;
    const brickW = 32;
    for (let r = 0; r < size / rowH; r++) {
      const y = r * rowH;
      const offset = (r % 2) * (brickW / 2);
      for (let x = -brickW; x < size + brickW; x += brickW) {
        const tone = ((r * 7 + x) % 3);
        ctx.fillStyle = tone === 0 ? '#7c3a2d' : tone === 1 ? '#924838' : '#844032';
        ctx.fillRect(x + offset + 1, y + 1, brickW - 2, rowH - 2);
      }
    }

    // Storefront cornice band + upper windows
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, size, 14);
    ctx.fillStyle = '#fcd34d';
    for (let wx = 26; wx < size; wx += 74) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(wx - 3, 44, 46, 66);
      ctx.fillStyle = wx % 148 === 26 ? '#fde68a' : '#475569';
      ctx.fillRect(wx, 48, 40, 58);
    }

    return this.register(canvas, true, 2, 2);
  }

  private buildHouseStuccoMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#e5dccb';
    ctx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 16) {
      ctx.fillStyle = y % 32 === 0 ? '#dfd4c1' : '#eae2d3';
      ctx.fillRect(0, y, size, 15);
    }

    // Suburban windows with shutters
    for (const wx of [34, 154]) {
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(wx - 12, 54, 10, 68);
      ctx.fillRect(wx + 66, 54, 10, 68);
      ctx.fillStyle = '#334155';
      ctx.fillRect(wx, 54, 64, 68);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(wx + 4, 58, 26, 28);
      ctx.fillRect(wx + 34, 58, 26, 28);
      ctx.fillRect(wx + 4, 90, 26, 28);
      ctx.fillRect(wx + 34, 90, 26, 28);
    }

    return this.register(canvas, true, 2, 1);
  }

  private buildWoodFloorMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#6f4e37';
    ctx.fillRect(0, 0, size, size);

    const plankH = 24;
    for (let y = 0; y < size; y += plankH) {
      const shade = (y / plankH) % 3;
      ctx.fillStyle = shade === 0 ? '#78533a' : shade === 1 ? '#684732' : '#805a40';
      ctx.fillRect(0, y + 1, size, plankH - 2);
      ctx.fillStyle = 'rgba(30,16,8,0.3)';
      ctx.fillRect((y * 5) % 180, y, 2, plankH);
    }

    return this.register(canvas, true, 4, 4);
  }

  private buildInteriorTileMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    const t = 32;
    for (let x = 0; x < size; x += t) {
      for (let y = 0; y < size; y += t) {
        const alt = ((x + y) / t) % 2 === 0;
        ctx.fillStyle = alt ? '#d6dde6' : '#94a3b8';
        ctx.fillRect(x, y, t, t);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, t, t);
      }
    }

    return this.register(canvas, true, 4, 4);
  }

  private buildGrassParkMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#2d5a34';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1200; i++) {
      const x = (i * 59) % size;
      const y = (i * 97) % size;
      ctx.fillStyle = i % 3 === 0 ? '#3a6e41' : i % 3 === 1 ? '#254a2b' : '#437c48';
      ctx.fillRect(x, y, 4, 4);
    }

    return this.register(canvas, true, 12, 12);
  }

  public dispose(): void {
    this.textures.forEach((t) => t.dispose());
    this.textures = [];
  }
}
