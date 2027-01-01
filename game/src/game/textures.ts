import * as THREE from 'three';

function configureColorTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

function drawPencilHatch(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  alpha = 0.08,
): void {
  ctx.save();
  ctx.strokeStyle = `rgba(20, 20, 20, ${alpha})`;
  ctx.lineWidth = 1;
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const len = 10 + Math.random() * 28;
    const ang = (Math.random() > 0.5 ? 0.65 : -0.65) + (Math.random() - 0.5) * 0.25;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();
}

export interface ProceduralTexturePack {
  graphFloor: THREE.CanvasTexture;
  courtyardFloor: THREE.CanvasTexture;
  ruledWall: THREE.CanvasTexture;
  ceilingPaper: THREE.CanvasTexture;
  cardboard: THREE.CanvasTexture;
  lockerDoor: THREE.CanvasTexture;
  gateDoorLocked: THREE.CanvasTexture;
  gateDoorUnlocked: THREE.CanvasTexture;
  examSheet: THREE.CanvasTexture;
  examSheetMath: THREE.CanvasTexture;
  examSheetScience: THREE.CanvasTexture;
  examSheetLit: THREE.CanvasTexture;
  batteryWrap: THREE.CanvasTexture;
  missCircleBody: THREE.CanvasTexture;
  missCircleCompass: THREE.CanvasTexture;
  missBloomieBody: THREE.CanvasTexture;
  missBloomieCutter: THREE.CanvasTexture;
  missThavelBody: THREE.CanvasTexture;
  missThavelClaw: THREE.CanvasTexture;
  crumpledPaper: THREE.CanvasTexture;
  oreoPack: THREE.CanvasTexture;
  studentCutoutP1: THREE.CanvasTexture;
  studentCutoutP2: THREE.CanvasTexture;
  tapedOverlay: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTexturePack(maxAnisotropy: number): ProceduralTexturePack {
  const all: THREE.Texture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // 1. Graph-paper school floor
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fCtx = floorCanvas.getContext('2d')!;
  fCtx.fillStyle = '#EAE6DC';
  fCtx.fillRect(0, 0, 512, 512);
  // Subtle alternating paper checkerboard tiles
  fCtx.fillStyle = '#DED9CD';
  for (let gx = 0; gx < 2; gx++) {
    for (let gy = 0; gy < 2; gy++) {
      if ((gx + gy) % 2 === 0) {
        fCtx.fillRect(gx * 256, gy * 256, 256, 256);
      }
    }
  }
  // Fine notebook quad grid
  fCtx.strokeStyle = 'rgba(20, 20, 20, 0.16)';
  fCtx.lineWidth = 1.5;
  for (let i = 0; i <= 512; i += 32) {
    fCtx.beginPath();
    fCtx.moveTo(i, 0);
    fCtx.lineTo(i, 512);
    fCtx.stroke();
    fCtx.beginPath();
    fCtx.moveTo(0, i);
    fCtx.lineTo(512, i);
    fCtx.stroke();
  }
  // Thick tile borders
  fCtx.strokeStyle = '#181818';
  fCtx.lineWidth = 4;
  fCtx.strokeRect(0, 0, 256, 256);
  fCtx.strokeRect(256, 0, 256, 256);
  fCtx.strokeRect(0, 256, 256, 256);
  fCtx.strokeRect(256, 256, 256, 256);
  drawPencilHatch(fCtx, 512, 512, 160, 0.06);
  const graphFloor = reg(configureColorTexture(floorCanvas, 10, 11, maxAnisotropy));

  // 2. Courtyard paper-concrete floor
  const courtCanvas = document.createElement('canvas');
  courtCanvas.width = 512;
  courtCanvas.height = 512;
  const cCtx = courtCanvas.getContext('2d')!;
  cCtx.fillStyle = '#CFCBC1';
  cCtx.fillRect(0, 0, 512, 512);
  cCtx.strokeStyle = '#1A1A1A';
  cCtx.lineWidth = 4;
  for (let i = 0; i <= 512; i += 128) {
    cCtx.beginPath();
    cCtx.moveTo(i, 0);
    cCtx.lineTo(i, 512);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.moveTo(0, i);
    cCtx.lineTo(512, i);
    cCtx.stroke();
  }
  drawPencilHatch(cCtx, 512, 512, 220, 0.09);
  const courtyardFloor = reg(configureColorTexture(courtCanvas, 4, 4, maxAnisotropy));

  // 3. Ruled-paper school walls with wainscoting and ink baseboard
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 512;
  wallCanvas.height = 512;
  const wCtx = wallCanvas.getContext('2d')!;
  wCtx.fillStyle = '#F2EFE8';
  wCtx.fillRect(0, 0, 512, 512);
  // Lower wainscot panel
  wCtx.fillStyle = '#DCD8CF';
  wCtx.fillRect(0, 325, 512, 187);
  // Notebook ruled lines on upper wall
  wCtx.strokeStyle = 'rgba(20, 20, 20, 0.14)';
  wCtx.lineWidth = 2;
  for (let y = 28; y < 320; y += 28) {
    wCtx.beginPath();
    wCtx.moveTo(0, y);
    wCtx.lineTo(512, y);
    wCtx.stroke();
  }
  // Vertical margin rule
  wCtx.strokeStyle = 'rgba(20, 20, 20, 0.25)';
  wCtx.lineWidth = 3;
  wCtx.beginPath();
  wCtx.moveTo(64, 0);
  wCtx.lineTo(64, 325);
  wCtx.stroke();
  // Ink horizontal trim + baseboard
  wCtx.fillStyle = '#161616';
  wCtx.fillRect(0, 320, 512, 10);
  wCtx.fillRect(0, 480, 512, 32);
  // Vertical marker hatch on lower panel
  wCtx.strokeStyle = 'rgba(20, 20, 20, 0.2)';
  wCtx.lineWidth = 2;
  for (let x = 32; x < 512; x += 64) {
    wCtx.beginPath();
    wCtx.moveTo(x, 330);
    wCtx.lineTo(x, 480);
    wCtx.stroke();
  }
  drawPencilHatch(wCtx, 512, 512, 130, 0.05);
  const ruledWall = reg(configureColorTexture(wallCanvas, 1, 1, maxAnisotropy));

  // 4. Ceiling paper tiles with faint ink seams
  const ceilCanvas = document.createElement('canvas');
  ceilCanvas.width = 512;
  ceilCanvas.height = 512;
  const clCtx = ceilCanvas.getContext('2d')!;
  clCtx.fillStyle = '#C9C5BC';
  clCtx.fillRect(0, 0, 512, 512);
  clCtx.strokeStyle = '#1F1F1F';
  clCtx.lineWidth = 4;
  for (let i = 0; i <= 512; i += 128) {
    clCtx.beginPath();
    clCtx.moveTo(i, 0);
    clCtx.lineTo(i, 512);
    clCtx.stroke();
    clCtx.beginPath();
    clCtx.moveTo(0, i);
    clCtx.lineTo(512, i);
    clCtx.stroke();
  }
  drawPencilHatch(clCtx, 512, 512, 100, 0.07);
  const ceilingPaper = reg(configureColorTexture(ceilCanvas, 8, 8, maxAnisotropy));

  // 5. Corrugated cardboard for desks & boxes
  const cardCanvas = document.createElement('canvas');
  cardCanvas.width = 256;
  cardCanvas.height = 256;
  const cbCtx = cardCanvas.getContext('2d')!;
  cbCtx.fillStyle = '#C8C3B8';
  cbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    cbCtx.fillStyle = y % 16 === 0 ? 'rgba(20,20,20,0.09)' : 'rgba(255,255,255,0.12)';
    cbCtx.fillRect(0, y, 256, 4);
  }
  cbCtx.strokeStyle = '#141414';
  cbCtx.lineWidth = 6;
  cbCtx.strokeRect(3, 3, 250, 250);
  drawPencilHatch(cbCtx, 256, 256, 90, 0.08);
  const cardboard = reg(configureColorTexture(cardCanvas, 1, 1, maxAnisotropy));

