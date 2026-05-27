export class InputManager {
    constructor() {
        this.keys = {};
        this.keysOnce = {};
        this.mouseX = 0;
        this.mouseY = 0;
        this.mouseDown = false;
        this.rightMouseDown = false;
        
        window.addEventListener('keydown', (e) => {
            if (!this.keys[e.code]) {
                this.keysOnce[e.code] = true;
            }
            this.keys[e.code] = true;
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
            this.keysOnce[e.code] = false;
        });

        window.addEventListener('mousemove', (e) => {
            this.mouseX = e.clientX;
            this.mouseY = e.clientY;
        });

        window.addEventListener('mousedown', (e) => {
            if (e.button === 0) this.mouseDown = true;
            if (e.button === 2) this.rightMouseDown = true;
        });

        window.addEventListener('mouseup', (e) => {
            if (e.button === 0) this.mouseDown = false;
            if (e.button === 2) this.rightMouseDown = false;
        });

        window.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    isDown(code) {
        return this.keys[code] === true;
    }

    isPressed(code) {
        if (this.keysOnce[code]) {
            this.keysOnce[code] = false;
            return true;
        }
        return false;
    }

    clearOnce() {
        this.keysOnce = {};
    }
}
