import * as THREE from 'three';

export interface PlayClipOptions {
  fadeDuration?: number;
  loop?: THREE.AnimationActionLoopStyles;
  clampWhenFinished?: boolean;
  timeScale?: number;
}

export class AnimationManager {
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private currentClipName: string | null = null;
  private currentAction: THREE.AnimationAction | null = null;
  private readonly missingLogged = new Set<string>();

  constructor(root: THREE.Object3D, clips: THREE.AnimationClip[], private readonly ownerLabel: string) {
    this.mixer = new THREE.AnimationMixer(root);
    for (const clip of clips) {
      const action = this.mixer.clipAction(clip);
      this.actions.set(clip.name.toLowerCase(), action);
    }
  }

  hasClip(name: string): boolean {
    return this.actions.has(name.toLowerCase());
  }

  getAvailableClips(): string[] {
    return Array.from(this.actions.keys());
  }

  getCurrentClip(): string | null {
    return this.currentClipName;
  }

  play(name: string, options: PlayClipOptions = {}): void {
    const key = name.toLowerCase();
    if (this.currentClipName === key && this.currentAction?.isRunning()) {
      if (options.timeScale !== undefined) {
        this.currentAction.timeScale = options.timeScale;
      }
      return;
    }

    const nextAction = this.actions.get(key);
    if (!nextAction) {
      if (!this.missingLogged.has(key)) {
        this.missingLogged.add(key);
        console.warn(
          `AnimationManager (${this.ownerLabel}): Requested animation clip "${name}" is missing. Available: [${this.getAvailableClips().join(', ')}]`
        );
      }
      return;
    }

    const fade = options.fadeDuration ?? 0.16;
    const loopMode = options.loop ?? THREE.LoopRepeat;

    nextAction.reset();
    nextAction.setLoop(loopMode, loopMode === THREE.LoopOnce ? 1 : Infinity);
    nextAction.clampWhenFinished = options.clampWhenFinished ?? loopMode === THREE.LoopOnce;
    nextAction.timeScale = options.timeScale ?? 1.0;
    nextAction.enabled = true;
    nextAction.setEffectiveWeight(1);

    if (this.currentAction && this.currentAction !== nextAction) {
      nextAction.play();
      this.currentAction.crossFadeTo(nextAction, fade, false);
    } else {
      nextAction.fadeIn(fade).play();
    }

    this.currentAction = nextAction;
    this.currentClipName = key;
  }

  update(delta: number): void {
    this.mixer.update(delta);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.actions.clear();
    this.currentAction = null;
    this.currentClipName = null;
  }
}
