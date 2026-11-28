// Orbitable 3D view of the built parts. Parses the library's own STL output, so it shows exactly what gets printed.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';

export function createView(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(devicePixelRatio);
  el.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x666666, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(1, -2, 3);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 5000);
  camera.up.set(0, 0, 1); // meshes are z-up (z = print height)
  const controls = new OrbitControls(camera, renderer.domElement);
  const group = new THREE.Group();
  scene.add(group);
  const loader = new STLLoader();

  const resize = () => {
    const w = el.clientWidth, h = el.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(el);
  renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });

  return {
    /** @param parts {{ data: Uint8Array, color: string }[]} */
    show(parts) {
      for (const m of group.children) { m.geometry.dispose(); m.material.dispose(); }
      group.clear();
      for (const p of parts) {
        const geometry = loader.parse(p.data.buffer.slice(p.data.byteOffset, p.data.byteOffset + p.data.byteLength));
        group.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.6 })));
      }
      const box = new THREE.Box3().setFromObject(group);
      const center = box.getCenter(new THREE.Vector3());
      const r = box.getSize(new THREE.Vector3()).length() || 1;
      controls.target.copy(center);
      camera.position.copy(center).add(new THREE.Vector3(0, -0.9 * r, 0.9 * r));
      resize();
    },
  };
}
