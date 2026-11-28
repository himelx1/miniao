/**
 * Deterministic glTF 2.0 binary (.glb) asset generator for Wild Island v0.1.
 * Generates stylized, colorful cartoon 3D models with PBR materials,
 * skeletal rigs, and keyframe AnimationClips into public/assets/.
 *
 * All generated assets are original CC0-1.0 assets built specifically for Wild Island.
 */

import fs from 'node:fs';
import path from 'node:path';

type Vec3 = [number, number, number];
type Quat = [number, number, number, number];

interface GeometryData {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
  joints?: number[];
  weights?: number[];
}

interface MaterialDef {
  name: string;
  baseColorFactor: [number, number, number, number];
  roughnessFactor: number;
  metallicFactor: number;
}

interface PrimitiveDef {
  geometry: GeometryData;
  materialIndex: number;
}

interface JointDef {
  name: string;
  parent: number; // -1 for root joint
  translation: Vec3; // local offset relative to parent
}

interface AnimChannelDef {
  jointIndex: number;
  path: 'translation' | 'rotation' | 'scale';
  times: number[];
  values: number[]; // flat array (3 per keyframe for T/S, 4 per keyframe for R)
}

interface AnimClipDef {
  name: string;
  channels: AnimChannelDef[];
}

interface ModelSpec {
  outPath: string;
  name: string;
  materials: MaterialDef[];
  primitives: PrimitiveDef[];
  joints?: JointDef[];
  animations?: AnimClipDef[];
}

function eulerToQuat(rx: number, ry: number, rz: number): Quat {
  const cx = Math.cos(rx * 0.5);
  const sx = Math.sin(rx * 0.5);
  const cy = Math.cos(ry * 0.5);
  const sy = Math.sin(ry * 0.5);
  const cz = Math.cos(rz * 0.5);
  const sz = Math.sin(rz * 0.5);
  return [
    sx * cy * cz + cx * sy * sz,
    cx * sy * cz - sx * cy * sz,
    cx * cy * sz + sx * sy * cz,
    cx * cy * cz - sx * sy * sz,
  ];
}

function createEmptyGeo(): GeometryData {
  return {
    positions: [],
    normals: [],
    uvs: [],
    indices: [],
    joints: [],
    weights: [],
  };
}

function appendGeo(
  target: GeometryData,
  src: GeometryData,
  jointIndex = 0,
  jointIndex2 = 0,
  weight1 = 1
): void {
  const baseVertex = target.positions.length / 3;
  for (let i = 0; i < src.positions.length; i++) {
    target.positions.push(src.positions[i]);
    target.normals.push(src.normals[i]);
  }
  for (let i = 0; i < src.uvs.length; i++) {
    target.uvs.push(src.uvs[i]);
  }
  for (let i = 0; i < src.indices.length; i++) {
    target.indices.push(baseVertex + src.indices[i]);
  }
  const vertCount = src.positions.length / 3;
  if (target.joints && target.weights) {
    for (let v = 0; v < vertCount; v++) {
      target.joints.push(jointIndex, jointIndex2, 0, 0);
      target.weights.push(weight1, 1 - weight1, 0, 0);
    }
  }
}

function transformGeo(
  geo: GeometryData,
  offset: Vec3,
  rot: Vec3 = [0, 0, 0],
  scale: Vec3 = [1, 1, 1]
): GeometryData {
  const [rx, ry, rz] = rot;
  const [qx, qy, qz, qw] = eulerToQuat(rx, ry, rz);

  const rotateVec = (vx: number, vy: number, vz: number): Vec3 => {
    const ix = qw * vx + qy * vz - qz * vy;
    const iy = qw * vy + qz * vx - qx * vz;
    const iz = qw * vz + qx * vy - qy * vx;
    const iw = -qx * vx - qy * vy - qz * vz;
    return [
      ix * qw + iw * -qx + iy * -qz - iz * -qy,
      iy * qw + iw * -qy + iz * -qx - ix * -qz,
      iz * qw + iw * -qz + ix * -qy - iy * -qx,
    ];
  };

  const out: GeometryData = {
    positions: [],
    normals: [],
    uvs: [...geo.uvs],
    indices: [...geo.indices],
  };

  for (let i = 0; i < geo.positions.length; i += 3) {
    const sx = geo.positions[i] * scale[0];
    const sy = geo.positions[i + 1] * scale[1];
    const sz = geo.positions[i + 2] * scale[2];
    const [px, py, pz] = rotateVec(sx, sy, sz);
    out.positions.push(px + offset[0], py + offset[1], pz + offset[2]);

    const nx = geo.normals[i] / (scale[0] || 1);
    const ny = geo.normals[i + 1] / (scale[1] || 1);
    const nz = geo.normals[i + 2] / (scale[2] || 1);
    const [rnx, rny, rnz] = rotateVec(nx, ny, nz);
    const len = Math.hypot(rnx, rny, rnz) || 1;
    out.normals.push(rnx / len, rny / len, rnz / len);
  }
  return out;
}

function makeBox(w: number, h: number, d: number): GeometryData {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;
  const faces: { n: Vec3; verts: Vec3[] }[] = [
    { n: [0, 0, 1], verts: [[-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]] },
    { n: [0, 0, -1], verts: [[hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd]] },
    { n: [1, 0, 0], verts: [[hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd]] },
    { n: [-1, 0, 0], verts: [[-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd]] },
    { n: [0, 1, 0], verts: [[-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd]] },
    { n: [0, -1, 0], verts: [[-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd]] },
  ];
  const geo: GeometryData = { positions: [], normals: [], uvs: [], indices: [] };
  faces.forEach((f, fi) => {
    const base = fi * 4;
    const faceUvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
    f.verts.forEach((v, vi) => {
      geo.positions.push(v[0], v[1], v[2]);
      geo.normals.push(f.n[0], f.n[1], f.n[2]);
      geo.uvs.push(faceUvs[vi][0], faceUvs[vi][1]);
    });
    geo.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  return geo;
}

function makeCylinder(
  rTop: number,
  rBottom: number,
  height: number,
  radialSegments = 10,
  jitter = 0
): GeometryData {
  const geo: GeometryData = { positions: [], normals: [], uvs: [], indices: [] };
  const hh = height * 0.5;
  const slope = (rBottom - rTop) / height;

  // Side surface
  for (let yIdx = 0; yIdx <= 1; yIdx++) {
    const y = yIdx === 0 ? -hh : hh;
    const rBase = yIdx === 0 ? rBottom : rTop;
    for (let i = 0; i <= radialSegments; i++) {
      const u = i / radialSegments;
      const theta = u * Math.PI * 2;
      const j = jitter > 0 ? 1 + Math.sin(theta * 3 + yIdx * 2.1) * jitter : 1;
      const r = rBase * j;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      geo.positions.push(x, y, z);
      const nx = Math.cos(theta);
      const nz = Math.sin(theta);
      const len = Math.hypot(nx, slope, nz) || 1;
      geo.normals.push(nx / len, slope / len, nz / len);
      geo.uvs.push(u, yIdx);
    }
  }
  const stride = radialSegments + 1;
  for (let i = 0; i < radialSegments; i++) {
    const a = i;
    const b = i + 1;
    const c = stride + i;
    const d = stride + i + 1;
    geo.indices.push(a, c, b, b, c, d);
  }

  // Caps
  const addCap = (isTop: boolean) => {
    const r = isTop ? rTop : rBottom;
    if (r <= 0.0001) return;
    const y = isTop ? hh : -hh;
    const ny = isTop ? 1 : -1;
    const centerIdx = geo.positions.length / 3;
    geo.positions.push(0, y, 0);
    geo.normals.push(0, ny, 0);
    geo.uvs.push(0.5, 0.5);
    for (let i = 0; i <= radialSegments; i++) {
      const theta = (i / radialSegments) * Math.PI * 2;
      const j = jitter > 0 ? 1 + Math.sin(theta * 3 + (isTop ? 2.1 : 0)) * jitter : 1;
      geo.positions.push(Math.cos(theta) * r * j, y, Math.sin(theta) * r * j);
      geo.normals.push(0, ny, 0);
      geo.uvs.push(0.5 + Math.cos(theta) * 0.5, 0.5 + Math.sin(theta) * 0.5);
    }
    for (let i = 0; i < radialSegments; i++) {
      if (isTop) {
        geo.indices.push(centerIdx, centerIdx + i + 2, centerIdx + i + 1);
      } else {
        geo.indices.push(centerIdx, centerIdx + i + 1, centerIdx + i + 2);
      }
    }
  };
  addCap(true);
  addCap(false);
  return geo;
}

function makeSphere(
  radius: number,
  widthSegs = 10,
  heightSegs = 8,
  irregularity = 0
): GeometryData {
  const geo: GeometryData = { positions: [], normals: [], uvs: [], indices: [] };
  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs;
    const phi = v * Math.PI;
    for (let ix = 0; ix <= widthSegs; ix++) {
      const u = ix / widthSegs;
      const theta = u * Math.PI * 2;
      const sx = -Math.cos(theta) * Math.sin(phi);
      const sy = Math.cos(phi);
      const sz = Math.sin(theta) * Math.sin(phi);
      const bump =
        irregularity > 0
          ? 1 +
            Math.sin(theta * 3 + phi * 2) * irregularity +
            Math.cos(theta * 5 - phi * 3) * (irregularity * 0.5)
          : 1;
      geo.positions.push(sx * radius * bump, sy * radius * bump, sz * radius * bump);
      geo.normals.push(sx, sy, sz);
      geo.uvs.push(u, 1 - v);
    }
  }
  const stride = widthSegs + 1;
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < widthSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      if (iy !== 0) geo.indices.push(a, b, d);
      if (iy !== heightSegs - 1) geo.indices.push(a, d, c);
    }
  }
  return geo;
}

