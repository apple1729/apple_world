import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { createRenderer } from './art/renderer.js';
import { lightFromWindow } from './art/lighting.js';
import { celPaint, inkModel } from './art/materials.js';
import { createNotebook } from './notebook.js';
import { createFridge } from './fridge.js';
import { InteractionManager } from './navigation/InteractionManager.js';
import { sceneBinding } from './navigation/sceneBindings.js';
import { renderEntries } from './content/Entries.js';
import { renderDiary } from './content/Diary.js';
import { CameraController } from './navigation/CameraController.js';
import { ContentRouter } from './navigation/ContentRouter.js';
import { ContentProvider } from './content/ContentProvider.js';
import { renderProjects } from './content/Projects.js';
import './content/projects.css';

async function showDesk() {
  const canvas = document.querySelector('canvas');
  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe6e6e6);
  scene.fog = new THREE.Fog(scene.background, 45, 140);
  lightFromWindow(scene);

  const camera = new THREE.PerspectiveCamera(37, 1, 0.03, 200);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  const loader = new GLTFLoader();
  const [model, exitSign] = await Promise.all(
    ['studio-desk', 'exit-sign'].map(name => loader.loadAsync(import.meta.env.BASE_URL + 'models/' + name + '.glb'))
  );
  model.scene.add(exitSign.scene);
  scene.add(model.scene);
  model.scene.getObjectByName('Mouse')?.removeFromParent();
  inkModel(model.scene);
  let hasNotebook = false;
  model.scene.traverse(node => { if (node.userData.contentTarget === 'thoughts') hasNotebook = true; });
  if (!hasNotebook) {
    const notebook = createNotebook();
    notebook.userData.contentTarget = 'thoughts';
    model.scene.add(notebook);
  }
  const fridge = createFridge();
  model.scene.add(fridge.root);
  const furniture = new THREE.Box3();
  let wall;
  let reflectionMap;
  model.scene.traverse(object => {
    if (!object.isMesh) return;
    const isWall = object.material.name === 'Paper wall';
    if (isWall) wall = object;
    else furniture.expandByObject(object);
    const glass = object.material.transmission > 0;
    if (glass) {
      if (!reflectionMap) {
        const studio = new RoomEnvironment();
        const generator = new THREE.PMREMGenerator(renderer);
        reflectionMap = generator.fromScene(studio, 0.015).texture;
        generator.dispose();
        studio.dispose();
      }
      object.material.envMap = reflectionMap;
      object.material.thickness = 0.014;
    }
    object.castShadow = !isWall && !glass && !object.material.transparent;
    object.receiveShadow = true;
  });
  const room = new THREE.Box3().setFromObject(wall);
  // Extend the same surface around its mounting plane, keeping the prints flush.
  wall.scale.x = 1000;
  wall.scale.y = 1000;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, 4000),
    celPaint('#dddddd'),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = room.min.y - 0.002;
  floor.receiveShadow = true;
  scene.add(floor);
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const bounds = furniture.getBoundingSphere(new THREE.Sphere());
  controls.minDistance = 0.4;
  controls.maxDistance = bounds.radius * 12;
  controls.minAzimuthAngle = THREE.MathUtils.degToRad(-60);
  controls.maxAzimuthAngle = THREE.MathUtils.degToRad(60);
  controls.minPolarAngle = THREE.MathUtils.degToRad(30);
  controls.maxPolarAngle = THREE.MathUtils.degToRad(88);
  const panLimits = furniture.clone();
  panLimits.min.z = room.max.z + 0.12;
  panLimits.min.y = room.min.y + 0.12;
  const correction = new THREE.Vector3();
  controls.addEventListener('change', () => {
    // Move the eye and pivot together when a pan reaches the wall or floor.
    correction.copy(controls.target).clamp(panLimits.min, panLimits.max).sub(controls.target);
    controls.target.add(correction);
    camera.position.add(correction);
  });
  function resize() {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  }
  function resetView() {
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
    const direction = new THREE.Vector3(0.26, 0.17, 1).normalize();
    const right = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
    const up = new THREE.Vector3().crossVectors(direction, right);
    const corner = new THREE.Vector3();
    let distance = 0;
    for (const x of [furniture.min.x, furniture.max.x]) {
      for (const y of [furniture.min.y, furniture.max.y]) {
        for (const z of [furniture.min.z, furniture.max.z]) {
          corner.set(x, y, z).sub(bounds.center);
          const span = Math.max(Math.abs(corner.dot(right)) / camera.aspect, Math.abs(corner.dot(up)));
          distance = Math.max(distance, corner.dot(direction) + span * 1.12 / Math.tan(halfFov));
        }
      }
    }
    controls.target.copy(bounds.center);
    camera.position.copy(direction).multiplyScalar(distance).add(bounds.center);
    controls.update();
  }
  resize();
  resetView();
  const view = new URLSearchParams(location.search).get('view');
  const focusParts = view === 'apple' ? ['Apple jar body', 'Apple jar lid', 'Curved apple stalk']
    : view === 'calendar' ? ['Blister foil sheet']
    : view === 'exit' ? ['Exit sign housing']
    : view === 'notebook' ? ['Notebook']
    : view === 'fridge' ? ['Fridge'] : [];
  if (focusParts.length) {
    const frame = new THREE.Box3();
    for (const name of focusParts) {
      const part = model.scene.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(name));
      if (part) frame.expandByObject(part);
    }
    if (!frame.isEmpty()) {
      const size = frame.getSize(new THREE.Vector3());
      frame.getCenter(controls.target);
      if (view === 'calendar') controls.target.z = frame.max.z + 0.2;
      const framingHeight = view === 'notebook' ? size.y + size.z : size.y;
      const halfHeight = Math.max(framingHeight, size.x / camera.aspect) * 0.59;
      const distance = halfHeight / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.position.set(0.04, view === 'apple' ? 0.20 : 0.04, 1);
      if (view === 'notebook') camera.position.set(.43,1.05,1);
      camera.position.normalize().multiplyScalar(distance + size.z / 2).add(controls.target);
      controls.update();
    }
  }
  window.addEventListener('resize', resize);
  const reset = document.querySelector('button');
  reset.disabled = false;
  reset.addEventListener('click', resetView);
  const cameraController = new CameraController(camera, controls);
  const interactions = new InteractionManager(canvas, camera, model.scene, () => controls.enabled);
  const provider = new ContentProvider(import.meta.env.VITE_CONTENT_API_BASE || '/api');
  const routes = {
    '/projects': {
      title: '项目与作品',
      label: '电脑 · 项目与作品',
      render: (main, signal) => renderProjects(main, provider, signal),
    },
    '/thoughts': {
      title: '个人思考',
      label: '绿色笔记本 · 个人思考',
      render: (main, signal) => renderEntries(main, provider, signal, 'thoughts'),
    },
    '/notes': {
      title: '学习笔记',
      label: '线索墙 · 学习笔记',
      render: (main, signal) => renderEntries(main, provider, signal, 'notes'),
    },
    '/library': {
      title: '资源库',
      label: '书籍 · 资源库',
      render: (main, signal) => renderEntries(main, provider, signal, 'library'),
    },
    '/diary': {
      title: '日记',
      label: '胶囊 · 日记',
      render: (main, signal) => renderDiary(main, provider, signal),
    },
  };
  const router = new ContentRouter(routes, cameraController, active => {
    interactions.clear();
    reset.disabled = !active;
  });
  for (const [path, route] of Object.entries(routes)) {
    const binding = sceneBinding(model.scene, path.slice(1));
    route.bounds = binding.bounds;
    interactions.register(binding.parts, {
      name: route.label, highlight: binding.highlight, activate: () => router.open(path),
    });
  }
  interactions.register([fridge.root], { name:'冰柜书架 · 开门后点书', activate:hit => fridge.toggle(hit) });
  canvas.addEventListener('keydown', event => {
    if (event.key === 'Enter' && controls.enabled) router.open('/projects');
  });
  router.sync();
  document.querySelector('[role=status]').textContent = matchMedia('(pointer: coarse)').matches
    ? '单指旋转 · 双指缩放 · 轻点物件探索' : '拖动旋转 · 滚轮缩放 · 右键平移 · 点击物件探索';
  let previousTime = performance.now();
  renderer.setAnimationLoop(time => {
    if (fridge.update(Math.min(.1,(time-previousTime)/1000))) renderer.shadowMap.needsUpdate=true;
    previousTime=time;
    if (controls.enabled) controls.update();
    cameraController.update(time);
    renderer.render(scene, camera);
  });
}
showDesk().catch(error => {
  document.querySelector('[role=status]').textContent = '无法显示模型：' + error.message;
});
