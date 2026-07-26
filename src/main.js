import { Game } from './Game.js';
import { AudioManager } from './AudioManager.js';
import { Droid } from './entities/Droid.js';

let game;
let audio;
let garageShipAngle = 0;
let garageAnimFrame = null;
let garageMouseX = 0;
let garageMouseY = 0;
let targetGarageRotationX = 0;
let targetGarageRotationY = 0;
let currentGarageRotationX = 0;
let currentGarageRotationY = 0;

document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('gameCanvas');

    // IMPORTANT: Size canvas BEFORE creating Game so stars/nebula init in the right space
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    audio = new AudioManager();
    game = new Game(canvas);
    game.audio = audio;

    window.addEventListener('resize', () => resizeCanvas(canvas));

    // Audio unlock on first interaction
    const unlockAudio = () => {
        audio.init();
        audio.resume();
        audio.startMusic();
        document.removeEventListener('click', unlockAudio);
        document.removeEventListener('keydown', unlockAudio);
    };
    document.addEventListener('click', unlockAudio);
    document.addEventListener('keydown', unlockAudio);

    // ===== MAIN MENU =====
    document.getElementById('start-btn').addEventListener('click', () => {
        document.getElementById('main-menu').classList.remove('active');
        game.triggerShop();
    });

    document.getElementById('garage-open-btn').addEventListener('click', () => {
        document.getElementById('main-menu').classList.remove('active');
        game.triggerShop();
    });

    document.getElementById('new-game-btn').addEventListener('click', () => {
        if (confirm('Are you sure you want to start a NEW GAME? This will completely reset all your progress, unlocks, and plasma.')) {
            // Set starting values
            game.world = 1;
            game.level = 1;
            game.score = 0;
            game.plasma = 0; // Starting plasma is 0 for production!
            
            const p = game.player;
            p.lives = 3;
            // Reset ship models
            p.shipIndex = 0;
            p.ships.forEach((s, idx) => {
                s.unlocked = idx === 0;
            });
            p.applyShipStats();
            p.health = p.maxHealth;

            // Reset lasers (weapons)
            p.weapons.forEach((w, idx) => {
                w.unlocked = idx === 0; // only DR-70 base unlocked
                w.lvl = 1;
            });
            p.primaryWeaponIndex = 0;

            // Reset rockets (missiles)
            p.missileTypes.forEach((m, idx) => {
                m.unlocked = idx === 0; // only STR-200 base unlocked
                m.count = idx === 0 ? 10 : 0; // 10 starter rockets
            });
            p.missileIndex = 0;

            // Reset droids
            p.droidTypes.forEach(d => {
                d.owned = false;
            });
            p.droids = [];

            // Reset secrets
            p.secretWeapons.forEach(sw => {
                sw.parts = 0;
                sw.unlocked = false;
            });
            p.finalSecretParts = 0;
            p.finalSecretUnlocked = false;

            // Save new state
            game.saveGame();

            // Refresh garage and enter it
            rebuildGarage();
            document.getElementById('main-menu').classList.remove('active');
            game.triggerShop();
            if (audio) audio.playLevelComplete();
        }
    });

    // ===== PAUSE =====
    document.addEventListener('keydown', (e) => {
        if ((e.code === 'Escape' || e.code === 'KeyP') && game.state === 'PLAYING') {
            game.togglePause();
        }
    });

    document.getElementById('resume-btn').addEventListener('click', () => game.togglePause());

    document.getElementById('abort-btn').addEventListener('click', () => {
        game.state = 'MENU';
        document.getElementById('pause-screen').classList.remove('active');
        document.getElementById('hud').classList.remove('active');
        game.triggerShop();
    });

    // ===== GAME OVER =====
    document.getElementById('restart-btn').addEventListener('click', () => {
        document.getElementById('game-over-screen').classList.remove('active');
        // Full reset then go to garage so player can re-equip
        game.restart();
        // restart() calls start() which adds hud — but we want garage first
        // So stop game and show garage
        game.state = 'SHOP';
        document.getElementById('hud').classList.remove('active');
        document.getElementById('shop-screen').classList.add('active');
        if (audio && audio.startGarageTheme) audio.startGarageTheme();
        game._updateGarageDisplay();
        rebuildGarage();
    });

    document.getElementById('menu-btn').addEventListener('click', () => {
        document.getElementById('game-over-screen').classList.remove('active');
        document.getElementById('main-menu').classList.add('active');
        game.state = 'MENU';
        if (audio) {
            audio.stopAllMusic();
            audio.startMusic();
        }
    });

    document.getElementById('victory-menu-btn').addEventListener('click', () => {
        document.getElementById('victory-screen').classList.remove('active');
        document.getElementById('main-menu').classList.add('active');
        game.state = 'MENU';
        game.restart(); // resets player to 1-1, 0 plasma
        if (audio) {
            audio.stopAllMusic();
            audio.startMusic();
        }
    });

    // ===== GARAGE TABS =====
    document.querySelectorAll('.garage-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.garage-tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.garage-tab-content').forEach(c => c.classList.remove('active'));
            tab.classList.add('active');
            document.querySelector(`.garage-tab-content[data-tab="${tab.dataset.tab}"]`).classList.add('active');
            if (audio) audio.playClick();
        });
    });

    // ===== SHIP SELECTOR =====
    document.getElementById('ship-prev').addEventListener('click', () => {
        const idx = game.player.shipIndex;
        if (idx > 0) {
            game.player.shipIndex = idx - 1;
            game.player.applyShipStats();
            rebuildGarage();
        }
    });
    document.getElementById('ship-next').addEventListener('click', () => {
        const ships = game.player.ships;
        const idx = game.player.shipIndex;
        if (idx < ships.length - 1) {
            const nextShip = ships[idx + 1];
            if (nextShip.unlocked) {
                game.player.shipIndex = idx + 1;
                game.player.applyShipStats();
                rebuildGarage();
            }
        }
    });

    // ===== REPAIR =====
    document.getElementById('repair-btn').addEventListener('click', () => {
        const p = game.player;
        const missing = p.maxHealth - p.health;
        if (missing <= 0) return;
        const cost = Math.ceil(missing * 0.1);
        if (game.plasma >= cost) {
            game.plasma -= cost;
            p.health = p.maxHealth;
            rebuildGarage();
            if (audio) audio.playPowerup();
        }
    });

    // ===== UPGRADE ARMOR (BUY NEXT SHIP) =====
    document.getElementById('upgrade-armor-btn').addEventListener('click', () => {
        const p = game.player;
        const nextIdx = p.shipIndex + 1;
        if (nextIdx >= p.ships.length) return;
        const nextShip = p.ships[nextIdx];
        if (nextShip.unlocked) return; // Already owned
        if (game.plasma >= nextShip.cost) {
            game.plasma -= nextShip.cost;
            nextShip.unlocked = true;
            p.shipIndex = nextIdx;
            p.applyShipStats();
            p.health = p.maxHealth;
            rebuildGarage();
            if (audio) audio.playLevelComplete();
        }
    });

    // ===== PLAY BUTTON =====
    document.getElementById('play-btn').addEventListener('click', () => {
        cancelAnimationFrame(garageAnimFrame);
        game.launchFromGarage();
    });

    // ===== RESET ALL =====
    document.getElementById('reset-btn').addEventListener('click', () => {
        if (confirm('Reset all upgrades and return plasma?')) {
            // Refund everything
            game.player.weapons.forEach(w => {
                if (w.name !== 'DR-70') w.unlocked = false;
                w.lvl = 1;
            });
            game.player.missileTypes.forEach(m => {
                if (m.name !== 'STR-200') m.unlocked = false;
                m.count = m.name === 'STR-200' ? 10 : 0;
            });
            game.player.droidTypes.forEach(d => d.owned = false);
            game.player.droids = [];
            game.player.shipIndex = 0;
            game.player.ships.forEach((s, i) => { if (i > 0) s.unlocked = false; });
            game.player.applyShipStats();
            game.player.health = game.player.maxHealth;
            game.plasma += 5000; // partial refund
            rebuildGarage();
        }
    });

    // Initial garage build
    rebuildGarage();
    startGarageShipAnimation();
    
    const shipCanvas = document.getElementById('garageShipCanvas');
    if (shipCanvas) {
        shipCanvas.addEventListener('mousemove', (e) => {
            const rect = shipCanvas.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width - 0.5;
            const y = (e.clientY - rect.top) / rect.height - 0.5;
            targetGarageRotationX = x * Math.PI * 2;
            targetGarageRotationY = y * Math.PI * 0.5;
        });
        shipCanvas.addEventListener('mouseleave', () => {
            targetGarageRotationX = 0;
            targetGarageRotationY = 0;
        });
    }
});