  // 6. Locker door with black ink slits & handle
  const lockCanvas = document.createElement('canvas');
  lockCanvas.width = 256;
  lockCanvas.height = 512;
  const lCtx = lockCanvas.getContext('2d')!;
  lCtx.fillStyle = '#D9D6CF';
  lCtx.fillRect(0, 0, 256, 512);
  lCtx.strokeStyle = '#111111';
  lCtx.lineWidth = 10;
  lCtx.strokeRect(8, 8, 240, 496);
  // Inner panel frame
  lCtx.lineWidth = 4;
  lCtx.strokeRect(24, 28, 208, 456);
  // Vent slats
  lCtx.fillStyle = '#111111';
  for (let i = 0; i < 5; i++) {
    lCtx.fillRect(54, 70 + i * 24, 148, 12);
  }
  // Number plate
  lCtx.fillStyle = '#111111';
  lCtx.fillRect(96, 212, 64, 30);
  lCtx.fillStyle = '#F4F1EA';
  lCtx.font = 'bold 20px monospace';
  lCtx.textAlign = 'center';
  lCtx.textBaseline = 'middle';
  lCtx.fillText('FPE', 128, 227);
  // Handle
  lCtx.fillStyle = '#111111';
  lCtx.fillRect(192, 260, 20, 62);
  // Lower vents
  for (let i = 0; i < 3; i++) {
    lCtx.fillRect(54, 390 + i * 22, 148, 10);
  }
  drawPencilHatch(lCtx, 256, 512, 60, 0.08);
  const lockerDoor = reg(configureColorTexture(lockCanvas, 1, 1, maxAnisotropy));

  // 7. Exit Gate Doors (Locked & Unlocked)
  const buildGateTex = (unlocked: boolean) => {
    const gc = document.createElement('canvas');
    gc.width = 512;
    gc.height = 512;
    const gx = gc.getContext('2d')!;
    gx.fillStyle = unlocked ? '#E6F5FC' : '#E8E3DC';
    gx.fillRect(0, 0, 512, 512);
    // Stripes
    gx.strokeStyle = unlocked ? '#0EA5E9' : '#141414';
    gx.lineWidth = 10;
    for (let x = 32; x < 512; x += 64) {
      gx.beginPath();
      gx.moveTo(x, 0);
      gx.lineTo(x, 512);
      gx.stroke();
    }
    // Crossbar
    gx.fillStyle = unlocked ? '#0EA5E9' : '#DC2626';
    gx.fillRect(0, 210, 512, 86);
    gx.strokeStyle = '#111111';
    gx.lineWidth = 8;
    gx.strokeRect(4, 210, 504, 86);
    gx.fillStyle = '#FFFFFF';
    gx.font = 'bold 46px sans-serif';
    gx.textAlign = 'center';
    gx.textBaseline = 'middle';
    gx.fillText(unlocked ? 'ВЫХОД ОТКРЫТ' : 'ЗАПЕРТО: 5 ЛИСТОВ F', 256, 255);
    // Frame
    gx.strokeStyle = '#111111';
    gx.lineWidth = 18;
    gx.strokeRect(9, 9, 494, 494);
    return reg(configureColorTexture(gc, 1, 1, maxAnisotropy));
  };
  const gateDoorLocked = buildGateTex(false);
  const gateDoorUnlocked = buildGateTex(true);