// Compute flat or smooth normals for irregular meshes like rocks
function recomputeNormals(geo: GeometryData): void {
  const n = new Float32Array(geo.positions.length);
  for (let i = 0; i < geo.indices.length; i += 3) {
    const ia = geo.indices[i] * 3;
    const ib = geo.indices[i + 1] * 3;
    const ic = geo.indices[i + 2] * 3;
    const ax = geo.positions[ia], ay = geo.positions[ia + 1], az = geo.positions[ia + 2];
    const bx = geo.positions[ib], by = geo.positions[ib + 1], bz = geo.positions[ib + 2];
    const cx = geo.positions[ic], cy = geo.positions[ic + 1], cz = geo.positions[ic + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    n[ia] += nx; n[ia + 1] += ny; n[ia + 2] += nz;
    n[ib] += nx; n[ib + 1] += ny; n[ib + 2] += nz;
    n[ic] += nx; n[ic + 1] += ny; n[ic + 2] += nz;
  }
  for (let i = 0; i < n.length; i += 3) {
    const len = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    geo.normals[i] = n[i] / len;
    geo.normals[i + 1] = n[i + 1] / len;
    geo.normals[i + 2] = n[i + 2] / len;
  }
}

function buildGlb(spec: ModelSpec): Buffer {
  const binChunks: Buffer[] = [];
  let binLength = 0;
  const bufferViews: any[] = [];
  const accessors: any[] = [];

  const pushBuffer = (buf: Buffer, target?: number): number => {
    const pad = (4 - (binLength % 4)) % 4;
    if (pad > 0) {
      binChunks.push(Buffer.alloc(pad));
      binLength += pad;
    }
    const bvIndex = bufferViews.length;
    const bv: any = {
      buffer: 0,
      byteOffset: binLength,
      byteLength: buf.length,
    };
    if (target !== undefined) bv.target = target;
    bufferViews.push(bv);
    binChunks.push(buf);
    binLength += buf.length;
    return bvIndex;
  };

  const addFloatAccessor = (
    data: number[],
    type: 'SCALAR' | 'VEC2' | 'VEC3' | 'VEC4' | 'MAT4',
    includeMinMax: boolean,
    target?: number
  ): number => {
    const arr = new Float32Array(data);
    const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
    const bv = pushBuffer(buf, target);
    const numComp =
      type === 'SCALAR' ? 1 : type === 'VEC2' ? 2 : type === 'VEC3' ? 3 : type === 'VEC4' ? 4 : 16;
    const count = data.length / numComp;
    const acc: any = {
      bufferView: bv,
      componentType: 5126, // FLOAT
      count,
      type,
    };
    if (includeMinMax && count > 0) {
      const min = new Array(numComp).fill(Infinity);
      const max = new Array(numComp).fill(-Infinity);
      for (let i = 0; i < count; i++) {
        for (let c = 0; c < numComp; c++) {
          const val = data[i * numComp + c];
          if (val < min[c]) min[c] = val;
          if (val > max[c]) max[c] = val;
        }
      }
      acc.min = min;
      acc.max = max;
    }
    accessors.push(acc);
    return accessors.length - 1;
  };

  const addUint8Vec4Accessor = (data: number[], target?: number): number => {
    const arr = new Uint8Array(data);
    const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
    const bv = pushBuffer(buf, target);
    accessors.push({
      bufferView: bv,
      componentType: 5121, // UNSIGNED_BYTE
      count: data.length / 4,
      type: 'VEC4',
    });
    return accessors.length - 1;
  };

  const addIndexAccessor = (indices: number[]): number => {
    const maxIdx = indices.reduce((m, v) => (v > m ? v : m), 0);
    const useUint32 = maxIdx > 65535;
    const arr = useUint32 ? new Uint32Array(indices) : new Uint16Array(indices);
    const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
    const bv = pushBuffer(buf, 34963); // ELEMENT_ARRAY_BUFFER
    accessors.push({
      bufferView: bv,
      componentType: useUint32 ? 5125 : 5123,
      count: indices.length,
      type: 'SCALAR',
    });
    return accessors.length - 1;
  };

  const hasSkin = !!(spec.joints && spec.joints.length > 0);
  const primitivesJson: any[] = [];

  for (const prim of spec.primitives) {
    const g = prim.geometry;
    const posAcc = addFloatAccessor(g.positions, 'VEC3', true, 34962);
    const normAcc = addFloatAccessor(g.normals, 'VEC3', false, 34962);
    const uvAcc = addFloatAccessor(g.uvs, 'VEC2', false, 34962);
    const idxAcc = addIndexAccessor(g.indices);
    const attrs: Record<string, number> = {
      POSITION: posAcc,
      NORMAL: normAcc,
      TEXCOORD_0: uvAcc,
    };
    if (hasSkin && g.joints && g.weights && g.joints.length > 0) {
      attrs.JOINTS_0 = addUint8Vec4Accessor(g.joints, 34962);
      attrs.WEIGHTS_0 = addFloatAccessor(g.weights, 'VEC4', false, 34962);
    }
    primitivesJson.push({
      attributes: attrs,
      indices: idxAcc,
      material: prim.materialIndex,
    });
  }

  const nodes: any[] = [];
  const rootChildren: number[] = [];

  if (hasSkin && spec.joints) {
    // Node 0: SkinnedMesh node
    const meshNodeIdx = nodes.length;
    nodes.push({
      name: `${spec.name}_Mesh`,
      mesh: 0,
      skin: 0,
    });
    rootChildren.push(meshNodeIdx);

    // Joint nodes starting at index 1
    const jointNodeStart = nodes.length;
    const worldPositions: Vec3[] = [];
    for (let i = 0; i < spec.joints.length; i++) {
      const j = spec.joints[i];
      const pPos: Vec3 = j.parent >= 0 ? worldPositions[j.parent] : [0, 0, 0];
      worldPositions.push([
        pPos[0] + j.translation[0],
        pPos[1] + j.translation[1],
        pPos[2] + j.translation[2],
      ]);
      nodes.push({
        name: j.name,
        translation: j.translation,
        children: [] as number[],
      });
    }
    for (let i = 0; i < spec.joints.length; i++) {
      const j = spec.joints[i];
      const nodeIdx = jointNodeStart + i;
      if (j.parent >= 0) {
        nodes[jointNodeStart + j.parent].children.push(nodeIdx);
      } else {
        rootChildren.push(nodeIdx);
      }
    }
    for (const n of nodes) {
      if (n.children && n.children.length === 0) delete n.children;
    }

    // Inverse bind matrices (column-major 4x4)
    const ibmData: number[] = [];
    for (let i = 0; i < spec.joints.length; i++) {
      const wp = worldPositions[i];
      ibmData.push(
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        -wp[0], -wp[1], -wp[2], 1
      );
    }
    const ibmAcc = addFloatAccessor(ibmData, 'MAT4', false);
    var skinsJson = [
      {
        name: `${spec.name}_Skeleton`,
        inverseBindMatrices: ibmAcc,
        joints: spec.joints.map((_, i) => jointNodeStart + i),
        skeleton: jointNodeStart,
      },
    ];

    var animationsJson: any[] = [];
    if (spec.animations) {
      for (const clip of spec.animations) {
        const samplers: any[] = [];
        const channels: any[] = [];
        for (const ch of clip.channels) {
          const inputAcc = addFloatAccessor(ch.times, 'SCALAR', true);
          const outputType = ch.path === 'rotation' ? 'VEC4' : 'VEC3';
          const outputAcc = addFloatAccessor(ch.values, outputType, false);
          const samplerIdx = samplers.length;
          samplers.push({
            input: inputAcc,
            interpolation: 'LINEAR',
            output: outputAcc,
          });
          channels.push({
            sampler: samplerIdx,
            target: {
              node: jointNodeStart + ch.jointIndex,
              path: ch.path,
            },
          });
        }
        animationsJson.push({
          name: clip.name,
          samplers,
          channels,
        });
      }
    }
  } else {
    nodes.push({
      name: spec.name,
      mesh: 0,
    });
    rootChildren.push(0);
  }

  const gltf: any = {
    asset: {
      version: '2.0',
      generator: 'Wild Island Procedural GLB Pipeline v0.1',
    },
    scene: 0,
    scenes: [{ name: spec.name, nodes: rootChildren }],
    nodes,
    meshes: [{ name: spec.name, primitives: primitivesJson }],
    materials: spec.materials.map((m) => ({
      name: m.name,
      pbrMetallicRoughness: {
        baseColorFactor: m.baseColorFactor,
        roughnessFactor: m.roughnessFactor,
        metallicFactor: m.metallicFactor,
      },
    })),
    bufferViews,
    accessors,
    buffers: [{ byteLength: binLength }],
  };

  if (hasSkin) {
    gltf.skins = skinsJson!;
    if (animationsJson!.length > 0) gltf.animations = animationsJson!;
  }

  // Pad binary chunk to 4 bytes
  const binPad = (4 - (binLength % 4)) % 4;
  if (binPad > 0) {
    binChunks.push(Buffer.alloc(binPad));
    binLength += binPad;
    gltf.buffers[0].byteLength = binLength;
  }

  let jsonStr = JSON.stringify(gltf);
  const jsonBufRaw = Buffer.from(jsonStr, 'utf8');
  const jsonPad = (4 - (jsonBufRaw.length % 4)) % 4;
  const jsonBuf =
    jsonPad > 0 ? Buffer.concat([jsonBufRaw, Buffer.alloc(jsonPad, 0x20)]) : jsonBufRaw;

  const binBuf = Buffer.concat(binChunks);
  const totalLength = 12 + 8 + jsonBuf.length + 8 + binBuf.length;

  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuf.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBuf.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  return Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binBuf]);
}

