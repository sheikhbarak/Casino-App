// Sound Effects System for Casino App
// Using Web Audio API for better performance and control

class SoundEffects {
  private audioContext: AudioContext | null = null;
  private sounds: Map<string, AudioBuffer> = new Map();
  private enabled: boolean = true;
  private volume: number = 0.3;

  constructor() {
    this.initializeAudioContext();
  }

  private initializeAudioContext() {
    try {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch (error) {
      console.warn('Web Audio API not supported:', error);
    }
  }

  // Generate synthetic sounds using Web Audio API
  private generateTone(frequency: number, duration: number, type: OscillatorType = 'sine'): AudioBuffer {
    if (!this.audioContext) throw new Error('Audio context not available');

    const sampleRate = this.audioContext.sampleRate;
    const length = sampleRate * duration;
    const buffer = this.audioContext.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      let value = 0;

      switch (type) {
        case 'sine':
          value = Math.sin(2 * Math.PI * frequency * t);
          break;
        case 'square':
          value = Math.sin(2 * Math.PI * frequency * t) > 0 ? 1 : -1;
          break;
        case 'triangle':
          value = (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * frequency * t));
          break;
        case 'sawtooth':
          value = 2 * (t * frequency - Math.floor(t * frequency + 0.5));
          break;
      }

      // Apply envelope (fade in/out)
      const envelope = Math.min(t * 10, 1) * Math.min((duration - t) * 10, 1);
      data[i] = value * envelope;
    }

    return buffer;
  }

  // Generate complex sounds
  private generateWinSound(): AudioBuffer {
    if (!this.audioContext) throw new Error('Audio context not available');

    const sampleRate = this.audioContext.sampleRate;
    const duration = 1.5;
    const length = sampleRate * duration;
    const buffer = this.audioContext.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      
      // Rising arpeggio effect
      const frequencies = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      const noteLength = duration / frequencies.length;
      const noteIndex = Math.floor(t / noteLength);
      const noteTime = t % noteLength;
      
      if (noteIndex < frequencies.length) {
        const freq = frequencies[noteIndex];
        let value = Math.sin(2 * Math.PI * freq * noteTime);
        
        // Add harmonics for richness
        value += 0.3 * Math.sin(2 * Math.PI * freq * 2 * noteTime);
        value += 0.1 * Math.sin(2 * Math.PI * freq * 3 * noteTime);
        
        // Apply envelope
        const envelope = Math.min(noteTime * 20, 1) * Math.min((noteLength - noteTime) * 5, 1);
        data[i] = value * envelope * 0.3;
      }
    }

    return buffer;
  }

  private generateLossSound(): AudioBuffer {
    if (!this.audioContext) throw new Error('Audio context not available');

    const sampleRate = this.audioContext.sampleRate;
    const duration = 0.8;
    const length = sampleRate * duration;
    const buffer = this.audioContext.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      
      // Descending tone with distortion
      const baseFreq = 200;
      const freq = baseFreq * (1 - t * 0.7); // Descending frequency
      
      let value = Math.sin(2 * Math.PI * freq * t);
      
      // Add some distortion for dramatic effect
      value = Math.sign(value) * Math.pow(Math.abs(value), 0.7);
      
      // Apply envelope
      const envelope = Math.min(t * 5, 1) * Math.min((duration - t) * 2, 1);
      data[i] = value * envelope * 0.2;
    }

    return buffer;
  }

  private generateClickSound(): AudioBuffer {
    if (!this.audioContext) throw new Error('Audio context not available');

    const sampleRate = this.audioContext.sampleRate;
    const duration = 0.1;
    const length = sampleRate * duration;
    const buffer = this.audioContext.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      
      // Short click sound
      const freq = 800;
      let value = Math.sin(2 * Math.PI * freq * t);
      
      // Sharp envelope for click effect
      const envelope = Math.exp(-t * 30);
      data[i] = value * envelope * 0.1;
    }

    return buffer;
  }

  private generateCashOutSound(): AudioBuffer {
    if (!this.audioContext) throw new Error('Audio context not available');

    const sampleRate = this.audioContext.sampleRate;
    const duration = 0.6;
    const length = sampleRate * duration;
    const buffer = this.audioContext.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      
      // Cash register "cha-ching" sound
      const freq1 = 800;
      const freq2 = 1200;
      
      let value = 0;
      if (t < 0.1) {
        value = Math.sin(2 * Math.PI * freq1 * t);
      } else if (t < 0.3) {
        value = Math.sin(2 * Math.PI * freq2 * (t - 0.1));
      }
      
      // Apply envelope
      const envelope = Math.exp(-t * 3);
      data[i] = value * envelope * 0.2;
    }

    return buffer;
  }

  // Initialize all sounds
  async initialize() {
    if (!this.audioContext) return;

    try {
      // Resume audio context if suspended (required by some browsers)
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      // Generate and store all sounds
      this.sounds.set('win', this.generateWinSound());
      this.sounds.set('loss', this.generateLossSound());
      this.sounds.set('click', this.generateClickSound());
      this.sounds.set('cashout', this.generateCashOutSound());
      this.sounds.set('bet', this.generateTone(440, 0.2, 'sine'));
      this.sounds.set('spin', this.generateTone(220, 0.5, 'triangle'));
      this.sounds.set('roll', this.generateTone(330, 0.3, 'square'));
      this.sounds.set('crash', this.generateLossSound());

      console.log('Sound effects initialized successfully');
    } catch (error) {
      console.warn('Failed to initialize sound effects:', error);
    }
  }

  // Play a sound effect
  play(soundName: string, volumeMultiplier: number = 1) {
    if (!this.enabled || !this.audioContext || !this.sounds.has(soundName)) {
      return;
    }

    try {
      const buffer = this.sounds.get(soundName)!;
      const source = this.audioContext.createBufferSource();
      const gainNode = this.audioContext.createGain();

      source.buffer = buffer;
      gainNode.gain.value = this.volume * volumeMultiplier;

      source.connect(gainNode);
      gainNode.connect(this.audioContext.destination);

      source.start();
    } catch (error) {
      console.warn('Failed to play sound:', soundName, error);
    }
  }

  // Control methods
  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getVolume(): number {
    return this.volume;
  }

  // Enable audio context on user interaction (required by browsers)
  async enableAudio() {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
  }
}

// Create singleton instance
export const soundEffects = new SoundEffects();

// Initialize on first user interaction
let initialized = false;
export const initializeSounds = async () => {
  if (!initialized) {
    await soundEffects.initialize();
    initialized = true;
  }
  await soundEffects.enableAudio();
};

// Convenience functions for common sounds
export const playWinSound = () => soundEffects.play('win');
export const playLossSound = () => soundEffects.play('loss');
export const playClickSound = () => soundEffects.play('click');
export const playCashOutSound = () => soundEffects.play('cashout');
export const playBetSound = () => soundEffects.play('bet');
export const playSpinSound = () => soundEffects.play('spin');
export const playRollSound = () => soundEffects.play('roll');
export const playCrashSound = () => soundEffects.play('crash');