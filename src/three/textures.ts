import * as THREE from 'three';

export interface LabTextureSet {
  woodColorMap: THREE.CanvasTexture;
  woodBumpMap: THREE.CanvasTexture;
  benchColorMap: THREE.CanvasTexture;
  benchRoughnessMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  vaporSpriteMap: THREE.CanvasTexture;
  clampRuleMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createLabTextures(maxAnisotropy: number): LabTextureSet {
  const aniso = Math.min(Math.max(maxAnisotropy, 1), 8);

  // 1. Natural beech/oak wood grain (color + bump)
  const woodColorCanvas = document.createElement('canvas');
  woodColorCanvas.width = 512;
  woodColorCanvas.height = 512;
  const wCtx = woodColorCanvas.getContext('2d')!;

  const woodBumpCanvas = document.createElement('canvas');
  woodBumpCanvas.width = 512;
  woodBumpCanvas.height = 512;
  const wbCtx = woodBumpCanvas.getContext('2d')!;

  wCtx.fillStyle = '#cfa06e';
  wCtx.fillRect(0, 0, 512, 512);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 512, 512);

  // Deterministic wood grain fibers
  for (let i = 0; i < 420; i++) {
    const y = (i / 420) * 512;
    const wave = Math.sin(i * 0.14) * 8 + Math.cos(i * 0.05) * 4;
    const tone = (Math.sin(i * 0.37) + 1) * 0.5;
    const r = Math.round(182 + tone * 34);
    const g = Math.round(132 + tone * 30);
    const b = Math.round(84 + tone * 24);
    wCtx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.45)`;
    wCtx.lineWidth = 1 + (i % 3) * 0.7;
    wCtx.beginPath();
    wCtx.moveTo(0, y);
    wCtx.bezierCurveTo(170, y + wave, 340, y - wave, 512, y + wave * 0.4);
    wCtx.stroke();

    const bumpVal = Math.round(105 + tone * 45);
    wbCtx.strokeStyle = `rgb(${bumpVal}, ${bumpVal}, ${bumpVal})`;
    wbCtx.lineWidth = 1.2;
    wbCtx.beginPath();
    wbCtx.moveTo(0, y);
    wbCtx.bezierCurveTo(170, y + wave, 340, y - wave, 512, y + wave * 0.4);
    wbCtx.stroke();
  }

  // Subtle darker growth rings
  for (let k = 0; k < 28; k++) {
    const y = ((k * 73) % 512);
    wCtx.strokeStyle = 'rgba(130, 82, 42, 0.22)';
    wCtx.lineWidth = 2.2;
    wCtx.beginPath();
    wCtx.moveTo(0, y);
    wCtx.bezierCurveTo(180, y + 12, 330, y - 10, 512, y + 3);
    wCtx.stroke();
  }

  const woodColorMap = new THREE.CanvasTexture(woodColorCanvas);
  woodColorMap.colorSpace = THREE.SRGBColorSpace;
  woodColorMap.wrapS = THREE.RepeatWrapping;
  woodColorMap.wrapT = THREE.RepeatWrapping;
  woodColorMap.anisotropy = aniso;

  const woodBumpMap = new THREE.CanvasTexture(woodBumpCanvas);
  woodBumpMap.wrapS = THREE.RepeatWrapping;
  woodBumpMap.wrapT = THREE.RepeatWrapping;
  woodBumpMap.anisotropy = aniso;

  // 2. Dark phenolic quartz-slate laboratory benchtop with subtle crisp calibration grid
  const benchCanvas = document.createElement('canvas');
  benchCanvas.width = 1024;
  benchCanvas.height = 512;
  const bCtx = benchCanvas.getContext('2d')!;

  const benchRoughCanvas = document.createElement('canvas');
  benchRoughCanvas.width = 512;
  benchRoughCanvas.height = 256;
  const brCtx = benchRoughCanvas.getContext('2d')!;

  const benchGrad = bCtx.createLinearGradient(0, 0, 0, 512);
  benchGrad.addColorStop(0, '#141c28');
  benchGrad.addColorStop(0.55, '#192332');
  benchGrad.addColorStop(1, '#111824');
  bCtx.fillStyle = benchGrad;
  bCtx.fillRect(0, 0, 1024, 512);

  brCtx.fillStyle = '#9e9e9e'; // ~0.62 roughness for crisp specular reflection on dark slate
  brCtx.fillRect(0, 0, 512, 256);

  // Subtle mineral micro-speckles (deterministic)
  for (let i = 0; i < 1800; i++) {
    const x = (i * 197 + (i % 7) * 31) % 1024;
    const y = (i * 113 + (i % 11) * 19) % 512;
    const bright = i % 4 === 0;
    bCtx.fillStyle = bright ? 'rgba(148, 163, 184, 0.12)' : 'rgba(2, 6, 23, 0.25)';
    bCtx.fillRect(x, y, 1.5, 1.5);
  }

  // Ultra-subtle lab surface calibration grid lines
  bCtx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
  bCtx.lineWidth = 1;
  for (let gx = 0; gx <= 1024; gx += 64) {
    bCtx.beginPath();
    bCtx.moveTo(gx, 0);
    bCtx.lineTo(gx, 512);
    bCtx.stroke();
  }
  for (let gy = 0; gy <= 512; gy += 64) {
    bCtx.beginPath();
    bCtx.moveTo(0, gy);
    bCtx.lineTo(1024, gy);
    bCtx.stroke();
  }

  const benchColorMap = new THREE.CanvasTexture(benchCanvas);
  benchColorMap.colorSpace = THREE.SRGBColorSpace;
  benchColorMap.anisotropy = aniso;

  const benchRoughnessMap = new THREE.CanvasTexture(benchRoughCanvas);
  benchRoughnessMap.anisotropy = aniso;

  // 3. Soft radial contact shadow (rich grounding on dark slate)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(128, 128, 10, 128, 128, 124);
  sGrad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
  sGrad.addColorStop(0.5, 'rgba(2, 6, 23, 0.34)');
  sGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 256, 256);

  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);

  // 4. Soft radial vapor / mist sprite
  const vaporCanvas = document.createElement('canvas');
  vaporCanvas.width = 128;
  vaporCanvas.height = 128;
  const vCtx = vaporCanvas.getContext('2d')!;
  const vGrad = vCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  vGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  vGrad.addColorStop(0.45, 'rgba(226, 240, 252, 0.42)');
  vGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  vCtx.fillStyle = vGrad;
  vCtx.fillRect(0, 0, 128, 128);

  const vaporSpriteMap = new THREE.CanvasTexture(vaporCanvas);
  vaporSpriteMap.colorSpace = THREE.SRGBColorSpace;

  // 5. Crisp 1/3 ratio scale card for Wooden Clamp safety rule (high contrast dark theme)
  const ruleCanvas = document.createElement('canvas');
  ruleCanvas.width = 512;
  ruleCanvas.height = 1024;
  const rCtx = ruleCanvas.getContext('2d')!;
  rCtx.clearRect(0, 0, 512, 1024);

  const topY = 48;
  const splitY = 372;
  const bottomY = 1004;

  // Crisp dark frosted backing card
  rCtx.fillStyle = 'rgba(15, 23, 42, 0.94)';
  rCtx.strokeStyle = 'rgba(45, 212, 191, 0.75)';
  rCtx.lineWidth = 4;
  rCtx.beginPath();
  rCtx.roundRect(140, 105, 348, 224, 24);
  rCtx.fill();
  rCtx.stroke();

  // Vertical scale bar
  rCtx.strokeStyle = '#2dd4bf';
  rCtx.lineWidth = 10;
  rCtx.beginPath();
  rCtx.moveTo(64, topY);
  rCtx.lineTo(64, splitY);
  rCtx.stroke();

  // Ticks at top and 1/3 split
  rCtx.lineWidth = 8;
  rCtx.beginPath();
  rCtx.moveTo(28, topY);
  rCtx.lineTo(100, topY);
  rCtx.moveTo(28, splitY);
  rCtx.lineTo(118, splitY);
  rCtx.stroke();

  // Bottom 2/3 dashed bar
  rCtx.strokeStyle = '#64748b';
  rCtx.lineWidth = 6;
  rCtx.setLineDash([16, 14]);
  rCtx.beginPath();
  rCtx.moveTo(64, splitY + 14);
  rCtx.lineTo(64, bottomY);
  rCtx.stroke();
  rCtx.setLineDash([]);

  rCtx.beginPath();
  rCtx.moveTo(38, bottomY);
  rCtx.lineTo(90, bottomY);
  rCtx.stroke();

  // Label text inside card
  rCtx.fillStyle = '#2dd4bf';
  rCtx.font = '700 62px "Plus Jakarta Sans", sans-serif';
  rCtx.fillText('1/3 ống', 172, 188);

  rCtx.fillStyle = '#f8fafc';
  rCtx.font = '600 34px "Plus Jakarta Sans", sans-serif';
  rCtx.fillText('Vị trí kẹp an toàn', 172, 244);
  rCtx.fillStyle = '#cbd5e1';
  rCtx.font = '500 28px "Plus Jakarta Sans", sans-serif';
  rCtx.fillText('tính từ miệng ống', 172, 290);

  // Lower 2/3 label
  rCtx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  rCtx.strokeStyle = 'rgba(100, 116, 139, 0.65)';
  rCtx.lineWidth = 3;
  rCtx.beginPath();
  rCtx.roundRect(140, 620, 210, 92, 18);
  rCtx.fill();
  rCtx.stroke();

  rCtx.fillStyle = '#cbd5e1';
  rCtx.font = '600 44px "Plus Jakarta Sans", sans-serif';
  rCtx.fillText('2/3 dưới', 166, 680);

  const clampRuleMap = new THREE.CanvasTexture(ruleCanvas);
  clampRuleMap.colorSpace = THREE.SRGBColorSpace;
  clampRuleMap.anisotropy = aniso;

  return {
    woodColorMap,
    woodBumpMap,
    benchColorMap,
    benchRoughnessMap,
    contactShadowMap,
    vaporSpriteMap,
    clampRuleMap,
    dispose: () => {
      woodColorMap.dispose();
      woodBumpMap.dispose();
      benchColorMap.dispose();
      benchRoughnessMap.dispose();
      contactShadowMap.dispose();
      vaporSpriteMap.dispose();
      clampRuleMap.dispose();
    },
  };
}