function buildExplorerSpec(): ModelSpec {
  // Joints: 0 Root, 1 Hips, 2 Spine, 3 Head, 4 ArmL, 5 ArmR, 6 LegL, 7 LegR
  const joints: JointDef[] = [
    { name: 'Root', parent: -1, translation: [0, 0, 0] },
    { name: 'Hips', parent: 0, translation: [0, 0.72, 0] },
    { name: 'Spine', parent: 1, translation: [0, 0.24, 0] },
    { name: 'Head', parent: 2, translation: [0, 0.42, 0] },
    { name: 'ArmL', parent: 2, translation: [0.27, 0.30, 0] },
    { name: 'ArmR', parent: 2, translation: [-0.27, 0.30, 0] },
    { name: 'LegL', parent: 1, translation: [0.12, -0.04, 0] },
    { name: 'LegR', parent: 1, translation: [-0.12, -0.04, 0] },
  ];

  // Materials
  const materials: MaterialDef[] = [
    { name: 'Skin', baseColorFactor: [0.95, 0.76, 0.62, 1], roughnessFactor: 0.72, metallicFactor: 0.0 },
    { name: 'JacketTeal', baseColorFactor: [0.11, 0.56, 0.53, 1], roughnessFactor: 0.68, metallicFactor: 0.02 },
    { name: 'ShortsNavy', baseColorFactor: [0.16, 0.24, 0.36, 1], roughnessFactor: 0.78, metallicFactor: 0.0 },
    { name: 'BootsBrown', baseColorFactor: [0.38, 0.22, 0.13, 1], roughnessFactor: 0.75, metallicFactor: 0.05 },
    { name: 'HatStraw', baseColorFactor: [0.89, 0.75, 0.44, 1], roughnessFactor: 0.85, metallicFactor: 0.0 },
    { name: 'PackAmber', baseColorFactor: [0.85, 0.48, 0.18, 1], roughnessFactor: 0.70, metallicFactor: 0.04 },
    { name: 'EyeDark', baseColorFactor: [0.08, 0.09, 0.12, 1], roughnessFactor: 0.30, metallicFactor: 0.1 },
  ];

  const geos = materials.map(() => createEmptyGeo());

  // 0: Skin (Head + Hands)
  appendGeo(geos[0], transformGeo(makeSphere(0.19, 12, 10), [0, 1.56, 0], [0, 0, 0], [1, 1.05, 1]), 3);
  appendGeo(geos[0], transformGeo(makeSphere(0.065, 8, 6), [0.27, 0.88, 0]), 4);
  appendGeo(geos[0], transformGeo(makeSphere(0.065, 8, 6), [-0.27, 0.88, 0]), 5);

  // 1: Jacket (Torso + Sleeves)
  appendGeo(geos[1], transformGeo(makeBox(0.38, 0.44, 0.24), [0, 1.15, 0]), 2);
  appendGeo(geos[1], transformGeo(makeCylinder(0.075, 0.065, 0.36, 8), [0.27, 1.10, 0]), 4);
  appendGeo(geos[1], transformGeo(makeCylinder(0.075, 0.065, 0.36, 8), [-0.27, 1.10, 0]), 5);

  // 2: Shorts / Hips + Thighs
  appendGeo(geos[2], transformGeo(makeBox(0.36, 0.18, 0.23), [0, 0.84, 0]), 1);
  appendGeo(geos[2], transformGeo(makeCylinder(0.09, 0.075, 0.42, 8), [0.12, 0.50, 0]), 6);
  appendGeo(geos[2], transformGeo(makeCylinder(0.09, 0.075, 0.42, 8), [-0.12, 0.50, 0]), 7);

  // 3: Boots (Shins + Feet grounded at y=0)
  appendGeo(geos[3], transformGeo(makeCylinder(0.078, 0.085, 0.22, 8), [0.12, 0.18, 0]), 6);
  appendGeo(geos[3], transformGeo(makeBox(0.14, 0.11, 0.23), [0.12, 0.055, 0.04]), 6);
  appendGeo(geos[3], transformGeo(makeCylinder(0.078, 0.085, 0.22, 8), [-0.12, 0.18, 0]), 7);
  appendGeo(geos[3], transformGeo(makeBox(0.14, 0.11, 0.23), [-0.12, 0.055, 0.04]), 7);

  // 4: Explorer Wide-Brim Hat
  appendGeo(geos[4], transformGeo(makeCylinder(0.30, 0.32, 0.04, 14), [0, 1.72, 0]), 3);
  appendGeo(geos[4], transformGeo(makeCylinder(0.16, 0.20, 0.14, 12), [0, 1.80, 0]), 3);

  // 5: Backpack + Hat Band
  appendGeo(geos[5], transformGeo(makeBox(0.30, 0.36, 0.16), [0, 1.17, -0.19]), 2);
  appendGeo(geos[5], transformGeo(makeCylinder(0.205, 0.205, 0.035, 12), [0, 1.75, 0]), 3);

  // 6: Eyes (+Z is forward!)
  appendGeo(geos[6], transformGeo(makeSphere(0.025, 6, 5), [0.07, 1.58, 0.17]), 3);
  appendGeo(geos[6], transformGeo(makeSphere(0.025, 6, 5), [-0.07, 1.58, 0.17]), 3);

  const q = (rx: number, ry = 0, rz = 0) => eulerToQuat(rx, ry, rz);

  const animations: AnimClipDef[] = [
    {
      name: 'Idle',
      channels: [
        {
          jointIndex: 2, // Spine subtle breath
          path: 'translation',
          times: [0, 1.2, 2.4],
          values: [0, 0.24, 0, 0, 0.255, 0, 0, 0.24, 0],
        },
        {
          jointIndex: 3, // Head subtle look
          path: 'rotation',
          times: [0, 0.8, 1.6, 2.4],
          values: [...q(0, 0, 0), ...q(0.04, 0.14, 0), ...q(-0.02, -0.12, 0), ...q(0, 0, 0)],
        },
        {
          jointIndex: 4,
          path: 'rotation',
          times: [0, 1.2, 2.4],
          values: [...q(0.04, 0, 0.06), ...q(-0.04, 0, 0.09), ...q(0.04, 0, 0.06)],
        },
        {
          jointIndex: 5,
          path: 'rotation',
          times: [0, 1.2, 2.4],
          values: [...q(-0.04, 0, -0.06), ...q(0.04, 0, -0.09), ...q(-0.04, 0, -0.06)],
        },
      ],
    },
    {
      name: 'Walk',
      channels: [
        {
          jointIndex: 1, // Hips bounce
          path: 'translation',
          times: [0, 0.2, 0.4, 0.6, 0.8],
          values: [0, 0.72, 0, 0, 0.76, 0, 0, 0.72, 0, 0, 0.76, 0, 0, 0.72, 0],
        },
        {
          jointIndex: 2, // Spine slight forward tilt
          path: 'rotation',
          times: [0, 0.2, 0.4, 0.6, 0.8],
          values: [...q(0.06, -0.06, 0), ...q(0.06, 0, 0), ...q(0.06, 0.06, 0), ...q(0.06, 0, 0), ...q(0.06, -0.06, 0)],
        },
        {
          jointIndex: 6, // LegL
          path: 'rotation',
          times: [0, 0.2, 0.4, 0.6, 0.8],
          values: [...q(0.55, 0, 0), ...q(0, 0, 0), ...q(-0.55, 0, 0), ...q(0, 0, 0), ...q(0.55, 0, 0)],
        },
        {
          jointIndex: 7, // LegR
          path: 'rotation',
          times: [0, 0.2, 0.4, 0.6, 0.8],
          values: [...q(-0.55, 0, 0), ...q(0, 0, 0), ...q(0.55, 0, 0), ...q(0, 0, 0), ...q(-0.55, 0, 0)],
        },
        {
          jointIndex: 4, // ArmL opposite LegL
          path: 'rotation',
          times: [0, 0.2, 0.4, 0.6, 0.8],
          values: [...q(-0.48, 0, 0.06), ...q(0, 0, 0.06), ...q(0.48, 0, 0.06), ...q(0, 0, 0.06), ...q(-0.48, 0, 0.06)],
        },
        {
          jointIndex: 5, // ArmR opposite LegR
          path: 'rotation',
          times: [0, 0.2, 0.4, 0.6, 0.8],
          values: [...q(0.48, 0, -0.06), ...q(0, 0, -0.06), ...q(-0.48, 0, -0.06), ...q(0, 0, -0.06), ...q(0.48, 0, -0.06)],
        },
      ],
    },
    {
      name: 'Run',
      channels: [
        {
          jointIndex: 1,
          path: 'translation',
          times: [0, 0.13, 0.26, 0.39, 0.52],
          values: [0, 0.70, 0, 0, 0.81, 0, 0, 0.70, 0, 0, 0.81, 0, 0, 0.70, 0],
        },
        {
          jointIndex: 2,
          path: 'rotation',
          times: [0, 0.13, 0.26, 0.39, 0.52],
          values: [...q(0.22, -0.10, 0), ...q(0.20, 0, 0), ...q(0.22, 0.10, 0), ...q(0.20, 0, 0), ...q(0.22, -0.10, 0)],
        },
        {
          jointIndex: 6,
          path: 'rotation',
          times: [0, 0.13, 0.26, 0.39, 0.52],
          values: [...q(0.92, 0, 0), ...q(0, 0, 0), ...q(-0.92, 0, 0), ...q(0, 0, 0), ...q(0.92, 0, 0)],
        },
        {
          jointIndex: 7,
          path: 'rotation',
          times: [0, 0.13, 0.26, 0.39, 0.52],
          values: [...q(-0.92, 0, 0), ...q(0, 0, 0), ...q(0.92, 0, 0), ...q(0, 0, 0), ...q(-0.92, 0, 0)],
        },
        {
          jointIndex: 4,
          path: 'rotation',
          times: [0, 0.13, 0.26, 0.39, 0.52],
          values: [...q(-0.88, 0, 0.12), ...q(0, 0, 0.12), ...q(0.88, 0, 0.12), ...q(0, 0, 0.12), ...q(-0.88, 0, 0.12)],
        },
        {
          jointIndex: 5,
          path: 'rotation',
          times: [0, 0.13, 0.26, 0.39, 0.52],
          values: [...q(0.88, 0, -0.12), ...q(0, 0, -0.12), ...q(-0.88, 0, -0.12), ...q(0, 0, -0.12), ...q(0.88, 0, -0.12)],
        },
      ],
    },
    {
      name: 'Jump',
      channels: [
        {
          jointIndex: 1,
          path: 'translation',
          times: [0, 0.12, 0.45],
          values: [0, 0.64, 0, 0, 0.76, 0, 0, 0.76, 0],
        },
        {
          jointIndex: 4,
          path: 'rotation',
          times: [0, 0.18, 0.45],
          values: [...q(0.2, 0, 0.2), ...q(-1.1, 0, 0.55), ...q(-1.0, 0, 0.6)],
        },
        {
          jointIndex: 5,
          path: 'rotation',
          times: [0, 0.18, 0.45],
          values: [...q(0.2, 0, -0.2), ...q(-1.1, 0, -0.55), ...q(-1.0, 0, -0.6)],
        },
        {
          jointIndex: 6,
          path: 'rotation',
          times: [0, 0.2, 0.45],
          values: [...q(0.3, 0, 0), ...q(-0.55, 0, 0), ...q(-0.4, 0, 0)],
        },
        {
          jointIndex: 7,
          path: 'rotation',
          times: [0, 0.2, 0.45],
          values: [...q(0.3, 0, 0), ...q(0.25, 0, 0), ...q(0.2, 0, 0)],
        },
      ],
    },
    {
      name: 'Fall',
      channels: [
        {
          jointIndex: 4,
          path: 'rotation',
          times: [0, 0.4, 0.8],
          values: [...q(-0.6, 0, 0.85), ...q(-0.8, 0, 1.05), ...q(-0.6, 0, 0.85)],
        },
        {
          jointIndex: 5,
          path: 'rotation',
          times: [0, 0.4, 0.8],
          values: [...q(-0.6, 0, -0.85), ...q(-0.8, 0, -1.05), ...q(-0.6, 0, -0.85)],
        },
        {
          jointIndex: 6,
          path: 'rotation',
          times: [0, 0.4, 0.8],
          values: [...q(-0.32, 0, 0.08), ...q(-0.12, 0, 0.08), ...q(-0.32, 0, 0.08)],
        },
        {
          jointIndex: 7,
          path: 'rotation',
          times: [0, 0.4, 0.8],
          values: [...q(0.18, 0, -0.08), ...q(0.35, 0, -0.08), ...q(0.18, 0, -0.08)],
        },
      ],
    },
    {
      name: 'Land',
      channels: [
        {
          jointIndex: 1,
          path: 'translation',
          times: [0, 0.14, 0.35],
          values: [0, 0.62, 0, 0, 0.56, 0, 0, 0.72, 0],
        },
        {
          jointIndex: 2,
          path: 'rotation',
          times: [0, 0.14, 0.35],
          values: [...q(0.24, 0, 0), ...q(0.28, 0, 0), ...q(0, 0, 0)],
        },
        {
          jointIndex: 4,
          path: 'rotation',
          times: [0, 0.14, 0.35],
          values: [...q(0.2, 0, 0.45), ...q(0.3, 0, 0.35), ...q(0, 0, 0.06)],
        },
        {
          jointIndex: 5,
          path: 'rotation',
          times: [0, 0.14, 0.35],
          values: [...q(0.2, 0, -0.45), ...q(0.3, 0, -0.35), ...q(0, 0, -0.06)],
        },
      ],
    },
  ];

  return {
    outPath: 'public/assets/characters/explorer.glb',
    name: 'Explorer',
    materials,
    primitives: geos.map((g, idx) => ({ geometry: g, materialIndex: idx })),
    joints,
    animations,
  };
}

