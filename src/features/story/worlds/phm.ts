import * as T from "three";
import { platform, metal, glow, block, mesh, ring, pipe } from "./primitives";
import type { StoryWorld } from "./primitives";
export function phmWorld(): StoryWorld {
  const group = platform(0xae91ff),
    frame = metal(0x4e6383),
    chrome = metal(0xa0b9ce, 0.22),
    copper = metal(0xb58a61, 0.28);
  block(group, 19, 0.65, 7, metal(0x24344e), 0, 0.25, 0);
  for (const z of [-3.6, 3.6])
    block(group, 19, 0.05, 0.08, glow(0x8d8dfc, 1.7), 0, 0.58, z);
  for (const x of [-6, 6]) {
    block(group, 2.5, 1.5, 4, frame, x, 1.2, 0);
    for (const z of [-1.7, 1.7])
      mesh(
        group,
        new T.CylinderGeometry(0.18, 0.18, 0.25, 12),
        chrome,
        x,
        2,
        z,
      );
  }
  const rotor = new T.Group();
  rotor.position.y = 3.8;
  group.add(rotor);
  const shaft = mesh(rotor, new T.CylinderGeometry(0.45, 0.45, 17, 48), chrome);
  shaft.rotation.z = Math.PI / 2;
  for (let stage = 0; stage < 5; stage++) {
    const x = (stage - 2) * 2.35;
    const disk = mesh(
      rotor,
      new T.CylinderGeometry(1.1, 1.1, 0.24, 48),
      chrome,
      x,
    );
    disk.rotation.z = Math.PI / 2;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const blade = block(
        rotor,
        0.22,
        1.45,
        0.35,
        copper,
        x,
        Math.sin(a) * 1.7,
        Math.cos(a) * 1.7,
      );
      blade.rotation.x = -a + Math.PI / 2;
      blade.rotation.y = 0.24;
    }
  }
  const bearing = ring(group, 0.92, glow(0xffa052, 1.8), 5.8, 3.8, 0, 0.25);
  bearing.rotation.set(0, Math.PI / 2, 0);
  const shells: T.Mesh[] = [];
  const shellMaterial = new T.MeshPhysicalMaterial({
    color: 0x6388b9,
    metalness: 0.55,
    roughness: 0.22,
    transparent: true,
    opacity: 0.32,
    side: T.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 3; i++) {
    const shell = mesh(
      group,
      new T.CylinderGeometry(2.8, 2.8, 3.2, 64, 1, true, 0, Math.PI * 1.4),
      shellMaterial,
      (i - 1) * 3.8,
      3.8,
      0,
    );
    shell.rotation.z = Math.PI / 2;
    shell.rotation.y = 0.35;
    shells.push(shell);
    for (const dx of [-1.65, 1.65]) {
      const collar = ring(
        group,
        2.82,
        chrome,
        (i - 1) * 3.8 + dx,
        3.8,
        0,
        0.06,
      );
      collar.rotation.set(0, Math.PI / 2, 0);
    }
  }
  for (const x of [-8.6, 8.6]) {
    const end = ring(group, 1.3, chrome, x, 3.8, 0, 0.2);
    end.rotation.set(0, Math.PI / 2, 0);
  }
  for (const z of [-2.5, 2.5])
    pipe(
      group,
      [
        new T.Vector3(-7, 1, z),
        new T.Vector3(-8, 2, z),
        new T.Vector3(-8, 5, z),
        new T.Vector3(-5, 6.8, z),
      ],
      0.14,
      frame,
    );
  const scan = ring(group, 3.1, glow(0xb09cff, 2.5), 0, 3.8, 0, 0.035);
  scan.rotation.set(0, Math.PI / 2, 0);
  const orbit = ring(group, 11.2, glow(0x615db6, 0.7), 0, 0.08, 0, 0.02);
  const signalGeometry = new T.BufferGeometry(),
    signalData = new Float32Array(150 * 3);
  signalGeometry.setAttribute("position", new T.BufferAttribute(signalData, 3));
  const signal = new T.Line(
    signalGeometry,
    new T.LineBasicMaterial({
      color: 0xc7afff,
      transparent: true,
      opacity: 0.85,
    }),
  );
  group.add(signal);
  const tools = new T.Group();
  group.add(tools);
  const spare = ring(tools, 0.92, glow(0x79ffd1, 1.4), 7, 2.5, 5, 0.25);
  spare.rotation.set(0, Math.PI / 2, 0);
  block(tools, 3, 0.25, 3, frame, 7, 1.2, 5);
  return {
    group,
    focus: new T.Vector3(0, 3, 0),
    anchors: [
      {
        id: "drive",
        label: "GT-07 / ROTOR",
        position: new T.Vector3(-3, 7, 0),
      },
      {
        id: "bearing",
        label: "BR-02 / BEARING",
        position: new T.Vector3(5.8, 5.4, 0),
      },
      {
        id: "maintenance",
        label: "MAINTENANCE BAY",
        position: new T.Vector3(7, 3.8, 5),
      },
    ],
    update(s) {
      const active = s.phase === "handling",
        repair = active ? Math.sin(Math.PI * s.progress) : 0;
      if (!active)
        rotor.rotation.x +=
          s.delta * (s.phase === "closed" || s.phase === "verify" ? 1.5 : 2.4);
      rotor.position.z =
        !active && s.severity > 0.5
          ? Math.sin(s.time * 38) * s.severity * 0.06
          : 0;
      shells.forEach((shell, i) => {
        shell.position.y = T.MathUtils.damp(
          shell.position.y,
          3.8 + repair * 3,
          4,
          s.delta,
        );
        shell.position.x = T.MathUtils.damp(
          shell.position.x,
          (i - 1) * (3.8 + repair * 3),
          4,
          s.delta,
        );
      });
      const mat = bearing.material as T.MeshStandardMaterial;
      mat.color.set(s.severity > 0.4 ? 0xff9758 : 0x73ead1);
      mat.emissive.copy(mat.color);
      mat.emissiveIntensity = s.severity > 0.4 ? 2 + Math.sin(s.time * 6) : 0.8;
      bearing.position.z = T.MathUtils.damp(
        bearing.position.z,
        repair * 3,
        4,
        s.delta,
      );
      scan.position.x = Math.sin(s.time * 0.4) * 8;
      tools.visible = active || s.phase === "verify";
      orbit.rotation.z = s.time * 0.06;
      for (let i = 0; i < 150; i++) {
        signalData[i * 3] = -10 + (i / 149) * 20;
        signalData[i * 3 + 1] =
          0.6 +
          Math.sin(i * 0.55 + s.time * 9) *
            (0.2 + s.severity * 0.85) *
            Math.sin(i * 0.07 + s.time);
        signalData[i * 3 + 2] = 7;
      }
      signalGeometry.attributes.position.needsUpdate = true;
    },
  };
}
