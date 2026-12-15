import * as THREE from 'three';

const ramp = new THREE.DataTexture(new Uint8Array([30, 30, 125, 125, 248, 248]), 6, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

const red = new THREE.Color('#882332');
const luminance = new THREE.Vector3(0.2126, 0.7152, 0.0722);
function pigment(input) {
  if (input.r > 3 * Math.max(input.b, input.g, 0.01)) return red.clone();
  const gray = input.r * luminance.x + input.g * luminance.y + input.b * luminance.z;
  return new THREE.Color().setScalar(Math.max(0.009, Math.min(0.9, gray)));
}

export function celPaint(color) {
  return new THREE.MeshToonMaterial({ color: pigment(new THREE.Color(color)), gradientMap: ramp });
}

export function inkModel(root) {
  const shared = new Map();
  function convert(source) {
    if (!source.isMeshStandardMaterial || source.transparent || source.transmission > 0) return source;
    if (shared.has(source)) return shared.get(source);
    const paint = celPaint(source.color);
    paint.name = source.name;
    paint.map = source.map;
    paint.normalMap = source.normalMap;
    paint.normalScale.copy(source.normalScale);
    paint.side = source.side;
    paint.vertexColors = source.vertexColors;
    paint.alphaTest = source.alphaTest;
    // Retain all detail in the embedded evidence prints and screen illustration.
    if (paint.map) {
      paint.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          vec3 rgb = diffuseColor.rgb;
          float gray = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
          float accent = smoothstep(0.035, 0.22, rgb.r - max(rgb.g, rgb.b));
          diffuseColor.rgb = mix(vec3(gray), vec3(0.25, 0.016, 0.030), accent);
        `);
      };
    }
    shared.set(source, paint);
    return paint;
  }
  root.traverse(object => {
    if (!object.isMesh) return;
    object.material = Array.isArray(object.material) ? object.material.map(convert) : convert(object.material);
  });
}