function buildDeerSpec(): ModelSpec {
  // 0 Root, 1 Body, 2 Neck, 3 Head, 4 LegFL, 5 LegFR, 6 LegBL, 7 LegBR, 8 Tail
  const joints: JointDef[] = [
    { name: 'Root', parent: -1, translation: [0, 0, 0] },
    { name: 'Body', parent: 0, translation: [0, 0.85, 0] },
    { name: 'Neck', parent: 1, translation: [0, 0.16, 0.42] },
    { name: 'Head', parent: 2, translation: [0, 0.38, 0.12] },
    { name: 'LegFL', parent: 1, translation: [0.16, -0.08, 0.34] },
    { name: 'LegFR', parent: 1, translation: [-0.16, -0.08, 0.34] },
    { name: 'LegBL', parent: 1, translation: [0.16, -0.08, -0.34] },
    { name: 'LegBR', parent: 1, translation: [-0.16, -0.08, -0.34] },
    { name: 'Tail', parent: 1, translation: [0, 0.12, -0.48] },
  ];

  const materials: MaterialDef[] = [
    { name: 'DeerCoat', baseColorFactor: [0.76, 0.49, 0.26, 1], roughnessFactor: 0.78, metallicFactor: 0.0 },
    { name: 'DeerBelly', baseColorFactor: [0.95, 0.88, 0.76, 1], roughnessFactor: 0.82, metallicFactor: 0.0 },
    { name: 'Antler', baseColorFactor: [0.88, 0.82, 0.68, 1], roughnessFactor: 0.68, metallicFactor: 0.05 },
    { name: 'HoofDark', baseColorFactor: [0.15, 0.12, 0.10, 1], roughnessFactor: 0.55, metallicFactor: 0.08 },
  ];

  const geos = materials.map(() => createEmptyGeo());
  // Coat: body, neck, head, ears, upper legs
  appendGeo(geos[0], transformGeo(makeBox(0.42, 0.40, 0.96), [0, 0.88, 0]), 1);
  appendGeo(geos[0], transformGeo(makeCylinder(0.11, 0.16, 0.46, 8), [0, 1.18, 0.46], [0.22, 0, 0]), 2);
  appendGeo(geos[0], transformGeo(makeBox(0.22, 0.22, 0.34), [0, 1.42, 0.62]), 3);
  appendGeo(geos[0], transformGeo(makeBox(0.08, 0.14, 0.05), [0.14, 1.54, 0.52], [0, 0, -0.5]), 3);
  appendGeo(geos[0], transformGeo(makeBox(0.08, 0.14, 0.05), [-0.14, 1.54, 0.52], [0, 0, 0.5]), 3);

  appendGeo(geos[0], transformGeo(makeCylinder(0.06, 0.045, 0.68, 6), [0.16, 0.42, 0.34]), 4);
  appendGeo(geos[0], transformGeo(makeCylinder(0.06, 0.045, 0.68, 6), [-0.16, 0.42, 0.34]), 5);
  appendGeo(geos[0], transformGeo(makeCylinder(0.065, 0.045, 0.68, 6), [0.16, 0.42, -0.34]), 6);
  appendGeo(geos[0], transformGeo(makeCylinder(0.065, 0.045, 0.68, 6), [-0.16, 0.42, -0.34]), 7);

  // Cream belly & tail
  appendGeo(geos[1], transformGeo(makeBox(0.32, 0.12, 0.72), [0, 0.70, 0]), 1);
  appendGeo(geos[1], transformGeo(makeSphere(0.10, 8, 6), [0, 0.98, -0.52]), 8);

  // Antlers
  appendGeo(geos[2], transformGeo(makeCylinder(0.025, 0.03, 0.34, 6), [0.10, 1.66, 0.55], [-0.2, 0, -0.35]), 3);
  appendGeo(geos[2], transformGeo(makeCylinder(0.02, 0.025, 0.18, 6), [0.19, 1.72, 0.60], [0.4, 0, -0.2]), 3);
  appendGeo(geos[2], transformGeo(makeCylinder(0.025, 0.03, 0.34, 6), [-0.10, 1.66, 0.55], [-0.2, 0, 0.35]), 3);
  appendGeo(geos[2], transformGeo(makeCylinder(0.02, 0.025, 0.18, 6), [-0.19, 1.72, 0.60], [0.4, 0, 0.2]), 3);

  // Hooves + nose + eyes
  appendGeo(geos[3], transformGeo(makeCylinder(0.05, 0.055, 0.10, 6), [0.16, 0.05, 0.34]), 4);
  appendGeo(geos[3], transformGeo(makeCylinder(0.05, 0.055, 0.10, 6), [-0.16, 0.05, 0.34]), 5);
  appendGeo(geos[3], transformGeo(makeCylinder(0.05, 0.055, 0.10, 6), [0.16, 0.05, -0.34]), 6);
  appendGeo(geos[3], transformGeo(makeCylinder(0.05, 0.055, 0.10, 6), [-0.16, 0.05, -0.34]), 7);
  appendGeo(geos[3], transformGeo(makeSphere(0.04, 6, 5), [0, 1.40, 0.79]), 3);
  appendGeo(geos[3], transformGeo(makeSphere(0.024, 6, 5), [0.10, 1.46, 0.70]), 3);
  appendGeo(geos[3], transformGeo(makeSphere(0.024, 6, 5), [-0.10, 1.46, 0.70]), 3);

  const q = (rx: number, ry = 0, rz = 0) => eulerToQuat(rx, ry, rz);

  const animations: AnimClipDef[] = [
    {
      name: 'Idle',
      channels: [
        { jointIndex: 3, path: 'rotation', times: [0, 1.5, 3.0], values: [...q(0, 0, 0), ...q(0.05, 0.22, 0), ...q(0, 0, 0)] },
        { jointIndex: 8, path: 'rotation', times: [0, 0.5, 1.0, 3.0], values: [...q(0, 0, 0), ...q(0, 0.35, 0), ...q(0, -0.35, 0), ...q(0, 0, 0)] },
      ],
    },
    {
      name: 'Walk',
      channels: [
        { jointIndex: 1, path: 'translation', times: [0, 0.25, 0.5, 0.75, 1.0], values: [0, 0.85, 0, 0, 0.89, 0, 0, 0.85, 0, 0, 0.89, 0, 0, 0.85, 0] },
        { jointIndex: 4, path: 'rotation', times: [0, 0.5, 1.0], values: [...q(0.45, 0, 0), ...q(-0.45, 0, 0), ...q(0.45, 0, 0)] },
        { jointIndex: 7, path: 'rotation', times: [0, 0.5, 1.0], values: [...q(0.45, 0, 0), ...q(-0.45, 0, 0), ...q(0.45, 0, 0)] },
        { jointIndex: 5, path: 'rotation', times: [0, 0.5, 1.0], values: [...q(-0.45, 0, 0), ...q(0.45, 0, 0), ...q(-0.45, 0, 0)] },
        { jointIndex: 6, path: 'rotation', times: [0, 0.5, 1.0], values: [...q(-0.45, 0, 0), ...q(0.45, 0, 0), ...q(-0.45, 0, 0)] },
      ],
    },
    {
      name: 'Graze',
      channels: [
        { jointIndex: 2, path: 'rotation', times: [0, 0.7, 1.8, 2.5], values: [...q(0, 0, 0), ...q(1.15, 0, 0), ...q(1.10, 0.1, 0), ...q(0, 0, 0)] },
        { jointIndex: 3, path: 'rotation', times: [0, 0.7, 1.25, 1.8, 2.5], values: [...q(0, 0, 0), ...q(0.25, 0, 0), ...q(0.42, 0, 0), ...q(0.22, 0, 0), ...q(0, 0, 0)] },
      ],
    },
  ];

  return {
    outPath: 'public/assets/animals/deer.glb',
    name: 'Deer',
    materials,
    primitives: geos.map((g, i) => ({ geometry: g, materialIndex: i })),
    joints,
    animations,
  };
}

