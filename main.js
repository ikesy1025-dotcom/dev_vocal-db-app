import { AudioMeter } from "./audioMeter.js";
import { VocalGraph } from "./graph.js";
import { initBgmPlayer } from "./bgmPlayer.js";
import { HistoryManager } from "./storageCsv.js";

// モード切り替え要素
const btnModeSimple = document.getElementById("btnModeSimple");
const btnModeFull = document.getElementById("btnModeFull");
const modeBadge = document.getElementById("modeBadge");
const simpleView = document.getElementById("simpleView");
const fullViewTop = document.getElementById("fullViewTop");
const fullViewBottom = document.getElementById("fullViewBottom");

// 共通DOM
const dbEl = document.getElementById("dbValue");
const stageEl = document.getElementById("stageText");
const pitchNowEl = document.getElementById("pitchNow");
const pitchHzEl = document.getElementById("pitchHz");
const pitchRangeEl = document.getElementById("pitchRange");
const pitchSpanEl = document.getElementById("pitchSpan");
const toggleBtn = document.getElementById("toggleBtn");
const resetBtn = document.getElementById("resetBtn");
const targetSlider = document.getElementById("targetSlider");
const targetVal = document.getElementById("targetVal");
const offsetSlider = document.getElementById("offsetSlider");
const offsetVal = document.getElementById("offsetVal");
const errEl = document.getElementById("errMsg");

// シンプルモード用DOM
const gaugeBar = document.getElementById("gaugeBar");
const targetMarker = document.getElementById("targetMarker");
const simpleMaxEl = document.getElementById("simpleMaxDb");

// フル機能モード用DOM
const maxEl = document.getElementById("maxDb");
const avgEl = document.getElementById("avgDb");
const rangeEl = document.getElementById("rangeDb");
const tabLive = document.getElementById("tabLive");
const tabFull = document.getElementById("tabFull");
const songTitleInput = document.getElementById("songTitleInput");

// モジュール初期化
const meter = new AudioMeter();
const graph = new VocalGraph(
  document.getElementById("waveCanvas"),
  document.getElementById("graphLabel")
);
const historyManager = new HistoryManager(document.getElementById("historyList"));
historyManager.render();

initBgmPlayer({
  audioFileInput: document.getElementById("audioFile"),
  bgmAudio: document.getElementById("bgmAudio"),
  trackNameEl: document.getElementById("trackName"),
  playPauseBtn: document.getElementById("playPauseBtn"),
  seekBar: document.getElementById("seekBar"),
  timeDisplayEl: document.getElementById("timeDisplay"),
  bgmVolSlider: document.getElementById("bgmVol"),
  onTrackLoaded: (cleanName) => {
    if (!songTitleInput.value) songTitleInput.value = cleanName;
  }
});

let currentMode = "simple"; // "simple" | "full"
let rafId = null;
let maxDb = 0;
let minSingDb = Infinity;
let singSamples = new Array();
let startTime = 0;
let lastLogTime = 0;

// 音域トラッキング用（誤検出防止のため同じ音程が3フレーム連続したときに確定）
let minPitch = null;
let maxPitch = null;
let lastMidi = null;
let sameMidiCount = 0;
let latestNoteStr = "";

function dbToPercent(db) {
  return Math.min(100, Math.max(0, ((db - 35) / 60) * 100));
}

function updatePitchRangeDisplay() {
  if (!minPitch || !maxPitch) {
    pitchRangeEl.textContent = "-- 〜 --";
    pitchSpanEl.textContent = "音域幅: --";
    return;
  }
  pitchRangeEl.textContent = `${minPitch.noteName} 〜 ${maxPitch.noteName}`;
  const semitones = maxPitch.midi - minPitch.midi;
  const oct = Math.floor(semitones / 12);
  const semi = semitones % 12;
  pitchSpanEl.textContent = `音域幅: ${oct}オクターブ + ${semi}音`;
}

// モード切り替え処理
function switchMode(mode) {
  currentMode = mode;
  if (mode === "simple") {
    btnModeSimple.classList.add("active");
    btnModeFull.classList.remove("active");
    modeBadge.textContent = "シンプル測定";
    simpleView.classList.remove("hidden");
    fullViewTop.classList.add("hidden");
    fullViewBottom.classList.add("hidden");
  } else {
    btnModeFull.classList.add("active");
    btnModeSimple.classList.remove("active");
    modeBadge.textContent = "伴奏・グラフ・CSV";
    simpleView.classList.add("hidden");
    fullViewTop.classList.remove("hidden");
    fullViewBottom.classList.remove("hidden");
    graph.resize();
  }
}

btnModeSimple.addEventListener("click", () => switchMode("simple"));
btnModeFull.addEventListener("click", () => switchMode("full"));