  // 8. Subject-specific Exam Sheets with red "F"
  const buildExamSheetTex = (subjectTitle: string, accentHex: string, subFormula: string) => {
    const exCanvas = document.createElement('canvas');
    exCanvas.width = 256;
    exCanvas.height = 340;
    const exCtx = exCanvas.getContext('2d')!;
    exCtx.fillStyle = '#FFFFFF';
    exCtx.fillRect(0, 0, 256, 340);
    // Ruled lines
    exCtx.strokeStyle = 'rgba(14, 165, 233, 0.35)';
    exCtx.lineWidth = 2;
    for (let y = 52; y < 320; y += 22) {
      exCtx.beginPath();
      exCtx.moveTo(16, y);
      exCtx.lineTo(240, y);
      exCtx.stroke();
    }
    // Subject color header band
    exCtx.fillStyle = accentHex;
    exCtx.fillRect(4, 4, 248, 36);
    // Ink border
    exCtx.strokeStyle = '#111111';
    exCtx.lineWidth = 8;
    exCtx.strokeRect(4, 4, 248, 332);
    exCtx.beginPath();
    exCtx.moveTo(4, 40);
    exCtx.lineTo(252, 40);
    exCtx.stroke();
    // Subject title on top band
    exCtx.fillStyle = accentHex === '#FACC15' ? '#111111' : '#FFFFFF';
    exCtx.font = 'bold 20px sans-serif';
    exCtx.textAlign = 'center';
    exCtx.textBaseline = 'middle';
    exCtx.fillText(subjectTitle, 128, 23);
    exCtx.textAlign = 'left';
    exCtx.textBaseline = 'alphabetic';
    // Formula / subject scribbles
    exCtx.fillStyle = '#111111';
    exCtx.font = 'bold 18px monospace';
    exCtx.fillText(subFormula, 20, 68);
    exCtx.fillRect(20, 82, 130, 5);
    exCtx.fillRect(20, 104, 105, 5);
    exCtx.fillRect(20, 254, 180, 5);
    exCtx.fillRect(20, 276, 130, 5);
    // Giant red "F" grade + circle
    exCtx.save();
    exCtx.translate(152, 178);
    exCtx.rotate(-0.14);
    exCtx.strokeStyle = '#DC2626';
    exCtx.lineWidth = 10;
    exCtx.beginPath();
    exCtx.arc(0, 0, 60, 0, Math.PI * 2);
    exCtx.stroke();
    exCtx.fillStyle = '#DC2626';
    exCtx.font = '900 102px sans-serif';
    exCtx.textAlign = 'center';
    exCtx.textBaseline = 'middle';
    exCtx.fillText('F', 0, 6);
    exCtx.restore();
    return reg(configureColorTexture(exCanvas, 1, 1, maxAnisotropy));
  };
  const examSheetMath = buildExamSheetTex('МАТЕМАТИКА', '#DC2626', 'πr² = ?');
  const examSheetScience = buildExamSheetTex('НАУКА', '#FACC15', 'H₂O · t°C');
  const examSheetLit = buildExamSheetTex('ЛИТЕРАТУРА', '#9333EA', 'А — Я');
  const examSheet = examSheetMath;

  // 9. Yellow Battery Wrap
  const batCanvas = document.createElement('canvas');
  batCanvas.width = 128;
  batCanvas.height = 128;
  const bCtx = batCanvas.getContext('2d')!;
  bCtx.fillStyle = '#FACC15';
  bCtx.fillRect(0, 0, 128, 128);
  bCtx.fillStyle = '#141414';
  bCtx.fillRect(0, 0, 128, 28);
  bCtx.fillRect(0, 100, 128, 28);
  bCtx.strokeStyle = '#141414';
  bCtx.lineWidth = 6;
  bCtx.strokeRect(3, 3, 122, 122);
  // Lightning bolt
  bCtx.fillStyle = '#141414';
  bCtx.beginPath();
  bCtx.moveTo(72, 36);
  bCtx.lineTo(44, 70);
  bCtx.lineTo(62, 70);
  bCtx.lineTo(54, 94);
  bCtx.lineTo(84, 58);
  bCtx.lineTo(66, 58);
  bCtx.closePath();
  bCtx.fill();
  const batteryWrap = reg(configureColorTexture(batCanvas, 1, 1, maxAnisotropy));

  // 10. Miss Circle Paper Cutout Body (high-contrast stylized silhouette)
  const mcCanvas = document.createElement('canvas');
  mcCanvas.width = 512;
  mcCanvas.height = 768;
  const mc = mcCanvas.getContext('2d')!;
  mc.clearRect(0, 0, 512, 768);
  // White paper cutout halo outline
  const drawMissCircleShape = (strokeWidth: number, strokeStyle: string, fillAll: boolean) => {
    mc.save();
    mc.strokeStyle = strokeStyle;
    mc.lineWidth = strokeWidth;
    mc.lineJoin = 'round';
    mc.lineCap = 'round';

    // Spiky hair mass (iconic FPE pine-tree hair horns silhouette)
    mc.beginPath();
    mc.moveTo(256, 48);
    mc.lineTo(192, 128);
    mc.lineTo(132, 96);
    mc.lineTo(156, 178);
    mc.lineTo(86, 224);
    mc.lineTo(148, 272);
    mc.lineTo(118, 355);
    mc.lineTo(186, 336);
    mc.lineTo(156, 520);
    mc.lineTo(256, 492);
    mc.lineTo(356, 520);
    mc.lineTo(326, 336);
    mc.lineTo(394, 355);
    mc.lineTo(364, 272);
    mc.lineTo(426, 224);
    mc.lineTo(356, 178);
    mc.lineTo(380, 96);
    mc.lineTo(320, 128);
    mc.closePath();
    if (fillAll) {
      mc.fillStyle = '#0E0E10';
      mc.fill();
    }
    mc.stroke();

    // Tall black blazer/dress torso & sharp collar
    mc.beginPath();
    mc.moveTo(194, 310);
    mc.lineTo(318, 310);
    mc.lineTo(368, 690);
    mc.lineTo(286, 690);
    mc.lineTo(266, 742);
    mc.lineTo(246, 742);
    mc.lineTo(226, 690);
    mc.lineTo(144, 690);
    mc.closePath();
    if (fillAll) {
      mc.fillStyle = '#141417';
      mc.fill();
    }
    mc.stroke();
    mc.restore();
  };

