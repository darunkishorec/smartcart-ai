import * as THREE from 'three';
import { melamineTexture, brushedMetalTexture, plasticTexture } from './textures';

/**
 * Shared PBR materials for the supermarket environment.
 * Module-level singletons — one material instance reused by every mesh
 * that needs it (fewer program switches, less GPU memory).
 *
 * Physically-based roughness/metalness per surface class:
 *  - painted drywall / laminate : low-ish metalness, mid roughness
 *  - powder-coated steel        : metalness .6–.8, low roughness
 *  - brushed stainless          : metalness .9, low roughness + streak map
 *  - polymer / rubber           : metalness 0, high roughness
 *  - glass                      : low roughness, low opacity, high env response
 */
const std = (
  color: string,
  roughness = 0.7,
  metalness = 0,
  opts: Partial<THREE.MeshStandardMaterialParameters> = {},
) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...opts });

const MELAMINE = melamineTexture();
const BRUSHED = brushedMetalTexture();
const PLASTIC = plasticTexture();

export const MATS = {
  // shelving — powder-coated steel frame, melamine boards
  shelfFrame: std('#a9b4c6', 0.38, 0.65, { roughnessMap: BRUSHED, envMapIntensity: 0.9 }),
  shelfBoard: std('#efe9dc', 0.62, 0.02, { map: MELAMINE, envMapIntensity: 0.5 }),
  shelfLip: std('#d8d1bf', 0.66, 0.02, { map: MELAMINE, envMapIntensity: 0.45 }),
  kickPlate: std('#33415c', 0.92, 0.1, { roughnessMap: PLASTIC, envMapIntensity: 0.3 }),
  priceRail: std('#f2f4f7', 0.45, 0.05, { envMapIntensity: 0.6 }),
  priceStripe: std('#2563eb', 0.4, 0.1, { envMapIntensity: 0.5 }),
  divider: std('#c3ccd8', 0.5, 0.4, { roughnessMap: BRUSHED, envMapIntensity: 0.7 }),
  canopy: std('#e4ddcc', 0.7, 0.02, { map: MELAMINE, envMapIntensity: 0.4 }),
  // refrigerated cases — stainless frame, real glass
  fridgeFrame: std('#8b98a9', 0.3, 0.85, { roughnessMap: BRUSHED, envMapIntensity: 1.1 }),
  fridgeGlass: std('#cfe2f0', 0.05, 0.15, {
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.6,
  }),
  fridgeGlow: std('#e8f6ff', 0.4, 0, {
    emissive: '#dff2ff',
    emissiveIntensity: 0.9,
  }),
  // checkout — laminate body, rubber belt, stainless rollers
  checkoutBody: std('#f6f8fb', 0.32, 0.03, { map: MELAMINE, envMapIntensity: 0.7 }),
  checkoutKick: std('#3a4557', 0.9, 0.15, { roughnessMap: PLASTIC, envMapIntensity: 0.3 }),
  checkoutTop: std('#e8edf3', 0.38, 0.05, { envMapIntensity: 0.7 }),
  belt: std('#20293a', 1.0, 0.0, { roughnessMap: PLASTIC, envMapIntensity: 0.1 }),
  metal: std('#9aa7b8', 0.32, 0.85, { roughnessMap: BRUSHED, envMapIntensity: 1.0 }),
  roller: std('#5d6a7d', 0.28, 0.9, { roughnessMap: BRUSHED, envMapIntensity: 1.1 }),
  screenBezel: std('#111827', 0.35, 0.3, { envMapIntensity: 0.8 }),
  screenGlow: std('#0b1220', 0.25, 0, {
    emissive: '#2563eb',
    emissiveIntensity: 0.55,
  }),
  // emissive accents — status strips, lane lights, wayfinding glow
  checkoutStrip: std('#052e16', 0.4, 0, { emissive: '#22c55e', emissiveIntensity: 1.4 }),
  laneLight: std('#e0f2fe', 0.3, 0, { emissive: '#7dd3fc', emissiveIntensity: 1.6 }),
  exitStrip: std('#451a03', 0.4, 0, { emissive: '#f59e0b', emissiveIntensity: 1.3 }),
  entrancePanel: std('#1e3a8a', 0.4, 0, { emissive: '#3b82f6', emissiveIntensity: 0.5 }),
  turnstileLight: std('#052e16', 0.4, 0, { emissive: '#4ade80', emissiveIntensity: 1.5 }),
  bladeFace: new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.5,
    emissive: '#ffffff',
    emissiveIntensity: 0.12,
  }),
  // architecture — painted surfaces
  ceiling: std('#eef1f4', 0.92, 0.0, { envMapIntensity: 0.25 }),
  beam: std('#dbe0e7', 0.85, 0.0, { envMapIntensity: 0.3 }),
  fixtureHousing: std('#d3dae2', 0.6, 0.3, { envMapIntensity: 0.6 }),
  fixtureLens: std('#ffffff', 0.5, 0, {
    emissive: '#fff3da',
    emissiveIntensity: 0.85,
  }),
  skirting: std('#c9c2b2', 0.7, 0.02, { envMapIntensity: 0.35 }),
  // gates & decor
  gateBlue: std('#2563eb', 0.4, 0.25, { envMapIntensity: 0.7 }),
  gateBlueDark: std('#1e3a8a', 0.42, 0.25, { envMapIntensity: 0.7 }),
  gateAmber: std('#f59e0b', 0.4, 0.25, { envMapIntensity: 0.7 }),
  gateAmberDark: std('#b45309', 0.42, 0.25, { envMapIntensity: 0.7 }),
  basketWire: std('#9aa7b8', 0.4, 0.8, { roughnessMap: BRUSHED, envMapIntensity: 1.0 }),
  basketWire2: std('#7d8ca0', 0.4, 0.8, { roughnessMap: BRUSHED, envMapIntensity: 1.0 }),
  promoBody: std('#f8fafc', 0.38, 0.03, { map: MELAMINE, envMapIntensity: 0.6 }),
  trunk: std('#7a5c3e', 0.85, 0.0),
  foliage: std('#3f9142', 0.7, 0.0, { flatShading: true, envMapIntensity: 0.3 }),
  foliage2: std('#2f7a33', 0.7, 0.0, { flatShading: true, envMapIntensity: 0.3 }),
  pot: std('#8a6f4d', 0.8, 0.05, { envMapIntensity: 0.3 }),
} as const;
