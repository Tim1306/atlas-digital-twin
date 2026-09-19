import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { disposeThreeScene } from "./threeResources";
import { createCleanupStack } from "./cleanup";

describe("渲染资源释放", () => {
  it("共享资源只释放一次，并释放 Shader 纹理与实例化缓冲", () => {
    const scene = new THREE.Scene();
    const geometry = new THREE.BoxGeometry();
    const texture = new THREE.Texture();
    const material = new THREE.ShaderMaterial({
      uniforms: { map: { value: texture }, maps: { value: [texture] } },
    });
    const instanced = new THREE.InstancedMesh(geometry, material, 2);
    scene.add(instanced, new THREE.Mesh(geometry, material));
    scene.environment = texture;
    const spies = [geometry, material, texture, instanced].map((resource) =>
      vi.spyOn(resource, "dispose"),
    );
    disposeThreeScene(scene);
    spies.forEach((spy) => expect(spy).toHaveBeenCalledOnce());
    expect(scene.children).toHaveLength(0);
    expect(scene.environment).toBeNull();
    disposeThreeScene(scene);
    spies.forEach((spy) => expect(spy).toHaveBeenCalledOnce());
  });
  it("释放顺序与创建顺序相反，异常不阻断后续释放且不会重复释放", () => {
    const cleanup = createCleanupStack();
    const order: number[] = [];
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      cleanup.add(() => {
        order.push(1);
      });
      cleanup.add(() => {
        order.push(2);
        throw new Error("测试释放失败");
      });
      cleanup.add(() => {
        order.push(3);
      });
      cleanup.dispose();
      cleanup.dispose();
      expect(order).toEqual([3, 2, 1]);
      expect(log).toHaveBeenCalledOnce();
    } finally {
      log.mockRestore();
    }
  });
});
