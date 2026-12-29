import * as THREE from 'three';

export interface CameraControllerOptions {
  camera: THREE.PerspectiveCamera;
  domElement: HTMLElement;
  onTap?: (clientX: number, clientY: number) => void;
  onHoverMove?: (clientX: number, clientY: number) => void;
  onHoverLeave?: () => void;
}

export class CameraController {
  private camera: THREE.PerspectiveCamera;
  private domElement: HTMLElement;
  private onTap?: (clientX: number, clientY: number) => void;
  private onHoverMove?: (clientX: number, clientY: number) => void;
  private onHoverLeave?: () => void;

  // Spherical orbit targets & current damped values
  private targetAzimuth = 0.36;
  private currentAzimuth = 0.36;
  private targetPolar = 1.02;
  private currentPolar = 1.02;
  private targetDistance = 31;
  private currentDistance = 31;

  private readonly defaultTarget = new THREE.Vector3(0, 1.5, 0);
  private targetLookAt = new THREE.Vector3(0, 1.5, 0);
  private currentLookAt = new THREE.Vector3(0, 1.5, 0);

  private readonly minDistance = 12;
  private readonly maxDistance = 54;
  private readonly minPolar = 0.42;
  private readonly maxPolar = 1.32;

  private isFocused = false;
  private reducedMotion = false;

  // Pointer & pinch tracking
  private activePointers = new Map<number, { x: number; y: number }>();
  private dragStartPos: { x: number; y: number } | null = null;
  private lastPointerPos: { x: number; y: number } | null = null;
  private lastPinchDist: number | null = null;
  private didDrag = false;

  constructor(options: CameraControllerOptions) {
    this.camera = options.camera;
    this.domElement = options.domElement;
    this.onTap = options.onTap;
    this.onHoverMove = options.onHoverMove;
    this.onHoverLeave = options.onHoverLeave;

    this.bindEvents();
    this.applyCameraTransform();
  }

  public setReducedMotion(reduced: boolean) {
    this.reducedMotion = reduced;
  }

  public zoomIn() {
    this.targetDistance = THREE.MathUtils.clamp(
      this.targetDistance * 0.78,
      this.minDistance,
      this.maxDistance
    );
  }

  public zoomOut() {
    this.targetDistance = THREE.MathUtils.clamp(
      this.targetDistance * 1.28,
      this.minDistance,
      this.maxDistance
    );
  }

  public focusOn(anchor: THREE.Vector3 | null) {
    if (anchor) {
      this.isFocused = true;
      this.targetLookAt.copy(anchor);
      this.targetDistance = 15.5;
      this.targetPolar = 1.08;
    } else {
      this.isFocused = false;
      this.targetLookAt.copy(this.defaultTarget);
      this.targetDistance = 31;
      this.targetPolar = 1.02;
    }

    if (this.reducedMotion) {
      this.currentLookAt.copy(this.targetLookAt);
      this.currentDistance = this.targetDistance;
      this.currentPolar = this.targetPolar;
      this.currentAzimuth = this.targetAzimuth;
      this.applyCameraTransform();
    }
  }

  public update(dt: number) {
    const smooth = this.reducedMotion ? 1 : 1 - Math.exp(-7.5 * Math.min(dt, 0.05));

    // Gentle auto-idle drift only when not dragging and not focused
    if (!this.reducedMotion && this.activePointers.size === 0 && !this.isFocused) {
      this.targetAzimuth += dt * 0.03;
    }

    this.currentAzimuth = THREE.MathUtils.lerp(
      this.currentAzimuth,
      this.targetAzimuth,
      smooth
    );
    this.currentPolar = THREE.MathUtils.lerp(
      this.currentPolar,
      this.targetPolar,
      smooth
    );
    this.currentDistance = THREE.MathUtils.lerp(
      this.currentDistance,
      this.targetDistance,
      smooth
    );
    this.currentLookAt.lerp(this.targetLookAt, smooth);

    this.applyCameraTransform();
  }

  private applyCameraTransform() {
    const sinPhi = Math.sin(this.currentPolar);
    const cosPhi = Math.cos(this.currentPolar);
    const sinTheta = Math.sin(this.currentAzimuth);
    const cosTheta = Math.cos(this.currentAzimuth);

    this.camera.position.set(
      this.currentLookAt.x + this.currentDistance * sinPhi * sinTheta,
      this.currentLookAt.y + this.currentDistance * cosPhi,
      this.currentLookAt.z + this.currentDistance * sinPhi * cosTheta
    );
    this.camera.lookAt(this.currentLookAt);
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.domElement.setPointerCapture) {
      try {
        this.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failures on synthetic events
      }
    }

    if (this.activePointers.size === 1) {
      this.dragStartPos = { x: e.clientX, y: e.clientY };
      this.lastPointerPos = { x: e.clientX, y: e.clientY };
      this.didDrag = false;
      this.lastPinchDist = null;
    } else if (this.activePointers.size === 2) {
      this.didDrag = true;
      this.lastPinchDist = this.getPinchDistance();
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 2) {
        const dist = this.getPinchDistance();
        if (this.lastPinchDist !== null && dist > 0) {
          const ratio = this.lastPinchDist / dist;
          this.targetDistance = THREE.MathUtils.clamp(
            this.targetDistance * ratio,
            this.minDistance,
            this.maxDistance
          );
        }
        this.lastPinchDist = dist;
        return;
      }

      if (this.activePointers.size === 1 && this.lastPointerPos && this.dragStartPos) {
        const dx = e.clientX - this.lastPointerPos.x;
        const dy = e.clientY - this.lastPointerPos.y;
        const totalDist = Math.hypot(
          e.clientX - this.dragStartPos.x,
          e.clientY - this.dragStartPos.y
        );
        if (totalDist > 6) {
          this.didDrag = true;
        }
        this.targetAzimuth -= dx * 0.0075;
        this.targetPolar = THREE.MathUtils.clamp(
          this.targetPolar - dy * 0.005,
          this.minPolar,
          this.maxPolar
        );
        this.lastPointerPos = { x: e.clientX, y: e.clientY };
      }
      return;
    }

    if (e.pointerType === 'mouse' && this.onHoverMove) {
      this.onHoverMove(e.clientX, e.clientY);
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    const wasSingle = this.activePointers.size === 1;
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDist = null;
    }
    if (wasSingle && !this.didDrag && this.onTap) {
      this.onTap(e.clientX, e.clientY);
    }
    if (this.activePointers.size === 0) {
      this.dragStartPos = null;
      this.lastPointerPos = null;
    }
  };

  private handlePointerCancel = (e: PointerEvent) => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size === 0) {
      this.dragStartPos = null;
      this.lastPointerPos = null;
      this.lastPinchDist = null;
    }
  };

  private handlePointerLeave = () => {
    if (this.onHoverLeave) {
      this.onHoverLeave();
    }
  };

  private handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    const factor = 1 + Math.sign(e.deltaY) * 0.12;
    this.targetDistance = THREE.MathUtils.clamp(
      this.targetDistance * factor,
      this.minDistance,
      this.maxDistance
    );
  };

  private getPinchDistance(): number {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private bindEvents() {
    this.domElement.style.touchAction = 'none';
    this.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.domElement.addEventListener('pointercancel', this.handlePointerCancel);
    this.domElement.addEventListener('pointerleave', this.handlePointerLeave);
    this.domElement.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  public dispose() {
    this.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.domElement.removeEventListener('pointercancel', this.handlePointerCancel);
    this.domElement.removeEventListener('pointerleave', this.handlePointerLeave);
    this.domElement.removeEventListener('wheel', this.handleWheel);
  }
}
