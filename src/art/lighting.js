import * as THREE from 'three';

// The same window rig in desk units or in the walkable world's larger units.
export function lightFromWindow(scene, scale = 1) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x989898, 0.44));
  const key = new THREE.DirectionalLight(0xffffff, 3.05);
  key.position.set(-6.8, 6.1, 4.5).multiplyScalar(scale);
  key.target.position.set(0, 1.5 * scale, 0);
  scene.add(key, key.target);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {
    left: -7 * scale, right: 7 * scale, top: 6 * scale, bottom: -6 * scale,
    near: 0.1 * scale, far: 24 * scale,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.003 * scale;
  key.shadow.bias = -0.00012;
  key.shadow.intensity = 0.76;

  // Only the shadows of the off-camera window frame enter the composition.
  const frame = new THREE.Group();
  frame.position.copy(key.target.position).lerp(key.position, 0.84);
  frame.lookAt(key.target.position);
  frame.scale.setScalar(scale);
  const unlit = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  for (const [x, y, width, height] of [
    [-3.1, 0, 0.20, 14], [0.9, 0, 0.13, 14], [4.9, 0, 0.20, 14], [0, 0.85, 17, 0.16],
  ]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.045), unlit);
    rail.position.set(x, y, 0);
    rail.castShadow = true;
    frame.add(rail);
  }
  scene.add(frame);
}
