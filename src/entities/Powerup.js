export class Powerup {
    constructor(game, x, y, type) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.type = type; 
        this.isDead = false;
        this.radius = 14;
        this.speed = 1.2;
        this.time = 0;
        this.initialX = x;
        this.pulsePhase = Math.random() * Math.PI * 2;
        this.collected = false;
        this.collectFlash = 0;
        
        // width/height for collision
        this.width = this.radius * 2;
        this.height = this.radius * 2;

        const TYPES = {
            'plasma':      { color: '#00ffff', icon: '◆', label: 'PLASMA' },
            'repair':      { color: '#00ff44', icon: '+', label: 'REPAIR' },
            'energy':      { color: '#ffcc00', icon: '⚡', label: 'ENERGY' },
            'missiles':    { color: '#ff8800', icon: '▲', label: 'AMMO' },
            'immortality': { color: '#ffd700', icon: '★', label: 'SHIELD' },
            'superlaser':  { color: '#cc00ff', icon: '✦', label: 'S.LASER' },
            'life':        { color: '#ff0066', icon: '♥', label: 'LIFE' },
            'firerate':    { color: '#00ccff', icon: '»', label: 'FIRE+' },
        };
        
        const cfg = TYPES[type] || TYPES['plasma'];
        this.color = cfg.color;
        this.icon = cfg.icon;
        this.label = cfg.label;
    }

    update(dt) {
        this.time += dt / 1000;
        this.y += this.speed * (dt / 16);
        this.x = this.initialX + Math.sin(this.time * 2.5) * 20;
        
        if (this.collectFlash > 0) {
            this.collectFlash -= dt / 1000;
        }
        
        if (this.y > this.game.height + 50) {
            this.isDead = true;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        
        const pulse = 1 + Math.sin(this.time * 4 + this.pulsePhase) * 0.15;
        const r = this.radius * pulse;

        // Outer glow ring
        ctx.globalAlpha = 0.2;
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 25;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2);
        ctx.fill();

        // Main orb
        ctx.globalAlpha = 0.8;
        const grad = ctx.createRadialGradient(0, -r * 0.3, 0, 0, 0, r);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.3, this.color);
        grad.addColorStop(1, this._darken(this.color, 0.4));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        // Rotating ring
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.3, r * 0.5, this.time * 2, 0, Math.PI * 2);
        ctx.stroke();

        // Icon
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${r * 0.9}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.icon, 0, 0);

        ctx.restore();
    }

    _darken(hex, amount) {
        let r = parseInt(hex.slice(1, 3), 16);
        let g = parseInt(hex.slice(3, 5), 16);
        let b = parseInt(hex.slice(5, 7), 16);
        r = Math.floor(r * amount);
        g = Math.floor(g * amount);
        b = Math.floor(b * amount);
        return `rgb(${r},${g},${b})`;
    }
}
