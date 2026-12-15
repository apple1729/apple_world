import * as THREE from 'three';

function coverTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 896;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#159d97';
  ctx.fillRect(0, 0, 640, 896);
  // Cross-grain cloth and a pressed hinge beside the spine.
  ctx.fillStyle = 'rgba(2,53,52,.065)';
  for (let y = 0; y < 896; y += 4) ctx.fillRect(0, y, 640, 1);
  ctx.fillStyle = 'rgba(244,255,248,.06)';
  for (let x = 0; x < 640; x += 3) ctx.fillRect(x, 0, 1, 896);
  const crease = ctx.createLinearGradient(20, 0, 38, 0);
  crease.addColorStop(0, 'transparent');
  crease.addColorStop(.55, 'rgba(0,53,52,.26)');
  crease.addColorStop(1, 'transparent');
  ctx.fillStyle = crease;
  ctx.fillRect(20, 0, 18, 896);
  ctx.fillStyle = '#105a58';
  ctx.textAlign = 'right';
  ctx.font = 'italic 48px Georgia, serif';
  ctx.fillText('Believe', 582, 114);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createNotebook() {
  const book = new THREE.Group();
  book.name = 'Notebook';
  function material(color) {
    return new THREE.MeshStandardMaterial({ color, roughness: .85 });
  }
  const cloth = material('#118783');
  const paper = material('#dcb67c');
  const width = .53, length = .745;
  function layer(w, l, r, height, bottom, materials) {
    const x = w / 2, y = l / 2;
    const path = new THREE.Shape();
    path.moveTo(-x+r,-y);
    path.lineTo(x-r,-y); path.quadraticCurveTo(x,-y,x,-y+r);
    path.lineTo(x,y-r); path.quadraticCurveTo(x,y,x-r,y);
    path.lineTo(-x+r,y); path.quadraticCurveTo(-x,y,-x,y-r);
    path.lineTo(-x,-y+r); path.quadraticCurveTo(-x,-y,-x+r,-y);
    const geo = new THREE.ExtrudeGeometry(path, {depth:height, bevelEnabled:false, curveSegments:8});
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i=0; i<pos.count; i++) uv.setXY(i, pos.getX(i)/w+.5, pos.getY(i)/l+.5);
    const mesh = new THREE.Mesh(geo, materials);
    mesh.rotation.x = -Math.PI/2;
    mesh.position.y = bottom;
    book.add(mesh);
  }
  layer(width,length,.026,.012,0,cloth);
  layer(width-.016,length-.027,.019,.068,.012,paper);
  const print = material('white');
  print.map = coverTexture();
  layer(width,length,.026,.013,.08,[print,cloth]);
  const spine = new THREE.Mesh(new THREE.CapsuleGeometry(.044,length-.09,6,12),cloth);
  spine.rotation.x = Math.PI/2;
  spine.scale.x = .44;
  spine.position.set(-width/2+.012,.046,0);
  book.add(spine);
  function ribbon(x, drift, reach, color) {
    const geo = new THREE.BufferGeometry();
    const vertices = [];
    for (const [dx,y,z] of [[0,.045,.35],[drift*.3,.025,.391],[drift,.003,reach]]) {
      vertices.push(x+dx-.009,y,z,x+dx+.009,y,z);
    }
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.setIndex([0,2,1,1,2,3,2,4,3,3,4,5]);
    geo.computeVertexNormals();
    const silk = material(color);
    silk.side = THREE.DoubleSide;
    book.add(new THREE.Mesh(geo,silk));
  }
  ribbon(-.18,-.024,.466,'#ad2636');
  ribbon(-.145,.008,.441,'#704534');
  book.position.set(1.50,1.5802,.09);
  book.rotation.y = -.26;
  book.updateMatrixWorld(true);
  return book;
}
