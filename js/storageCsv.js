const STORAGE_KEY = "vocal_db_history_v2";

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}

function downloadCsv(filename, csvContent) {
  const bom = new Uint8Array(new Array(0xef, 0xbb, 0xbf));
  const blob = new Blob(new Array(bom, csvContent), { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export class HistoryManager {
  constructor(listEl) {
    this.listEl = listEl;
  }

  load() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    } catch {
      return new Array();
    }
  }

  saveRecord({ title, max, avg, range, minNote, maxNote }) {
    const now = new Date();
    const dateStr = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${String(
      now.getDate()
    ).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}`;

    const items = this.load();
    items.unshift({
      date: dateStr,
      title: title || "無題の練習",
      max,
      avg,
      range,
      minNote: minNote || "--",
      maxNote: maxNote || "--"
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    this.render();
  }

  deleteRecord(index) {
    const items = this.load();
    items.splice(index, 1);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    this.render();
  }

  render() {
    const items = this.load();
    if (items.length === 0) {
      this.listEl.innerHTML = `<div style="text-align:center;color:#64748b;font-size:0.76rem;padding:12px;">まだ保存された記録はありません</div>`;
      return;
    }

    this.listEl.innerHTML = items
      .map(
        (item, idx) => `
      <div class="history-item">
        <div>
          <div style="font-weight:bold;color:#f1f5f9;">${escapeHtml(item.title)}</div>
          <div class="h-meta">${item.date} ｜ 音域: ${escapeHtml(item.minNote || "--")} 〜 ${escapeHtml(item.maxNote || "--")}</div>
        </div>
        <div style="display:flex;align-items:center;">
          <div class="h-scores">最大 ${item.max}dB / 平均 ${item.avg}dB<br><span style="color:#c084fc;font-size:0.7rem;">抑揚幅 ${item.range}dB</span></div>
          <button class="btn-del" data-idx="${idx}" title="削除">✕</button>
        </div>
      </div>`
      )
      .join("");

    this.listEl.querySelectorAll(".btn-del").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.deleteRecord(Number(btn.dataset.idx));
      });
    });
  }

  exportSummaryCsv() {
    const items = this.load();
    if (items.length === 0) {
      alert("出力する履歴データがありません。");
      return;
    }
    const header = "日時,曲名・メモ,最大声量(dB),平均声量(dB),抑揚幅(dB),最低音,最高音\n";
    const rows = items
      .map(
        (i) =>
          `"${i.date}","${i.title.replace(/"/g, '""')}",${i.max},${i.avg},${i.range},"${i.minNote || ""}","${i.maxNote || ""}"`
      )
      .join("\n");
    downloadCsv(`vocal_history_${new Date().toISOString().slice(0, 10)}.csv`, header + rows);
  }

  exportSessionDetailCsv(sessionLog, titleInput) {
    if (sessionLog.length === 0) {
      alert("出力する測定推移データがありません。");
      return;
    }
    const safeTitle = (titleInput || "session").replace(/[\\/:*?"<>|]/g, "_");
    const header = "経過秒数(秒),声量(dB),検出音程\n";
    const rows = sessionLog.map((d) => `${d.sec},${d.db},"${d.note || ""}"`).join("\n");
    downloadCsv(`vocal_detail_${safeTitle}.csv`, header + rows);
  }
}
