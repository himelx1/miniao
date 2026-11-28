import React, { useRef, useState } from 'react';

interface VirtualJoystickProps {
  onChange: (x: number, y: number) => void;
  deadZone?: number;
}

const OUTER_RADIUS = 58;
const KNOB_MAX_TRAVEL = 40;

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  onChange,
  deadZone = 0.12,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const updateFromClientPos = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;

    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, KNOB_MAX_TRAVEL);
    const angle = Math.atan2(dy, dx);

    const kx = Math.cos(angle) * clampedDist;
    const ky = Math.sin(angle) * clampedDist;
    setKnobOffset({ x: kx, y: ky });

    const normMag = clampedDist / KNOB_MAX_TRAVEL;
    if (normMag < deadZone) {
      onChange(0, 0);
      return;
    }

    const rescaled = (normMag - deadZone) / (1 - deadZone);
    const outX = Math.cos(angle) * rescaled;
    // Screen Y down is negative forward movement
    const outY = -Math.sin(angle) * rescaled;
    onChange(outX, outY);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onChange(0, 0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActive(true);
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resetStick();
  };

  return (
    <div
      ref={containerRef}
      role="slider"
      aria-label="Movement Joystick"
      aria-valuetext="Move"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      style={{ width: OUTER_RADIUS * 2, height: OUTER_RADIUS * 2 }}
      className={`relative flex items-center justify-center rounded-full border-2 transition-colors touch-none ${
        active
          ? 'border-amber-300/80 bg-slate-950/60'
          : 'border-white/30 bg-slate-950/40'
      }`}
    >
      <div className="pointer-events-none h-20 w-20 rounded-full border border-white/15" />
      <div
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className={`pointer-events-none absolute h-13 w-13 rounded-full border-2 shadow-lg transition-colors ${
          active
            ? 'border-amber-200 bg-amber-400'
            : 'border-white/80 bg-white/85'
        }`}
      />
    </div>
  );
};
