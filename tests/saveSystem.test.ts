import { describe, expect, it } from 'vitest';
import {
  createDefaultSaveData,
  CURRENT_SAVE_SCHEMA_VERSION,
  sanitizeSettings,
  validateAndSanitizeSave,
} from '../src/storage/SaveSystem';

describe('SaveSystem validation & corruption recovery', () => {
  it('creates valid default save data', () => {
    const save = createDefaultSaveData();
    expect(save.schemaVersion).toBe(CURRENT_SAVE_SCHEMA_VERSION);
    expect(save.discoveredRegions).toContain('coastal');
    expect(validateAndSanitizeSave(save)).not.toBeNull();
  });

  it('rejects corrupted or out-of-bounds save payloads safely', () => {
    expect(validateAndSanitizeSave(null)).toBeNull();
    expect(validateAndSanitizeSave({ schemaVersion: 999 })).toBeNull();
    expect(
      validateAndSanitizeSave({
        schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
        player: { position: { x: NaN, y: 2, z: 0 }, rotationY: 0, cameraYaw: 0, cameraPitch: 0 },
      })
    ).toBeNull();
    expect(
      validateAndSanitizeSave({
        schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
        player: { position: { x: 99999, y: 2, z: 0 }, rotationY: 0, cameraYaw: 0, cameraPitch: 0 },
      })
    ).toBeNull();
  });

  it('clamps settings into safe ranges', () => {
    const clean = sanitizeSettings({
      cameraSensitivity: 99,
      graphicsQuality: 'ultra-invalid',
      audioVolume: -5,
    });
    expect(clean.cameraSensitivity).toBe(2.0);
    expect(clean.graphicsQuality).toBe('medium');
    expect(clean.audioVolume).toBe(0);
  });
});
