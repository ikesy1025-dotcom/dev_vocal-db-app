//マイク解析・dB計算・歌唱ステージ判定

export class AudioMeter {
  constructor() {
    this.audioCtx = null; //音響処理全体を入れる
    this.analyser = null; //音の波形の解析機
    this.source = null; //生声
    this.filter = null; //異音をカットするフィルタ
    this.stream = null; //
    this.offset = 95; //デジタル上のdb基準値
  } //mainへ1回だけ呼び出し

  get isRunning() {
    return this.audioCtx !== null;
  } //マイクが計測中かどうか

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

    // 100Hz以下の低い環境ノイズをカット
    this.filter = this.audioCtx.createBiquadFilter();
    this.filter.type = "highpass";
    this.filter.frequency.value = 100;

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

  getCurrentDb() {
    if (!this.analyser) return 0;
    const buf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buf);

    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    const rms = Math.max(Math.sqrt(sum / buf.length), 1e-7);
    return Math.max(0, Math.round(20 * Math.log10(rms) + this.offset));
  }

  static getVocalStage(db) {
    if (db < 48) return { text: "待機・ブレス（息継ぎ）", color: "#64748b" };
    if (db < 62) return { text: "ウィスパー・囁き歌唱", color: "#38bdf8" };
    if (db < 74) return { text: "Aメロ・自然な発声", color: "#34d399" };
    if (db < 85) return { text: "サビ・しっかり響く声！", color: "#c084fc" };
    return { text: "フルパワー！（喉の力み注意）", color: "#fb7185" };
  }
}