// メイン測定ループ
function updateLoop(now) {
  const { db, pitch } = meter.analyze();
  dbEl.textContent = db;

  const stage = AudioMeter.getVocalStage(db);
  stageEl.textContent = stage.text;
  stageEl.style.color = stage.color;

  // 音程・音域の更新
  if (pitch) {
    pitchNowEl.textContent = pitch.karaokeLabel;
    pitchHzEl.textContent = `${pitch.freq} Hz`;
    latestNoteStr = pitch.noteName;

    if (pitch.midi === lastMidi) {
      sameMidiCount++;
      if (sameMidiCount >= 3) {
        if (!minPitch || pitch.midi < minPitch.midi) minPitch = pitch;
        if (!maxPitch || pitch.midi > maxPitch.midi) maxPitch = pitch;
        updatePitchRangeDisplay();
      }
    } else {
      lastMidi = pitch.midi;
      sameMidiCount = 1;
    }
  } else {
     // 声が出ていない間も最後の表示は消さず、連続判定だけリセットする
    latestNoteStr = "";
    lastMidi = null;
    sameMidiCount = 0;
  }

  // シンプルモードのゲージ更新
  gaugeBar.style.width = dbToPercent(db) + "%";

  // フル機能モード用のグラフ＆履歴データ更新
  graph.pushLive(db);
  if (now - lastLogTime >= 100) {
    const elapsedSec = Number(((now - startTime) / 1000).toFixed(1));
    graph.pushSessionPoint(elapsedSec, db, latestNoteStr);
    lastLogTime = now;
  }
  if (currentMode === "full") {
    graph.draw();
  }

  if (db > maxDb) {
    maxDb = db;
    simpleMaxEl.textContent = maxDb + " dB";
  }

  if (db >= 50) {
    if (db > maxDb) maxDb = db;
    maxEl.textContent = maxDb + " dB";
    if (db < minSingDb) minSingDb = db;

    singSamples.push(db);
    const avg = Math.round(singSamples.reduce((a, b) => a + b, 0) / singSamples.length);
    avgEl.textContent = avg + " dB";

    if (maxDb > minSingDb) {
      rangeEl.textContent = maxDb - minSingDb + " dB";
    }
  }

  rafId = requestAnimationFrame(updateLoop);
}

// 測定開始 / 停止
toggleBtn.addEventListener("click", async () => {
  errEl.textContent = "";
  if (meter.isRunning) {
    cancelAnimationFrame(rafId);
    await meter.stop();
    toggleBtn.textContent = "測定スタート";
    toggleBtn.classList.remove("active");
    stageEl.textContent = "停止中";
    stageEl.style.color = "#94a3b8";
    pitchNowEl.textContent = "--";
    pitchHzEl.textContent = "-- Hz";
    gaugeBar.style.width = "0%";
    return;
  }

  try {
    await meter.start();
    if (graph.sessionLog.length === 0) {
      startTime = performance.now();
      lastLogTime = 0;
    }
    toggleBtn.textContent = "ストップ";
    toggleBtn.classList.add("active");
    rafId = requestAnimationFrame(updateLoop);
  } catch (e) {
    errEl.textContent = "マイクを起動できませんでした（HTTPS環境・マイク許可を確認してください）";
  }
});

// リセット
resetBtn.addEventListener("click", () => {
  maxDb = 0;
  minSingDb = Infinity;
  singSamples = new Array();
  minPitch = null;
  maxPitch = null;
  lastMidi = null;
  sameMidiCount = 0;
  startTime = performance.now();
  lastLogTime = 0;

  simpleMaxEl.textContent = "--";
  maxEl.textContent = "--";
  avgEl.textContent = "--";
  rangeEl.textContent = "--";
  pitchNowEl.textContent = "--";
  pitchHzEl.textContent = "-- Hz";
  updatePitchRangeDisplay();
  graph.reset();
});

// フル機能内グラフタブ切り替え
tabLive.addEventListener("click", () => {
  tabLive.classList.add("active");
  tabFull.classList.remove("active");
  graph.setMode("live");
});

tabFull.addEventListener("click", () => {
  tabFull.classList.add("active");
  tabLive.classList.remove("active");
  graph.setMode("full");
});

// スライダー設定
targetSlider.addEventListener("input", () => {
  const val = Number(targetSlider.value);
  targetVal.textContent = val;
  targetMarker.style.left = dbToPercent(val) + "%";
  graph.setTargetDb(val);
});

offsetSlider.addEventListener("input", () => {
  offsetVal.textContent = offsetSlider.value;
  meter.setOffset(offsetSlider.value);
});

// 履歴保存・CSVボタン
document.getElementById("saveHistoryBtn").addEventListener("click", () => {
  if (singSamples.length === 0) {
    alert("保存する測定データがありません。先に歌って測定してください。");
    return;
  }
  const avg = Math.round(singSamples.reduce((a, b) => a + b, 0) / singSamples.length);
  const range = maxDb > minSingDb ? maxDb - minSingDb : 0;
  historyManager.saveRecord({
    title: songTitleInput.value.trim(),
    max: maxDb,
    avg,
    range,
    minNote: minPitch ? minPitch.karaokeLabel : "--",
    maxNote: maxPitch ? maxPitch.karaokeLabel : "--"
  });
});

document.getElementById("exportSummaryCsv").addEventListener("click", () => {
  historyManager.exportSummaryCsv();
});

document.getElementById("exportDetailCsv").addEventListener("click", () => {
  historyManager.exportSessionDetailCsv(graph.sessionLog, songTitleInput.value.trim());
});