// ===== GARAGE REBUILD =====
function rebuildGarage() {
    buildLaserList();
    buildRocketList();
    buildDroidList();
    buildSecretList();
    updateGarageDisplay();
    if (game) game.saveGame();
}

function updateGarageDisplay() {
    if (game && typeof game._updateGarageDisplay === 'function') {
        game._updateGarageDisplay();
    }

    // Ship upgrade button
    const btn = document.getElementById('upgrade-armor-btn');
    if (!game || !btn) return;
    const p = game.player;
    const nextIdx = p.shipIndex + 1;
    if (nextIdx >= p.ships.length) {
        btn.innerText = 'MAX TIER';
        btn.disabled = true;
    } else {
        btn.disabled = false;
        const next = p.ships[nextIdx];
        if (next.unlocked) {
            btn.innerText = 'EQUIPPED';
        } else {
            btn.innerText = `UPGRADE ${next.cost.toLocaleString()} ⬟`;
            if (game.plasma < next.cost) btn.classList.add('insufficient-funds');
            else btn.classList.remove('insufficient-funds');
        }
    }

    // Sync ship name display (new HTML id is garage-ship-title)
    const titleEl = document.getElementById('garage-ship-name') || document.getElementById('garage-ship-title');
    if (titleEl) titleEl.innerText = p.currentShip.name;
}

