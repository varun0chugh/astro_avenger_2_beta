export class AudioManager {
    constructor() {
        this.ctx = null;
        this.initialized = false;
        this.masterGain = null;
        this.musicGain = null;
        this.sfxGain = null;
        this.musicVolume = 0.3;
        this.sfxVolume = 0.5;
        this.droneNodes = [];
        this.dronePlaying = false;
        this.sequencePlaying = false;
        this.currentSequence = null;
        this.aggroGain = null;
    }

    init() {
        if (this.initialized) return;
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 1.0;
            this.masterGain.connect(this.ctx.destination);

            this.musicGain = this.ctx.createGain();
            this.musicVolume = 0.4;
            this.musicGain.gain.value = this.musicVolume;
            this.musicGain.connect(this.masterGain);

            this.sfxGain = this.ctx.createGain();
            this.sfxVolume = 0.5;
            this.sfxGain.gain.value = this.sfxVolume;
            this.sfxGain.connect(this.masterGain);

            this.initialized = true;
        } catch (e) {
            console.warn('Web Audio API not supported:', e);
        }
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    suspendContext() {
        if (this.ctx && this.ctx.state === 'running') {
            this.ctx.suspend();
        }
    }

    resumeContext() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // Interstellar-style ambient drone
    startMusic() {
        if (!this.initialized || this.dronePlaying) return;
        this.dronePlaying = true;

        const baseFreqs = [55, 82.41, 110, 146.83]; // A1, E2, A2, D3
        const now = this.ctx.currentTime;

        baseFreqs.forEach((freq, i) => {
            // Main oscillator
            const osc = this.ctx.createOscillator();
            osc.type = i % 2 === 0 ? 'sine' : 'triangle';
            osc.frequency.value = freq;

            // Slow frequency modulation for organic feel
            const lfo = this.ctx.createOscillator();
            lfo.type = 'sine';
            lfo.frequency.value = 0.05 + i * 0.02;
            const lfoGain = this.ctx.createGain();
            lfoGain.gain.value = freq * 0.008;
            lfo.connect(lfoGain);
            lfoGain.connect(osc.frequency);

            // Filter for warmth
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 400 + i * 100;
            filter.Q.value = 1;

            // Individual volume: Keep it lower as a "low voice" background
            const gain = this.ctx.createGain();
            gain.gain.value = 0;
            gain.gain.linearRampToValueAtTime(0.08 / baseFreqs.length, now + 3 + i * 0.5);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.musicGain);

            osc.start(now);
            lfo.start(now);

            this.droneNodes.push({ osc, lfo, gain, filter });
        });

        // Add subtle pad sweep
        this._startPadSweep();
    }

    setMusicIntensity(intensity) {
        // Aggressive buzzing removed as per user request
        return;
    }

    _startPadSweep() {
        const sweep = () => {
            if (!this.dronePlaying || !this.initialized) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            const baseNote = [220, 293.66, 329.63, 440][Math.floor(Math.random() * 4)];
            osc.frequency.value = baseNote;

            const gain = this.ctx.createGain();
            gain.gain.value = 0;
            gain.gain.linearRampToValueAtTime(0.03, now + 2);
            gain.gain.linearRampToValueAtTime(0, now + 6);

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 800;

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.musicGain);
            osc.start(now);
            osc.stop(now + 6);

            setTimeout(sweep, 4000 + Math.random() * 4000);
        };
        setTimeout(sweep, 2000);
    }

    stopAllMusic() {
        if (!this.initialized) return;
        this.dronePlaying = false;
        
        const now = this.ctx.currentTime;
        this.droneNodes.forEach(n => {
            if (n.gain && n.osc) {
                n.gain.gain.linearRampToValueAtTime(0, now + 1);
                n.osc.stop(now + 1.5);
                if (n.lfo) n.lfo.stop(now + 1.5);
            }
        });
        
        this.clearSequences();
        this.droneNodes = [];
    }

    clearSequences() {
        this.sequencePlaying = false;
        this.currentSequence = null;
        if (this.garageThemeTimeout) {
            clearTimeout(this.garageThemeTimeout);
            this.garageThemeTimeout = null;
        }
        
        if (this.garageSequenceNodes) {
            const now = this.ctx.currentTime;
            this.garageSequenceNodes.forEach(n => {
                try {
                    if (n.stopTime > now) {
                        n.gain.gain.linearRampToValueAtTime(0, now + 0.1);
                        n.osc.stop(now + 0.2);
                    }
                } catch(e) {}
            });
            this.garageSequenceNodes = [];
        }
    }

    startAvengersTheme() {
        if (!this.initialized) return;
        this.stopAllMusic();
        this.sequencePlaying = true;
        const now = this.ctx.currentTime;
        
        const notes = [
            [196.00, 2], // G3
            [196.00, 2], // G3
            [293.66, 4], // D4
            [196.00, 2], // G3
            [261.63, 2], // C4
            [196.00, 2], // G3
            [246.94, 4], // B3
        ];
        
        const BPM = 100;
        const beatLen = 60 / BPM;
        let timeOffset = 0.5;
        this.garageSequenceNodes = [];
        
        const playLoop = (startTime) => {
            if (!this.sequencePlaying) return;
            let currentTime = startTime;
            
            notes.forEach(([freq, beats]) => {
                const dur = beats * beatLen;
                if (freq > 0) {
                    const osc = this.ctx.createOscillator();
                    osc.type = 'sawtooth';
                    osc.frequency.value = freq;
                    
                    const gain = this.ctx.createGain();
                    gain.gain.value = 0;
                    gain.gain.setValueAtTime(0, currentTime);
                    gain.gain.linearRampToValueAtTime(0.15, currentTime + 0.5); 
                    gain.gain.linearRampToValueAtTime(0, currentTime + dur); 
                    
                    const filter = this.ctx.createBiquadFilter();
                    filter.type = 'lowpass';
                    filter.frequency.value = 800;
                    
                    osc.connect(filter);
                    filter.connect(gain);
                    gain.connect(this.musicGain);
                    
                    osc.start(currentTime);
                    osc.stop(currentTime + dur);
                    
                    this.garageSequenceNodes.push({ osc, gain, stopTime: currentTime + dur });
                }
                currentTime += dur;
            });
            
            const loopDur = currentTime - startTime;
            this.garageThemeTimeout = setTimeout(() => {
                if (this.sequencePlaying) playLoop(this.ctx.currentTime);
            }, loopDur * 1000 - 100);
        };
        playLoop(now + timeOffset);
    }

    startMissionImpossibleTheme(isTemp = false) {
        if (!this.initialized) return;
        if (this.sequencePlaying && this.currentSequence === 'MI') {
            // Already playing, don't restart. Just update the temp flag if needed.
            // If it's boss level (isTemp = false), we want it to loop indefinitely.
            if (!isTemp) this.miIsTemp = false; 
            return;
        }
        
        this.clearSequences();
        this.sequencePlaying = true;
        this.currentSequence = 'MI';
        this.miIsTemp = isTemp;
        const now = this.ctx.currentTime;
        
        const notes = [
            [196.00, 1.5], [196.00, 1.5], [233.08, 1.0], [261.63, 1.0],
            [196.00, 1.5], [196.00, 1.5], [174.61, 1.0], [185.00, 1.0]
        ];
        
        const BPM = 160;
        const beatLen = 60 / BPM;
        let timeOffset = 0.5;
        this.garageSequenceNodes = [];
        
        let loopCount = 0;
        const playLoop = (startTime) => {
            if (!this.sequencePlaying) return;
            let currentTime = startTime;
            
            notes.forEach(([freq, beats]) => {
                const dur = beats * beatLen;
                if (freq > 0) {
                    const osc = this.ctx.createOscillator();
                    osc.type = 'square';
                    osc.frequency.value = freq;
                    
                    const gain = this.ctx.createGain();
                    gain.gain.value = 0;
                    gain.gain.setValueAtTime(0, currentTime);
                    gain.gain.linearRampToValueAtTime(0.15, currentTime + 0.05); 
                    gain.gain.exponentialRampToValueAtTime(0.001, currentTime + dur - 0.05); 
                    
                    const filter = this.ctx.createBiquadFilter();
                    filter.type = 'bandpass';
                    filter.frequency.value = 1000;
                    
                    osc.connect(filter);
                    filter.connect(gain);
                    gain.connect(this.musicGain);
                    
                    osc.start(currentTime);
                    osc.stop(currentTime + dur);
                    
                    this.garageSequenceNodes.push({ osc, gain, stopTime: currentTime + dur });
                }
                currentTime += dur;
            });
            
            loopCount++;
            if (this.miIsTemp && loopCount >= 3) {
                this.sequencePlaying = false;
                this.currentSequence = null;
                return;
            }
            
            const loopDur = currentTime - startTime;
            this.garageThemeTimeout = setTimeout(() => {
                if (this.sequencePlaying) playLoop(this.ctx.currentTime);
            }, loopDur * 1000 - 100);
        };
        playLoop(now + timeOffset);
    }

    startGarageTheme() {
        if (!this.initialized) return;
        this.stopAllMusic(); // Garage stops other things
        
        this.sequencePlaying = true;
        const now = this.ctx.currentTime;
        
        // "He's a Pirate" - Improved cinematic smooth version
        const notes = [
            // Notes mapping down one octave for epic feel
            // D3 = 146.83, E3 = 164.81, F3 = 174.61, G3 = 196.00, C3 = 130.81
            [146.83,0.5], [146.83,0.5], [146.83,1], [164.81,0.5], // D, D, D, E
            [174.61,1],   [174.61,1],   [174.61,1], [196.00,0.5], // F, F, F, G
            [164.81,1],   [164.81,1],   [146.83,0.5], [130.81,0.5], // E, E, D, C
            [130.81,1],   [146.83,1.5], [0, 0.5],
            
            [146.83,0.5], [146.83,0.5], [146.83,1], [164.81,0.5],
            [174.61,1],   [174.61,1],   [174.61,1], [196.00,0.5],
            [164.81,1],   [164.81,1],   [146.83,0.5], [130.81,0.5], 
            [146.83,2]
        ];
        
        const BPM = 160;
        const beatLen = 60 / BPM;
        let timeOffset = 0.5; 
        
        this.garageSequenceNodes = [];
        
        // Add a pulsing low drone for atmosphere
        const droneOsc = this.ctx.createOscillator();
        droneOsc.type = 'sine';
        droneOsc.frequency.value = 73.42; // D2
        const droneGain = this.ctx.createGain();
        droneGain.gain.value = 0;
        droneGain.gain.linearRampToValueAtTime(0.3, now + 2);
        droneOsc.connect(droneGain);
        droneGain.connect(this.musicGain);
        droneOsc.start(now);
        this.garageSequenceNodes.push({ osc: droneOsc, gain: droneGain, stopTime: Infinity });

        const playLoop = (startTime) => {
            if (!this.sequencePlaying) return;
            let currentTime = startTime;
            
            notes.forEach(([freq, beats]) => {
                const dur = beats * beatLen;
                if (freq > 0) {
                    const osc = this.ctx.createOscillator();
                    osc.type = 'triangle'; // Smoother synth tone
                    osc.frequency.value = freq;
                    
                    const gain = this.ctx.createGain();
                    gain.gain.value = 0;
                    gain.gain.setValueAtTime(0, currentTime);
                    // Smooth envelope
                    gain.gain.linearRampToValueAtTime(0.25, currentTime + 0.05); 
                    gain.gain.exponentialRampToValueAtTime(0.01, currentTime + dur); 
                    
                    osc.connect(gain);
                    gain.connect(this.musicGain);
                    
                    osc.start(currentTime);
                    osc.stop(currentTime + dur);
                    
                    this.garageSequenceNodes.push({ osc, gain, stopTime: currentTime + dur });
                }
                currentTime += dur;
            });
            
            const loopDur = currentTime - startTime;
            this.garageThemeTimeout = setTimeout(() => {
                if (this.sequencePlaying) playLoop(this.ctx.currentTime);
            }, loopDur * 1000 - 50);
        };
        
        playLoop(now + timeOffset);
    }

    // SFX: Laser fire
    playLaser(pitch = 1) {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 800 * pitch;
        osc.frequency.linearRampToValueAtTime(200 * pitch, now + 0.1);

        const gain = this.ctx.createGain();
        gain.gain.value = 0.08;
        gain.gain.linearRampToValueAtTime(0, now + 0.1);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.12);
    }

    // SFX: Missile launch
    playMissile() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;

        const noise = this._createNoise(0.3);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 600;
        filter.Q.value = 2;

        const gain = this.ctx.createGain();
        gain.gain.value = 0.12;
        gain.gain.linearRampToValueAtTime(0.04, now + 0.15);
        gain.gain.linearRampToValueAtTime(0, now + 0.3);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        noise.start(now);
        noise.stop(now + 0.35);
    }

    // SFX: Explosion
    playExplosion(size = 1) {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const dur = 0.3 * size;

        const noise = this._createNoise(dur + 0.1);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1000 * size;
        filter.frequency.linearRampToValueAtTime(100, now + dur);

        const gain = this.ctx.createGain();
        gain.gain.value = 0.15 * Math.min(size, 2);
        gain.gain.linearRampToValueAtTime(0, now + dur);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        noise.start(now);
        noise.stop(now + dur + 0.1);
    }

    // SFX: Power-up collect
    playPowerup() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 400;
        osc.frequency.linearRampToValueAtTime(1200, now + 0.15);

        const gain = this.ctx.createGain();
        gain.gain.value = 0.1;
        gain.gain.linearRampToValueAtTime(0, now + 0.2);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.25);
    }

    // SFX: Boss alarm
    playBossAlarm() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        for (let i = 0; i < 3; i++) {
            const osc = this.ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.value = 200;

            const gain = this.ctx.createGain();
            gain.gain.value = 0;
            const t = now + i * 0.6;
            gain.gain.linearRampToValueAtTime(0.1, t + 0.05);
            gain.gain.linearRampToValueAtTime(0, t + 0.4);

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 500;

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(t);
            osc.stop(t + 0.5);
        }
    }

    // SFX: Hit/damage
    playHit() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const noise = this._createNoise(0.08);
        const gain = this.ctx.createGain();
        gain.gain.value = 0.1;
        gain.gain.linearRampToValueAtTime(0, now + 0.06);
        noise.connect(gain);
        gain.connect(this.sfxGain);
        noise.start(now);
        noise.stop(now + 0.1);
    }

    // SFX: Level complete fanfare
    playLevelComplete() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
        notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = freq;
            const gain = this.ctx.createGain();
            const t = now + i * 0.15;
            gain.gain.value = 0;
            gain.gain.linearRampToValueAtTime(0.08, t + 0.05);
            gain.gain.linearRampToValueAtTime(0, t + 0.5);
            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(t);
            osc.stop(t + 0.6);
        });
    }

    playSmoothTransition(type) {
        if (!this.initialized) return;
        // The user requested removing the aggressive initial soundtrack (MI theme).
        // We now use a smoother, cinematic energy surge instead.
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(40, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 2);
        
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.2, now + 0.5);
        gain.gain.linearRampToValueAtTime(0, now + 2);
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 300;
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain);
        
        osc.start(now);
        osc.stop(now + 2);
        
        // Return to interstellar drone if not already playing
        if (!this.dronePlaying) this.startMusic();
    }

    // SFX: UI click
    playClick() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 1000;
        const gain = this.ctx.createGain();
        gain.gain.value = 0.06;
        gain.gain.linearRampToValueAtTime(0, now + 0.05);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.06);
    }

    _createNoise(duration) {
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        return source;
    }
}
