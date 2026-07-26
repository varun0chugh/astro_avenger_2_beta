import { Projectile } from './Projectile.js';
import { Droid } from './Droid.js';
export class Player {
    constructor(game) {
        this.game = game;

        // Ship system — 5 Destroyer models
        this.shipIndex = 0;
        this.ships = [
            { name: 'DESTROYER V01', armor: 3000,  battery: 10000, droidCells: 1, speed: 5,   cost: 0,     unlocked: true },
            { name: 'DESTROYER V02', armor: 4500,  battery: 20000, droidCells: 2, speed: 5.2, cost: 5000,  unlocked: false },
            { name: 'DESTROYER V03', armor: 7000,  battery: 35000, droidCells: 4, speed: 5.5, cost: 15000, unlocked: false },
            { name: 'DESTROYER V04', armor: 9000,  battery: 50000, droidCells: 4, speed: 5.8, cost: 35000, unlocked: false },
            { name: 'DESTROYER V05', armor: 11000, battery: 60000, droidCells: 5, speed: 6,   cost: 80000, unlocked: false },
        ];

        this.maxHealth = this.currentShip.armor;
        this.health = this.maxHealth;
        this.maxBattery = this.currentShip.battery;
        this.battery = this.maxBattery;
        this.batteryRegen = 8; // Adjusted so firing reduces it slowly
        this.speed = this.currentShip.speed * 2.5; // Increased WASD sensitivity
        this.lives = 3;

        // Primary weapons (Lasers) — 5 types, each with 5 upgrade levels
        this.primaryWeaponIndex = 0;
        this.weapons = [
            { name: 'DR-70',  fullName: 'Driller 70',      lvl: 1, maxLvl: 5, baseDmg: 15, baseRate: 220, energyCost: 40,   color: '#00aaff', upgradeCost: 8000,   unlocked: true,  desc: 'Blue laser bullets, spread at higher levels' },
            { name: 'SPR-95', fullName: 'Spreader 95',      lvl: 1, maxLvl: 5, baseDmg: 7,  baseRate: 180, energyCost: 50,  color: '#ff4444', upgradeCost: 20000,  unlocked: false, desc: 'Wide spread fire pattern' },
            { name: 'LTN-120',fullName: 'Lightning 120',    lvl: 1, maxLvl: 5, baseDmg: 8,  baseRate: 100, energyCost: 40,  color: '#ffff00', upgradeCost: 40000,  unlocked: false, desc: 'Auto-detecting locked laser beams' },
            { name: 'CR-145', fullName: 'Crusher 145',      lvl: 1, maxLvl: 5, baseDmg: 22, baseRate: 300, energyCost: 100,  color: '#cc00ff', upgradeCost: 80000,  unlocked: false, desc: 'Purple homing laser bullets' },
            { name: 'FT-170', fullName: 'Flame Thrower 170',lvl: 1, maxLvl: 5, baseDmg: 30, baseRate: 120, energyCost: 125,  color: '#ffcc00', upgradeCost: 150000, unlocked: false, desc: 'Short-to-long range flamethrower' },
        ];

        // Secondary weapons (Rockets) — 5 types
        this.missileIndex = 0;
        this.missileTypes = [
            { name: 'STR-200',   fullName: 'Strait 200',  dmg: 40,  count: 10, cost: 200,  color: '#ff6600', unlocked: true,  desc: 'Two straight-flying orange missiles' },
            { name: 'SMRT-500',  fullName: 'Smart 500',   dmg: 60,  count: 0,  cost: 500,  color: '#00ff44', unlocked: false, desc: 'Green homing missile' },
            { name: 'SWR-1000',  fullName: 'Swarm 1000',  dmg: 30,  count: 0,  cost: 1000, color: '#4444ff', unlocked: false, desc: 'Eight indigo homing missiles spread' },
            { name: 'MD-1500',   fullName: 'Medusa 1500', dmg: 80,  count: 0,  cost: 1500, color: '#cc00ff', unlocked: false, desc: 'Splits into smaller missiles' },
            { name: 'NK-3000',   fullName: 'Nuke 3000',   dmg: 300, count: 0,  cost: 3000, color: '#ff0000', unlocked: false, desc: 'Devastating nuclear missile' },
        ];

        // Droids — 4 types
        this.droidTypes = [
            { name: 'Anti-Laser', type: 'anti-laser', cost: 3000,  owned: false, desc: 'Deflects incoming enemy lasers' },
            { name: 'Air-Raid',   type: 'air-raid',   cost: 5000,  owned: false, desc: 'Auto-fires at nearest enemy' },
            { name: 'Repair',     type: 'repair',     cost: 8000,  owned: false, desc: 'Slowly repairs armor (stationary)' },
            { name: 'Shield',     type: 'shield',     cost: 12000, owned: false, desc: 'Absorbs incoming damage' },
        ];
        this.droids = [];

        // SECRET WEAPONS SYSTEM
        this.secretWeaponIndex = 0;
        this.secretWeapons = [
            { name: 'ALIEN-FX', type: 'alien-fx', parts: 0, required: 2, unlocked: false, upgradeCost: 50000, desc: 'Experimental green plasma-bolt system' },
            { name: 'OMEGA BEAM', type: 'omega', parts: 0, required: 3, unlocked: false, upgradeCost: 120000, desc: 'High-intensity continuous energy lance' }
        ];

        // FINAL SECRET WEAPON (Managed by boss parts 1-5)
        this.finalSecretParts = 0; // Out of 5 (from world 1-5 bosses)
        this.finalSecretUnlocked = false;
        this.finalSecretActive = false;
        this.alienFXActive = false;

        // Timed Secret Weapon System
        this.secretActiveType = null; // 'alien-fx', 'omega', 'hyper-beam'
        this.secretTimer = 0;
        this.secretCooldown = 0;

        // Buffs
        this.immortalTimer = 0;
        this.superlaserTimer = 0;
        this.fireRateBoostTimer = 0;
        this.activePowerups = [];

        // Firing
        this.fireCooldown = 0;
        this.missileCooldown = 0;

        // Position & visuals
        this.width = 40;
        this.height = 50;
        this.x = game.width / 2;
        this.y = game.height - 100;
        this.tilt = 0;
        this.engineFlicker = 0;
        this.shieldPulse = 0;

        // Tier visual palettes
        this.tierColors = [
            { hull: '#1a2a44', accent: '#00aaff', engine: '#ff0055', cockpit: '#00ccff' },
            { hull: '#1a3344', accent: '#00ff88', engine: '#ff4400', cockpit: '#00ff88' },
            { hull: '#2a1a44', accent: '#9900ff', engine: '#ff0088', cockpit: '#cc44ff' },
            { hull: '#3a2a1a', accent: '#ffcc00', engine: '#ff6600', cockpit: '#ffdd44' },
            { hull: '#2a0a0a', accent: '#ff0044', engine: '#ff0000', cockpit: '#ff4466' },
        ];
    }