  // Outer white cardboard cutout rim
  drawMissCircleShape(28, '#F4F1EA', false);
  // Crisp black silhouette + ink contour
  drawMissCircleShape(10, '#09090B', true);

  // White paper face
  mc.fillStyle = '#F7F5F0';
  mc.strokeStyle = '#0B0B0D';
  mc.lineWidth = 8;
  mc.beginPath();
  mc.moveTo(188, 198);
  mc.quadraticCurveTo(256, 168, 324, 198);
  mc.lineTo(314, 294);
  mc.quadraticCurveTo(256, 328, 198, 294);
  mc.closePath();
  mc.fill();
  mc.stroke();

  // Sharp white shirt lapel + red tie
  mc.fillStyle = '#F4F1EA';
  mc.beginPath();
  mc.moveTo(212, 312);
  mc.lineTo(300, 312);
  mc.lineTo(256, 442);
  mc.closePath();
  mc.fill();
  mc.stroke();
  // Red tie / danger marker
  mc.fillStyle = '#DC2626';
  mc.beginPath();
  mc.moveTo(244, 318);
  mc.lineTo(268, 318);
  mc.lineTo(276, 408);
  mc.lineTo(256, 436);
  mc.lineTo(236, 408);
  mc.closePath();
  mc.fill();
  mc.stroke();

  // Strict eyes & angry brows
  mc.fillStyle = '#0A0A0A';
  mc.beginPath();
  mc.ellipse(226, 236, 12, 16, 0.1, 0, Math.PI * 2);
  mc.fill();
  mc.beginPath();
  mc.ellipse(286, 236, 12, 16, -0.1, 0, Math.PI * 2);
  mc.fill();
  // Crimson glinting pupils
  mc.fillStyle = '#DC2626';
  mc.beginPath();
  mc.arc(227, 238, 4.5, 0, Math.PI * 2);
  mc.arc(285, 238, 4.5, 0, Math.PI * 2);
  mc.fill();
  // Brows
  mc.strokeStyle = '#0A0A0A';
  mc.lineWidth = 7;
  mc.beginPath();
  mc.moveTo(204, 212);
  mc.lineTo(242, 224);
  mc.moveTo(308, 212);
  mc.lineTo(270, 224);
  mc.stroke();
  // Unsettling sharp grin
  mc.fillStyle = '#0A0A0A';
  mc.beginPath();
  mc.moveTo(222, 272);
  mc.quadraticCurveTo(256, 294, 290, 272);
  mc.lineTo(282, 266);
  mc.quadraticCurveTo(256, 278, 230, 266);
  mc.closePath();
  mc.fill();
  mc.fillStyle = '#FFFFFF';
  for (let tx = 232; tx <= 276; tx += 11) {
    mc.beginPath();
    mc.moveTo(tx, 270);
    mc.lineTo(tx + 5, 281);
    mc.lineTo(tx + 10, 270);
    mc.fill();
  }

  // White paper stripe cuffs & skirt edge
  mc.strokeStyle = '#F4F1EA';
  mc.lineWidth = 6;
  mc.beginPath();
  mc.moveTo(154, 678);
  mc.lineTo(224, 678);
  mc.moveTo(288, 678);
  mc.lineTo(358, 678);
  mc.stroke();

  // Sharp "F-" badge pinned on chest
  mc.fillStyle = '#DC2626';
  mc.fillRect(280, 344, 34, 40);
  mc.strokeStyle = '#F4F1EA';
  mc.lineWidth = 3;
  mc.strokeRect(280, 344, 34, 40);
  mc.fillStyle = '#FFFFFF';
  mc.font = '900 28px sans-serif';
  mc.textAlign = 'center';
  mc.textBaseline = 'middle';
  mc.fillText('F', 297, 366);

  const missCircleBody = reg(new THREE.CanvasTexture(mcCanvas));
  missCircleBody.colorSpace = THREE.SRGBColorSpace;
  missCircleBody.anisotropy = Math.min(maxAnisotropy, 8);

