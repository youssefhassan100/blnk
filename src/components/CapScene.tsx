'use client';

import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, useTexture } from '@react-three/drei';
import * as THREE from 'three';

interface Props {
  color?: string;
  /** Optional artwork printed on the front panel (PNG with transparency works best). */
  textureUrl?: string | null;
  /** hero: reacts to scroll + cursor. product: idle spin + cursor. */
  mode?: 'hero' | 'product';
  /** Pause rendering when the canvas is off screen. */
  active?: boolean;
}

/**
 * Greyscale twill weave + six panel seams, painted once. It is multiplied by the variant colour,
 * so one texture serves every colourway and doubles as the bump map that gives the cloth its grain.
 */
function makeFabricMap(seams: boolean) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#d6d6d6';
  g.fillRect(0, 0, size, size);
  g.strokeStyle = 'rgba(0,0,0,0.11)';
  for (let i = -size; i < size * 2; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + size, size); g.stroke(); }

  const px = g.getImageData(0, 0, size, size);
  for (let i = 0; i < px.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 24;
    px.data[i] += n; px.data[i + 1] += n; px.data[i + 2] += n;
  }
  g.putImageData(px, 0, 0);

  if (seams) {
    g.fillStyle = 'rgba(0,0,0,0.42)';
    for (let k = 0; k < 6; k++) g.fillRect((k * size) / 6 - 1, 0, 2, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** A 404 or CORS failure on the artwork must not take the whole canvas down. */
class Quiet extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.warn('[CapScene] texture failed to load', e); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** Front-panel artwork: a thin patch of the dome's own sphere, so the image follows the curvature. */
function FrontArt({ url }: { url: string }) {
  const gl = useThree((s) => s.gl);
  const map = useTexture(url);
  useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = gl.capabilities.getMaxAnisotropy();
    map.needsUpdate = true;
  }, [map, gl]);

  return (
    <mesh scale={[1.006, 0.88 * 1.006, 1.08 * 1.006]} position={[0, -0.1, 0]} renderOrder={2}>
      <sphereGeometry args={[1, 48, 32, Math.PI / 2 - 0.5, 1.0, 0.55, 0.8]} />
      <meshStandardMaterial map={map} transparent roughness={0.85} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

function CapMesh({ color, textureUrl, mode }: { color: string; textureUrl: string | null; mode: 'hero' | 'product' }) {
  const group = useRef<THREE.Group>(null);
  const dome = useRef<THREE.MeshStandardMaterial>(null);
  const visor = useRef<THREE.MeshStandardMaterial>(null);
  const scroll = useRef(0);

  const target = useMemo(() => new THREE.Color(color), [color]);
  const domeMap = useMemo(() => makeFabricMap(true), []);
  const visorMap = useMemo(() => { const t = makeFabricMap(false); t.repeat.set(2, 2); return t; }, []);

  useEffect(() => () => { domeMap.dispose(); visorMap.dispose(); }, [domeMap, visorMap]);
  useEffect(() => {
    const onScroll = () => { scroll.current = Math.min(window.scrollY / window.innerHeight, 1.5); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useFrame(({ pointer, clock }, dt) => {
    const g = group.current;
    if (!g) return;
    const hero = mode === 'hero';
    const px = THREE.MathUtils.clamp(pointer.x, -1, 1);   // pointer is tracked on <body>, so it can overshoot the canvas
    const py = THREE.MathUtils.clamp(pointer.y, -1, 1);
    const t = clock.elapsedTime;

    const ry = hero ? px * 0.55 + scroll.current * Math.PI * 1.1 - 0.5 : px * 0.7 + t * 0.3 - 0.4;
    const rx = hero ? 0.18 - py * 0.22 - scroll.current * 0.25 : 0.12 - py * 0.25;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, ry, 3.2, dt);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, rx, 3.2, dt);
    g.position.y = THREE.MathUtils.damp(g.position.y, hero ? -scroll.current * 0.35 : Math.sin(t * 0.8) * 0.04, 3, dt);

    // Colourway changes ease in instead of snapping.
    const k = 1 - Math.exp(-7 * dt);
    dome.current?.color.lerp(target, k);
    visor.current?.color.lerp(target, k);
  });

  return (
    <group ref={group} scale={mode === 'hero' ? 1.25 : 1.4}>
      <mesh scale={[1, 0.88, 1.08]} position={[0, -0.1, 0]}>
        <sphereGeometry args={[1, 64, 40, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial ref={dome} color={color} map={domeMap} bumpMap={domeMap} bumpScale={1} roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -0.1, 0.1]} rotation={[-Math.PI / 2 + 0.12, 0, 0]}>
        <circleGeometry args={[1.32, 48, -Math.PI / 2 - 0.85, 1.7]} />
        <meshStandardMaterial ref={visor} color={color} map={visorMap} bumpMap={visorMap} bumpScale={1} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.78, 0]}>
        <sphereGeometry args={[0.06, 16, 12]} />
        <meshStandardMaterial color={color} roughness={0.9} />
      </mesh>
      {textureUrl && (
        <Quiet>
          <Suspense fallback={null}><FrontArt url={textureUrl} /></Suspense>
        </Quiet>
      )}
    </group>
  );
}

export default function CapScene({ color = '#3b3e3b', textureUrl = null, mode = 'hero', active = true }: Props) {
  return (
    <Canvas
      dpr={[1, 2]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [0, 0.4, 4.2], fov: 38 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      eventSource={typeof document !== 'undefined' ? document.body : undefined}
      eventPrefix="client"
    >
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 4, 3]} intensity={1.4} />
      {/* Studio lighting built from light cards: no HDR download, brass rim from the left. */}
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.4} position={[0, 4, 3]} scale={[9, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#b89b5e" position={[-5, 1, -2]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[5, 0, 2]} rotation-y={-Math.PI / 2} scale={[5, 3, 1]} />
      </Environment>
      <CapMesh color={color} textureUrl={textureUrl} mode={mode} />
      <ContactShadows position={[0, -1.15, 0]} opacity={0.5} scale={7} blur={2.6} far={3} />
    </Canvas>
  );
}