function buildSecretList() {
    const container = document.getElementById('secret-list');
    if (!container) return;
    container.innerHTML = '';

    game.player.secretWeapons.forEach((sw, i) => {
        const item = document.createElement('div');
        item.className = `weapon-item${sw.unlocked ? ' selected' : ' locked'}`;

        const canAfford = game.plasma >= sw.upgradeCost;
        const progressPct = (sw.parts / sw.required) * 100;

        item.innerHTML = `
            <div class="weapon-icon" style="background:rgba(0,255,136,0.1);border:1px solid rgba(0,255,136,0.3);color:#00ff88">
                Σ
            </div>
            <div class="weapon-info">
                <h4>${sw.name}</h4>
                <div class="weapon-desc">${sw.desc}</div>
                <div class="weapon-lvl-display">
                    <div style="width:100%;height:4px;background:#111;margin-top:5px;border:1px solid #333">
                        <div style="width:${progressPct}%;height:100%;background:#00ff88"></div>
                    </div>
                </div>
            </div>
            <div class="weapon-action">
                ${!sw.unlocked 
                    ? `<span class="weapon-cost" style="color:#ff6600">${sw.parts}/${sw.required} PARTS</span>`
                    : `<span class="weapon-action-btn owned">ACTIVE</span>`
                }
            </div>
        `;
        container.appendChild(item);
    });
}

