/* A rectified projection on grey vinyl. All coordinates and optics are local
   to the exhibition group, in metres; north is negative Z. */
window.createOfficeFloorShow = function ({ T, group, params, texture }) {
  const footprint = { type: 'projection', x: 0, z: -.10, width: 2.80, depth: 4.10 };
  const slides = [
    {
      title: 'VII форт', year: '1912–1914', asset: 'floor_fort',
      caption: 'Брест-Литовская крепость. Карбышев руководил реконструкцией VII форта. На кадре — современная зарисовка кладки и фотография инженера с надписью 1914 года.',
      sources: ['https://brestmemory.com/dogadin-v-m-vospominaniya/', 'https://www.molodguard.ru/heroes615.htm', 'https://memory-austria.at/spezprojekt/karbyschew/fotos']
    },
    {
      title: 'Справочник 1936 года', year: '1936', asset: 'floor_book',
      caption: 'Титульный лист книги Д. М. Карбышева «Краткий справочник по военно-инженерному делу». Издание вышло в Москве в 1936 году.',
      sources: ['https://search.rsl.ru/ru/record/01005283158']
    }
  ];
  const slideMaps = slides.map(slide => texture(slide.asset));
  const rect = new T.PlaneGeometry(footprint.width, footprint.depth);
  const surface = new T.MeshBasicMaterial({
    name: 'Light reflected by projection vinyl', map: slideMaps[0], transparent: true,
    blending: T.AdditiveBlending, depthWrite: false, toneMapped: false
  });
  const floor = new T.Mesh(rect, surface);
  floor.name = 'Interactive floor projection';
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(footprint.x, .006, footprint.z);
  floor.renderOrder = 2;
  floor.userData = { action: 'floor', pngAsset: slides[0].asset, width: footprint.width, depth: footprint.depth, title: slides[0].title };
  group.add(floor);

  // The active frame always remains exportable, even during a projected fade.
  const dissolving = new T.Mesh(rect, new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, toneMapped: false, map: slideMaps[0]
  }));
  dissolving.name = 'Floor slide dissolve';
  dissolving.userData.export = false;
  dissolving.rotation.copy(floor.rotation);
  dissolving.position.copy(floor.position);
  dissolving.position.y += .0007;
  dissolving.renderOrder = 3;
  dissolving.visible = false;
  group.add(dissolving);

  const projector = new T.Group();
  projector.name = 'Ceiling projector for floor';
  group.add(projector);
  const graphite = new T.MeshStandardMaterial({ name: 'Graphite powder coat', color: '#323a3e', roughness: .63, metalness: .18 });
  const charcoal = new T.MeshStandardMaterial({ name: 'Optics housing', color: '#192023', roughness: .42, metalness: .29 });
  const steel = new T.MeshStandardMaterial({ name: 'Projector bracket', color: '#687078', roughness: .46, metalness: .52 });
  const litGlass = new T.MeshBasicMaterial({ name: 'Lit floor projector lens', color: '#fff3d4', toneMapped: false });
  const unit = new T.BoxGeometry(1,1,1);
  function box(parent, name, position, size, material) {
    const mesh = new T.Mesh(unit, material);
    mesh.name = name;
    mesh.position.set(...position);
    mesh.scale.set(...size);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function barrel(parent, name, radius, length, y, material, x = 0, z = 0) {
    const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, length, 32), material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  const anchor = new T.Vector3(.26, params.height - .39, -.54);
  const aim = new T.Vector3(footprint.x, floor.position.y, footprint.z);
  const direction = aim.clone().sub(anchor).normalize();
  const down = new T.Vector3(0, -1, 0);
  box(projector, 'Projector mounting rail', [anchor.x, params.height - .046, anchor.z], [.075, .075, 1.64], charcoal);
  box(projector, 'Projector ceiling hanger', [anchor.x, params.height - .176, anchor.z], [.048, .22, .048], steel);
  const body = new T.Group();
  body.name = 'Projector optical assembly';
  body.position.copy(anchor);
  body.quaternion.setFromUnitVectors(down, direction);
  projector.add(body);
  // The lens is mounted on the optical axis. The larger portion of the case
  // extends off-axis, like a ceiling-mounted installation projector.
  box(body, 'Projector case', [.088,0,.052], [.46,.17,.315], graphite);
  box(body, 'Projector lower shell', [.088,-.091,.052], [.44,.024,.299], charcoal);
  for (let i=0; i<7; i++) {
    box(body, 'Projector air vent', [.319,.008,-.064+i*.036], [.004,.071,.011], charcoal);
  }
  barrel(body, 'Projector lens barrel', .083,.060,-.123,charcoal);
  barrel(body, 'Projector lens retaining ring', .071,.023,-.159,steel);
  const lens = barrel(body, 'Projector optical glass', .059,.005,-.173,litGlass);
  const origin = anchor.clone().addScaledVector(direction,.177);

  const light = new T.SpotLight('#fff1d7', 3.2, params.height+2, .67, .84, 2);
  light.name = 'Reflected floor projection light';
  light.position.copy(origin);
  light.target.position.copy(aim);
  group.add(light,light.target);

  // The four faces terminate at the exact corners of the titled frame.
  // Alpha falls towards the floor, mimicking very light atmospheric scatter.
  const halfWidth=footprint.width/2, halfDepth=footprint.depth/2;
  const corners = [
    [aim.x-halfWidth,aim.y,aim.z-halfDepth], [aim.x+halfWidth,aim.y,aim.z-halfDepth],
    [aim.x+halfWidth,aim.y,aim.z+halfDepth], [aim.x-halfWidth,aim.y,aim.z+halfDepth]
  ];
  const vertices=[], uvs=[];
  for (let i=0; i<corners.length; i++) {
    vertices.push(...origin.toArray(), ...corners[i], ...corners[(i+1)%corners.length]);
    uvs.push(.5,1,0,0,1,0);
  }
  const beamGeo = new T.BufferGeometry();
  beamGeo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  beamGeo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  beamGeo.computeVertexNormals();
  const beam = new T.Mesh(beamGeo, new T.MeshBasicMaterial({
    name:'Warm projector light in air', map:texture('floor_beam'), transparent:true,
    opacity:.030, depthWrite:false, side:T.DoubleSide, toneMapped:false, blending:T.AdditiveBlending
  }));
  beam.name='Floor projector beam';
  beam.renderOrder=4;
  group.add(beam);

  const listeners = new Set();
  let index=0, enabled=true, fadeStart=null;
  function setEnabled(value) {
    enabled=Boolean(value);
    floor.visible=light.visible=beam.visible=enabled;
    lens.material=enabled ? litGlass : charcoal;
    if (!enabled) {
      dissolving.visible=false;
      fadeStart=null;
    }
  }
  function selectSlide(nextIndex) {
    if (!Number.isInteger(nextIndex) || nextIndex<0 || nextIndex>=slides.length || nextIndex===index) return index;
    dissolving.material.map=slideMaps[index];
    dissolving.material.opacity=1;
    dissolving.visible=enabled;
    fadeStart=null;
    index=nextIndex;
    surface.map=slideMaps[index];
    floor.userData.pngAsset=slides[index].asset;
    floor.userData.title=slides[index].title;
    for (const listener of listeners) listener(index,slides[index]);
    return index;
  }
  function tick(now) {
    if (!dissolving.visible) return;
    if (fadeStart===null) fadeStart=now;
    const t=Math.max(0,Math.min(1,(now-fadeStart)/550));
    dissolving.material.opacity=1-t*t*(3-2*t);
    if (t===1) dissolving.visible=false;
  }
  return {
    floor, footprint, projector, light, beam, slides,
    get index(){ return index; }, get enabled(){ return enabled; },
    setEnabled, selectSlide, tick,
    next(){ return selectSlide((index+1)%slides.length); },
    previous(){ return selectSlide((index+slides.length-1)%slides.length); },
    onChange(listener){ listeners.add(listener); return () => listeners.delete(listener); }
  };
};
