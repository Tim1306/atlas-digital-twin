import * as THREE from "three";
import { box } from "./assets";

/** 入口、警戒水尺和泵管路使用同一局部坐标，水位为演示标高。 */
export function createFloodSite() {
  const group = new THREE.Group();
  const labels: THREE.SpriteMaterial[] = [];
  group.add(box(4.8, 0.12, 7, 0x304959, 11, 0.05));
  for (const z of [-3.5, 3.5])
    group.add(box(4.8, 0.8, 0.2, 0xa6b5b7, 11, 0.4, z));
  group.add(box(0.2, 2.2, 7, 0x759093, 8.6, 1.1));
  const ramp = box(3.2, 0.12, 5.8, 0x526878, 10.5, 0.3);
  ramp.rotation.z = 0.12;
  group.add(ramp);
  const warning = box(4.6, 0.035, 0.16, 0xf2ba55, 11, 0.85, 2.8);
  group.add(warning);
  const ruler = box(0.16, 2.4, 0.16, 0xe2e9e3, 13, 1.2, 2.8);
  group.add(ruler);
  for (let n = 0; n <= 7; n++)
    group.add(
      box(
        n === 4 ? 0.6 : 0.35,
        0.035,
        0.2,
        n === 4 ? 0xffa744 : 0x223c49,
        13,
        n * 0.22,
        2.8,
      ),
    );
  group.add(box(2.8, 0.18, 0.18, 0x6ac9bc, 12.8, 0.38, -1.3));
  const arrows: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.45, 3),
      new THREE.MeshBasicMaterial({ color: 0x77f1da }),
    );
    arrow.rotation.z = -Math.PI / 2;
    arrow.position.set(11.5 + i * 0.7, 0.65, -1.3);
    group.add(arrow);
    arrows.push(arrow);
  }
  function label(text: string, x: number, y: number, z: number) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 96;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#132c39";
    context.fillRect(0, 0, 512, 96);
    context.strokeStyle = "#79bfb8";
    context.strokeRect(2, 2, 508, 92);
    context.font = "32px sans-serif";
    context.textAlign = "center";
    context.fillStyle = "#e4f2ed";
    context.fillText(text, 256, 60);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texture, depthTest: false }),
    );
    labels.push(sprite.material);
    sprite.position.set(x, y, z);
    sprite.scale.set(2.8, 0.53, 1);
    group.add(sprite);
  }
  label("01 / WL-01", 10.5, 3.2, 1.6);
  label("P-01 →", 12, 2, -2);
  label("4.0 m", 13, 1.4, 3.6);
  return {
    group,
    dispose() {
      labels.forEach((material) => {
        material.map?.dispose();
        material.dispose();
      });
    },
    update(time: number, level: number, draining: boolean) {
      warning.material.color.set(level > 4 ? 0xf3a04b : 0x72ccab);
      arrows.forEach((arrow, i) => {
        arrow.visible = draining;
        arrow.position.x = 11.2 + ((time * 1.3 + i * 0.7) % 2.8);
      });
    },
  };
}
