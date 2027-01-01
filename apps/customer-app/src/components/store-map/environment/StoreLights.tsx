/**
 * Shared lighting rig for both supermarket viewports.
 *
 * - One shadow-casting directional "skylight" key light. Its ortho
 *   shadow frustum is fitted to the store bounds (square, ~2.7 cm/texel
 *   at 2048²) instead of the old oversized asymmetric box.
 * - A weak cool directional fill from the opposite side (no shadow) so
 *   shadowed faces don't go dead black.
 * - Ambient/hemisphere kept low — the Environment IBL (Phase 03) now
 *   supplies most of the ambient response.
 */
export function StoreLights({ width, depth }: { width: number; depth: number }) {
  const half = Math.max(width, depth) / 2 + 8;
  return (
    <>
      <ambientLight intensity={0.4} />
      <hemisphereLight args={['#ffffff', '#e6ded0', 0.45]} />
      <directionalLight
        position={[width * 0.55, depth * 1.35, depth * 0.8]}
        intensity={1.15}
        color="#fff2df"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-half}
        shadow-camera-right={half}
        shadow-camera-top={half}
        shadow-camera-bottom={-half}
        shadow-camera-near={10}
        shadow-camera-far={depth * 4}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      {/* cool bounce fill — no shadow cost */}
      <directionalLight
        position={[-width * 0.4, depth * 0.7, -depth * 0.5]}
        intensity={0.22}
        color="#dfe9ff"
      />
    </>
  );
}
