export class Particle {
    constructor(game, x, y, color = '#ffffff', speed = 2, size = 3, life = 1, type = 'spark') {
        this.game = game;
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = size;
        this.initialLife = life;
        this.life = life;
        this.type = type; // 'spark', 'smoke', 'debris', 'ring', 'trail', 'ember'
        this.isDead = false;
        this.rotation = Math.random() * Math.PI * 2;
        this.rotSpeed = (Math.random() - 0.5) * 0.2;
        
        const angle = Math.random() * Math.PI * 2;
        const v = Math.random() * speed;
        this.dx = Math.cos(angle) * v;
        this.dy = Math.sin(angle) * v;

        if (type === 'trail') {
            this.dx = (Math.random() - 0.5) * 0.5;
            this.dy = speed * 0.5 + Math.random() * speed * 0.5;
        }
        if (type === 'ring') {
            this.radius = 2;
            this.maxRadius = size * 8;
            this.dx = 0;
            this.dy = 0;
        }
        if (type === 'debris') {
            this.width = size * (1 + Math.random());
            this.height = size * (0.5 + Math.random() * 0.5);
        }
    }

    update(dt) {
        this.life -= dt / 1000;
        if (this.life <= 0) { this.isDead = true; return; }
        
        const t = dt / 16;
        this.x += this.dx * t;
        this.y += this.dy * t;
        this.rotation += this.rotSpeed * t;

        switch (this.type) {
            case 'spark':
                this.dx *= 0.96;
                this.dy *= 0.96;
                break;
            case 'smoke':
                this.dx *= 0.92;
                this.dy *= 0.92;
                this.dy -= 0.02 * t; // float up
                this.size += 0.05 * t;
                break;
            case 'debris':
                this.dy += 0.05 * t; // gravity
                this.dx *= 0.99;
                break;
            case 'trail':
                this.dx *= 0.95;
                this.size *= 0.97;
                break;
            case 'ring':
                this.radius += (this.maxRadius - this.radius) * 0.1 * t;
                break;
            case 'ember':
                this.dx += (Math.random() - 0.5) * 0.3;
                this.dy += (Math.random() - 0.5) * 0.3;
                this.dx *= 0.95;
                this.dy *= 0.95;
                break;
        }
    }

    draw(ctx) {
        const alpha = Math.max(0, this.life / this.initialLife);
        ctx.save();
        ctx.globalAlpha = alpha;

        switch (this.type) {
            case 'spark':
                // Draw outer glow (extremely fast alternative to shadowBlur)
                ctx.fillStyle = this.color;
                ctx.globalAlpha = alpha * 0.25;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size * alpha * 2.5, 0, Math.PI * 2);
                ctx.fill();

                // Draw core
                ctx.globalAlpha = alpha;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size * alpha, 0, Math.PI * 2);
                ctx.fill();
                break;

            case 'smoke':
                const smokeAlpha = alpha * 0.4;
                ctx.globalAlpha = smokeAlpha;
                ctx.fillStyle = this.color;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
                ctx.fill();
                break;

            case 'debris':
                ctx.translate(this.x, this.y);
                ctx.rotate(this.rotation);
                ctx.fillStyle = this.color;
                ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
                break;

            case 'trail':
                // Draw outer glow
                ctx.fillStyle = this.color;
                ctx.globalAlpha = alpha * 0.25;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size * alpha * 2.5, 0, Math.PI * 2);
                ctx.fill();

                // Draw core
                ctx.globalAlpha = alpha;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size * alpha, 0, Math.PI * 2);
                ctx.fill();
                break;

            case 'ring':
                // Draw outer glow ring
                ctx.strokeStyle = this.color;
                ctx.globalAlpha = alpha * 0.25;
                ctx.lineWidth = 4 * alpha;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
                ctx.stroke();

                // Draw core ring
                ctx.globalAlpha = alpha;
                ctx.lineWidth = 2 * alpha;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
                ctx.stroke();
                break;

            case 'ember':
                const currentSize = this.size * (0.5 + alpha * 0.5);
                // Draw outer glow
                ctx.fillStyle = this.color;
                ctx.globalAlpha = alpha * 0.25;
                ctx.beginPath();
                ctx.arc(this.x, this.y, currentSize * 2.5, 0, Math.PI * 2);
                ctx.fill();

                // Draw core
                ctx.globalAlpha = alpha;
                ctx.beginPath();
                ctx.arc(this.x, this.y, currentSize, 0, Math.PI * 2);
                ctx.fill();
                break;
        }
        ctx.restore();
    }
}
