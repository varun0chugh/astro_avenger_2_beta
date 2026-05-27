export class Droid {
    constructor(game, owner, type) {
        this.game = game;
        this.owner = owner;
        this.type = type; // 'anti-laser', 'air-raid', 'repair', 'shield'
        this.isDead = false;
        this.orbAngle = Math.random() * Math.PI * 2;
        this.orbRadius = 60;
        this.orbSpeed = 0.002;
        this.x = owner.x;
        this.y = owner.y;
        this.size = 10;
        this.time = 0;
        this.fireCooldown = 0;
        this.width = 20;
        this.height = 20;
        this.health = 50;
        this.maxHealth = 50;
        
        switch (type) {
            case 'anti-laser':
                this.color = '#00ccff';
                this.orbSpeed = 0.003;
                break;
            case 'air-raid':
                this.color = '#ff6600';
                this.fireRate = 800;
                this.fireCooldown = 0;
                break;
            case 'repair':
                this.color = '#00ff44';
                this.healRate = 2000;
                this.healTimer = 0;
                break;
            case 'shield':
                this.color = '#ffd700';
                this.shieldHP = 30;
                this.maxShieldHP = 30;
                break;
        }
    }

    update(dt) {
        this.time += dt / 1000;
        this.orbAngle += this.orbSpeed * dt;
        
        // Orbit around player
        const targetX = this.owner.x + Math.cos(this.orbAngle) * this.orbRadius;
        const targetY = this.owner.y + Math.sin(this.orbAngle) * this.orbRadius * 0.6;
        this.x += (targetX - this.x) * 0.1;
        this.y += (targetY - this.y) * 0.1;

        switch (this.type) {
            case 'air-raid':
                this.fireCooldown -= dt;
                if (this.fireCooldown <= 0 && this.game.enemies.length > 0) {
                    this.fireCooldown = this.fireRate;
                    this._fireAtNearestEnemy();
                }
                break;
            case 'repair':
                this.healTimer -= dt;
                if (this.healTimer <= 0 && this.owner.health < this.owner.maxHealth) {
                    this.healTimer = this.healRate;
                    this.owner.health = Math.min(this.owner.maxHealth, this.owner.health + 3);
                    this.game.updateHUD();
                    // Heal particle
                    this.game.spawnParticle(this.owner.x, this.owner.y, '#00ff44', 1, 2, 0.5, 'spark');
                }
                break;
            case 'anti-laser':
                // Deflect nearby enemy projectiles
                this.game.projectiles.forEach(p => {
                    if (!p.isPlayerProjectile && !p.isDead) {
                        const dx = p.x - this.x;
                        const dy = p.y - this.y;
                        const dist = Math.sqrt(dx * dx + dy * dy);
                        if (dist < 30) {
                            p.isDead = true;
                            this.game.spawnParticle(p.x, p.y, '#00ccff', 2, 3, 0.3, 'spark');
                            this.game.spawnParticle(p.x, p.y, '#00ccff', 2, 3, 0.3, 'ring');
                        }
                    }
                });
                break;
        }
    }

    _fireAtNearestEnemy() {
        let closest = null;
        let closestDist = Infinity;
        this.game.enemies.forEach(e => {
            if (e.isDead) return;
            const dist = Math.sqrt((e.x - this.x) ** 2 + (e.y - this.y) ** 2);
            if (dist < closestDist) {
                closestDist = dist;
                closest = e;
            }
        });
        if (closest && closestDist < 500) {
            const dx = closest.x - this.x;
            const dy = closest.y - this.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            import('./Projectile.js').then(({ Projectile }) => {
                this.game.projectiles.push(new Projectile(
                    this.game, this.x, this.y, dx / len, dy / len, 8, 8, true, 'laser', this.color
                ));
            });
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);

        const pulse = 1 + Math.sin(this.time * 5) * 0.1;
        const r = this.size * pulse;

        // Glow
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;

        // Mechanical details depending on type
        // Base structure (a sleek metallic volumetric chassis)
        ctx.globalAlpha = 0.9;
        const hullGrad = ctx.createLinearGradient(0, -r*1.5, 0, r*1.5);
        hullGrad.addColorStop(0, '#556677');
        hullGrad.addColorStop(0.5, '#222833');
        hullGrad.addColorStop(1, '#0a101a');

        // Faux 3D extrusion
        for (let i = 0; i < 3; i++) {
            ctx.save();
            ctx.translate(0, i * 1.5);
            ctx.fillStyle = i === 2 ? hullGrad : '#0a101a';
            ctx.strokeStyle = i === 2 ? this.color : 'rgba(0,0,0,0.5)';
            ctx.lineWidth = 1.5;

            // Draw an advanced angled triangular/hex chassis
            ctx.beginPath();
            ctx.moveTo(0, -r*1.8);
            ctx.lineTo(r*1.5, -r*0.5);
            ctx.lineTo(r, r*1.2);
            ctx.lineTo(0, r*1.5);
            ctx.lineTo(-r, r*1.2);
            ctx.lineTo(-r*1.5, -r*0.5);
            ctx.closePath();
            ctx.fill();
            if (i === 2) ctx.stroke();
            ctx.restore();
        }

        // Inner glowing core
        ctx.globalAlpha = 1;
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 20;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
        ctx.fill();

        // Side attachments/thrusters
        ctx.fillStyle = '#0a101a';
        ctx.shadowBlur = 0;
        [-1, 1].forEach(sx => {
            ctx.beginPath();
            ctx.rect(sx * r * 1.2, -r * 0.2, sx * r * 0.6, r * 0.8);
            ctx.fill();
            ctx.stroke();
            
            // Thruster glow
            ctx.fillStyle = this.color;
            ctx.globalAlpha = 0.6;
            ctx.beginPath();
            ctx.arc(sx * r * 1.5, r * 0.6, 2, 0, Math.PI*2);
            ctx.fill();
            ctx.globalAlpha = 1;
        });

        // specific icons / shapes
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${r * 0.7}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const icons = { 'anti-laser': '◇', 'air-raid': '✦', 'repair': '+', 'shield': '◈' };
        ctx.fillText(icons[this.type] || '?', 0, 1);

        // Shield droid special: shield bubble
        if (this.type === 'shield') {
            ctx.globalAlpha = 0.15;
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 2;
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(this.owner.x - this.x, this.owner.y - this.y, 70, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.restore();
    }
}
