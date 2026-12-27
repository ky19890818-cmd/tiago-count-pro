(() => {
  "use strict";

  const STORAGE_KEY = "tiago_count_pro_data_v1";
  const CATEGORIES = ["Pスラ", "Sスラ", "Pシャ", "Sシャ"];
  const TYPES = ["流動品", "保留品", "単品"];

  let state = {
    counts: {},
    updatedAt: null,
  };

  let activeCategory = CATEGORIES[0];
  let editTarget = null; // { category, type, oldVal, newVal }
  let splashTimer = null;
  let toastTimer = null;

  // 初期データ構造を作成
  function createEmptyCounts() {
    const counts = {};
    CATEGORIES.forEach((cat) => {
      counts[cat] = {};
      TYPES.forEach((type) => {
        counts[cat][type] = 0;
      });
    });
    return counts;
  }

  // データの正規化（安全に整数化）
  function normalizeCounts(raw) {
    const result = createEmptyCounts();
    if (!raw || typeof raw !== "object") return result;
    CATEGORIES.forEach((cat) => {
      if (raw[cat] && typeof raw[cat] === "object") {
        TYPES.forEach((type) => {
          const n = parseInt(raw[cat][type], 10);
          result[cat][type] = Number.isFinite(n) && n >= 0 ? n : 0;
        });
      }
    });
    return result;
  }

  // 保存データを読み込み
  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        state.counts = normalizeCounts(parsed.counts);
        state.updatedAt = parsed.updatedAt || null;
        return;
      }
    } catch (e) {
      console.error("読み込みエラー:", e);
    }
    state.counts = createEmptyCounts();
    state.updatedAt = null;
  }

  // 端末内に自動保存
  function saveState() {
    state.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      updateSaveStatus("保存済");
    } catch (e) {
      console.error("保存エラー:", e);
      updateSaveStatus("保存失敗");
      showToast("保存に失敗しました。端末の容量を確認してください。");
    }
    updateLastUpdatedText();
  }

  function updateSaveStatus(text) {
    const el = document.getElementById("save-status");
    if (el) el.textContent = text;
  }

  function updateLastUpdatedText() {
    const el = document.getElementById("last-updated");
    if (!el) return;
    if (!state.updatedAt) {
      el.textContent = "まだ記録がありません";
      return;
    }
    const d = new Date(state.updatedAt);
    el.textContent = d.toLocaleString("ja-JP");
  }

  // トースト通知を表示
  function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.add("hidden");
    }, 2200);
  }

  // 合計計算ヘルパー
  function getCategoryTotal(cat) {
    return TYPES.reduce((sum, type) => sum + (state.counts[cat][type] || 0), 0);
  }

  function getTypeTotal(type) {
    return CATEGORIES.reduce((sum, cat) => sum + (state.counts[cat][type] || 0), 0);
  }

  // カウント画面を描画
  function renderCountView() {
    const container = document.getElementById("count-cards");
    container.innerHTML = "";

    TYPES.forEach((type) => {
      const currentVal = state.counts[activeCategory][type];

      const card = document.createElement("div");
      card.className = "count-card";

      const header = document.createElement("div");
      header.className = "count-card-header";
      header.innerHTML = `
        <span class="item-type-badge">${activeCategory} / ${type}</span>
        <div class="item-total-wrap">
          <span class="item-total-label">累計</span>
          <strong class="item-total-value">${currentVal.toLocaleString()}</strong>
        </div>
      `;

      const controls = document.createElement("div");
      controls.className = "count-controls";

      const input = document.createElement("input");
      input.type = "number";
      input.inputMode = "numeric";
      input.pattern = "[0-9]*";
      input.min = "1";
      input.step = "1";
      input.className = "number-input";
      input.placeholder = "数量を入力";
      input.setAttribute("aria-label", `${activeCategory} ${type} の追加数量`);

      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "btn btn-primary";
      addBtn.textContent = "追加";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-outline";
      editBtn.textContent = "訂正";

      const handleAdd = () => {
        const raw = input.value.trim();
        if (raw === "") {
          showToast("数量を入力してください");
          input.focus();
          return;
        }
        const num = Number(raw);
        if (!Number.isInteger(num) || num <= 0) {
          showToast("1以上の整数を入力してください");
          input.focus();
          return;
        }
        state.counts[activeCategory][type] += num;
        input.value = ""; // 追加後、自動的に空欄にする
        saveState();
        renderCountView();
        renderSummaryView();
        showToast(`${activeCategory}・${type} に +${num} 追加しました`);
      };

      addBtn.addEventListener("click", handleAdd);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          handleAdd();
        }
      });

      editBtn.addEventListener("click", () => openEditModal(activeCategory, type));

      controls.appendChild(input);
      controls.appendChild(addBtn);
      controls.appendChild(editBtn);

      card.appendChild(header);
      card.appendChild(controls);
      container.appendChild(card);
    });

    document.getElementById("current-cat-label").textContent = `${activeCategory} 合計`;
    document.getElementById("current-cat-total").textContent = getCategoryTotal(activeCategory).toLocaleString();
  }

  // 集計画面を描画（全在庫の総合計は表示しない）
  function renderSummaryView() {
    const catContainer = document.getElementById("summary-by-category");
    catContainer.innerHTML = CATEGORIES.map(
      (cat) => `
      <div class="summary-item">
        <span class="summary-item-label">${cat}の合計</span>
        <strong class="summary-item-value">${getCategoryTotal(cat).toLocaleString()}</strong>
      </div>`
    ).join("");

    const typeContainer = document.getElementById("summary-by-type");
    typeContainer.innerHTML = TYPES.map(
      (type) => `
      <div class="summary-item">
        <span class="summary-item-label">${type}の合計</span>
        <strong class="summary-item-value">${getTypeTotal(type).toLocaleString()}</strong>
      </div>`
    ).join("");

    const tbody = document.getElementById("summary-matrix-body");
    const rowsHtml = CATEGORIES.map((cat) => {
      const cols = TYPES.map((t) => `<td>${state.counts[cat][t].toLocaleString()}</td>`).join("");
      return `
        <tr>
          <td>${cat}</td>
          ${cols}
          <td class="row-total">${getCategoryTotal(cat).toLocaleString()}</td>
        </tr>`;
    }).join("");

    const typeTotalRow = `
      <tr style="background:#f8fafc;font-weight:800;">
        <td>合計</td>
        ${TYPES.map((t) => `<td class="row-total">${getTypeTotal(t).toLocaleString()}</td>`).join("")}
        <td style="color:#94a3b8;">-</td>
      </tr>`;

    tbody.innerHTML = rowsHtml + typeTotalRow;
  }

  // 訂正モーダル（入力画面）
  function openEditModal(category, type) {
    const currentVal = state.counts[category][type];
    editTarget = { category, type, oldVal: currentVal, newVal: currentVal };

    document.getElementById("modal-edit-target").textContent = `対象: ${category} / ${type}`;
    document.getElementById("modal-edit-current").textContent = currentVal.toLocaleString();
    const input = document.getElementById("modal-edit-input");
    input.value = String(currentVal);

    document.getElementById("modal-edit").classList.remove("hidden");
    setTimeout(() => {
      input.focus();
      input.select();
    }, 50);
  }

  function closeEditModal() {
    document.getElementById("modal-edit").classList.add("hidden");
  }

  function closeConfirmModal() {
    document.getElementById("modal-confirm").classList.add("hidden");
  }

  // ファイルダウンロード用ヘルパー
  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function getDateStamp() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    return `${y}${m}${d}_${hh}${mm}`;
  }

  // CSV出力（Excel対応 UTF-8 BOM付き）
  function exportCSV() {
    const lines = [];
    lines.push("種類,流動品,保留品,単品,種類別合計");
    CATEGORIES.forEach((cat) => {
      lines.push(
        `${cat},${state.counts[cat]["流動品"]},${state.counts[cat]["保留品"]},${state.counts[cat]["単品"]},${getCategoryTotal(cat)}`
      );
    });
    lines.push(
      `区分別合計,${getTypeTotal("流動品")},${getTypeTotal("保留品")},${getTypeTotal("単品")},`
    );

    const bom = "\uFEFF";
    const csvContent = bom + lines.join("\r\n");
    downloadFile(csvContent, `TIAGO_COUNT_PRO_${getDateStamp()}.csv`, "text/csv;charset=utf-8;");
    showToast("CSVをダウンロードしました");
  }

  // バックアップ保存
  function exportBackup() {
    const json = JSON.stringify(state, null, 2);
    downloadFile(json, `TIAGO_COUNT_PRO_backup_${getDateStamp()}.json`, "application/json");
    showToast("バックアップを保存しました");
  }

  // バックアップ復元
  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !parsed.counts) {
          throw new Error("不正な形式です");
        }
        const ok = window.confirm("現在のデータをバックアップの内容で上書き復元します。よろしいですか？");
        if (!ok) return;
        state.counts = normalizeCounts(parsed.counts);
        saveState();
        renderCountView();
        renderSummaryView();
        showToast("バックアップから復元しました");
      } catch (e) {
        console.error(e);
        alert("バックアップファイルを読み込めませんでした。正しいJSONファイルか確認してください。");
      }
    };
    reader.readAsText(file, "utf-8");
  }

  // タイトル画面（スプラッシュ画面）の制御
  function showSplashScreen(autoClose = true) {
    const splash = document.getElementById("splash-screen");
    const app = document.getElementById("app");
    splash.classList.remove("hidden", "fade-out");
    app.classList.add("hidden");
    clearTimeout(splashTimer);
    if (autoClose) {
      splashTimer = setTimeout(hideSplashScreen, 2600);
    }
  }

  function hideSplashScreen() {
    clearTimeout(splashTimer);
    const splash = document.getElementById("splash-screen");
    const app = document.getElementById("app");
    splash.classList.add("fade-out");
    app.classList.remove("hidden");
    setTimeout(() => {
      splash.classList.add("hidden");
    }, 420);
  }

  // イベント登録
  function bindEvents() {
    // タイトル画面タップで即スキップ
    document.getElementById("splash-screen").addEventListener("click", hideSplashScreen);

    // タブ切替
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
        document.getElementById(`tab-${target}`).classList.add("active");
      });
    });

    // カテゴリ切替
    document.querySelectorAll(".cat-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        activeCategory = chip.dataset.category;
        document.querySelectorAll(".cat-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        renderCountView();
      });
    });

    // 訂正モーダル（入力 -> 確認）
    document.getElementById("btn-edit-cancel").addEventListener("click", closeEditModal);
    document.getElementById("btn-edit-next").addEventListener("click", () => {
      const raw = document.getElementById("modal-edit-input").value.trim();
      const num = Number(raw);
      if (raw === "" || !Number.isInteger(num) || num < 0) {
        alert("0以上の整数を入力してください。");
        return;
      }
      editTarget.newVal = num;
      document.getElementById("modal-confirm-target").textContent = `対象: ${editTarget.category} / ${editTarget.type}`;
      document.getElementById("confirm-old-val").textContent = editTarget.oldVal.toLocaleString();
      document.getElementById("confirm-new-val").textContent = editTarget.newVal.toLocaleString();
      closeEditModal();
      document.getElementById("modal-confirm").classList.remove("hidden");
    });

    // 訂正モーダル（確認 -> 確定）
    document.getElementById("btn-confirm-back").addEventListener("click", () => {
      closeConfirmModal();
      document.getElementById("modal-edit").classList.remove("hidden");
    });
    document.getElementById("btn-confirm-apply").addEventListener("click", () => {
      if (!editTarget) return;
      state.counts[editTarget.category][editTarget.type] = editTarget.newVal;
      saveState();
      renderCountView();
      renderSummaryView();
      closeConfirmModal();
      showToast(`${editTarget.category}・${editTarget.type} を ${editTarget.newVal} に訂正しました`);
      editTarget = null;
    });

    // 出力・バックアップ・復元・リセット
    document.getElementById("btn-export-csv").addEventListener("click", exportCSV);
    document.getElementById("btn-backup").addEventListener("click", exportBackup);
    document.getElementById("input-restore").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) {
        importBackup(file);
        e.target.value = "";
      }
    });
    document.getElementById("btn-reset-all").addEventListener("click", () => {
      const ok = window.confirm("本当に12項目すべての累計数量を「0」にリセットしますか？\n（必要であれば先にバックアップを保存してください）");
      if (!ok) return;
      state.counts = createEmptyCounts();
      saveState();
      renderCountView();
      renderSummaryView();
      showToast("全項目を0にリセットしました");
    });
    document.getElementById("btn-show-title").addEventListener("click", () => showSplashScreen(true));
  }

  // PWA Service Worker 登録
  function registerSW() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch((err) => {
          console.log("ServiceWorker登録エラー:", err);
        });
      });
    }
  }

  // 初期化
  loadState();
  bindEvents();
  renderCountView();
  renderSummaryView();
  updateLastUpdatedText();
  registerSW();
  showSplashScreen(true);
})();