  // 11. Giant Drafting Compass Arm Cutout
  const cpCanvas = document.createElement('canvas');
  cpCanvas.width = 256;
  cpCanvas.height = 512;
  const cp = cpCanvas.getContext('2d')!;
  cp.clearRect(0, 0, 256, 512);
  // Outer white cutout stroke
  const drawCompass = (sw: number, col: string, fill: boolean) => {
    cp.save();
    cp.strokeStyle = col;
    cp.lineWidth = sw;
    cp.lineJoin = 'round';
    // Joint ring
    cp.beginPath();
    cp.arc(128, 70, 34, 0, Math.PI * 2);
    if (fill) {
      cp.fillStyle = '#202226';
      cp.fill();
    }
    cp.stroke();
    // Long spike blade
    cp.beginPath();
    cp.moveTo(106, 92);
    cp.lineTo(48, 492);
    cp.lineTo(128, 128);
    cp.closePath();
    if (fill) {
      cp.fillStyle = '#E5E7EB';
      cp.fill();
    }
    cp.stroke();
    // Second leg with red pencil tip
    cp.beginPath();
    cp.moveTo(128, 128);
    cp.lineTo(206, 446);
    cp.lineTo(150, 92);
    cp.closePath();
    if (fill) {
      cp.fillStyle = '#141416';
      cp.fill();
    }
    cp.stroke();
    cp.restore();
  };
  drawCompass(22, '#F4F1EA', false);
  drawCompass(8, '#09090B', true);
  // Crimson tip accent on compass blade
  cp.fillStyle = '#DC2626';
  cp.beginPath();
  cp.moveTo(64, 385);
  cp.lineTo(48, 492);
  cp.lineTo(84, 382);
  cp.closePath();
  cp.fill();
  cp.strokeStyle = '#09090B';
  cp.lineWidth = 4;
  cp.stroke();
  const missCircleCompass = reg(new THREE.CanvasTexture(cpCanvas));
  missCircleCompass.colorSpace = THREE.SRGBColorSpace;
  missCircleCompass.anisotropy = Math.min(maxAnisotropy, 8);

  // 12. Student Paper Cutouts (for 2P co-op visibility)
  const buildStudentCutout = (accent: string, badge: string) => {
    const sc = document.createElement('canvas');
    sc.width = 256;
    sc.height = 512;
    const s = sc.getContext('2d')!;
    s.clearRect(0, 0, 256, 512);
    const drawBase = (sw: number, col: string, fill: boolean) => {
      s.strokeStyle = col;
      s.lineWidth = sw;
      s.lineJoin = 'round';
      // Head
      s.beginPath();
      s.arc(128, 120, 62, 0, Math.PI * 2);
      if (fill) {
        s.fillStyle = '#F7F5F0';
        s.fill();
      }
      s.stroke();
      // Torso sweater
      s.beginPath();
      s.moveTo(66, 200);
      s.lineTo(190, 200);
      s.lineTo(208, 360);
      s.lineTo(164, 360);
      s.lineTo(160, 488);
      s.lineTo(132, 488);
      s.lineTo(128, 376);
      s.lineTo(124, 488);
      s.lineTo(96, 488);
      s.lineTo(92, 360);
      s.lineTo(48, 360);
      s.closePath();
      if (fill) {
        s.fillStyle = '#1C1D21';
        s.fill();
      }
      s.stroke();
    };
    drawBase(20, '#F4F1EA', false);
    drawBase(8, '#0E0E10', true);
    // Hair tuft
    s.fillStyle = '#111111';
    s.beginPath();
    s.moveTo(68, 118);
    s.quadraticCurveTo(96, 36, 152, 54);
    s.lineTo(192, 92);
    s.lineTo(174, 108);
    s.lineTo(132, 84);
    s.lineTo(86, 114);
    s.closePath();
    s.fill();
    // Accent scarf / ribbon
    s.fillStyle = accent;
    s.strokeStyle = '#0E0E10';
    s.lineWidth = 4;
    s.fillRect(92, 186, 72, 26);
    s.strokeRect(92, 186, 72, 26);
    // Eyes
    s.fillStyle = '#0E0E10';
    s.beginPath();
    s.arc(108, 122, 8, 0, Math.PI * 2);
    s.arc(148, 122, 8, 0, Math.PI * 2);
    s.fill();
    // Label badge on chest
    s.fillStyle = '#F4F1EA';
    s.fillRect(96, 250, 64, 42);
    s.strokeRect(96, 250, 64, 42);
    s.fillStyle = '#0E0E10';
    s.font = 'bold 28px monospace';
    s.textAlign = 'center';
    s.textBaseline = 'middle';
    s.fillText(badge, 128, 272);
    const tex = reg(new THREE.CanvasTexture(sc));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(maxAnisotropy, 8);
    return tex;
  };
  const studentCutoutP1 = buildStudentCutout('#0EA5E9', 'P1');
  const studentCutoutP2 = buildStudentCutout('#FACC15', 'P2');

  // 13. Duct-tape X overlay texture (for downed co-op player)
  const tapeCanvas = document.createElement('canvas');
  tapeCanvas.width = 256;
  tapeCanvas.height = 256;
  const tCtx = tapeCanvas.getContext('2d')!;
  tCtx.clearRect(0, 0, 256, 256);
  tCtx.save();
  tCtx.translate(128, 128);
  tCtx.rotate(0.5);
  tCtx.fillStyle = '#D4D0C8';
  tCtx.strokeStyle = '#141414';
  tCtx.lineWidth = 6;
  tCtx.fillRect(-130, -24, 260, 48);
  tCtx.strokeRect(-130, -24, 260, 48);
  tCtx.rotate(-1.0);
  tCtx.fillRect(-130, -24, 260, 48);
  tCtx.strokeRect(-130, -24, 260, 48);
  tCtx.restore();
  const tapedOverlay = reg(new THREE.CanvasTexture(tapeCanvas));
  tapedOverlay.colorSpace = THREE.SRGBColorSpace;

