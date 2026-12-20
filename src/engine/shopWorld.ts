import * as THREE from 'three';
import { SHOP_STATIONS, WHEEL_REWARDS } from '../data/shopData';
import { ShopStationId } from '../data/types';

export interface ShopCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ShopWorldHandle {
  group: THREE.Group;
  floorMesh: THREE.Mesh;
  floorMeshes: THREE.Mesh[];
  stationHitMeshes: THREE.Mesh[];
  colliders: ShopCollider[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  update: (dt: number, elapsed: number, playerX: number, playerZ: number) => void;
  setWalkMarker: (x: number, z: number, visible: boolean) => void;
  spinWheelVisual: (durationSec?: number) => void;
  dispose: () => void;
}

function makeWoodFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5a3f28';
    ctx.fillRect(0, 0, 512, 512);
    const rows = 8;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * 128;
      for (let k = -1; k < 3; k++) {
        const x = k * 256 + offset;
        const y = r * rh;
        const shade = ((r * 7 + k * 13) & 7) * 5 - 16;
        const R = Math.min(255, Math.max(0, 118 + shade));
        const G = Math.min(255, Math.max(0, 82 + Math.round(shade * 0.72)));
        const B = Math.min(255, Math.max(0, 50 + Math.round(shade * 0.5)));
        ctx.fillStyle = `rgb(${R},${G},${B})`;
        ctx.fillRect(x + 2, y + 2, 252, rh - 4);
        ctx.strokeStyle = 'rgba(38,24,12,0.18)';
        ctx.lineWidth = 1.5;
        for (let g = 0; g < 5; g++) {
          const gy = y + 8 + g * 11;
          ctx.beginPath();
          ctx.moveTo(x + 4, gy);
          ctx.bezierCurveTo(x + 80, gy + ((g % 2) * 3 - 1.5), x + 170, gy - 2, x + 250, gy);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(20,12,6,0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, 254, rh - 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAniso;
  return tex;
}

function makePlazaTileTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#252f42';
    ctx.fillRect(0, 0, 512, 512);
    const step = 64;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        const shade = ((x / step) * 7 + (y / step) * 11) % 3;
        ctx.fillStyle = shade === 0 ? '#2f3b52' : shade === 1 ? '#293449' : '#33415a';
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 4, y + 4, step - 8, step - 8);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 12);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#181e2a';
    ctx.fillRect(0, 0, 512, 256);
    // subtle asphalt speckle
    for (let i = 0; i < 1600; i++) {
      const x = (i * 97) % 512;
      const y = (i * 53) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.14)';
      ctx.fillRect(x, y, 2, 2);
    }
    // Edge white lines
    ctx.fillStyle = 'rgba(241,245,249,0.5)';
    ctx.fillRect(0, 14, 512, 6);
    ctx.fillRect(0, 236, 512, 6);
    // Center dashed yellow line
    ctx.fillStyle = '#eab308';
    for (let x = 16; x < 512; x += 64) {
      ctx.fillRect(x, 124, 34, 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(10, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeWallSlatTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#141923';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = '#242d3d';
      ctx.fillRect(x + 2, 0, 10, 256);
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(x + 2, 0, 2, 256);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeBuildingWindowTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#111a2c';
    ctx.fillRect(0, 0, 256, 512);
    for (let y = 14; y < 500; y += 26) {
      for (let x = 14; x < 242; x += 28) {
        const lit = ((x * 7 + y * 13) % 11) < 5;
        ctx.fillStyle = lit
          ? (x + y) % 3 === 0
            ? '#fde68a'
            : (x + y) % 2 === 0
            ? '#93c5fd'
            : '#f5d0fe'
          : '#0b1220';
        ctx.fillRect(x, y, 16, 14);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeSignTexture(
  title: string,
  subtitle: string,
  accent: string,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c1322';
    ctx.fillRect(0, 0, 512, 144);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 7;
    ctx.strokeRect(6, 6, 500, 132);
    ctx.fillStyle = accent;
    ctx.fillRect(26, 26, 9, 92);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 52, 58);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 21px sans-serif';
    ctx.fillText(subtitle, 52, 102);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makePosterTexture(
  title: string,
  accent1: string,
  accent2: string,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 356;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 256, 356);
    g.addColorStop(0, accent1);
    g.addColorStop(1, accent2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 356);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(128, 165, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(128, 165, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(66, 165);
    ctx.lineTo(190, 165);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(128, 165, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(9,13,22,0.85)';
    ctx.fillRect(18, 272, 220, 58);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POKÉVAULT', 128, 294);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(title, 128, 318);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeWheelTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    const cx = 256;
    const cy = 256;
    const r = 244;
    const n = WHEEL_REWARDS.length;
    const step = (Math.PI * 2) / n;
    for (let i = 0; i < n; i++) {
      const a0 = i * step;
      const a1 = a0 + step;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = WHEEL_REWARDS[i].color;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a0 + step / 2);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(WHEEL_REWARDS[i].label, r - 24, 0);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#fbbf24';
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function buildShopNpc(
  shirtColor: string,
  hairColor: string,
  apronColor: string | null,
  x: number,
  z: number,
  rotY: number
): { root: THREE.Group; head: THREE.Group; baseX: number; baseZ: number; roam?: boolean } {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = rotY;

  const skinMat = new THREE.MeshStandardMaterial({ color: '#f1c29b', roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.82 });

  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.78, 8), pantsMat);
  leftLeg.position.set(-0.14, 0.39, 0);
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 0.14;
  root.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.7, 0.28), shirtMat);
  torso.position.y = 1.13;
  root.add(torso);

  if (apronColor) {
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.56, 0.05),
      new THREE.MeshStandardMaterial({ color: apronColor, roughness: 0.85 })
    );
    apron.position.set(0, 1.02, 0.15);
    root.add(apron);
  }

  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.62, 8), shirtMat);
  leftArm.position.set(-0.36, 1.12, 0.04);
  leftArm.rotation.z = 0.12;
  const rightArm = leftArm.clone();
  rightArm.position.x = 0.36;
  rightArm.rotation.z = -0.12;
  root.add(leftArm, rightArm);

  const head = new THREE.Group();
  head.position.set(0, 1.66, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.34), skinMat);
  const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.38), hairMat);
  hairCap.position.set(0, 0.16, -0.02);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
  const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), eyeMat);
  lEye.position.set(-0.08, 0.02, 0.17);
  const rEye = lEye.clone();
  rEye.position.x = 0.08;
  head.add(skull, hairCap, lEye, rEye);

  root.add(head);
  return { root, head, baseX: x, baseZ: z };
}