    get currentShip() { return this.ships[this.shipIndex]; }
    get currentWeapon() { return this.weapons[this.primaryWeaponIndex]; }
    get currentMissile() { return this.missileTypes[this.missileIndex]; }
    get tierPalette() { return this.tierColors[this.shipIndex]; }
    get totalMissiles() { return this.missileTypes.reduce((sum, m) => sum + m.count, 0); }

    applyShipStats() {
        const ship = this.currentShip;
        this.maxHealth = ship.armor;
        this.maxBattery = ship.battery;
        this.speed = ship.speed * 2.5; // Maintain increased WASD sensitivity
        if (this.health > this.maxHealth) this.health = this.maxHealth;
        if (this.battery > this.maxBattery) this.battery = this.maxBattery;
    }

    reset() {
        // Restore battery between levels/restarts.
        this.battery = this.maxBattery;
        // Always centre the ship on the visible canvas
        this.x = this.game.width > 0 ? this.game.width / 2 : window.innerWidth / 2;
        this.y = this.game.height > 0 ? this.game.height - 100 : window.innerHeight - 100;
        this.tilt = 0;
        this.immortalTimer = 0;
        this.superlaserTimer = 0;
        this.fireRateBoostTimer = 0;
        this.activePowerups = [];
        this.alienFXActive = false;
        this.finalSecretActive = false;
        this.fireCooldown = 0;
        this.missileCooldown = 0;
    }

    maxEverything() {
        // Max Ships
        this.ships.forEach(s => s.unlocked = true);
        this.shipIndex = this.ships.length - 1;
        this.applyShipStats();
        this.health = this.maxHealth;
        this.battery = this.maxBattery;

        // Max Lasers
        this.weapons.forEach(w => {
            w.unlocked = true;
            w.lvl = w.maxLvl;
        });

        // Max Rockets
        this.missileTypes.forEach(m => {
            m.unlocked = true;
            m.count = 999;
        });

        // Max Droids
        this.droidTypes.forEach(dt => dt.owned = true);
        this._updateDroids();

        // Max Secrets
        this.secretWeapons.forEach(sw => {
            sw.unlocked = true;
            sw.parts = sw.required;
        });

        // Final Secret Weapon
        this.finalSecretParts = 5;
        this.finalSecretUnlocked = true;
    }

    _updateDroids() {
        this.droids = [];
        const owned = this.droidTypes.filter(d => d.owned);
        if (owned.length === 0) return;
        
        const count = Math.min(owned.length, this.currentShip.droidCells);
        for (let i = 0; i < count; i++) {
            const droidType = owned[i].type;
            const d = new Droid(this.game, this, droidType);
            // Distribute evenly in orbit
            d.orbAngle = (i / count) * Math.PI * 2;
            this.droids.push(d);
        }
    }