function buildRabbitSpec(): ModelSpec {
  // 0 Root, 1 Body, 2 Head, 3 EarL, 4 EarR, 5 LegL, 6 LegR
  const joints: JointDef[] = [
    { name: 'Root', parent: -1, translation: [0, 0, 0] },
    { name: 'Body', parent: 0, translation: [0, 0.20, 0] },
    { name: 'Head', parent: 1, translation: [0, 0.16, 0.18] },
    { name: 'EarL', parent: 2, translation: [0.06, 0.14, -0.02] },
    { name: 'EarR', parent: 2, translation: [-0.06, 0.14, -0.02] },
    { name: 'LegL', parent: 1, translation: [0.11, -0.08, -0.08] },
    { name: 'LegR', parent: 1, translation: [-0.11, -0.08, -0.08] },
  ];

  const materials: MaterialDef[] = [
    { name: 'RabbitFur', baseColorFactor: [0.87, 0.81, 0.73, 1], roughnessFactor: 0.88, metallicFactor: 0.0 },
    { name: 'RabbitWhite', baseColorFactor: [0.98, 0.97, 0.95, 1], roughnessFactor: 0.85, metallicFactor: 0.0 },
    { name: 'RabbitPink', baseColorFactor: [0.95, 0.62, 0.68, 1], roughnessFactor: 0.75, metallicFactor: 0.0 },
    { name: 'RabbitEye', baseColorFactor: [0.08, 0.07, 0.07, 1], roughnessFactor: 0.25, metallicFactor: 0.1 },
  ];

  const geos = materials.map(() => createEmptyGeo());
  appendGeo(geos[0], transformGeo(makeSphere(0.18, 10, 8), [0, 0.22, 0], [0, 0, 0], [0.92, 0.95, 1.25]), 1);
  appendGeo(geos[0], transformGeo(makeSphere(0.14, 10, 8), [0, 0.37, 0.19]), 2);
  appendGeo(geos[0], transformGeo(makeBox(0.055, 0.24, 0.04), [0.06, 0.56, 0.16], [-0.15, 0, -0.15]), 3);
  appendGeo(geos[0], transformGeo(makeBox(0.055, 0.24, 0.04), [-0.06, 0.56, 0.16], [-0.15, 0, 0.15]), 4);
  appendGeo(geos[0], transformGeo(makeBox(0.09, 0.10, 0.22), [0.11, 0.06, -0.04]), 5);
  appendGeo(geos[0], transformGeo(makeBox(0.09, 0.10, 0.22), [-0.11, 0.06, -0.04]), 6);

  appendGeo(geos[1], transformGeo(makeSphere(0.08, 8, 6), [0, 0.18, -0.22]), 1);
  appendGeo(geos[2], transformGeo(makeSphere(0.025, 6, 5), [0, 0.36, 0.33]), 2);
  appendGeo(geos[3], transformGeo(makeSphere(0.02, 6, 5), [0.07, 0.40, 0.29]), 2);
  appendGeo(geos[3], transformGeo(makeSphere(0.02, 6, 5), [-0.07, 0.40, 0.29]), 2);

  const q = (rx: number, ry = 0, rz = 0) => eulerToQuat(rx, ry, rz);
  const animations: AnimClipDef[] = [
    {
      name: 'Idle',
      channels: [
        { jointIndex: 3, path: 'rotation', times: [0, 0.5, 1.0, 2.0], values: [...q(0, 0, 0), ...q(0.22, 0, 0), ...q(0, 0, 0), ...q(0, 0, 0)] },
        { jointIndex: 4, path: 'rotation', times: [0, 0.6, 1.1, 2.0], values: [...q(0, 0, 0), ...q(-0.18, 0, 0), ...q(0, 0, 0), ...q(0, 0, 0)] },
      ],
    },
    {
      name: 'Hop',
      channels: [
        { jointIndex: 1, path: 'translation', times: [0, 0.22, 0.45], values: [0, 0.20, 0, 0, 0.44, 0, 0, 0.20, 0] },
        { jointIndex: 1, path: 'rotation', times: [0, 0.22, 0.45], values: [...q(-0.22, 0, 0), ...q(0.18, 0, 0), ...q(-0.22, 0, 0)] },
        { jointIndex: 5, path: 'rotation', times: [0, 0.22, 0.45], values: [...q(0.3, 0, 0), ...q(-0.6, 0, 0), ...q(0.3, 0, 0)] },
        { jointIndex: 6, path: 'rotation', times: [0, 0.22, 0.45], values: [...q(0.3, 0, 0), ...q(-0.6, 0, 0), ...q(0.3, 0, 0)] },
      ],
    },
    {
      name: 'Run',
      channels: [
        { jointIndex: 1, path: 'translation', times: [0, 0.14, 0.28], values: [0, 0.20, 0, 0, 0.48, 0, 0, 0.20, 0] },
        { jointIndex: 1, path: 'rotation', times: [0, 0.14, 0.28], values: [...q(-0.35, 0, 0), ...q(0.28, 0, 0), ...q(-0.35, 0, 0)] },
      ],
    },
  ];

  return {
    outPath: 'public/assets/animals/rabbit.glb',
    name: 'Rabbit',
    materials,
    primitives: geos.map((g, i) => ({ geometry: g, materialIndex: i })),
    joints,
    animations,
  };
}

