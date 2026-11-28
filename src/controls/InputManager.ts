export interface InputSnapshot {
  moveX: number;
  moveY: number;
  cameraDeltaX: number;
  cameraDeltaY: number;
  jumpPressed: boolean;
}

export class InputManager {
  private touchMoveX = 0;
  private touchMoveY = 0;
  private cameraDeltaX = 0;
  private cameraDeltaY = 0;
  private jumpQueued = false;
  private readonly activeKeys = new Set<string>();

  private readonly onKeyDown = (e: KeyboardEvent) => {
    this.activeKeys.add(e.code);
    if (e.code === 'Space') {
      this.jumpQueued = true;
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.activeKeys.delete(e.code);
  };

  attachKeyboard(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  detachKeyboard(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.activeKeys.clear();
  }

  setJoystickVector(x: number, y: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  addCameraDragDelta(dx: number, dy: number): void {
    this.cameraDeltaX += dx;
    this.cameraDeltaY += dy;
  }

  triggerJump(): void {
    this.jumpQueued = true;
  }

  resetAll(): void {
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.cameraDeltaX = 0;
    this.cameraDeltaY = 0;
    this.jumpQueued = false;
    this.activeKeys.clear();
  }

  consumeSnapshot(): InputSnapshot {
    let kx = 0;
    let ky = 0;
    if (this.activeKeys.has('KeyA') || this.activeKeys.has('ArrowLeft')) kx -= 1;
    if (this.activeKeys.has('KeyD') || this.activeKeys.has('ArrowRight')) kx += 1;
    if (this.activeKeys.has('KeyW') || this.activeKeys.has('ArrowUp')) ky += 1;
    if (this.activeKeys.has('KeyS') || this.activeKeys.has('ArrowDown')) ky -= 1;

    if (kx !== 0 && ky !== 0) {
      const inv = 1 / Math.SQRT2;
      kx *= inv;
      ky *= inv;
    }

    const useTouch = Math.hypot(this.touchMoveX, this.touchMoveY) > 0.01;
    const moveX = useTouch ? this.touchMoveX : kx;
    const moveY = useTouch ? this.touchMoveY : ky;

    const snap: InputSnapshot = {
      moveX,
      moveY,
      cameraDeltaX: this.cameraDeltaX,
      cameraDeltaY: this.cameraDeltaY,
      jumpPressed: this.jumpQueued,
    };

    this.cameraDeltaX = 0;
    this.cameraDeltaY = 0;
    this.jumpQueued = false;
    return snap;
  }
}
