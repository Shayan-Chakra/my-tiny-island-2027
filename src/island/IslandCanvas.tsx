import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { IslandScene, isWebGLAvailable } from './IslandScene';
import { StaticIslandFallback } from './fallbacks/StaticIslandFallback';
import {
  IslandCanvasProps,
  IslandHoverInfo,
  IslandSceneHandle,
} from './types';

export const IslandCanvas = forwardRef<IslandSceneHandle, IslandCanvasProps>(
  function IslandCanvas(
    {
      state,
      className,
      style,
      focusedBuilding,
      forceFallback = false,
      showBuiltInTooltip = true,
      callbacks,
      onBuildingClick,
      onAvatarClick,
      onPetClick,
      onChestClick,
      onFriendClick,
      onHoverChange,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const sceneRef = useRef<IslandScene | null>(null);
    const [webglFailed, setWebglFailed] = useState<boolean>(
      () => forceFallback || !isWebGLAvailable()
    );
    const [hoverInfo, setHoverInfo] = useState<IslandHoverInfo | null>(null);

    // Keep latest callbacks in a ref to avoid recreating the WebGLRenderer on render
    const callbacksRef = useRef({
      callbacks,
      onBuildingClick,
      onAvatarClick,
      onPetClick,
      onChestClick,
      onFriendClick,
      onHoverChange,
    });
    callbacksRef.current = {
      callbacks,
      onBuildingClick,
      onAvatarClick,
      onPetClick,
      onChestClick,
      onFriendClick,
      onHoverChange,
    };

    useImperativeHandle(
      ref,
      (): IslandSceneHandle => ({
        dispose: () => sceneRef.current?.dispose(),
        updateState: (next) => sceneRef.current?.updateState(next),
        focusBuilding: (id) => sceneRef.current?.focusBuilding(id),
        triggerBurst: (target, count) =>
          sceneRef.current?.triggerBurst(target, count),
        waveAvatar: (cheer) => sceneRef.current?.waveAvatar(cheer),
        hopPet: () => sceneRef.current?.hopPet(),
        zoomIn: () => sceneRef.current?.zoomIn(),
        zoomOut: () => sceneRef.current?.zoomOut(),
        previewDayProgress: (p) => sceneRef.current?.previewDayProgress(p),
        captureSnapshot: () => sceneRef.current?.captureSnapshot() ?? null,
      }),
      []
    );

    useEffect(() => {
      if (forceFallback) {
        setWebglFailed(true);
        return;
      }
      if (!isWebGLAvailable()) {
        setWebglFailed(true);
        return;
      }

      const el = containerRef.current;
      if (!el) return;

      try {
        const scene = new IslandScene(el, state, {
          onHover: (info) => {
            setHoverInfo(info);
            callbacksRef.current.callbacks?.onHover?.(info);
            callbacksRef.current.onHoverChange?.(info);
          },
          onClick: (evt) => {
            callbacksRef.current.callbacks?.onClick?.(evt);
          },
          onBuildingClick: (id, unlocked) => {
            callbacksRef.current.callbacks?.onBuildingClick?.(id, unlocked);
            callbacksRef.current.onBuildingClick?.(id, unlocked);
          },
          onAvatarClick: () => {
            callbacksRef.current.callbacks?.onAvatarClick?.();
            callbacksRef.current.onAvatarClick?.();
          },
          onPetClick: () => {
            callbacksRef.current.callbacks?.onPetClick?.();
            callbacksRef.current.onPetClick?.();
          },
          onChestClick: () => {
            callbacksRef.current.callbacks?.onChestClick?.();
            callbacksRef.current.onChestClick?.();
          },
          onFriendClick: (fid) => {
            callbacksRef.current.callbacks?.onFriendClick?.(fid);
            callbacksRef.current.onFriendClick?.(fid);
          },
          onReady: () => {
            callbacksRef.current.callbacks?.onReady?.();
          },
          onContextLost: () => {
            setWebglFailed(true);
            callbacksRef.current.callbacks?.onContextLost?.();
          },
        });
        sceneRef.current = scene;
      } catch {
        setWebglFailed(true);
      }

      return () => {
        sceneRef.current?.dispose();
        sceneRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [forceFallback]);

    useEffect(() => {
      sceneRef.current?.updateState(state);
    }, [state]);

    useEffect(() => {
      if (focusedBuilding !== undefined) {
        sceneRef.current?.focusBuilding(focusedBuilding);
      }
    }, [focusedBuilding]);

    if (webglFailed) {
      return (
        <StaticIslandFallback
          state={state}
          className={className}
          style={style}
          callbacks={callbacks}
          onBuildingClick={onBuildingClick}
          onAvatarClick={onAvatarClick}
          onPetClick={onPetClick}
          onChestClick={onChestClick}
          onFriendClick={onFriendClick}
          onHoverChange={onHoverChange}
        />
      );
    }

    return (
      <div
        className={className}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          ...style,
        }}
      >
        <div
          ref={containerRef}
          style={{ width: '100%', height: '100%' }}
        />

        {showBuiltInTooltip && hoverInfo && (
          <div
            role="tooltip"
            style={{
              position: 'absolute',
              left: hoverInfo.screenX + 12,
              top: Math.max(8, hoverInfo.screenY - 32),
              padding: '6px 10px',
              borderRadius: 10,
              background: 'rgba(11, 18, 32, 0.86)',
              color: '#eef3fb',
              fontSize: 12,
              lineHeight: 1.3,
              pointerEvents: 'none',
              boxShadow: '0 6px 18px rgba(0,0,0,0.32)',
              whiteSpace: 'nowrap',
              zIndex: 10,
            }}
          >
            <div style={{ fontWeight: 700 }}>{hoverInfo.label}</div>
            {hoverInfo.subtitle && (
              <div style={{ fontSize: 11, opacity: 0.8 }}>{hoverInfo.subtitle}</div>
            )}
          </div>
        )}
      </div>
    );
  }
);

export default IslandCanvas;
