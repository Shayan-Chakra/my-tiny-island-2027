import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { isWebGLAvailable } from './IslandScene';
import { createAvatar, AvatarHandle } from './characters/avatarBuilder';
import { AvatarSvg } from './fallbacks/AvatarSvg';
import { AvatarConfig } from './types';

export interface AvatarPreviewProps {
  avatar: AvatarConfig;
  size?: number;
  waving?: boolean;
  forceFallback?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Lightweight Three.js 3D Avatar preview canvas (used when WebGL is available).
 * Supports pointer-drag rotation and wave animation triggers.
 */
export const AvatarPreviewCanvas: React.FC<AvatarPreviewProps> = ({
  avatar,
  size = 180,
  waving = false,
  className,
  style,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const avatarHandleRef = useRef<AvatarHandle | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !isWebGLAvailable()) {
      setFailed(true);
      return;
    }

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;
    let disposed = false;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(size, size);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 40);
      camera.position.set(0, 1.05, 3.35);
      camera.lookAt(0, 0.8, 0);

      const hemi = new THREE.HemisphereLight('#ffffff', '#43557a', 1.15);
      scene.add(hemi);
      const key = new THREE.DirectionalLight('#fff4df', 1.3);
      key.position.set(2.2, 3.5, 2.8);
      scene.add(key);

      // Subtle diorama disc pedestal
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.72, 0.12, 24),
        new THREE.MeshStandardMaterial({ color: '#8ac774', roughness: 0.85 })
      );
      disc.position.y = -0.06;
      scene.add(disc);

      const av = createAvatar(avatar);
      avatarHandleRef.current = av;
      scene.add(av.group);

      let dragging = false;
      let lastX = 0;
      let rotY = 0.25;

      const onDown = (e: PointerEvent) => {
        dragging = true;
        lastX = e.clientX;
      };
      const onMove = (e: PointerEvent) => {
        if (!dragging) return;
        rotY += (e.clientX - lastX) * 0.015;
        lastX = e.clientX;
      };
      const onUp = () => {
        dragging = false;
      };

      renderer.domElement.style.cursor = 'grab';
      renderer.domElement.addEventListener('pointerdown', onDown);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);

      const clock = new THREE.Clock();
      let elapsed = 0;

      const tick = () => {
        if (disposed || !renderer) return;
        rafId = requestAnimationFrame(tick);
        const dt = Math.min(clock.getDelta(), 0.05);
        elapsed += dt;

        if (!dragging) {
          rotY += dt * 0.35;
        }
        av.group.rotation.y = rotY;
        av.updateAnimation(dt, elapsed, false);
        renderer.render(scene, camera);
      };
      tick();

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        renderer?.domElement.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        scene.traverse((obj) => {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
          else m.material?.dispose();
        });
        renderer?.dispose();
        if (renderer && renderer.domElement.parentNode === el) {
          el.removeChild(renderer.domElement);
        }
      };
    } catch {
      setFailed(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);

  useEffect(() => {
    avatarHandleRef.current?.updateConfig(avatar);
  }, [avatar]);

  useEffect(() => {
    if (waving) {
      avatarHandleRef.current?.wave(false);
    }
  }, [waving]);

  if (failed) {
    return <AvatarSvg avatar={avatar} size={size} waving={waving} className={className} style={style} />;
  }

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ width: size, height: size, ...style }}
    />
  );
};

/**
 * Automatic 3D + 2D SVG fallback avatar preview for Onboarding & My Island.
 */
export const AvatarPreview: React.FC<AvatarPreviewProps> = ({
  avatar,
  size = 180,
  waving = false,
  forceFallback = false,
  className,
  style,
}) => {
  const canUse3D = !forceFallback && isWebGLAvailable();

  if (!canUse3D) {
    return (
      <AvatarSvg
        avatar={avatar}
        size={size}
        waving={waving}
        className={className}
        style={style}
      />
    );
  }

  return (
    <AvatarPreviewCanvas
      avatar={avatar}
      size={size}
      waving={waving}
      className={className}
      style={style}
    />
  );
};