function buildLaserList() {
    const container = document.getElementById('laser-list');
    container.innerHTML = '';
    game.player.weapons.forEach((w, i) => {
        const item = document.createElement('div');
        item.className = `weapon-item${i === game.player.primaryWeaponIndex ? ' selected' : ''}${!w.unlocked ? ' locked' : ''}`;

        // Level pips
        let pips = '';
        for (let l = 0; l < w.maxLvl; l++) {
            pips += `<div class="lvl-pip${l < w.lvl ? ' filled' : ''}"></div>`;
        }

        const isBuy = !w.unlocked;
        const isMax = w.lvl >= w.maxLvl;
        const cost = isBuy ? w.upgradeCost : getUpgradeCost(w);
        const canAfford = game.plasma >= cost;

        item.innerHTML = `
            <div class="weapon-icon" style="background:${w.color}15;border:1px solid ${w.color}44;color:${w.color};box-shadow:inset 0 0 10px ${w.color}22">
                <div class="weapon-icon-inner" style="filter: drop-shadow(0 0 5px ${w.color})">▮▮</div>
            </div>
            <div class="weapon-info">
                <h4>${w.name}</h4>
                <div class="weapon-desc">${w.desc}</div>
                <div class="weapon-lvl-display">${pips}</div>
            </div>
            <div class="weapon-action">
                ${isBuy
                    ? `<button class="weapon-action-btn buy" data-action="buy-weapon" data-idx="${i}">BUY</button>
                       <span class="weapon-cost${canAfford ? '' : ' insufficient-funds'}">${cost} ⬟</span>`
                    : !isMax
                        ? `<button class="weapon-action-btn" data-action="upgrade-weapon" data-idx="${i}">UPGRADE</button>
                           <span class="weapon-cost${canAfford ? '' : ' insufficient-funds'}">${cost} ⬟</span>`
                        : `<span class="weapon-action-btn owned">MAX</span>`
                }
            </div>
        `;

        // Click to select
        if (w.unlocked) {
            item.addEventListener('click', (e) => {
                if (e.target.closest('.weapon-action-btn')) return;
                game.player.primaryWeaponIndex = i;
                rebuildGarage();
                if (audio) audio.playClick();
            });
        }

        container.appendChild(item);
    });

    // Bind buy/upgrade buttons
    container.querySelectorAll('[data-action="buy-weapon"]').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.idx);
            const w = game.player.weapons[idx];
            if (game.plasma >= w.upgradeCost) {
                game.plasma -= w.upgradeCost;
                w.unlocked = true;
                game.player.primaryWeaponIndex = idx;
                rebuildGarage();
                if (audio) audio.playPowerup();
            }
        });
    });

    container.querySelectorAll('[data-action="upgrade-weapon"]').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.idx);
            const w = game.player.weapons[idx];
            const cost = getUpgradeCost(w);
            if (game.plasma >= cost && w.lvl < w.maxLvl) {
                game.plasma -= cost;
                w.lvl++;
                rebuildGarage();
                if (audio) audio.playPowerup();
            }
        });
    });
}

function buildRocketList() {
    const container = document.getElementById('rocket-list');
    container.innerHTML = '';
    game.player.missileTypes.forEach((m, i) => {
        const item = document.createElement('div');
        item.className = `weapon-item${i === game.player.missileIndex ? ' selected' : ''}${!m.unlocked ? ' locked' : ''}`;

        const isBuy = !m.unlocked;
        const cost = isBuy ? (m.cost * 10) : m.cost;
        const canAfford = game.plasma >= cost;

        item.innerHTML = `
            <div class="weapon-icon" style="background:${m.color}15;border:1px solid ${m.color}44;color:${m.color};box-shadow:inset 0 0 10px ${m.color}22">
                <div class="weapon-icon-inner" style="filter: drop-shadow(0 0 5px ${m.color})">▲</div>
            </div>
            <div class="weapon-info">
                <h4>${m.name}</h4>
                <div class="weapon-desc">${m.desc}</div>
                ${m.unlocked ? `<div class="weapon-desc" style="color:var(--accent-gold)">Ammo: ${m.count}</div>` : ''}
            </div>
            <div class="weapon-action">
                ${isBuy
                    ? `<button class="weapon-action-btn buy" data-action="buy-rocket" data-idx="${i}">BUY</button>
                       <span class="weapon-cost${canAfford ? '' : ' insufficient-funds'}">${cost} ⬟</span>`
                    : `<button class="weapon-action-btn" data-action="buy-ammo" data-idx="${i}">+5 AMMO</button>
                       <span class="weapon-cost${canAfford ? '' : ' insufficient-funds'}">${cost} ⬟</span>`
                }
            </div>
        `;

        if (m.unlocked) {
            item.addEventListener('click', (e) => {
                if (e.target.closest('.weapon-action-btn')) return;
                game.player.missileIndex = i;
                rebuildGarage();
                if (audio) audio.playClick();
            });
        }

        container.appendChild(item);
    });

    container.querySelectorAll('[data-action="buy-rocket"]').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.idx);
            const m = game.player.missileTypes[idx];
            const cost = m.cost * 10;
            if (game.plasma >= cost) {
                game.plasma -= cost;
                m.unlocked = true;
                m.count = 5;
                game.player.missileIndex = idx;
                rebuildGarage();
                if (audio) audio.playPowerup();
            }
        });
    });

    container.querySelectorAll('[data-action="buy-ammo"]').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.idx);
            const m = game.player.missileTypes[idx];
            if (game.plasma >= m.cost) {
                game.plasma -= m.cost;
                m.count += 5;
                rebuildGarage();
                if (audio) audio.playClick();
            }
        });
    });
}

