/* Cabinet Karbyshev. Dimensions are interior clear dimensions, in metres.
   North/south are drawing-relative labels, not geographic directions. */
(function () {
  'use strict';
  const T = THREE;
  const defaults = {
    width: 6.03, depth: 8.18, height: 3.80, wall: 0.30,
    sill: 0.90, windowHeight: 2.10, doorHeight: 2.20,
    doorWidth: 0.85, doorOffset: 6.08,
    windows: [{ offset: 0.48, width: 1.83 }, { offset: 2.83, width: 1.81 }, { offset: 5.75, width: 1.82 }]
  };
  let params = JSON.parse(JSON.stringify(defaults));
  let mode = 'orbit', camera, controls, room, walls = {}, ceilingRig, exhibition, zoneAudio;
  const zones = [];
  const experience = { blackout: 1, projection: true, ceilingLevel: .38, topic: 'history' };
  const textureCache = new Map(), assetPromises = [];
  function texture(key) {
    if (textureCache.has(key)) return textureCache.get(key);
    const data = window.OFFICE_ASSETS[key];
    if (!data) throw new Error('Missing PNG asset: ' + key);
    let resolve, reject; const ready = new Promise((a,b) => { resolve=a; reject=b; });
    const map = new T.TextureLoader().load(data, () => resolve(), undefined, () => reject(new Error('PNG: ' + key)));
    map.name = key; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
    const binary = atob(data.split(',')[1]);
    map.userData.pngData = Uint8Array.from(binary, c => c.charCodeAt(0));
    map.userData.assetKey = key;
    textureCache.set(key, map); assetPromises.push(ready); return map;
  }
  const viewport = document.getElementById('viewport');
  const scene = new T.Scene();
  scene.background = new T.Color('#cdd1d3');
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  viewport.prepend(renderer.domElement);
  const perspective = new T.PerspectiveCamera(42, 1, 0.05, 120);
  const planCamera = new T.OrthographicCamera(-8, 8, 8, -8, 0.1, 80);
  const floorCamera = new T.OrthographicCamera(-3, 3, 3, -3, 0.05, 30);
  const hemi = new T.HemisphereLight('#eee8dd', '#909395', .12); scene.add(hemi);
  const sun = new T.DirectionalLight('#fff4df', 0);
  sun.name = 'Daylight through east windows';
  sun.position.set(10, 5.2, 1.2); sun.target.position.set(0, 1.1, 0); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.1, far: 35 });
  sun.shadow.normalBias = 0.025; sun.shadow.bias = -0.00015; sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const unitBox = new T.BoxGeometry(1, 1, 1);
  const mats = {
    wall: new T.MeshStandardMaterial({ color: '#929597', roughness: 0.96 }),
    floor: new T.MeshStandardMaterial({ color: '#797d7d', roughness: 0.88 }),
    slab: new T.MeshStandardMaterial({ color: '#696e72', roughness: 0.94 }),
    frame: new T.MeshStandardMaterial({ color: '#777d81', roughness: 0.70 }),
    sill: new T.MeshStandardMaterial({ color: '#858b90', roughness: 0.78 }),
    glass: new T.MeshStandardMaterial({ color: '#a5bcbc', transparent: true, opacity: 0.28, roughness: 0.25, metalness: 0.08, side: T.DoubleSide, depthWrite: false }),
    door: new T.MeshStandardMaterial({ color: '#4c5155', roughness: 0.81 }),
    metal: new T.MeshStandardMaterial({ color: '#9e9271', metalness: 0.55, roughness: 0.35 }),
    baseboard: new T.MeshStandardMaterial({ color: '#73797d', roughness: 0.85 })
  };
  const ground = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial({ color: '#cdd1d3', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.225; ground.receiveShadow = true; scene.add(ground);
  const grid = new T.GridHelper(16, 16, '#98aa98', '#b1bdb0');
  grid.position.y = 0.009; grid.material.transparent = true; grid.material.opacity = 0.28; grid.visible = false; scene.add(grid);
  let dimensionsGroup = new T.Group(); scene.add(dimensionsGroup);
  let labels = [];
  const format = (v, n = 2) => v.toLocaleString('ru-RU', { minimumFractionDigits: n, maximumFractionDigits: n });
  function box(parent, name, size, pos, material, extra = {}) {
    const m = new T.Mesh(unitBox, material);
    m.name = name; m.scale.set(...size); m.position.set(...pos);
    m.castShadow = true; m.receiveShadow = true; Object.assign(m.userData, extra); parent.add(m); return m;
  }
  function wallPiece(parent, side, from, to, bottom, top, material = mats.wall) {
    if (to - from < 0.0001 || top - bottom < 0.0001) return;
    const p = params, center = (from + to) / 2 - p.depth / 2;
    return box(parent, side + ' wall', [p.wall, top - bottom, to - from], [(side === 'east' ? 1 : -1) * (p.width + p.wall) / 2, (top + bottom) / 2, center], material);
  }
  function makeWindow(i, op) {
    const p = params, g = new T.Group(); g.name = 'Window ' + (i + 1) + ' (estimated)';
    g.userData = { estimated: true, offset: op.offset, width: op.width, sill: p.sill, openingHeight: p.windowHeight };
    walls.east.add(g);
    const x = p.width / 2 + p.wall * 0.58, z = -p.depth / 2 + op.offset + op.width / 2;
    const b = p.sill, h = p.windowHeight, w = op.width, f = 0.065;
    const glass = box(g, 'Window glazing', [0.018, h - 2 * f, w - 2 * f], [x, b + h / 2, z], mats.glass);
    glass.castShadow = false;
    for (const sign of [-1, 1]) {
      box(g, 'Window jamb', [0.09, h, f], [x, b + h / 2, z + sign * (w - f) / 2], mats.frame);
      box(g, 'Window horizontal frame', [0.09, f, w], [x, b + (sign + 1) / 2 * (h - f) + f / 2, z], mats.frame);
    }
    box(g, 'Window mullion (indicative)', [0.075, h - 2 * f, 0.047], [x, b + h / 2, z], mats.frame);
    box(g, 'Window transom (indicative)', [0.075, 0.047, w - 2 * f], [x, b + h * 0.74, z], mats.frame);
    box(g, 'Windowsill (indicative)', [p.wall + 0.15, 0.055, w + 0.12], [p.width / 2 + p.wall / 2 - 0.035, b - 0.0275, z], mats.sill);
  }
  function buildRoom() {
    const previousItem = exhibition?.cabinetScreen.selectedIndex ?? -1;
    const previousSlide = exhibition?.floorShow.index ?? 0;
    if (room) {
      scene.remove(room);
      const geometry = new Set(), materials = new Set();
      room.traverse(object => {
        if (object.isMesh) { geometry.add(object.geometry); materials.add(object.material); }
        if (object.isLight) object.dispose?.();
      });
      geometry.delete(unitBox);
      Object.values(mats).forEach(material => materials.delete(material));
      geometry.forEach(item => item.dispose());
      materials.forEach(item => item.dispose());
    }
    const p = params, w = p.width, d = p.depth, h = p.height, t = p.wall;
    room = new T.Group(); room.name = 'Karbyshev office - room 37';
    room.userData = { units: 'metres', interiorWidth: w, interiorDepth: d, interiorHeight: h, source: 'User plan: 6.03 x 8.18 m; ceiling height supplied: 3.8 m', estimated: ['wall thickness', 'opening dimensions and positions', 'window sill height', 'finishes', 'window frames', 'door swing'] };
    scene.add(room);
    box(room, 'Floor slab', [w + 2 * t, 0.20, d + 2 * t], [0, -0.12, 0], mats.slab);
    box(room, 'Finished floor', [w, 0.02, d], [0, -0.01, 0], mats.floor);
    walls = {};
    for (const side of ['north', 'south', 'west', 'east']) { walls[side] = new T.Group(); walls[side].name = side + ' wall assembly'; room.add(walls[side]); }
    for (const [side, sign] of [['north', -1], ['south', 1]]) {
      box(walls[side], side + ' wall', [w + 2 * t, h, t], [0, h / 2, sign * (d + t) / 2], mats.wall);
      box(walls[side], side + ' skirting', [w, 0.10, 0.025], [0, 0.05, sign * (d / 2 - 0.0125)], mats.baseboard);
    }
    wallPiece(walls.west, 'west', 0, p.doorOffset, 0, h);
    wallPiece(walls.west, 'west', p.doorOffset + p.doorWidth, d, 0, h);
    wallPiece(walls.west, 'west', p.doorOffset, p.doorOffset + p.doorWidth, p.doorHeight, h);
    let start = 0;
    p.windows.forEach((op, i) => {
      wallPiece(walls.east, 'east', start, op.offset, 0, h);
      wallPiece(walls.east, 'east', op.offset, op.offset + op.width, 0, p.sill);
      wallPiece(walls.east, 'east', op.offset, op.offset + op.width, p.sill + p.windowHeight, h);
      start = op.offset + op.width; makeWindow(i, op);
    });
    wallPiece(walls.east, 'east', start, d, 0, h);
    box(walls.east, 'east skirting', [0.025, 0.1, d], [w / 2 - 0.0125, 0.05, 0], mats.baseboard);
    const dz = -d / 2 + p.doorOffset, door = new T.Group(); door.name = 'Door (estimated)'; walls.west.add(door);
    for (const off of [0, p.doorWidth]) box(door, 'Door frame', [t + 0.02, p.doorHeight, 0.055], [-w / 2 - t / 2, p.doorHeight / 2, dz + off], mats.frame);
    box(door, 'Door header', [t + 0.02, 0.055, p.doorWidth], [-w / 2 - t / 2, p.doorHeight - 0.0275, dz + p.doorWidth / 2], mats.frame);
    const hinge = new T.Group(); hinge.name = 'Door hinge'; hinge.position.set(-w / 2 + 0.01, 0, dz + p.doorWidth - 0.055); hinge.rotation.y = -Math.PI / 2; door.add(hinge);
    const leafW = p.doorWidth - 0.11;
    box(hinge, 'Door leaf, indicative opening', [0.045, p.doorHeight - 0.07, leafW], [0, (p.doorHeight - 0.07) / 2, -leafW / 2], mats.door);
    box(hinge, 'Door handle', [0.09, 0.025, 0.11], [0.045, 1.0, -leafW + 0.10], mats.metal);
    // Low wall footprint remains visible when front walls are hidden.
    const footprint = new T.Group(); footprint.name = 'Cutaway footprint'; footprint.userData.export = false; room.add(footprint);
    box(footprint, 'north footprint', [w + 2 * t, 0.055, t], [0, 0.0275, -(d + t) / 2], mats.wall);
    box(footprint, 'south footprint', [w + 2 * t, 0.055, t], [0, 0.0275, (d + t) / 2], mats.wall);
    box(footprint, 'east footprint', [t, 0.055, d], [(w + t) / 2, 0.0275, 0], mats.wall);
    wallPiece(footprint, 'west', 0, p.doorOffset, 0, 0.055);
    wallPiece(footprint, 'west', p.doorOffset + p.doorWidth, d, 0, 0.055);
    ceilingRig = window.createOfficeCeiling({ T, room, params: p });
    exhibition = window.createOfficeExhibition({ T, room, params: p, texture, state: experience });
    zones.splice(0, zones.length, ...exhibition.speakers.zones);
    if (!zoneAudio) zoneAudio = window.createOfficeZoneAudio({ zones, sources: window.OFFICE_AUDIO, onChange: showAudioStatus });
    const caseSelect = document.getElementById('case-item');
    const option = (value, label) => {
      const el = document.createElement('option'); el.value = value; el.textContent = label;
      return el;
    };
    caseSelect.replaceChildren(option('', 'Обзор витрины'), ...exhibition.cabinetScreen.entries.map((entry, index) => option(String(index), entry.title)));
    if (previousItem >= 0) exhibition.cabinetScreen.select(previousItem);
    exhibition.floorShow.selectSlide(previousSlide);
    exhibition.floorShow.onChange(syncFloorControls);
    syncCaseControls();
    buildDimensions(); updateMiniPlan(); updateMetrics(); updateVisibility();
    applyExperience();
  }
  function line(a, b, color = '#78937b', dashed = false) {
    const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(...a), new T.Vector3(...b)]);
    const m = dashed ? new T.LineDashedMaterial({ color, dashSize: 0.06, gapSize: 0.04, transparent: true, opacity: 0.6 }) : new T.LineBasicMaterial({ color, transparent: true, opacity: 0.65 });
    const l = new T.Line(geo, m); if (dashed) l.computeLineDistances(); dimensionsGroup.add(l);
  }
  function label(text, pos, className = '') {
    const el = document.createElement('span'); el.className = 'dimension-label ' + className; el.textContent = text;
    document.getElementById('labels').append(el); labels.push({ el, pos: new T.Vector3(...pos), estimated: className === 'estimated', height: className === 'height' });
  }
  function dimension(a, b, title, offset, className = '') {
    line(a, b); const delta = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const tick = Math.abs(delta.y) > 0.5 ? [0.12, 0, 0] : [0.09, 0, 0.09];
    for (const v of [a, b]) line(v.map((n, i) => n - tick[i]), v.map((n, i) => n + tick[i]));
    const mid = a.map((v, i) => (v + b[i]) / 2 + (offset?.[i] || 0)); label(title, mid, className);
  }
  function buildDimensions() {
    scene.remove(dimensionsGroup);
    dimensionsGroup.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    dimensionsGroup = new T.Group(); scene.add(dimensionsGroup);
    document.getElementById('labels').replaceChildren(); labels = [];
    const p = params, x = p.width / 2, z = p.depth / 2, y = 0.03;
    dimension([-x, y, z + 0.65], [x, y, z + 0.65], format(p.width) + ' м', [0, 0.10, 0.10]);
    dimension([-x - 0.65, y, -z], [-x - 0.65, y, z], format(p.depth) + ' м', [-0.13, 0.10, 0]);
    dimension([x + 0.55, 0, z + 0.1], [x + 0.55, p.height, z + 0.1], format(p.height) + ' м', [0.1, 0, 0], 'height');
    for (const sx of [-1, 1]) line([sx * x, y, z + 0.05], [sx * x, y, z + 0.85]);
    for (const sz of [-1, 1]) line([-x - 0.85, y, sz * z], [-x - 0.05, y, sz * z]);
    p.windows.forEach((o, i) => label('ОК–0' + (i + 1) + ' ≈ ' + format(o.width) + ' м', [x + p.wall + 0.09, p.sill + p.windowHeight + 0.20, -z + o.offset + o.width / 2], 'estimated'));
    label('ДВ ≈ ' + format(p.doorWidth) + ' м', [-x + 0.5, 0.20, -z + p.doorOffset + p.doorWidth / 2], 'estimated');
  }
  function updateMiniPlan() {
    const p = params, s = 23.3, x = 56, y = 13, w = p.width * s, d = p.depth * s, wall = p.wall * s;
    let svg = `<svg viewBox="0 -8 290 253" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Расстановка в зале. Северный экран, западная витрина и терминалы, напольная проекция в центре и мягкие сиденья у стен"><rect x="${x-wall}" y="${y-wall}" width="${w+2*wall}" height="${d+2*wall}" fill="#bec5c8"/><rect x="${x}" y="${y}" width="${w}" height="${d}" fill="#e9edef"/>`;
    p.windows.forEach((o, i) => {
      const oy = y + o.offset * s, oh = o.width * s;
      svg += `<rect x="${x+w-1}" y="${oy}" width="${wall+2}" height="${oh}" fill="#e2d4b8"/><path d="M ${x+w-2} ${oy} v ${oh}" stroke="#797d81" stroke-width="2"/><text x="${x+w+wall+9}" y="${oy+oh/2+3}" font-size="8" fill="#9d8053">0${i+1}</text>`;
    });
    const dy = y + p.doorOffset * s, dw = p.doorWidth * s;
    svg += `<rect x="${x+14}" y="${y+2}" width="${w-28}" height="4" rx="1" fill="#b99b6d"/><text x="${x+w/2}" y="${y+17}" text-anchor="middle" font-size="6" fill="#7d725d">ЭКРАН / СЕВЕР</text>`;
    for (const z of [-2.95,-1.60]) svg += `<rect x="${x+1}" y="${y+(z+p.depth/2-.48)*s}" width="${.60*s}" height="${.96*s}" rx="2" fill="#3d494f"/>`;
    svg += `<rect x="${x+1}" y="${y+(.30+p.depth/2-1.11)*s}" width="${.56*s}" height="${2.22*s}" fill="#748f99" fill-opacity=".6" stroke="#607985" stroke-width=".6"/>`;
    const worldX = value => x + (value + p.width / 2) * s;
    const worldZ = value => y + (value + p.depth / 2) * s;
    for (const zone of zones) {
      svg += `<circle cx="${worldX(zone.x)}" cy="${worldZ(zone.z)}" r="${zone.radius*s}" fill="#b3d2c8" fill-opacity=".55" stroke="#698c81" stroke-width=".85"/>`;
    }
    const projection = exhibition.floorShow.footprint;
    svg += `<rect x="${worldX(projection.x - projection.width / 2)}" y="${worldZ(projection.z - projection.depth / 2)}" width="${projection.width*s}" height="${projection.depth*s}" fill="#b9c9cd" fill-opacity=".35" stroke="#78919a" stroke-dasharray="3 2" stroke-width=".8"/>`;
    for (const seat of exhibition.seating.footprints) {
      const points = seat.outline.map(pt => worldX(pt.x).toFixed(2) + ',' + worldZ(pt.z).toFixed(2)).join(' ');
      svg += `<polygon points="${points}" fill="${seat.color}" stroke="#777469" stroke-width=".6"/>`;
    }
    svg += `<rect x="${x-wall-1}" y="${dy}" width="${wall+3}" height="${dw}" fill="#fff"/><path d="M ${x} ${dy+dw} h ${dw} M ${x} ${dy} A ${dw} ${dw} 0 0 1 ${x+dw} ${dy+dw}" fill="none" stroke="#9b835c" stroke-width="1"/><text x="${x-13}" y="${dy+dw/2+3}" text-anchor="end" font-size="8" fill="#9b835c">ДВ</text><text x="${x+w/2}" y="${y+d/2+4}" text-anchor="middle" font-family="Georgia" font-size="21" fill="#89979c">37</text><path d="M ${x} ${y+d+19} h ${w} M ${x} ${y+d+15} v 8 M ${x+w} ${y+d+15} v 8" stroke="#9ca9ad" stroke-width=".7"/><text x="${x+w/2}" y="${y+d+33}" text-anchor="middle" font-size="9" fill="#6c7d85">${format(p.width)} м</text><text x="${x-25}" y="${y+d/2}" text-anchor="middle" transform="rotate(-90 ${x-25} ${y+d/2})" font-size="9" fill="#6c7d85">${format(p.depth)} м</text></svg>`;
    document.getElementById('mini-plan').innerHTML = svg;
  }
  function updateMetrics() {
    const p = params;
    document.getElementById('area-metric').innerHTML = format(p.width * p.depth) + '<span> м²</span>';
    document.getElementById('height-metric').innerHTML = format(p.height) + '<span> м</span>';
    document.getElementById('volume-metric').textContent = format(p.width * p.depth * p.height) + ' м³';
  }
  function changeView(next) {
    mode = next;
    perspective.fov = mode === 'inside' || mode === 'equipment' || mode.startsWith('listen-') ? 66 : mode === 'west' ? 59 : 42;
    controls?.dispose(); camera = mode === 'plan' ? planCamera : mode === 'floor' ? floorCamera : perspective;
    controls = new T.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.09;
    controls.minDistance = 1; controls.maxDistance = 35; controls.maxPolarAngle = Math.PI / 2 - 0.015;
    if (mode === 'plan') {
      camera.position.set(0, 20, 0); camera.up.set(0, 0, -1); controls.target.set(0, 0, 0); controls.enableRotate = false;
      camera.zoom = 1; camera.updateProjectionMatrix();
    } else if (mode === 'inside') {
      camera.up.set(0, 1, 0); camera.position.set(.9, 1.65, 3.29); controls.target.set(-.23, 1.53, -2.95);
      controls.enablePan = false; controls.minDistance = 0.4; controls.maxDistance = 7; controls.maxPolarAngle = 2.45;
    } else if (mode === 'equipment') {
      camera.up.set(0, 1, 0); camera.position.set(1.67, 1.36, 2.31); controls.target.set(-.85, 2.57, -2.65);
      controls.enablePan = false; controls.minDistance = .7; controls.maxDistance = 7; controls.maxPolarAngle = 2.6;
    } else if (mode.startsWith('listen-')) {
      const zone = zones.find(item => mode === 'listen-' + item.id);
      camera.up.set(0, 1, 0);
      camera.position.set(zone?.x ?? 0, 1.65, zone?.z ?? .1);
      controls.target.set(zone ? -2.64 : -.4, zone ? 1.43 : 1.62, zone?.z ?? -3.2);
      controls.enablePan = false; controls.minDistance = .22; controls.maxDistance = 6; controls.maxPolarAngle = 2.45;
    } else if (mode === 'cabinet') {
      camera.up.set(0, 1, 0); camera.position.set(.38, 1.20, .30); controls.target.set(-2.39, 1.12, .30);
      controls.enablePan = false; controls.minDistance = .7; controls.maxDistance = 4;
      controls.minAzimuthAngle = Math.PI * .24; controls.maxAzimuthAngle = Math.PI * .76;
      controls.minPolarAngle = Math.PI * .30; controls.maxPolarAngle = Math.PI * .64;
    } else if (mode === 'floor') {
      const z = exhibition.floorShow.footprint.z;
      camera.up.set(0, 1, 0); camera.position.set(0, 2.90, z + .22); controls.target.set(0, 0, z);
      camera.zoom = 1; controls.enableRotate = false; controls.enablePan = false;
      controls.minZoom = .8; controls.maxZoom = 3;
    } else if (mode === 'west') {
      camera.up.set(0, 1, 0); camera.position.set(2.0, 1.7, -.30); controls.target.set(-2.7, 1.15, -1.0);
      controls.enablePan = false; controls.minDistance = .5; controls.maxDistance = 8; controls.maxPolarAngle = 2.2;
    } else {
      camera.up.set(0, 1, 0); camera.position.set(.35, 9.0, 14.5); controls.target.set(0, 1.15, -.20);
    }
    controls.update(); resize();
    document.querySelectorAll('[data-view]').forEach(b => {
      const active = b.dataset.view === mode;
      b.classList.toggle('active', active); b.setAttribute('aria-pressed', String(active));
    });
    const hints = { inside: 'WASD или стрелки — пройти по залу · Тяните для обзора', equipment: 'Световой контур и акустика · Тяните для обзора', plan: 'Вид сверху · Колесо — масштаб', cabinet: 'Нажмите на экспонат или его подпись на стекле', floor: 'Нажмите на освещённый участок, чтобы сменить кадр', west: 'Нажмите на терминал, чтобы сменить тему северного экрана' };
    document.getElementById('navigation-hint').textContent = mode.startsWith('listen-') ? 'WASD или стрелки — войти в зону звука или выйти из неё' : hints[mode] || 'Тяните для вращения · Колесо — масштаб';
    updateVisibility();
    syncListener();
  }
  function updateVisibility() {
    if (!room || !camera) return;
    const cut = document.getElementById('cutaway').checked && mode === 'orbit';
    const relative = camera.position.clone().sub(controls.target);
    walls.north.visible = !cut || relative.z > -1;
    walls.south.visible = !cut || relative.z < 1;
    walls.west.visible = !cut || relative.x > -1;
    walls.east.visible = !cut || relative.x < 1;
    ceilingRig.group.visible = document.getElementById('ceiling').checked && mode !== 'plan' && !cut;
    const show = document.getElementById('dimensions').checked;
    dimensionsGroup.visible = show;
    for (const l of labels) {
      const visible = show && (mode === 'orbit' || (mode === 'plan' && !l.height && !l.estimated));
      l.el.style.display = visible ? 'block' : 'none';
    }
  }
  function syncCaseControls() {
    const display = exhibition.cabinetScreen, entry = display.entries[display.selectedIndex];
    document.getElementById('case-item').value = entry ? String(display.selectedIndex) : '';
    document.getElementById('case-announcement').textContent = entry ? entry.title + '. ' + entry.description : 'Обзор витрины';
  }
  function syncFloorControls() {
    const show = exhibition.floorShow, slide = show.slides[show.index];
    document.getElementById('floor-next').disabled = !experience.projection;
    document.getElementById('floor-current').textContent = experience.projection ? (show.index + 1) + ' / ' + show.slides.length + ' · ' + slide.title : 'Проектор выключен';
  }
  function showAudioStatus({enabled, activeZone, status}) {
    const button = document.getElementById('zone-audio');
    button.textContent = enabled ? 'Выключить звук' : 'Включить звук';
    button.setAttribute('aria-pressed', String(enabled));
    const title = activeZone === 'history' ? 'Пишущая машинка' : 'Карандаш и линейка';
    const messages = { off: 'Звук выключен', loading: 'Подготовка звука…', outside: 'Вне зон прослушивания',
      unavailable: 'Браузер не смог включить звук. Попробуйте ещё раз.',
      playing: 'Сейчас слышно · ' + title, finished: title + ' · Фрагмент завершён' };
    document.getElementById('sound-position').textContent = messages[status] || '';
  }
  function syncListener() {
    zoneAudio.update(camera.position, mode !== 'orbit' && mode !== 'plan' && mode !== 'floor');
  }
  function applyExperience() {
    if (!exhibition) return;
    exhibition.update();
    ceilingRig.update(experience);
    syncFloorControls();
    const openness = 1 - experience.blackout;
    // Low-order approximation of indirect light from the lit exhibits, the LED loop and the windows.
    hemi.intensity = .035 + experience.ceilingLevel * .20 + openness * .21;
    sun.intensity = openness * 1.58;
    sun.visible = openness > .001;
    document.getElementById('ceiling-value').textContent = Math.round(experience.ceilingLevel * 100) + '%';
    document.getElementById('blackout-value').textContent = Math.round(experience.blackout * 100) + '%';
    document.querySelectorAll('[data-topic]').forEach(b => b.classList.toggle('active', b.dataset.topic === experience.topic));
    const preset = experience.projection && experience.blackout === 1 && experience.ceilingLevel === .38 ? 'projection' :
      !experience.projection && experience.blackout === 0 && experience.ceilingLevel === 1 ? 'day' : '';
    document.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('active', b.dataset.preset === preset));
  }
  function setTopic(topic) {
    experience.topic = topic; applyExperience();
    document.getElementById('current-topic').textContent = topic === 'engineering' ? 'Инженерное искусство · Мосты и укрепления' : 'Дмитрий Карбышев · Жизненный путь';
    toast(topic === 'engineering' ? 'На северном экране: инженерное искусство' : 'На северном экране: Дмитрий Карбышев');
  }
  function resize() {
    const { width, height } = viewport.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height); perspective.aspect = width / height;
    if (mode === 'cabinet') {
      // Allow for the controls above and below the glass, including on narrow screens.
      perspective.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.max(1.43, 1.34 / perspective.aspect) / 2.77));
    }
    perspective.updateProjectionMatrix();
    const floorHalf = Math.max(2.64, 1.72 / perspective.aspect);
    floorCamera.top = floorHalf; floorCamera.bottom = -floorHalf;
    floorCamera.left = -floorHalf * perspective.aspect; floorCamera.right = -floorCamera.left;
    floorCamera.updateProjectionMatrix();
    const halfHeight = Math.max(6.6, 5.0 / (width / height));
    planCamera.left = -halfHeight * width / height; planCamera.right = halfHeight * width / height;
    planCamera.top = halfHeight; planCamera.bottom = -halfHeight; planCamera.updateProjectionMatrix();
  }
  const pressed = new Set();
  const keys = {KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
  const walkableView = () => mode === 'inside' || mode.startsWith('listen-');
  document.addEventListener('keydown', e => {
    if (!walkableView() || !keys[e.code] || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName)) return;
    e.preventDefault(); pressed.add(e.code);
  });
  document.addEventListener('keyup', e => pressed.delete(e.code));
  window.addEventListener('blur', () => pressed.clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden) pressed.clear(); });
  const forward = new T.Vector3(), right = new T.Vector3(), step = new T.Vector3();
  function walk(dt) {
    if (!pressed.size || !walkableView()) return;
    const down = (...codes) => codes.some(code => pressed.has(code)) ? 1 : 0;
    camera.getWorldDirection(forward); forward.y = 0; forward.normalize();
    right.set(-forward.z, 0, forward.x);
    step.copy(forward).multiplyScalar(down('KeyW','ArrowUp') - down('KeyS','ArrowDown'))
      .addScaledVector(right, down('KeyD','ArrowRight') - down('KeyA','ArrowLeft')).normalize().multiplyScalar(1.42 * dt);
    const at = camera.position, x = at.x + step.x, z = at.z + step.z, clearance = .14;
    if (Math.abs(x) > params.width/2 - clearance || Math.abs(z) > params.depth/2 - clearance) return;
    const blocked = exhibition.assets.some(item => {
      if (!['kiosk','cabinet','seating'].includes(item.type)) return false;
      const west = item.side === 'west', sizeX = west ? item.depth : item.width, sizeZ = west ? item.width : item.depth;
      return Math.abs(x - item.x) < sizeX / 2 + clearance && Math.abs(z - item.z) < sizeZ / 2 + clearance;
    });
    if (!blocked) { camera.position.add(step); controls.target.add(step); }
  }
  let lastFrame = 0;
  function animate(timestamp = 0) {
    requestAnimationFrame(animate);
    walk(Math.min(.05, Math.max(0, (timestamp-lastFrame)/1000))); lastFrame = timestamp;
    controls.update(); syncListener(); updateVisibility(); exhibition.floorShow.tick(timestamp); renderer.render(scene, camera);
    const width = viewport.clientWidth, height = viewport.clientHeight;
    for (const l of labels) {
      if (l.el.style.display === 'none') continue;
      const v = l.pos.clone().project(camera);
      l.el.style.left = (v.x * .5 + .5) * width + 'px'; l.el.style.top = (-v.y * .5 + .5) * height + 'px';
      l.el.style.visibility = v.z < -1 || v.z > 1 || Math.abs(v.x) > .97 || Math.abs(v.y) > .97 ? 'hidden' : 'visible';
    }
  }
  function validate(p) {
    for (const k of Object.keys(defaults).filter(k => k !== 'windows')) if (!Number.isFinite(p[k]) || p[k] <= 0) return 'Все размеры должны быть положительными числами.';
    if (p.sill + p.windowHeight > p.height - 0.12) return 'Верх окна должен быть минимум на 0,12 м ниже потолка.';
    if (p.doorHeight > p.height - 0.12) return 'Высота двери превышает допустимую высоту стены.';
    if (p.doorOffset + p.doorWidth > p.depth - 0.05) return 'Дверь выходит за границы левой стены.';
    let end = 0;
    for (const o of p.windows) {
      if (!Number.isFinite(o.offset) || !Number.isFinite(o.width) || o.width < 0.5 || o.offset < end + 0.05 || o.offset + o.width > p.depth - 0.05) return 'Окна должны помещаться в стене и иметь простенки не менее 0,05 м.';
      end = o.offset + o.width;
    }
    return '';
  }
  function readParameters() {
    const candidate = JSON.parse(JSON.stringify(params));
    let inputError = false;
    document.querySelectorAll('input[type=number]').forEach(el => {
      if (!el.checkValidity()) inputError = true;
      if (el.dataset.param) candidate[el.dataset.param] = el.valueAsNumber;
      if (el.dataset.window) candidate.windows[+el.dataset.window][el.dataset.key] = el.valueAsNumber;
    });
    const error = inputError ? 'Проверьте диапазоны и заполнение числовых полей.' : validate(candidate);
    document.getElementById('parameter-error').textContent = error;
    if (!error) { params = candidate; buildRoom(); }
  }
  let toastTimer;
  function toast(message) { const el = document.getElementById('toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3200); }
  function download(data, name, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type });
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  // Self-contained glTF 2.0 binary exporter: meshes, normals, indices, world
  // transforms and PBR colours. Units are metres. No external dependencies.
  function exportGLB() {
    room.updateMatrixWorld(true);
    const doc = { asset: { version: '2.0', generator: 'Karbyshev Interactive Office JS 4.0' }, scene: 0, scenes: [{ name: room.name, nodes: [] }], nodes: [], meshes: [], materials: [], buffers: [], bufferViews: [], accessors: [], images: [], textures: [], samplers: [{ magFilter: 9729, minFilter: 9729, wrapS: 33071, wrapT: 33071 }], extras: { parameters: params, experience: { ...experience, cabinetItem: exhibition.cabinetScreen.selectedIndex, floorSlide: exhibition.floorShow.index }, listeningZones: zones, sourceArea: 49.3, openingDimensionsEstimated: true, exhibitImagesIllustrative: true, personalAttribution: false, north: 'upper wall of supplied drawing', floor: 'matte Projection Grey vinyl; visual material specification, final product selection pending' } };
    const chunks = [], geoCache = new Map(), matCache = new Map(), texCache = new Map(); let offset = 0;
    const extensions = new Set();
    function buffer(array, target) {
      const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength), padding = (4 - bytes.byteLength % 4) % 4;
      const idx = doc.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.byteLength, ...(target ? { target } : {}) }) - 1;
      chunks.push(bytes.slice()); offset += bytes.byteLength;
      if (padding) { chunks.push(new Uint8Array(padding)); offset += padding; }
      return idx;
    }
    function attribute(attr, type, target, minmax = false) {
      const array = attr.array, componentType = array instanceof Uint16Array ? 5123 : array instanceof Uint32Array ? 5125 : 5126;
      const accessor = { bufferView: buffer(array, target), componentType, count: attr.count, type };
      if (minmax) {
        accessor.min = [Infinity, Infinity, Infinity]; accessor.max = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < attr.count; i++) for (let j = 0; j < 3; j++) { const v = array[i * 3 + j]; accessor.min[j] = Math.min(accessor.min[j], v); accessor.max[j] = Math.max(accessor.max[j], v); }
      }
      return doc.accessors.push(accessor) - 1;
    }
    function imageTexture(map) {
      if (texCache.has(map.uuid)) return texCache.get(map.uuid);
      if (!map.userData.pngData) throw new Error('PNG data missing for texture ' + map.name);
      const source = doc.images.push({ name: map.name, bufferView: buffer(map.userData.pngData), mimeType: 'image/png' }) - 1;
      const idx = doc.textures.push({ sampler: 0, source }) - 1; texCache.set(map.uuid, idx); return idx;
    }
    function material(m) {
      if (matCache.has(m.uuid)) return matCache.get(m.uuid);
      const mat = { name: m.name || Object.keys(mats).find(k => mats[k] === m) || 'Material', pbrMetallicRoughness: { baseColorFactor: [m.color.r, m.color.g, m.color.b, m.opacity], metallicFactor: m.metalness || 0, roughnessFactor: m.roughness ?? 1 }, doubleSided: m.side === T.DoubleSide };
      if (m.map) mat.pbrMetallicRoughness.baseColorTexture = { index: imageTexture(m.map) };
      if (m.alphaTest > 0) { mat.alphaMode = 'MASK'; mat.alphaCutoff = m.alphaTest; }
      else if (m.transparent) mat.alphaMode = 'BLEND';
      if (m.isMeshBasicMaterial) { mat.extensions = { KHR_materials_unlit: {} }; extensions.add('KHR_materials_unlit'); }
      if (m.emissive && m.emissiveIntensity > 0 && m.emissive.getHex() !== 0) {
        const value = m.emissive.clone().multiplyScalar(m.emissiveIntensity);
        const strength = Math.max(1, value.r, value.g, value.b);
        mat.emissiveFactor = value.multiplyScalar(1 / strength).toArray();
        if (strength > 1) {
          mat.extensions = { ...mat.extensions, KHR_materials_emissive_strength: { emissiveStrength: strength } };
          extensions.add('KHR_materials_emissive_strength');
        }
      }
      const idx = doc.materials.push(mat) - 1; matCache.set(m.uuid, idx); return idx;
    }
    room.traverse(mesh => {
      // Hidden assemblies from the architectural cutaway are still exported.
      // Individually hidden meshes (raised blinds, ceiling, projection) are omitted.
      if (!mesh.isMesh) return;
      const included = mesh.userData.ceilingSurface ? document.getElementById('ceiling').checked : mesh.visible;
      if (!included) return;
      for (let parent = mesh; parent; parent = parent.parent) if (parent.userData.export === false) return;
      const geo = mesh.geometry; let attrs = geoCache.get(geo.uuid);
      if (!attrs) {
        attrs = { attributes: { POSITION: attribute(geo.attributes.position, 'VEC3', 34962, true), NORMAL: attribute(geo.attributes.normal, 'VEC3', 34962) } };
        if (geo.attributes.uv) {
          const original = geo.attributes.uv, uv = new Float32Array(original.count * 2);
          for (let i = 0; i < original.count; i++) { uv[i * 2] = original.getX(i); uv[i * 2 + 1] = 1 - original.getY(i); }
          attrs.attributes.TEXCOORD_0 = attribute(new T.BufferAttribute(uv, 2), 'VEC2', 34962);
        }
        if (geo.index) attrs.indices = attribute(geo.index, 'SCALAR', 34963);
        geoCache.set(geo.uuid, attrs);
      }
      const mi = doc.meshes.push({ name: mesh.name, primitives: [{ ...attrs, material: material(mesh.material) }] }) - 1;
      const ni = doc.nodes.push({ name: mesh.name, mesh: mi, matrix: mesh.matrixWorld.toArray(), extras: mesh.userData }) - 1;
      doc.scenes[0].nodes.push(ni);
    });
    const lights = [];
    room.traverse(object => { if (object.isLight) lights.push(object); });
    sun.updateWorldMatrix(true, false); sun.target.updateWorldMatrix(true, false);
    lights.push(sun);
    const definitions = [];
    for (const light of lights) {
      if (!light.visible || light.intensity <= 0) continue;
      const position = light.getWorldPosition(new T.Vector3());
      const type = light.isSpotLight ? 'spot' : light.isDirectionalLight ? 'directional' : 'point';
      const definition = { name: light.name, type, color: light.color.toArray(), intensity: light.intensity };
      if (light.distance > 0) definition.range = light.distance;
      if (light.isSpotLight) definition.spot = { innerConeAngle: light.angle * (1 - light.penumbra), outerConeAngle: light.angle };
      const node = { name: light.name, translation: position.toArray(), extensions: { KHR_lights_punctual: {light: definitions.length} } };
      if (light.target) {
        const direction = light.target.getWorldPosition(new T.Vector3()).sub(position).normalize();
        node.rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, -1), direction).toArray();
      }
      definitions.push(definition); doc.scenes[0].nodes.push(doc.nodes.push(node) - 1);
    }
    if (definitions.length) {
      extensions.add('KHR_lights_punctual');
      doc.extensions = { KHR_lights_punctual: {lights: definitions} };
    }
    doc.extensionsUsed = [...extensions];
    doc.buffers = [{ byteLength: offset }];
    const json = new TextEncoder().encode(JSON.stringify(doc)), jsonLength = Math.ceil(json.length / 4) * 4;
    const result = new ArrayBuffer(12 + 8 + jsonLength + 8 + offset), view = new DataView(result), bytes = new Uint8Array(result);
    view.setUint32(0, 0x46546c67, true); view.setUint32(4, 2, true); view.setUint32(8, result.byteLength, true);
    view.setUint32(12, jsonLength, true); view.setUint32(16, 0x4e4f534a, true); bytes.fill(32, 20, 20 + jsonLength); bytes.set(json, 20);
    view.setUint32(20 + jsonLength, offset, true); view.setUint32(24 + jsonLength, 0x004e4942, true);
    let at = 28 + jsonLength; chunks.forEach(c => { bytes.set(c, at); at += c.length; });
    return result;
  }
  document.getElementById('blackout').addEventListener('input', e => { experience.blackout = Number(e.target.value) / 100; applyExperience(); });
  document.getElementById('ceiling-level').addEventListener('input', e => { experience.ceilingLevel = Number(e.target.value) / 100; applyExperience(); });
  document.getElementById('zone-audio').addEventListener('click', () => { syncListener(); zoneAudio.setEnabled(!zoneAudio.enabled); });
  document.getElementById('projection-mode').addEventListener('change', e => { experience.projection = e.target.checked; applyExperience(); });
  document.querySelectorAll('[data-topic]').forEach(b => b.addEventListener('click', () => setTopic(b.dataset.topic)));
  document.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
    const projection = b.dataset.preset === 'projection'; experience.projection = projection; experience.blackout = projection ? 1 : 0;
    experience.ceilingLevel = projection ? .38 : 1;
    document.getElementById('ceiling-level').value = Math.round(experience.ceilingLevel * 100);
    document.getElementById('blackout').value = projection ? 100 : 0; document.getElementById('projection-mode').checked = projection; applyExperience();
  }));
  document.getElementById('case-item').addEventListener('change', e => {
    changeView('cabinet');
    const display = exhibition.cabinetScreen;
    if (e.target.value === '') display.close();
    else display.select(Number(e.target.value));
    syncCaseControls();
  });
  document.getElementById('floor-next').addEventListener('click', () => {
    if (experience.projection) exhibition.floorShow.next();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && exhibition.cabinetScreen.selectedIndex >= 0) {
      exhibition.cabinetScreen.close(); syncCaseControls();
    }
  });
  const ray = new T.Raycaster();
  function pick(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX - rect.left) / rect.width * 2 - 1, 1 - (e.clientY - rect.top) / rect.height * 2), camera);
    const hit = ray.intersectObjects(exhibition.targets.filter(obj => obj.visible), false)[0];
    if (!hit) return null;
    const shells = Object.values(walls).filter(wall => wall.visible);
    if (ceilingRig.group.visible) shells.push(ceilingRig.group);
    const blocked = ray.intersectObjects(shells).some(entry => entry.distance + .004 < hit.distance && !entry.object.material.transparent);
    return blocked ? null : hit;
  }
  let pointerStart;
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', e => {
    if (e.isPrimary === false || (e.button !== undefined && e.button !== 0)) { pointerStart = null; return; }
    pointerStart = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  canvas.addEventListener('pointercancel', () => { pointerStart = null; });
  canvas.addEventListener('pointermove', e => {
    if (!e.buttons && e.pointerType !== 'touch') canvas.style.cursor = pick(e) ? 'pointer' : 'grab';
  });
  canvas.addEventListener('pointerup', e => {
    const start = pointerStart; pointerStart = null;
    if (!start || e.pointerId !== start.id || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) return;
    const hit = pick(e);
    if (!hit) return;
    const action = hit.object.userData.action;
    if (action === 'cabinet') {
      exhibition.cabinetScreen.handleHit(hit); syncCaseControls();
      if (mode !== 'cabinet') changeView('cabinet');
    } else if (action === 'floor') {
      exhibition.floorShow.next();
    } else if (action === 'engineering' || action === 'history') {
      setTopic(action);
    }
  });
  document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => changeView(b.dataset.view)));
  document.getElementById('reset-view').addEventListener('click', () => changeView(mode));
  ['cutaway', 'dimensions', 'ceiling'].forEach(id => document.getElementById(id).addEventListener('change', updateVisibility));
  document.getElementById('grid').addEventListener('change', e => { grid.visible = e.target.checked; });
  document.querySelectorAll('input[type=number]').forEach(el => el.addEventListener('change', readParameters));
  document.getElementById('restore-parameters').addEventListener('click', () => {
    params = JSON.parse(JSON.stringify(defaults));
    document.querySelectorAll('[data-param]').forEach(el => { el.value = params[el.dataset.param].toFixed(2); });
    document.querySelectorAll('[data-window]').forEach(el => { el.value = params.windows[+el.dataset.window][el.dataset.key].toFixed(2); });
    document.getElementById('parameter-error').textContent = ''; buildRoom(); toast('Исходные параметры восстановлены');
  });
  document.getElementById('export-json').addEventListener('click', () => download(JSON.stringify({ roomNumber: 37, units: 'metres', ...params, verified: ['width', 'depth', 'height'], openingDimensionsEstimated: true, notes: 'Offsets from upper wall of source drawing. No geographic orientation is supplied.' }, null, 2), 'karbyshev-office-parameters.json', 'application/json'));
  document.getElementById('export-glb').addEventListener('click', () => { try { download(exportGLB(), 'karbyshev-office.glb', 'model/gltf-binary'); toast('3D-модель GLB сохранена'); } catch (e) { console.error(e); toast('Не удалось сохранить модель: ' + e.message); } });
  document.getElementById('export-png').addEventListener('click', () => { renderer.render(scene, camera); renderer.domElement.toBlob(blob => { download(blob, 'karbyshev-office-render.png', 'image/png'); toast('Рендер текущего ракурса сохранён'); }); });
  new ResizeObserver(resize).observe(viewport);
  buildRoom(); changeView('inside'); animate();
  const ready = Promise.all(assetPromises);
  ready.then(() => document.getElementById('loading')?.remove()).catch(error => {
    document.getElementById('loading').textContent = 'Не удалось загрузить PNG: ' + error.message;
  });
  // Public API for reuse, export and verification. Rendering helpers are excluded from GLB.
  window.OfficeModel = { get parameters() { return JSON.parse(JSON.stringify(params)); }, scene, get room() { return room; }, renderer, get camera() { return camera; }, changeView, exportGLB, validate, ready, experience, get exhibition() { return exhibition; }, get ceilingRig() { return ceilingRig; }, get zoneAudio() { return zoneAudio; }, textureCache, applyExperience, get bounds() { return { width: params.width, depth: params.depth, height: params.height }; } };
})();
