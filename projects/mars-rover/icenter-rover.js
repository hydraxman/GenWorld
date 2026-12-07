// Procedural 3D reconstruction of the Tsinghua iCenter Mars Rover teaching platform
// Supports Group 9 ("Wangzai" cube gripper + chute + rear hopper) and
// Group 37 (gravel scoop + elevated table + slotted-link dump bed),
// reusing existing GenWorld Mars fleet material maps.

export async function loadPlatformMaterials(THREE, maxAnisotropy = 4) {
  const loader = new THREE.TextureLoader();
  const base = new URL('./materials/', import.meta.url);
  const [blanket, cells] = await Promise.all([
    loader.loadAsync(new URL('blanket-normal.jpg', base).href),
    loader.loadAsync(new URL('mer-cells.png', base).href),
  ]);
  cells.colorSpace = THREE.SRGBColorSpace;
  for (const t of [blanket, cells]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, maxAnisotropy);
  }
  return { blanket, cells };
}

export function buildICenterRover(THREE, maps) {
  const root = new THREE.Group();
  root.name = 'ICenterRoverRoot';

  // Shared PBR materials reusing fleet normal/texture maps
  const mat = (color, metalness, roughness, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });

  const whitePLA = mat(0xebe8e0, 0.08, 0.46, {
    normalMap: maps.blanket,
    normalScale: new THREE.Vector2(0.18, 0.18),
  });
  const charcoalPLA = mat(0x2f333a, 0.22, 0.48, {
    normalMap: maps.blanket,
    normalScale: new THREE.Vector2(0.14, 0.14),
  });
  const alum = mat(0xc7cdd4, 0.84, 0.28);
  const darkMetal = mat(0x262a30, 0.72, 0.36);
  const servoBody = mat(0x1f2329, 0.35, 0.45);
  const servoRed = mat(0xc93b2b, 0.45, 0.32);
  const brassGear = mat(0xd8a648, 0.86, 0.26);
  const tireMat = mat(0x1c1e22, 0.08, 0.86);
  const pcbGreen = mat(0x1b5c3e, 0.28, 0.42, {
    map: maps.cells,
    emissive: 0x071a12,
    emissiveIntensity: 0.35,
  });
  const batteryBlue = mat(0x264d84, 0.25, 0.4, {
    normalMap: maps.blanket,
    normalScale: new THREE.Vector2(0.32, 0.32),
  });
  const wireRed = mat(0xd94336, 0.15, 0.55);
  const wireBlack = mat(0x1e1f22, 0.15, 0.6);
  const cubeMat = mat(0xf2b94b, 0.18, 0.42);
  const gravelMat = mat(0xb8865c, 0.06, 0.9);
  const accentCyan = new THREE.MeshStandardMaterial({
    color: 0x72dbd5, emissive: 0x226b68, emissiveIntensity: 0.6, roughness: 0.3,
  });

  const add = (parent, geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // --- 1. ALL-TERRAIN ROCKER-BOGIE & 3-BEVEL-GEAR DIFFERENTIAL ---
  const chassisPivot = new THREE.Group();
  chassisPivot.position.set(0, 0.36, 0);
  root.add(chassisPivot);

  // Differential housing + 3 meshing bevel gears (center of chassis)
  const diffGroup = new THREE.Group();
  diffGroup.position.set(0, -0.02, 0.02);
  chassisPivot.add(diffGroup);
  add(diffGroup, new THREE.BoxGeometry(0.14, 0.09, 0.14), alum);
  // Central horizontal axle
  add(diffGroup, new THREE.CylinderGeometry(0.016, 0.016, 0.64, 16), alum, 0, 0, 0, 0, 0, Math.PI / 2);

  function makeBevelGear(radius, teeth, colorMat) {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(radius * 0.62, radius, 0.026, 20), colorMat);
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      add(g, new THREE.BoxGeometry(0.012, 0.024, 0.014), colorMat, Math.cos(a) * radius * 0.85, 0, Math.sin(a) * radius * 0.85, 0, -a, 0);
    }
    return g;
  }
  const gearL = makeBevelGear(0.042, 12, brassGear);
  gearL.rotation.z = -Math.PI / 2;
  gearL.position.set(-0.048, 0, 0);
  diffGroup.add(gearL);

  const gearR = makeBevelGear(0.042, 12, brassGear);
  gearR.rotation.z = Math.PI / 2;
  gearR.position.set(0.048, 0, 0);
  diffGroup.add(gearR);

  const gearTop = makeBevelGear(0.042, 12, brassGear);
  gearTop.rotation.x = Math.PI;
  gearTop.position.set(0, 0.046, 0);
  diffGroup.add(gearTop);

  // Left & Right Rocker-Bogie assemblies
  const wheels = {};
  const steerPivots = {};
  const rockers = {};

  function makeWheel(isDriven) {
    const w = new THREE.Group();
    const R = 0.115, W = 0.078;
    add(w, new THREE.CylinderGeometry(R, R, W, 28), tireMat, 0, 0, 0, 0, 0, Math.PI / 2);
    // Tread lugs
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      add(w, new THREE.BoxGeometry(W * 0.94, 0.014, 0.018), tireMat, 0, Math.cos(a) * R, Math.sin(a) * R, a, 0, 0);
    }
    // Metallic rim + hub
    add(w, new THREE.CylinderGeometry(0.058, 0.058, W + 0.008, 18), alum, 0, 0, 0, 0, 0, Math.PI / 2);
    add(w, new THREE.CylinderGeometry(0.022, 0.022, W + 0.016, 6), isDriven ? servoRed : darkMetal, 0, 0, 0, 0, 0, Math.PI / 2);
    return w;
  }

  for (const side of [-1, 1]) {
    const sName = side < 0 ? 'L' : 'R';
    const rocker = new THREE.Group();
    rocker.position.set(side * 0.30, -0.02, 0.02);
    chassisPivot.add(rocker);
    rockers[sName] = rocker;

    // Main aluminum rocker beam (front to mid-rear pivot)
    add(rocker, new THREE.BoxGeometry(0.028, 0.036, 0.44), alum, 0, -0.03, 0.14);
    add(rocker, new THREE.BoxGeometry(0.028, 0.036, 0.28), alum, 0, -0.09, -0.18, 0.28, 0, 0);
    // Bogie sub-arm connecting mid passive wheel and rear driven wheel
    const bogie = new THREE.Group();
    bogie.position.set(side * 0.02, -0.13, -0.22);
    rocker.add(bogie);
    add(bogie, new THREE.BoxGeometry(0.024, 0.030, 0.36), alum, 0, 0, 0.02);
    add(bogie, new THREE.CylinderGeometry(0.020, 0.020, 0.044, 14), servoRed, 0, 0, 0, 0, 0, Math.PI / 2);

    // Front driven wheel + steering servo (011/012) + bus motor (001/002)
    const fSteer = new THREE.Group();
    fSteer.position.set(side * 0.03, -0.11, 0.34);
    rocker.add(fSteer);
    // Steering servo
    add(fSteer, new THREE.BoxGeometry(0.056, 0.072, 0.056), servoBody, 0, 0.06, 0);
    add(fSteer, new THREE.BoxGeometry(0.060, 0.012, 0.060), servoRed, 0, 0.088, 0);
    // L-bracket + cylindrical bus motor
    add(fSteer, new THREE.BoxGeometry(0.022, 0.13, 0.042), alum, -side * 0.03, -0.04, 0);
    add(fSteer, new THREE.CylinderGeometry(0.032, 0.032, 0.085, 16), darkMetal, side * 0.01, -0.10, 0, 0, 0, Math.PI / 2);
    const fWheel = makeWheel(true);
    fWheel.position.set(side * 0.09, -0.10, 0);
    fSteer.add(fWheel);
    steerPivots[side < 0 ? 'fl' : 'fr'] = fSteer;
    wheels[side < 0 ? 'fl' : 'fr'] = fWheel;

    // Mid passive wheel
    const mWheel = makeWheel(false);
    mWheel.position.set(side * 0.095, -0.08, 0.17);
    bogie.add(mWheel);
    wheels[side < 0 ? 'ml' : 'mr'] = mWheel;

    // Rear driven wheel + steering servo (013/014) + bus motor (003/004)
    const rSteer = new THREE.Group();
    rSteer.position.set(side * 0.01, 0.02, -0.16);
    bogie.add(rSteer);
    add(rSteer, new THREE.BoxGeometry(0.056, 0.072, 0.056), servoBody, 0, 0.055, 0);
    add(rSteer, new THREE.BoxGeometry(0.060, 0.012, 0.060), servoRed, 0, 0.083, 0);
    add(rSteer, new THREE.BoxGeometry(0.022, 0.12, 0.042), alum, -side * 0.03, -0.04, 0);
    add(rSteer, new THREE.CylinderGeometry(0.032, 0.032, 0.085, 16), darkMetal, side * 0.01, -0.10, 0, 0, 0, Math.PI / 2);
    const rWheel = makeWheel(true);
    rWheel.position.set(side * 0.09, -0.10, 0);
    rSteer.add(rWheel);
    steerPivots[side < 0 ? 'bl' : 'br'] = rSteer;
    wheels[side < 0 ? 'bl' : 'br'] = rWheel;
  }

  // --- 2. WHITE OPEN BODY TRAY & ELECTRONICS BAY (ESP32 + 12V BATTERY + REGULATOR) ---
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.04, 0);
  chassisPivot.add(bodyGroup);

  const BW = 0.46, BL = 0.56, BH = 0.14, WT = 0.018;
  // Base plate + 4 raised walls (matching real iCenter white tray in G9 photo)
  add(bodyGroup, new THREE.BoxGeometry(BW, WT, BL), whitePLA, 0, 0, 0);
  add(bodyGroup, new THREE.BoxGeometry(WT, BH, BL), whitePLA, -BW / 2 + WT / 2, BH / 2, 0);
  add(bodyGroup, new THREE.BoxGeometry(WT, BH, BL), whitePLA, BW / 2 - WT / 2, BH / 2, 0);
  add(bodyGroup, new THREE.BoxGeometry(BW, BH, WT), whitePLA, 0, BH / 2, BL / 2 - WT / 2);
  add(bodyGroup, new THREE.BoxGeometry(BW, BH, WT), whitePLA, 0, BH / 2, -BL / 2 + WT / 2);

  // Inside electronics: 12V battery, 8.4V regulator, ESP32 + breakout board
  const elecGroup = new THREE.Group();
  elecGroup.position.set(0, 0.015, 0);
  bodyGroup.add(elecGroup);
  add(elecGroup, new THREE.BoxGeometry(0.18, 0.06, 0.13), batteryBlue, -0.10, 0.03, -0.10);
  add(elecGroup, new THREE.BoxGeometry(0.16, 0.025, 0.14), pcbGreen, 0.10, 0.018, 0.08);
  // ESP32 module shield + status LED
  add(elecGroup, new THREE.BoxGeometry(0.055, 0.016, 0.068), alum, 0.10, 0.036, 0.08);
  const statusLed = add(elecGroup, new THREE.SphereGeometry(0.008, 10, 10), accentCyan, 0.14, 0.038, 0.12);
  // Regulator module with heatsink
  add(elecGroup, new THREE.BoxGeometry(0.085, 0.032, 0.06), darkMetal, -0.12, 0.022, 0.12);
  // Bus cable loops
  const wireCurve1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.10, 0.04, 0.14),
    new THREE.Vector3(0.06, 0.09, 0.22),
    new THREE.Vector3(0.0, 0.08, 0.28),
  ]);
  add(elecGroup, new THREE.TubeGeometry(wireCurve1, 14, 0.007, 6, false), wireBlack);
  const wireCurve2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.05, -0.04),
    new THREE.Vector3(-0.04, 0.07, 0.04),
    new THREE.Vector3(-0.08, 0.04, 0.11),
  ]);
  add(elecGroup, new THREE.TubeGeometry(wireCurve2, 12, 0.006, 6, false), wireRed);

  // --- 3. 3-DOF ROBOTIC ARM (Servos 021, 022, 023) ---
  const armBase = new THREE.Group();
  armBase.position.set(0, 0.13, 0.27);
  bodyGroup.add(armBase);

  // Servo 021 (Yaw base)
  add(armBase, new THREE.CylinderGeometry(0.056, 0.064, 0.04, 22), charcoalPLA, 0, 0.02, 0);
  const armYaw = new THREE.Group();
  armYaw.position.set(0, 0.045, 0);
  armBase.add(armYaw);
  add(armYaw, new THREE.BoxGeometry(0.068, 0.075, 0.064), servoBody, 0, 0.035, 0);
  add(armYaw, new THREE.CylinderGeometry(0.024, 0.024, 0.076, 16), servoRed, 0, 0.065, 0, 0, 0, Math.PI / 2);

  // Joint 1 -> Link 1 (Servo 022, pitch)
  const armJ1 = new THREE.Group();
  armJ1.position.set(0, 0.065, 0);
  armYaw.add(armJ1);
  // Twin charcoal truss side plates for Link 1
  for (const s of [-1, 1]) {
    add(armJ1, new THREE.BoxGeometry(0.014, 0.25, 0.046), charcoalPLA, s * 0.036, 0.125, 0);
  }
  add(armJ1, new THREE.BoxGeometry(0.064, 0.028, 0.042), charcoalPLA, 0, 0.125, 0);

  // Joint 2 -> Link 2 (Servo 023, pitch)
  const armJ2 = new THREE.Group();
  armJ2.position.set(0, 0.25, 0);
  armJ1.add(armJ2);
  add(armJ2, new THREE.BoxGeometry(0.064, 0.064, 0.064), servoBody, 0, 0, 0);
  add(armJ2, new THREE.CylinderGeometry(0.024, 0.024, 0.076, 16), servoRed, 0, 0, 0, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    add(armJ2, new THREE.BoxGeometry(0.012, 0.24, 0.040), charcoalPLA, s * 0.034, 0.12, 0);
  }

  // Wrist / End-effector mount (Servo 024)
  const armJ3 = new THREE.Group();
  armJ3.position.set(0, 0.24, 0);
  armJ2.add(armJ3);
  add(armJ3, new THREE.BoxGeometry(0.056, 0.054, 0.056), servoBody, 0, 0, 0);
  add(armJ3, new THREE.CylinderGeometry(0.020, 0.020, 0.068, 16), servoRed, 0, 0, 0, 0, 0, Math.PI / 2);

  // --- 4A. GROUP 9 PAYLOAD: Arc Sliding Gripper + 120mm Chute + Rear Hopper & Tailgate ---
  const g9End = new THREE.Group();
  g9End.position.set(0, 0.045, 0.03);
  armJ3.add(g9End);
  // Trapezoidal rail
  add(g9End, new THREE.BoxGeometry(0.18, 0.026, 0.032), whitePLA, 0, 0, 0);
  // Center linkage bar (rotates with gripper openness)
  const centerLink = new THREE.Group();
  centerLink.position.set(0, 0.016, 0.018);
  g9End.add(centerLink);
  add(centerLink, new THREE.BoxGeometry(0.078, 0.008, 0.014), alum);
  add(centerLink, new THREE.CylinderGeometry(0.012, 0.012, 0.014, 14), servoRed);

  // Left & Right curved arc jaws
  const jawL = new THREE.Group();
  const jawR = new THREE.Group();
  jawL.position.set(-0.045, 0.035, 0.04);
  jawR.position.set(0.045, 0.035, 0.04);
  g9End.add(jawL, jawR);
  const arcGeoL = new THREE.CylinderGeometry(0.042, 0.042, 0.072, 18, 1, false, Math.PI * 0.12, Math.PI * 0.76);
  const arcGeoR = new THREE.CylinderGeometry(0.042, 0.042, 0.072, 18, 1, false, Math.PI * 1.12, Math.PI * 0.76);
  add(jawL, arcGeoL, whitePLA, 0.015, 0, 0.02, Math.PI / 2);
  add(jawR, arcGeoR, whitePLA, -0.015, 0, 0.02, Math.PI / 2);
  add(jawL, new THREE.BoxGeometry(0.024, 0.024, 0.055), whitePLA, 0, -0.015, -0.01);
  add(jawR, new THREE.BoxGeometry(0.024, 0.024, 0.055), whitePLA, 0, -0.015, -0.01);

  // Held cube inside G9 gripper
  const heldCube = add(g9End, new THREE.BoxGeometry(0.048, 0.048, 0.048), cubeMat, 0, 0.04, 0.062);
  heldCube.visible = false;

  // Group 9 Upper Chute + Rear Hopper + Tailgate
  const g9Deck = new THREE.Group();
  bodyGroup.add(g9Deck);
  // Two 120mm perforated pillars
  for (const s of [-1, 1]) {
    add(g9Deck, new THREE.BoxGeometry(0.018, 0.22, 0.026), whitePLA, s * 0.14, 0.20, 0.05);
  }
  // Angled main chute with side walls
  const chute = new THREE.Group();
  chute.position.set(0, 0.25, -0.05);
  chute.rotation.x = 0.34;
  g9Deck.add(chute);
  add(chute, new THREE.BoxGeometry(0.24, 0.012, 0.28), whitePLA);
  for (const s of [-1, 1]) add(chute, new THREE.BoxGeometry(0.012, 0.055, 0.28), whitePLA, s * 0.118, 0.028, 0);

  // Rear pivoting hopper (servo 031)
  const g9Hopper = new THREE.Group();
  g9Hopper.position.set(0, 0.17, -0.25);
  g9Deck.add(g9Hopper);
  add(g9Hopper, new THREE.BoxGeometry(0.22, 0.014, 0.18), whitePLA, 0, 0, 0);
  for (const s of [-1, 1]) add(g9Hopper, new THREE.BoxGeometry(0.014, 0.09, 0.18), whitePLA, s * 0.105, 0.045, 0);
  add(g9Hopper, new THREE.BoxGeometry(0.22, 0.09, 0.014), whitePLA, 0, 0.045, 0.088);
  // Sample cubes resting inside hopper
  const hopperCubes = new THREE.Group();
  g9Hopper.add(hopperCubes);
  add(hopperCubes, new THREE.BoxGeometry(0.044, 0.044, 0.044), cubeMat, -0.04, 0.032, 0.01, 0, 0.3, 0);
  add(hopperCubes, new THREE.BoxGeometry(0.044, 0.044, 0.044), cubeMat, 0.03, 0.032, -0.02, 0, -0.4, 0);
  add(hopperCubes, new THREE.BoxGeometry(0.044, 0.044, 0.044), cubeMat, 0.0, 0.072, 0.01, 0.2, 0.5, 0);
  // Dump servo on left side of hopper
  add(g9Deck, new THREE.BoxGeometry(0.048, 0.052, 0.048), servoBody, -0.15, 0.17, -0.25);
  add(g9Deck, new THREE.CylinderGeometry(0.016, 0.016, 0.06, 14), servoRed, -0.13, 0.17, -0.25, 0, 0, Math.PI / 2);
  // Tailgate ramp
  const tailgate = new THREE.Group();
  tailgate.position.set(0, 0.12, -0.35);
  tailgate.rotation.x = 0.52;
  g9Deck.add(tailgate);
  add(tailgate, new THREE.BoxGeometry(0.24, 0.012, 0.19), whitePLA);
  for (const s of [-1, 1]) add(tailgate, new THREE.BoxGeometry(0.012, 0.045, 0.19), whitePLA, s * 0.118, 0.024, 0);

  // MaixCAM Pro camera mast on front-right corner (G9 vision module)
  const camMast = new THREE.Group();
  camMast.position.set(0.18, 0.14, 0.22);
  g9Deck.add(camMast);
  add(camMast, new THREE.CylinderGeometry(0.010, 0.012, 0.18, 12), alum, 0, 0.09, 0);
  add(camMast, new THREE.BoxGeometry(0.078, 0.046, 0.032), charcoalPLA, 0, 0.19, 0);
  add(camMast, new THREE.CylinderGeometry(0.014, 0.015, 0.022, 16), darkMetal, 0, 0.19, 0.02, Math.PI / 2);
  add(camMast, new THREE.CylinderGeometry(0.010, 0.010, 0.024, 16), accentCyan, 0, 0.19, 0.021, Math.PI / 2);

  // --- 4B. GROUP 37 PAYLOAD: Wide Sharp Excavator Scoop + Elevated "Table" + Slotted-Link Dump Bed ---
  const g37End = new THREE.Group();
  g37End.position.set(0, 0.045, 0.02);
  armJ3.add(g37End);
  // Wide, deep excavator bucket with sharpened lip
  add(g37End, new THREE.BoxGeometry(0.17, 0.014, 0.11), whitePLA, 0, 0.01, 0.05);
  add(g37End, new THREE.BoxGeometry(0.17, 0.08, 0.014), whitePLA, 0, 0.045, 0);
  for (const s of [-1, 1]) add(g37End, new THREE.BoxGeometry(0.014, 0.08, 0.11), whitePLA, s * 0.082, 0.045, 0.05);
  // Sharpened front teeth / lip
  add(g37End, new THREE.BoxGeometry(0.17, 0.008, 0.032), alum, 0, 0.010, 0.115, 0.18, 0, 0);
  const scoopSand = add(g37End, new THREE.SphereGeometry(0.058, 12, 10), gravelMat, 0, 0.04, 0.055);
  scoopSand.scale.set(1.2, 0.65, 0.85);
  scoopSand.visible = false;

  const g37Deck = new THREE.Group();
  bodyGroup.add(g37Deck);
  // Elevated "Table" spanning over battery/ESP32
  add(g37Deck, new THREE.BoxGeometry(0.36, 0.016, 0.26), whitePLA, 0, 0.15, -0.06);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    add(g37Deck, new THREE.BoxGeometry(0.018, 0.13, 0.018), whitePLA, sx * 0.16, 0.085, -0.06 + sz * 0.11);
  }
  // Dump servo mounted on the "table" + driving arm
  add(g37Deck, new THREE.BoxGeometry(0.056, 0.052, 0.056), servoBody, 0, 0.18, -0.04);
  const g37PushArm = new THREE.Group();
  g37PushArm.position.set(0, 0.18, -0.04);
  g37Deck.add(g37PushArm);
  add(g37PushArm, new THREE.BoxGeometry(0.022, 0.022, 0.16), servoRed, 0, 0.02, -0.06);

  // Rear dump bed with slanted discharge lip + underside slotted guide block
  const g37Bed = new THREE.Group();
  g37Bed.position.set(0, 0.23, -0.25);
  g37Deck.add(g37Bed);
  add(g37Bed, new THREE.BoxGeometry(0.30, 0.016, 0.28), whitePLA, 0, 0, 0.08);
  for (const s of [-1, 1]) add(g37Bed, new THREE.BoxGeometry(0.016, 0.10, 0.28), whitePLA, s * 0.145, 0.05, 0.08);
  add(g37Bed, new THREE.BoxGeometry(0.30, 0.10, 0.016), whitePLA, 0, 0.05, 0.215);
  // Slotted guide block underneath bed
  add(g37Bed, new THREE.BoxGeometry(0.055, 0.042, 0.085), charcoalPLA, 0, -0.025, 0.10);
  // Gravel load inside bed
  const bedGravel = add(g37Bed, new THREE.SphereGeometry(0.11, 16, 12), gravelMat, 0, 0.055, 0.09);
  bedGravel.scale.set(1.1, 0.55, 1.0);

  // --- 5. VARIANT SWITCH & EXPLODE ---
  let variant = 'g9';
  function setVariant(v) {
    variant = v;
    g9End.visible = g9Deck.visible = v === 'g9';
    g37End.visible = g37Deck.visible = v === 'g37';
  }
  setVariant('g9');

  const explodeParts = [
    { obj: bodyGroup, base: bodyGroup.position.clone(), delta: new THREE.Vector3(0, 0.22, 0) },
    { obj: elecGroup, base: elecGroup.position.clone(), delta: new THREE.Vector3(0, 0.28, 0) },
    { obj: armBase, base: armBase.position.clone(), delta: new THREE.Vector3(0, 0.18, 0.24) },
    { obj: g9Deck, base: g9Deck.position.clone(), delta: new THREE.Vector3(0, 0.34, -0.14) },
    { obj: g37Deck, base: g37Deck.position.clone(), delta: new THREE.Vector3(0, 0.34, -0.14) },
    { obj: rockers.L, base: rockers.L.position.clone(), delta: new THREE.Vector3(-0.22, -0.05, 0) },
    { obj: rockers.R, base: rockers.R.position.clone(), delta: new THREE.Vector3(0.22, -0.05, 0) },
  ];

  function setExplode(e) {
    for (const p of explodeParts) {
      p.obj.position.copy(p.base).addScaledVector(p.delta, e);
    }
  }

  // --- 6. LIVE MECHANISM ANIMATION STATE ---
  let mode = 'idle'; // 'idle' | 'chassis' | 'grab' | 'store' | 'dump' | 'bus'
  let modeTime = 0;
  let busCmd = null;

  function setMode(nextMode, extra = null) {
    mode = nextMode;
    modeTime = 0;
    busCmd = extra;
  }

  function setGripper(open01) {
    const spread = 0.025 + open01 * 0.045;
    jawL.position.x = -spread;
    jawR.position.x = spread;
    centerLink.rotation.z = (open01 - 0.5) * 0.9;
  }

  function update(dt, t) {
    modeTime += dt;
    // Reset neutral poses smoothly
    let targetYaw = 0, targetJ1 = -0.35, targetJ2 = 1.05, targetJ3 = 0.7;
    let targetGrip = 0.75;
    let targetHopper = 0, targetBed = 0;
    let targetRockL = 0, targetRockR = 0;
    let targetSteerFL = 0, targetSteerFR = 0, targetSteerBL = 0, targetSteerBR = 0;
    let wheelSpeedL = 0, wheelSpeedR = 0;
    heldCube.visible = false;
    scoopSand.visible = false;
    hopperCubes.visible = true;
    bedGravel.visible = true;

    if (mode === 'idle') {
      targetYaw = Math.sin(t * 0.45) * 0.16;
      targetJ1 = -0.32 + Math.sin(t * 0.7) * 0.05;
      targetGrip = 0.55 + Math.sin(t * 1.1) * 0.2;
    } else if (mode === 'chassis') {
      // Simulate climbing an obstacle on the left side while differential halves body pitch
      const wave = Math.sin(modeTime * 1.9);
      targetRockL = 0.24 * Math.max(0, wave);
      targetRockR = -targetRockL;
      wheelSpeedL = wheelSpeedR = 2.6;
      targetSteerFL = targetSteerFR = Math.sin(modeTime * 0.9) * 0.28;
      targetSteerBL = targetSteerBR = -targetSteerFL * 0.7;
    } else if (mode === 'grab') {
      // Full 5-second pick-and-place cycle
      const p = (modeTime % 5.0) / 5.0;
      if (p < 0.24) {
        // Reach forward & down toward target
        const k = p / 0.24;
        targetJ1 = THREE.MathUtils.lerp(-0.35, -1.08, k);
        targetJ2 = THREE.MathUtils.lerp(1.05, 0.85, k);
        targetJ3 = THREE.MathUtils.lerp(0.7, 0.95, k);
        targetGrip = 1.0;
      } else if (p < 0.44) {
        // Close gripper / scoop gravel
        const k = (p - 0.24) / 0.20;
        targetJ1 = -1.08;
        targetJ2 = 0.85;
        targetJ3 = variant === 'g37' ? THREE.MathUtils.lerp(0.95, 0.25, k) : 0.95;
        targetGrip = 1.0 - k * 0.92;
        if (k > 0.5) {
          heldCube.visible = variant === 'g9';
          scoopSand.visible = variant === 'g37';
        }
      } else if (p < 0.74) {
        // Lift arm up and back over the chute / dump bed
        const k = (p - 0.44) / 0.30;
        targetJ1 = THREE.MathUtils.lerp(-1.08, 0.38, k);
        targetJ2 = THREE.MathUtils.lerp(0.85, 0.55, k);
        targetJ3 = variant === 'g37' ? THREE.MathUtils.lerp(0.25, 0.55, k) : THREE.MathUtils.lerp(0.95, 1.35, k);
        targetGrip = 0.08;
        heldCube.visible = variant === 'g9';
        scoopSand.visible = variant === 'g37';
      } else if (p < 0.88) {
        // Open gripper / tilt bucket to release cargo into chute/bed
        const k = (p - 0.74) / 0.14;
        targetJ1 = 0.38;
        targetJ2 = 0.55;
        targetJ3 = variant === 'g37' ? THREE.MathUtils.lerp(0.55, 1.85, k) : 1.35;
        targetGrip = 0.08 + k * 0.92;
      } else {
        // Return to ready pose
        const k = (p - 0.88) / 0.12;
        targetJ1 = THREE.MathUtils.lerp(0.38, -0.35, k);
        targetJ2 = THREE.MathUtils.lerp(0.55, 1.05, k);
        targetJ3 = THREE.MathUtils.lerp(1.35, 0.7, k);
        targetGrip = 0.8;
      }
    } else if (mode === 'store') {
      targetJ1 = 0.32;
      targetJ2 = 0.62;
      targetJ3 = 1.32;
      targetGrip = 0.95;
    } else if (mode === 'dump') {
      // Smoothly tilt rear hopper (G9) or >90deg dump bed (G37) and return
      const p = (modeTime % 3.6) / 3.6;
      const lift = p < 0.4 ? p / 0.4 : p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35;
      const smooth = lift * lift * (3 - 2 * lift);
      targetHopper = smooth * 1.15;
      targetBed = smooth * 1.65; // >90 deg (1.57 rad)
      if (p > 0.45 && p < 0.82) {
        hopperCubes.visible = false;
        bedGravel.visible = false;
      }
    } else if (mode === 'bus' && busCmd) {
      if (busCmd === '001') wheelSpeedL = 4.2;
      if (busCmd === '011') targetSteerFL = Math.sin(modeTime * 3.0) * 0.55;
      if (busCmd === '022') targetJ1 = -0.35 - Math.sin(modeTime * 2.2) * 0.48;
      if (busCmd === '024') targetGrip = 0.5 + Math.sin(modeTime * 3.6) * 0.45;
      if (busCmd === '031') { targetHopper = (0.5 + 0.5 * Math.sin(modeTime * 2.2)) * 1.1; targetBed = targetHopper * 1.4; }
    }

    const k = 1 - Math.exp(-8 * dt);
    armYaw.rotation.y = THREE.MathUtils.lerp(armYaw.rotation.y, targetYaw, k);
    armJ1.rotation.x = THREE.MathUtils.lerp(armJ1.rotation.x, targetJ1, k);
    armJ2.rotation.x = THREE.MathUtils.lerp(armJ2.rotation.x, targetJ2, k);
    armJ3.rotation.x = THREE.MathUtils.lerp(armJ3.rotation.x, targetJ3, k);
    setGripper(targetGrip);

    g9Hopper.rotation.x = THREE.MathUtils.lerp(g9Hopper.rotation.x, -targetHopper, k);
    g37Bed.rotation.x = THREE.MathUtils.lerp(g37Bed.rotation.x, -targetBed, k);
    g37PushArm.rotation.x = g37Bed.rotation.x * 0.65;

    rockers.L.rotation.x = THREE.MathUtils.lerp(rockers.L.rotation.x, targetRockL, k);
    rockers.R.rotation.x = THREE.MathUtils.lerp(rockers.R.rotation.x, targetRockR, k);
    // 3 bevel gears rotate coherently with the rocker differential
    gearL.rotation.x = rockers.L.rotation.x * 2.2;
    gearR.rotation.x = -rockers.R.rotation.x * 2.2;
    gearTop.rotation.y = (rockers.L.rotation.x - rockers.R.rotation.x) * 2.2;
    chassisPivot.rotation.x = (rockers.L.rotation.x + rockers.R.rotation.x) * 0.5;

    steerPivots.fl.rotation.y = THREE.MathUtils.lerp(steerPivots.fl.rotation.y, targetSteerFL, k);
    steerPivots.fr.rotation.y = THREE.MathUtils.lerp(steerPivots.fr.rotation.y, targetSteerFR, k);
    steerPivots.bl.rotation.y = THREE.MathUtils.lerp(steerPivots.bl.rotation.y, targetSteerBL, k);
    steerPivots.br.rotation.y = THREE.MathUtils.lerp(steerPivots.br.rotation.y, targetSteerBR, k);

    for (const [key, w] of Object.entries(wheels)) {
      const spd = key.endsWith('l') ? wheelSpeedL : wheelSpeedR;
      if (spd) w.rotation.x += spd * dt;
    }

    // Subtle heartbeat on ESP32 status LED
    statusLed.material.emissiveIntensity = 0.45 + 0.45 * Math.sin(t * 4.0);
  }

  const cameraViews = {
    overview: { pos: [1.38, 1.05, 1.58], target: [0, 0.48, 0.08] },
    chassis: { pos: [1.18, 0.50, 1.05], target: [0, 0.30, 0.04] },
    grab: { pos: [1.15, 0.88, 1.48], target: [0, 0.52, 0.24] },
    store: { pos: [1.05, 1.05, 0.58], target: [0, 0.52, -0.06] },
    dump: { pos: [-1.12, 0.82, -1.25], target: [0, 0.48, -0.18] },
    bus: { pos: [0.78, 1.05, 0.78], target: [0.02, 0.42, 0.04] },
  };

  return { root, setVariant, setExplode, setMode, update, cameraViews };
}