    update(dt) {
        const t = dt / 16;

        // Firing cooldowns
        if (this.fireCooldown > 0) this.fireCooldown -= dt;
        if (this.missileCooldown > 0) this.missileCooldown -= dt;

        // Battery regen (only regenerate if we aren't firing)
        const isFiring = this.fireCooldown > 0;
        if (this.battery < this.maxBattery && !isFiring) {
            this.battery += this.batteryRegen * t;
            if (this.battery > this.maxBattery) this.battery = this.maxBattery;
        }

        // Buff timers
        if (this.immortalTimer > 0) this.immortalTimer -= dt;
        if (this.superlaserTimer > 0) this.superlaserTimer -= dt;
        if (this.fireRateBoostTimer > 0) this.fireRateBoostTimer -= dt;
        this.activePowerups = this.activePowerups.filter(p => { p.timer -= dt; return p.timer > 0; });

        // Update HUD for continuous battery regen/drain visualization
        if (this.game.state === 'PLAYING') {
            this.hudUpdateTimer = (this.hudUpdateTimer || 0) + dt;
            if (this.hudUpdateTimer > 200) {
                this.hudUpdateTimer = 0;
                this.game._hudDirty = true;
            }
        }

        // Movement
        const input = this.game.input;
        let moveX = 0, moveY = 0;
        
        // Keyboard mapping
        if (input.isDown('ArrowUp') || input.isDown('KeyW')) moveY -= 1;
        if (input.isDown('ArrowDown') || input.isDown('KeyS')) moveY += 1;
        if (input.isDown('ArrowLeft') || input.isDown('KeyA')) moveX -= 1;
        if (input.isDown('ArrowRight') || input.isDown('KeyD')) moveX += 1;
        
        let usingMouse = false;

        // If no keyboard input, check mouse follow
        if (moveX === 0 && moveY === 0 && input.mouseX !== 0 && input.mouseY !== 0) {
            const dx = input.mouseX - this.x;
            const dy = input.mouseY - this.y;
            const dist = Math.sqrt(dx*dx + dy*dy);
            if (dist > 5) {
                moveX = dx / dist;
                moveY = dy / dist;
                usingMouse = true;
                // Move faster via mouse if distance is large
                const mouseSpeedMult = Math.min(dist / 10, 3); // Faster mouse follow
                moveX *= mouseSpeedMult;
                moveY *= mouseSpeedMult;
            }
        } else if (moveX !== 0 && moveY !== 0) {
            moveX *= 0.707; moveY *= 0.707; 
        }

        this.x += moveX * this.speed * t;
        this.y += moveY * this.speed * t;
        
        // Tilt based on movement
        const targetTilt = moveX * (usingMouse ? 0.1 : 0.25);
        this.tilt += (targetTilt - this.tilt) * 0.15;

        // Clamp
        const m = 20;
        this.x = Math.max(m, Math.min(this.game.width - m, this.x));
        this.y = Math.max(m, Math.min(this.game.height - m, this.y));

        // Firing cooldowns
        if (this.fireCooldown > 0) this.fireCooldown -= dt;
        if (this.missileCooldown > 0) this.missileCooldown -= dt;
        if (this.secretCooldown > 0) this.secretCooldown -= dt;

        if (this.secretTimer > 0 && this.secretTimer !== Infinity) {
            this.secretTimer -= dt;
            if (this.secretTimer <= 0) {
                this.secretActiveType = null;
                this.secretCooldown = 30000;
            }
        }

        // Primary fire
        if (input.isDown('Space') || input.mouseDown) this.firePrimary();
        // Missile fire
        if (input.isDown('ShiftLeft') || input.isDown('ShiftRight') || input.rightMouseDown) this.fireMissile();

        // Weapon switching
        if (input.isPressed('Tab')) this._cycleWeapon();
        if (input.isPressed('KeyQ')) this._cycleMissile();
        if (input.isPressed('KeyE')) this._cycleSecret();

        // Final Secret Weapon usage (Key X)
        if (input.isPressed('KeyX') && this.finalSecretUnlocked) {
            if (this.secretActiveType === 'hyper-beam') {
                this.secretTimer = 0;
                this.secretActiveType = null;
                this.secretCooldown = 0;
            } else {
                this.secretActiveType = 'hyper-beam';
                this.secretTimer = Infinity;
                this.secretCooldown = 0;
                if (this.game.audio) this.game.audio.playPowerup();
            }
        }

        // Secret Weapons usage (Secondary)
        if (input.isPressed('KeyR')) {
            this._fireSecret();
        }

        for (let i = 1; i <= 5; i++) {
            if (input.isPressed(`Digit${i}`) && this.weapons[i-1] && this.weapons[i-1].unlocked) {
                this.primaryWeaponIndex = i - 1;
            }
        }

        // Engine trails
        this.engineFlicker = Math.random();
        if (this.game.state === 'PLAYING' && Math.random() < 0.1) {
            this.game.spawnParticle(this.x + (Math.random()-0.5)*8, this.y + this.height/2 + 5,
                this.tierPalette.engine, 0.5, 2, 0.2, 'trail');
        }

        // Droids
        this.droids.forEach(d => d.update(dt));
        this.shieldPulse += dt / 1000;
    }

    _cycleWeapon() {
        let next = this.primaryWeaponIndex;
        for (let i = 0; i < this.weapons.length; i++) {
            next = (next + 1) % this.weapons.length;
            if (this.weapons[next].unlocked) { this.primaryWeaponIndex = next; break; }
        }
        if (this.game.audio) this.game.audio.playClick();
    }

    _cycleMissile() {
        let next = this.missileIndex;
        for (let i = 0; i < this.missileTypes.length; i++) {
            next = (next + 1) % this.missileTypes.length;
            if (this.missileTypes[next].unlocked && this.missileTypes[next].count > 0) {
                this.missileIndex = next; break;
            }
        }
        if (this.game.audio) this.game.audio.playClick();
    }

    _cycleSecret() {
        let next = this.secretWeaponIndex;
        for (let i = 0; i < this.secretWeapons.length; i++) {
            next = (next + 1) % this.secretWeapons.length;
            if (this.secretWeapons[next].unlocked) {
                this.secretWeaponIndex = next; break;
            }
        }
        if (this.game.audio) this.game.audio.playClick();
    }

