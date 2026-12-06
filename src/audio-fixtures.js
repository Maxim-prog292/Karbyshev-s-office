/* Sound domes over the two west kiosks, and a stereo pair by the north screen.
   Coordinates and acoustic demo radii are in metres. */
window.createOfficeSpeakers = function ({ T, group, params, texture }) {
  const fixtures = new T.Group();
  fixtures.name = 'Gallery loudspeakers';
  group.add(fixtures);

  const graphite = new T.MeshStandardMaterial({name:'Audio powder-coated graphite', color:'#303539', roughness:.74, metalness:.16});
  const black = new T.MeshStandardMaterial({name:'Loudspeaker enclosure ABS', color:'#23282b', roughness:.55, metalness:.03});
  const rubber = new T.MeshStandardMaterial({name:'Driver surround and cable', color:'#171b1e', roughness:.81});
  const steel = new T.MeshStandardMaterial({name:'Satin loudspeaker hardware', color:'#8d9698', roughness:.35, metalness:.54});
  const cone = new T.MeshStandardMaterial({name:'Woven driver cone', color:'#3c4447', roughness:.81});
  const diaphragm = new T.MeshStandardMaterial({name:'Speaker dome aluminium', color:'#788589', roughness:.48, metalness:.36});
  const clear = new T.MeshStandardMaterial({
    name:'Clear thermoformed acoustic reflector', color:'#d5e8e9', roughness:.17,
    transparent:true, opacity:.22, side:T.DoubleSide, depthWrite:false
  });
  const edge = new T.MeshStandardMaterial({name:'Polished reflector lip', color:'#adbdbf', roughness:.27, metalness:.18});
  const grilleMaterial = new T.MeshStandardMaterial({
    name:'Perforated steel speaker grille', color:'#ffffff', map:texture('speaker_grille'),
    transparent:true, depthWrite:false, roughness:.58, metalness:.32
  });
  const unitBox = new T.BoxGeometry(1,1,1);
  const speakers = [];
  function part(parent, name, geometry, material, x, y, z) {
    const m = new T.Mesh(geometry,material);
    m.name = parent.name + ' / ' + name;
    m.position.set(x,y,z);
    m.castShadow = !material.transparent;
    m.receiveShadow = !material.transparent;
    parent.add(m);
    return m;
  }
  function box(parent,name,sx,sy,sz,x,y,z,material) {
    const m = part(parent,name,unitBox,material,x,y,z);
    m.scale.set(sx,sy,sz); return m;
  }
  function cylinder(parent,name,r1,r2,height,x,y,z,material) {
    return part(parent,name,new T.CylinderGeometry(r1,r2,height,32),material,x,y,z);
  }
  function roundBox(width,height,depth,r,bevel) {
    const w=width/2-bevel,h=height/2-bevel;
    const s=new T.Shape();
    s.moveTo(-w+r,-h); s.lineTo(w-r,-h); s.quadraticCurveTo(w,-h,w,-h+r);
    s.lineTo(w,h-r); s.quadraticCurveTo(w,h,w-r,h); s.lineTo(-w+r,h);
    s.quadraticCurveTo(-w,h,-w,h-r); s.lineTo(-w,-h+r); s.quadraticCurveTo(-w,-h,-w+r,-h);
    const geo = new T.ExtrudeGeometry(s,{depth:depth-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:5});
    geo.translate(0,0,-depth/2+bevel);
    return geo;
  }
  function horizontalRing(parent,name,r,t,y,material) {
    const m=part(parent,name,new T.TorusGeometry(r,t,8,72),material,0,y,0);
    m.rotation.x=Math.PI/2; return m;
  }

  const x = -params.width/2 + 1.035;
  const zones = [
    {id:'history', title:'Жизненный путь', x, z:-2.95, radius:.48},
    {id:'engineering', title:'Инженерное искусство', x, z:-1.60, radius:.48}
  ];
  const reflectorRadius = .2572;
  const rimY = .055, apexY = .194;
  const profile = [];
  for (let i=0; i<=28; i++) {
    const n=i/28;
    profile.push(new T.Vector2(reflectorRadius*n,apexY-(apexY-rimY)*n*n));
  }
  const reflector = new T.LatheGeometry(profile,84);
  const pod = new T.SphereGeometry(1,36,24);
  for (const [i,zone] of zones.entries()) {
    const g = new T.Group();
    g.name='Directional sound dome 0'+(i+1);
    g.userData={type:'directional-speaker', id:zone.id, diameter:.5144, bodyHeight:.2223, listeningRadius:zone.radius};
    const height=2.55;
    g.position.set(zone.x,height,zone.z);
    const top=params.height-height;
    cylinder(g,'ceiling canopy',.044,.040,.026,0,top-.013,0,graphite);
    cylinder(g,'cable strain relief',.013,.009,.038,0,top-.042,0,rubber);
    const cableTop = top-.053, cableBottom=.22;
    cylinder(g,'single suspension and signal cable',.0042,.0042,cableTop-cableBottom,0,(cableTop+cableBottom)/2,0,rubber);
    cylinder(g,'collar',.017,.020,.030,0,.2073,0,graphite);
    part(g,'parabolic PETG dome',reflector,clear,0,0,0);
    horizontalRing(g,'rolled transparent rim',reflectorRadius-.0025,.0025,rimY,edge);
    cylinder(g,'pod stem',.007,.009,.115,0,.137,0,steel);
    const m=part(g,'stereo transducer pod',pod,black,0,.039,0);
    m.scale.set(.080,.039,.049);
    cylinder(g,'underside service cap',.021,.020,.002,0,.002,0,graphite);
    for(const sign of [-1,1]) {
      const driver=cylinder(g,'upward driver '+sign,.020,.016,.009,sign*.044,.070,0,rubber);
      driver.rotation.z=-sign*.31;
      const face=cylinder(g,'aluminium diaphragm '+sign,.013,.012,.003,sign*.045,.075,0,diaphragm);
      face.rotation.z=driver.rotation.z;
    }
    fixtures.add(g);speakers.push(g);
  }

  const cabinet=roundBox(.233,.365,.185,.021,.007);
  const baffle=roundBox(.210,.340,.014,.017,.002);
  const plane=new T.PlaneGeometry(.210,.340);
  const north=-params.depth/2, y=3.04;
  for (const sign of [-1,1]) {
    const g=new T.Group();
    const id=sign<0?'north-west':'north-east';
    g.name='North wall loudspeaker '+(sign<0?'L':'R');
    g.userData={type:'room-speaker',id,width:.233,height:.365,depth:.185};
    g.position.set(sign*(params.width/2-.281),y,north);
    box(g,'wall mounting plate',.069,.128,.012,0,0,.006,graphite);
    box(g,'articulated bracket arm',.025,.027,.090,0,0,.055,graphite);
    const joint=cylinder(g,'horizontal tilt pivot',.026,.026,.057,0,0,.098,steel);
    joint.rotation.z=Math.PI/2;
    const body=new T.Group();body.name=g.name+' / enclosure';g.add(body);
    body.position.set(0,0,.204);
    body.rotation.order='YXZ';
    body.rotation.y=-sign*.30;
    body.rotation.x=.21;
    part(body,'radiused moulded cabinet',cabinet,black,0,0,0);
    part(body,'recessed front baffle',baffle,rubber,0,0,.091);
    for (const [name,radius,driverY] of [['woofer',.074,-.047],['tweeter',.028,.105]]) {
      part(body,name+' surround',new T.TorusGeometry(radius,.0047,8,64),rubber,0,driverY,.099);
      const disk=cylinder(body,name+' cone',radius-.004,radius-.006,.005,0,driverY,.101,cone);
      disk.rotation.x=Math.PI/2;
      const dust=part(body,name+' dust cap',pod,graphite,0,driverY,.104);
      dust.scale.set(radius*.41,.004,radius*.41);
      dust.rotation.x=Math.PI/2;
    }
    const grille=part(body,'perforated front grille',plane,grilleMaterial,0,0,.110);
    grille.renderOrder=1;
    fixtures.add(g);speakers.push(g);
  }
  return {group:fixtures, zones, speakers};
};
