export class Projectile {
    constructor(game, x, y, dx, dy, speed, damage, isPlayerProjectile, type = 'laser', color = null) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.dx = dx;
        this.dy = dy;
        this.speed = speed;
        this.damage = damage;
        this.isPlayerProjectile = isPlayerProjectile;
        this.type = type;
        this.isDead = false;
        this.time = 0;
        this.trailTimer = 0;
        
        // Homing for certain missiles
        this.homing = false;
        this.homingStrength = 0;
        this.homingTimer = 0;

        switch (type) {
            case 'laser':
                this.width = 4;
                this.height = 16;
                this.color = color || (isPlayerProjectile ? '#00f0ff' : '#ff3333');
                break;
            case 'laser-heavy':
                this.width = 6;
                this.height = 22;
                this.color = color || '#00ff88';
                break;
            case 'laser-spread':
                this.width = 3;
                this.height = 12;
                this.color = color || '#ffcc00';
                break;
            case 'plasma-bolt':
                this.width = 10;
                this.height = 10;
                this.color = color || '#9900ff';
                break;
            case 'energy-wave':
                this.width = 20;
                this.height = 8;
                this.color = color || '#00ffcc';
                break;
            case 'missile':
                this.width = 6;
                this.height = 18;
                this.color = color || '#ff6600';
                this.homing = true;
                this.homingStrength = 0.03;
                break;
            case 'missile-cluster':
                this.width = 5;
                this.height = 14;
                this.color = color || '#ffcc00';
                break;
            case 'missile-emp':
                this.width = 8;
                this.height = 8;
                this.color = color || '#00ccff';
                this.homing = true;
                this.homingStrength = 0.05;
                break;
            case 'missile-nuke':
                this.width = 10;
                this.height = 24;
                this.color = color || '#ff0000';
                this.homing = true;
                this.homingStrength = 0.02;
                break;
            case 'enemy-laser':
                this.width = 4;
                this.height = 14;
                this.color = color || '#ff3333';
                break;
            case 'enemy-plasma':
                this.width = 8;
                this.height = 8;
                this.color = color || '#ff00ff';
                break;
            case 'enemy-missile':
                this.width = 6;
                this.height = 18;
                this.color = color || '#ff0044';
                this.homing = true;
                this.homingStrength = 0.025;
                break;
            case 'omega-bubble':
                this.width = 20;
                this.height = 20;
                this.color = color || '#ff00ff';
                this.emitterCooldown = 0;
                break;
            case 'hyper-bubble':
                this.width = 30;
                this.height = 30;
                this.color = color || '#00ffaa';
                this.emitterCooldown = 0;
                break;
            case 'boss-beam':
                this.width = 12;
                this.height = 30;
                this.color = color || '#ff0055';
                break;
            default:
                this.width = 4;
                this.height = 16;
                this.color = color || '#ffffff';
        }
    }

    update(dt) {
        this.time += dt / 1000;
        const t = dt / 16;

        // Homing logic
        if (this.homing) {
            if (!this.isPlayerProjectile) {
                this.homingTimer += dt / 1000;
                if (this.homingTimer > 1.0) {
                    this.homing = false; // Track once then miss
                }
            }

            let target = null;
            
            if (this.isPlayerProjectile && this.game.enemies.length > 0) {
                let closestDist = Infinity;
                this.game.enemies.forEach(e => {
                    if (e.isDead) return;
                    const dx = e.x - this.x;
                    const dy = e.y - this.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < closestDist) {
                        closestDist = dist;
                        target = e;
                    }
                });
            } else if (!this.isPlayerProjectile && this.game.player && this.game.player.health > 0) {
                target = this.game.player;
            }

            if (target && this.homing) { // only adjust if still homing
                const dx = target.x - this.x;
                const dy = target.y - this.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                
                if (dist < 400 || !this.isPlayerProjectile) {
                    const angle = Math.atan2(dy, dx);
                    const currentAngle = Math.atan2(this.dy, this.dx);
                    let diff = angle - currentAngle;
                    while (diff > Math.PI) diff -= Math.PI * 2;
                    while (diff < -Math.PI) diff += Math.PI * 2;
                    const newAngle = currentAngle + diff * this.homingStrength;
                    const len = Math.sqrt(this.dx * this.dx + this.dy * this.dy);
                    this.dx = Math.cos(newAngle) * len;
                    this.dy = Math.sin(newAngle) * len;
                }
            }
        }

        if (this.type === 'lightning') {
            this.life -= dt / 1000;
            if (this.life <= 0) {
                this.isDead = true;
            }
            return; // Lightning doesn't move using dx/dy
        }

        this.x += this.dx * this.speed * t;
        this.y += this.dy * this.speed * t;

        // Wobble and Emitter for Bubbles
        if (this.type === 'omega-bubble' || this.type === 'hyper-bubble') {
            this.x += Math.sin(this.time * 5) * 3 * t;
            this.emitterCooldown -= dt;

            // Glow trail particles
            if (Math.random() < 0.4) {
                const pColor = this.type === 'hyper-bubble' ? '#00ffaa' : '#dd00ff';
                this.game.spawnParticle(this.x + (Math.random()-0.5)*8, this.y + (Math.random()-0.5)*8, pColor, 0.8, 3, 0.25, 'spark');
            }

            if (this.emitterCooldown <= 0) {
                this.emitterCooldown = this.type === 'hyper-bubble' ? 200 : 320;
                
                const targets = [];
                this.game.enemies.forEach(e => {
                    if (!e.isDead) {
                        const dx = e.x - this.x;
                        const dy = e.y - this.y;
                        targets.push({ e, dist: dx*dx + dy*dy, dx, dy });
                    }
                });
                
                targets.sort((a, b) => a.dist - b.dist);
                const count = this.type === 'hyper-bubble' ? 3 : 1;
                
                for (let i = 0; i < Math.min(count, targets.length); i++) {
                    const tData = targets[i];
                    const len = Math.sqrt(tData.dist);
                    if (len > 0) {
                        const pColor = this.type === 'hyper-bubble' ? '#00ffaa' : '#dd00ff';
                        const p = new Projectile(this.game, this.x, this.y, tData.dx/len, tData.dy/len, 18, this.damage, true, 'plasma-bolt', pColor);
                        p.homing = true;
                        p.homingStrength = 0.12;
                        this.game.projectiles.push(p);
                    }
                }
                
                if (Math.min(count, targets.length) > 0 && this.game.audio) {
                    this.game.audio.playLaser(1.5);
                }
            }
        }

        // Spawn trail particles for missiles
        if (this.type.startsWith('missile') || this.type === 'enemy-missile') {
            this.trailTimer -= dt;
            if (this.trailTimer <= 0) {
                this.trailTimer = 60;
                this.game.spawnParticle(this.x, this.y + 5, '#ff6600', 1.5, 2, 0.3, 'trail');
            }
        }

        if (this.splitsAt && this.time > 0.4) {
            this.isDead = true;
            for (let i = 0; i < 20; i++) {
                const angle = Math.random() * Math.PI * 2;
                const p = new Projectile(this.game, this.x, this.y, Math.cos(angle)*0.5, Math.sin(angle)*0.5, 8, this.damage * 0.2, true, 'missile-cluster', this.color);
                p.homing = true; p.homingStrength = 0.05;
                this.game.projectiles.push(p);
            }
            this.game.spawnExplosion(this.x, this.y, this.color, 10);
        }

        if (this.x < -80 || this.x > this.game.width + 80 || 
            this.y < -80 || this.y > this.game.height + 80) {
            this.isDead = true;
        }

        // Handle Nuke Explosion
        if (this.isDead && this.type === 'missile-nuke') {
            this.game.enemies.forEach(e => {
                if (!e.isDead) {
                    e.takeDamage(this.damage);
                    this.game.spawnExplosion(e.x, e.y, '#ff0000', 5);
                }
            });
            // Massive explosion visual
            for (let i = 0; i < 30; i++) {
                this.game.spawnParticle(this.game.width / 2 + (Math.random()-0.5)*this.game.width, this.game.height / 2 + (Math.random()-0.5)*this.game.height, '#ff0000', 5, 8, 1, 'spark');
            }
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        
        if (this.type !== 'lightning') {
            const angle = Math.atan2(this.dy, this.dx) + Math.PI / 2;
            ctx.rotate(angle);
        }

        if (['hyper-bubble', 'omega-bubble', 'lightning', 'hyper-beam', 'omega-lance'].includes(this.type)) {
            ctx.shadowBlur = 12;
        } else {
            ctx.shadowBlur = 0;
        }
        ctx.shadowColor = this.color;

        switch (this.type) {
            case 'laser':
            case 'laser-heavy':
            case 'laser-spread':
            case 'enemy-laser':
                this._drawLaser(ctx);
                break;
            case 'plasma-bolt':
            case 'enemy-plasma':
                this._drawPlasmaBolt(ctx);
                break;
            case 'energy-wave':
                this._drawEnergyWave(ctx);
                break;
            case 'boss-beam':
                this._drawBossBeam(ctx);
                break;
            case 'lightning':
                this._drawLightning(ctx);
                break;
            case 'hyper-beam':
                this._drawHyperBeam(ctx);
                break;
            case 'omega-lance':
                this._drawOmegaLance(ctx);
                break;
            case 'omega-bubble':
                this._drawBubble(ctx, '#ff00ff');
                break;
            case 'hyper-bubble':
                this._drawBubble(ctx, '#00ffaa');
                break;
            case 'enemy-missile':
                this._drawMissile(ctx);
                break;
            default:
                if (this.type.startsWith('missile') || this.type === 'enemy-missile') {
                    this._drawMissile(ctx);
                } else {
                    this._drawLaser(ctx);
                }
        }
        ctx.restore();
    }

    _drawLaser(ctx) {
        // Core beam
        const grad = ctx.createLinearGradient(0, -this.height / 2, 0, this.height / 2);
        grad.addColorStop(0, this.color);
        grad.addColorStop(0.5, '#ffffff');
        grad.addColorStop(1, this.color);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, -this.height / 2);
        ctx.lineTo(this.width / 2, -this.height / 4);
        ctx.lineTo(this.width / 2, this.height / 2);
        ctx.lineTo(-this.width / 2, this.height / 2);
        ctx.lineTo(-this.width / 2, -this.height / 4);
        ctx.closePath();
        ctx.fill();

        // Glow core
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-this.width / 4, -this.height / 3, this.width / 2, this.height * 0.6);
    }

    _drawPlasmaBolt(ctx) {
        const r = this.width / 2;
        // Outer glow
        ctx.fillStyle = this.color;
        ctx.globalAlpha = 0.4;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
        ctx.fill();
        // Core
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
    }

    _drawEnergyWave(ctx) {
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, this.width / 2, -Math.PI * 0.3, Math.PI * 0.3);
        ctx.stroke();
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, this.width / 2 + 3, -Math.PI * 0.35, Math.PI * 0.35);
        ctx.stroke();
    }

    _drawMissile(ctx) {
        const w = this.width;
        const h = this.height;
        
        ctx.shadowBlur = 5;
        ctx.shadowColor = this.color;

        // Metallic Gradient Body
        const grad = ctx.createLinearGradient(-w/2, 0, w/2, 0);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.5, '#778899');
        grad.addColorStop(1, '#2f4f4f');
        ctx.fillStyle = grad;
        
        // Faux 3D base layers
        for (let i = 0; i < 2; i++) {
            ctx.save();
            ctx.translate(0, i * 1);
            
            // Detailed Missile Shape
            ctx.beginPath();
            ctx.moveTo(0, -h*0.6); // Sharp Nose
            ctx.lineTo(w/2, -h*0.2); // Upper body width
            ctx.lineTo(w/2, h*0.3); // Main body line
            ctx.lineTo(w*0.8, h*0.5); // Fin out
            ctx.lineTo(w/2, h*0.5); // Fin down
            ctx.lineTo(-w/2, h*0.5); // Bottom cross
            ctx.lineTo(-w*0.8, h*0.5); // Fin out
            ctx.lineTo(-w/2, h*0.3); // Main body line up
            ctx.lineTo(-w/2, -h*0.2); // Upper body width up
            ctx.closePath();
            
            ctx.fillStyle = i === 0 ? '#1f2f2f' : grad;
            ctx.fill();
            ctx.restore();
        }

        // Inner glowing core line
        ctx.fillStyle = this.color;
        ctx.fillRect(-1, -h*0.2, 2, h*0.5);

        // Colored Warhead cap
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(0, -h*0.6);
        ctx.lineTo(w*0.3, -h*0.35);
        ctx.lineTo(-w*0.3, -h*0.35);
        ctx.closePath();
        ctx.fill();

        // High intensity Exhaust
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff6600';
        ctx.fillStyle = '#ffcc00';
        ctx.beginPath();
        ctx.moveTo(-w/2.5, h*0.5);
        ctx.lineTo(w/2.5, h*0.5);
        ctx.lineTo(0, h*0.5 + 8 + Math.random() * 6);
        ctx.closePath();
        ctx.fill();
    }

    _drawBossBeam(ctx) {
        ctx.fillStyle = this.color;
        ctx.globalAlpha = 0.3;
        ctx.fillRect(-this.width, -this.height / 2, this.width * 2, this.height);
        ctx.globalAlpha = 0.7;
        ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-2, -this.height / 2, 4, this.height);
    }

    _drawLightning(ctx) {
        let endX = this.x;
        let endY = -100;
        if (this.target && !this.target.isDead) {
            endX = this.target.x;
            endY = this.target.y;
        }
        
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 3;
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.moveTo(0, 0); 
        
        // Jagged electricity steps
        const tx = endX - this.x;
        const ty = endY - this.y;
        const dist = Math.sqrt(tx*tx + ty*ty);
        const steps = Math.max(3, Math.floor(dist / 20));
        
        for (let i = 1; i < steps; i++) {
            const rx = tx * (i/steps) + (Math.random()-0.5)*30;
            const ry = ty * (i/steps) + (Math.random()-0.5)*30;
            ctx.lineTo(rx, ry);
        }
        ctx.lineTo(tx, ty);
        ctx.stroke();
        
        // Inner white core
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.shadowBlur = 0;
        ctx.stroke();
        
        // Arc connections if multiple targets
        if (this.life > 0.05 && dist > 10) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(tx, ty, 3 + Math.random()*2, 0, Math.PI*2);
            ctx.fill();
        }
    }

    _drawHyperBeam(ctx) {
        const w = 40;
        const h = 800; // Screen height
        
        ctx.save();
        ctx.shadowBlur = 40;
        ctx.shadowColor = '#00ffaa';
        
        // Outer glow
        const grad = ctx.createLinearGradient(-w/2, 0, w/2, 0);
        grad.addColorStop(0, 'rgba(0, 255, 170, 0)');
        grad.addColorStop(0.5, 'rgba(0, 255, 170, 0.6)');
        grad.addColorStop(1, 'rgba(0, 255, 170, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(-w/2, -h, w, h);
        
        // Inner Core
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-w/8, -h, w/4, h);
        
        // Energy surges / lightning bolts inside beam
        ctx.strokeStyle = '#00ffaa';
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.8;
        for(let i=0; i<3; i++) {
            const x = (Math.random()-0.5)*w;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x + (Math.random()-0.5)*20, -h);
            ctx.stroke();
        }
        ctx.restore();
    }

    _drawOmegaLance(ctx) {
        const w = 15;
        const h = 800;
        
        ctx.save();
        ctx.shadowBlur = 50;
        ctx.shadowColor = '#ffffff';
        
        // Solid core
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-w/2, -h, w, h);
        
        // Blue outer pulse
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = '#00aaff';
        ctx.fillRect(-w, -h, w*2, h);
        
        // Scanning rings
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 2;
        const ringY = -((Date.now() / 2) % h);
        ctx.beginPath();
        ctx.moveTo(-w*2, ringY);
        ctx.lineTo(w*2, ringY);
        ctx.stroke();
        
        ctx.restore();
    }

    _drawBubble(ctx, color) {
        const r = this.width / 2;
        ctx.fillStyle = this._getAlphaColor(color, 0.3);
        ctx.shadowBlur = 20;
        ctx.shadowColor = color;
        ctx.beginPath();
        ctx.arc(0, 0, r + Math.sin(this.time * 10) * 3, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.globalAlpha = 1;
    }

    _getAlphaColor(hex, alpha) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgba(${r},${g},${b},${alpha})`;
    }
}