function buildDroidList() {
    const container = document.getElementById('droid-list');
    container.innerHTML = '';
    game.player.droidTypes.forEach((d, i) => {
        const item = document.createElement('div');
        item.className = `weapon-item${d.owned ? ' selected' : ''}`;

        const canAfford = game.plasma >= d.cost;

        item.innerHTML = `
            <div class="weapon-icon" style="background:rgba(0,240,255,0.1);border:1px solid rgba(0,240,255,0.3);color:var(--primary)">
                ◇
            </div>
            <div class="weapon-info">
                <h4>${d.name} Droid</h4>
                <div class="weapon-desc">${d.desc}</div>
            </div>
            <div class="weapon-action">
                ${!d.owned
                    ? `<button class="weapon-action-btn buy" data-action="buy-droid" data-idx="${i}">BUY</button>
                       <span class="weapon-cost${canAfford ? '' : ' insufficient-funds'}">${d.cost} ⬟</span>`
                    : `<span class="weapon-action-btn owned">OWNED</span>`
                }
            </div>
        `;
        container.appendChild(item);
    });

    container.querySelectorAll('[data-action="buy-droid"]').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.idx);
            const d = game.player.droidTypes[idx];
            const maxDroids = game.player.currentShip.droidCells;
            if (game.player.droids.length >= maxDroids) {
                alert(`Max ${maxDroids} droid slots on this ship!`);
                return;
            }
            if (game.plasma >= d.cost) {
                game.plasma -= d.cost;
                d.owned = true;
                // Spawn droid entity
                game.player.droids.push(new Droid(game, game.player, d.type));
                rebuildGarage();
                if (audio) audio.playPowerup();
            }
        });
    });
}

function getUpgradeCost(weapon) {
    return Math.floor(weapon.upgradeCost * Math.pow(1.5, weapon.lvl - 1));
}