  // 14. Miss Bloomie Paper Cutout Body (shorter, sharp bob hair, white blouse + black vest)
  const blCanvas = document.createElement('canvas');
  blCanvas.width = 512;
  blCanvas.height = 768;
  const bl = blCanvas.getContext('2d')!;
  bl.clearRect(0, 0, 512, 768);
  const drawBloomie = (sw: number, col: string, fill: boolean) => {
    bl.save();
    bl.strokeStyle = col;
    bl.lineWidth = sw;
    bl.lineJoin = 'round';
    bl.lineCap = 'round';
    // Sharp asymmetric angular bob hair + spiky crown
    bl.beginPath();
    bl.moveTo(256, 130);
    bl.lineTo(175, 165);
    bl.lineTo(126, 250);
    bl.lineTo(148, 375);
    bl.lineTo(192, 345);
    bl.lineTo(320, 345);
    bl.lineTo(368, 385);
    bl.lineTo(392, 240);
    bl.lineTo(335, 155);
    bl.closePath();
    if (fill) {
      bl.fillStyle = '#0E0E11';
      bl.fill();
    }
    bl.stroke();
    // Crisp teacher dress/blazer silhouette
    bl.beginPath();
    bl.moveTo(205, 345);
    bl.lineTo(307, 345);
    bl.lineTo(352, 650);
    bl.lineTo(290, 650);
    bl.lineTo(282, 742);
    bl.lineTo(260, 742);
    bl.lineTo(256, 656);
    bl.lineTo(252, 742);
    bl.lineTo(230, 742);
    bl.lineTo(222, 650);
    bl.lineTo(160, 650);
    bl.closePath();
    if (fill) {
      bl.fillStyle = '#18181B';
      bl.fill();
    }
    bl.stroke();
    bl.restore();
  };
  drawBloomie(26, '#F4F1EA', false);
  drawBloomie(10, '#09090B', true);
  // White collar & vest triangles
  bl.fillStyle = '#F7F5F0';
  bl.strokeStyle = '#0B0B0D';
  bl.lineWidth = 7;
  bl.beginPath();
  bl.moveTo(216, 348);
  bl.lineTo(296, 348);
  bl.lineTo(256, 468);
  bl.closePath();
  bl.fill();
  bl.stroke();
  // Yellow pencil bow / alert stripe
  bl.fillStyle = '#FACC15';
  bl.beginPath();
  bl.moveTo(234, 355);
  bl.lineTo(278, 355);
  bl.lineTo(256, 396);
  bl.closePath();
  bl.fill();
  bl.stroke();
  // Face
  bl.fillStyle = '#F7F5F0';
  bl.beginPath();
  bl.moveTo(192, 232);
  bl.quadraticCurveTo(256, 200, 320, 232);
  bl.lineTo(310, 330);
  bl.quadraticCurveTo(256, 356, 202, 330);
  bl.closePath();
  bl.fill();
  bl.stroke();
  // Fierce eyes with bright red pinpoint & smirk
  bl.fillStyle = '#0A0A0A';
  bl.beginPath();
  bl.ellipse(228, 272, 13, 12, 0.15, 0, Math.PI * 2);
  bl.ellipse(284, 272, 13, 12, -0.15, 0, Math.PI * 2);
  bl.fill();
  bl.fillStyle = '#DC2626';
  bl.beginPath();
  bl.arc(229, 273, 4.5, 0, Math.PI * 2);
  bl.arc(283, 273, 4.5, 0, Math.PI * 2);
  bl.fill();
  bl.strokeStyle = '#0A0A0A';
  bl.lineWidth = 6;
  bl.beginPath();
  bl.moveTo(205, 248);
  bl.lineTo(244, 260);
  bl.moveTo(307, 248);
  bl.lineTo(268, 260);
  bl.stroke();
  bl.beginPath();
  bl.moveTo(232, 306);
  bl.quadraticCurveTo(256, 326, 286, 304);
  bl.stroke();
  // Badge "B"
  bl.fillStyle = '#DC2626';
  bl.fillRect(278, 396, 32, 38);
  bl.strokeStyle = '#F4F1EA';
  bl.lineWidth = 3;
  bl.strokeRect(278, 396, 32, 38);
  bl.fillStyle = '#FFFFFF';
  bl.font = '900 26px sans-serif';
  bl.textAlign = 'center';
  bl.textBaseline = 'middle';
  bl.fillText('B', 294, 416);
  const missBloomieBody = reg(new THREE.CanvasTexture(blCanvas));
  missBloomieBody.colorSpace = THREE.SRGBColorSpace;
  missBloomieBody.anisotropy = Math.min(maxAnisotropy, 8);

  // 15. Miss Bloomie Box-Cutter / Utility Knife Arm
  const bcCanvas = document.createElement('canvas');
  bcCanvas.width = 256;
  bcCanvas.height = 512;
  const bc = bcCanvas.getContext('2d')!;
  const drawCutter = (sw: number, col: string, fill: boolean) => {
    bc.save();
    bc.strokeStyle = col;
    bc.lineWidth = sw;
    bc.lineJoin = 'round';
    // Handle casing
    bc.beginPath();
    bc.roundRect(92, 46, 72, 210, 14);
    if (fill) {
      bc.fillStyle = '#18181B';
      bc.fill();
    }
    bc.stroke();
    // Long angled snap blade
    bc.beginPath();
    bc.moveTo(106, 250);
    bc.lineTo(150, 250);
    bc.lineTo(150, 442);
    bc.lineTo(94, 492);
    bc.closePath();
    if (fill) {
      bc.fillStyle = '#E5E7EB';
      bc.fill();
    }
    bc.stroke();
    bc.restore();
  };
  drawCutter(22, '#F4F1EA', false);
  drawCutter(8, '#09090B', true);
  // Snap lines on blade + yellow slider button
  bc.fillStyle = '#FACC15';
  bc.fillRect(108, 128, 40, 42);
  bc.strokeStyle = '#09090B';
  bc.lineWidth = 5;
  bc.strokeRect(108, 128, 40, 42);
  bc.beginPath();
  bc.moveTo(104, 300);
  bc.lineTo(148, 326);
  bc.moveTo(102, 355);
  bc.lineTo(148, 381);
  bc.moveTo(98, 410);
  bc.lineTo(148, 436);
  bc.stroke();
  bc.fillStyle = '#DC2626';
  bc.beginPath();
  bc.moveTo(96, 446);
  bc.lineTo(148, 442);
  bc.lineTo(94, 492);
  bc.closePath();
  bc.fill();
  const missBloomieCutter = reg(new THREE.CanvasTexture(bcCanvas));
  missBloomieCutter.colorSpace = THREE.SRGBColorSpace;
  missBloomieCutter.anisotropy = Math.min(maxAnisotropy, 8);