function buildPlanter(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.3, 0.58, 12),
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.72, metalness: 0.15 })
  );
  pot.position.y = 0.29;
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.06, 12),
    new THREE.MeshStandardMaterial({ color: '#2b1e14', roughness: 0.95 })
  );
  soil.position.y = 0.56;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.065, 1.05, 7),
    new THREE.MeshStandardMaterial({ color: '#5b3b24', roughness: 0.9 })
  );
  trunk.position.y = 1.05;
  const leafMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.68 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.72 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), leafMat);
  c1.position.set(0, 1.65, 0);
  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), leafMat2);
  c2.position.set(0.24, 1.48, 0.16);
  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), leafMat);
  c3.position.set(-0.22, 1.42, -0.14);
  g.add(pot, soil, trunk, c1, c2, c3);
  return g;
}

function buildCityCar(bodyColor: string, x: number, z: number, dir: 1 | -1): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.25, metalness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.12, metalness: 0.8 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#0b0f17', roughness: 0.9 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.52, 3.2), bodyMat);
  chassis.position.y = 0.48;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.48, 1.65), glassMat);
  cabin.position.set(0, 0.94, -0.15);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.1, 1.5), bodyMat);
  roof.position.set(0, 1.2, -0.15);

  const wGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.18, 10);
  for (const [wx, wz] of [[-0.78, 1.0], [0.78, 1.0], [-0.78, -1.0], [0.78, -1.0]] as const) {
    const w = new THREE.Mesh(wGeo, wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.26, wz);
    g.add(w);
  }

  const headMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  for (const lx of [-0.52, 0.52]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), headMat);
    hl.position.set(lx, 0.52, 1.61);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), tailMat);
    tl.position.set(lx, 0.52, -1.61);
    g.add(hl, tl);
  }
  g.add(chassis, cabin, roof);
  return g;
}

