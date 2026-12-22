import * as THREE from 'three';

/**
 * Ported & upgraded rigged 3D Donald Trump head, face, hair, and PBR canvas textures
 * from the user's donald_trump_rigged_3d_three_js_animation_bust.html file,
 * engineered to mount cleanly onto the full suit + articulated arms/hands body.
 */

function g2(dx: number, dy: number, sx: number, sy: number): number {
  return Math.exp(-0.5 * ((dx * dx) / (sx * sx) + (dy * dy) / (sy * sy)));
}

function segDist2(
  px: number,
  py: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): number {
  const vx = x1 - x0;
  const vy = y1 - y0;
  const t = Math.max(
    0,
    Math.min(1, ((px - x0) * vx + (py - y0) * vy) / (vx * vx + vy * vy + 1e-8))
  );
  const dx = px - (x0 + t * vx);
  const dy = py - (y0 + t * vy);
  return dx * dx + dy * dy;
}

export interface TrumpRigTextures {
  skin: THREE.CanvasTexture;
  iris: THREE.CanvasTexture;
  hair: THREE.CanvasTexture;
  tieBlue: THREE.CanvasTexture;
  flag: THREE.CanvasTexture;
  suit: THREE.CanvasTexture;
}

export function createTrumpTextures(): TrumpRigTextures {
  // 1. Warm tanned skin texture with subtle blush & micro-grain
  const skinCanvas = document.createElement('canvas');
  skinCanvas.width = 512;
  skinCanvas.height = 512;
  const sCtx = skinCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(256, 215, 16, 256, 256, 286);
  sGrad.addColorStop(0, '#e3a273');
  sGrad.addColorStop(0.55, '#d68e5e');
  sGrad.addColorStop(1, '#bf774a');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 512, 512);
  const blush = (x: number, y: number, r: number, a: number) => {
    const g = sCtx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(218,100,72,${a})`);
    g.addColorStop(1, 'rgba(218,100,72,0)');
    sCtx.fillStyle = g;
    sCtx.fillRect(0, 0, 512, 512);
  };
  blush(184, 287, 72, 0.24);
  blush(328, 287, 72, 0.24);
  blush(256, 256, 38, 0.14);
  const img = sCtx.getImageData(0, 0, 512, 512);
  const d = img.data;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 8;
    d[i] = Math.min(255, Math.max(0, d[i] + n));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n * 0.85));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n * 0.7));
  }
  sCtx.putImageData(img, 0, 0);
  const skin = new THREE.CanvasTexture(skinCanvas);
  skin.colorSpace = THREE.SRGBColorSpace;

  // 2. High-detail radial blue iris with limbal ring & glossy catchlights
  const irisCanvas = document.createElement('canvas');
  irisCanvas.width = 256;
  irisCanvas.height = 256;
  const iCtx = irisCanvas.getContext('2d')!;
  const bg = iCtx.createRadialGradient(128, 128, 18, 128, 128, 126);
  bg.addColorStop(0.0, '#1e3a5f');
  bg.addColorStop(0.32, '#3a6ea8');
  bg.addColorStop(0.68, '#5a94c9');
  bg.addColorStop(0.88, '#284a70');
  bg.addColorStop(1.0, '#0c1624');
  iCtx.fillStyle = bg;
  iCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    iCtx.strokeStyle =
      i % 3 === 0 ? 'rgba(180,220,255,0.42)' : 'rgba(20,45,80,0.28)';
    iCtx.lineWidth = 1.6;
    iCtx.beginPath();
    iCtx.moveTo(128 + Math.cos(a) * 38, 128 + Math.sin(a) * 38);
    iCtx.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112);
    iCtx.stroke();
  }
  iCtx.fillStyle = '#07090d';
  iCtx.beginPath();
  iCtx.arc(128, 128, 44, 0, Math.PI * 2);
  iCtx.fill();
  iCtx.fillStyle = 'rgba(255,255,255,0.92)';
  iCtx.beginPath();
  iCtx.arc(156, 100, 16, 0, Math.PI * 2);
  iCtx.fill();
  iCtx.fillStyle = 'rgba(255,255,255,0.52)';
  iCtx.beginPath();
  iCtx.arc(104, 154, 7, 0, Math.PI * 2);
  iCtx.fill();
  const iris = new THREE.CanvasTexture(irisCanvas);
  iris.colorSpace = THREE.SRGBColorSpace;

  // 3. Blonde hair strand texture
  const hairCanvas = document.createElement('canvas');
  hairCanvas.width = 512;
  hairCanvas.height = 256;
  const hCtx = hairCanvas.getContext('2d')!;
  hCtx.fillStyle = '#d8c499';
  hCtx.fillRect(0, 0, 512, 256);
  let hSeed = 4201;
  const hRand = () => {
    hSeed = (hSeed * 16807) % 2147483647;
    return (hSeed - 1) / 2147483646;
  };
  for (let i = 0; i < 700; i++) {
    const y = hRand() * 256;
    const t = hRand();
    hCtx.strokeStyle =
      t > 0.65
        ? 'rgba(250,242,216,0.55)'
        : t > 0.3
        ? 'rgba(196,168,114,0.48)'
        : 'rgba(150,122,74,0.42)';
    hCtx.lineWidth = 0.8 + hRand() * 2.2;
    hCtx.beginPath();
    hCtx.moveTo(0, y);
    hCtx.bezierCurveTo(
      170,
      y + (hRand() - 0.5) * 14,
      340,
      y + (hRand() - 0.5) * 14,
      512,
      y + (hRand() - 0.5) * 6
    );
    hCtx.stroke();
  }
  const hair = new THREE.CanvasTexture(hairCanvas);
  hair.wrapS = hair.wrapT = THREE.RepeatWrapping;
  hair.colorSpace = THREE.SRGBColorSpace;

  // 4. Red silk diagonal texture for iconic Trump tie (keeping presidential crimson!)
  const tieCanvas = document.createElement('canvas');
  tieCanvas.width = 256;
  tieCanvas.height = 256;
  const tCtx = tieCanvas.getContext('2d')!;
  tCtx.fillStyle = '#a8141c';
  tCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      const ox = ((y / 16) % 2) * 8;
      tCtx.fillStyle = '#c91f28';
      tCtx.beginPath();
      tCtx.moveTo((x + ox) % 256, y + 2);
      tCtx.lineTo((x + ox + 5) % 256, y + 8);
      tCtx.lineTo((x + ox) % 256, y + 14);
      tCtx.lineTo((x + ox - 5 + 256) % 256, y + 8);
      tCtx.closePath();
      tCtx.fill();
    }
  }
  const tieBlue = new THREE.CanvasTexture(tieCanvas);
  tieBlue.wrapS = tieBlue.wrapT = THREE.RepeatWrapping;
  tieBlue.repeat.set(1.5, 4.2);
  tieBlue.colorSpace = THREE.SRGBColorSpace;

  // 5. Crisp US Flag lapel pin texture
  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 160;
  flagCanvas.height = 96;
  const fCtx = flagCanvas.getContext('2d')!;
  for (let i = 0; i < 13; i++) {
    fCtx.fillStyle = i % 2 === 0 ? '#b22234' : '#ffffff';
    fCtx.fillRect(0, i * (96 / 13), 160, 96 / 13 + 1);
  }
  fCtx.fillStyle = '#1b3664';
  fCtx.fillRect(0, 0, 160 * 0.44, 96 * (7 / 13));
  fCtx.fillStyle = '#ffffff';
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 5; col++) {
      fCtx.beginPath();
      fCtx.arc(8 + col * 13, 7 + r * 11, 1.8, 0, Math.PI * 2);
      fCtx.fill();
    }
  }
  const flag = new THREE.CanvasTexture(flagCanvas);
  flag.colorSpace = THREE.SRGBColorSpace;

  // 6. Fine navy wool suit weave
  const suitCanvas = document.createElement('canvas');
  suitCanvas.width = 256;
  suitCanvas.height = 256;
  const suCtx = suitCanvas.getContext('2d')!;
  suCtx.fillStyle = '#152038';
  suCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    suCtx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    suCtx.fillRect(0, y, 256, 1);
  }
  for (let x = 0; x < 256; x += 2) {
    suCtx.fillStyle = x % 4 === 0 ? 'rgba(40,65,120,0.05)' : 'rgba(0,0,0,0.04)';
    suCtx.fillRect(x, 0, 1, 256);
  }
  const suit = new THREE.CanvasTexture(suitCanvas);
  suit.wrapS = suit.wrapT = THREE.RepeatWrapping;
  suit.repeat.set(6, 6);
  suit.colorSpace = THREE.SRGBColorSpace;

  return { skin, iris, hair, tieBlue, flag, suit };
}

export interface TrumpHeadRigNodes {
  headRoot: THREE.Group;
  eyes: THREE.Group[];
  upperLids: THREE.Group[];
  lowerLids: THREE.Group[];
  brows: Array<{ pivot: THREE.Group; side: number }>;
  mouthRoot: THREE.Group;
  mouthCavity: THREE.Mesh;
  upTeeth: THREE.Mesh;
  upLip: THREE.Group;
  jaw: THREE.Group;
}

export interface TrumpHeadMaterials {
  skin: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  brow: THREE.MeshStandardMaterial;
  eyeWhite: THREE.MeshStandardMaterial;
  iris: THREE.MeshStandardMaterial;
  lash: THREE.MeshStandardMaterial;
  lip: THREE.MeshStandardMaterial;
  teeth: THREE.MeshStandardMaterial;
  tongue: THREE.MeshStandardMaterial;
  darkMouth: THREE.MeshStandardMaterial;
}

function buildHeadGeometry(seg = 76): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(1, seg, seg);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    x *= 0.62;
    y *= 0.79;
    z *= 0.68;

    if (y > 0.1) x *= 1.0 - 0.055 * Math.min(1, y / 0.79);
    if (y < 0.0 && y > -0.78) {
      const jt = Math.sin(Math.min(1, -y / 0.78) * Math.PI);
      x *= 1.0 + 0.085 * jt;
    }

    if (z > 0.05) {
      const fm = Math.min(1, (z - 0.05) / 0.42);
      z += 0.055 * g2(x, y - 0.34, 0.36, 0.2) * fm;
      const browL = Math.exp(
        -0.5 * segDist2(x, y, -0.34, 0.17, -0.09, 0.16) / (0.06 * 0.06)
      );
      const browR = Math.exp(
        -0.5 * segDist2(x, y, 0.09, 0.16, 0.34, 0.17) / (0.06 * 0.06)
      );
      z += 0.062 * (browL + browR) * fm;

      const sockL = g2(x + 0.215, y - 0.065, 0.125, 0.085);
      const sockR = g2(x - 0.215, y - 0.065, 0.125, 0.085);
      z -= 0.175 * (sockL + sockR) * fm;

      const cheekL = g2(x + 0.31, y + 0.1, 0.18, 0.13);
      const cheekR = g2(x - 0.31, y + 0.1, 0.18, 0.13);
      z += 0.11 * (cheekL + cheekR) * fm;

      const foldL = Math.exp(
        -0.5 * segDist2(x, y, -0.15, -0.07, -0.3, -0.31) / (0.032 * 0.032)
      );
      const foldR = Math.exp(
        -0.5 * segDist2(x, y, 0.15, -0.07, 0.3, -0.31) / (0.032 * 0.032)
      );
      z -= 0.026 * (foldL + foldR) * fm;

      const mouthCav = g2(x, y + 0.28, 0.21, 0.08);
      z -= 0.135 * mouthCav * fm;

      z += 0.095 * g2(x, y + 0.56, 0.22, 0.16) * fm;
      z -= 0.024 * g2(x, y + 0.43, 0.16, 0.05) * fm;
      z += 0.048 * g2(x, y + 0.69, 0.25, 0.12) * fm;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildNose(mat: THREE.MeshStandardMaterial): THREE.Group {
  const grp = new THREE.Group();
  const nGeo = new THREE.SphereGeometry(1, 36, 36);
  const pos = nGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    y *= 0.23;
    const widen = Math.max(0.4, 1.0 - (y + 0.15) * 1.9);
    x *= 0.115 * widen;
    z *= 0.155 * Math.max(0.55, 1.0 - y * 1.3);
    z += (0.065 - y * 0.4) * (z > 0 ? 1 : 0.35);
    z += 0.036 * g2(x, y + 0.1, 0.085, 0.065);
    pos.setXYZ(i, x, y, z);
  }
  nGeo.computeVertexNormals();
  const main = new THREE.Mesh(nGeo, mat);
  main.position.set(0, -0.03, 0.675);
  main.rotation.x = -0.1;
  grp.add(main);

  [-1, 1].forEach((side) => {
    const ala = new THREE.Mesh(new THREE.SphereGeometry(0.068, 20, 16), mat);
    ala.scale.set(0.95, 0.72, 1.15);
    ala.position.set(side * 0.095, -0.15, 0.715);
    ala.rotation.z = side * -0.25;
    grp.add(ala);
  });

  const holeMat = new THREE.MeshStandardMaterial({
    color: 0x3b1e16,
    roughness: 0.95,
  });
  [-1, 1].forEach((side) => {
    const hole = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), holeMat);
    hole.scale.set(1.25, 0.5, 0.8);
    hole.position.set(side * 0.056, -0.192, 0.742);
    grp.add(hole);
  });
  return grp;
}

function buildEars(mat: THREE.MeshStandardMaterial): THREE.Group {
  const grp = new THREE.Group();
  [-1, 1].forEach((side) => {
    const ear = new THREE.Group();
    const base = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 18), mat);
    base.scale.set(0.38, 1.25, 0.72);
    ear.add(base);
    const helix = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.11, 0.04),
      new THREE.Vector3(side * 0.032, 0.14, -0.02),
      new THREE.Vector3(side * 0.045, 0.02, -0.065),
      new THREE.Vector3(side * 0.028, -0.1, -0.03),
      new THREE.Vector3(0, -0.135, 0.025),
    ]);
    ear.add(
      new THREE.Mesh(new THREE.TubeGeometry(helix, 20, 0.024, 10, false), mat)
    );
    ear.position.set(side * 0.61, -0.02, -0.02);
    ear.rotation.y = side * -0.18;
    ear.rotation.z = side * -0.06;
    grp.add(ear);
  });
  return grp;
}

function buildHair(hairMat: THREE.MeshStandardMaterial): THREE.Group {
  const grp = new THREE.Group();
  const ts = 34;
  const rs = 12;

  const capGeo = new THREE.SphereGeometry(0.665, 48, 36);
  const pos = capGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    x *= 1.01;
    y *= 1.12;
    z *= 1.08;
    if (y < 0.27 && z > 0.15) z -= (0.27 - y) * 0.92;
    if (y > 0.22 && z > 0.0) {
      y += 0.14 * g2(x - 0.04, z - 0.36, 0.42, 0.35);
      z += 0.16 * g2(x - 0.06, y - 0.5, 0.42, 0.26);
    }
    x += 0.07 * g2(y - 0.38, z - 0.25, 0.22, 0.34);
    pos.setXYZ(i, x, y, z);
  }
  capGeo.computeVertexNormals();
  const cap = new THREE.Mesh(capGeo, hairMat);
  cap.position.set(0, 0.22, -0.05);
  grp.add(cap);

  const addStrand = (pts: number[][], r: number) => {
    const curve = new THREE.CatmullRomCurve3(
      pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
    );
    const m = new THREE.Mesh(
      new THREE.TubeGeometry(curve, ts, r, rs, false),
      hairMat
    );
    m.scale.set(1.0, 0.62, 1.0);
    grp.add(m);
  };

  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const yO = 0.74 + Math.sin(t * Math.PI) * 0.16;
    const zO = 0.1 + (1 - t) * 0.54;
    addStrand(
      [
        [-0.6 + t * 0.12, yO - 0.22, zO - 0.18],
        [-0.36 + t * 0.08, yO + 0.04, zO + 0.08],
        [0.02 + t * 0.1, yO + 0.09, zO + 0.14],
        [0.44 + t * 0.08, yO + 0.02, zO + 0.05],
        [0.66 - t * 0.04, yO - 0.14, zO - 0.16],
      ],
      0.075 + Math.sin(t * Math.PI) * 0.032
    );
  }
  for (let j = 0; j < 7; j++) {
    const t = j / 6;
    const yB = 0.82 + t * 0.11;
    addStrand(
      [
        [-0.5 + t * 0.06, yB - 0.05, 0.46 - t * 0.06],
        [-0.18 + t * 0.05, yB + 0.1, 0.68 - t * 0.04],
        [0.18 + t * 0.05, yB + 0.11, 0.72 - t * 0.04],
        [0.52 + t * 0.04, yB + 0.02, 0.6 - t * 0.05],
        [0.69, yB - 0.12, 0.36 - t * 0.08],
      ],
      0.088
    );
  }
  [-1, 1].forEach((side) => {
    for (let k = 0; k < 6; k++) {
      const f = k / 5;
      addStrand(
        [
          [side * 0.56, 0.58 - f * 0.12, 0.3 - f * 0.04],
          [side * 0.65, 0.46 - f * 0.14, 0.12 - f * 0.06],
          [side * 0.64, 0.32 - f * 0.14, -0.18 - f * 0.08],
          [side * 0.5, 0.18 - f * 0.12, -0.46 - f * 0.06],
        ],
        0.072
      );
    }
  });
  for (let b = 0; b < 8; b++) {
    const f = b / 7;
    const yB = 0.7 - f * 0.56;
    addStrand(
      [
        [-0.56, yB + 0.02, -0.26],
        [-0.24, yB + 0.05, -0.66],
        [0, yB + 0.04, -0.72],
        [0.24, yB + 0.05, -0.66],
        [0.56, yB + 0.02, -0.26],
      ],
      0.092
    );
  }
  return grp;
}

/**
 * Builds the complete articulated head rig centered at the base-of-skull pivot
 * so head rotation looks completely natural on top of the neck.
 */
export function buildRiggedTrumpHead(
  mats: TrumpHeadMaterials
): TrumpHeadRigNodes {
  const headRoot = new THREE.Group();
  // Head geometry centered slightly above pivot so neck rotates naturally
  const headContent = new THREE.Group();
  headContent.position.set(0, 0.62, 0);
  headRoot.add(headContent);

  headContent.add(new THREE.Mesh(buildHeadGeometry(76), mats.skin));
  headContent.add(buildNose(mats.skin));
  headContent.add(buildEars(mats.skin));
  headContent.add(buildHair(mats.hair));

  // Eyes, Upper/Lower Eyelids, Eyelashes, Eyebrows
  const eyes: THREE.Group[] = [];
  const upperLids: THREE.Group[] = [];
  const lowerLids: THREE.Group[] = [];
  const brows: Array<{ pivot: THREE.Group; side: number }> = [];

  [-1, 1].forEach((side) => {
    const socket = new THREE.Group();
    socket.position.set(side * 0.215, 0.068, 0.555);

    const eyePivot = new THREE.Group();
    eyePivot.add(
      new THREE.Mesh(new THREE.SphereGeometry(0.082, 28, 24), mats.eyeWhite)
    );
    const irisDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.039, 28),
      mats.iris
    );
    irisDisc.position.z = 0.0815;
    eyePivot.add(irisDisc);
    socket.add(eyePivot);
    eyes.push(eyePivot);

    const upLidPivot = new THREE.Group();
    const upGeo = new THREE.SphereGeometry(
      0.091,
      24,
      16,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.5
    );
    const upMesh = new THREE.Mesh(upGeo, mats.skin);
    upMesh.rotation.x = -Math.PI * 0.5 + 0.62;
    upLidPivot.add(upMesh);
    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.072, 0.036, 0.056),
      new THREE.Vector3(0, 0.052, 0.078),
      new THREE.Vector3(0.072, 0.036, 0.056),
    ]);
    upLidPivot.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(lashCurve, 16, 0.006, 8, false),
        mats.lash
      )
    );
    socket.add(upLidPivot);
    upperLids.push(upLidPivot);

    const loLidPivot = new THREE.Group();
    const loGeo = new THREE.SphereGeometry(
      0.09,
      24,
      14,
      0,
      Math.PI * 2,
      Math.PI * 0.52,
      Math.PI * 0.48
    );
    const loMesh = new THREE.Mesh(loGeo, mats.skin);
    loMesh.rotation.x = Math.PI * 0.5 - 0.58;
    loLidPivot.add(loMesh);
    socket.add(loLidPivot);
    lowerLids.push(loLidPivot);

    headContent.add(socket);

    const browPivot = new THREE.Group();
    browPivot.position.set(side * 0.215, 0.195, 0.635);
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * -0.125, -0.015, 0.018),
      new THREE.Vector3(side * -0.025, 0.018, 0.016),
      new THREE.Vector3(side * 0.085, 0.01, -0.02),
      new THREE.Vector3(side * 0.145, -0.018, -0.072),
    ]);
    browPivot.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(browCurve, 22, 0.027, 10, false),
        mats.brow
      )
    );
    headContent.add(browPivot);
    brows.push({ pivot: browPivot, side });
  });

  // Articulated Mouth, Lips, Upper/Lower Teeth, Tongue & Jaw
  const mouthRoot = new THREE.Group();
  mouthRoot.position.set(0, -0.295, 0.615);

  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 22, 16),
    mats.darkMouth
  );
  mouthCavity.scale.set(1.12, 0.42, 0.55);
  mouthCavity.position.set(0, 0, -0.045);
  mouthRoot.add(mouthCavity);

  const upTeethCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.145, 0.018, -0.025),
    new THREE.Vector3(-0.075, 0.016, 0.048),
    new THREE.Vector3(0, 0.015, 0.068),
    new THREE.Vector3(0.075, 0.016, 0.048),
    new THREE.Vector3(0.145, 0.018, -0.025),
  ]);
  const upTeeth = new THREE.Mesh(
    new THREE.TubeGeometry(upTeethCurve, 24, 0.024, 10, false),
    mats.teeth
  );
  mouthRoot.add(upTeeth);

  const upLip = new THREE.Group();
  const upCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.205, 0.006, -0.032),
    new THREE.Vector3(-0.095, 0.038, 0.068),
    new THREE.Vector3(0, 0.032, 0.092),
    new THREE.Vector3(0.095, 0.038, 0.068),
    new THREE.Vector3(0.205, 0.006, -0.032),
  ]);
  upLip.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(upCurve, 28, 0.024, 10, false),
      mats.lip
    )
  );
  mouthRoot.add(upLip);

  const jaw = new THREE.Group();
  jaw.position.set(0, 0, -0.08);
  const loTeethCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.13, -0.024, 0.055),
    new THREE.Vector3(-0.065, -0.026, 0.122),
    new THREE.Vector3(0, -0.026, 0.138),
    new THREE.Vector3(0.065, -0.026, 0.122),
    new THREE.Vector3(0.13, -0.024, 0.055),
  ]);
  jaw.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(loTeethCurve, 22, 0.02, 10, false),
      mats.teeth
    )
  );
  const tongue = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 18, 12),
    mats.tongue
  );
  tongue.scale.set(1.15, 0.36, 1.15);
  tongue.position.set(0, -0.042, 0.075);
  jaw.add(tongue);
  const loCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.195, -0.004, 0.048),
    new THREE.Vector3(-0.09, -0.044, 0.145),
    new THREE.Vector3(0, -0.052, 0.168),
    new THREE.Vector3(0.09, -0.044, 0.145),
    new THREE.Vector3(0.195, -0.004, 0.048),
  ]);
  jaw.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(loCurve, 28, 0.028, 10, false),
      mats.lip
    )
  );
  mouthRoot.add(jaw);
  headContent.add(mouthRoot);

  // Enable shadows across all head parts
  headRoot.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    headRoot,
    eyes,
    upperLids,
    lowerLids,
    brows,
    mouthRoot,
    mouthCavity,
    upTeeth,
    upLip,
    jaw,
  };
}