// ===== GARAGE SHIP ROTATION & ADVANCED 3D =====
function startGarageShipAnimation() {
    const shipCanvas = document.getElementById('garageShipCanvas');
    if (!shipCanvas) return;
    const sctx = shipCanvas.getContext('2d');

    function syncCanvasSize() {
        const rect = shipCanvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            shipCanvas.width = rect.width;
            shipCanvas.height = rect.height;
        }
    }
    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize);

    function drawGarageShip() {
        garageAnimFrame = requestAnimationFrame(drawGarageShip);
        // Allow drawing in SHOP state OR when game is not yet started (state = 'MENU')
        if (game.state !== 'SHOP' && game.state !== 'MENU') return;

        try {
            // Keep canvas synced to container size
            const rect = shipCanvas.getBoundingClientRect();
            if (shipCanvas.width !== rect.width && rect.width > 0) {
                shipCanvas.width = rect.width;
                shipCanvas.height = rect.height;
            }

            // Smoothly interpolate rotation toward target
            currentGarageRotationX += (targetGarageRotationX - currentGarageRotationX) * 0.05;
            currentGarageRotationY += (targetGarageRotationY - currentGarageRotationY) * 0.05;
            
            // Auto-rotation when not hovering
            if (Math.abs(targetGarageRotationX) < 0.01) {
                garageShipAngle += 0.008;
            }

            sctx.clearRect(0, 0, shipCanvas.width, shipCanvas.height);

            const cx = shipCanvas.width / 2;
            const cy = shipCanvas.height / 2;
            const player = game.player;
            const pal = player.tierPalette;
            const shipIdx = player.shipIndex;

            // Determine what to draw based on active tab button
            const activeTabBtn = document.querySelector('.garage-tabs .garage-tab.active');
            const isDroidTab = activeTabBtn && activeTabBtn.getAttribute('data-tab') === 'droids';

            sctx.save();
            sctx.translate(cx, cy);

            // Hangar grid floor
            sctx.save();
            sctx.scale(1, 0.35);
            sctx.globalAlpha = 0.12;
            sctx.strokeStyle = pal.accent;
            sctx.lineWidth = 1;
            const gridSize = 40;
            for (let g = -220; g <= 220; g += gridSize) {
                sctx.beginPath(); sctx.moveTo(-220, g); sctx.lineTo(220, g); sctx.stroke();
                sctx.beginPath(); sctx.moveTo(g, -220); sctx.lineTo(g, 220); sctx.stroke();
            }
            sctx.restore();

            // Platform glow beneath ship
            const glowY = 80;
            const grad = sctx.createRadialGradient(0, glowY, 0, 0, glowY, 100);
            grad.addColorStop(0, pal.accent + '30');
            grad.addColorStop(1, 'transparent');
            sctx.fillStyle = grad;
            sctx.beginPath();
            sctx.ellipse(0, glowY, 100, 20, 0, 0, Math.PI * 2);
            sctx.fill();

            const totalAngle = garageShipAngle + currentGarageRotationX;
            const rotX = Math.cos(totalAngle);
            const rotY = Math.sin(totalAngle);
            const tiltY = Math.sin(currentGarageRotationY);

            const layers = isDroidTab ? 14 : 32;
            const hoverY = Math.sin(game.bgTime * 1.3) * 10 - 20;

            // Scale up with scale factor based on canvas size
            const scaleFactor = Math.min(shipCanvas.width, shipCanvas.height) / 420;

            for (let i = 0; i < layers; i++) {
                sctx.save();
                const isTop = (i === layers - 1);
                const depth = (i - layers / 2);
                sctx.translate(rotY * depth * 3, hoverY - i * 1.5 + tiltY * depth * 8);
                sctx.scale(rotX * scaleFactor, (0.55 + Math.abs(rotY) * 0.45) * scaleFactor);
                sctx.rotate(tiltY * 0.25);

                const shadeAmt = 0.45 + (i / layers) * 0.55;

                if (isDroidTab) {
                    drawDroidLayer(sctx, i, layers, isTop, shadeAmt, pal);
                } else {
                    drawShipLayer(sctx, i, layers, isTop, shadeAmt, pal, shipIdx, player);
                }

                sctx.restore();
            }

            // Engine exhaust glow at bottom
            if (!isDroidTab) {
                const engineAlpha = 0.4 + Math.sin(game.bgTime * 8) * 0.2;
                const engineGrad = sctx.createRadialGradient(0, hoverY + 60 * scaleFactor, 0, 0, hoverY + 60 * scaleFactor, 30 * scaleFactor);
                engineGrad.addColorStop(0, `${pal.engine}aa`);
                engineGrad.addColorStop(1, 'transparent');
                sctx.globalAlpha = engineAlpha;
                sctx.fillStyle = engineGrad;
                sctx.beginPath();
                sctx.ellipse(0, hoverY + 60 * scaleFactor, 20 * scaleFactor, 12 * scaleFactor, 0, 0, Math.PI * 2);
                sctx.fill();
                sctx.globalAlpha = 1;
            }

            sctx.restore();
        } catch (err) {
            console.error("Error in drawGarageShip loop:", err);
        }
    }

    drawGarageShip();
    drawFinalWeapon();
}