  // 16. Miss Thavel Paper Cutout Body (tall slender silhouette with deer antlers!)
  const thCanvas = document.createElement('canvas');
  thCanvas.width = 512;
  thCanvas.height = 768;
  const th = thCanvas.getContext('2d')!;
  th.clearRect(0, 0, 512, 768);
  const drawThavel = (sw: number, col: string, fill: boolean) => {
    th.save();
    th.strokeStyle = col;
    th.lineWidth = sw;
    th.lineJoin = 'round';
    th.lineCap = 'round';
    // Branching deer antlers
    th.beginPath();
    // Left antler
    th.moveTo(212, 175);
    th.lineTo(156, 98);
    th.lineTo(106, 36);
    th.moveTo(156, 98);
    th.lineTo(186, 46);
    th.moveTo(136, 132);
    th.lineTo(78, 128);
    // Right antler
    th.moveTo(300, 175);
    th.lineTo(356, 98);
    th.lineTo(406, 36);
    th.moveTo(356, 98);
    th.lineTo(326, 46);
    th.moveTo(376, 132);
    th.lineTo(434, 128);
    th.stroke();
    // Long flowing dark ink hair
    th.beginPath();
    th.moveTo(192, 165);
    th.quadraticCurveTo(256, 128, 320, 165);
    th.lineTo(362, 420);
    th.lineTo(318, 385);
    th.lineTo(256, 455);
    th.lineTo(194, 385);
    th.lineTo(150, 420);
    th.closePath();
    if (fill) {
      th.fillStyle = '#0D0D10';
      th.fill();
    }
    th.stroke();
    // Tall slender coat & pointed hem
    th.beginPath();
    th.moveTo(208, 315);
    th.lineTo(304, 315);
    th.lineTo(348, 728);
    th.lineTo(286, 686);
    th.lineTo(256, 748);
    th.lineTo(226, 686);
    th.lineTo(164, 728);
    th.closePath();
    if (fill) {
      th.fillStyle = '#121215';
      th.fill();
    }
    th.stroke();
    th.restore();
  };
  drawThavel(24, '#F4F1EA', false);
  drawThavel(10, '#09090B', true);
  // White collar & Cyrillic "А-Я" choker vibe
  th.fillStyle = '#F4F1EA';
  th.strokeStyle = '#0A0A0A';
  th.lineWidth = 6;
  th.beginPath();
  th.moveTo(218, 318);
  th.lineTo(294, 318);
  th.lineTo(256, 420);
  th.closePath();
  th.fill();
  th.stroke();
  // Pale face with wide unblinking eyes
  th.fillStyle = '#F7F5F0';
  th.beginPath();
  th.moveTo(198, 204);
  th.quadraticCurveTo(256, 178, 314, 204);
  th.lineTo(304, 302);
  th.quadraticCurveTo(256, 330, 208, 302);
  th.closePath();
  th.fill();
  th.stroke();
  // Tall glowing crimson eyes
  th.fillStyle = '#0A0A0A';
  th.beginPath();
  th.ellipse(228, 244, 14, 18, 0, 0, Math.PI * 2);
  th.ellipse(284, 244, 14, 18, 0, 0, Math.PI * 2);
  th.fill();
  th.fillStyle = '#EF4444';
  th.beginPath();
  th.arc(228, 244, 6, 0, Math.PI * 2);
  th.arc(284, 244, 6, 0, Math.PI * 2);
  th.fill();
  // Jagged dark mouth
  th.strokeStyle = '#0A0A0A';
  th.lineWidth = 7;
  th.beginPath();
  th.moveTo(222, 286);
  th.lineTo(238, 276);
  th.lineTo(256, 290);
  th.lineTo(274, 276);
  th.lineTo(290, 286);
  th.stroke();
  // Badge "T"
  th.fillStyle = '#DC2626';
  th.fillRect(276, 356, 32, 38);
  th.strokeStyle = '#F4F1EA';
  th.lineWidth = 3;
  th.strokeRect(276, 356, 32, 38);
  th.fillStyle = '#FFFFFF';
  th.font = '900 26px sans-serif';
  th.textAlign = 'center';
  th.textBaseline = 'middle';
  th.fillText('T', 292, 376);
  const missThavelBody = reg(new THREE.CanvasTexture(thCanvas));
  missThavelBody.colorSpace = THREE.SRGBColorSpace;
  missThavelBody.anisotropy = Math.min(maxAnisotropy, 8);

