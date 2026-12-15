import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const titles = ['NIGHT WALK', 'PAPER MOON', '低温来信', 'FIELD NOTES', '白夜', 'STILL LIFE', '空房间', 'SLOW ORBIT'];
const jackets = ['#383b40','#e0daca','#772b39','#aaaba5','#e8e5dc','#535862','#c4b7a4','#454846'];

function jacket(index, faceOut) {
  const canvas = document.createElement('canvas');
  canvas.width = faceOut ? 256 : 80;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  ctx.fillStyle = jackets[index];
  ctx.fillRect(0,0,w,320);
  ctx.fillStyle = [0,2,5,7].includes(index) ? '#ece9df' : '#363639';
  ctx.fillRect(8,18,w-16,3);
  ctx.fillRect(8,284,w-16,2);
  ctx.font = '20px Georgia, serif';
  ctx.fillText(String(index+1).padStart(2,'0'),10,311);
  if (faceOut) {
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText(titles[index],16,67,w-32);
    ctx.beginPath();
    ctx.arc(w*.59,180,54,0,Math.PI*2);
    ctx.fill();
    ctx.fillRect(26,239,w*.6,5);
  } else {
    ctx.translate(w*.60,39);
    ctx.rotate(Math.PI/2);
    ctx.font = 'bold 25px Georgia, serif';
    ctx.fillText(titles[index],0,0,226);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({map, roughness:.95});
}

export function createFridge() {
  const root = new THREE.Group();
  root.name = 'Fridge';
  root.position.set(-4.85,0,-.17);
  const enamel = new THREE.MeshStandardMaterial({color:0xe5e5df,roughness:.48});
  const liner = new THREE.MeshStandardMaterial({color:0xc8c9c6,roughness:.8});
  const trim = new THREE.MeshStandardMaterial({color:0x96999a,roughness:.4});
  const seal = new THREE.MeshStandardMaterial({color:0x39393b});
  const pages = new THREE.MeshStandardMaterial({color:0xd4cebf});
  const steel = new THREE.MeshStandardMaterial({color:0xc1c2bf,roughness:.32});
  const prints = new Map();
  const upper = new THREE.Group(), lower = new THREE.Group(), body = new THREE.Group();
  root.add(body,upper,lower);
  // Combine fixed parts by material inside each moving assembly.
  const batches = new Map();
  function part(parent,mat,geo,x,y,z,angle=0) {
    geo.rotateZ(angle);
    geo.translate(x,y,z);
    if (!batches.has(parent)) batches.set(parent,new Map());
    const batch = batches.get(parent);
    if (!batch.has(mat)) batch.set(mat,[]);
    batch.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  }
  function box(parent,mat,w,h,d,x,y,z,r=0) {
    part(parent,mat,r ? new RoundedBoxGeometry(w,h,d,2,r) : new THREE.BoxGeometry(w,h,d),x,y,z);
  }
  function book(parent,x,bottom,z,w,h,d,index,faceOut=false) {
    const key = index+'-'+faceOut;
    if (!prints.has(key)) prints.set(key,jacket(index,faceOut));
    box(parent,pages,w,h,d,x,bottom+h/2,z);
    part(parent,prints.get(key),new THREE.PlaneGeometry(w,h),x,bottom+h/2,z+d/2+.001);
  }
  const width=1.98, split=1.97, height=4.45;
  box(body,seal,1.79,.12,1.02,0,.06,0,.025);
  for (const side of [-1,1]) box(body,enamel,.10,height-.12,1.20,side*.94,(height+.12)/2,0,.025);
  box(body,liner,width-.16,height-.16,.11,0,height/2,-.535);
  for (const y of [.17,split,height-.06]) box(body,enamel,width,.12,1.20,0,y,0,.025);

  function compartment(door,bottom,top,count,offset) {
    door.position.set(.976,bottom,.60);
    const dh = top-bottom;
    box(door,seal,width-.065,dh-.065,.065,-.976,dh/2,.014,.026);
    box(door,enamel,width,dh-.028,.155,-.976,dh/2,.112,.055);
    const handleY = count===4 ? .28 : dh-.20;
    for (const x of [-1.75,-1.19]) box(door,steel,.055,.065,.10,x,handleY,.227,.015);
    box(door,steel,.65,.070,.07,-1.47,handleY,.29,.027);
    const origin=bottom+.066, pitch=(dh-.12)/count;
    for (let row=0;row<count;row++) {
      const y=origin+pitch*row;
      if (row) box(body,liner,1.81,.032,.83,0,y-.016,-.042,.009);
      let x=-.82;
      for (let col=0;col<7;col++) {
        const seed=offset+row*3+col;
        const front=col===5 && row%2===0;
        const w=front ? .32 : .09+.022*(seed%4);
        book(body,x+w/2,y,-.072+(seed%3)*.014,w,pitch*(.57+.065*(seed%5)),.41,seed%8,front);
        x+=w+.015;
      }
      if (row%2===1) {
        for(let i=0;i<3;i++) book(body,.54,y+.067*i,-.055,.48,.065,.42,(i+row+offset)%8);
      }
    }
    // The shallow pockets fit between the closed door and the shelf fronts.
    for(let shelf=0;shelf<(count===4?2:1);shelf++) {
      const y=.18+shelf*dh*.48;
      box(door,liner,1.63,.045,.18,-.98,y,-.105,.012);
      for(let i=0;i<3;i++) {
        const x=-1.52+.46*i;
        const key=(i+offset+shelf)%8;
        // Inside covers face into the cabinet, towards local -Z.
        book(door,x,y+.023,-.09,.31,.42+.05*(i%2),.07,key,true);
        const face=new THREE.PlaneGeometry(.31,.42+.05*(i%2));
        face.rotateY(Math.PI);
        part(door,prints.get(key+'-true'),face,x,y+.023+(.42+.05*(i%2))/2,-.126);
      }
      box(door,trim,1.63,.058,.035,-.98,y+.17,-.185,.009);
      for(const side of [-1.78,-.18]) box(door,trim,.035,.17,.18,side,y+.085,-.105);
    }
  }
  compartment(upper,split,height,4,0);
  compartment(lower,.15,split,3,3);
  for(let i=0;i<6;i++) box(upper,trim,.028,.086,.004,-.32+.048*i,height-split-.27,.191,.002);
  const bookMaterials = new Set([pages, ...prints.values()]);
  for(const [parent,batch] of batches) for(const [mat,geos] of batch) {
    const mesh=new THREE.Mesh(mergeGeometries(geos),mat);
    if (bookMaterials.has(mat)) mesh.userData.contentTarget = 'library';
    parent.add(mesh);
    for(const geometry of geos) geometry.dispose();
  }
  root.updateMatrixWorld(true);
  const doors=[lower,upper];
  const targets=[0,0];
  return {root, toggle(hit) {
    const index=hit.object.parent===body ? Number(hit.point.y>=split) : doors.indexOf(hit.object.parent);
    if(index<0) return;
    targets[index]=targets[index] ? 0 : Math.PI*.64;
  }, update(dt) {
    let moving=false;
    doors.forEach((door,i)=>{
      const delta=targets[i]-door.rotation.y;
      if (!delta) return;
      moving=true;
      door.rotation.y=Math.abs(delta)<.002 ? targets[i] : THREE.MathUtils.damp(door.rotation.y,targets[i],8,dt);
    });
    return moving;
  }};
}
