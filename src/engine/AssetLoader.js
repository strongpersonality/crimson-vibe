import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export class AssetLoader {
  constructor() {
    this.gltfLoader = new GLTFLoader();
    this.texLoader = new THREE.TextureLoader();
    this.modelCache = new Map();
  }

  async loadModelOrFallback(path, fallbackFactory) {
    if (this.modelCache.has(path)) {
      return this.modelCache.get(path).clone();
    }
    try {
      const gltf = await this.gltfLoader.loadAsync(path);
      const root = gltf.scene;
      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
      this.modelCache.set(path, root);
      return root.clone();
    } catch {
      return fallbackFactory();
    }
  }

  async loadGroundTexture(path) {
    try {
      const tex = await this.texLoader.loadAsync(path);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(24, 24);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    } catch {
      return this.createProceduralStoneTexture();
    }
  }

  createProceduralStoneTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#181c28';
    ctx.fillRect(0, 0, 256, 256);

    const tile = 64;
    for (let y = 0; y < 256; y += tile) {
      for (let x = 0; x < 256; x += tile) {
        const shade = 24 + Math.floor(Math.random() * 14);
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 14})`;
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      }
    }
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(26, 26);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