function buildFoxSpec(): ModelSpec {
  // 0 Root, 1 Body, 2 Head, 3 Tail, 4 LegFL, 5 LegFR, 6 LegBL, 7 LegBR
  const joints: JointDef[] = [
    { name: 'Root', parent: -1, translation: [0, 0, 0] },
    { name: 'Body', parent: 0, translation: [0, 0.42, 0] },
    { name: 'Head', parent: 1, translation: [0, 0.14, 0.34] },
    { name: 'Tail', parent: 1, translation: [0, 0.06, -0.34] },
    { name: 'LegFL', parent: 1, translation: [0.11, -0.06, 0.22] },
    { name: 'LegFR', parent: 1, translation: [-0.11, -0.06, 0.22] },
    { name: 'LegBL', parent: 1, translation: [0.11, -0.06, -0.22] },
    { name: 'LegBR', parent: 1, translation: [-0.11, -0.06, -0.22] },
  ];

  const materials: MaterialDef[] = [
    { name: 'FoxOrange', baseColorFactor: [0.90, 0.38, 0.12, 1], roughnessFactor: 0.78, metallicFactor: 0.0 },
    { name: 'FoxCream', baseColorFactor: [0.97, 0.93, 0.86, 1], roughnessFactor: 0.82, metallicFactor: 0.0 },
    { name: 'FoxDark', baseColorFactor: [0.14, 0.12, 0.11, 1], roughnessFactor: 0.65, metallicFactor: 0.04 },
  ];

  const geos = materials.map(() => createEmptyGeo());
  appendGeo(geos[0], transformGeo(makeBox(0.28, 0.26, 0.62), [0, 0.44, 0]), 1);
  appendGeo(geos[0], transformGeo(makeBox(0.22, 0.20, 0.24), [0, 0.58, 0.36]), 2);
  appendGeo(geos[0], transformGeo(makeCylinder(0.04, 0.09, 0.18, 6), [0, 0.54, 0.52], [Math.PI * 0.5, 0, 0]), 2);
  appendGeo(geos[0], transformGeo(makeBox(0.07, 0.13, 0.04), [0.09, 0.72, 0.32]), 2);
  appendGeo(geos[0], transformGeo(makeBox(0.07, 0.13, 0.04), [-0.09, 0.72, 0.32]), 2);
  appendGeo(geos[0], transformGeo(makeCylinder(0.09, 0.06, 0.36, 8), [0, 0.48, -0.48], [-1.15, 0, 0]), 3);

  // Cream chest & tail tip
  appendGeo(geos[1], transformGeo(makeBox(0.20, 0.18, 0.12), [0, 0.42, 0.28]), 1);
  appendGeo(geos[1], transformGeo(makeSphere(0.085, 8, 6), [0, 0.55, -0.64]), 3);

  // Dark legs/paws + nose + eyes
  appendGeo(geos[2], transformGeo(makeCylinder(0.045, 0.038, 0.34, 6), [0.11, 0.17, 0.22]), 4);
  appendGeo(geos[2], transformGeo(makeCylinder(0.045, 0.038, 0.34, 6), [-0.11, 0.17, 0.22]), 5);
  appendGeo(geos[2], transformGeo(makeCylinder(0.045, 0.038, 0.34, 6), [0.11, 0.17, -0.22]), 6);
  appendGeo(geos[2], transformGeo(makeCylinder(0.045, 0.038, 0.34, 6), [-0.11, 0.17, -0.22]), 7);
  appendGeo(geos[2], transformGeo(makeSphere(0.03, 6, 5), [0, 0.55, 0.62]), 2);
  appendGeo(geos[2], transformGeo(makeSphere(0.02, 6, 5), [0.07, 0.61, 0.48]), 2);
  appendGeo(geos[2], transformGeo(makeSphere(0.02, 6, 5), [-0.07, 0.61, 0.48]), 2);

  const q = (rx: number, ry = 0, rz = 0) => eulerToQuat(rx, ry, rz);
  const animations: AnimClipDef[] = [
    {
      name: 'Idle',
      channels: [
        { jointIndex: 3, path: 'rotation', times: [0, 0.6, 1.2, 1.8], values: [...q(0, 0, 0), ...q(0, 0.35, 0), ...q(0, -0.35, 0), ...q(0, 0, 0)] },
        { jointIndex: 2, path: 'rotation', times: [0, 0.9, 1.8], values: [...q(0, 0, 0), ...q(0.05, 0.2, 0), ...q(0, 0, 0)] },
      ],
    },
    {
      name: 'Walk',
      channels: [
        { jointIndex: 1, path: 'translation', times: [0, 0.2, 0.4, 0.6, 0.8], values: [0, 0.42, 0, 0, 0.45, 0, 0, 0.42, 0, 0, 0.45, 0, 0, 0.42, 0] },
        { jointIndex: 4, path: 'rotation', times: [0, 0.4, 0.8], values: [...q(0.5, 0, 0), ...q(-0.5, 0, 0), ...q(0.5, 0, 0)] },
        { jointIndex: 7, path: 'rotation', times: [0, 0.4, 0.8], values: [...q(0.5, 0, 0), ...q(-0.5, 0, 0), ...q(0.5, 0, 0)] },
        { jointIndex: 5, path: 'rotation', times: [0, 0.4, 0.8], values: [...q(-0.5, 0, 0), ...q(0.5, 0, 0), ...q(-0.5, 0, 0)] },
        { jointIndex: 6, path: 'rotation', times: [0, 0.4, 0.8], values: [...q(-0.5, 0, 0), ...q(0.5, 0, 0), ...q(-0.5, 0, 0)] },
      ],
    },
    {
      name: 'Trot',
      channels: [
        { jointIndex: 1, path: 'translation', times: [0, 0.12, 0.24, 0.36, 0.48], values: [0, 0.42, 0, 0, 0.48, 0, 0, 0.42, 0, 0, 0.48, 0, 0, 0.42, 0] },
        { jointIndex: 4, path: 'rotation', times: [0, 0.24, 0.48], values: [...q(0.75, 0, 0), ...q(-0.75, 0, 0), ...q(0.75, 0, 0)] },
        { jointIndex: 7, path: 'rotation', times: [0, 0.24, 0.48], values: [...q(0.75, 0, 0), ...q(-0.75, 0, 0), ...q(0.75, 0, 0)] },
        { jointIndex: 5, path: 'rotation', times: [0, 0.24, 0.48], values: [...q(-0.75, 0, 0), ...q(0.75, 0, 0), ...q(-0.75, 0, 0)] },
        { jointIndex: 6, path: 'rotation', times: [0, 0.24, 0.48], values: [...q(-0.75, 0, 0), ...q(0.75, 0, 0), ...q(-0.75, 0, 0)] },
      ],
    },
  ];

  return {
    outPath: 'public/assets/animals/fox.glb',
    name: 'Fox',
    materials,
    primitives: geos.map((g, i) => ({ geometry: g, materialIndex: i })),
    joints,
    animations,
  };
}

