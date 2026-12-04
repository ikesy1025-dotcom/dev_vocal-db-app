
//波形・1曲全体グラフ描画
export class VocalGraph {
  constructor(canvas, labelEl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.labelEl = labelEl;
    this.mode = "live"; // "live" | "full"
    this.targetDb = 78;
    this.liveHistory = new Array(120).fill(35);
    this.sessionLog = [];

    window.addEventListener("resize", () => this.resize());
    this.resize();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.canvas.width = rect.width * window.devicePixelRatio;
    this.canvas.height = rect.height * window.devicePixelRatio;
    this.draw();
  }

  setTargetDb(val) {
    this.targetDb = Number(val);
    this.draw();
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === "live") {
      this.labelEl.textContent = "直近の声量の波（ピンク線＝目標）";
    } else {
      this.labelEl.textContent = `1曲全体の推移（記録点数: ${this.sessionLog.length}）`;
    }
    this.draw();
  }

  pushLive(db) {
    this.liveHistory.push(db);
    this.liveHistory.shift();
  }

  pushSessionPoint(sec, db) {
    if (this.sessionLog.length < 6000) {
      this.sessionLog.push({ sec, db });
    }
    if (this.mode === "full") {
      this.labelEl.textContent = `1曲全体の推移（経過: ${sec.toFixed(0)}秒）`;
    }
  }

  reset() {
    this.liveHistory = new Array(120).fill(35);
    this.sessionLog = [];
    this.draw();
  }

  draw() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);

    const minScale = 35;
    const maxScale = 100;
    const toY = (db) => {
      const clamped = Math.min(maxScale, Math.max(minScale, db));
      return h - ((clamped - minScale) / (maxScale - minScale)) * h;
    };

    // 目標ライン（ピンク破線）
    const ty = toY(this.targetDb);
    ctx.strokeStyle = "rgba(236, 72, 153, 0.75)";
    ctx.lineWidth = 2 * window.devicePixelRatio;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, ty);
    ctx.lineTo(w, ty);
    ctx.stroke();
    ctx.setLineDash([]);

    const series =
      this.mode === "live"
        ? this.liveHistory
        : this.sessionLog.length > 1
        ? this.sessionLog.map((d) => d.db)
        :[35, 35] ; //[35, 35]が必要かも

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(
      0,
      this.mode === "live" ? "rgba(192, 132, 252, 0.55)" : "rgba(56, 189, 248, 0.55)"
    );
    grad.addColorStop(1, "rgba(56, 189, 248, 0.05)");

    ctx.beginPath();
    ctx.moveTo(0, h);
    series.forEach((val, i) => {
      const x = (i / (series.length - 1)) * w;
      ctx.lineTo(x, toY(val));
    });
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    series.forEach((val, i) => {
      const x = (i / (series.length - 1)) * w;
      const y = toY(val);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = this.mode === "live" ? "#a855f7" : "#38bdf8";
    ctx.lineWidth = 2.2 * window.devicePixelRatio;
    ctx.stroke();
  }
}
