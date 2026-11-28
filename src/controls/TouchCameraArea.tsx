import React, { useRef } from 'react';

interface TouchCameraAreaProps {
  onRotate: (dx: number, dy: number) => void;
  onFirstInteract?: () => void;
}

export const TouchCameraArea: React.FC<TouchCameraAreaProps> = ({
  onRotate,
  onFirstInteract,
}) => {
  const activePointerId = useRef<number | null>(null);
  const lastPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    onFirstInteract?.();
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    lastPos.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastPos.current.x;
    const dy = e.clientY - lastPos.current.y;
    lastPos.current = { x: e.clientX, y: e.clientY };
    if (dx !== 0 || dy !== 0) {
      onRotate(dx, dy);
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    activePointerId.current = null;
  };

  return (
    <div
      aria-label="Camera Rotation Area"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      className="absolute inset-y-0 right-0 w-[62%] touch-none"
    />
  );
};