export function createShopWorld(maxAniso: number): ShopWorldHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  const stationHitMeshes: THREE.Mesh[] = [];
  const floorMeshes: THREE.Mesh[] = [];
  const beaconRings = new Map<ShopStationId, THREE.Mesh>();
  const colliders: ShopCollider[] = [];
  const tmpM = new THREE.Matrix4();
  const tmpColor = new THREE.Color();

  const roomW = 16.8;
  const roomD = 16.4;
  const wallH = 5.6;

  // ── Shared PBR Materials ────────────────────────────────────────────────
  const woodFloorTex = track(makeWoodFloorTexture(maxAniso));
  const plazaTex = track(makePlazaTileTexture(maxAniso));
  const roadTex = track(makeRoadTexture(maxAniso));
  const slatTex = track(makeWallSlatTexture(maxAniso));
  const winTex = track(makeBuildingWindowTexture(maxAniso));

  const floorMat = track(
    new THREE.MeshStandardMaterial({ map: woodFloorTex, roughness: 0.42, metalness: 0.1 })
  );
  const plazaMat = track(
    new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.72, metalness: 0.1 })
  );
  const roadMat = track(
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85, metalness: 0.08 })
  );
  const wallMat = track(
    new THREE.MeshStandardMaterial({ map: slatTex, roughness: 0.76, metalness: 0.14 })
  );
  const exteriorWallMat = track(
    new THREE.MeshStandardMaterial({ color: '#1b2436', roughness: 0.68, metalness: 0.2 })
  );
  const oakMat = track(new THREE.MeshStandardMaterial({ color: '#6b4728', roughness: 0.54, metalness: 0.05 }));
  const darkOakMat = track(new THREE.MeshStandardMaterial({ color: '#382414', roughness: 0.62, metalness: 0.06 }));
  const brassMat = track(new THREE.MeshStandardMaterial({ color: '#d4a34a', roughness: 0.22, metalness: 0.94 }));
  const marbleMat = track(new THREE.MeshStandardMaterial({ color: '#1c2433', roughness: 0.22, metalness: 0.35 }));
  const slateMat = track(new THREE.MeshStandardMaterial({ color: '#141c2b', roughness: 0.52, metalness: 0.38 }));
  const stoneMat = track(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.78, metalness: 0.08 }));
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#bfe3ff',
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      clearcoat: 1,
    })
  );
  const ceilingMat = track(new THREE.MeshStandardMaterial({ color: '#0f141e', roughness: 0.92 }));

  // ── 1. SHOP INTERIOR FLOOR, CEILING, BEAMS & RUNNER RUG ─────────────────
  const floorGeo = track(new THREE.PlaneGeometry(roomW, roomD));
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, 0.01, 0);
  floorMesh.receiveShadow = true;
  floorMesh.userData.shopFloor = true;
  group.add(floorMesh);
  floorMeshes.push(floorMesh);

  const ceiling = new THREE.Mesh(floorGeo, ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, wallH, 0);
  group.add(ceiling);

  // Coffered dark-oak ceiling beams
  for (const bx of [-5.2, 0, 5.2]) {
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.26, roomD)), darkOakMat);
    beam.position.set(bx, wallH - 0.13, 0);
    group.add(beam);
  }
  for (const bz of [-4.2, 0.4, 4.8]) {
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.22, 0.28)), darkOakMat);
    beam.position.set(0, wallH - 0.11, bz);
    group.add(beam);
  }

  // Brass-framed runner rug from entrance straight to Boutique
  const rugBorder = new THREE.Mesh(track(new THREE.BoxGeometry(3.5, 0.022, 10.6)), brassMat);
  rugBorder.position.set(0, 0.018, 2.8);
  const rug = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.32, 0.028, 10.4)),
    track(new THREE.MeshStandardMaterial({ color: '#1b263b', roughness: 0.96 }))
  );
  rug.position.set(0, 0.021, 2.8);
  rug.receiveShadow = true;
  group.add(rugBorder, rug);

  // ── 2. SHOP WALLS, GLASS STOREFRONT & OPEN ENTRANCE DOORWAY ─────────────
  const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(roomW + 0.4, wallH, 0.4)), wallMat);
  backWall.position.set(0, wallH / 2, -roomD / 2);
  const leftWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, wallH, roomD)), wallMat);
  leftWall.position.set(-roomW / 2, wallH / 2, 0);
  const rightWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, wallH, roomD)), wallMat);
  rightWall.position.set(roomW / 2, wallH / 2, 0);
  group.add(backWall, leftWall, rightWall);

  // Exterior flagship roof fascia + towering rooftop sign facing the City!
  const shopRoof = new THREE.Mesh(track(new THREE.BoxGeometry(roomW + 1.2, 0.9, roomD + 1.2)), exteriorWallMat);
  shopRoof.position.set(0, wallH + 0.45, 0);
  const shopCrownTrim = new THREE.Mesh(track(new THREE.BoxGeometry(roomW + 1.35, 0.14, roomD + 1.35)), brassMat);
  shopCrownTrim.position.set(0, wallH + 0.92, 0);
  group.add(shopRoof, shopCrownTrim);

  // Exterior marquee sign over front doors facing the City Boulevard
  const marqueeTex = track(makeSignTexture('POKÉVAULT', 'FLAGSHIP CARD SHOP · OPEN 24/7', '#fbbf24', maxAniso));
  const marqueeSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.6, 1.85, 0.35)),
    [slateMat, slateMat, slateMat, slateMat, track(new THREE.MeshBasicMaterial({ map: marqueeTex })), slateMat]
  );
  marqueeSign.position.set(0, wallH + 1.9, roomD / 2 + 0.45);
  group.add(marqueeSign);

  // Front wall split around wide OPEN glass double doorway (x: -2.4..2.4 is walkable!)
  const frontGlassL = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, wallH - 0.6, 0.16)), glassMat);
  frontGlassL.position.set(-5.4, wallH / 2, roomD / 2);
  const frontGlassR = frontGlassL.clone();
  frontGlassR.position.x = 5.4;
  // Low stone kick walls + mullions on glass storefront
  const kickL = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, 0.72, 0.34)), marbleMat);
  kickL.position.set(-5.45, 0.36, roomD / 2);
  const kickR = kickL.clone();
  kickR.position.x = 5.45;
  const headerBar = new THREE.Mesh(track(new THREE.BoxGeometry(roomW + 0.4, 0.68, 0.42)), slateMat);
  headerBar.position.set(0, wallH - 0.34, roomD / 2);
  for (const mx of [-8.2, -5.4, -2.55, 2.55, 5.4, 8.2]) {
    const mullion = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, wallH, 0.28)), brassMat);
    mullion.position.set(mx, wallH / 2, roomD / 2);
    group.add(mullion);
  }
  // Open sliding glass doors tucked neatly at doorway edges
  const doorL = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 3.6, 0.08)), glassMat);
  doorL.position.set(-3.0, 1.8, roomD / 2 + 0.12);
  const doorR = doorL.clone();
  doorR.position.x = 3.0;
  // Door welcome arch glow strip
  const doorGlow = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.1, 0.12, 0.26)),
    track(new THREE.MeshBasicMaterial({ color: '#fde047' }))
  );
  doorGlow.position.set(0, 3.65, roomD / 2);
  group.add(frontGlassL, frontGlassR, kickL, kickR, headerBar, doorL, doorR, doorGlow);

  // Storefront wall colliders (leaving center x:-2.2..2.2 OPEN to walk outside!)
  colliders.push({ minX: -8.6, maxX: -2.4, minZ: 7.75, maxZ: 8.35 });
  colliders.push({ minX: 2.4, maxX: 8.6, minZ: 7.75, maxZ: 8.35 });
  // Shop outer side & back walls
  colliders.push({ minX: -8.8, maxX: -8.1, minZ: -8.4, maxZ: 8.3 });
  colliders.push({ minX: 8.1, maxX: 8.8, minZ: -8.4, maxZ: 8.3 });
  colliders.push({ minX: -8.8, maxX: 8.8, minZ: -8.6, maxZ: -7.9 });

  // Brass baseboard trim inside shop
  const bbBack = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.18, 0.44)), brassMat);
  bbBack.position.set(0, 0.09, -roomD / 2);
  const bbLeft = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.18, roomD)), brassMat);
  bbLeft.position.set(-roomW / 2, 0.09, 0);
  const bbRight = bbLeft.clone();
  bbRight.position.x = roomW / 2;
  group.add(bbBack, bbLeft, bbRight);

  // Instanced Ceiling Linear LED Panels
  const ledGeo = track(new THREE.BoxGeometry(2.6, 0.08, 0.22));
  const ledMat = track(new THREE.MeshBasicMaterial({ color: '#fef3c7' }));
  const ledMesh = new THREE.InstancedMesh(ledGeo, ledMat, 9);
  let idx = 0;
  for (const lx of [-4.8, 0, 4.8]) {
    for (const lz of [-4.6, 0, 4.6]) {
      tmpM.makeTranslation(lx, wallH - 0.06, lz);
      ledMesh.setMatrixAt(idx++, tmpM);
    }
  }
  ledMesh.instanceMatrix.needsUpdate = true;
  ledMesh.computeBoundingSphere();
  group.add(ledMesh);

  // Decorative Set Release Posters mounted on interior walls!
  const posterSpecs: Array<[string, string, string, number, number, number, number]> = [
    ['GALAXY SECRET', '#312e81', '#a855f7', -8.12, 3.0, -1.6, Math.PI / 2],
    ['PRISMATIC TERA', '#0e7490', '#ec4899', -8.12, 3.0, 4.6, Math.PI / 2],
    ['RAINBOW RARE', '#be185d', '#f59e0b', 8.12, 3.0, -1.6, -Math.PI / 2],
    ['GOLD VAULT', '#78350f', '#eab308', 8.12, 3.0, 4.6, -Math.PI / 2],
  ];
  for (const [title, c1, c2, px, py, pz, ry] of posterSpecs) {
    const pTex = track(makePosterTexture(title, c1, c2, maxAniso));
    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 1.62, 0.08)), brassMat);
    const art = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.06, 1.5)),
      track(new THREE.MeshBasicMaterial({ map: pTex }))
    );
    art.position.z = 0.045;
    const pg = new THREE.Group();
    pg.add(frame, art);
    pg.position.set(px, py, pz);
    pg.rotation.y = ry;
    group.add(pg);
  }

  // Helper to attach station sign + floor beacon + raycast hit box
  const addStationChrome = (
    id: ShopStationId,
    title: string,
    subtitle: string,
    accent: string,
    signPos: [number, number, number],
    signRotY: number,
    hitPos: [number, number, number],
    hitSize: [number, number, number]
  ) => {
    const signTex = track(makeSignTexture(title, subtitle, accent, maxAniso));
    const sign = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.2, 0.9, 0.14)),
      [slateMat, slateMat, slateMat, slateMat, track(new THREE.MeshBasicMaterial({ map: signTex })), slateMat]
    );
    sign.position.set(signPos[0], signPos[1], signPos[2]);
    sign.rotation.y = signRotY;
    group.add(sign);

    const meta = SHOP_STATIONS.find((s) => s.id === id);
    if (meta) {
      const ring = new THREE.Mesh(
        track(new THREE.RingGeometry(0.75, 0.94, 32)),
        track(
          new THREE.MeshBasicMaterial({
            color: accent,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.45,
          })
        )
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(meta.spotX, 0.045, meta.spotZ);
      group.add(ring);
      beaconRings.set(id, ring);
    }

    const hit = new THREE.Mesh(
      track(new THREE.BoxGeometry(hitSize[0], hitSize[1], hitSize[2])),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hit.position.set(hitPos[0], hitPos[1], hitPos[2]);
    hit.userData.stationId = id;
    group.add(hit);
    stationHitMeshes.push(hit);
  };

  // ── 3. SHOP INTERIOR: BOOSTER BOUTIQUE (Center) ─────────────────────────
  const boutique = new THREE.Group();
  const mainCounter = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 1.08, 1.32)), oakMat);
  mainCounter.position.set(0, 0.54, -2.1);
  mainCounter.castShadow = true;
  mainCounter.receiveShadow = true;
  const counterTop = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, 0.12, 1.5)), marbleMat);
  counterTop.position.set(0, 1.14, -2.1);
  const counterToe = new THREE.Mesh(track(new THREE.BoxGeometry(5.66, 0.12, 1.38)), brassMat);
  counterToe.position.set(0, 0.06, -2.1);
  const counterTrim = new THREE.Mesh(track(new THREE.BoxGeometry(5.68, 0.08, 1.38)), brassMat);
  counterTrim.position.set(0, 0.98, -2.1);

  // Backlit 3-tier Booster Box Display Wall (36 instanced colorful boxes!)
  const shelfBack = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, 3.05, 0.55)), darkOakMat);
  shelfBack.position.set(0, 1.525, -4.15);
  const shelfGlow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(5.4, 2.75)),
    track(new THREE.MeshBasicMaterial({ color: '#1e293b' }))
  );
  shelfGlow.position.set(0, 1.55, -3.86);
  boutique.add(mainCounter, counterTop, counterToe, counterTrim, shelfBack, shelfGlow);

  const boxGeo = track(new THREE.BoxGeometry(0.46, 0.34, 0.32));
  const boxMat = track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.28, metalness: 0.32 }));
  const boxPalette = [
    '#f59e0b', '#38bdf8', '#a855f7', '#ef4444', '#10b981', '#ec4899',
    '#6366f1', '#eab308', '#06b6d4', '#f97316', '#8b5cf6', '#14b8a6',
  ];
  const shelfBoxes = new THREE.InstancedMesh(boxGeo, boxMat, 36);
  let bIdx = 0;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 9; col++) {
      tmpM.makeTranslation(-2.3 + col * 0.575, 0.8 + row * 0.62, -3.75);
      shelfBoxes.setMatrixAt(bIdx, tmpM);
      shelfBoxes.setColorAt(bIdx, tmpColor.set(boxPalette[bIdx % boxPalette.length]));
      bIdx++;
    }
  }
  shelfBoxes.instanceMatrix.needsUpdate = true;
  if (shelfBoxes.instanceColor) shelfBoxes.instanceColor.needsUpdate = true;
  shelfBoxes.computeBoundingSphere();
  boutique.add(shelfBoxes);

  // Dual POS monitor terminals + foil pack hanging display on counter
  for (const mx of [-1.75, 1.75]) {
    const monBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.16, 0.24)), slateMat);
    monBase.position.set(mx, 1.26, -2.05);
    const monScreen = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.68, 0.42, 0.05)),
      track(new THREE.MeshBasicMaterial({ color: mx < 0 ? '#fbbf24' : '#38bdf8' }))
    );
    monScreen.position.set(mx, 1.52, -2.05);
    monScreen.rotation.x = -0.18;
    boutique.add(monBase, monScreen);
  }
  const counterRack = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.48, 0.4)), glassMat);
  counterRack.position.set(0, 1.44, -2.05);
  boutique.add(counterRack);

  // 3 hanging brass pendant lamps
  for (const px of [-2.0, 0, 2.0]) {
    const cord = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 1.95, 6)), slateMat);
    cord.position.set(px, wallH - 0.98, -2.1);
    const shade = new THREE.Mesh(track(new THREE.ConeGeometry(0.32, 0.24, 16, 1, true)), brassMat);
    shade.position.set(px, wallH - 1.95, -2.1);
    const bulb = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.1, 10, 10)),
      track(new THREE.MeshBasicMaterial({ color: '#fef08a' }))
    );
    bulb.position.set(px, wallH - 2.04, -2.1);
    boutique.add(cord, shade, bulb);
  }
  group.add(boutique);
  colliders.push({ minX: -3.0, maxX: 3.0, minZ: -2.95, maxZ: -1.35 });
  colliders.push({ minX: -3.0, maxX: 3.0, minZ: -4.55, maxZ: -3.55 });
  addStationChrome('boutique', 'BOOSTER BOUTIQUE', '12 Sets · Boxes · Upgrades', '#f59e0b', [0, 3.85, -3.8], 0, [0, 1.7, -2.3], [5.8, 3.4, 2.2]);

  // ── 4. SHOP INTERIOR: SINGLES & BUYBACK VITRINES (Left Wall) ────────────
  const singles = new THREE.Group();
  const sBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.55, 0.88, 4.8)), darkOakMat);
  sBase.position.set(-6.75, 0.44, 1.6);
  const sVelvet = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.3, 0.06, 4.5)),
    track(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.96 }))
  );
  sVelvet.position.set(-6.75, 0.9, 1.6);
  const sGlass = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.7, 4.68)), glassMat);
  sGlass.position.set(-6.75, 1.24, 1.6);
  const sBrassTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.54, 0.06, 4.74)), brassMat);
  sBrassTop.position.set(-6.75, 1.6, 1.6);
  singles.add(sBase, sVelvet, sGlass, sBrassTop);

  // 16 Glowing rare display cards (2 angled rows!)
  const cardMiniColors = ['#fde047', '#f472b6', '#67e8f9', '#a855f7', '#fbbf24', '#38bdf8', '#f9a8d4', '#818cf8'];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 8; i++) {
      const miniCard = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.03, 0.34, 0.24)),
        track(
          new THREE.MeshStandardMaterial({
            color: cardMiniColors[(i + row * 3) % cardMiniColors.length],
            emissive: cardMiniColors[(i + row * 3) % cardMiniColors.length],
            emissiveIntensity: 0.35,
            roughness: 0.16,
            metalness: 0.85,
          })
        )
      );
      miniCard.position.set(row === 0 ? -6.45 : -6.95, row === 0 ? 1.09 : 1.24, -0.25 + i * 0.52);
      miniCard.rotation.z = -0.36;
      singles.add(miniCard);
    }
  }
  group.add(singles);
  colliders.push({ minX: -7.95, maxX: -5.65, minZ: -1.0, maxZ: 4.2 });
  addStationChrome('singles', 'SINGLES & SELL', 'Daily Rare Singles · Buyback', '#38bdf8', [-8.0, 3.25, 1.6], Math.PI / 2, [-6.65, 1.35, 1.6], [2.0, 2.7, 5.0]);

  // ── 5. SHOP INTERIOR: GRADING LAB (Right Wall) ──────────────────────────
  const lab = new THREE.Group();
  const labDesk = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 1.08, 3.6)), slateMat);
  labDesk.position.set(6.75, 0.54, 1.6);
  const labTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.68, 0.08, 3.68)),
    track(new THREE.MeshBasicMaterial({ color: '#22d3ee' }))
  );
  labTrim.position.set(6.75, 1.09, 1.6);
  const scannerPad = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.58, 0.65, 0.08, 24)),
    track(new THREE.MeshBasicMaterial({ color: '#0891b2' }))
  );
  scannerPad.position.set(6.75, 1.17, 1.6);

  // Stack of graded slabs beside scanner
  const slabGeo = track(new THREE.BoxGeometry(0.42, 0.08, 0.56));
  const slabInstMat = track(new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.16, metalness: 0.35 }));
  const slabStack = new THREE.InstancedMesh(slabGeo, slabInstMat, 8);
  for (let i = 0; i < 8; i++) {
    tmpM.makeTranslation(6.75 + (i % 2 === 0 ? -0.02 : 0.02), 1.18 + i * 0.085, 0.45);
    slabStack.setMatrixAt(i, tmpM);
  }
  slabStack.instanceMatrix.needsUpdate = true;
  slabStack.computeBoundingSphere();

  // Floating rotating GEM MINT 10 Slab
  const floatingSlab = new THREE.Group();
  floatingSlab.position.set(6.75, 1.98, 1.6);
  const slabCase = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.94, 0.62)), glassMat);
  const slabCard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.04, 0.66, 0.46)),
    track(
      new THREE.MeshStandardMaterial({
        color: '#fde047',
        emissive: '#f59e0b',
        emissiveIntensity: 0.4,
        metalness: 0.92,
        roughness: 0.15,
      })
    )
  );
  const slabLabel = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.05, 0.14, 0.5)),
    track(new THREE.MeshBasicMaterial({ color: '#ef4444' }))
  );
  slabLabel.position.y = 0.33;
  floatingSlab.add(slabCase, slabCard, slabLabel);
  lab.add(labDesk, labTrim, scannerPad, slabStack, floatingSlab);
  group.add(lab);
  colliders.push({ minX: 5.65, maxX: 7.95, minZ: -0.45, maxZ: 3.65 });
  addStationChrome('grading', 'GRADING LAB', 'Grade Slabs · Up to 4.2× Value', '#22d3ee', [8.0, 3.25, 1.6], -Math.PI / 2, [6.65, 1.65, 1.6], [2.0, 3.1, 3.8]);

  // ── 6. SHOP INTERIOR: PRIZE WHEEL STAGE (Back-Left) ─────────────────────
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(-6.1, 0, -5.05);
  wheelGroup.rotation.y = Math.PI * 0.25;
  const wStage = new THREE.Mesh(track(new THREE.CylinderGeometry(1.42, 1.54, 0.24, 24)), marbleMat);
  wStage.position.y = 0.12;
  const wStageTrim = new THREE.Mesh(track(new THREE.TorusGeometry(1.44, 0.04, 8, 32)), brassMat);
  wStageTrim.rotation.x = Math.PI / 2;
  wStageTrim.position.y = 0.24;
  const wPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.13, 2.3, 12)), brassMat);
  wPole.position.y = 1.32;
  const wheelTex = track(makeWheelTexture(maxAniso));
  const wheelDisc = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.22, 1.22, 0.12, 32)),
    [
      brassMat,
      track(new THREE.MeshStandardMaterial({ map: wheelTex, roughness: 0.28, metalness: 0.16 })),
      slateMat,
    ]
  );
  wheelDisc.rotation.x = Math.PI / 2;
  wheelDisc.position.set(0, 2.25, 0.18);
  const pointer = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.15, 0.36, 4)),
    track(new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#ca8a04', emissiveIntensity: 0.45 }))
  );
  pointer.rotation.z = Math.PI;
  pointer.position.set(0, 3.5, 0.26);
  wheelGroup.add(wStage, wStageTrim, wPole, wheelDisc, pointer);
  group.add(wheelGroup);
  colliders.push({ minX: -7.65, maxX: -4.75, minZ: -6.55, maxZ: -3.85 });
  addStationChrome('wheel', 'PRIZE WHEEL', 'Daily Free Spin · Jackpot', '#f472b6', [-5.85, 4.15, -5.95], Math.PI * 0.25, [-6.1, 2.1, -5.05], [2.5, 3.8, 2.3]);

  // ── 7. SHOP INTERIOR: TRADE LOUNGE (Back-Right) ─────────────────────────
  const tradeGroup = new THREE.Group();
  tradeGroup.position.set(6.05, 0, -5.05);
  const tLeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.4, 0.82, 12)), brassMat);
  tLeg.position.y = 0.41;
  const tTop = new THREE.Mesh(track(new THREE.CylinderGeometry(1.2, 1.2, 0.1, 24)), oakMat);
  tTop.position.y = 0.86;
  const tTrim = new THREE.Mesh(track(new THREE.TorusGeometry(1.21, 0.038, 8, 32)), brassMat);
  tTrim.rotation.x = Math.PI / 2;
  tTrim.position.y = 0.86;
  // Twin playmats on trade table
  for (const pz of [-0.46, 0.46]) {
    const mat = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.95, 0.02, 0.48)),
      track(new THREE.MeshStandardMaterial({ color: pz < 0 ? '#312e81' : '#1e3a8a', roughness: 0.9 }))
    );
    mat.position.set(0, 0.92, pz);
    tradeGroup.add(mat);
  }
  const pbTop = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
    track(new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.22, metalness: 0.2 }))
  );
  pbTop.position.y = 1.12;
  const pbBot = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)),
    track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25 }))
  );
  pbBot.position.y = 1.12;
  const pbBand = new THREE.Mesh(track(new THREE.TorusGeometry(0.22, 0.025, 8, 24)), slateMat);
  pbBand.rotation.x = Math.PI / 2;
  pbBand.position.y = 1.12;
  tradeGroup.add(tLeg, tTop, tTrim, pbTop, pbBot, pbBand);
  group.add(tradeGroup);
  colliders.push({ minX: 4.75, maxX: 7.45, minZ: -6.45, maxZ: -3.8 });
  addStationChrome('trade', 'TRADE LOUNGE', 'Swap Cards with Milo & Friends', '#a78bfa', [5.85, 3.45, -5.95], -Math.PI * 0.25, [6.05, 1.35, -5.05], [2.5, 2.6, 2.5]);

  // ── 8. SHOP INTERIOR: BACK STADIUM SIGN & HOLO SHOWCASE PEDESTAL ────────
  const exitBannerTex = track(makeSignTexture('CITY PLAZA', 'Walk Through Glass Doors', '#38bdf8', maxAniso));
  const exitBanner = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.4, 0.72, 0.12)),
    [slateMat, slateMat, slateMat, slateMat, slateMat, track(new THREE.MeshBasicMaterial({ map: exitBannerTex }))]
  );
  exitBanner.position.set(0, 4.35, roomD / 2 - 0.18);
  group.add(exitBanner);

  // Rotating holo showcase pedestal at back wall inside shop
  const trophyPed = new THREE.Group();
  trophyPed.position.set(0, 0, -6.9);
  const tpBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.68, 0.82, 1.05, 16)), marbleMat);
  tpBase.position.y = 0.525;
  const tpRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.7, 0.03, 8, 24)), brassMat);
  tpRing.rotation.x = Math.PI / 2;
  tpRing.position.y = 1.06;
  const floatingHeroCard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.85, 1.2, 0.05)),
    track(
      new THREE.MeshStandardMaterial({
        color: '#a855f7',
        emissive: '#c084fc',
        emissiveIntensity: 0.45,
        metalness: 0.9,
        roughness: 0.14,
      })
    )
  );
  floatingHeroCard.position.y = 2.05;
  trophyPed.add(tpBase, tpRing, floatingHeroCard);
  group.add(trophyPed);
  colliders.push({ minX: -0.95, maxX: 0.95, minZ: -7.75, maxZ: -6.1 });

  // Potted plants inside shop
  group.add(
    buildPlanter(-7.45, 6.7),
    buildPlanter(7.45, 6.7),
    buildPlanter(-7.45, -1.6),
    buildPlanter(7.45, -1.6)
  );

  // ── 9. WHOLE WALKABLE POKÉVAULT CITY OUTSIDE! ───────────────────────────
  const cityGroundGeo = track(new THREE.PlaneGeometry(110, 96));
  const cityGround = new THREE.Mesh(cityGroundGeo, plazaMat);
  cityGround.rotation.x = -Math.PI / 2;
  cityGround.position.set(0, -0.02, 26);
  cityGround.receiveShadow = true;
  cityGround.userData.shopFloor = true;
  group.add(cityGround);
  floorMeshes.push(cityGround);

  // Main asphalt boulevard cutting East-West across the city
  const roadMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(110, 7.6)), roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0.0, 23.2);
  roadMesh.receiveShadow = true;
  roadMesh.userData.shopFloor = true;
  group.add(roadMesh);
  floorMeshes.push(roadMesh);

  // Zebra crosswalk connecting Fountain Plaza straight to Battle Stadium!
  const stripeMat = track(new THREE.MeshBasicMaterial({ color: '#e2e8f0' }));
  for (let i = -3; i <= 3; i++) {
    const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.02, 6.4)), stripeMat);
    stripe.position.set(i * 0.95, 0.015, 23.2);
    group.add(stripe);
  }

  // Central Pokéball Fountain Plaza (x:0, z:14.6)
  const fountain = new THREE.Group();
  fountain.position.set(0, 0, 14.6);
  const fOuter = new THREE.Mesh(track(new THREE.CylinderGeometry(2.55, 2.75, 0.52, 28)), stoneMat);
  fOuter.position.y = 0.26;
  const fWater = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.2, 2.2, 0.42, 28)),
    track(new THREE.MeshStandardMaterial({ color: '#0ea5e9', emissive: '#0284c7', emissiveIntensity: 0.35, roughness: 0.08, metalness: 0.35 }))
  );
  fWater.position.y = 0.32;
  const fPillar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.5, 0.68, 1.35, 16)), marbleMat);
  fPillar.position.y = 0.85;
  const fBall = new THREE.Group();
  fBall.position.y = 2.05;
  fBall.add(
    new THREE.Mesh(
      track(new THREE.SphereGeometry(0.58, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
      track(new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.18, metalness: 0.35 }))
    ),
    new THREE.Mesh(
      track(new THREE.SphereGeometry(0.58, 18, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)),
      track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.2, metalness: 0.15 }))
    )
  );
  const fBand = new THREE.Mesh(track(new THREE.TorusGeometry(0.58, 0.055, 8, 24)), slateMat);
  fBand.rotation.x = Math.PI / 2;
  fBall.add(fBand);
  fountain.add(fOuter, fWater, fPillar, fBall);
  group.add(fountain);
  colliders.push({ minX: -2.4, maxX: 2.4, minZ: 12.2, maxZ: 17.0 });

  // Outdoor Building 1: Mystery Capsule Arcade (West Plaza, x:-19.5, z:17.5)
  const arcade = new THREE.Group();
  arcade.position.set(-19.5, 0, 17.5);
  const arcBody = new THREE.Mesh(track(new THREE.BoxGeometry(7.6, 5.8, 7.6)), exteriorWallMat);
  arcBody.position.y = 2.9;
  const arcAwning = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.8, 0.35, 6.2)),
    track(new THREE.MeshStandardMaterial({ color: '#db2777', roughness: 0.38 }))
  );
  arcAwning.position.set(4.5, 3.05, 0);
  arcAwning.rotation.z = -0.25;
  const arcTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(7.8, 0.2, 7.8)),
    track(new THREE.MeshBasicMaterial({ color: '#f472b6' }))
  );
  arcTrim.position.y = 5.85;
  // 3 colorful gachapon machines outside the arcade
  for (const [i, col] of (['#22d3ee', '#f472b6', '#a855f7'] as const).entries()) {
    const mach = new THREE.Mesh(track(new THREE.BoxGeometry(0.7, 1.35, 0.7)), slateMat);
    mach.position.set(4.25, 0.675, -1.6 + i * 1.6);
    const globe = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.36, 14, 12)),
      track(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.14 }))
    );
    globe.position.set(4.25, 1.65, -1.6 + i * 1.6);
    arcade.add(mach, globe);
  }
  arcade.add(arcBody, arcAwning, arcTrim);
  group.add(arcade);
  colliders.push({ minX: -23.5, maxX: -14.8, minZ: 13.6, maxZ: 21.4 });
  addStationChrome('capsules', 'CAPSULE ARCADE', 'Mystery Slabs · Shiny Packs', '#f472b6', [-15.5, 4.4, 17.5], Math.PI / 2, [-15.2, 2.2, 17.5], [2.4, 4.4, 6.2]);

  // Outdoor Building 2: City Market / Collector Gallery (East Plaza, x:19.5, z:17.5)
  const market = new THREE.Group();
  market.position.set(19.5, 0, 17.5);
  const mktBody = new THREE.Mesh(track(new THREE.BoxGeometry(7.6, 5.4, 7.6)), exteriorWallMat);
  mktBody.position.y = 2.7;
  const mktAwning = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.8, 0.35, 6.2)),
    track(new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.38 }))
  );
  mktAwning.position.set(-4.5, 3.05, 0);
  mktAwning.rotation.z = 0.25;
  const mktTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(7.8, 0.2, 7.8)),
    track(new THREE.MeshBasicMaterial({ color: '#38bdf8' }))
  );
  mktTrim.position.y = 5.45;
  const mktSignTex = track(makeSignTexture('CITY GALLERY', 'Collect · Trade · Flex', '#38bdf8', maxAniso));
  const mktSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.2, 1.05, 0.2)),
    [slateMat, slateMat, slateMat, slateMat, track(new THREE.MeshBasicMaterial({ map: mktSignTex })), slateMat]
  );
  mktSign.position.set(-3.95, 4.15, 0);
  mktSign.rotation.y = -Math.PI / 2;
  market.add(mktBody, mktAwning, mktTrim, mktSign);
  group.add(market);
  colliders.push({ minX: 15.3, maxX: 23.5, minZ: 13.6, maxZ: 21.4 });

  // Outdoor Kiosk 3: Quest Plaza Kiosk (Front-West of Shop, x:-11.4, z:8.6)
  const questKiosk = new THREE.Group();
  questKiosk.position.set(-11.4, 0, 8.6);
  const qkBase = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 2.8, 1.4)), slateMat);
  qkBase.position.y = 1.4;
  const qkScreen = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.1, 1.3, 0.1)),
    track(new THREE.MeshBasicMaterial({ color: '#fbbf24' }))
  );
  qkScreen.position.set(0, 1.65, 0.72);
  const qkRoof = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.22, 2.1)), brassMat);
  qkRoof.position.y = 2.92;
  questKiosk.add(qkBase, qkScreen, qkRoof);
  group.add(questKiosk);
  colliders.push({ minX: -12.9, maxX: -9.9, minZ: 7.7, maxZ: 9.5 });
  addStationChrome('quests', 'QUEST PLAZA', 'Daily · Weekly · 7-Day Streak', '#fbbf24', [-11.4, 3.65, 9.2], 0, [-11.4, 1.8, 8.9], [3.0, 3.6, 1.8]);

  // Outdoor Kiosk 4: Vault Bank Terminal (Front-East of Shop, x:11.4, z:8.6)
  const vaultKiosk = new THREE.Group();
  vaultKiosk.position.set(11.4, 0, 8.6);
  const vkBase = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 2.8, 1.4)), slateMat);
  vkBase.position.y = 1.4;
  const vkScreen = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.1, 1.3, 0.1)),
    track(new THREE.MeshBasicMaterial({ color: '#34d399' }))
  );
  vkScreen.position.set(0, 1.65, 0.72);
  const vkRoof = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.22, 2.1)), brassMat);
  vkRoof.position.y = 2.92;
  vaultKiosk.add(vkBase, vkScreen, vkRoof);
  group.add(vaultKiosk);
  colliders.push({ minX: 9.9, maxX: 12.9, minZ: 7.7, maxZ: 9.5 });
  addStationChrome('vault', 'VAULT BANK', 'Sealed Packs · Hall of Fame', '#34d399', [11.4, 3.65, 9.2], 0, [11.4, 1.8, 8.9], [3.0, 3.6, 1.8]);

  // Outdoor Landmark 5: Grand Battle Stadium Dome (South across boulevard, z:34.5)
  const stadium = new THREE.Group();
  stadium.position.set(0, 0, 35.5);
  const stDrum = new THREE.Mesh(
    track(new THREE.CylinderGeometry(8.8, 9.4, 5.2, 28)),
    track(new THREE.MeshStandardMaterial({ color: '#1b2438', roughness: 0.48, metalness: 0.42 }))
  );
  stDrum.position.y = 2.6;
  const stDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(8.7, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2)),
    track(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35, metalness: 0.65 }))
  );
  stDome.position.y = 5.1;
  const stRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(8.95, 0.2, 10, 40)),
    track(new THREE.MeshBasicMaterial({ color: '#ef4444' }))
  );
  stRing.rotation.x = Math.PI / 2;
  stRing.position.y = 5.15;
  const stPortal = new THREE.Mesh(
    track(new THREE.PlaneGeometry(4.2, 3.8)),
    track(new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.28, side: THREE.DoubleSide }))
  );
  stPortal.position.set(0, 1.9, -8.85);
  const pylonL = new THREE.Mesh(track(new THREE.BoxGeometry(0.8, 7.2, 0.8)), slateMat);
  pylonL.position.set(-2.6, 3.6, -8.6);
  const pylonR = pylonL.clone();
  pylonR.position.x = 2.6;
  stadium.add(stDrum, stDome, stRing, stPortal, pylonL, pylonR);
  group.add(stadium);
  colliders.push({ minX: -9.5, maxX: 9.5, minZ: 29.2, maxZ: 44.0 });
  addStationChrome('arena', 'BATTLE STADIUM', '6-Gym Leader Ladder · 3D Match', '#ef4444', [0, 5.8, 26.8], Math.PI, [0, 2.2, 27.6], [5.8, 4.4, 2.4]);

  // ── 10. INSTANCED CITY TREES, STREET LAMPS & TOWERING SKYLINE ───────────
  const treePositions: Array<[number, number, boolean]> = [
    [-7.5, 11.2, true], [-5.2, 11.2, false], [5.2, 11.2, false], [7.5, 11.2, true],
    [-12.5, 13.8, true], [12.5, 13.8, false], [-12.5, 19.2, false], [12.5, 19.2, true],
    [-16.2, 9.2, false], [16.2, 9.2, true], [-21.5, 10.2, true], [21.5, 10.2, false],
    [-12.8, 27.8, true], [12.8, 27.8, false], [-17.5, 28.0, false], [17.5, 28.0, true],
    [-22.5, 28.2, true], [22.5, 28.2, false], [-9.2, 18.8, false], [9.2, 18.8, true],
  ];
  const trunkInst = new THREE.InstancedMesh(
    track(new THREE.CylinderGeometry(0.14, 0.2, 2.1, 7)),
    track(new THREE.MeshStandardMaterial({ color: '#4e3422', roughness: 0.92 })),
    treePositions.length
  );
  const crownInst = new THREE.InstancedMesh(
    track(new THREE.DodecahedronGeometry(1.15, 0)),
    track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72 })),
    treePositions.length
  );
  treePositions.forEach(([tx, tz, sakura], i) => {
    const s = 0.88 + (i % 4) * 0.08;
    tmpM.makeTranslation(tx, 1.05, tz);
    trunkInst.setMatrixAt(i, tmpM);
    tmpM.compose(
      new THREE.Vector3(tx, 2.65 + (i % 3) * 0.14, tz),
      new THREE.Quaternion(),
      new THREE.Vector3(s, s * 0.95, s)
    );
    crownInst.setMatrixAt(i, tmpM);
    crownInst.setColorAt(i, tmpColor.set(sakura ? '#f472b6' : '#15803d'));
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  group.add(trunkInst, crownInst);

  // Street lamps along the boulevard
  const lampCoords: Array<[number, number]> = [
    [-16, 19.6], [-8, 19.6], [8, 19.6], [16, 19.6],
    [-16, 26.8], [-8, 26.8], [8, 26.8], [16, 26.8],
  ];
  const lampPoleInst = new THREE.InstancedMesh(
    track(new THREE.CylinderGeometry(0.08, 0.11, 4.2, 8)),
    slateMat,
    lampCoords.length
  );
  const lampBulbInst = new THREE.InstancedMesh(
    track(new THREE.SphereGeometry(0.24, 10, 8)),
    track(new THREE.MeshBasicMaterial({ color: '#fef08a' })),
    lampCoords.length
  );
  lampCoords.forEach(([lx, lz], i) => {
    tmpM.makeTranslation(lx, 2.1, lz);
    lampPoleInst.setMatrixAt(i, tmpM);
    tmpM.makeTranslation(lx, 4.3, lz);
    lampBulbInst.setMatrixAt(i, tmpM);
  });
  lampPoleInst.instanceMatrix.needsUpdate = true;
  lampBulbInst.instanceMatrix.needsUpdate = true;
  lampPoleInst.computeBoundingSphere();
  lampBulbInst.computeBoundingSphere();
  group.add(lampPoleInst, lampBulbInst);

  // Instanced Outer City Skyline Towers framing all 4 directions!
  const skyGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const skyMat = track(new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.45, metalness: 0.35 }));
  const towerData: Array<[number, number, number, number, number]> = [];
  for (let x = -38; x <= 38; x += 12.5) {
    towerData.push([x, -26, 8.5, 18 + (Math.abs(x * 7) % 22), 8.5]);
    towerData.push([x, 54, 9.0, 16 + (Math.abs(x * 11) % 24), 8.5]);
  }
  for (let z = -12; z <= 42; z += 13) {
    towerData.push([-36, z, 8.5, 16 + (Math.abs(z * 9) % 22), 8.5]);
    towerData.push([36, z, 8.5, 16 + (Math.abs(z * 13) % 24), 8.5]);
  }
  const skylineInst = new THREE.InstancedMesh(skyGeo, skyMat, towerData.length);
  towerData.forEach(([tx, tz, sx, sy, sz], i) => {
    tmpM.compose(
      new THREE.Vector3(tx, sy / 2 - 0.5, tz),
      new THREE.Quaternion(),
      new THREE.Vector3(sx, sy, sz)
    );
    skylineInst.setMatrixAt(i, tmpM);
  });
  skylineInst.instanceMatrix.needsUpdate = true;
  skylineInst.computeBoundingSphere();
  group.add(skylineInst);

  // ── 11. ANIMATED CRUISING CARS ON BOULEVARD ─────────────────────────────
  const cars = [
    { mesh: buildCityCar('#facc15', -22, 21.6, 1), dir: 1 as const, speed: 6.4 },
    { mesh: buildCityCar('#38bdf8', 8, 21.6, 1), dir: 1 as const, speed: 5.5 },
    { mesh: buildCityCar('#ef4444', 18, 24.8, -1), dir: -1 as const, speed: 6.8 },
    { mesh: buildCityCar('#a855f7', -12, 24.8, -1), dir: -1 as const, speed: 5.8 },
  ];
  cars.forEach((c) => group.add(c.mesh));

  // ── 12. NPCs (Inside Shop + Outdoor Citizens) ───────────────────────────
  const npcs = [
    buildShopNpc('#2563eb', '#1e1b4b', '#f59e0b', -0.45, -3.15, 0),
    buildShopNpc('#0891b2', '#0f172a', '#e2e8f0', 7.45, 1.6, -Math.PI / 2),
    buildShopNpc('#7c3aed', '#451a03', null, 6.2, -6.35, -0.3),
    buildShopNpc('#ec4899', '#1e1b4b', null, -13.2, 16.5, Math.PI / 2),
    buildShopNpc('#10b981', '#27272a', '#facc15', 10.2, 11.8, -0.4),
    buildShopNpc('#f97316', '#3f2e21', null, -5.0, 14.5, 0.8),
  ];
  npcs.forEach((n) => group.add(n.root));

  // Tap-to-walk ground marker ring
  const walkMarker = new THREE.Mesh(
    track(new THREE.RingGeometry(0.32, 0.48, 24)),
    track(
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  walkMarker.rotation.x = -Math.PI / 2;
  walkMarker.position.y = 0.06;
  walkMarker.visible = false;
  group.add(walkMarker);

  let wheelSpinVel = 0;
  let wheelAngle = 0;

  const update = (dt: number, elapsed: number, playerX: number, playerZ: number) => {
    floatingSlab.rotation.y = elapsed * 0.9;
    floatingSlab.position.y = 1.98 + Math.sin(elapsed * 2.1) * 0.09;

    floatingHeroCard.rotation.y = elapsed * 0.75;
    floatingHeroCard.position.y = 2.05 + Math.sin(elapsed * 1.8) * 0.1;

    // Spin fountain Pokéball monument
    fBall.rotation.y = elapsed * 0.55;
    fBall.position.y = 2.05 + Math.sin(elapsed * 2.2) * 0.07;

    if (wheelSpinVel > 0.01) {
      wheelAngle += wheelSpinVel * dt;
      wheelSpinVel = THREE.MathUtils.damp(wheelSpinVel, 0, 1.15, dt);
      wheelDisc.rotation.y = wheelAngle;
    } else {
      wheelDisc.rotation.y += dt * 0.14;
    }

    (stPortal.material as THREE.MeshBasicMaterial).opacity = 0.22 + Math.sin(elapsed * 2.5) * 0.09;

    // Move cars smoothly along the Main Boulevard
    for (const c of cars) {
      c.mesh.position.x += c.dir * c.speed * dt;
      if (c.dir === 1 && c.mesh.position.x > 44) c.mesh.position.x = -44;
      if (c.dir === -1 && c.mesh.position.x < -44) c.mesh.position.x = 44;
    }

    // Highlight beacon rings when player approaches
    for (const st of SHOP_STATIONS) {
      const ring = beaconRings.get(st.id);
      if (!ring) continue;
      const dist = Math.hypot(playerX - st.spotX, playerZ - st.spotZ);
      const near = dist < 2.8;
      const targetScale = near ? 1.18 + Math.sin(elapsed * 4) * 0.06 : 1.0;
      ring.scale.setScalar(THREE.MathUtils.damp(ring.scale.x, targetScale, 8, dt));
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = THREE.MathUtils.damp(mat.opacity, near ? 0.95 : 0.38, 8, dt);
    }

    // NPC breathing + head look
    for (const npc of npcs) {
      npc.root.position.y = Math.sin(elapsed * 2 + npc.baseX) * 0.025;
      const dx = playerX - npc.root.position.x;
      const dz = playerZ - npc.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 7.5) {
        const desired = Math.atan2(dx, dz);
        const rel = desired - npc.root.rotation.y;
        const clamped = THREE.MathUtils.clamp(Math.atan2(Math.sin(rel), Math.cos(rel)), -0.75, 0.75);
        npc.head.rotation.y = THREE.MathUtils.damp(npc.head.rotation.y, clamped, 4.5, dt);
      }
    }

    if (walkMarker.visible) {
      walkMarker.scale.setScalar(0.9 + Math.sin(elapsed * 6) * 0.12);
    }
  };

  return {
    group,
    floorMesh,
    floorMeshes,
    stationHitMeshes,
    colliders,
    bounds: { minX: -24.5, maxX: 24.5, minZ: -7.5, maxZ: 28.8 },
    update,
    setWalkMarker: (x: number, z: number, visible: boolean) => {
      walkMarker.position.set(x, 0.06, z);
      walkMarker.visible = visible;
    },
    spinWheelVisual: (durationSec = 3.2) => {
      wheelSpinVel = Math.max(11, durationSec * 4.2);
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