    _fireSecret() {
        const sw = this.secretWeapons[this.secretWeaponIndex];
        if (!sw.unlocked) return;

        if (this.secretActiveType === sw.type) {
            // Same weapon pressed again — toggle off
            this.secretTimer = 0;
            this.secretActiveType = null;
            this.secretCooldown = 30000;
            return;
        }

        // If hyper-beam (X) is active, can't use R-weapons
        if (this.secretActiveType === 'hyper-beam') return;

        if (this.secretCooldown > 0) return;

        // If another R-weapon was running, cancel it first then start new one
        this.secretActiveType = sw.type; // 'alien-fx' or 'omega'
        this.secretTimer = 10000;
        this.secretCooldown = 0;
        if (this.game.audio) this.game.audio.playPowerup();
    }

    firePrimary() {
        if (this.fireCooldown > 0) return;

        // Active Secret Weapon override
        if (this.secretActiveType) {
            let cost = 0;
            let cooldown = 0;

            if (this.secretActiveType === 'hyper-beam') {
                cost = 50;      // Highest plasma cost
                cooldown = 600; // Slowest fire rate (float and emit)
            } else if (this.secretActiveType === 'omega') {
                cost = 25;      // Medium cost
                cooldown = 700; // Slightly slower — fewer bubbles, but each emits 1 laser
            } else if (this.secretActiveType === 'alien-fx') {
                cost = 10;      // Lowest cost
                cooldown = 250; // Faster fire rate, auto-aim single bolts
            }

            if (this.game.plasma >= cost) {
                this.game.plasma -= cost;
                this.fireCooldown = cooldown;

                if (this.secretActiveType === 'hyper-beam') {
                    // Large green bubble, 3 auto-targeting lasers
                    this.game.projectiles.push(new Projectile(this.game, this.x, this.y-40, 0, -1, 3, 80, true, 'hyper-bubble', '#00ffaa'));
                    if (this.game.audio) this.game.audio.playLaser(1);
                } else if (this.secretActiveType === 'omega') {
                    // Smaller purple bubble, 1 auto-targeting laser
                    this.game.projectiles.push(new Projectile(this.game, this.x, this.y-40, 0, -1, 3, 55, true, 'omega-bubble', '#dd00ff'));
                    if (this.game.audio) this.game.audio.playLaser(1);
                } else if (this.secretActiveType === 'alien-fx') {
                    // Auto-aim single green bolt at nearest enemy
                    let target = null;
                    let closestDist = Infinity;
                    this.game.enemies.forEach(e => {
                        if (e.isDead) return;
                        const dx = e.x - this.x;
                        const dy = e.y - this.y;
                        const dist = dx*dx + dy*dy;
                        if (dist < closestDist) { closestDist = dist; target = e; }
                    });
                    if (target) {
                        const dx = target.x - this.x;
                        const dy = target.y - this.y;
                        const len = Math.sqrt(dx*dx + dy*dy);
                        const p = new Projectile(this.game, this.x, this.y-20, dx/len, dy/len, 18, 40, true, 'plasma-bolt', '#00ff44');
                        p.homing = true;
                        p.homingStrength = 0.12;
                        this.game.projectiles.push(p);
                    } else {
                        // No enemies, shoot straight up
                        this.game.projectiles.push(new Projectile(this.game, this.x, this.y-20, 0, -1, 18, 40, true, 'plasma-bolt', '#00ff44'));
                    }
                    if (this.game.audio) this.game.audio.playLaser(1);
                }
                return;
            } else {
                // Out of plasma, turn off mode
                this.secretTimer = 0;
                this.secretActiveType = null;
                this.secretCooldown = 30000;
            }
        }

        const weapon = this.currentWeapon;
        const isSuper = this.superlaserTimer > 0;
        
        // Energy consumption increases with ship levels and weapon levels
        const shipMultiplier = 1 + (this.shipIndex * 0.25); // +25% per ship tier
        const weaponMultiplier = 1 + (weapon.lvl - 1) * 0.35; // +35% per weapon level
        const cost = isSuper ? 0 : weapon.energyCost * shipMultiplier * weaponMultiplier;
        
        const rateMultiplier = isSuper ? 0.5 : (this.fireRateBoostTimer > 0 ? 0.6 : 1);

        if (this.battery >= cost) {
            this.battery -= cost;
            this.fireCooldown = weapon.baseRate * rateMultiplier;
            const { x, y } = this;
            const dmg = (isSuper ? weapon.baseDmg * 2 : weapon.baseDmg) * (1 + (weapon.lvl - 1) * 0.4);
            const color = isSuper ? '#cc00ff' : weapon.color;
            const lvl = weapon.lvl;

            switch (this.primaryWeaponIndex) {
                case 0: // DR-70 — Driller: straight bullets, more with level
                    this._fireDriller(Projectile, x, y, dmg, color, lvl);
                    break;
                case 1: // SPR-95 — Spreader: wide fan pattern
                    this._fireSpreader(Projectile, x, y, dmg, color, lvl);
                    break;
                case 2: // LTN-120 — Lightning: continuous auto-locking beams
                    this._fireLightning(Projectile, x, y, dmg, color, lvl);
                    break;
                case 3: // CR-145 — Crusher: homing purple lasers
                    this._fireCrusher(Projectile, x, y, dmg, color, lvl);
                    break;
                case 4: // FT-170 — Flame Thrower: short-long range flames
                    this._fireFlame(Projectile, x, y, dmg, color, lvl);
                    break;
            }
            if (this.game.audio) this.game.audio.playLaser(0.8 + this.primaryWeaponIndex * 0.15);
        }
    }