function drawShipLayer(ctx, i, layers, isTop, shadeAmt, pal, shipIdx, player) {
    const r = parseInt(pal.hull.slice(1, 3), 16) * shadeAmt;
    const g = parseInt(pal.hull.slice(3, 5), 16) * shadeAmt;
    const b = parseInt(pal.hull.slice(5, 7), 16) * shadeAmt;

    if (isTop) {
        ctx.fillStyle = player._lighten(pal.hull, 1.3);
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 12;
        ctx.shadowColor = pal.accent;
    } else {
        ctx.fillStyle = `rgb(${Math.floor(r)},${Math.floor(g)},${Math.floor(b)})`;
        ctx.strokeStyle = `rgba(0,0,0,0.15)`;
        ctx.lineWidth = 0.5;
        ctx.shadowBlur = 0;
    }

    // Ship size scales with tier
    const w = 85 + shipIdx * 15;
    const h = 100 + shipIdx * 12;

    ctx.beginPath();

    // Tier 0-1: Sleek fighter
    // Tier 2-3: Medium cruiser
    // Tier 4: Heavy destroyer

    if (shipIdx <= 1) {
        // Fighter shape
        if (i >= 4 && i < layers) {
            ctx.moveTo(0, -h * 0.5);
            ctx.lineTo(w * 0.1, -h * 0.3); ctx.lineTo(w * 0.5, -h * 0.05);
            ctx.lineTo(w * 0.6, h * 0.15); ctx.lineTo(w * 0.35, h * 0.1);
            ctx.lineTo(w * 0.28, h * 0.42); ctx.lineTo(w * 0.08, h * 0.38);
            ctx.lineTo(0, h * 0.5);
            ctx.lineTo(-w * 0.08, h * 0.38); ctx.lineTo(-w * 0.28, h * 0.42);
            ctx.lineTo(-w * 0.35, h * 0.1); ctx.lineTo(-w * 0.6, h * 0.15);
            ctx.lineTo(-w * 0.5, -h * 0.05); ctx.lineTo(-w * 0.1, -h * 0.3);
        }
        // Wing details
        if (i < 8) {
            ctx.moveTo(w * 0.3, h * 0.1); ctx.lineTo(w * 0.7, h * 0.25); ctx.lineTo(w * 0.5, h * 0.3); ctx.lineTo(w * 0.25, h * 0.18);
            ctx.moveTo(-w * 0.3, h * 0.1); ctx.lineTo(-w * 0.7, h * 0.25); ctx.lineTo(-w * 0.5, h * 0.3); ctx.lineTo(-w * 0.25, h * 0.18);
        }
    } else if (shipIdx <= 3) {
        // Cruiser shape — wider body
        if (i >= 4 && i < layers) {
            ctx.moveTo(0, -h * 0.45);
            ctx.lineTo(w * 0.15, -h * 0.3); ctx.lineTo(w * 0.55, -h * 0.08);
            ctx.lineTo(w * 0.7, h * 0.1); ctx.lineTo(w * 0.5, h * 0.08);
            ctx.lineTo(w * 0.4, h * 0.4); ctx.lineTo(w * 0.12, h * 0.35);
            ctx.lineTo(0, h * 0.52);
            ctx.lineTo(-w * 0.12, h * 0.35); ctx.lineTo(-w * 0.4, h * 0.4);
            ctx.lineTo(-w * 0.5, h * 0.08); ctx.lineTo(-w * 0.7, h * 0.1);
            ctx.lineTo(-w * 0.55, -h * 0.08); ctx.lineTo(-w * 0.15, -h * 0.3);
        }
        if (i < 8) {
            ctx.moveTo(w * 0.4, h * 0.05); ctx.lineTo(w * 0.8, h * 0.15); ctx.lineTo(w * 0.65, h * 0.28); ctx.lineTo(w * 0.38, h * 0.16);
            ctx.moveTo(-w * 0.4, h * 0.05); ctx.lineTo(-w * 0.8, h * 0.15); ctx.lineTo(-w * 0.65, h * 0.28); ctx.lineTo(-w * 0.38, h * 0.16);
        }
    } else {
        // Heavy destroyer — blocky, huge
        if (i >= 4 && i < layers) {
            ctx.moveTo(0, -h * 0.52);
            ctx.lineTo(w * 0.18, -h * 0.4); ctx.lineTo(w * 0.55, -h * 0.15);
            ctx.lineTo(w * 0.75, h * 0.08); ctx.lineTo(w * 0.6, h * 0.05);
            ctx.lineTo(w * 0.5, h * 0.38); ctx.lineTo(w * 0.15, h * 0.38);
            ctx.lineTo(0, h * 0.55);
            ctx.lineTo(-w * 0.15, h * 0.38); ctx.lineTo(-w * 0.5, h * 0.38);
            ctx.lineTo(-w * 0.6, h * 0.05); ctx.lineTo(-w * 0.75, h * 0.08);
            ctx.lineTo(-w * 0.55, -h * 0.15); ctx.lineTo(-w * 0.18, -h * 0.4);
        }
        if (i < 10) {
            ctx.moveTo(w * 0.45, 0); ctx.lineTo(w * 0.9, h * 0.12); ctx.lineTo(w * 0.7, h * 0.3); ctx.lineTo(w * 0.42, h * 0.14);
            ctx.moveTo(-w * 0.45, 0); ctx.lineTo(-w * 0.9, h * 0.12); ctx.lineTo(-w * 0.7, h * 0.3); ctx.lineTo(-w * 0.42, h * 0.14);
        }
    }

    // Dome/cockpit for top layers
    if (i >= layers - 6) {
        ctx.ellipse(0, -h * 0.12, w * 0.18, h * 0.22, 0, 0, Math.PI * 2);
    }

    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit on very top layer
    if (isTop) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = pal.cockpit;
        ctx.shadowBlur = 20;
        ctx.shadowColor = pal.cockpit;
        ctx.beginPath();
        ctx.ellipse(0, -h * 0.14, w * 0.12, h * 0.17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Engine glow dots
        ctx.fillStyle = pal.engine;
        ctx.shadowBlur = 15;
        ctx.shadowColor = pal.engine;
        [-w * 0.22, 0, w * 0.22].forEach(ex => {
            ctx.beginPath();
            ctx.arc(ex, h * 0.4, 5, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.shadowBlur = 0;
    }
}

function drawDroidLayer(ctx, i, layers, isTop, shadeAmt, pal) {
    const dCol = '#00aaff';
    const r = Math.floor(0 * shadeAmt);
    const g = Math.floor(170 * shadeAmt);
    const b = Math.floor(255 * shadeAmt);
    ctx.fillStyle = isTop ? dCol : `rgb(${r},${g},${b})`;
    ctx.strokeStyle = isTop ? '#ffffff' : 'rgba(0,0,0,0.3)';
    ctx.lineWidth = isTop ? 2 : 1;

    if (isTop) {
        ctx.shadowBlur = 20;
        ctx.shadowColor = dCol;
    } else {
        ctx.shadowBlur = 0;
    }

    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();
    if (isTop) {
        ctx.stroke();
        ctx.fillStyle = '#ff0044';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff0044';
        ctx.fillRect(-18, -10, 36, 20);
        ctx.shadowBlur = 0;

        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.stroke();
    }

    if (i === Math.floor(layers * 0.55)) {
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 3;
        ctx.shadowBlur = 12;
        ctx.shadowColor = '#00f0ff';
        ctx.beginPath();
        ctx.ellipse(0, 0, 72, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
}


function drawFinalWeapon() {
    const canvas = document.getElementById('finalWeaponCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    function animate() {
        if (game.state !== 'SHOP') {
            requestAnimationFrame(animate);
            return;
        }
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const time = Date.now() / 1000;
        const p = game.player;
        
        // Color based on completion
        const color = p.finalSecretUnlocked ? '#00ff88' : '#335544';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.shadowBlur = 15;
        ctx.shadowColor = color;
        
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        
        // Draw Massive Cannon Wireframe
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.sin(time * 0.5) * 0.1); // Slow tilt

        // Main Barrel Tube
        ctx.beginPath();
        ctx.rect(-100, -20, 200, 40);
        ctx.stroke();

        // Details (Rotating cooling rings)
        for(let i=0; i<3; i++) {
            const rx = -60 + i * 50;
            const ry = Math.sin(time * 2 + i) * 30;
            ctx.beginPath();
            ctx.ellipse(rx, 0, 15, 35 + ry/2, 0, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Muzzle Brake
        ctx.beginPath();
        ctx.moveTo(100, -25);
        ctx.lineTo(130, -35);
        ctx.lineTo(130, 35);
        ctx.lineTo(100, 25);
        ctx.closePath();
        ctx.stroke();

        // Energy Core (Only if unlocked or partially built)
        if (p.finalSecretParts > 0) {
            const pulse = 0.5 + Math.sin(time * 8) * 0.3;
            ctx.globalAlpha = (p.finalSecretParts / 5) * pulse;
            ctx.fillStyle = '#00ff88';
            ctx.beginPath();
            ctx.arc(-80, 0, 15, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.restore();

        // Scanning grid line
        const scanX = (time * 100) % canvas.width;
        ctx.strokeStyle = 'rgba(0, 255, 136, 0.1)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(scanX, 0);
        ctx.lineTo(scanX, canvas.height);
        ctx.stroke();
        
        requestAnimationFrame(animate);
    }
    animate();
}

function resizeCanvas(canvas) {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    if (game) {
        game.width = canvas.width;
        game.height = canvas.height;
    }
}
