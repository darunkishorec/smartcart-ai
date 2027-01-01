import { Environment, Lightformer } from '@react-three/drei';

/**
 * Image-based lighting for the supermarket — generated locally by
 * drei's <Environment> from declarative light formers (no HDR download,
 * works offline). Gives metals, glass and laminates something real to
 * reflect, which is what separates flat PBR from convincing PBR.
 *
 * Single static bake (frames=1) — zero per-frame cost.
 */
export function EnvironmentRig() {
  return (
    <Environment resolution={256} frames={1}>
      {/* dark room shell so reflections stay neutral */}
      <color attach="background" args={['#2a2f36']} />
      {/* big warm overhead softbox — the fluorescent ceiling array */}
      <Lightformer
        form="rect"
        intensity={2.4}
        position={[0, 5, 0]}
        rotation-x={Math.PI / 2}
        scale={[14, 14, 1]}
        color="#fff3df"
      />
      {/* cool side fills — glass walls bounce sky light inward */}
      <Lightformer
        form="rect"
        intensity={0.9}
        position={[-10, 2.5, 0]}
        rotation-y={Math.PI / 2}
        scale={[16, 3, 1]}
        color="#dfe9f5"
      />
      <Lightformer
        form="rect"
        intensity={0.9}
        position={[10, 2.5, 0]}
        rotation-y={-Math.PI / 2}
        scale={[16, 3, 1]}
        color="#dfe9f5"
      />
      {/* warm front fill for the checkout/entrance end */}
      <Lightformer
        form="rect"
        intensity={0.7}
        position={[0, 2.2, -10]}
        rotation-y={0}
        scale={[14, 2.5, 1]}
        color="#f5ead8"
      />
      {/* dim floor bounce */}
      <Lightformer
        form="rect"
        intensity={0.35}
        position={[0, -4, 0]}
        rotation-x={-Math.PI / 2}
        scale={[14, 14, 1]}
        color="#cfc8ba"
      />
    </Environment>
  );
}