function buildBirdSpec(): ModelSpec {
  // 0 Root, 1 Body, 2 WingL, 3 WingR, 4 Tail, 5 Head
  const joints: JointDef[] = [
    { name: 'Root', parent: -1, translation: [0, 0, 0] },
    { name: 'Body', parent: 0, translation: [0, 0.16, 0] },
    { name: 'WingL', parent: 1, translation: [0.09, 0.04, 0] },
    { name: 'WingR', parent: 1, translation: [-0.09, 0.04, 0] },
    { name: 'Tail', parent: 1, translation: [0, 0.02, -0.18] },
    { name: 'Head', parent: 1, translation: [0, 0.12, 0.12] },
  ];

  const materials: MaterialDef[] = [
    { name: 'BirdBlue', baseColorFactor: [0.22, 0.62, 0.88, 1], roughnessFactor: 0.72, metallicFactor: 0.0 },
    { name: 'BirdBreast', baseColorFactor: [0.96, 0.88, 0.68, 1], roughnessFactor: 0.80, metallicFactor: 0.0 },
    { name: 'BirdBeak', baseColorFactor: [0.96, 0.72, 0.16, 1], roughnessFactor: 0.55, metallicFactor: 0.05 },
  ];

  const geos = materials.map(() => createEmptyGeo());
  appendGeo(geos[0], transformGeo(makeSphere(0.11, 10, 8), [0, 0.16, 0], [0, 0, 0], [0.9, 0.85, 1.35]), 1);
  appendGeo(geos[0], transformGeo(makeSphere(0.08, 8, 6), [0, 0.28, 0.13]), 5);
  appendGeo(geos[0], transformGeo(makeBox(0.28, 0.025, 0.14), [0.22, 0.20, 0]), 2);
  appendGeo(geos[0], transformGeo(makeBox(0.28, 0.025, 0.14), [-0.22, 0.20, 0]), 3);
  appendGeo(geos[0], transformGeo(makeBox(0.12, 0.02, 0.18), [0, 0.18, -0.24], [0.2, 0, 0]), 4);

  appendGeo(geos[1], transformGeo(makeSphere(0.085, 8, 6), [0, 0.13, 0.05]), 1);
  appendGeo(geos[2], transformGeo(makeCylinder(0.005, 0.03, 0.10, 6), [0, 0.27, 0.24], [Math.PI * 0.5, 0, 0]), 5);
  appendGeo(geos[2], transformGeo(makeCylinder(0.012, 0.012, 0.10, 5), [0.04, 0.05, 0]), 1);
  appendGeo(geos[2], transformGeo(makeCylinder(0.012, 0.012, 0.10, 5), [-0.04, 0.05, 0]), 1);

  const q = (rx: number, ry = 0, rz = 0) => eulerToQuat(rx, ry, rz);
  const animations: AnimClipDef[] = [
    {
      name: 'Perch',
      channels: [
        { jointIndex: 5, path: 'rotation', times: [0, 0.8, 1.6, 2.4], values: [...q(0, 0, 0), ...q(0.25, 0.35, 0), ...q(-0.1, -0.35, 0), ...q(0, 0, 0)] },
      ],
    },
    {
      name: 'Fly',
      channels: [
        { jointIndex: 2, path: 'rotation', times: [0, 0.14, 0.28], values: [...q(0, 0, 0.72), ...q(0, 0, -0.68), ...q(0, 0, 0.72)] },
        { jointIndex: 3, path: 'rotation', times: [0, 0.14, 0.28], values: [...q(0, 0, -0.72), ...q(0, 0, 0.68), ...q(0, 0, -0.72)] },
        { jointIndex: 1, path: 'translation', times: [0, 0.14, 0.28], values: [0, 0.16, 0, 0, 0.19, 0, 0, 0.16, 0] },
      ],
    },
    {
      name: 'Land',
      channels: [
        { jointIndex: 2, path: 'rotation', times: [0, 0.2, 0.5], values: [...q(0, 0, 0.85), ...q(0.2, 0, 0.4), ...q(0, 0, 0.05)] },
        { jointIndex: 3, path: 'rotation', times: [0, 0.2, 0.5], values: [...q(0, 0, -0.85), ...q(0.2, 0, -0.4), ...q(0, 0, -0.05)] },
        { jointIndex: 4, path: 'rotation', times: [0, 0.2, 0.5], values: [...q(0.45, 0, 0), ...q(0.2, 0, 0), ...q(0, 0, 0)] },
      ],
    },
  ];

  return {
    outPath: 'public/assets/animals/bird.glb',
    name: 'Bird',
    materials,
    primitives: geos.map((g, i) => ({ geometry: g, materialIndex: i })),
    joints,
    animations,
  };
}

