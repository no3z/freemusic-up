// Runs in the audio thread: hands over the band (channel 0) and the microphone (channel 1), sample by sample.
registerProcessor('take', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = 2048; this.fresh(); this.on = true;
    this.port.onmessage = () => { this.on = false; };
  }
  fresh() { this.band = new Float32Array(this.size); this.mic = new Float32Array(this.size); this.n = 0; }
  send() { if (this.n) this.port.postMessage({ from: this.from, band: this.band, mic: this.mic, n: this.n }, [this.band.buffer, this.mic.buffer]); this.fresh(); }
  process([input]) {
    if (!this.on) { this.send(); this.port.postMessage({ done: true }); return false; }
    if (!this.n) this.from = currentFrame;
    // A silent input can arrive without channels; the zeros already in place keep the time right.
    if (input[0]) this.band.set(input[0], this.n);
    if (input[1]) this.mic.set(input[1], this.n);
    this.n += 128;
    if (this.n >= this.size) this.send();
    return true;
  }
});
