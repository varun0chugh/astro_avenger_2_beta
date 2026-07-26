import { Player } from './entities/Player.js';
import { InputManager } from './Input.js';
import { Particle } from './entities/Particle.js';
import { Enemy } from './entities/Enemy.js';
import { Boss } from './entities/Boss.js';
import { Powerup } from './entities/Powerup.js';
import { Droid } from './entities/Droid.js';

export class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.width = canvas.width;
        this.height = canvas.height;

        this.input = new InputManager();
        this.audio = null; // Set from main.js

        this.player = new Player(this);

        // States: MENU, PLAYING, PAUSED, SHOP, GAMEOVER, LEVEL_COMPLETE, TRANSITION_IN, TRANSITION_OUT
        this.state = 'MENU';
        this.world = 1;
        this.level = 1;
        this.score = 0;
        this.plasma = 500000; // 500,000 Plasma granted for testing

        // Auto-load saved game if available
        this.loadGame();

        // Level config
        this.levelTimer = 0;
        this.levelDuration = 60;
        this.isBossLevel = false;

        // Entities
        this.enemies = [];
        this.projectiles = [];
        this.particles = [];
        this.powerups = [];
        this.boss = null;

        // Spawning
        this.waveTimer = 0;
        this.spawnRate = 2500;
        this.enemiesKilled = 0;
        this.enemiesRequired = 15; // kill to complete level (non-boss)

        // Screen shake
        this.screenShake = 0;

        // Transition animation
        this.transitionTimer = 0;
        this.transitionDuration = 3000;
        this.transitionAlpha = 0;

        // Level complete banner
        this.bannerTimer = 0;
        this.bossWarningTimer = 0;
        this.notifications = []; // Array of { text: string, timer: number }

        // Background layers
        this.stars = [];
        this.nebulaClouds = [];
        this.bgTime = 0;
        this._initBackground();

        this.lastTime = performance.now();
        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    _initBackground() {
        // Stars - 3 layers
        for (let i = 0; i < 120; i++) {
            this.stars.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 1.5 + 0.3,
                speed: Math.random() * 1.5 + 0.3,
                layer: Math.floor(Math.random() * 3),
                brightness: Math.random() * 0.5 + 0.5,
                twinkle: Math.random() * Math.PI * 2
            });
        }
        // Nebula clouds — richer, more visible colors
        const nebulaColors = [
            { col: '#220055', alpha: 0.18 },
            { col: '#001155', alpha: 0.16 },
            { col: '#003322', alpha: 0.15 },
            { col: '#550011', alpha: 0.14 },
            { col: '#002244', alpha: 0.17 },
            { col: '#330044', alpha: 0.13 },
            { col: '#004433', alpha: 0.15 },
        ];
        for (let i = 0; i < 7; i++) {
            const nc = nebulaColors[i];
            this.nebulaClouds.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                radius: 100 + Math.random() * 200,
                color: nc.col,
                alpha: nc.alpha,
                speed: 0.08 + Math.random() * 0.15
            });
        }
    }

    start() {
        this.state = 'PLAYING';
        if (this.audio) {
            this.audio.stopAllMusic();
            if (this.isBossLevel) {
                this.audio.startMissionImpossibleTheme();
            } else {
                this.audio.startMissionImpossibleTheme(true);
            }
        }

        this.levelTimer = 0;
        this.isBossLevel = (this.level === 10);
        this.enemies = [];
        this.projectiles = [];
        this.particles = [];
        this.powerups = [];
        this.boss = null;
        this.enemiesKilled = 0;
        
        let baseDur = 60;
        if (this.level === 3) baseDur = 63;
        else if (this.level === 4 || this.level === 5) baseDur = 67;
        else if (this.level > 5) baseDur = 67 + (this.level - 5);
        this.levelDuration = baseDur + (this.world - 1) * 5;

        this.waveTimer = -1000; // Spawn first enemy quickly
        this.screenShake = 0;
        this.bannerTimer = 0;
        this.notifications = [];

        // Always reset player position and state
        this.player.reset();

        if (this.isBossLevel) {
            this.bossWarningTimer = 2000;
            if (this.audio) this.audio.playBossAlarm();
            setTimeout(() => this._spawnBoss(), 2500);
        }

        this.updateHUD();
    }

    nextLevel() {
        if (this.world === 5 && this.level === 10) {
            // Victory! Supreme boss defeated and game won!
            this.state = 'VICTORY';
            document.getElementById('hud').classList.remove('active');
            document.getElementById('victory-screen').classList.add('active');
            document.getElementById('victory-final-score').innerText = this.score;
            if (this.audio) {
                this.audio.stopAllMusic();
                this.audio.playLevelComplete();
            }
            try {
                localStorage.removeItem('astro_avenger_save');
            } catch (e) {
                console.error(e);
            }
            return;
        }

        this.level++;
        if (this.level > 10) {
            this.level = 1;
            this.world++;
        }

        // Auto-save on next level progression
        this.saveGame();

        // Show transition
        this.state = 'LEVEL_COMPLETE';
        this.transitionTimer = 0;
        this.bannerTimer = 2500;
        if (this.audio) this.audio.playLevelComplete();

        document.getElementById('hud').classList.remove('active');

        // After banner, go to transition then shop
        setTimeout(() => {
            this.state = 'TRANSITION_IN';
            this.transitionTimer = 0;
            if (this.audio) this.audio.playSmoothTransition('dock');
            // After transition, open shop
            setTimeout(() => {
                this.triggerShop();
            }, this.transitionDuration);
        }, 2800);
    }

    togglePause() {
        if (this.state === 'PLAYING') {
            this.state = 'PAUSED';
            document.getElementById('pause-screen').classList.add('active');
        } else if (this.state === 'PAUSED') {
            this.state = 'PLAYING';
            document.getElementById('pause-screen').classList.remove('active');
            this.lastTime = performance.now();
        }
    }

    restart() {
        this.world = 1;
        this.level = 1;
        this.score = 0;
        this.plasma = 500000;
        this.player.lives = 3;
        // Reset weapons to base loadout
        this.player.weapons.forEach(w => { if (w.name !== 'DR-70') w.unlocked = false; w.lvl = 1; });
        this.player.missileTypes.forEach(m => { if (m.name !== 'STR-200') { m.unlocked = false; m.count = 0; } else { m.count = 10; } });
        this.player.droidTypes.forEach(d => d.owned = false);
        this.player.droids = [];
        this.player.shipIndex = 0;
        this.player.ships.forEach((s, i) => { if (i > 0) s.unlocked = false; });
        this.player.applyShipStats();
        this.player.health = this.player.maxHealth;
        this.player.primaryWeaponIndex = 0;
        this.player.missileIndex = 0;
        this.player.finalSecretParts = 0;
        this.player.finalSecretUnlocked = false;
        this.player.secretWeapons.forEach(sw => { sw.parts = 0; sw.unlocked = false; });
        
        // Auto-save production restart
        this.saveGame();
        this.start();
    }

    saveGame() {
        try {
            const p = this.player;
            const saveData = {
                world: this.world,
                level: this.level,
                score: this.score,
                plasma: this.plasma,
                shipIndex: p ? p.shipIndex : 0,
                ships: p ? p.ships.map(s => ({ unlocked: s.unlocked })) : [],
                primaryWeaponIndex: p ? p.primaryWeaponIndex : 0,
                weapons: p ? p.weapons.map(w => ({ lvl: w.lvl, unlocked: w.unlocked })) : [],
                missileIndex: p ? p.missileIndex : 0,
                missileTypes: p ? p.missileTypes.map(m => ({ count: m.count, unlocked: m.unlocked })) : [],
                droidTypes: p ? p.droidTypes.map(d => ({ owned: d.owned })) : [],
                secretWeapons: p ? p.secretWeapons.map(sw => ({ parts: sw.parts, unlocked: sw.unlocked })) : [],
                finalSecretParts: p ? p.finalSecretParts : 0,
                finalSecretUnlocked: p ? p.finalSecretUnlocked : false
            };
            localStorage.setItem('astro_avenger_save', JSON.stringify(saveData));
        } catch (e) {
            console.error("Failed to save game progress:", e);
        }
    }

    loadGame() {
        try {
            const raw = localStorage.getItem('astro_avenger_save');
            if (!raw) return false;
            const data = JSON.parse(raw);
            if (!data) return false;

            if (data.world !== undefined) this.world = data.world;
            if (data.level !== undefined) this.level = data.level;
            if (data.score !== undefined) this.score = data.score;
            if (data.plasma !== undefined) this.plasma = Math.max(data.plasma, 500000);
            else this.plasma = 500000;

            const p = this.player;
            if (p) {
                if (data.shipIndex !== undefined) p.shipIndex = data.shipIndex;
                if (data.ships !== undefined) {
                    data.ships.forEach((s, idx) => {
                        if (p.ships[idx]) p.ships[idx].unlocked = s.unlocked;
                    });
                }
                if (data.primaryWeaponIndex !== undefined) p.primaryWeaponIndex = data.primaryWeaponIndex;
                if (data.weapons !== undefined) {
                    data.weapons.forEach((w, idx) => {
                        if (p.weapons[idx]) {
                            p.weapons[idx].lvl = w.lvl;
                            p.weapons[idx].unlocked = w.unlocked;
                        }
                    });
                }
                if (data.missileIndex !== undefined) p.missileIndex = data.missileIndex;
                if (data.missileTypes !== undefined) {
                    data.missileTypes.forEach((m, idx) => {
                        if (p.missileTypes[idx]) {
                            p.missileTypes[idx].count = m.count;
                            p.missileTypes[idx].unlocked = m.unlocked;
                        }
                    });
                }
                if (data.droidTypes !== undefined) {
                    data.droidTypes.forEach((d, idx) => {
                        if (p.droidTypes[idx]) p.droidTypes[idx].owned = d.owned;
                    });
                    // Rebuild player droids list
                    p.droids = [];
                    p.droidTypes.forEach(d => {
                        if (d.owned) {
                            p.droids.push(new Droid(this, p, d.type));
                        }
                    });
                }
                if (data.secretWeapons !== undefined) {
                    data.secretWeapons.forEach((sw, idx) => {
                        if (p.secretWeapons[idx]) {
                            p.secretWeapons[idx].parts = sw.parts;
                            p.secretWeapons[idx].unlocked = sw.unlocked;
                        }
                    });
                }
                if (data.finalSecretParts !== undefined) p.finalSecretParts = data.finalSecretParts;
                if (data.finalSecretUnlocked !== undefined) p.finalSecretUnlocked = data.finalSecretUnlocked;

                p.applyShipStats();
                p.health = p.maxHealth;
            }
            return true;
        } catch (e) {
            console.error("Failed to load saved game:", e);
            return false;
        }
    }

    triggerShop() {
        this.state = 'SHOP';
        document.getElementById('hud').classList.remove('active');
        document.getElementById('shop-screen').classList.add('active');
        const plasmaEl = document.getElementById('shop-plasma-display');
        if (plasmaEl) plasmaEl.innerText = this.plasma;
        if (this.audio && this.audio.startGarageTheme) {
            this.audio.startGarageTheme();
        }
        this._updateGarageDisplay();

        // Resize garage canvases now that they are visible
        setTimeout(() => {
            const sc = document.getElementById('garageShipCanvas');
            if (sc) {
                const r = sc.getBoundingClientRect();
                if (r.width > 0) { sc.width = r.width; sc.height = r.height; }
            }
            const fc = document.getElementById('finalWeaponCanvas');
            if (fc) {
                const r = fc.getBoundingClientRect();
                if (r.width > 0) { fc.width = r.width; fc.height = r.height; }
            }
        }, 100);
    }

    _updateGarageDisplay() {
        // Update ship name — new HTML uses garage-ship-title
        const shipEl = document.getElementById('garage-ship-name') || document.getElementById('garage-ship-title');
        if (shipEl) shipEl.innerText = this.player.currentShip.name;

        // Armor display
        const armorEl = document.getElementById('garage-armor');
        if (armorEl) armorEl.innerText = `${Math.floor(this.player.health)} / ${this.player.maxHealth}`;

        // Armor bar fill — new HTML uses g-armor-bar-fill
        const armorBar = document.getElementById('garage-armor-bar');
        if (armorBar) {
            const pct = (this.player.health / this.player.maxHealth) * 100;
            armorBar.style.width = `${pct}%`;
        }

        // Repair cost
        const repairCostEl = document.getElementById('garage-repair-cost');
        if (repairCostEl) {
            const missingHP = this.player.maxHealth - this.player.health;
            const cost = Math.ceil(missingHP * 0.1);
            repairCostEl.innerText = cost;
        }

        // Plasma display — new HTML uses both shop-plasma-display and plasma-val
        const plasmaEl = document.getElementById('shop-plasma-display');
        if (plasmaEl) plasmaEl.innerText = this.plasma;

        // Final secret weapon
        const partsCounter = document.getElementById('final-parts-counter');
        if (partsCounter) partsCounter.innerText = `${this.player.finalSecretParts} / 5 PARTS`;

        const lockOverlay = document.getElementById('final-weapon-status');
        if (lockOverlay) {
            if (this.player.finalSecretUnlocked) {
                lockOverlay.innerText = '✅ HYPER BEAM READY — PRESS [X] IN MISSION';
                lockOverlay.style.color = '#00ff88';
            } else {
                lockOverlay.innerText = `⚠ LOCKED — ${5 - this.player.finalSecretParts} PARTS REMAINING`;
                lockOverlay.style.color = 'rgba(255,60,60,0.85)';
            }
        }
    }

    gameOver() {
        this.state = 'GAMEOVER';
        document.getElementById('hud').classList.remove('active');
        document.getElementById('game-over-screen').classList.add('active');
        document.getElementById('final-score').innerText = this.score;
    }

    launchFromGarage() {
        this.state = 'TRANSITION_OUT';
        this.transitionTimer = 0;
        this.transitionDuration = 1800; // Faster, snappier launch
        document.getElementById('shop-screen').classList.remove('active');
        if (this.audio) this.audio.playSmoothTransition('launch');

        setTimeout(() => {
            document.getElementById('hud').classList.add('active');
            this.start();
        }, this.transitionDuration);
    }

    update(dt) {
        if (dt > 100) dt = 16; // Prevent huge dt on tab switch
        this.bgTime += dt / 1000;

        // Background always updates
        this._updateBackground(dt);

        // Screen shake decay
        if (this.screenShake > 0) {
            this.screenShake *= 0.9;
            if (this.screenShake < 0.5) this.screenShake = 0;
        }

        // Boss warning timer
        if (this.bossWarningTimer > 0) this.bossWarningTimer -= dt;

        // Banner timer
        if (this.bannerTimer > 0) this.bannerTimer -= dt;

        // Transition timers
        if (this.state === 'TRANSITION_IN' || this.state === 'TRANSITION_OUT') {
            this.transitionTimer += dt;
            return;
        }

        if (this.state === 'LEVEL_COMPLETE') return;
        if (this.state !== 'PLAYING') return;

        this.player.update(dt);

        // Level timer
        this.levelTimer += dt / 1000;

        // Non-boss level completion: time based
        if (!this.isBossLevel && this.levelTimer >= this.levelDuration) {
            this.nextLevel();
            if (this.audio && this.audio.setMusicIntensity) this.audio.setMusicIntensity(0);
            return;
        }

        // Dynamic Music Aggression
        if (this.state === 'PLAYING') {
            let intensity = 0;
            if (this.isBossLevel) {
                intensity = 1.0;
            } else {
                let progress = this.enemiesKilled / this.enemiesRequired;
                if (progress < 0.2) intensity = 1.0 - (progress / 0.2); // Aggressive at start
                else if (progress > 0.8) intensity = (progress - 0.8) / 0.2; // Aggressive at end
            }
            if (this.audio && this.audio.setMusicIntensity) {
                this.audio.setMusicIntensity(intensity);
            }
        }

        // Spawning (not during boss)
        if (!this.isBossLevel || (this.isBossLevel && this.boss && !this.boss.entering)) {
            this.waveTimer -= dt;
            if (this.waveTimer <= 0) {
                this.spawnFormation();

                const isChaotic = (this.level === 2 || this.level === 5 || this.level >= 8);
                const progress = Math.min(1, this.levelTimer / this.levelDuration);
                
                // Slow at start, fast at end
                const minRate = 1800; // Base fastest wave rate
                const maxRate = 5000; // Base slowest wave rate
                
                // Scale based on progress, but also decrease globally by world/level
                let baseRate = maxRate - progress * (maxRate - minRate);
                baseRate -= (this.world * 120) + (this.level * 20);
                
                let rate = Math.max(1500, baseRate); // Don't spawn formations too fast!
                if (isChaotic) rate *= 0.85; // Less chaotic multiplier
                
                this.waveTimer = rate + Math.random() * rate * 0.3;
            }
        }

        // Boss update
        if (this.boss) {
            this.boss.update(dt);
            if (this.boss.isDead) {
                const world = this.world;
                this.boss = null;
                
                // Final Secret Weapon Parts (from bosses in world 1-5)
                if (world <= 5 && this.player.finalSecretParts < world) {
                    this.player.finalSecretParts = world; 
                    if (this.player.finalSecretParts >= 5) this.player.finalSecretUnlocked = true;
                    this.showGameNotification("SECRET PART ACQUIRED!");
                }

                // Sub-Secret weapon parts (random chance or specific worlds)
                this.player.secretWeapons.forEach(sw => {
                    if (!sw.unlocked && Math.random() < 0.5) {
                        sw.parts++;
                        if (sw.parts >= sw.required) sw.unlocked = true;
                        this.showGameNotification(`${sw.name} PART FOUND!`);
                    }
                });

                this.nextLevel();
                return;
            }
        }

        // Also drop secret weapon part on level x-5
        // (handled in enemy kill logic)

        // Entities update
        this.enemies.forEach(e => e.update(dt));
        this.projectiles.forEach(p => p.update(dt));
        this.particles.forEach(p => p.update(dt));
        this.powerups.forEach(p => p.update(dt));

        // Collisions
        this.checkCollisions();

        // Cleanup
        this.enemies = this.enemies.filter(e => !e.isDead);
        this.projectiles = this.projectiles.filter(p => !p.isDead);
        this.particles = this.particles.filter(p => !p.isDead);
        this.powerups = this.powerups.filter(p => !p.isDead);
    }

    _updateBackground(dt) {
        const t = dt / 16;
        this.stars.forEach(star => {
            star.y += star.speed * (1 + star.layer * 0.5) * t;
            star.twinkle += dt / 1000;
            if (star.y > this.height) {
                star.y = -5;
                star.x = Math.random() * this.width;
            }
        });
        this.nebulaClouds.forEach(cloud => {
            cloud.y += cloud.speed * t;
            if (cloud.y > this.height + cloud.radius) {
                cloud.y = -cloud.radius;
                cloud.x = Math.random() * this.width;
            }
        });
    }

    spawnFormation() {
        const allTypes = ['scout', 'fighter', 'bomber', 'interceptor', 'kamikaze', 'cruiser', 'sniper', 'dreadnought', 'stealth'];
        // Unlock types based on world mapping
        const maxTypeIndex = Math.min(2 + this.world, allTypes.length);
        const available = allTypes.slice(0, maxTypeIndex);
        
        // Pick a formation type
        const formations = ['v', 'line', 'escort', 'pair', 'single_heavy'];
        const fType = formations[Math.floor(Math.random() * formations.length)];
        
        const centerX = Math.random() * (this.width - 200) + 100;

        if (this.state !== 'PLAYING') return;
        
        const spawn = (x, y, type) => {
            const e = new Enemy(this, x, y, type);
            const scale = 1 + (this.world - 1) * 0.15 + (this.level - 1) * 0.03;
            e.health = Math.floor(e.health * scale);
            e.maxHealth = e.health;
            this.enemies.push(e);
        };

        const type1 = available[Math.floor(Math.random() * Math.min(available.length, 3))]; // Light
        const type2 = available[Math.floor(Math.random() * available.length)]; // Any
        const heavyType = available.length > 4 ? available[Math.floor(Math.random() * (available.length - 4)) + 4] : available[available.length - 1]; // Heavy
        
        switch (fType) {
            case 'v':
                spawn(centerX, -50, type1);
                spawn(centerX - 40, -90, type1);
                spawn(centerX + 40, -90, type1);
                break;
            case 'line':
                spawn(centerX - 60, -50, type2);
                spawn(centerX, -50, type2);
                spawn(centerX + 60, -50, type2);
                break;
            case 'escort':
                spawn(centerX, -50, heavyType);
                spawn(centerX - 60, -30, 'interceptor');
                spawn(centerX + 60, -30, 'interceptor');
                break;
            case 'pair':
                spawn(centerX - 30, -50, type2);
                spawn(centerX + 30, -50, type2);
                break;
            case 'single_heavy':
                spawn(centerX, -50, heavyType);
                break;
        }
    }

    _spawnBoss() {
        if (this.state === 'PLAYING') {
            this.boss = new Boss(this, this.world);
        }
    }

    checkCollisions() {
        const AABB = (e1, e2) => (
            e1.x - e1.width/2 < e2.x + e2.width/2 &&
            e1.x + e1.width/2 > e2.x - e2.width/2 &&
            e1.y - e1.height/2 < e2.y + e2.height/2 &&
            e1.y + e1.height/2 > e2.y - e2.height/2
        );

        // Player projectiles vs enemies
        this.projectiles.filter(p => p.isPlayerProjectile).forEach(proj => {
            this.enemies.forEach(enemy => {
                if (!enemy.isDead && AABB(proj, enemy)) {
                    enemy.takeDamage(proj.damage);
                    proj.isDead = true;
                    this.spawnExplosion(proj.x, proj.y, proj.color, 3);
                    if (enemy.isDead) this.enemiesKilled++;
                }
            });
            // vs Boss
            if (this.boss && !this.boss.isDead && AABB(proj, this.boss)) {
                this.boss.takeDamage(proj.damage);
                proj.isDead = true;
                this.spawnExplosion(proj.x, proj.y, proj.color, 3);
            }
        });

        // Difficulty Damage Multiplier
        const dmgMult = 1 + (this.world * 0.8) + (this.level * 0.2);

        // Enemy projectiles vs player
        this.projectiles.filter(p => !p.isPlayerProjectile).forEach(proj => {
            if (AABB(proj, this.player)) {
                this.player.takeDamage(proj.damage * dmgMult);
                proj.isDead = true;
                this.spawnExplosion(proj.x, proj.y, '#ff0044', 4);
            }
        });

        // Enemies vs player (collision)
        this.enemies.forEach(enemy => {
            if (!enemy.isDead && AABB(enemy, this.player)) {
                this.player.takeDamage(15 * dmgMult * 3); // Collisions are devastating at high levels!
                enemy.takeDamage(1000);
                this.spawnExplosion(enemy.x, enemy.y, '#ff4400', 10);
                if (enemy.isDead) this.enemiesKilled++;
            }
        });

        // Powerups vs player
        this.powerups.forEach(power => {
            if (!power.isDead && AABB(power, this.player)) {
                power.isDead = true;
                this.applyPowerup(power.type);
                if (this.audio) this.audio.playPowerup();
                // Collect flash particles
                for (let i = 0; i < 8; i++) {
                    this.spawnParticle(power.x, power.y, power.color, 3, 2, 0.4, 'spark');
                }
            }
        });
    }

    applyPowerup(type) {
        switch (type) {
            case 'plasma':
                this.addPlasma(100 + this.world * 20);
                break;
            case 'repair':
                this.player.health = Math.min(this.player.maxHealth, this.player.health + this.player.maxHealth * 0.2);
                break;
            case 'energy':
                this.player.battery = Math.min(this.player.maxBattery, this.player.battery + this.player.maxBattery * 0.3);
                break;
            case 'missiles': {
                const cm = this.player.currentMissile;
                cm.count += 3;
                break;
            }
            case 'immortality':
                this.player.immortalTimer = 10000;
                this.player.activePowerups.push({ type: 'immortality', timer: 10000, maxTimer: 10000 });
                break;
            case 'superlaser':
                this.player.superlaserTimer = 15000;
                this.player.activePowerups.push({ type: 'superlaser', timer: 15000, maxTimer: 15000 });
                break;
            case 'life':
                this.player.lives++;
                break;
            case 'firerate':
                this.player.fireRateBoostTimer = 12000;
                this.player.activePowerups.push({ type: 'firerate', timer: 12000, maxTimer: 12000 });
                break;
        }
        this.updateHUD();
    }

    spawnExplosion(x, y, color, count) {
        const maxParticles = 100;
        for (let i = 0; i < count; i++) {
            if (this.particles.length >= maxParticles) this.particles.shift();
            this.particles.push(new Particle(this, x, y, color, 4, Math.random()*3+1, 0.5, 'spark'));
        }
        // Add smoke
        for (let i = 0; i < Math.floor(count / 2); i++) {
            if (this.particles.length >= maxParticles) this.particles.shift();
            this.particles.push(new Particle(this, x + (Math.random()-0.5)*10, y + (Math.random()-0.5)*10, '#444444', 1, 4, 0.8, 'smoke'));
        }
    }

    spawnParticle(x, y, color, speed, size, life, type) {
        const maxParticles = 100;
        if (this.particles.length >= maxParticles) this.particles.shift();
        this.particles.push(new Particle(this, x, y, color, speed, size, life, type));
    }

    draw() {
        const ctx = this.ctx;
        
        // Screen shake offset
        let shakeX = 0, shakeY = 0;
        if (this.screenShake > 0) {
            shakeX = (Math.random() - 0.5) * this.screenShake * 2;
            shakeY = (Math.random() - 0.5) * this.screenShake * 2;
        }

        ctx.save();
        ctx.translate(shakeX, shakeY);

        // Clear
        ctx.fillStyle = '#030610';
        ctx.fillRect(-5, -5, this.width + 10, this.height + 10);

        // Draw nebula clouds
        this.nebulaClouds.forEach(cloud => {
            const grad = ctx.createRadialGradient(cloud.x, cloud.y, 0, cloud.x, cloud.y, cloud.radius);
            grad.addColorStop(0, cloud.color);
            grad.addColorStop(0.6, cloud.color + '88');
            grad.addColorStop(1, 'transparent');
            ctx.globalAlpha = cloud.alpha;
            ctx.fillStyle = grad;
            ctx.fillRect(cloud.x - cloud.radius, cloud.y - cloud.radius, cloud.radius * 2, cloud.radius * 2);
        });
        ctx.globalAlpha = 1;

        // Draw stars
        this.stars.forEach(star => {
            const twinkle = 0.5 + Math.sin(star.twinkle * 3) * 0.3;
            ctx.globalAlpha = star.brightness * twinkle;
            ctx.fillStyle = star.layer === 0 ? '#6688cc' : star.layer === 1 ? '#aabbdd' : '#ffffff';
            ctx.fillRect(star.x - star.size / 2, star.y - star.size / 2, star.size, star.size);
        });
        ctx.globalAlpha = 1;

        // Game entities
        if (this.state === 'PLAYING' || this.state === 'PAUSED' || this.state === 'LEVEL_COMPLETE') {
            this.powerups.forEach(p => p.draw(ctx));
            this.enemies.forEach(e => e.draw(ctx));
            if (this.boss) this.boss.draw(ctx);
            this.player.draw(ctx);
            this.projectiles.forEach(p => p.draw(ctx));
            this.particles.forEach(p => p.draw(ctx));
        }

        // Transition animations
        if (this.state === 'TRANSITION_IN') {
            this._drawTransitionIn(ctx);
        }
        if (this.state === 'TRANSITION_OUT') {
            this._drawTransitionOut(ctx);
        }

        // Level complete banner
        if (this.bannerTimer > 0) {
            this._drawBanner(ctx);
        }

        // Notifications
        this._drawNotifications(ctx);

        ctx.restore();
    }

    showGameNotification(text) {
        this.notifications.push({ text, timer: 3000 });
    }

    _drawNotifications(ctx) {
        this.notifications = this.notifications.filter(n => n.timer > 0);
        this.notifications.forEach((n, i) => {
            n.timer -= 16; // Approx
            const alpha = Math.min(1, n.timer / 500);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = '#00ff88';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#00ff88';
            ctx.font = 'bold 18px Orbitron, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(n.text, this.width / 2, 120 + i * 30);
            ctx.restore();
        });
    }

    _drawTransitionIn(ctx) {
        const pct = Math.min(1, this.transitionTimer / this.transitionDuration);
        
        // Draw the massive Space Station Garage
        this._drawSpaceStation(ctx, pct, true);

        // Letterbox bars sliding in
        const barH = this.height * 0.15 * pct;
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, this.width, barH);
        ctx.fillRect(0, this.height - barH, this.width, barH);

        // Ship flying toward center — draw at specific position without double-translation
        const dockY = this.height * 0.45;
        const startY = this.height * 0.9;
        const shipY = startY - pct * (startY - dockY);
        const shipScale = 1.2 - pct * 0.6;

        ctx.save();
        ctx.translate(this.width / 2, shipY);
        ctx.scale(shipScale, shipScale);
        ctx.rotate(Math.sin(pct * Math.PI) * 0.2);
        // Draw ship silhouette directly (bypasses player.draw's own translate)
        this._drawShipSilhouette(ctx);
        ctx.restore();

        ctx.fillStyle = '#00f0ff';
        ctx.globalAlpha = 0.5 + Math.sin(this.bgTime * 4) * 0.3;
        ctx.font = 'bold 24px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('RETURNING TO SYSTEM: DOCKING...', this.width / 2, this.height * 0.85);
        ctx.globalAlpha = 1;
    }

    _drawTransitionOut(ctx) {
        const pct = Math.min(1, this.transitionTimer / this.transitionDuration);
        
        this._drawSpaceStation(ctx, pct, false);

        // Letterbox bars sliding out
        const barH = this.height * 0.15 * (1 - pct);
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, this.width, barH);
        ctx.fillRect(0, this.height - barH, this.width, barH);

        // Ship launching from center dock bay — draw silhouette at (0,0) within translated ctx
        const dockY = this.height * 0.45;
        const startY = dockY + pct * (this.height * 0.4);
        const shipScale = 0.6 + pct * 0.6;

        ctx.save();
        ctx.translate(this.width / 2, startY);
        ctx.scale(shipScale, shipScale);
        const trailIntensity = Math.max(0, 1 - pct * 2);
        ctx.shadowBlur = 30 * trailIntensity;
        ctx.shadowColor = '#00f0ff';
        this._drawShipSilhouette(ctx);
        ctx.restore();

        // Engine fire blast
        if (pct < 0.3) {
            for (let i = 0; i < 15; i++) {
                ctx.globalAlpha = (0.3 - pct) * Math.random();
                ctx.fillStyle = '#00f0ff';
                ctx.beginPath();
                ctx.arc(
                    this.width / 2 + (Math.random() - 0.5) * 60,
                    dockY + 50 + i * 15,
                    10 + Math.random() * 15,
                    0, Math.PI * 2
                );
                ctx.fill();
            }
        }
        ctx.globalAlpha = 1;

        if (pct < 0.5) {
            ctx.fillStyle = '#00ffaa';
            ctx.globalAlpha = 1 - pct * 2;
            ctx.font = 'bold 28px Orbitron, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('HYPER-DRIVE ENGAGED', this.width / 2, this.height * 0.85);
            ctx.globalAlpha = 1;
        }
    }

    // Draws a clean ship silhouette at (0,0) — used in transitions without coordinate conflicts
    _drawShipSilhouette(ctx) {
        const pal = this.player.tierPalette;
        const si = this.player.shipIndex;
        const w = 60 + si * 12;
        const h = 75 + si * 15;

        // Engine glow
        ctx.fillStyle = pal.engine;
        ctx.shadowColor = pal.engine;
        ctx.shadowBlur = 20;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.moveTo(-12, h * 0.35);
        ctx.lineTo(12, h * 0.35);
        ctx.lineTo(0, h * 0.35 + 28);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;

        // Hull
        const hullGrad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
        hullGrad.addColorStop(0, this.player._lighten(pal.hull, 1.2));
        hullGrad.addColorStop(0.5, pal.hull);
        hullGrad.addColorStop(1, pal.hull);
        ctx.fillStyle = hullGrad;
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 10;
        ctx.shadowColor = pal.accent;
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.5);
        ctx.lineTo(w * 0.1, -h * 0.3); ctx.lineTo(w * 0.4, -h * 0.1);
        ctx.lineTo(w * 0.5, h * 0.2);  ctx.lineTo(w * 0.25, h * 0.15);
        ctx.lineTo(w * 0.2, h * 0.4);  ctx.lineTo(w * 0.1, h * 0.35);
        ctx.lineTo(0, h * 0.45);
        ctx.lineTo(-w * 0.1, h * 0.35); ctx.lineTo(-w * 0.2, h * 0.4);
        ctx.lineTo(-w * 0.25, h * 0.15); ctx.lineTo(-w * 0.5, h * 0.2);
        ctx.lineTo(-w * 0.4, -h * 0.1); ctx.lineTo(-w * 0.1, -h * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Cockpit
        ctx.fillStyle = pal.cockpit;
        ctx.shadowBlur = 15;
        ctx.shadowColor = pal.cockpit;
        ctx.beginPath();
        ctx.ellipse(0, -h * 0.05, w * 0.12, h * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    }

    _drawSpaceStation(ctx, pct, isInward) {
        // Creates the large UFO-like space station from Astro Avenger
        ctx.save();
        ctx.translate(this.width / 2, this.height * 0.4);
        
        // Very slow rotation of the station
        const stationRot = this.bgTime * 0.05;
        
        // Massive shadowing
        ctx.shadowBlur = 50;
        ctx.shadowColor = '#000000';
        
        // Base plate (Dark metal)
        ctx.beginPath();
        ctx.ellipse(0, 0, 400, 250, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#111522';
        ctx.fill();

        // Upper structure
        ctx.shadowBlur = 0;
        ctx.rotate(stationRot);
        
        // Radial segments
        for(let i=0; i<8; i++) {
            ctx.rotate(Math.PI / 4);
            
            // Segment panels
            ctx.fillStyle = i % 2 === 0 ? '#1a2233' : '#22283a';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(150, 200);
            ctx.lineTo(-150, 200);
            ctx.fill();
            
            // Blue glowing windows on edges
            ctx.fillStyle = '#00ccff';
            ctx.shadowBlur = 15;
            ctx.shadowColor = '#00ccff';
            ctx.fillRect(-60, 180, 120, 10);
            ctx.shadowBlur = 0;
        }

        // Inner glowing core (Hangar bay)
        ctx.beginPath();
        ctx.ellipse(0, 0, 120, 120, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#050a15';
        ctx.fill();
        ctx.strokeStyle = '#0055ff';
        ctx.lineWidth = 5;
        ctx.stroke();

        // Docking ring light
        ctx.beginPath();
        ctx.arc(0, 0, 90, 0, Math.PI * 2);
        ctx.strokeStyle = '#00ccff';
        ctx.lineWidth = 2;
        // Strobed ring
        ctx.setLineDash([10, 15]);
        ctx.stroke();
        ctx.setLineDash([]);
        
        ctx.restore();
    }

    _drawBanner(ctx) {
        const alpha = Math.min(1, this.bannerTimer / 500);
        ctx.save();
        ctx.globalAlpha = alpha;
        
        // Dark overlay
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(0, this.height / 2 - 60, this.width, 120);

        // Banner lines
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, this.height / 2 - 60);
        ctx.lineTo(this.width, this.height / 2 - 60);
        ctx.moveTo(0, this.height / 2 + 60);
        ctx.lineTo(this.width, this.height / 2 + 60);
        ctx.stroke();

        // Text
        ctx.fillStyle = '#00f0ff';
        ctx.font = 'bold 36px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#00f0ff';
        ctx.fillText('SECTOR COMPLETE', this.width / 2, this.height / 2 - 5);

        ctx.font = '18px Rajdhani, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.shadowBlur = 0;
        ctx.fillText(`WORLD ${this.world} — LEVEL ${this.level}`, this.width / 2, this.height / 2 + 35);

        ctx.restore();
    }

    _drawBossWarning(ctx) {
        const flash = Math.sin(this.bgTime * 10) > 0;
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.bossWarningTimer / 500);
        
        if (flash) {
            ctx.fillStyle = 'rgba(255,0,0,0.1)';
            ctx.fillRect(0, 0, this.width, this.height);
        }

        ctx.font = 'bold 42px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ff0044';
        ctx.shadowBlur = 30;
        ctx.shadowColor = '#ff0044';
        ctx.fillText('⚠ WARNING ⚠', this.width / 2, this.height / 2 - 20);
        ctx.font = 'bold 24px Orbitron, sans-serif';
        ctx.fillText('BOSS APPROACHING', this.width / 2, this.height / 2 + 25);

        ctx.restore();
    }

    loop(timestamp) {
        const dt = Math.min(Math.max(timestamp - this.lastTime, 0), 50);
        this.lastTime = timestamp;

        this.update(dt);
        this.draw();
        if (this._hudDirty) {
            this._doUpdateHUD();
            this._hudDirty = false;
        }

        requestAnimationFrame(this.loop);
    }

    addPlasma(amount) {
        this.plasma += amount;
        this.score += amount * 10;
        this._hudDirty = true;
    }

    updateHUD() {
        this._hudDirty = true;
    }

    _doUpdateHUD() {
        const scoreEl = document.getElementById('score-display');
        if (scoreEl) scoreEl.innerText = String(this.score).padStart(6, '0');

        const plasmaEl = document.getElementById('plasma-display');
        if (plasmaEl) plasmaEl.innerText = this.plasma;

        const levelEl = document.getElementById('level-display');
        if (levelEl) levelEl.innerText = `${this.world}-${this.level}`;

        // Health bar
        const healthPct = Math.max(0, (this.player.health / this.player.maxHealth) * 100);
        const healthBar = document.getElementById('health-bar');
        if (healthBar) healthBar.style.width = `${healthPct}%`;

        // Battery bar
        const batteryPct = Math.max(0, (this.player.battery / this.player.maxBattery) * 100);
        const batteryBar = document.getElementById('battery-bar');
        if (batteryBar) batteryBar.style.width = `${batteryPct}%`;

        // Lives — heart icons
        const livesEl = document.getElementById('lives-display');
        if (livesEl) {
            const maxShow = Math.min(this.player.lives + 2, 6);
            let hearts = '';
            for (let i = 0; i < maxShow; i++) {
                hearts += `<span style="color:${i < this.player.lives ? '#ff0055' : '#333'};text-shadow:${i < this.player.lives ? '0 0 8px #ff0055' : 'none'}">♥</span>`;
            }
            livesEl.innerHTML = hearts;
        }

        // Weapon info
        const wpnNameEl = document.getElementById('weapon-name');
        if (wpnNameEl) {
            const w = this.player.currentWeapon;
            if (this.player.secretActiveType === 'hyper-beam') {
                wpnNameEl.innerText = 'HYPER BEAM';
            } else if (this.player.secretActiveType) {
                wpnNameEl.innerText = this.player.secretActiveType.toUpperCase();
            } else {
                wpnNameEl.innerText = w.name;
            }
        }
        const wpnLvlEl = document.getElementById('weapon-lvl');
        if (wpnLvlEl) wpnLvlEl.innerText = this.player.secretActiveType ? '∞' : this.player.currentWeapon.lvl;

        // Secret weapon HUD
        const secretNameEl = document.getElementById('secret-name');
        const secretCdEl = document.getElementById('secret-cd');
        if (secretNameEl && secretCdEl) {
            const p = this.player;

            if (p.secretActiveType === 'hyper-beam') {
                secretNameEl.innerText = '✦ HYPER BEAM';
                secretNameEl.style.color = '#00ffaa';
                secretCdEl.innerText = 'ACTIVE [X to stop]';
                secretCdEl.style.color = '#00ffaa';
            } else if (p.secretActiveType) {
                const sw = p.secretWeapons[p.secretWeaponIndex];
                secretNameEl.innerText = `✦ ${sw ? sw.name : 'SECRET'}`;
                secretNameEl.style.color = '#dd00ff';
                secretCdEl.innerText = `ACTIVE (${Math.ceil(p.secretTimer/1000)}s) [R off]`;
                secretCdEl.style.color = '#dd00ff';
            } else if (p.secretCooldown > 0) {
                const sw = p.secretWeapons[p.secretWeaponIndex];
                secretNameEl.innerText = sw ? sw.name : 'SECRET';
                secretNameEl.style.color = '#888';
                secretCdEl.innerText = `CD ${Math.ceil(p.secretCooldown/1000)}s`;
                secretCdEl.style.color = '#ff4444';
            } else {
                const sw = p.secretWeapons[p.secretWeaponIndex];
                secretNameEl.innerText = sw ? sw.name : 'SECRET';
                secretNameEl.style.color = '#00ffaa';
                secretCdEl.innerText = 'READY';
                secretCdEl.style.color = '#00ffaa';
            }
        }

        // Missile info
        const mslNameEl = document.getElementById('missile-name');
        if (mslNameEl) mslNameEl.innerText = this.player.currentMissile.name;
        const mslCountEl = document.getElementById('missile-count');
        if (mslCountEl) mslCountEl.innerText = this.player.currentMissile.count;

        // Active powerups sidebar
        this._updatePowerupSidebar();

        // Armor text
        const armorTxt = document.getElementById('armor-text');
        if (armorTxt) armorTxt.innerText = `${Math.floor(this.player.health)} / ${this.player.maxHealth}`;
        const batteryTxt = document.getElementById('battery-text');
        if (batteryTxt) batteryTxt.innerText = `${Math.floor(this.player.battery)} / ${this.player.maxBattery}`;

        // Secret weapon parts
        const partsEl = document.getElementById('hud-secret-parts');
        if (partsEl) {
            const sw = this.player.secretWeapons[0]; // Tracking first secret weapon
            if (sw.unlocked) {
                partsEl.innerText = `${sw.name} [X]`;
                partsEl.style.color = '#00ff44';
            } else {
                partsEl.innerText = `SECRET: ${sw.parts}/${sw.required}`;
            }
        }
    }

    _updatePowerupSidebar() {
        const container = document.getElementById('powerup-sidebar');
        if (!container) return;
        container.innerHTML = '';

        const icons = {
            'immortality': { icon: '★', color: '#ffd700', label: 'SHIELD' },
            'superlaser': { icon: '✦', color: '#cc00ff', label: 'S.LASER' },
            'firerate': { icon: '»', color: '#00ccff', label: 'FIRE+' },
        };

        this.player.activePowerups.forEach(p => {
            const cfg = icons[p.type];
            if (!cfg) return;
            const pct = Math.max(0, p.timer / p.maxTimer);
            const div = document.createElement('div');
            div.className = 'powerup-indicator';
            div.innerHTML = `
                <span class="pu-icon" style="color:${cfg.color}">${cfg.icon}</span>
                <div class="pu-bar-bg">
                    <div class="pu-bar-fill" style="width:${pct*100}%;background:${cfg.color}"></div>
                </div>
                <span class="pu-label">${cfg.label}</span>
            `;
            container.appendChild(div);
        });
    }
}