    _fireDriller(P, x, y, dmg, col, lvl) {
        // Lvl 1: 1 bullet, 2: 2 side, 3: 3 (center+sides), 4: 5 spread, 5: 9 bullets
        const bullets = [1, 2, 3, 5, 9][lvl - 1];
        if (bullets === 1) {
            this.game.projectiles.push(new P(this.game, x, y-25, 0, -1, 10, dmg, true, 'laser', col));
        } else if (bullets === 2) {
            this.game.projectiles.push(new P(this.game, x-8, y-15, 0, -1, 10, dmg, true, 'laser', col));
            this.game.projectiles.push(new P(this.game, x+8, y-15, 0, -1, 10, dmg, true, 'laser', col));
        } else {
            const half = Math.floor(bullets / 2);
            for (let i = -half; i <= half; i++) {
                const spread = i * 0.08;
                this.game.projectiles.push(new P(this.game, x + i*6, y-20, spread, -1, 10, dmg*0.8, true, 'laser', col));
            }
        }
    }

    _fireSpreader(P, x, y, dmg, col, lvl) {
        const count = 3 + lvl * 2; // 5,7,9,11,13
        const halfAngle = 0.4 + lvl * 0.1;
        for (let i = 0; i < count; i++) {
            const angle = -halfAngle + (i / (count-1)) * halfAngle * 2;
            this.game.projectiles.push(new P(this.game, x, y-20, Math.sin(angle), -Math.cos(angle), 9, dmg*0.6, true, 'laser-spread', col));
        }
    }

    _fireLightning(P, x, y, dmg, col, lvl) {
        // level 1 = 1 laser, level 4 = 4 lasers, level 5 = 5 lasers
        const numTargets = Math.min(lvl, 5);
        // Find closest enemies
        const targets = [...this.game.enemies].filter(e => !e.isDead && e.y < this.game.height)
            .sort((a,b) => {
                const da = (a.x-x)**2 + (a.y-y)**2;
                const db = (b.x-x)**2 + (b.y-y)**2;
                return da - db;
            }).slice(0, numTargets);
        
        if (targets.length === 0) {
            // fire straight up as a missed beam
            const p = new P(this.game, x, y-25, 0, -1, 0, dmg, true, 'lightning', col);
            p.life = 0.15; // 150ms lifetime for drawing
            this.game.projectiles.push(p);
        } else {
            // Switch targets instantly and fire simultaneously
            targets.forEach(t => {
                const p = new P(this.game, x, y-15, 0, 0, 0, dmg, true, 'lightning', col);
                p.target = t; // Follow target!
                p.life = 0.15; // render for 150ms
                this.game.projectiles.push(p);
                // Lightning is hitscan! We deal damage INSTANTLY
                t.takeDamage(dmg);
                this.game.spawnExplosion(t.x + (Math.random()-0.5)*20, t.y + (Math.random()-0.5)*20, col, 3);
            });
        }
    }

    _fireCrusher(P, x, y, dmg, col, lvl) {
        const count = Math.min(lvl, 3);
        for (let i = 0; i < count; i++) {
            const spread = (i - (count-1)/2) * 0.15;
            const p = new P(this.game, x + (i-(count-1)/2)*12, y-20, spread, -1, 7, dmg, true, 'plasma-bolt', col);
            p.homing = true;
            p.homingStrength = 0.04 + lvl * 0.01;
            this.game.projectiles.push(p);
        }
    }

    _fireFlame(P, x, y, dmg, col, lvl) {
        // Short range at lvl 1, long at lvl 5
        const range = 4 + lvl * 1.5;
        const count = 2 + lvl;
        for (let i = 0; i < count; i++) {
            const spread = (Math.random() - 0.5) * (0.3 + lvl * 0.05);
            const p = new P(this.game, x + (Math.random()-0.5)*10, y-15, spread, -1, range, dmg*0.5, true, 'energy-wave', col);
            this.game.projectiles.push(p);
        }
    }

    fireMissile() {
        if (this.missileCooldown > 0) return;
        const missile = this.currentMissile;
        if (!missile.unlocked || missile.count <= 0) return;

        missile.count--;
        this.missileCooldown = 600;

        switch (this.missileIndex) {
            case 0: // STR-200: Two straight missiles
                this.game.projectiles.push(new Projectile(this.game, this.x-12, this.y-10, 0, -1.5, 10, missile.dmg, true, 'missile', missile.color));
                this.game.projectiles.push(new Projectile(this.game, this.x+12, this.y-10, 0, -1.5, 10, missile.dmg, true, 'missile', missile.color));
                break;
            case 1: { // SMRT-500: Single homing
                const p = new Projectile(this.game, this.x, this.y-20, 0, -1.5, 10, missile.dmg, true, 'missile', missile.color);
                p.homing = true; p.homingStrength = 0.05;
                this.game.projectiles.push(p);
                break;
            }
            case 2: // SWR-1000: 25 spread homing
                for (let i = 0; i < 25; i++) {
                    const angle = (i / 25) * Math.PI - Math.PI/2;
                    const p = new Projectile(this.game, this.x, this.y-10, Math.cos(angle)*0.3, -1+Math.sin(angle)*0.3, 8, missile.dmg, true, 'missile-cluster', missile.color);
                    p.homing = true; p.homingStrength = 0.04;
                    this.game.projectiles.push(p);
                }
                break;
            case 3: { // MD-1500: Splits into sub-missiles
                const p = new Projectile(this.game, this.x, this.y-20, 0, -1.5, 9, missile.dmg, true, 'missile', missile.color);
                p.homing = true; p.homingStrength = 0.03;
                p.splitsAt = 200; // splits after traveling
                this.game.projectiles.push(p);
                break;
            }
            case 4: { // NK-3000: Big nuke
                const p = new Projectile(this.game, this.x, this.y-20, 0, -1.2, 8, missile.dmg, true, 'missile-nuke', missile.color);
                p.homing = true; p.homingStrength = 0.02;
                this.game.projectiles.push(p);
                break;
            }
        }
        if (this.game.audio) this.game.audio.playMissile();
        this.game._hudDirty = true;
    }

