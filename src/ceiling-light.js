/* Gypsum ceiling with a continuous recessed opal diffuser. Dimensions in metres. */
window.createOfficeCeiling = function ({ T, room, params }) {
  const { width, depth, height, wall } = params;
  const group = new T.Group();
  group.name = 'Recessed perimeter ceiling';
  group.userData.ceilingSurface = true;
  const lightGroup = new T.Group();
  lightGroup.name = 'Light from the four perimeter diffusers';
  // Keep the lights active when removing the ceiling for a cutaway.
  room.add(group, lightGroup);

  const thickness = .12, inset = .26, slot = .086, lensWidth = .054;
  const recess = .013, channelDepth = .043;
  const runX = width / 2 - inset, runZ = depth / 2 - inset;
  const plaster = new T.MeshStandardMaterial({ color: '#b5b4aa', roughness: .95 });
  plaster.name = 'Matte mineral ceiling';
  const liner = new T.MeshStandardMaterial({ color: '#414442', roughness: .72, metalness: .18 });
  liner.name = 'Recessed graphite aluminium channel';
  const diffuser = new T.MeshStandardMaterial({
    color: '#eee8d7', emissive: '#ffead0', emissiveIntensity: 1.65,
    roughness: .86, metalness: 0
  });
  diffuser.name = 'Warm opal LED diffuser';
  const unit = new T.BoxGeometry(1, 1, 1);

  function panel(name, x, z, width, depth, bottom, thickness, material, part, side) {
    const mesh = new T.Mesh(unit, material);
    mesh.name = name;
    mesh.position.set(x, bottom + thickness / 2, z);
    mesh.scale.set(width, thickness, depth);
    mesh.userData = { ceilingSurface: true, part, side };
    mesh.receiveShadow = part === 'plaster';
    mesh.castShadow = part === 'plaster';
    group.add(mesh);
    return mesh;
  }
  // Mitre-free, footprint-exact rectangular band. No overlapping corner faces.
  function band(name, outerX, outerZ, innerX, innerZ, y, h, material, part) {
    return [
      panel(name + ' — north', 0, -(innerZ + outerZ) / 2, 2 * outerX, outerZ - innerZ, y, h, material, part, 'north'),
      panel(name + ' — south', 0, (innerZ + outerZ) / 2, 2 * outerX, outerZ - innerZ, y, h, material, part, 'south'),
      panel(name + ' — west', -(innerX + outerX) / 2, 0, outerX - innerX, 2 * innerZ, y, h, material, part, 'west'),
      panel(name + ' — east', (innerX + outerX) / 2, 0, outerX - innerX, 2 * innerZ, y, h, material, part, 'east')
    ];
  }
  const inX = runX - slot / 2, inZ = runZ - slot / 2;
  const outX = runX + slot / 2, outZ = runZ + slot / 2;
  panel('Ceiling field', 0, 0, inX * 2, inZ * 2, height, thickness, plaster, 'plaster', 'centre');
  band('Ceiling border', width / 2 + wall, depth / 2 + wall, outX, outZ, height, thickness, plaster, 'plaster');
  band('Recess channel back', outX, outZ, inX, inZ, height + channelDepth, thickness - channelDepth, liner, 'channel');
  const lining = .002;
  band('Recess channel outer reveal', outX, outZ, outX - lining, outZ - lining, height + .0005, channelDepth - .0005, liner, 'channel');
  band('Recess channel inner reveal', inX + lining, inZ + lining, inX, inZ, height + .0005, channelDepth - .0005, liner, 'channel');
  const diffusers = band('Recessed LED diffuser', runX + lensWidth / 2, runZ + lensWidth / 2,
    runX - lensWidth / 2, runZ - lensWidth / 2, height + recess, .008, diffuser, 'diffuser');

  // Two overlapping wide beams per run approximate a distributed line source in WebGL.
  // They originate on the optical face, 0.5 mm towards the room to avoid self-intersection.
  const lights = [];
  function source(side, x, z, inwardX, inwardZ, castsShadow) {
    const light = new T.SpotLight('#ffead0', 8, 12, 1.10, .72, 2);
    light.name = 'Perimeter LED ' + side + ' ' + (lights.length % 2 + 1);
    light.position.set(x, height + recess - .0005, z);
    light.target.position.set(x + inwardX * 2.10, .50, z + inwardZ * 2.10);
    light.userData = { fixture: 'perimeterLED', side };
    light.castShadow = castsShadow;
    if (castsShadow) {
      light.shadow.mapSize.set(512, 512);
      light.shadow.camera.near = .06;
      light.shadow.camera.far = 12;
      light.shadow.normalBias = .018;
      light.shadow.bias = -.00015;
    }
    lightGroup.add(light, light.target);
    lights.push(light);
  }
  for (const sign of [-1, 1]) source('north', sign * runX / 2, -runZ, 0, 1, false);
  for (const sign of [-1, 1]) source('south', sign * runX / 2, runZ, 0, -1, sign === 1);
  for (const sign of [-1, 1]) source('west', -runX, sign * runZ / 2, 1, 0, sign === -1);
  for (const sign of [-1, 1]) source('east', runX, sign * runZ / 2, -1, 0, false);

  function update({ projection, ceilingLevel = projection ? .38 : 1 }) {
    const level = T.MathUtils.clamp(ceilingLevel, 0, 1);
    diffuser.emissiveIntensity = 3.1 * level;
    // The energy per sampling point scales with the length of the physical LED run.
    const intensityPerMetre = 7.1 * level;
    for (const light of lights) {
      const alongDepth = light.userData.side === 'west' || light.userData.side === 'east';
      light.intensity = intensityPerMetre * (alongDepth ? runZ : runX);
    }
  }
  update({ projection: true });
  return { group, lightGroup, lights, diffusers, update };
};
