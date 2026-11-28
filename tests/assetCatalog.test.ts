import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ASSET_CATALOG, getRequiredOfflineAssetPaths } from '../src/assets/AssetCatalog';

describe('AssetCatalog & Local GLB Assets', () => {
  it('verifies every catalog GLB asset exists in public/ with valid glTF magic header', () => {
    for (const entry of ASSET_CATALOG) {
      const filePath = path.resolve(process.cwd(), 'public', entry.path.replace(/^\//, ''));
      expect(fs.existsSync(filePath), `Missing asset file: ${filePath}`).toBe(true);
      if (entry.format === 'GLB') {
        const buf = fs.readFileSync(filePath);
        expect(buf.length).toBeGreaterThan(64);
        // "glTF" magic header 0x46546C67
        expect(buf.readUInt32LE(0)).toBe(0x46546c67);
        expect(buf.readUInt32LE(4)).toBe(2);
      }
    }
  });

  it('includes all 6 required explorer animation clips and 4 animal species', () => {
    const explorer = ASSET_CATALOG.find((a) => a.id === 'explorer');
    expect(explorer?.animationClips).toEqual(['Idle', 'Walk', 'Run', 'Jump', 'Fall', 'Land']);

    const animals = ASSET_CATALOG.filter((a) => a.category === 'animal').map((a) => a.id);
    expect(animals).toEqual(['deer', 'rabbit', 'fox', 'bird']);
    expect(getRequiredOfflineAssetPaths().length).toBe(ASSET_CATALOG.length);
  });
});
