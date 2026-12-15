import * as THREE from 'three';

export class InteractionManager {
  constructor(canvas, camera, root, enabled) {
    this.targets = new Map();
    const ray = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const tooltip = document.querySelector('#object-name');
    const pick = event => {
      const rect = canvas.getBoundingClientRect();
      pointer.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObject(root, true)[0];
      for (let node = hit?.object; node; node = node.parent) {
        if (this.targets.has(node)) return { hit, target: this.targets.get(node) };
      }
    };
    let hovered;
    const hover = (target, event) => {
      if (hovered !== target) {
        hovered?.highlight?.(false);
        target?.highlight?.(true);
        hovered = target;
      }
      tooltip.hidden = !target;
      canvas.style.cursor = target ? 'pointer' : '';
      if (!target) return;
      tooltip.textContent = target.name;
      tooltip.style.left = Math.min(event.clientX + 14, innerWidth - tooltip.offsetWidth - 8) + 'px';
      tooltip.style.top = Math.max(8, event.clientY - 38) + 'px';
    };
    const down = new Set();
    let tap;
    this.clear = () => { hover(null); tap = null; down.clear(); };
    canvas.addEventListener('pointerdown', event => {
      if (!enabled()) return;
      down.add(event.pointerId);
      hover(null);
      tap = down.size === 1 && event.button === 0 ? event : null;
    });
    canvas.addEventListener('pointermove', event => {
      if (tap && Math.hypot(event.clientX-tap.clientX, event.clientY-tap.clientY) > 5) tap = null;
      if (enabled() && !down.size && event.pointerType !== 'touch') hover(pick(event)?.target, event);
    });
    canvas.addEventListener('pointerleave', () => hover(null));
    canvas.addEventListener('pointercancel', event => { down.delete(event.pointerId); tap = null; });
    canvas.addEventListener('pointerup', event => {
      down.delete(event.pointerId);
      if (!enabled() || tap?.pointerId !== event.pointerId) return;
      tap = null;
      const match = pick(event);
      if (match) { hover(null); match.target.activate(match.hit); }
    });
    canvas.addEventListener('wheel', () => hover(null), {passive:true});
  }
  register(parts, target) {
    for (const part of parts) this.targets.set(part, target);
  }
}

export function hoverOutline(parts) {
  const material = new THREE.LineBasicMaterial({color:0xba616e, transparent:true, opacity:.85});
  const edges = parts.map(part => {
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(part.geometry, 32), material);
    lines.visible = false;
    lines.raycast = () => {};
    part.add(lines);
    return lines;
  });
  return visible => edges.forEach(edge => { edge.visible = visible; });
}
