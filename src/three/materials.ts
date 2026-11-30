import * as THREE from 'three';
import type { LabTextureSet } from './textures';

export interface LabMaterialLibrary {
  woodNatural: THREE.MeshStandardMaterial;
  woodTrim: THREE.MeshStandardMaterial;
  woodClampDark: THREE.MeshStandardMaterial;
  woodClampInner: THREE.MeshStandardMaterial;
  benchSurface: THREE.MeshStandardMaterial;
  benchEdgeTrim: THREE.MeshStandardMaterial;
  glassClear: THREE.MeshPhysicalMaterial;
  glassWatch: THREE.MeshPhysicalMaterial;
  porcelainIvory: THREE.MeshPhysicalMaterial;
  porcelainBaseUnglazed: THREE.MeshStandardMaterial;
  steelSpring: THREE.MeshPhysicalMaterial;
  darkIron: THREE.MeshStandardMaterial;
  brassAccent: THREE.MeshStandardMaterial;
  wireGauzeCeramic: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  crystalBlue: THREE.MeshStandardMaterial;
  crystalWhite: THREE.MeshStandardMaterial;
  liquidBlue: THREE.MeshPhysicalMaterial;
  liquidAmber: THREE.MeshPhysicalMaterial;
  liquidTeal: THREE.MeshPhysicalMaterial;
  alcoholLiquid: THREE.MeshPhysicalMaterial;
  vaporMaterial: THREE.SpriteMaterial;
  dispose: () => void;
}

export function createLabMaterials(
  textures: LabTextureSet,
  isSoftwareGl: boolean,
): LabMaterialLibrary {
  const woodNatural = new THREE.MeshStandardMaterial({
    map: textures.woodColorMap,
    bumpMap: textures.woodBumpMap,
    bumpScale: 0.008,
    roughness: 0.62,
    metalness: 0.02,
  });

  const woodTrim = new THREE.MeshStandardMaterial({
    map: textures.woodColorMap,
    bumpMap: textures.woodBumpMap,
    bumpScale: 0.01,
    color: new THREE.Color('#c4905b'),
    roughness: 0.78,
    metalness: 0.0,
  });

  // Rich dark walnut/mahogany wood for the wooden test tube clamp so details pop
  const woodClampDark = new THREE.MeshStandardMaterial({
    map: textures.woodColorMap,
    bumpMap: textures.woodBumpMap,
    bumpScale: 0.018,
    color: new THREE.Color('#7a4724'),
    roughness: 0.56,
    metalness: 0.03,
    envMapIntensity: 1.05,
  });

  // Deeper recessed wood tone for clamp inner jaw ribs, finger slots, and spring notches
  const woodClampInner = new THREE.MeshStandardMaterial({
    map: textures.woodColorMap,
    bumpMap: textures.woodBumpMap,
    bumpScale: 0.02,
    color: new THREE.Color('#4a2912'),
    roughness: 0.74,
    metalness: 0.02,
  });

  const benchSurface = new THREE.MeshStandardMaterial({
    map: textures.benchColorMap,
    roughnessMap: textures.benchRoughnessMap,
    roughness: 0.48,
    metalness: 0.08,
    envMapIntensity: 0.9,
  });

  const benchEdgeTrim = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#475569'),
    roughness: 0.32,
    metalness: 0.45,
  });

  // Optical borosilicate laboratory glass (razor-sharp edge speculars on dark backdrop)
  const glassClear = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e8faf6'),
    metalness: 0.04,
    roughness: 0.025,
    transmission: isSoftwareGl ? 0 : 0.9,
    transparent: true,
    opacity: isSoftwareGl ? 0.42 : 1,
    ior: 1.5,
    thickness: 0.35,
    attenuationColor: new THREE.Color('#a7f3d0'),
    attenuationDistance: 2.0,
    specularIntensity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.85,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Watch glass with crisp emerald-green edge tint
  const glassWatch = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d9f7ec'),
    metalness: 0.04,
    roughness: 0.02,
    transmission: isSoftwareGl ? 0 : 0.88,
    transparent: true,
    opacity: isSoftwareGl ? 0.48 : 1,
    ior: 1.5,
    thickness: 0.48,
    attenuationColor: new THREE.Color('#6ee7b7'),
    attenuationDistance: 1.0,
    specularIntensity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.95,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Glossy white/ivory glazed porcelain evaporating dish
  const porcelainIvory = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#fcfaf5'),
    roughness: 0.12,
    metalness: 0.01,
    clearcoat: 1.0,
    clearcoatRoughness: 0.045,
    reflectivity: 0.9,
    envMapIntensity: 1.25,
    side: THREE.DoubleSide,
  });

  // Unglazed bottom ring of porcelain dish
  const porcelainBaseUnglazed = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ece7db'),
    roughness: 0.88,
    metalness: 0.0,
  });

  // Bright steel spring & metallic tripod ring
  const steelSpring = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e2e8f0'),
    metalness: 0.94,
    roughness: 0.18,
    anisotropy: 0.7,
    envMapIntensity: 1.45,
  });

  // Dark cast-iron / coated steel tripod legs
  const darkIron = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#334155'),
    metalness: 0.72,
    roughness: 0.45,
  });

  const brassAccent = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d4a348'),
    metalness: 0.88,
    roughness: 0.24,
  });

  const wireGauzeCeramic = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e2e8f0'),
    roughness: 0.92,
    metalness: 0.0,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });

  const crystalBlue = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0284c7'),
    emissive: new THREE.Color('#0369a1'),
    emissiveIntensity: 0.15,
    roughness: 0.25,
    metalness: 0.05,
  });

  const crystalWhite = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f8fafc'),
    roughness: 0.3,
    metalness: 0.02,
  });

  const liquidBlue = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#38bdf8'),
    roughness: 0.08,
    metalness: 0,
    transparent: true,
    opacity: 0.72,
    ior: 1.33,
  });

  const liquidAmber = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f59e0b'),
    roughness: 0.1,
    metalness: 0,
    transparent: true,
    opacity: 0.75,
    ior: 1.33,
  });

  const liquidTeal = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#14b8a6'),
    roughness: 0.08,
    metalness: 0,
    transparent: true,
    opacity: 0.68,
    ior: 1.33,
  });

  const alcoholLiquid = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#bae6fd'),
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    opacity: 0.6,
    ior: 1.36,
  });

  const vaporMaterial = new THREE.SpriteMaterial({
    map: textures.vaporSpriteMap,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    color: new THREE.Color('#ffffff'),
  });

  const allMaterials: THREE.Material[] = [
    woodNatural,
    woodTrim,
    woodClampDark,
    woodClampInner,
    benchSurface,
    benchEdgeTrim,
    glassClear,
    glassWatch,
    porcelainIvory,
    porcelainBaseUnglazed,
    steelSpring,
    darkIron,
    brassAccent,
    wireGauzeCeramic,
    contactShadow,
    crystalBlue,
    crystalWhite,
    liquidBlue,
    liquidAmber,
    liquidTeal,
    alcoholLiquid,
    vaporMaterial,
  ];

  return {
    woodNatural,
    woodTrim,
    woodClampDark,
    woodClampInner,
    benchSurface,
    benchEdgeTrim,
    glassClear,
    glassWatch,
    porcelainIvory,
    porcelainBaseUnglazed,
    steelSpring,
    darkIron,
    brassAccent,
    wireGauzeCeramic,
    contactShadow,
    crystalBlue,
    crystalWhite,
    liquidBlue,
    liquidAmber,
    liquidTeal,
    alcoholLiquid,
    vaporMaterial,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
