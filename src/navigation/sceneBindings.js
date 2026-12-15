import * as THREE from 'three';
import { hoverOutline } from './InteractionManager.js';

// New Blender exports can put contentTarget on a parent, and contentFocus on
// a child mesh. The original desk GLB predates these custom properties.
function legacyComputer(scene) {
  const parts = [];
  scene.traverse(node => {
    if (node.isMesh && /^(Display_bezel|Waveform_screen|Sky|Monitor_(foot|neck)|Keyboard_chassis|Space_bar|Key_\d+-\d+)$/.test(node.name)) {
      parts.push(node);
    }
  });
  const screen = scene.getObjectByName('Display_bezel');
  return { parts, focus: screen, outline: [screen, scene.getObjectByName('Keyboard_chassis')].filter(Boolean) };
}

export function sceneBinding(scene, key) {
  const tagged = [];
  scene.traverse(node => {
    if (node.userData.contentTarget === key) tagged.push(node);
  });
  const legacy = {
    notes: [/^(Evidence_|Clue_thread_|Tack_)/, 'Evidence_frame'],
    diary: [/^(Blister_|Cap_seam_|Capsule_|Figurine_|Hanging_eyelet|Heat_sealed_|Mounting_tack|Recess_|Window_glint_)/, 'Blister_foil_sheet'],
  };
  let fallback = null;
  if (!tagged.length && key === 'projects') fallback = legacyComputer(scene);
  if (!tagged.length && legacy[key]) {
    const [pattern, name] = legacy[key];
    const focus = scene.getObjectByName(name);
    const parts = [];
    scene.traverse(node => { if (pattern.test(node.name)) parts.push(node); });
    fallback = {parts, focus, outline:focus ? [focus] : []};
  }
  const parts = fallback?.parts ?? tagged;
  const meshes = [];
  let focus = fallback?.focus;
  for (const part of parts) {
    part.traverse(node => {
      if (node.userData.contentFocus) focus = node;
      if (node.isMesh) meshes.push(node);
    });
  }
  const bounds = new THREE.Box3();
  for (const obj of focus ? [focus] : parts) bounds.expandByObject(obj);
  return { parts, bounds, highlight: hoverOutline(fallback?.outline.length ? fallback.outline : meshes) };
}
