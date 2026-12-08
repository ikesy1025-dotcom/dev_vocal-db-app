export class VocalGraph {
  constructor(canvas, labelEl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.labelEl = labelEl;
    this.mode = "live"; // "live" | "full"
    this.targetDb = 78;
    this.liveHistory = new Array(120).fill(35);
    this.sessionLog = new Array();
    this.lastWidth = 0;
    this.lastHeight = 0;

    window.addEventListener("resize", () => this.resize());
    this.resize();
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;

    const rect = parent.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextWidth = Math.round(rect.width * dpr);
    const nextHeight = Math.round(rect.height * dpr);

    // iOS Safariのスクロールや再描画による無限リサイズを防止
    if (nextWidth === 0 || (nextWidth === this.lastWidth && nextHeight === this.lastHeight)) {
      return;
    }

    this.lastWidth = nextWidth;
    this.lastHeight = nextHeight;
    this.canvas.width = nextWidth;
    this.canvas.height = nextHeight;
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

  pushSessionPoint(sec, db, note = "") {
    if (this.sessionLog.length < 6000) {
      this.sessionLog.push({ sec, db, note });
    }
    if (this.mode === "full") {
      this.labelEl.textContent = `1曲全体の推移（経過: ${sec.toFixed(0)}秒）`;
    }
  }

  reset() {
    this.liveHistory = new Array(120).fill(35);
    this.sessionLog = new Array();
    this.draw();
  }

  draw() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w === 0 || h === 0) return;

    const ctx = this.ctx;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    ctx.lineWidth = 2 * dpr;
    ctx.setLineDash(new Array(6, 6));
    ctx.beginPath();
    ctx.moveTo(0, ty);
    ctx.lineTo(w, ty);
    ctx.stroke();
    ctx.setLineDash(new Array());

    const series =
      this.mode === "live"
        ? this.liveHistory
        : this.sessionLog.length > 1
        ? this.sessionLog.map((d) => d.db)
        : new Array(35, 35);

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
    ctx.lineWidth = 2.2 * dpr;
    ctx.stroke();
  }
}
