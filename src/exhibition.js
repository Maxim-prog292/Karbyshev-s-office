/* Exhibition fit-out. Exhibit objects are PNG planes; furnishings have simple
   measured geometry. North = top of supplied drawing, west = its left side. */
window.createOfficeExhibition = function ({ T, room, params: p, texture, state }) {
  const group = new T.Group(); group.name = 'Interactive Karbyshev exhibition'; room.add(group);
  const assets = [], blinds = [], targets = [], unit = new T.BoxGeometry(1, 1, 1);
  const dark = new T.MeshStandardMaterial({ color: '#22262a', roughness: .69, metalness: .12 });
  const black = new T.MeshStandardMaterial({ color: '#101316', roughness: .52, metalness: .25 });
  const rail = new T.MeshStandardMaterial({ color: '#464b4f', roughness: .55, metalness: .5 });
  const back = new T.MeshStandardMaterial({ color: '#353a3d', roughness: .9 });
  const glass = new T.MeshStandardMaterial({ color: '#d3e2e4', roughness: .12, metalness: .03, transparent: true, opacity: .035, depthWrite: false, side: T.DoubleSide });
  const glow = new T.MeshStandardMaterial({ name: 'Showcase opal shelf lighting', color: '#ebdfc9', emissive: '#ffead2', emissiveIntensity: 1.8, roughness: .8 });
  function localLight(parent, name, color, intensity, range, origin, aim, angle) {
    const light = new T.SpotLight(color, intensity, range, angle, .70, 2);
    light.name = name;
    light.position.set(...origin); light.target.position.set(...aim);
    parent.add(light, light.target);
    return light;
  }
  function box(parent, name, size, pos, mat) {
    const m = new T.Mesh(unit, mat); m.name = name; m.scale.set(...size); m.position.set(...pos);
    m.castShadow = mat !== glass; m.receiveShadow = mat !== glass; parent.add(m); return m;
  }
  function imageMaterial(key, unlit = false, alpha = false) {
    const opts = { map: texture(key), color: '#ffffff', side: T.DoubleSide };
    // The photographic cutouts have a faint (<0.12 alpha) studio backdrop.
    if (alpha) Object.assign(opts, { alphaTest: .44, transparent: false });
    const m = unlit ? new T.MeshBasicMaterial({ ...opts, toneMapped: false }) : new T.MeshStandardMaterial({ ...opts, roughness: .82, metalness: 0 });
    m.name = key; return m;
  }
  function panel(parent, name, key, width, height, pos, { unlit = true, alpha = false, rotation = 0 } = {}) {
    const mesh = new T.Mesh(new T.PlaneGeometry(width, height), imageMaterial(key, unlit, alpha));
    mesh.name = name; mesh.position.set(...pos); mesh.rotation.y = rotation;
    mesh.userData = { pngAsset: key }; parent.add(mesh); return mesh;
  }
  // Large 16:9 screen on the inner face of the north wall.
  const screenW = 4.8, screenH = 2.7, screenY = 2.06, northZ = -p.depth / 2 + .075;
  box(group, 'North screen housing 4.88 x 2.78 m', [4.88, 2.78, .10], [0, screenY, northZ - .025], black);
  const screen = panel(group, 'North multimedia screen 4.80 x 2.70 m', 'hero', screenW, screenH, [0, screenY, northZ + .031]);
  const screenLight = localLight(group, 'North screen spill', '#e4ebed', 2.9, 4.6, [0, screenY, northZ + .04], [0, 1.3, northZ + 2.5], 1.40);
  screen.userData.action = 'history'; targets.push(screen);
  assets.push({ type: 'screen', side: 'north', width: screenW, height: screenH, x: 0, z: northZ });
  // Two portrait touch kiosks, oriented toward the room (+X).
  function roundedBody(w, h, r, depth) {
    const s = new T.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return new T.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  }
  function kiosk(i, z, key) {
    const g = new T.Group(); g.name = 'Multimedia kiosk 0' + i; g.position.set(-p.width / 2 + .34, 0, z); g.rotation.y = Math.PI / 2; group.add(g);
    const base = new T.Mesh(roundedBody(.96, .60, .055, .065), dark);
    base.name = 'Kiosk 0' + i + ' base'; base.rotation.x = -Math.PI / 2; base.position.set(0, .018, 0); base.castShadow = true; base.receiveShadow = true; g.add(base);
    const body = new T.Mesh(roundedBody(.79, 1.94, .065, .13), dark);
    body.name = 'Kiosk 0' + i + ' rounded housing'; body.position.set(0, 1.04, -.065); body.castShadow = true; g.add(body);
    box(g, 'Kiosk screen bezel', [.708, 1.20, .012], [0, 1.337, .073], black);
    const display = panel(g, 'Kiosk 0' + i + ' touchscreen', key, .657, 1.168, [0, 1.337, .081]);
    localLight(g, 'Kiosk 0' + i + ' display spill', '#dce7e8', .28, 1.85, [0, 1.337, .09], [0, 1.0, 1.1], 1.29);
    display.userData.action = i === 1 ? 'history' : 'engineering'; targets.push(display);
    panel(g, 'Kiosk 0' + i + ' signature', 'stand_label', .59, .0885, [0, .355, .071]);
    assets.push({ type: 'kiosk', side: 'west', x: g.position.x, z, width: .96, depth: .60, height: 2.01 });
  }
  kiosk(1, -2.95, 'kiosk_history'); kiosk(2, -1.60, 'kiosk_engineering');
  // Museum case: aluminium frame, low plinth, transparent doors and shelves.
  const cabinet = new T.Group(); cabinet.name = 'Glass exhibit cabinet'; cabinet.position.set(-p.width / 2 + .32, 0, .30); cabinet.rotation.y = Math.PI / 2; group.add(cabinet);
  const cw = 2.22, cd = .56, ch = 2.20, f = .023;
  box(cabinet, 'Cabinet plinth', [cw, .30, cd + .025], [0, .15, 0], dark);
  box(cabinet, 'Cabinet rear panel', [cw - .04, 1.74, .022], [0, 1.17, -cd / 2 + .018], back);
  box(cabinet, 'Cabinet upper fascia', [cw, .16, cd], [0, ch - .08, 0], dark);
  for (const x of [-cw / 2 + f / 2, cw / 2 - f / 2]) {
    for (const z of [-cd / 2 + f / 2, cd / 2 - f / 2]) box(cabinet, 'Cabinet vertical frame', [f, ch - .30, f], [x, 1.25, z], rail);
    box(cabinet, 'Cabinet side glass', [.008, 1.72, cd - .035], [x, 1.17, 0], glass);
  }
  for (const y of [.32, .91, 1.48, 2.04]) {
    box(cabinet, 'Cabinet shelf', [cw - .05, .012, cd - .05], [0, y, 0], y === .32 ? dark : glass);
    box(cabinet, 'Cabinet shelf front edge', [cw - .01, .018, .018], [0, y, cd / 2], rail);
  }
  for (const x of [-cw / 4, cw / 4]) box(cabinet, 'Cabinet front glass door', [cw / 2 - .025, 1.72, .008], [x, 1.17, cd / 2 + .003], glass);
  box(cabinet, 'Cabinet central mullion', [.016, 1.72, .016], [0, 1.17, cd / 2 + .014], rail);
  for (const [i,y] of [.865, 1.435, 2.0].entries()) {
    box(cabinet, 'Cabinet internal LED', [cw - .11, .012, .013], [0, y, .185], glow);
    localLight(cabinet, 'Cabinet shelf light ' + (i + 1), '#ffead2', 1.7, 1.24, [0, y - .007, .185], [0, y - .30, -.04], 1.45);
  }
  panel(cabinet, 'Cabinet title', 'case_label', cw - .12, .142, [0, ch - .08, cd / 2 + .004]);
  // Six alpha-masked PNG cards using individual cells of the atlas.
  // These are visual placeholders for curatorial selection, not personal relics.
  const artifactMat = imageMaterial('exhibits_atlas', false, true);
  const titles = ['Soviet medals, orders and badges', 'Soviet officer cap', 'Early 20th century theodolite', 'Optical surveying level', 'Engineer drawing instruments', 'Survey compass and measuring tape'];
  const placements = [[-.54, 1.77, 0], [.54, 1.77, 1], [-.54, 1.20, 2], [.54, 1.20, 3], [-.54, .62, 4], [.54, .62, 5]];
  for (const [x, y, index] of placements) {
    const geometry = new T.PlaneGeometry(.52, .52), uv = geometry.attributes.uv;
    const col = index % 3, row = Math.floor(index / 3), inset = .004;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + inset + uv.getX(i) * (1 - 2 * inset)) / 3, (1 - row + inset + uv.getY(i) * (1 - 2 * inset)) / 2);
    const object = new T.Mesh(geometry, artifactMat); object.name = 'PNG exhibit: ' + titles[index]; object.position.set(x - .17, y, .06);
    object.userData = { pngAsset: 'exhibits_atlas', atlasCell: index, illustrative: true, personalAttribution: false }; cabinet.add(object);
  }
  const cabinetScreen = window.createCabinetScreen({ T, cabinet, texture, width: cw - .06, height: 1.70, z: cd / 2 + .026 });
  targets.push(...cabinetScreen.targets);
  assets.push({ type: 'cabinet', side: 'west', x: cabinet.position.x, z: .30, width: cw, depth: cd, height: ch });
  // Opaque roll-down blackout shades inside the three east wall openings.
  const blindMat = new T.MeshStandardMaterial({ color: '#484c50', roughness: .97 });
  p.windows.forEach((op, i) => {
    const z = -p.depth / 2 + op.offset + op.width / 2, x = p.width / 2 - .038, top = p.sill + p.windowHeight;
    const g = new T.Group(); g.name = 'Blackout blind 0' + (i + 1); group.add(g);
    box(g, 'Blind cassette', [.12, .10, op.width + .12], [x, top + .065, z], rail);
    const cloth = box(g, 'Blind cloth 0' + (i + 1), [.018, p.windowHeight, op.width + .055], [x - .025, top - p.windowHeight / 2, z], blindMat);
    const bottom = box(g, 'Blind bottom rail', [.035, .028, op.width + .055], [x - .027, p.sill, z], rail);
    blinds.push({ cloth, bottom, top, maxHeight: p.windowHeight });
  });
  const floorShow = window.createOfficeFloorShow({ T, group, params: p, texture });
  const floor = floorShow.floor;
  const seating = window.createOfficeSeating({ T, parent: group, params: p, texture });
  const speakers = window.createOfficeSpeakers({ T, group, params: p, texture });
  targets.push(floor);
  assets.push(floorShow.footprint, ...seating.footprints);
  const heroMat = screen.material, engineeringMat = imageMaterial('engineering', true);
  function update() {
    for (const b of blinds) {
      const height = Math.max(.003, b.maxHeight * state.blackout);
      b.cloth.scale.y = height; b.cloth.position.y = b.top - height / 2; b.cloth.visible = state.blackout > .005;
      b.bottom.position.y = b.top - height; b.bottom.visible = state.blackout > .005;
    }
    floorShow.setEnabled(state.projection);
    screenLight.intensity = state.topic === 'engineering' ? 1.9 : 2.9;
    screen.material = state.topic === 'engineering' ? engineeringMat : heroMat;
  }
  update();
  return { group, assets, blinds, targets, screen, floor, floorShow, cabinet, cabinetScreen, seating, speakers, update };
};