    takeDamage(amount) {
        if (this.immortalTimer > 0) return;
        // Shield droid absorbs
        const sd = this.droids.find(d => d.type === 'shield');
        if (sd && sd.shieldHP > 0) {
            sd.shieldHP -= amount;
            if (sd.shieldHP < 0) { amount = -sd.shieldHP; sd.shieldHP = 0; } else amount = 0;
        }
        this.health -= amount;
        if (this.game.audio && amount > 0) this.game.audio.playHit();
        if (this.game.screenShake !== undefined) this.game.screenShake = Math.min(15, this.game.screenShake + amount * 0.003);

        if (this.health <= 0) {
            this.health = 0;
            this.lives--;
            this.game.spawnExplosion(this.x, this.y, '#ff0044', 15);
            if (this.lives > 0) {
                this.health = this.maxHealth * 0.5;
                this.immortalTimer = 3000;
                this.activePowerups.push({ type: 'immortality', timer: 3000, maxTimer: 3000 });
            } else {
                this.game.gameOver();
            }
        }
        this.game._hudDirty = true;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.tilt);

        const w = 60 + this.shipIndex * 12; // Wider base for aesthetic detail
        const h = 75 + this.shipIndex * 15;
        const pal = this.tierPalette;
        const isImmortal = this.immortalTimer > 0;
        const isSuper = this.superlaserTimer > 0;

