import * as THREE from 'three';

export class CameraController {
  constructor(camera, controls) {
    this.camera = camera;
    this.controls = controls;
  }
  focus(bounds, ready) {
    const { camera, controls } = this;
    this.saved = { eye:camera.position.clone(), pivot:controls.target.clone(), enabled:controls.enabled };
    controls.enabled = false;
    if (bounds.isEmpty()) { ready(); return; }
    // Consume residual orbit damping before starting a scripted camera move.
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = damping;
    const pivot = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const flat = size.z > size.y * 2;
    const distance = Math.max(flat ? size.z : size.y, size.x / camera.aspect) * .65 / Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    const offset = flat ? new THREE.Vector3(.3,1.2,1) : new THREE.Vector3(0,.04,1);
    const eye = pivot.clone().add(offset.normalize().multiplyScalar(distance + size.z / 2));
    this.flight = {pivot, eye, start:performance.now(), ready};
    this.update(this.flight.start);
  }
  update(time) {
    const flight = this.flight;
    if (!flight) return;
    const t = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : THREE.MathUtils.clamp((time-flight.start)/650,0,1);
    const eased = t*t*(3-2*t);
    this.camera.position.lerpVectors(this.saved.eye,flight.eye,eased);
    this.controls.target.lerpVectors(this.saved.pivot,flight.pivot,eased);
    this.camera.lookAt(this.controls.target);
    if (t === 1) { this.flight = null; flight.ready(); }
  }
  restore() {
    if (!this.saved) return;
    this.flight = null;
    this.camera.position.copy(this.saved.eye);
    this.controls.target.copy(this.saved.pivot);
    this.controls.enabled = this.saved.enabled;
    this.controls.update();
    this.saved = null;
  }
}
