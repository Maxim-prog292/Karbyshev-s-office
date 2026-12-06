/* Modular upholstered seating. Coordinates are metres, north is negative Z. */
window.createOfficeSeating = function ({ T, parent, params, texture }) {
  const group = new T.Group();
  group.name = 'Perimeter modular seating';
  parent.add(group);

  const modules = [], footprints = [];
  const weave = texture('seating_weave');
  const palette = { chalk: '#e5d7ba', olive: '#606953', clay: '#af654c' };
  const fabrics = {}, welts = {};
  for (const [name, color] of Object.entries(palette)) {
    fabrics[name] = new T.MeshStandardMaterial({ color, map: weave, roughness: .97 });
    fabrics[name].name = 'Woven upholstery – ' + name;
    welts[name] = new T.MeshStandardMaterial({ color, roughness: .95 });
    welts[name].color.multiplyScalar(.77);
    welts[name].name = 'Tailored welt – ' + name;
  }
  const footMaterial = new T.MeshStandardMaterial({ color: '#66645e', roughness: .44, metalness: .58 });
  footMaterial.name = 'Brushed steel furniture feet';
  const footGeometry = new T.CylinderGeometry(.021, .023, .087, 12);
  const seatTop = .44, seatBase = .084, backTop = .735, depth = .66;

  // Return a planar outline with a small radius at the exposed upholstery corners.
  // The unmarked samples of a curved module are already on a circular arc.
  function outline(vertices, roundCorners) {
    const path = new T.Shape();
    const spans = vertices.map(([x, z], i) => {
      const p = new T.Vector2(x, -z);
      const previous = vertices[(i + vertices.length - 1) % vertices.length];
      const next = vertices[(i + 1) % vertices.length];
      function trim([px, pz]) {
        const v = new T.Vector2(px, -pz).sub(p);
        const distance = Math.min(v.length() * .46, roundCorners.has(i) ? .045 : 0);
        return v.normalize().multiplyScalar(distance).add(p);
      }
      return { p, start: trim(previous), end: trim(next) };
    });
    path.moveTo(spans[0].start.x, spans[0].start.y);
    spans.forEach(({ p, start, end }, i) => {
      if (i) path.lineTo(start.x, start.y);
      if (roundCorners.has(i)) path.quadraticCurveTo(p.x, p.y, end.x, end.y);
    });
    path.closePath();
    return path;
  }
  function rectangular(length, z0, z1) {
    const half = length / 2;
    return outline([[-half,z0],[half,z0],[half,z1],[-half,z1]], new Set([0,1,2,3]));
  }
  const innerRadius = .32, outerRadius = innerRadius + depth;
  function quarterRing(inner, outer) {
    const vertices = [], divisions = 24, endInset = .008;
    for (const r of [outer, inner]) {
      for (let i = 0; i <= divisions; i++) {
        const angle = endInset + (Math.PI / 2 - 2 * endInset) * (r === outer ? i : divisions - i) / divisions;
        vertices.push([r * Math.cos(angle), r * Math.sin(angle)]);
      }
    }
    return outline(vertices, new Set([0, divisions, divisions + 1, vertices.length - 1]));
  }

  // Keep the bevel normals continuous around each cushion. ExtrudeGeometry's
  // initial triangle normals are flat, which otherwise facets the fabric in raking light.
  function smoothNormals(geometry) {
    const positions = geometry.attributes.position, normals = geometry.attributes.normal;
    const sums = new Map(), keys = [];
    for (let i = 0; i < positions.count; i++) {
      const key = [positions.getX(i), positions.getY(i), positions.getZ(i)].map(n => Math.round(n * 1e5)).join('/');
      keys.push(key);
      if (!sums.has(key)) sums.set(key, new T.Vector3());
      const normal = sums.get(key);
      normal.x += normals.getX(i); normal.y += normals.getY(i); normal.z += normals.getZ(i);
    }
    sums.forEach(v => v.normalize());
    keys.forEach((key, i) => { const v = sums.get(key); normals.setXYZ(i, v.x, v.y, v.z); });
  }
  function upholstery(module, label, shape, from, to, color, bevel) {
    const geometry = new T.ExtrudeGeometry(shape, {
      depth: to - from - 2 * bevel, bevelThickness: bevel, bevelSize: bevel,
      bevelOffset: -bevel, bevelSegments: 4, curveSegments: 5
    });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, from + bevel, 0);
    smoothNormals(geometry);
    // Triplanar-inspired UVs are baked for the offline GLB exporter.
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox, size = bounds.getSize(new T.Vector3());
    const p = geometry.attributes.position, n = geometry.attributes.normal, uv = geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = (p.getX(i) - bounds.min.x) / size.x, z = (p.getZ(i) - bounds.min.z) / size.z;
      const y = (p.getY(i) - from) / (to - from);
      if (Math.abs(n.getY(i)) > .55) uv.setXY(i, x, z);
      else uv.setXY(i, Math.abs(n.getZ(i)) > Math.abs(n.getX(i)) ? x : z, y * size.y);
    }
    const body = new T.Mesh(geometry, fabrics[color]);
    body.name = label + ' – ' + module.name;
    body.castShadow = true; body.receiveShadow = true; module.add(body);
    const points = shape.getPoints(5);
    if (points[0].equals(points[points.length - 1])) points.pop();
    const line = new T.CatmullRomCurve3(points.map(v => new T.Vector3(v.x, to - bevel - .004, -v.y)), true, 'centripetal');
    const welt = new T.Mesh(new T.TubeGeometry(line, 152, .0028, 6, true), welts[color]);
    welt.name = 'Piped seam – ' + label + ' – ' + module.name; module.add(welt);
  }
  function addModule(label, side, color, backColor, x, z, rotation, seatShape, backShape, feet) {
    const module = new T.Group();
    module.name = label; module.position.set(x, 0, z); module.rotation.y = rotation;
    module.userData = { type: 'upholstered seating', side, seatHeight: seatTop, backHeight: backTop };
    group.add(module); modules.push(module);
    upholstery(module, 'Seat cushion', seatShape, seatBase, seatTop, color, .034);
    upholstery(module, 'Back cushion', backShape, seatTop - .015, backTop, backColor, .026);
    feet.forEach(([fx, fz], i) => {
      const foot = new T.Mesh(footGeometry, footMaterial);
      foot.name = 'Furniture foot ' + (i + 1) + ' – ' + label;
      foot.position.set(fx, .0435, fz); foot.castShadow = true; module.add(foot);
    });
    module.updateMatrix();
    const profile = seatShape.getPoints(2).map(p => new T.Vector3(p.x, 0, -p.y).applyMatrix4(module.matrix));
    const {min, max} = new T.Box3().setFromPoints(profile);
    footprints.push({ type: 'seating', side, x: (min.x + max.x) / 2, z: (min.z + max.z) / 2,
      width: max.x - min.x, depth: max.z - min.z, height: backTop, seatHeight: seatTop,
      color: palette[color], outline: profile.map(v => ({ x: v.x, z: v.z })) });
  }
  function straight(label, side, seatColor, backColor, x, z, length) {
    const feet = [-1,1].flatMap(a => [-1,1].map(b => [a * (length / 2 - .105), b * (depth / 2 - .095)]));
    addModule(label, side, seatColor, backColor, x, z, side === 'east' ? Math.PI / 2 : 0,
      rectangular(length, -depth / 2, depth / 2), rectangular(length - .008, depth / 2 - .165, depth / 2 - .012), feet);
  }
  // A lowered optional sill projects into the room; leave the back cushions in front of it.
  const eastSetback = params.sill - .055 <= backTop ? .15 : .085;
  const east = params.width / 2 - eastSetback, south = params.depth / 2 - .085;
  const cx = east - outerRadius, cz = south - outerRadius, eastCenter = east - depth / 2;
  const pitch = .88, length = pitch - .014;
  straight('East bench 01', 'east', 'olive', 'chalk', eastCenter, -2.52, length);
  straight('East bench 02', 'east', 'olive', 'chalk', eastCenter, -2.52 + pitch, length);
  straight('Corner sofa east section', 'east', 'clay', 'olive', eastCenter, cz - pitch / 2, length);
  const cornerFeet = [innerRadius + .11, outerRadius - .105].flatMap(r => [.16, Math.PI / 2 - .16].map(a => [r * Math.cos(a), r * Math.sin(a)]));
  addModule('Corner sofa curved section', 'southeast', 'chalk', 'olive', cx, cz, 0, quarterRing(innerRadius, outerRadius), quarterRing(outerRadius - .165, outerRadius - .012), cornerFeet);
  for (let i = 0; i < 2; i++) {
    straight('Corner sofa south section 0' + (i + 1), 'south', 'chalk', 'olive', cx - pitch * (i + .5), south - depth / 2, length);
  }
  return { group, modules, footprints };
};
