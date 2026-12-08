const NOTE_NAMES = new Array("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B");

export class AudioMeter {
  constructor() {
    this.audioCtx = null;
    this.analyser = null;
    this.source = null;
    this.filter = null;
    this.stream = null;
    this.offset = 95;
  }

  get isRunning() {
    return this.audioCtx !== null;
  }

  setOffset(val) {
    this.offset = Number(val);
  }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false
      }
    });

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.audioCtx = new AudioContextClass();
    if (this.audioCtx.state === "suspended") {
      await this.audioCtx.resume();
    }

    this.source = this.audioCtx.createMediaStreamSource(this.stream);

    this.filter = this.audioCtx.createBiquadFilter();
    this.filter.type = "highpass";
    this.filter.frequency.value = 80;

    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 2048;

    this.source.connect(this.filter);
    this.filter.connect(this.analyser);
  }

  async stop() {
    if (!this.audioCtx) return;
    this.stream.getTracks().forEach((t) => t.stop());
    await this.audioCtx.close();
    this.audioCtx = null;
  }

  analyze() {
    if (!this.analyser || !this.audioCtx) {
      return { db: 0, pitch: null };
    }

    const buf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buf);

    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = buf.at(i);
      sum += v * v;
    }
    const rms = Math.max(Math.sqrt(sum / buf.length), 1e-7);
    const db = Math.max(0, Math.round(20 * Math.log10(rms) + this.offset));

    let pitch = null;
    if (db >= 52 && rms > 0.008) {
      const freq = this.detectPitch(buf, this.audioCtx.sampleRate);
      if (freq) {
        pitch = AudioMeter.freqToNoteInfo(freq);
      }
    }

    return { db, pitch };
  }

  detectPitch(buf, sampleRate) {
    const size = buf.length;
    const maxSamples = Math.floor(size / 2);
    const minOffset = Math.floor(sampleRate / 1100);
    const maxOffset = Math.min(maxSamples, Math.floor(sampleRate / 75));

    let bestOffset = -1;
    let bestCorrelation = 0;
    let rms = 0;

    for (let i = 0; i < size; i++) {
      const val = buf.at(i);
      rms += val * val;
    }
    rms = Math.sqrt(rms / size);
    if (rms < 0.01) return null;

    let lastCorrelation = 1;
    let foundGoodCorrelation = false;

    for (let offset = minOffset; offset < maxOffset; offset++) {
      let correlation = 0;
      for (let i = 0; i < maxSamples; i++) {
        correlation += Math.abs(buf.at(i) - buf.at(i + offset));
      }
      correlation = 1 - correlation / maxSamples;

      if (correlation > 0.9 && correlation > lastCorrelation) {
        foundGoodCorrelation = true;
        if (correlation > bestCorrelation) {
          bestCorrelation = correlation;
          bestOffset = offset;
        }
      } else if (foundGoodCorrelation) {
        return sampleRate / bestOffset;
      }
      lastCorrelation = correlation;
    }

    if (bestCorrelation > 0.9 && bestOffset !== -1) {
      return sampleRate / bestOffset;
    }
    return null;
  }

  static freqToNoteInfo(freq) {
    const midi = Math.round(12 * Math.log2(freq / 440) + 69);
    const noteIndex = ((midi % 12) + 12) % 12;
    const octave = Math.floor(midi / 12) - 1;
    const noteName = NOTE_NAMES.at(noteIndex) + octave;
    const karaokeLabel = AudioMeter.toKaraokeLabel(midi, noteName);

    return {
      freq: Math.round(freq),
      midi,
      noteName,
      karaokeLabel
    };
  }

  static toKaraokeLabel(midi, noteName) {
    const noteIndex = ((midi % 12) + 12) % 12;
    const note = NOTE_NAMES.at(noteIndex);
    if (midi >= 33 && midi <= 44) return `low${note} (${noteName})`;
    if (midi >= 45 && midi <= 56) return `mid1${note} (${noteName})`;
    if (midi >= 57 && midi <= 68) return `mid2${note} (${noteName})`;
    if (midi >= 69 && midi <= 80) return `hi${note} (${noteName})`;
    if (midi >= 81 && midi <= 92) return `hihi${note} (${noteName})`;
    return noteName;
  }

  static getVocalStage(db) {
    if (db < 48) return { text: "待機・ブレス（息継ぎ）", color: "#64748b" };
    if (db < 62) return { text: "ウィスパー・囁き歌唱", color: "#38bdf8" };
    if (db < 74) return { text: "Aメロ・自然な発声", color: "#34d399" };
    if (db < 85) return { text: "サビ・しっかり響く声！", color: "#c084fc" };
    return { text: "フルパワー！（喉の力み注意）", color: "#fb7185" };
  }
}