        // Shield bubble
        if (isImmortal) {
            ctx.globalAlpha = 0.2 + Math.sin(this.shieldPulse * 8) * 0.1;
            ctx.strokeStyle = '#ffd700';
            ctx.lineWidth = 3;
            ctx.shadowBlur = 25;
            ctx.shadowColor = '#ffd700';
            ctx.beginPath();
            ctx.ellipse(0, 0, w * 0.75, h * 0.65, 0, 0, Math.PI * 2);
            ctx.stroke();
            
            // Hex grid inside shield
            for (let i = 0; i < 6; i++) {
                const a = (i/6)*Math.PI*2 + this.shieldPulse*2;
                ctx.globalAlpha = 0.15;
                ctx.beginPath();
                ctx.arc(Math.cos(a)*w*0.5, Math.sin(a)*h*0.4, 8, 0, Math.PI*2);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }

        // Super aura
        if (isSuper) {
            ctx.globalAlpha = 0.15 + Math.sin(this.shieldPulse*6)*0.1;
            ctx.fillStyle = '#9900ff';
            ctx.shadowBlur = 35;
            ctx.shadowColor = '#9900ff';
            ctx.beginPath();
            ctx.ellipse(0, 0, w*0.7, h*0.6, 0, 0, Math.PI*2);
            ctx.fill();
            ctx.globalAlpha = 1;
        }

        // Alien-FX Body modifications
        if (this.alienFXActive) {
            ctx.shadowBlur = 40;
            ctx.shadowColor = '#00ff44';
            ctx.fillStyle = 'rgba(0, 255, 68, 0.15)';
            ctx.beginPath();
            ctx.ellipse(0, -h*0.1, w*0.6, h*0.4, 0, 0, Math.PI*2);
            ctx.fill();
            
            // Draw mysterious alien bio-mechanical spines
            ctx.strokeStyle = '#00ff44';
            ctx.lineWidth = 2;
            ctx.globalAlpha = 0.8;
            for(let sx of [-1, 1]) {
                ctx.beginPath();
                ctx.moveTo(sx*w*0.2, -h*0.3);
                ctx.lineTo(sx*w*0.4, -h*0.5);
                ctx.lineTo(sx*w*0.3, -h*0.1);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }

        // Engine glow
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = pal.engine;
        ctx.shadowColor = pal.engine;
        ctx.shadowBlur = 20 + this.engineFlicker * 15;
        const thrustLen = 20 + Math.random()*15 + this.engineFlicker*10;
        
        // Main Thruster
        ctx.beginPath();
        ctx.moveTo(-12, h*0.35); 
        ctx.lineTo(12, h*0.35);
        ctx.lineTo(0, h*0.35 + thrustLen);
        ctx.closePath();
        ctx.fill();

        // Secondary Thrusters
        if (this.shipIndex >= 1) {
            const st = thrustLen * 0.7;
            [-1,1].forEach(s => {
                ctx.beginPath();
                ctx.moveTo(s*w*0.3-6, h*0.25); 
                ctx.lineTo(s*w*0.3+6, h*0.25);
                ctx.lineTo(s*w*0.3, h*0.25 + st);
                ctx.closePath();
                ctx.fill();
            });
        }
        ctx.globalAlpha = 1;

        ctx.shadowBlur = 0;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';

        // Extruded base for 3D effect
        for (let i = 0; i < 4; i++) {
            ctx.save();
            ctx.translate(0, i * 1.5);
            ctx.fillStyle = this._lighten(pal.hull, 0.4);
            ctx.beginPath();
            ctx.moveTo(0, -h*0.5); ctx.lineTo(w*0.1, -h*0.3); ctx.lineTo(w*0.4, -h*0.1); 
            ctx.lineTo(w*0.5, h*0.2); ctx.lineTo(w*0.25, h*0.15); ctx.lineTo(w*0.2, h*0.4); 
            ctx.lineTo(w*0.1, h*0.35); ctx.lineTo(0, h*0.45); ctx.lineTo(-w*0.1, h*0.35);
            ctx.lineTo(-w*0.2, h*0.4); ctx.lineTo(-w*0.25, h*0.15); ctx.lineTo(-w*0.5, h*0.2);
            ctx.lineTo(-w*0.4, -h*0.1); ctx.lineTo(-w*0.1, -h*0.3);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        // Detailed Hull Gradient
        const hullGrad = ctx.createLinearGradient(0, -h/2, 0, h/2);
        hullGrad.addColorStop(0, this._lighten(pal.hull, 1.2));
        hullGrad.addColorStop(0.3, pal.hull);
        hullGrad.addColorStop(0.7, this._lighten(pal.hull, 0.8));
        hullGrad.addColorStop(1, pal.hull);
        
        ctx.fillStyle = hullGrad;
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 2;

        ctx.beginPath();
        const shipIdx = Math.min(Math.max(this.shipIndex || 0, 0), 4);
        if (shipIdx === 0) {
            ctx.moveTo(0, -h * 0.5);
            ctx.lineTo(w * 0.12, -h * 0.32); ctx.lineTo(w * 0.45, -h * 0.05);
            ctx.lineTo(w * 0.62, h * 0.18);  ctx.lineTo(w * 0.38, h * 0.12);
            ctx.lineTo(w * 0.28, h * 0.42);  ctx.lineTo(w * 0.1, h * 0.38);
            ctx.lineTo(0, h * 0.48);
            ctx.lineTo(-w * 0.1, h * 0.38);  ctx.lineTo(-w * 0.28, h * 0.42);
            ctx.lineTo(-w * 0.38, h * 0.12); ctx.lineTo(-w * 0.62, h * 0.18);
            ctx.lineTo(-w * 0.45, -h * 0.05);ctx.lineTo(-w * 0.12, -h * 0.32);
        } else if (shipIdx === 1) {
            ctx.moveTo(0, -h * 0.52);
            ctx.lineTo(w * 0.15, -h * 0.35); ctx.lineTo(w * 0.22, -h * 0.42);
            ctx.lineTo(w * 0.25, -h * 0.2);  ctx.lineTo(w * 0.58, -h * 0.08);
            ctx.lineTo(w * 0.72, h * 0.15);  ctx.lineTo(w * 0.45, h * 0.12);
            ctx.lineTo(w * 0.32, h * 0.44);  ctx.lineTo(w * 0.12, h * 0.4);
            ctx.lineTo(0, h * 0.5);
            ctx.lineTo(-w * 0.12, h * 0.4);  ctx.lineTo(-w * 0.32, h * 0.44);
            ctx.lineTo(-w * 0.45, h * 0.12); ctx.lineTo(-w * 0.72, h * 0.15);
            ctx.lineTo(-w * 0.58, -h * 0.08);ctx.lineTo(-w * 0.25, -h * 0.2);
            ctx.lineTo(-w * 0.22, -h * 0.42);ctx.lineTo(-w * 0.15, -h * 0.35);
        } else if (shipIdx === 2) {
            ctx.moveTo(0, -h * 0.55);
            ctx.lineTo(w * 0.18, -h * 0.3);  ctx.lineTo(w * 0.65, -h * 0.12);
            ctx.lineTo(w * 0.8, h * 0.1);    ctx.lineTo(w * 0.52, h * 0.08);
            ctx.lineTo(w * 0.35, h * 0.42);  ctx.lineTo(w * 0.15, h * 0.38);
            ctx.lineTo(0, h * 0.52);
            ctx.lineTo(-w * 0.15, h * 0.38); ctx.lineTo(-w * 0.35, h * 0.42);
            ctx.lineTo(-w * 0.52, h * 0.08); ctx.lineTo(-w * 0.8, h * 0.1);
            ctx.lineTo(-w * 0.65, -h * 0.12);ctx.lineTo(-w * 0.18, -h * 0.3);
        } else if (shipIdx === 3) {
            ctx.moveTo(0, -h * 0.54);
            ctx.lineTo(w * 0.2, -h * 0.38);  ctx.lineTo(w * 0.55, -h * 0.18);
            ctx.lineTo(w * 0.78, h * 0.05);  ctx.lineTo(w * 0.85, h * 0.18);
            ctx.lineTo(w * 0.55, h * 0.15);  ctx.lineTo(w * 0.42, h * 0.45);
            ctx.lineTo(w * 0.18, h * 0.42);  ctx.lineTo(0, h * 0.54);
            ctx.lineTo(-w * 0.18, h * 0.42); ctx.lineTo(-w * 0.42, h * 0.45);
            ctx.lineTo(-w * 0.55, h * 0.15); ctx.lineTo(-w * 0.85, h * 0.18);
            ctx.lineTo(-w * 0.78, h * 0.05); ctx.lineTo(-w * 0.55, -h * 0.18);
            ctx.lineTo(-w * 0.2, -h * 0.38);
        } else {
            ctx.moveTo(0, -h * 0.58);
            ctx.lineTo(w * 0.22, -h * 0.42); ctx.lineTo(w * 0.35, -h * 0.48);
            ctx.lineTo(w * 0.4, -h * 0.22);  ctx.lineTo(w * 0.75, -h * 0.1);
            ctx.lineTo(w * 0.9, h * 0.12);   ctx.lineTo(w * 0.65, h * 0.18);
            ctx.lineTo(w * 0.5, h * 0.48);   ctx.lineTo(w * 0.22, h * 0.44);
            ctx.lineTo(0, h * 0.56);
            ctx.lineTo(-w * 0.22, h * 0.44); ctx.lineTo(-w * 0.5, h * 0.48);
            ctx.lineTo(-w * 0.65, h * 0.18); ctx.lineTo(-w * 0.9, h * 0.12);
            ctx.lineTo(-w * 0.75, -h * 0.1); ctx.lineTo(-w * 0.4, -h * 0.22);
            ctx.lineTo(-w * 0.35, -h * 0.48);ctx.lineTo(-w * 0.22, -h * 0.42);
        }
        ctx.closePath();
        
        ctx.shadowColor = pal.accent;
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0; // Disable heavy shadow for inner details

        // Raised Armor Plating (Inner dark section)
        ctx.fillStyle = this._lighten(pal.hull, 0.6);
        ctx.beginPath();
        ctx.moveTo(0, -h*0.3);
        ctx.lineTo(w*0.15, -h*0.05);
        ctx.lineTo(w*0.1, h*0.25);
        ctx.lineTo(0, h*0.35);
        ctx.lineTo(-w*0.1, h*0.25);
        ctx.lineTo(-w*0.15, -h*0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Mechanical Panel Detailing
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-w*0.15, -h*0.05); ctx.lineTo(w*0.15, -h*0.05); // Cross brace
        ctx.moveTo(-w*0.1, h*0.25); ctx.lineTo(w*0.1, h*0.25); // Rear brace
        ctx.moveTo(0, -h*0.3); ctx.lineTo(0, h*0.35); // Center spine
        // Wing panel lines
        ctx.moveTo(w*0.15, -h*0.05); ctx.lineTo(w*0.35, 0); 
        ctx.moveTo(-w*0.15, -h*0.05); ctx.lineTo(-w*0.35, 0);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Cockpit canopy (Glassy dome)
        const cg = ctx.createRadialGradient(0, -h*0.1, 0, 0, -h*0.1, w*0.15);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.3, pal.cockpit);
        cg.addColorStop(1, this._lighten(pal.hull, 0.4));
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(0, -h*0.05, w*0.12, h*0.18, 0, 0, Math.PI*2);
        ctx.fill();
        
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, -h*0.05, w*0.12, h*0.18, 0, 0, Math.PI*2);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Weapon hardpoints
        const wpnCol = this.alienFXActive ? '#00ff44' : this.currentWeapon.color;
        
        if (this.alienFXActive) {
            // Alien FX front barrels rendering
            ctx.fillStyle = '#003311';
            ctx.strokeStyle = '#00ff44';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.rect(-w*0.1, -h*0.6, w*0.2, h*0.2);
            ctx.fill();
            ctx.stroke();
            
            // Glowing energy core inside the barrel
            ctx.fillStyle = '#00ff44';
            ctx.shadowBlur = 15;
            ctx.shadowColor = '#00ff44';
            ctx.beginPath();
            ctx.arc(0, -h*0.55, w*0.05, 0, Math.PI*2);
            ctx.fill();
            ctx.shadowBlur = 0;
        } else {
            ctx.fillStyle = wpnCol;
            ctx.shadowColor = wpnCol;
            ctx.shadowBlur = 10;
            ctx.globalAlpha = 0.9;
            [-1,1].forEach(s => {
                ctx.beginPath();
                ctx.arc(s*w*0.3, 0, 4, 0, Math.PI*2);
                ctx.fill();
                // Guns jutting out
                ctx.fillRect(s*w*0.3 - 2, -h*0.15, 4, h*0.15);
            });
        }
        ctx.globalAlpha = 1;
        ctx.restore();

        // Droids
        this.droids.forEach(d => d.draw(ctx));

        // Shield Bubble Visual
        if (isImmortal || (this.game.state === 'PLAYING' && this.health > 0 && this.activePowerups.some(p => p.type === 'immortality'))) {
            ctx.save();
            ctx.translate(this.x, this.y);
            const pulse = 1 + Math.sin(this.game.bgTime * 5) * 0.05;
            const shieldR = Math.max(60 + this.shipIndex * 12, 75 + this.shipIndex * 15) * 0.7 * pulse;
            
            const grad = ctx.createRadialGradient(0, 0, shieldR * 0.8, 0, 0, shieldR);
            grad.addColorStop(0, 'rgba(0, 240, 255, 0)');
            grad.addColorStop(0.8, 'rgba(0, 240, 255, 0.1)');
            grad.addColorStop(1, 'rgba(0, 240, 255, 0.4)');
            
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, 0, shieldR, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.strokeStyle = 'rgba(0, 240, 255, 0.6)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.lineDashOffset = -this.game.bgTime * 20;
            ctx.stroke();
            ctx.restore();
        }
    }

    _lighten(hex, f) {
        let r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
        return `rgb(${Math.min(255,Math.floor(r*f))},${Math.min(255,Math.floor(g*f))},${Math.min(255,Math.floor(b*f))})`;
    }
}
