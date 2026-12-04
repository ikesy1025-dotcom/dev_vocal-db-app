//全体の司令塔・イベント連携

//各jsファイルの読み込み
import { AudioMeter } from "./audioMeter.js";
import { VocalGraph } from "./graph.js";
import { initBgmPlayer } from "./bgmPlayer.js";
import { HistoryManager } from "./storageCsv.js";

// DOM取得
const dbEl = document.getElementById("dbValue");
const stageEl = document.getElementById("stageText");
const maxEl = document.getElementById("maxDb");
const avgEl = document.getElementById("avgDb");
const rangeEl = document.getElementById("rangeDb");
const toggleBtn = document.getElementById("toggleBtn");
const resetBtn = document.getElementById("resetBtn");
const targetSlider = document.getElementById("targetSlider");
const targetVal = document.getElementById("targetVal");
const offsetSlider = document.getElementById("offsetSlider");
const offsetVal = document.getElementById("offsetVal");
const errEl = document.getElementById("errMsg");
const tabLive = document.getElementById("tabLive");
const tabFull = document.getElementById("tabFull");
const songTitleInput = document.getElementById("songTitleInput");

// モジュール初期化　開いた直後の画面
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

// 測定状態
let rafId = null;
let maxDb = 0;
let minSingDb = Infinity;
let singSamples = [];
let startTime = 0;
let lastLogTime = 0;

function updateLoop(now) {
  const db = meter.getCurrentDb();
  dbEl.textContent = db;

  const stage = AudioMeter.getVocalStage(db);
  stageEl.textContent = stage.text;
  stageEl.style.color = stage.color;

  graph.pushLive(db);

  if (now - lastLogTime >= 100) {
    const elapsedSec = Number(((now - startTime) / 1000).toFixed(1));
    graph.pushSessionPoint(elapsedSec, db);
    lastLogTime = now;
  }

  graph.draw();

  if (db >= 50) {
    if (db > maxDb) {
      maxDb = db;
      maxEl.textContent = maxDb + " dB";
    }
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
    stageEl.textContent = "測定終了（「1曲全体グラフ」やCSVで確認できます）";
    stageEl.style.color = "#94a3b8";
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
  singSamples = [];
  startTime = performance.now();
  lastLogTime = 0;
  maxEl.textContent = "--";
  avgEl.textContent = "--";
  rangeEl.textContent = "--";
  graph.reset();
});

// グラフタブ切り替え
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
  targetVal.textContent = targetSlider.value;
  graph.setTargetDb(targetSlider.value);
}); //inputにすることでヌルヌル動く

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
    range
  });
});

document.getElementById("exportSummaryCsv").addEventListener("click", () => {
  historyManager.exportSummaryCsv();
});

document.getElementById("exportDetailCsv").addEventListener("click", () => {
  historyManager.exportSessionDetailCsv(graph.sessionLog, songTitleInput.value.trim());
});
