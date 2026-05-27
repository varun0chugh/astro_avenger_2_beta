export class Boss {
    constructor(game, world) {
        this.game = game;
        this.world = world;
        this.x = game.width / 2;
        this.y = -150;
        this.targetY = 120;
        this.entering = true;
        this.isDead = false;
        this.time = 0;
        this.phase = 0; // 0-2
        this.phaseTimer = 0;
        this.attackTimer = 0;
        this.moveTimer = 0;
        this.moveDir = 1;
        this.turretAngle = 0;

        // Scale with world
        const s = 1 + (world - 1) * 0.3;
        this.width = 120 * s;
        this.height = 80 * s;
        this.maxHealth = 500 * world;
        this.health = this.maxHealth;
        this.speed = 1.5;
        this.value = 2000 * world;

        // Boss color palette per world
        const palettes = [
            { hull: '#334466', accent: '#ff0055', glow: '#ff3377' },
            { hull: '#443355', accent: '#9900ff', glow: '#bb44ff' },
            { hull: '#335544', accent: '#00ff88', glow: '#44ffaa' },
            { hull: '#554433', accent: '#ffcc00', glow: '#ffdd44' },
            { hull: '#553333', accent: '#ff3300', glow: '#ff6644' },
        ];
        this.palette = palettes[(world - 1) % palettes.length];
    }

    update(dt) {
        this.time += dt / 1000;
        const t = dt / 16;

        // Entrance
        if (this.entering) {
            this.y += (this.targetY - this.y) * 0.02 * t;
            if (Math.abs(this.y - this.targetY) < 2) {
                this.y = this.targetY;
                this.entering = false;
            }
            return;
        }

        // Phase transitions
        const healthPct = this.health / this.maxHealth;
        if (healthPct < 0.3) this.phase = 2;
        else if (healthPct < 0.6) this.phase = 1;
        else this.phase = 0;

        // Movement
        this.moveTimer -= dt;
        if (this.moveTimer <= 0) {
            this.moveDir = -this.moveDir;
            this.moveTimer = 2000 + Math.random() * 2000;
        }
        
        const moveSpeed = this.speed * (1 + this.phase * 0.5);
        this.x += this.moveDir * moveSpeed * t;
        if (this.x < this.width / 2 + 30) { this.x = this.width / 2 + 30; this.moveDir = 1; }
        if (this.x > this.game.width - this.width / 2 - 30) { this.x = this.game.width - this.width / 2 - 30; this.moveDir = -1; }

        // Slight vertical bob
        this.y = this.targetY + Math.sin(this.time * 0.8) * 15;

        // Turret tracking
        const dx = this.game.player.x - this.x;
        const dy = this.game.player.y - this.y;
        this.turretAngle = Math.atan2(dy, dx);

        // Attacks
        this.attackTimer -= dt;
        if (this.attackTimer <= 0) {
            this._attack();
            const baseRate = 1500 - this.phase * 400;
            this.attackTimer = baseRate + Math.random() * 500;
        }
    }

    _attack() {
        const patterns = this.phase === 0 
            ? ['spread', 'aimed'] 
            : this.phase === 1 
                ? ['spread', 'aimed', 'spiral']
                : ['spread', 'aimed', 'spiral', 'barrage'];
        
        const pattern = patterns[Math.floor(Math.random() * patterns.length)];

        import('./Projectile.js').then(({ Projectile }) => {
            switch (pattern) {
                case 'aimed':
                    this._fireAimed(Projectile);
                    break;
                case 'spread':
                    this._fireSpread(Projectile);
                    break;
                case 'spiral':
                    this._fireSpiral(Projectile);
                    break;
                case 'barrage':
                    this._fireBarrage(Projectile);
                    break;
            }
        });
    }

    _fireAimed(Projectile) {
        const dx = Math.cos(this.turretAngle);
        const dy = Math.sin(this.turretAngle);
        this.game.projectiles.push(new Projectile(
            this.game, this.x, this.y + this.height / 2, dx, dy, 6, 15, false, 'boss-beam', this.palette.accent
        ));
    }

    _fireSpread(Projectile) {
        for (let i = -2; i <= 2; i++) {
            const angle = this.turretAngle + i * 0.2;
            this.game.projectiles.push(new Projectile(
                this.game, this.x, this.y + this.height / 2,
                Math.cos(angle), Math.sin(angle), 5, 10, false, 'enemy-plasma', this.palette.accent
            ));
        }
    }

    _fireSpiral(Projectile) {
        const count = 8;
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + this.time * 3;
            setTimeout(() => {
                if (this.isDead) return;
                this.game.projectiles.push(new Projectile(
                    this.game, this.x, this.y,
                    Math.cos(angle), Math.sin(angle), 4, 8, false, 'enemy-plasma', this.palette.glow
                ));
            }, i * 50);
        }
    }

    _fireBarrage(Projectile) {
        for (let i = 0; i < 6; i++) {
            setTimeout(() => {
                if (this.isDead) return;
                const offsetX = (Math.random() - 0.5) * this.width;
                this.game.projectiles.push(new Projectile(
                    this.game, this.x + offsetX, this.y + this.height / 2,
                    0, 1, 7, 12, false, 'enemy-laser', this.palette.accent
                ));
            }, i * 80);
        }
    }

    takeDamage(amount) {
        this.health -= amount;
        if (this.health <= 0) {
            this.health = 0;
            this.isDead = true;
            this.game.addPlasma(this.value);
            // Massive explosion
            for (let i = 0; i < 40; i++) {
                setTimeout(() => {
                    const ox = (Math.random() - 0.5) * this.width;
                    const oy = (Math.random() - 0.5) * this.height;
                    this.game.spawnExplosion(this.x + ox, this.y + oy, this.palette.accent, 8);
                    this.game.spawnParticle(this.x + ox, this.y + oy, '#ff6600', 3, 4, 0.8, 'debris');
                }, i * 60);
            }
            this.game.spawnParticle(this.x, this.y, '#ffffff', 1, 5, 0.6, 'ring');
            if (this.game.audio) this.game.audio.playExplosion(3);
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);

        const healthPct = this.health / this.maxHealth;
        const w = this.width;
        const h = this.height;

        // Shield glow when in later phases
        if (this.phase >= 1) {
            ctx.globalAlpha = 0.1 + Math.sin(this.time * 3) * 0.05;
            ctx.fillStyle = this.palette.glow;
            ctx.beginPath();
            ctx.ellipse(0, 0, w * 0.7, h * 0.6, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.globalAlpha = 1;
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.palette.accent;

        // Main hull with faux-3D extrusion
        for (let i = 0; i < 5; i++) {
            ctx.save();
            ctx.translate(0, i * 2);
            
            const isTopLayer = (i === 4);
            // Darker colors for under-layers
            const r = parseInt(this.palette.hull.slice(1,3),16);
            const g = parseInt(this.palette.hull.slice(3,5),16);
            const b = parseInt(this.palette.hull.slice(5,7),16);
            
            ctx.fillStyle = isTopLayer ? this.palette.hull : `rgb(${Math.floor(r*0.6)}, ${Math.floor(g*0.6)}, ${Math.floor(b*0.6)})`;
            ctx.strokeStyle = isTopLayer ? this.palette.accent : 'rgba(0,0,0,0.5)';
            ctx.lineWidth = isTopLayer ? 2 : 1;
            
            ctx.beginPath();
            ctx.moveTo(0, -h / 2);                     // Top center
            ctx.lineTo(w * 0.3, -h * 0.35);
            ctx.lineTo(w / 2, -h * 0.1);               // Right wing root
            ctx.lineTo(w * 0.6, h * 0.1);              // Right wing tip
            ctx.lineTo(w * 0.4, h * 0.3);
            ctx.lineTo(w * 0.2, h / 2);                // Right rear
            ctx.lineTo(-w * 0.2, h / 2);               // Left rear
            ctx.lineTo(-w * 0.4, h * 0.3);
            ctx.lineTo(-w * 0.6, h * 0.1);             // Left wing tip
            ctx.lineTo(-w / 2, -h * 0.1);              // Left wing root
            ctx.lineTo(-w * 0.3, -h * 0.35);
            ctx.closePath();
            ctx.fill();
            if (isTopLayer) ctx.stroke();
            ctx.restore();
        }

        // Hull details - panel lines
        ctx.strokeStyle = this.palette.accent;
        ctx.globalAlpha = 0.3;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-w * 0.15, -h * 0.4);
        ctx.lineTo(-w * 0.15, h * 0.4);
        ctx.moveTo(w * 0.15, -h * 0.4);
        ctx.lineTo(w * 0.15, h * 0.4);
        ctx.moveTo(-w * 0.4, 0);
        ctx.lineTo(w * 0.4, 0);
        ctx.stroke();

        // Cockpit / command bridge
        ctx.globalAlpha = 1;
        const cockpitGrad = ctx.createRadialGradient(0, -h * 0.15, 0, 0, -h * 0.15, w * 0.12);
        cockpitGrad.addColorStop(0, this.palette.glow);
        cockpitGrad.addColorStop(1, this.palette.hull);
        ctx.fillStyle = cockpitGrad;
        ctx.beginPath();
        ctx.ellipse(0, -h * 0.15, w * 0.12, h * 0.15, 0, 0, Math.PI * 2);
        ctx.fill();

        // Turrets (left and right)
        ctx.fillStyle = this.palette.accent;
        [-1, 1].forEach(side => {
            ctx.save();
            ctx.translate(side * w * 0.35, h * 0.1);
            ctx.rotate(this.turretAngle - Math.PI / 2);
            ctx.fillRect(-3, -12, 6, 12);
            ctx.beginPath();
            ctx.arc(0, 0, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // Engine glow
        ctx.shadowColor = this.palette.glow;
        ctx.shadowBlur = 20;
        ctx.fillStyle = this.palette.accent;
        [-w * 0.1, 0, w * 0.1].forEach(ex => {
            ctx.globalAlpha = 0.6 + Math.random() * 0.3;
            ctx.beginPath();
            ctx.moveTo(ex - 6, h / 2);
            ctx.lineTo(ex + 6, h / 2);
            ctx.lineTo(ex, h / 2 + 15 + Math.random() * 10);
            ctx.closePath();
            ctx.fill();
        });

        // Damage sparks
        if (healthPct < 0.5) {
            ctx.globalAlpha = 0.7;
            for (let i = 0; i < 3; i++) {
                if (Math.random() < 0.3) {
                    const sx = (Math.random() - 0.5) * w * 0.8;
                    const sy = (Math.random() - 0.5) * h * 0.8;
                    ctx.fillStyle = '#ff6600';
                    ctx.beginPath();
                    ctx.arc(sx, sy, 2 + Math.random() * 3, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        ctx.restore();

        // Boss health bar at top of screen
        this._drawHealthBar(ctx);
    }

    _drawHealthBar(ctx) {
        const barW = 300;
        const barH = 12;
        const barX = (this.game.width - barW) / 2;
        const barY = 50;
        const pct = Math.max(0, this.health / this.maxHealth);

        ctx.save();
        // Background
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
        ctx.strokeStyle = this.palette.accent;
        ctx.lineWidth = 1;
        ctx.strokeRect(barX - 2, barY - 2, barW + 4, barH + 4);

        // Fill
        const grad = ctx.createLinearGradient(barX, 0, barX + barW * pct, 0);
        grad.addColorStop(0, this.palette.accent);
        grad.addColorStop(1, this.palette.glow);
        ctx.fillStyle = grad;
        ctx.fillRect(barX, barY, barW * pct, barH);

        // Label
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`BOSS — WORLD ${this.world}`, this.game.width / 2, barY - 8);

        ctx.restore();
    }
}
