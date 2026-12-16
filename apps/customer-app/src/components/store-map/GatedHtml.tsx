import { useRef, useState, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Distance-gated drei <Html> label. The DOM node is only mounted while the
 * camera is within range, so far-side labels don't cost per-frame transform
 * updates or DOM layout. Hysteresis (showWithin < hideBeyond) prevents
 * flicker at the boundary.
 */
interface GatedHtmlProps {
  /** World-space point used for the distance check. */
  anchor: [number, number, number];
  /** Mount the label only while camera distance is below this (meters). */
  hideBeyond?: number;
  /** Re-show once the camera comes back within this (meters). */
  showWithin?: number;
  position?: [number, number, number];
  center?: boolean;
  distanceFactor?: number;
  zIndexRange?: [number, number];
  style?: React.CSSProperties;
  children: ReactNode;
}

const _v = new THREE.Vector3();

export function GatedHtml({
  anchor,
  hideBeyond = 130,
  showWithin = 115,
  children,
  ...htmlProps
}: GatedHtmlProps) {
  const camera = useThree((s) => s.camera);
  const [visible, setVisible] = useState(true);
  const anchorRef = useRef(anchor);
  anchorRef.current = anchor;

  useFrame(() => {
    const d = camera.position.distanceTo(_v.set(...anchorRef.current));
    const next = visible ? d < hideBeyond : d < showWithin;
    if (next !== visible) setVisible(next);
  });

  if (!visible) return null;
  return <Html {...htmlProps}>{children}</Html>;
}
