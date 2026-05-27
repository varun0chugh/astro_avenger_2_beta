export class Enemy {
    constructor(game, x, y, type = 'scout') {
        this.game = game;
        this.x = x;
        this.y = y;
        this.type = type;
        this.isDead = false;
        this.initialX = x;
        this.time = 0;
        this.fireCooldown = 0;
        this.enteringDone = false;
        this.targetY = 0;

        const ENEMY_DATA = {
            'scout':        { w: 28, h: 28, hp: 25,  spd: 3.5, val: 50,   col: '#ff00ff', canShoot: false },
            'fighter':      { w: 36, h: 38, hp: 60,  spd: 2.8, val: 100,  col: '#ff0055', canShoot: true, fireRate: 2500 },
            'bomber':       { w: 50, h: 50, hp: 400, spd: 1.5, val: 300,  col: '#ffaa00', canShoot: true, fireRate: 3500 },
            'interceptor':  { w: 30, h: 34, hp: 40,  spd: 4.5, val: 80,   col: '#00ff88', canShoot: true, fireRate: 1800 },
            'cruiser':      { w: 55, h: 55, hp: 800, spd: 1.2, val: 400,  col: '#6644ff', canShoot: true, fireRate: 2500 },
            'dreadnought':  { w: 65, h: 60, hp: 2000, spd: 0.8, val: 600,  col: '#ff3300', canShoot: true, fireRate: 1500 },
            'stealth':      { w: 34, h: 36, hp: 50,  spd: 2.2, val: 150,  col: '#00ffee', canShoot: true, fireRate: 3500 },
            'kamikaze':     { w: 22, h: 30, hp: 15,  spd: 7.0, val: 75,   col: '#ffcc00', canShoot: false },
            'sniper':       { w: 40, h: 25, hp: 80,  spd: 1.0, val: 200,  col: '#ffffff', canShoot: true, fireRate: 4000 },
        };

        const data = ENEMY_DATA[type] || ENEMY_DATA['scout'];
        this.width = data.w;
        this.height = data.h;
        this.health = data.hp;
        this.maxHealth = data.hp;
        this.speed = data.spd;
        this.value = data.val;
        this.color = data.col;
        this.canShoot = data.canShoot;
        this.fireRate = data.fireRate || 3000;
        this.fireCooldown = Math.random() * this.fireRate;
    }

    takeDamage(amount) {
        this.health -= amount;
        // Hit flash
        this.hitFlash = 0.1;
        if (this.game.audio) this.game.audio.playHit();
        
        if (this.health <= 0) {
            this.health = 0;
            this.isDead = true;
            this.game.addPlasma(this.value);
            
            // Explosion
            this.game.spawnExplosion(this.x, this.y, this.color, 8);
            this.game.spawnParticle(this.x, this.y, '#ffffff', 1, 4, 0.4, 'ring');
            for (let i = 0; i < 3; i++) {
                this.game.spawnParticle(
                    this.x + (Math.random()-0.5)*20, 
                    this.y + (Math.random()-0.5)*20, 
                    '#666666', 2, 3, 0.6, 'debris'
                );
            }
            if (this.game.audio) this.game.audio.playExplosion(this.width / 40);

            // Powerup drops (25% chance)
            if (Math.random() < 0.25) {
                const dropTypes = ['plasma','plasma','plasma','repair','energy','missiles','immortality','superlaser','life','firerate'];
                const selected = dropTypes[Math.floor(Math.random() * dropTypes.length)];
                import('./Powerup.js').then(({ Powerup }) => {
                    this.game.powerups.push(new Powerup(this.game, this.x, this.y, selected));
                });
            }
        }
    }

    update(dt) {
        this.time += dt / 1000;
        const t = dt / 16;

        if (this.hitFlash > 0) this.hitFlash -= dt / 1000;

        // Basic downward movement
        this.y += this.speed * t;

        // Movement pattern by type
        switch (this.type) {
            case 'scout':
                this.x = this.initialX + Math.sin(this.time * 4) * 60;
                break;
            case 'fighter':
                if (this.game.player.x > this.x) this.x += this.speed * 0.4 * t;
                if (this.game.player.x < this.x) this.x -= this.speed * 0.4 * t;
                break;
            case 'bomber':
                this.x = this.initialX + Math.sin(this.time * 1.5) * 30;
                break;
            case 'interceptor':
                this.x = this.initialX + Math.sin(this.time * 6) * 80;
                break;
            case 'cruiser':
                this.x = this.initialX + Math.sin(this.time * 0.8) * 100;
                break;
            case 'dreadnought':
                this.x = this.initialX + Math.sin(this.time * 0.5) * 40;
                break;
            case 'stealth':
                this.x = this.initialX + Math.sin(this.time * 2) * 40;
                if (this.game.player.x > this.x) this.x += this.speed * 0.2 * t;
                if (this.game.player.x < this.x) this.x -= this.speed * 0.2 * t;
                break;
            case 'kamikaze':
                if (this.game.player.x > this.x) this.x += this.speed * 0.8 * t;
                if (this.game.player.x < this.x) this.x -= this.speed * 0.8 * t;
                this.y += this.speed * this.time * 0.5 * t; // Accelerates down
                break;
            case 'sniper':
                this.y -= this.speed * t; // Cancel base movement
                if (this.y < 120) this.y += this.speed * t * 2;
                else this.y = 120 + Math.sin(this.time * 0.5) * 10;
                if (this.game.player.x > this.x) this.x += this.speed * 0.3 * t;
                if (this.game.player.x < this.x) this.x -= this.speed * 0.3 * t;
                break;
        }

        // Shooting
        if (this.canShoot && this.y > 50 && this.y < this.game.height - 100) {
            this.fireCooldown -= dt;
            if (this.fireCooldown <= 0) {
                this.fireCooldown = this.fireRate;
                this._fire();
            }
        }

        if (this.y > this.game.height + this.height) {
            this.isDead = true;
        }
    }

    _fire() {
        const dx = this.game.player.x - this.x;
        const dy = this.game.player.y - this.y;
        const len = Math.sqrt(dx * dx + dy * dy);
        if (len === 0) return;

        import('./Projectile.js').then(({ Projectile }) => {
            if (this.type === 'bomber') {
                // Homing missile
                this.game.projectiles.push(new Projectile(
                    this.game, this.x, this.y + this.height / 2,
                    dx / len, dy / len, 4, 15, false, 'enemy-missile', this.color
                ));
            } else if (this.type === 'cruiser') {
                // Two homing missiles
                for (let i = -1; i <= 1; i += 2) {
                    const angle = Math.atan2(dy, dx) + i * 0.2;
                    this.game.projectiles.push(new Projectile(
                        this.game, this.x + i * 15, this.y + this.height / 2,
                        Math.cos(angle), Math.sin(angle), 4, 15, false, 'enemy-missile', this.color
                    ));
                }
            } else if (this.type === 'dreadnought') {
                // Massive Plasma Spread
                for (let i = -2; i <= 2; i++) {
                    const angle = Math.atan2(dy, dx) + i * 0.15;
                    this.game.projectiles.push(new Projectile(
                        this.game, this.x, this.y + this.height / 2,
                        Math.cos(angle), Math.sin(angle), 4, 8, false, 'enemy-plasma', this.color
                    ));
                }
            } else if (this.type === 'stealth') {
                // Wide split shot
                for (let i = -1; i <= 1; i += 2) {
                    const angle = Math.atan2(dy, dx) + i * 0.3;
                    this.game.projectiles.push(new Projectile(
                        this.game, this.x, this.y + this.height / 2,
                        Math.cos(angle), Math.sin(angle), 5, 5, false, 'enemy-laser', this.color
                    ));
                }
            } else if (this.type === 'sniper') {
                // High damage, fast shot
                this.game.projectiles.push(new Projectile(
                    this.game, this.x, this.y + this.height / 2,
                    dx / len, dy / len, 12, 25, false, 'enemy-laser', '#ffffff'
                ));
            } else {
                // Single aimed shot
                this.game.projectiles.push(new Projectile(
                    this.game, this.x, this.y + this.height / 2,
                    dx / len, dy / len, 5, 6, false, 'enemy-laser', this.color
                ));
            }
        });
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(Math.PI); // Face downward

        const w = this.width;
        const h = this.height;

        // Hit flash
        if (this.hitFlash > 0) {
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, w * 0.7, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
        }

        // Extruded base for 3D effect
        for (let i = 0; i < 4; i++) {
            ctx.save();
            ctx.translate(0, i * 1.5);
            ctx.shadowBlur = i === 3 ? 12 : 0;
            ctx.shadowColor = i === 3 ? this.color : 'transparent';
            ctx.strokeStyle = i === 3 ? this.color : 'rgba(0,0,0,0.5)';
            ctx.lineWidth = 1.5;
            
            // Brighten top layer
            this.currentDrawLayer = i;
            
            switch (this.type) {
                case 'scout': this._drawScout(ctx, w, h); break;
                case 'fighter': this._drawFighter(ctx, w, h); break;
                case 'bomber': this._drawBomber(ctx, w, h); break;
                case 'interceptor': this._drawInterceptor(ctx, w, h); break;
                case 'cruiser': this._drawCruiser(ctx, w, h); break;
                case 'dreadnought': this._drawDreadnought(ctx, w, h); break;
                case 'stealth': this._drawStealth(ctx, w, h); break;
                case 'kamikaze': this._drawKamikaze(ctx, w, h); break;
                case 'sniper': this._drawSniper(ctx, w, h); break;
                default: this._drawScout(ctx, w, h);
            }
            ctx.restore();
        }

        // Stealth ship active camo overlay rendering
        if (this.type === 'stealth') {
            const stealthAlpha = 0.2 + Math.abs(Math.sin(this.time * 2)) * 0.8;
            ctx.globalCompositeOperation = 'destination-in';
            ctx.fillStyle = `rgba(255, 255, 255, ${stealthAlpha})`;
            ctx.fillRect(-w*2, -h*2, w*4, h*4);
            ctx.globalCompositeOperation = 'source-over';
        }

        // Engine glow (all types) drawn once at the bottom
        ctx.shadowBlur = 12;
        ctx.shadowColor = '#ff6600';
        ctx.fillStyle = '#ff4400';
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.moveTo(-w * 0.15, h * 0.35);
        ctx.lineTo(w * 0.15, h * 0.35);
        ctx.lineTo(0, h * 0.5 + 8 + Math.random() * 5);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.restore();

        // Health bar (if damaged, drawn in world space)
        if (this.health < this.maxHealth && this.health > 0) {
            this._drawHealthBar(ctx);
        }
    }

    _drawScout(ctx, w, h) {
            ctx.fillStyle = this._hullColor(this.currentDrawLayer === 3 ? 0.3 : 0.8);
            if (this.currentDrawLayer < 3) ctx.fillStyle = '#111';
            ctx.beginPath();
            ctx.moveTo(0, -h / 2);
            ctx.lineTo(w / 2, h * 0.3);
            ctx.lineTo(w * 0.2, h / 2);
            ctx.lineTo(-w * 0.2, h / 2);
            ctx.lineTo(-w / 2, h * 0.3);
            ctx.closePath();
            ctx.fill();
            if (this.currentDrawLayer === 3) ctx.stroke();
    }

    _drawFighter(ctx, w, h) {
        ctx.fillStyle = this._hullColor(this.currentDrawLayer === 3 ? 0.4 : 0.9);
        if (this.currentDrawLayer < 3) ctx.fillStyle = '#151515';
        ctx.beginPath();
        ctx.moveTo(0, -h / 2);
        ctx.lineTo(w * 0.25, -h * 0.2);
        ctx.lineTo(w / 2, h * 0.1);
        ctx.lineTo(w * 0.6, h * 0.4);
        ctx.lineTo(w * 0.2, h / 2);
        ctx.lineTo(-w * 0.2, h / 2);
        ctx.lineTo(-w * 0.6, h * 0.4);
        ctx.lineTo(-w / 2, h * 0.1);
        ctx.lineTo(-w * 0.25, -h * 0.2);
        ctx.closePath();
        ctx.fill();
        if (this.currentDrawLayer === 3) ctx.stroke();
        
        if (this.currentDrawLayer === 3) {
            // Cockpit
            ctx.fillStyle = this.color;
            ctx.globalAlpha = 0.5;
            ctx.beginPath();
            ctx.ellipse(0, -h * 0.1, w * 0.1, h * 0.12, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
        }
    }

    _drawBomber(ctx, w, h) {
        ctx.fillStyle = this._hullColor(this.currentDrawLayer === 3 ? 0.3 : 0.8);
        if (this.currentDrawLayer < 3) ctx.fillStyle = '#222';
        ctx.beginPath();
        ctx.moveTo(0, -h / 2);
        ctx.lineTo(w * 0.4, -h * 0.1);
        ctx.lineTo(w / 2, h * 0.2);
        ctx.lineTo(w / 2, h * 0.4);
        ctx.lineTo(w * 0.3, h / 2);
        ctx.lineTo(-w * 0.3, h / 2);
        ctx.lineTo(-w / 2, h * 0.4);
        ctx.lineTo(-w / 2, h * 0.2);
        ctx.lineTo(-w * 0.4, -h * 0.1);
        ctx.closePath();
        ctx.fill();
        if (this.currentDrawLayer === 3) ctx.stroke();
        
        if (this.currentDrawLayer === 3) {
            // Payload bay
            ctx.fillStyle = this.color;
            ctx.globalAlpha = 0.3;
            ctx.fillRect(-w * 0.2, 0, w * 0.4, h * 0.25);
            ctx.globalAlpha = 1;
        }
    }

    _drawInterceptor(ctx, w, h) {
        ctx.fillStyle = this._hullColor(this.currentDrawLayer === 3 ? 0.4 : 0.9);
        if (this.currentDrawLayer < 3) ctx.fillStyle = '#181818';
        ctx.beginPath();
        ctx.moveTo(0, -h / 2);
        ctx.lineTo(w * 0.15, -h * 0.3);
        ctx.lineTo(w * 0.5, 0);
        ctx.lineTo(w * 0.3, h * 0.4);
        ctx.lineTo(0, h / 2);
        ctx.lineTo(-w * 0.3, h * 0.4);
        ctx.lineTo(-w * 0.5, 0);
        ctx.lineTo(-w * 0.15, -h * 0.3);
        ctx.closePath();
        ctx.fill();
        if (this.currentDrawLayer === 3) ctx.stroke();
    }

    _drawCruiser(ctx, w, h) {
        ctx.fillStyle = this._hullColor(this.currentDrawLayer === 3 ? 0.3 : 0.8);
        if (this.currentDrawLayer < 3) ctx.fillStyle = '#202025';
        ctx.beginPath();
        ctx.moveTo(0, -h / 2);
        ctx.lineTo(w * 0.3, -h * 0.3);
        ctx.lineTo(w / 2, -h * 0.1);
        ctx.lineTo(w * 0.55, h * 0.2);
        ctx.lineTo(w * 0.4, h / 2);
        ctx.lineTo(-w * 0.4, h / 2);
        ctx.lineTo(-w * 0.55, h * 0.2);
        ctx.lineTo(-w / 2, -h * 0.1);
        ctx.lineTo(-w * 0.3, -h * 0.3);
        ctx.closePath();
        ctx.fill();
        if (this.currentDrawLayer === 3) ctx.stroke();
        
        if (this.currentDrawLayer === 3) {
            // Armor plates
            ctx.strokeStyle = this.color;
            ctx.globalAlpha = 0.3;
            ctx.beginPath();
            ctx.moveTo(-w * 0.3, -h * 0.1);
            ctx.lineTo(w * 0.3, -h * 0.1);
            ctx.moveTo(-w * 0.35, h * 0.15);
            ctx.lineTo(w * 0.35, h * 0.15);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }
    }

    _drawDreadnought(ctx, w, h) {
        ctx.fillStyle = this._hullColor(this.currentDrawLayer === 3 ? 0.3 : 0.8);
        if (this.currentDrawLayer < 3) ctx.fillStyle = '#222';
        // Bulky warship shape
        ctx.beginPath();
        ctx.moveTo(-w * 0.1, -h / 2);
        ctx.lineTo(w * 0.1, -h / 2);
        ctx.lineTo(w * 0.3, -h * 0.3);
        ctx.lineTo(w / 2, -h * 0.1);
        ctx.lineTo(w * 0.55, h * 0.2);
        ctx.lineTo(w / 2, h * 0.4);
        ctx.lineTo(w * 0.3, h / 2);
        ctx.lineTo(-w * 0.3, h / 2);
        ctx.lineTo(-w / 2, h * 0.4);
        ctx.lineTo(-w * 0.55, h * 0.2);
        ctx.lineTo(-w / 2, -h * 0.1);
        ctx.lineTo(-w * 0.3, -h * 0.3);
        ctx.closePath();
        ctx.fill();
        if (this.currentDrawLayer === 3) ctx.stroke();
        
        if (this.currentDrawLayer === 3) {
            // Turret ports
            ctx.fillStyle = this.color;
            ctx.globalAlpha = 0.6;
            [-1, 1].forEach(side => {
                ctx.beginPath();
                ctx.arc(side * w * 0.35, h * 0.1, 4, 0, Math.PI * 2);
                ctx.fill();
            });
            ctx.globalAlpha = 1;
        }
    }

    _drawStealth(ctx, w, h) {
        ctx.fillStyle = this._hullColor(this.currentDrawLayer === 3 ? 0.4 : 0.9);
        if (this.currentDrawLayer < 3) ctx.fillStyle = '#101e1e';
        ctx.beginPath();
        ctx.moveTo(0, -h / 2);
        ctx.lineTo(w / 2, 0);
        ctx.lineTo(w * 0.2, h * 0.4);
        ctx.lineTo(0, h * 0.2);
        ctx.lineTo(-w * 0.2, h * 0.4);
        ctx.lineTo(-w / 2, 0);
        ctx.closePath();
        ctx.fill();
        if (this.currentDrawLayer === 3) ctx.stroke();
    }

    _drawKamikaze(ctx, w, h) {
        ctx.fillStyle = this._hullColor(this.currentDrawLayer === 3 ? 0.3 : 0.8);
        if (this.currentDrawLayer < 3) ctx.fillStyle = '#301000';
        ctx.beginPath();
        ctx.moveTo(0, h / 2); // Sharp nose pointing down
        ctx.lineTo(w / 2, -h / 2);
        ctx.lineTo(0, -h * 0.2);
        ctx.lineTo(-w / 2, -h / 2);
        ctx.closePath();
        ctx.fill();
        if (this.currentDrawLayer === 3) ctx.stroke();
    }

    _drawSniper(ctx, w, h) {
        ctx.fillStyle = this._hullColor(this.currentDrawLayer === 3 ? 0.5 : 1.0);
        if (this.currentDrawLayer < 3) ctx.fillStyle = '#333';
        // Wide, thin shape
        ctx.beginPath();
        ctx.moveTo(0, -h / 2);
        ctx.lineTo(w / 2, -h * 0.2);
        ctx.lineTo(w / 2, h * 0.2);
        ctx.lineTo(w * 0.1, h / 2);
        ctx.lineTo(-w * 0.1, h / 2);
        ctx.lineTo(-w / 2, h * 0.2);
        ctx.lineTo(-w / 2, -h * 0.2);
        ctx.closePath();
        ctx.fill();
        if (this.currentDrawLayer === 3) ctx.stroke();

        // Sniper Laser Eye
        if (this.currentDrawLayer === 3) {
            ctx.fillStyle = '#ffffff';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, h * 0.3, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            
            // Charging laser beam visual
            if (this.fireCooldown < 500) {
                const chargeAlpha = (500 - this.fireCooldown) / 500;
                ctx.strokeStyle = `rgba(255, 255, 255, ${chargeAlpha})`;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(0, h * 0.3);
                ctx.lineTo(0, h * 2);
                ctx.stroke();
            }
        }
    }

    _hullColor(alpha) {
        const r = parseInt(this.color.slice(1, 3), 16);
        const g = parseInt(this.color.slice(3, 5), 16);
        const b = parseInt(this.color.slice(5, 7), 16);
        return `rgba(${r},${g},${b},${alpha})`;
    }

    _drawHealthBar(ctx) {
        const barW = this.width * 0.8;
        const barH = 3;
        const barX = this.x - barW / 2;
        const barY = this.y - this.height / 2 - 8;
        const pct = this.health / this.maxHealth;

        ctx.save();
        ctx.fillStyle = 'rgba(255,0,0,0.3)';
        ctx.fillRect(barX, barY, barW, barH);
        ctx.fillStyle = pct > 0.5 ? '#00ff44' : pct > 0.25 ? '#ffcc00' : '#ff0044';
        ctx.fillRect(barX, barY, barW * pct, barH);
        ctx.restore();
    }
}