function buildStaticProps(): ModelSpec[] {
  // 1. Pine tree
  const pineTrunk = transformGeo(makeCylinder(0.18, 0.34, 2.4, 8), [0, 1.2, 0]);
  const pineFoliage = createEmptyGeo();
  appendGeo(pineFoliage, transformGeo(makeCylinder(0.05, 1.85, 2.4, 9), [0, 2.7, 0]));
  appendGeo(pineFoliage, transformGeo(makeCylinder(0.05, 1.45, 2.1, 9), [0, 4.0, 0]));
  appendGeo(pineFoliage, transformGeo(makeCylinder(0.02, 0.98, 1.8, 9), [0, 5.2, 0]));

  // 2. Oak tree
  const oakTrunk = createEmptyGeo();
  appendGeo(oakTrunk, transformGeo(makeCylinder(0.24, 0.40, 2.6, 8), [0, 1.3, 0]));
  appendGeo(oakTrunk, transformGeo(makeCylinder(0.12, 0.18, 1.2, 6), [0.42, 2.4, 0.15], [0, 0, -0.6]));
  appendGeo(oakTrunk, transformGeo(makeCylinder(0.10, 0.16, 1.1, 6), [-0.38, 2.3, -0.18], [0, 0, 0.55]));
  const oakCanopy = createEmptyGeo();
  appendGeo(oakCanopy, transformGeo(makeSphere(1.45, 10, 8, 0.08), [0, 3.6, 0]));
  appendGeo(oakCanopy, transformGeo(makeSphere(1.05, 9, 7, 0.08), [0.95, 3.15, 0.35]));
  appendGeo(oakCanopy, transformGeo(makeSphere(1.00, 9, 7, 0.08), [-0.90, 3.10, -0.35]));
  appendGeo(oakCanopy, transformGeo(makeSphere(0.95, 9, 7, 0.08), [0.15, 3.25, -0.95]));

  // 3. Palm tree
  const palmTrunk = createEmptyGeo();
  const segs = 5;
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    appendGeo(
      palmTrunk,
      transformGeo(
        makeCylinder(0.22 - t * 0.08, 0.25 - t * 0.08, 1.1, 7),
        [Math.sin(t * 0.9) * 0.65, 0.52 + i * 0.92, 0],
        [0, 0, -0.16 - t * 0.14]
      )
    );
  }
  const palmFronds = createEmptyGeo();
  const topX = Math.sin(0.9) * 0.65 + 0.12;
  const topY = 0.52 + (segs - 1) * 0.92 + 0.45;
  for (let f = 0; f < 6; f++) {
    const ang = (f / 6) * Math.PI * 2;
    const fx = Math.cos(ang) * 1.15;
    const fz = Math.sin(ang) * 1.15;
    appendGeo(
      palmFronds,
      transformGeo(makeBox(2.2, 0.08, 0.58), [topX + fx, topY - 0.12, fz], [0.22, -ang, -0.26])
    );
  }
  const coconuts = createEmptyGeo();
  appendGeo(coconuts, transformGeo(makeSphere(0.16, 7, 6), [topX + 0.15, topY - 0.25, 0.15]));
  appendGeo(coconuts, transformGeo(makeSphere(0.15, 7, 6), [topX - 0.15, topY - 0.28, -0.10]));

  // 4. Bush
  const bushLeaves = createEmptyGeo();
  appendGeo(bushLeaves, transformGeo(makeSphere(0.62, 9, 7, 0.09), [0, 0.45, 0]));
  appendGeo(bushLeaves, transformGeo(makeSphere(0.48, 8, 6, 0.08), [0.42, 0.36, 0.18]));
  appendGeo(bushLeaves, transformGeo(makeSphere(0.45, 8, 6, 0.08), [-0.38, 0.35, -0.16]));
  const bushBerries = createEmptyGeo();
  appendGeo(bushBerries, transformGeo(makeSphere(0.07, 6, 5), [0.35, 0.62, 0.46]));
  appendGeo(bushBerries, transformGeo(makeSphere(0.07, 6, 5), [-0.28, 0.72, 0.38]));
  appendGeo(bushBerries, transformGeo(makeSphere(0.07, 6, 5), [0.12, 0.85, -0.35]));

  // 5. Coastal rock
  const coastalRock = makeSphere(0.95, 9, 7, 0.18);
  const coastalRockFlat = transformGeo(coastalRock, [0, 0.42, 0], [0.2, 0.5, 0], [1.25, 0.65, 1.05]);
  recomputeNormals(coastalRockFlat);

  // 6. Cliff rock
  const cliffRock = makeSphere(1.2, 7, 5, 0.24);
  const cliffRockShaped = transformGeo(cliffRock, [0, 0.78, 0], [0.1, 0.8, 0.15], [1.15, 1.15, 0.95]);
  recomputeNormals(cliffRockShaped);

  // 7. Trail Signpost
  const signPostWood = createEmptyGeo();
  appendGeo(signPostWood, transformGeo(makeCylinder(0.09, 0.11, 2.2, 7), [0, 1.1, 0]));
  const signBoard = createEmptyGeo();
  appendGeo(signBoard, transformGeo(makeBox(0.92, 0.26, 0.07), [0.22, 1.85, 0.10], [0, 0.12, 0.04]));
  appendGeo(signBoard, transformGeo(makeBox(0.84, 0.24, 0.07), [-0.18, 1.48, 0.10], [0, -0.16, -0.03]));

  return [
    {
      outPath: 'public/assets/vegetation/pine_tree.glb',
      name: 'PineTree',
      materials: [
        { name: 'PineBark', baseColorFactor: [0.40, 0.26, 0.16, 1], roughnessFactor: 0.90, metallicFactor: 0.0 },
        { name: 'PineNeedles', baseColorFactor: [0.14, 0.45, 0.24, 1], roughnessFactor: 0.80, metallicFactor: 0.0 },
      ],
      primitives: [
        { geometry: pineTrunk, materialIndex: 0 },
        { geometry: pineFoliage, materialIndex: 1 },
      ],
    },
    {
      outPath: 'public/assets/vegetation/oak_tree.glb',
      name: 'OakTree',
      materials: [
        { name: 'OakBark', baseColorFactor: [0.46, 0.30, 0.18, 1], roughnessFactor: 0.88, metallicFactor: 0.0 },
        { name: 'OakCanopy', baseColorFactor: [0.25, 0.62, 0.24, 1], roughnessFactor: 0.78, metallicFactor: 0.0 },
      ],
      primitives: [
        { geometry: oakTrunk, materialIndex: 0 },
        { geometry: oakCanopy, materialIndex: 1 },
      ],
    },
    {
      outPath: 'public/assets/vegetation/palm_tree.glb',
      name: 'PalmTree',
      materials: [
        { name: 'PalmTrunk', baseColorFactor: [0.58, 0.43, 0.26, 1], roughnessFactor: 0.88, metallicFactor: 0.0 },
        { name: 'PalmFronds', baseColorFactor: [0.28, 0.68, 0.24, 1], roughnessFactor: 0.74, metallicFactor: 0.0 },
        { name: 'Coconut', baseColorFactor: [0.34, 0.20, 0.10, 1], roughnessFactor: 0.82, metallicFactor: 0.0 },
      ],
      primitives: [
        { geometry: palmTrunk, materialIndex: 0 },
        { geometry: palmFronds, materialIndex: 1 },
        { geometry: coconuts, materialIndex: 2 },
      ],
    },
    {
      outPath: 'public/assets/vegetation/bush.glb',
      name: 'Bush',
      materials: [
        { name: 'BushLeaf', baseColorFactor: [0.22, 0.58, 0.22, 1], roughnessFactor: 0.82, metallicFactor: 0.0 },
        { name: 'BushBerry', baseColorFactor: [0.92, 0.35, 0.32, 1], roughnessFactor: 0.45, metallicFactor: 0.05 },
      ],
      primitives: [
        { geometry: bushLeaves, materialIndex: 0 },
        { geometry: bushBerries, materialIndex: 1 },
      ],
    },
    {
      outPath: 'public/assets/environment/rock_coastal.glb',
      name: 'CoastalRock',
      materials: [
        { name: 'SandstoneRock', baseColorFactor: [0.64, 0.59, 0.52, 1], roughnessFactor: 0.88, metallicFactor: 0.02 },
      ],
      primitives: [{ geometry: coastalRockFlat, materialIndex: 0 }],
    },
    {
      outPath: 'public/assets/environment/rock_cliff.glb',
      name: 'CliffRock',
      materials: [
        { name: 'GraniteCliff', baseColorFactor: [0.46, 0.49, 0.54, 1], roughnessFactor: 0.86, metallicFactor: 0.04 },
      ],
      primitives: [{ geometry: cliffRockShaped, materialIndex: 0 }],
    },
    {
      outPath: 'public/assets/environment/signpost.glb',
      name: 'Signpost',
      materials: [
        { name: 'PostWood', baseColorFactor: [0.44, 0.28, 0.16, 1], roughnessFactor: 0.86, metallicFactor: 0.0 },
        { name: 'PlaqueWood', baseColorFactor: [0.76, 0.58, 0.36, 1], roughnessFactor: 0.78, metallicFactor: 0.0 },
      ],
      primitives: [
        { geometry: signPostWood, materialIndex: 0 },
        { geometry: signBoard, materialIndex: 1 },
      ],
    },
  ];
}

function main() {
  const specs: ModelSpec[] = [
    buildExplorerSpec(),
    buildDeerSpec(),
    buildRabbitSpec(),
    buildFoxSpec(),
    buildBirdSpec(),
    ...buildStaticProps(),
  ];

  for (const spec of specs) {
    const absPath = path.resolve(process.cwd(), spec.outPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    const buf = buildGlb(spec);
    fs.writeFileSync(absPath, buf);
    const triCount = spec.primitives.reduce((acc, p) => acc + p.geometry.indices.length / 3, 0);
    console.log(
      `Generated ${spec.outPath} (${(buf.length / 1024).toFixed(1)} KB, ${triCount} tris${
        spec.animations ? `, ${spec.animations.length} clips` : ''
      })`
    );
  }
}

main();
