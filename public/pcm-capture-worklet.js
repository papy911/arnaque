class VigiePcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buf = new Float32Array(2048);
    this._idx = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (input && input[0]) {
      const chan = input[0];
      for (let i = 0; i < chan.length; i++) {
        this._buf[this._idx++] = chan[i];
        if (this._idx >= this._buf.length) {
          this.port.postMessage(this._buf.slice(0));
          this._idx = 0;
        }
      }
    }
    return true;
  }
}

registerProcessor('vigie-pcm-capture', VigiePcmCaptureProcessor);