  // 17. Miss Thavel Sharp Black Claw Arm
  const clwCanvas = document.createElement('canvas');
  clwCanvas.width = 256;
  clwCanvas.height = 512;
  const clw = clwCanvas.getContext('2d')!;
  const drawClaw = (sw: number, col: string, fill: boolean) => {
    clw.save();
    clw.strokeStyle = col;
    clw.lineWidth = sw;
    clw.lineJoin = 'round';
    clw.beginPath();
    clw.moveTo(96, 40);
    clw.lineTo(156, 40);
    clw.lineTo(176, 240);
    // 4 long curved talons
    clw.lineTo(214, 442);
    clw.lineTo(160, 292);
    clw.lineTo(154, 488);
    clw.lineTo(126, 296);
    clw.lineTo(100, 478);
    clw.lineTo(96, 294);
    clw.lineTo(44, 424);
    clw.lineTo(78, 240);
    clw.closePath();
    if (fill) {
      clw.fillStyle = '#0D0D10';
      clw.fill();
    }
    clw.stroke();
    clw.restore();
  };
  drawClaw(22, '#F4F1EA', false);
  drawClaw(8, '#09090B', true);
  // Crimson claw tips
  clw.strokeStyle = '#DC2626';
  clw.lineWidth = 7;
  clw.beginPath();
  clw.moveTo(192, 378);
  clw.lineTo(214, 442);
  clw.moveTo(146, 420);
  clw.lineTo(154, 488);
  clw.moveTo(98, 412);
  clw.lineTo(100, 478);
  clw.stroke();
  const missThavelClaw = reg(new THREE.CanvasTexture(clwCanvas));
  missThavelClaw.colorSpace = THREE.SRGBColorSpace;
  missThavelClaw.anisotropy = Math.min(maxAnisotropy, 8);

  // 18. Crumpled paper ball texture
  const ppCanvas = document.createElement('canvas');
  ppCanvas.width = 128;
  ppCanvas.height = 128;
  const pp = ppCanvas.getContext('2d')!;
  pp.fillStyle = '#F7F5F0';
  pp.fillRect(0, 0, 128, 128);
  pp.strokeStyle = 'rgba(14, 165, 233, 0.35)';
  pp.lineWidth = 2;
  for (let y = 16; y < 128; y += 16) {
    pp.beginPath();
    pp.moveTo(0, y);
    pp.lineTo(128, y + (Math.random() - 0.5) * 6);
    pp.stroke();
  }
  pp.strokeStyle = '#141414';
  pp.lineWidth = 4;
  for (let i = 0; i < 16; i++) {
    pp.beginPath();
    pp.moveTo(Math.random() * 128, Math.random() * 128);
    pp.lineTo(Math.random() * 128, Math.random() * 128);
    pp.stroke();
  }
  const crumpledPaper = reg(configureColorTexture(ppCanvas, 1, 1, maxAnisotropy));

  // 19. Rare Oreo Cookie Pack texture (iconic blue FPE snack wrapper)
  const orCanvas = document.createElement('canvas');
  orCanvas.width = 256;
  orCanvas.height = 128;
  const or = orCanvas.getContext('2d')!;
  or.fillStyle = '#0B4DA2';
  or.fillRect(0, 0, 256, 128);
  // Crisp paper-ink diagonal band & stripes
  or.fillStyle = '#073678';
  or.fillRect(0, 0, 256, 20);
  or.fillRect(0, 108, 256, 20);
  or.strokeStyle = '#F4F1EA';
  or.lineWidth = 5;
  or.strokeRect(6, 6, 244, 116);
  // Stylized black-white-black sandwich cookie emblem on left
  or.fillStyle = '#141414';
  or.beginPath();
  or.arc(54, 64, 30, 0, Math.PI * 2);
  or.fill();
  or.strokeStyle = '#F4F1EA';
  or.lineWidth = 4;
  or.beginPath();
  or.arc(54, 64, 24, 0, Math.PI * 2);
  or.stroke();
  or.strokeStyle = '#38BDF8';
  or.lineWidth = 2;
  or.beginPath();
  or.arc(54, 64, 13, 0, Math.PI * 2);
  or.stroke();
  // Bold OREO lettering
  or.fillStyle = '#F4F1EA';
  or.strokeStyle = '#09090B';
  or.lineWidth = 6;
  or.font = '900 42px sans-serif';
  or.textAlign = 'center';
  or.textBaseline = 'middle';
  or.strokeText('OREO', 162, 65);
  or.fillText('OREO', 162, 65);
  const oreoPack = reg(configureColorTexture(orCanvas, 1, 1, maxAnisotropy));

  return {
    graphFloor,
    courtyardFloor,
    ruledWall,
    ceilingPaper,
    cardboard,
    lockerDoor,
    gateDoorLocked,
    gateDoorUnlocked,
    examSheet,
    examSheetMath,
    examSheetScience,
    examSheetLit,
    batteryWrap,
    missCircleBody,
    missCircleCompass,
    missBloomieBody,
    missBloomieCutter,
    missThavelBody,
    missThavelClaw,
    crumpledPaper,
    oreoPack,
    studentCutoutP1,
    studentCutoutP2,
    tapedOverlay,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}

export function createChalkboardTexture(
  title: string,
  formula: string,
  gradeMark?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1E2124';
  ctx.fillRect(0, 0, 512, 256);
  // Chalk dust smear
  drawPencilHatch(ctx, 512, 256, 120, 0.08);
  ctx.fillStyle = 'rgba(244, 241, 234, 0.06)';
  ctx.fillRect(40, 30, 320, 140);
  // Border frame
  ctx.strokeStyle = '#E6E2D8';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 246);
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 488, 232);
  // Chalk text
  ctx.fillStyle = '#F4F1EA';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(title, 34, 70);
  ctx.font = '28px monospace';
  ctx.fillStyle = '#D6D3CB';
  ctx.fillText(formula, 34, 138);
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(34, 166);
  ctx.lineTo(360, 166);
  ctx.stroke();
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#B8B4AC';
  ctx.fillText('НЕ ОПАЗДЫВАТЬ!', 34, 208);

  if (gradeMark) {
    ctx.save();
    ctx.translate(422, 142);
    ctx.rotate(-0.18);
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#DC2626';
    ctx.font = '900 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(gradeMark, 0, 4);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignTexture(text: string, accent = '#141414', bg = '#F4F1EA'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 118);
  ctx.fillStyle = accent;
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
