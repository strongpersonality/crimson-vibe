import * as THREE from 'three';
import { CHARACTERS } from '../data/characters.js';
import { WEAPONS } from '../data/weapons.js';
import { PASSIVES } from '../data/passives.js';
import { ENEMIES } from '../data/enemies.js';
import { MAP_CONFIG } from '../data/mapConfig.js';
import { AssetLoader } from '../engine/AssetLoader.js';
import { TouchJoystick } from '../engine/TouchJoystick.js';

class SurvivorGame {
  constructor() {
    this.loader = new AssetLoader();
    this.joystick = new TouchJoystick();
    this.selectedCharId = CHARACTERS[0].id;
    this.running = false;
    this.paused = false;
    this.sessionId = 0;

    this.enemies = [];
    this.projectiles = [];
    this.gems = [];
    this.chests = [];
    this.orbitMeshes = [];
    this.fxList = [];
    this.pillars = [];

    this.initScene();
    this.initMenu();
    this.animate();
  }

  initScene() {
    const container = document.getElementById('game-container');
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(MAP_CONFIG.fogColor);
    this.scene.fog = new THREE.Fog(MAP_CONFIG.fogColor, MAP_CONFIG.fogNear, MAP_CONFIG.fogFar);

    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.5, 120);
    this.camera.position.set(0, 20, 16);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    const hemi = new THREE.HemisphereLight(0x64748b, 0x0f172a, 0.85);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xcbd5e1, 1.3);
    dir.position.set(16, 28, 14);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    const d = 28;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    this.scene.add(dir);
    this.scene.add(dir.target);
    this.dirLight = dir;

    this.playerLight = new THREE.PointLight(0xffb74d, 2.2, 18);
    this.playerLight.position.set(0, 3, 0);
    this.scene.add(this.playerLight);

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    this.buildMap();
  }

  async buildMap() {
    const groundTex = await this.loader.loadGroundTexture(MAP_CONFIG.groundTexture);
    const groundGeo = new THREE.PlaneGeometry(MAP_CONFIG.size, MAP_CONFIG.size);
    const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.88, metalness: 0.1 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const half = MAP_CONFIG.size / 2;
    const borderMat = new THREE.MeshStandardMaterial({ color: 0x262b3d, roughness: 0.9 });
    [
      [MAP_CONFIG.size, 3, 2, 0, 1.5, -half],
      [MAP_CONFIG.size, 3, 2, 0, 1.5, half],
      [2, 3, MAP_CONFIG.size, -half, 1.5, 0],
      [2, 3, MAP_CONFIG.size, half, 1.5, 0]
    ].forEach(([w, h, d, x, y, z]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), borderMat);
      m.position.set(x, y, z);
      this.scene.add(m);
    });

    for (let i = 0; i < MAP_CONFIG.pillarCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 10 + Math.random() * (half - 14);
      const px = Math.cos(angle) * dist;
      const pz = Math.sin(angle) * dist;

      const pillar = await this.loader.loadModelOrFallback(MAP_CONFIG.pillarModel, () => {
        const g = new THREE.Group();
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.75, 0.95, 4.4, 8),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
        );
        col.position.y = 2.2;
        col.castShadow = true;
        col.receiveShadow = true;
        g.add(col);

        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.45),
          new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.8 })
        );
        crystal.position.y = 4.9;
        g.add(crystal);
        return g;
      });
      pillar.position.set(px, 0, pz);
      this.scene.add(pillar);
      this.pillars.push({ x: px, z: pz, radius: 1.0 });
    }
  }

  initMenu() {
    const grid = document.getElementById('character-cards');
    grid.innerHTML = '';
    CHARACTERS.forEach((char) => {
      const card = document.createElement('div');
      card.className = `char-card ${char.id === this.selectedCharId ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="char-icon">${char.icon}</div>
        <div class="char-name">${char.name}</div>
        <div class="char-desc">${char.description}</div>
      `;
      card.onclick = () => {
        this.selectedCharId = char.id;
        document.querySelectorAll('.char-card').forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
      };
      grid.appendChild(card);
    });

    document.getElementById('start-btn').onclick = () => this.startGame();
    document.getElementById('restart-btn').onclick = () => {
      document.getElementById('gameover-modal').classList.add('hidden');
      document.getElementById('menu-screen').classList.remove('hidden');
    };
  }

  async startGame() {
    this.sessionId++;
    const sid = this.sessionId;
    [...this.enemies, ...this.projectiles, ...this.gems, ...this.chests, ...this.orbitMeshes, ...this.fxList]
      .forEach((obj) => this.scene.remove(obj.mesh || obj));
    this.enemies = [];
    this.projectiles = [];
    this.gems = [];
    this.chests = [];
    this.orbitMeshes = [];
    this.fxList = [];
    if (this.playerMesh) this.scene.remove(this.playerMesh);
    if (this.auraMesh) this.scene.remove(this.auraMesh);

    const charCfg = CHARACTERS.find((c) => c.id === this.selectedCharId);
    this.player = {
      x: 0, z: 0,
      hp: charCfg.stats.maxHp, maxHp: charCfg.stats.maxHp, baseMaxHp: charCfg.stats.maxHp,
      speed: charCfg.stats.speed, armor: charCfg.stats.armor,
      might: charCfg.stats.might, cooldownMult: charCfg.stats.cooldownMult,
      level: 1, xp: 0, xpNext: 10, kills: 0, gold: 0,
      weapons: { [charCfg.startWeapon]: { level: 1, evolved: false, timer: 0 } },
      passives: {}
    };

    const mesh = await this.loader.loadModelOrFallback(charCfg.model, () => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.45, 0.9, 6, 12),
        new THREE.MeshStandardMaterial({ color: charCfg.color, roughness: 0.45 })
      );
      body.position.y = 0.9;
      body.castShadow = true;
      g.add(body);
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.22, 0.35),
        new THREE.MeshStandardMaterial({ color: charCfg.accentColor, emissive: charCfg.accentColor, emissiveIntensity: 0.9 })
      );
      visor.position.set(0, 1.35, 0.32);
      g.add(visor);
      return g;
    });
    if (sid !== this.sessionId) return;
    this.playerMesh = mesh;
    this.scene.add(this.playerMesh);

    this.auraMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.0, 40),
      new THREE.MeshBasicMaterial({ color: 0x60a5fa, side: THREE.DoubleSide, transparent: true, opacity: 0.35 })
    );
    this.auraMesh.rotation.x = -Math.PI / 2;
    this.auraMesh.position.y = 0.08;
    this.auraMesh.visible = false;
    this.scene.add(this.auraMesh);

    this.elapsed = 0;
    this.spawnTimer = 0;
    this.eliteTimer = 28;
    this.orbitAngle = 0;
    this.lastTime = performance.now();
    this.running = true;
    this.paused = false;

    document.getElementById('menu-screen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    this.syncOrbitVisuals();
    this.updateHUD();
  }

  getStat(key) {
    const p = this.player;
    if (key === 'might') return p.might + (p.passives.spell_tome || 0) * 0.15;
    if (key === 'speed') return p.speed * (1 + (p.passives.swift_boots || 0) * 0.1);
    if (key === 'cooldown') return Math.max(0.45, p.cooldownMult * (1 - (p.passives.crown_ring || 0) * 0.1));
    if (key === 'magnet') return 2.8 * (1 + (p.passives.magnet_orb || 0) * 0.45);
    return 1;
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const now = performance.now();
    const dt = Math.min((now - (this.lastTime || now)) / 1000, 0.05);
    this.lastTime = now;
    if (this.running && !this.paused) this.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  update(dt) {
    this.elapsed += dt;
    if (this.player.passives.heart_stone) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.passives.heart_stone * 0.6 * dt);
    }

    const inp = this.joystick.getInput();
    const moveSpeed = this.getStat('speed');
    if (inp.x !== 0 || inp.y !== 0) {
      this.player.x += inp.x * moveSpeed * dt;
      this.player.z += inp.y * moveSpeed * dt;
      this.playerMesh.rotation.y = Math.atan2(inp.x, inp.y);
    }

    const limit = MAP_CONFIG.size / 2 - 2;
    this.player.x = Math.max(-limit, Math.min(limit, this.player.x));
    this.player.z = Math.max(-limit, Math.min(limit, this.player.z));
    for (const pil of this.pillars) {
      const dx = this.player.x - pil.x;
      const dz = this.player.z - pil.z;
      const dist = Math.hypot(dx, dz);
      const minD = pil.radius + 0.5;
      if (dist < minD && dist > 0.001) {
        this.player.x = pil.x + (dx / dist) * minD;
        this.player.z = pil.z + (dz / dist) * minD;
      }
    }

    this.playerMesh.position.set(this.player.x, 0, this.player.z);
    this.playerLight.position.set(this.player.x, 3.2, this.player.z);
    this.dirLight.position.set(this.player.x + 14, 28, this.player.z + 12);
    this.dirLight.target.position.copy(this.playerMesh.position);

    this.camera.position.lerp(new THREE.Vector3(this.player.x, 19.5, this.player.z + 15.5), 0.12);
    this.camera.lookAt(this.player.x, 0.5, this.player.z);

    this.updateSpawner(dt);
    this.updateWeapons(dt);
    this.updateProjectiles(dt);
    this.updateEnemies(dt);
    this.updateGemsAndChests(dt);
    this.updateFX(dt);
    this.updateHUD();
  }

  updateSpawner(dt) {
    const minutes = this.elapsed / 60;
    const spawnInterval = Math.max(0.22, 1.0 - minutes * 0.25);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < 110) {
      this.spawnTimer = spawnInterval;
      let type = 'imp';
      const r = Math.random();
      if (minutes > 1.2 && r < 0.25) type = 'golem';
      else if (minutes > 0.4 && r < 0.55) type = 'skeleton';
      this.spawnEnemy(type);
    }

    this.eliteTimer -= dt;
    if (this.eliteTimer <= 0) {
      this.eliteTimer = 32;
      this.spawnEnemy('elite_warden');
    }
  }

  async spawnEnemy(typeId) {
    const sid = this.sessionId;
    const cfg = ENEMIES[typeId];
    const angle = Math.random() * Math.PI * 2;
    const dist = 19 + Math.random() * 6;
    const ex = this.player.x + Math.cos(angle) * dist;
    const ez = this.player.z + Math.sin(angle) * dist;

    const mesh = await this.loader.loadModelOrFallback(cfg.model, () => {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: cfg.color,
        emissive: cfg.dropsChest ? 0xb45309 : 0x000000,
        emissiveIntensity: cfg.dropsChest ? 0.8 : 0,
        roughness: 0.6
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 0.9), mat);
      body.position.y = 0.7;
      body.castShadow = true;
      g.add(body);
      if (cfg.dropsChest) {
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.9, 0.08, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0xfacc15 })
        );
        halo.rotation.x = Math.PI / 2;
        halo.position.y = 0.1;
        g.add(halo);
      }
      return g;
    });
    if (sid !== this.sessionId) return;
    mesh.scale.setScalar(cfg.scale);
    mesh.position.set(ex, 0, ez);
    this.scene.add(mesh);

    const scaleHp = 1 + (this.elapsed / 60) * 0.35;
    this.enemies.push({
      cfg, mesh, x: ex, z: ez,
      hp: cfg.hp * scaleHp, maxHp: cfg.hp * scaleHp,
      flash: 0, orbitHitCd: 0
    });
  }

  updateWeapons(dt) {
    const might = this.getStat('might');
    const cdMult = this.getStat('cooldown');

    const aura = this.player.weapons.holy_aura;
    if (aura) {
      const w = WEAPONS.holy_aura;
      const lvl = aura.level - 1;
      const radius = (w.base.radius + lvl * w.perLevel.radius) * (aura.evolved ? 1.45 : 1);
      const cd = Math.max(0.25, (w.base.cooldown + lvl * w.perLevel.cooldown) * cdMult * (aura.evolved ? 0.65 : 1));
      const dmg = (w.base.damage + lvl * w.perLevel.damage) * might * (aura.evolved ? 1.9 : 1);

      this.auraMesh.visible = true;
      this.auraMesh.position.set(this.player.x, 0.08, this.player.z);
      this.auraMesh.scale.setScalar(radius);
      this.auraMesh.material.color.setHex(aura.evolved ? w.evolvedColor : w.color);

      aura.timer -= dt;
      if (aura.timer <= 0) {
        aura.timer = cd;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const en = this.enemies[i];
          const dist = Math.hypot(en.x - this.player.x, en.z - this.player.z);
          if (dist <= radius + 0.5) {
            if (dist > 0.01) {
              en.x += ((en.x - this.player.x) / dist) * 0.45;
              en.z += ((en.z - this.player.z) / dist) * 0.45;
            }
            this.damageEnemy(en, dmg, aura.evolved ? '#fde047' : '#93c5fd');
          }
        }
      }
    }

    const bolt = this.player.weapons.firebolt;
    if (bolt) {
      const w = WEAPONS.firebolt;
      const lvl = bolt.level - 1;
      const cd = Math.max(0.3, (w.base.cooldown + lvl * w.perLevel.cooldown) * cdMult * (bolt.evolved ? 0.55 : 1));
      bolt.timer -= dt;
      if (bolt.timer <= 0 && this.enemies.length > 0) {
        bolt.timer = cd;
        const count = (bolt.evolved ? 3 : 1 + Math.floor(lvl / 2));
        const dmg = (w.base.damage + lvl * w.perLevel.damage) * might * (bolt.evolved ? 1.65 : 1);
        const expR = (w.base.explosionRadius + lvl * w.perLevel.explosionRadius) * (bolt.evolved ? 1.4 : 1);

        const sorted = [...this.enemies].sort(
          (a, b) => Math.hypot(a.x - this.player.x, a.z - this.player.z) - Math.hypot(b.x - this.player.x, b.z - this.player.z)
        );
        for (let i = 0; i < count; i++) {
          const target = sorted[i % sorted.length];
          const angle = Math.atan2(target.z - this.player.z, target.x - this.player.x) + (i > 0 ? (Math.random() - 0.5) * 0.3 : 0);
          const mesh = new THREE.Mesh(
            new THREE.SphereGeometry(bolt.evolved ? 0.42 : 0.28, 8, 8),
            new THREE.MeshBasicMaterial({ color: bolt.evolved ? w.evolvedColor : w.color })
          );
          mesh.position.set(this.player.x, 1.0, this.player.z);
          this.scene.add(mesh);
          this.projectiles.push({
            mesh, x: this.player.x, z: this.player.z,
            vx: Math.cos(angle) * w.base.speed, vz: Math.sin(angle) * w.base.speed,
            dmg, expR, pierce: bolt.evolved ? 2 : 0, life: 2.0,
            color: bolt.evolved ? w.evolvedColor : w.color
          });
        }
      }
    }

    const orbit = this.player.weapons.orbit_blades;
    if (orbit) {
      const w = WEAPONS.orbit_blades;
      const lvl = orbit.level - 1;
      const rotSpeed = (w.base.rotSpeed + lvl * w.perLevel.rotSpeed) * (1 + (this.player.passives.swift_boots || 0) * 0.15) * (orbit.evolved ? 1.5 : 1);
      const radius = w.base.radius + (orbit.evolved ? 0.9 : 0);
      const dmg = (w.base.damage + lvl * w.perLevel.damage) * might * (orbit.evolved ? 1.85 : 1);

      this.orbitAngle += rotSpeed * dt;
      this.orbitMeshes.forEach((om, idx) => {
        const a = this.orbitAngle + (idx / this.orbitMeshes.length) * Math.PI * 2;
        const bx = this.player.x + Math.cos(a) * radius;
        const bz = this.player.z + Math.sin(a) * radius;
        om.position.set(bx, 1.0, bz);
        om.rotation.y = -a;

        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const en = this.enemies[i];
          if (en.orbitHitCd <= 0 && Math.hypot(en.x - bx, en.z - bz) < 1.15) {
            en.orbitHitCd = 0.35;
            this.damageEnemy(en, dmg, orbit.evolved ? '#fb7185' : '#e879f9');
          }
        }
      });
    }

    const strike = this.player.weapons.lightning_arc;
    if (strike) {
      const w = WEAPONS.lightning_arc;
      const lvl = strike.level - 1;
      const cd = Math.max(0.45, (w.base.cooldown + lvl * w.perLevel.cooldown) * cdMult * (strike.evolved ? 0.65 : 1));
      strike.timer -= dt;
      if (strike.timer <= 0 && this.enemies.length > 0) {
        strike.timer = cd;
        const near = this.enemies.filter((e) => Math.hypot(e.x - this.player.x, e.z - this.player.z) < 14);
        const count = Math.min(near.length, w.base.count + lvl + (strike.evolved ? 2 : 0));
        const dmg = (w.base.damage + lvl * w.perLevel.damage) * might * (strike.evolved ? 1.7 : 1);

        for (let i = 0; i < count; i++) {
          const target = near[Math.floor(Math.random() * near.length)];
          const aoe = strike.evolved ? 2.8 : 1.7;
          this.spawnFXRing(target.x, target.z, aoe, strike.evolved ? w.evolvedColor : w.color);
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const en = this.enemies[j];
            if (Math.hypot(en.x - target.x, en.z - target.z) <= aoe) {
              this.damageEnemy(en, dmg, '#38bdf8');
            }
          }
        }
      }
    }
  }

  syncOrbitVisuals() {
    this.orbitMeshes.forEach((m) => this.scene.remove(m));
    this.orbitMeshes = [];
    const orbit = this.player.weapons.orbit_blades;
    if (!orbit) return;
    const count = WEAPONS.orbit_blades.base.count + (orbit.level - 1) + (orbit.evolved ? 2 : 0);
    const color = orbit.evolved ? WEAPONS.orbit_blades.evolvedColor : WEAPONS.orbit_blades.color;
    for (let i = 0; i < count; i++) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(orbit.evolved ? 1.2 : 0.75, 0.14, 0.3),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1 })
      );
      this.scene.add(blade);
      this.orbitMeshes.push(blade);
    }
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.life -= dt;
      p.mesh.position.set(p.x, 1.0, p.z);

      let hit = false;
      for (const en of this.enemies) {
        if (Math.hypot(en.x - p.x, en.z - p.z) < 0.95 * en.cfg.scale) {
          hit = true;
          this.spawnFXRing(p.x, p.z, p.expR, p.color);
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e2 = this.enemies[j];
            if (Math.hypot(e2.x - p.x, e2.z - p.z) <= p.expR) {
              this.damageEnemy(e2, p.dmg, '#fb923c');
            }
          }
          break;
        }
      }

      if ((hit && p.pierce <= 0) || p.life <= 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      } else if (hit) {
        p.pierce--;
      }
    }
  }

  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const en = this.enemies[i];
      if (en.orbitHitCd > 0) en.orbitHitCd -= dt;
      const dx = this.player.x - en.x;
      const dz = this.player.z - en.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.01) {
        en.x += (dx / dist) * en.cfg.speed * dt;
        en.z += (dz / dist) * en.cfg.speed * dt;
        en.mesh.rotation.y = Math.atan2(dx, dz);
      }
      en.mesh.position.set(en.x, 0, en.z);

      if (en.flash > 0) {
        en.flash -= dt;
        en.mesh.scale.setScalar(en.cfg.scale * 1.12);
      } else {
        en.mesh.scale.setScalar(en.cfg.scale);
      }

      if (dist < 0.85 * en.cfg.scale) {
        const taken = Math.max(1, en.cfg.damage - this.player.armor) * dt * 2.2;
        this.player.hp -= taken;
        if (this.player.hp <= 0) {
          this.gameOver();
          return;
        }
      }
    }
  }

  damageEnemy(en, amount, color = '#ffffff') {
    en.hp -= amount;
    en.flash = 0.08;
    this.showDamagePopup(en.x, en.z, Math.round(amount), color);

    if (en.hp <= 0) {
      const idx = this.enemies.indexOf(en);
      if (idx !== -1) {
        this.enemies.splice(idx, 1);
        this.scene.remove(en.mesh);
        this.player.kills++;
        this.spawnGem(en.x, en.z, en.cfg.xp);
        if (en.cfg.dropsChest) this.spawnChest(en.x, en.z);
      }
    }
  }

  spawnGem(x, z, value) {
    const color = value >= 10 ? 0xf43f5e : value >= 4 ? 0x38bdf8 : 0x4ade80;
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24),
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.position.set(x, 0.45, z);
    this.scene.add(mesh);
    this.gems.push({ mesh, x, z, value });
  }

  async spawnChest(x, z) {
    const sid = this.sessionId;
    const mesh = await this.loader.loadModelOrFallback(MAP_CONFIG.chestModel, () => {
      const g = new THREE.Group();
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 0.7, 0.7),
        new THREE.MeshStandardMaterial({ color: 0x92400e, emissive: 0xd97706, emissiveIntensity: 0.45 })
      );
      box.position.y = 0.35;
      g.add(box);
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(1.06, 0.16, 0.76),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.8 })
      );
      trim.position.y = 0.52;
      g.add(trim);
      return g;
    });
    if (sid !== this.sessionId) return;
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);
    this.chests.push({ mesh, x, z });
  }

  updateGemsAndChests(dt) {
    const magnet = this.getStat('magnet');
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      g.mesh.rotation.y += 3 * dt;
      const dx = this.player.x - g.x;
      const dz = this.player.z - g.z;
      const dist = Math.hypot(dx, dz);

      if (dist < magnet) {
        g.x += (dx / dist) * 14 * dt;
        g.z += (dz / dist) * 14 * dt;
        g.mesh.position.set(g.x, 0.45, g.z);
      }
      if (dist < 0.9) {
        this.scene.remove(g.mesh);
        this.gems.splice(i, 1);
        this.gainXP(g.value);
      }
    }

    for (let i = this.chests.length - 1; i >= 0; i--) {
      const c = this.chests[i];
      c.mesh.rotation.y += 1.5 * dt;
      if (Math.hypot(this.player.x - c.x, this.player.z - c.z) < 1.35) {
        this.scene.remove(c.mesh);
        this.chests.splice(i, 1);
        this.openChestModal();
        return;
      }
    }
  }

  gainXP(amount) {
    this.player.xp += amount;
    if (this.player.xp >= this.player.xpNext) {
      this.player.xp -= this.player.xpNext;
      this.player.level++;
      this.player.xpNext = Math.round(this.player.xpNext * 1.32 + 6);
      this.openLevelUpModal();
    }
  }

  openLevelUpModal() {
    this.paused = true;
    this.joystick.reset();

    const pool = [];
    Object.values(WEAPONS).forEach((w) => {
      const owned = this.player.weapons[w.id];
      if (!owned) {
        pool.push({ kind: 'weapon', id: w.id, icon: w.icon, title: w.name, tag: 'НОВОЕ', desc: w.description });
      } else if (owned.level < w.maxLevel) {
        pool.push({ kind: 'weapon', id: w.id, icon: w.icon, title: w.name, tag: `Ур. ${owned.level + 1}`, desc: 'Повышает урон и мощь оружия.' });
      }
    });
    Object.values(PASSIVES).forEach((p) => {
      const lvl = this.player.passives[p.id] || 0;
      if (lvl < p.maxLevel) {
        pool.push({ kind: 'passive', id: p.id, icon: p.icon, title: p.name, tag: lvl === 0 ? 'НОВОЕ' : `Ур. ${lvl + 1}`, desc: p.description });
      }
    });

    const choices = pool.sort(() => Math.random() - 0.5).slice(0, 3);
    if (choices.length === 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
      this.player.gold += 25;
      this.paused = false;
      return;
    }

    const container = document.getElementById('upgrade-options');
    container.innerHTML = '';
    choices.forEach((ch) => {
      const btn = document.createElement('button');
      btn.className = 'upgrade-card';
      btn.innerHTML = `
        <div class="upg-icon">${ch.icon}</div>
        <div>
          <div class="upg-title">${ch.title}<span class="upg-tag">${ch.tag}</span></div>
          <div class="upg-desc">${ch.desc}</div>
        </div>
      `;
      btn.onclick = () => {
        this.applyUpgrade(ch.kind, ch.id);
        document.getElementById('levelup-modal').classList.add('hidden');
        this.paused = false;
      };
      container.appendChild(btn);
    });

    document.getElementById('levelup-modal').classList.remove('hidden');
  }

  applyUpgrade(kind, id) {
    if (kind === 'weapon') {
      if (!this.player.weapons[id]) {
        this.player.weapons[id] = { level: 1, evolved: false, timer: 0 };
      } else {
        this.player.weapons[id].level++;
      }
      if (id === 'orbit_blades') this.syncOrbitVisuals();
    } else {
      this.player.passives[id] = (this.player.passives[id] || 0) + 1;
      if (id === 'heart_stone') {
        this.player.maxHp = this.player.baseMaxHp + this.player.passives.heart_stone * 20;
        this.player.hp += 20;
      }
    }
    this.updateHUD();
  }

  openChestModal() {
    this.paused = true;
    this.joystick.reset();

    const modal = document.getElementById('chest-modal');
    const title = document.getElementById('chest-title');
    const visual = document.getElementById('chest-visual');
    const roulette = document.getElementById('chest-roulette');
    const rewardsBox = document.getElementById('chest-rewards');
    const btn = document.getElementById('chest-action-btn');

    title.textContent = 'СУНДУК СОКРОВИЩ!';
    visual.textContent = '🧰';
    visual.classList.remove('shake');
    roulette.classList.remove('hidden');
    roulette.textContent = 'Нажми, чтобы открыть сундук...';
    rewardsBox.classList.add('hidden');
    rewardsBox.innerHTML = '';
    btn.textContent = 'ОТКРЫТЬ';
    modal.classList.remove('hidden');

    btn.onclick = () => {
      btn.disabled = true;
      visual.classList.add('shake');

      const roll = Math.random();
      const count = roll < 0.08 ? 5 : roll < 0.30 ? 3 : 1;
      const icons = ['☀️', '🔥', '🌀', '⚡', '❤️', '📕', '🪙'];

      let ticks = 0;
      const spin = setInterval(() => {
        ticks++;
        roulette.textContent = `${icons[ticks % icons.length]}  ${icons[(ticks + 2) % icons.length]}  ${icons[(ticks + 4) % icons.length]}`;
        if (ticks >= 14) {
          clearInterval(spin);
          visual.classList.remove('shake');
          visual.textContent = count === 5 ? '👑' : '✨';
          title.textContent = count === 5 ? 'МЕГА ДЖЕКПОТ x5!' : count === 3 ? 'БОГАТЫЙ СУНДУК x3!' : 'НАГРАДА ПОЛУЧЕНА!';
          roulette.classList.add('hidden');

          const rewards = this.generateChestRewards(count);
          rewardsBox.innerHTML = rewards.map((r) => `
            <div class="reward-item ${r.evolved ? 'evolved' : ''}">
              <span style="font-size:24px">${r.icon}</span>
              <div>
                <strong>${r.title}</strong>
                <div style="font-size:11px; color:#cbd5e1">${r.desc}</div>
              </div>
            </div>
          `).join('');
          rewardsBox.classList.remove('hidden');

          btn.disabled = false;
          btn.textContent = 'ЗАБРАТЬ';
          btn.onclick = () => {
            modal.classList.add('hidden');
            this.paused = false;
            this.updateHUD();
          };
        }
      }, 85);
    };
  }

  generateChestRewards(count) {
    const out = [];
    for (let i = 0; i < count; i++) {
      let evolvedItem = null;
      for (const [wid, state] of Object.entries(this.player.weapons)) {
        const cfg = WEAPONS[wid];
        if (!state.evolved && state.level >= cfg.maxLevel && (this.player.passives[cfg.evolvesWith] || 0) >= 1) {
          state.evolved = true;
          if (wid === 'orbit_blades') this.syncOrbitVisuals();
          evolvedItem = {
            evolved: true,
            icon: cfg.evolvedIcon,
            title: `ЭВОЛЮЦИЯ: ${cfg.evolvedName}!`,
            desc: `${cfg.name} достигло финальной формы!`
          };
          break;
        }
      }
      if (evolvedItem) { out.push(evolvedItem); continue; }

      const upgradable = [];
      for (const [wid, st] of Object.entries(this.player.weapons)) {
        if (st.level < WEAPONS[wid].maxLevel) upgradable.push({ kind: 'weapon', id: wid });
      }
      for (const [pid, lvl] of Object.entries(this.player.passives)) {
        if (lvl < PASSIVES[pid].maxLevel) upgradable.push({ kind: 'passive', id: pid });
      }

      if (upgradable.length > 0) {
        const pick = upgradable[Math.floor(Math.random() * upgradable.length)];
        this.applyUpgrade(pick.kind, pick.id);
        const cfg = pick.kind === 'weapon' ? WEAPONS[pick.id] : PASSIVES[pick.id];
        const newLvl = pick.kind === 'weapon' ? this.player.weapons[pick.id].level : this.player.passives[pick.id];
        out.push({ icon: cfg.icon, title: `${cfg.name} (Ур. ${newLvl})`, desc: 'Улучшено из сундука!' });
      } else {
        this.player.gold += 35;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
        out.push({ icon: '🪙', title: '+35 Золота и +25 HP', desc: 'Все текущие предметы уже максимальны!' });
      }
    }
    this.player.gold += 15 * count;
    return out;
  }

  spawnFXRing(x, z, radius, color) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.1, radius, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.15, z);
    this.scene.add(ring);
    this.fxList.push({ mesh: ring, life: 0.25, maxLife: 0.25 });
  }

  updateFX(dt) {
    for (let i = this.fxList.length - 1; i >= 0; i--) {
      const fx = this.fxList[i];
      fx.life -= dt;
      fx.mesh.material.opacity = Math.max(0, fx.life / fx.maxLife);
      if (fx.life <= 0) {
        this.scene.remove(fx.mesh);
        this.fxList.splice(i, 1);
      }
    }
  }

  showDamagePopup(x, z, text, color) {
    const layer = document.getElementById('damage-layer');
    if (layer.childElementCount > 24) return;
    const v = new THREE.Vector3(x, 1.5, z).project(this.camera);
    if (v.z > 1) return;
    const sx = (v.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-v.y * 0.5 + 0.5) * window.innerHeight;
    const el = document.createElement('div');
    el.className = 'dmg-num';
    el.style.left = `${sx}px`;
    el.style.top = `${sy}px`;
    el.style.color = color;
    el.textContent = text;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 650);
  }

  updateHUD() {
    const p = this.player;
    document.getElementById('xp-bar-fill').style.width = `${Math.min(100, (p.xp / p.xpNext) * 100)}%`;
    document.getElementById('level-label').textContent = `LVL ${p.level}`;

    const mins = String(Math.floor(this.elapsed / 60)).padStart(2, '0');
    const secs = String(Math.floor(this.elapsed % 60)).padStart(2, '0');
    document.getElementById('timer-label').textContent = `${mins}:${secs}`;
    document.getElementById('kills-label').textContent = p.kills;
    document.getElementById('gold-label').textContent = p.gold;

    document.getElementById('hp-bar-fill').style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
    document.getElementById('hp-label').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;

    document.getElementById('weapons-slots').innerHTML = Object.entries(p.weapons).map(([id, st]) => {
      const w = WEAPONS[id];
      return `<div class="inv-slot ${st.evolved ? 'evolved' : ''}">${st.evolved ? w.evolvedIcon : w.icon}<span class="inv-lvl">${st.evolved ? '★' : st.level}</span></div>`;
    }).join('');

    document.getElementById('passives-slots').innerHTML = Object.entries(p.passives).map(([id, lvl]) => {
      return `<div class="inv-slot">${PASSIVES[id].icon}<span class="inv-lvl">${lvl}</span></div>`;
    }).join('');
  }

  gameOver() {
    this.running = false;
    this.joystick.reset();
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('gameover-stats').textContent =
      `Время: ${document.getElementById('timer-label').textContent} • Уровень: ${this.player.level} • Убито врагов: ${this.player.kills}`;
    document.getElementById('gameover-modal').classList.remove('hidden');
  }
}

new SurvivorGame();
