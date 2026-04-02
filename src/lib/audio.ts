export type SoundType = "typewriter" | "mechanical" | "click" | "none";
export type AmbientType = "rain" | "forest" | "whitenoise" | "none";

class AudioExperienceManager {
  private typingAudioContext: AudioContext | null = null;
  private ambientAudioContext: AudioContext | null = null;
  private typingBuffer: AudioBuffer | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientGain: GainNode | null = null;

  private typingVolume = 0.5;
  private ambientVolume = 0.3;

  constructor() {
    // Lazy init on first interaction
  }

  private initTypingContext() {
    if (!this.typingAudioContext) {
      this.typingAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  private initAmbientContext() {
    if (!this.ambientAudioContext) {
      this.ambientAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.ambientGain = this.ambientAudioContext.createGain();
      this.ambientGain.connect(this.ambientAudioContext.destination);
    }
  }

  async loadTypingSound(type: SoundType) {
    if (type === "none") {
      this.typingBuffer = null;
      return;
    }
    this.initTypingContext();
    try {
      // In a real app, these would be in /public/sounds/
      const response = await fetch(`/sounds/typing-${type}.mp3`);
      const arrayBuffer = await response.arrayBuffer();
      this.typingBuffer = await this.typingAudioContext!.decodeAudioData(arrayBuffer);
    } catch (err) {
      console.error("Failed to load typing sound:", err);
    }
  }

  playTyping() {
    if (!this.typingBuffer || !this.typingAudioContext) return;
    
    if (this.typingAudioContext.state === "suspended") {
      this.typingAudioContext.resume();
    }

    const source = this.typingAudioContext.createBufferSource();
    source.buffer = this.typingBuffer;
    
    const gain = this.typingAudioContext.createGain();
    // Add slight random pitch/volume for more "organic" feel
    source.playbackRate.value = 0.95 + Math.random() * 0.1;
    gain.gain.value = this.typingVolume * (0.9 + Math.random() * 0.2);
    
    source.connect(gain);
    gain.connect(this.typingAudioContext.destination);
    source.start(0);
  }

  async startAmbient(type: AmbientType) {
    this.stopAmbient();
    if (type === "none") return;

    this.initAmbientContext();
    try {
      const response = await fetch(`/sounds/ambient-${type}.mp3`);
      const arrayBuffer = await response.arrayBuffer();
      const buffer = await this.ambientAudioContext!.decodeAudioData(arrayBuffer);

      if (this.ambientAudioContext!.state === "suspended") {
        await this.ambientAudioContext!.resume();
      }

      this.ambientSource = this.ambientAudioContext!.createBufferSource();
      this.ambientSource.buffer = buffer;
      this.ambientSource.loop = true;
      
      this.ambientGain!.gain.value = this.ambientVolume;
      this.ambientSource.connect(this.ambientGain!);
      this.ambientSource.start(0);
    } catch (err) {
      console.error("Failed to start ambient sound:", err);
    }
  }

  stopAmbient() {
    if (this.ambientSource) {
      this.ambientSource.stop();
      this.ambientSource = null;
    }
  }

  setTypingVolume(v: number) {
    this.typingVolume = v;
  }

  setAmbientVolume(v: number) {
    this.ambientVolume = v;
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(v, this.ambientAudioContext!.currentTime, 0.1);
    }
  }
}

export const audioManager = new AudioExperienceManager();
