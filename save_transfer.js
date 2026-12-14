/**
 * TOWER_DEFENCE v3 網頁版存檔匯出 / 匯入外掛 (save_transfer.js)
 * 對應 save_manager.py 的 localStorage 鍵值：tower_defence_save_v2
 * 使用方式：
 *   1. 將本檔案放到網頁版資料夾（與 index.html 同一層）
 *   2. 在 index.html 的 </body> 前加入一行：
 *      <script src="save_transfer.js"></script>
 */
(function () {
  "use strict";

  const STORAGE_KEY = "tower_defence_save_v2";
  const DEFAULT_SAVE = {
    version: 2,
    progress: {},
    seen: [],
    tutorial_done: false,
    lang: "zh",
  };

  function readSaveRaw() {
    try {
      return window.localStorage.getItem(STORAGE_KEY);
    } catch (err) {
      return null;
    }
  }

  function parseAndValidate(rawText) {
    let text = String(rawText || "").trim();
    if (!text) throw new Error("內容是空的");

    // 同時支援直接貼上 JSON 或 Base64 存檔碼
    if (!text.startsWith("{")) {
      try {
        const bin = atob(text);
        const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        text = new TextDecoder("utf-8").decode(bytes);
      } catch (_) {
        throw new Error("格式無法辨識，請確認是完整的存檔檔或存檔碼");
      }
    }

    const obj = JSON.parse(text);
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      throw new Error("存檔格式錯誤（必須是 JSON 物件）");
    }
    if (obj.progress !== undefined && (typeof obj.progress !== "object" || Array.isArray(obj.progress))) {
      throw new Error("存檔中的 progress 欄位格式不正確");
    }
    return Object.assign({}, DEFAULT_SAVE, obj);
  }

  function toBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin);
  }

  function downloadJsonFile(jsonStr) {
    const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
    a.href = url;
    a.download = `savegame_${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function showToast(msg, isError) {
    let toast = document.getElementById("td-save-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "td-save-toast";
      Object.assign(toast.style, {
        position: "fixed",
        right: "14px",
        bottom: "58px",
        zIndex: "100001",
        padding: "8px 14px",
        borderRadius: "6px",
        fontSize: "13px",
        fontFamily: "system-ui, -apple-system, 'Microsoft JhengHei', sans-serif",
        color: "#f8f8f5",
        boxShadow: "0 4px 14px rgba(0,0,0,0.45)",
        transition: "opacity 0.25s",
        pointerEvents: "none",
      });
      document.body.appendChild(toast);
    }
    toast.style.background = isError ? "rgba(185, 48, 44, 0.95)" : "rgba(38, 128, 72, 0.95)";
    toast.style.border = isError ? "1px solid #ff8c86" : "1px solid #7ee29a";
    toast.textContent = msg;
    toast.style.opacity = "1";
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.style.opacity = "0";
    }, 3200);
  }

  function openModal(mode) {
    const old = document.getElementById("td-save-modal");
    if (old) old.remove();

    const backdrop = document.createElement("div");
    backdrop.id = "td-save-modal";
    Object.assign(backdrop.style, {
      position: "fixed",
      inset: "0",
      zIndex: "100000",
      background: "rgba(10, 14, 22, 0.72)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "system-ui, -apple-system, 'Microsoft JhengHei', sans-serif",
    });

    const box = document.createElement("div");
    Object.assign(box.style, {
      width: "min(460px, 92vw)",
      background: "#1c2330",
      color: "#f5f5f0",
      border: "1px solid #64768a",
      borderTop: "4px solid #ffd648",
      borderRadius: "8px",
      padding: "18px 20px",
      boxShadow: "0 12px 32px rgba(0,0,0,0.55)",
    });

    const title = document.createElement("div");
    title.textContent = mode === "export" ? "匯出遊玩紀錄 (Export Save)" : "匯入遊玩紀錄 (Import Save)";
    Object.assign(title.style, {
      fontSize: "17px",
      fontWeight: "700",
      marginBottom: "8px",
      color: "#ffd648",
    });

    const desc = document.createElement("div");
    Object.assign(desc.style, {
      fontSize: "13px",
      color: "#b8c4d4",
      marginBottom: "10px",
      lineHeight: "1.5",
    });

    const textarea = document.createElement("textarea");
    Object.assign(textarea.style, {
      width: "100%",
      height: "110px",
      boxSizing: "border-box",
      background: "#121722",
      color: "#e8eef5",
      border: "1px solid #4d5d70",
      borderRadius: "5px",
      padding: "8px",
      fontSize: "12px",
      fontFamily: "Consolas, monospace",
      resize: "vertical",
      marginBottom: "12px",
    });

    const btnRow = document.createElement("div");
    Object.assign(btnRow.style, {
      display: "flex",
      gap: "8px",
      flexWrap: "wrap",
      justifyContent: "flex-end",
    });

    function makeBtn(label, bg, border, onClick) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      Object.assign(b.style, {
        padding: "7px 13px",
        borderRadius: "5px",
        border: `1px solid ${border}`,
        background: bg,
        color: "#f8f8f5",
        fontSize: "13px",
        fontWeight: "600",
        cursor: "pointer",
      });
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        onClick();
      });
      return b;
    }

    if (mode === "export") {
      const raw = readSaveRaw();
      if (!raw) {
        desc.textContent = "目前瀏覽器內尚無遊玩紀錄（請先進入遊戲或通關一次後再匯出）。";
        textarea.value = "";
        textarea.readOnly = true;
      } else {
        let prettyJson = raw;
        try {
          prettyJson = JSON.stringify(JSON.parse(raw), null, 2);
        } catch (_) {}
        const code = toBase64(prettyJson);
        desc.textContent = "可直接下載 .json 存檔檔（與電腦版 savegame.json 相容），或複製下方存檔碼到其他裝置貼上：";
        textarea.value = code;
        textarea.readOnly = true;

        btnRow.appendChild(
          makeBtn("複製存檔碼", "#2c5d8f", "#5ca8f0", async () => {
            try {
              await navigator.clipboard.writeText(code);
              showToast("已複製存檔碼！");
            } catch (_) {
              textarea.select();
              document.execCommand("copy");
              showToast("已複製存檔碼！");
            }
          })
        );
        btnRow.appendChild(
          makeBtn("下載 .json 檔案", "#2b6e44", "#56d67a", () => {
            downloadJsonFile(prettyJson);
            showToast("已下載存檔檔！");
          })
        );
      }
    } else {
      desc.textContent = "請選擇先前匯出的 .json 存檔檔，或將存檔碼直接貼在下方欄位。匯入後會自動重新載入遊戲：";
      textarea.placeholder = "在此貼上存檔碼或 JSON 內容...";

      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = ".json,application/json,text/plain";
      fileInput.style.display = "none";
      fileInput.addEventListener("change", () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          textarea.value = String(reader.result || "");
          showToast(`已讀取檔案：${file.name}，請按「確認匯入」`);
        };
        reader.readAsText(file, "utf-8");
      });
      box.appendChild(fileInput);

      btnRow.appendChild(
        makeBtn("選擇 .json 檔案", "#39485e", "#7c94b4", () => fileInput.click())
      );
      btnRow.appendChild(
        makeBtn("確認匯入並重載", "#2b6e44", "#56d67a", () => {
          try {
            const validObj = parseAndValidate(textarea.value);
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(validObj));
            backdrop.remove();
            showToast("匯入成功！正在重新載入遊戲...");
            setTimeout(() => window.location.reload(), 450);
          } catch (err) {
            showToast("匯入失敗：" + err.message, true);
          }
        })
      );
    }

    btnRow.appendChild(
      makeBtn("關閉", "#2b3240", "#64768a", () => backdrop.remove())
    );

    box.appendChild(title);
    box.appendChild(desc);
    box.appendChild(textarea);
    box.appendChild(btnRow);
    backdrop.appendChild(box);

    // 防止點擊事件穿透到底層遊戲畫布
    ["mousedown", "mouseup", "click", "keydown", "keyup"].forEach((ev) => {
      backdrop.addEventListener(ev, (e) => e.stopPropagation());
    });
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.remove();
    });

    document.body.appendChild(backdrop);
  }

  function mountToolbar() {
    if (document.getElementById("td-save-toolbar")) return;

    const bar = document.createElement("div");
    bar.id = "td-save-toolbar";
    Object.assign(bar.style, {
      position: "fixed",
      right: "12px",
      bottom: "12px",
      zIndex: "99999",
      display: "flex",
      gap: "6px",
      padding: "5px 7px",
      borderRadius: "6px",
      background: "rgba(22, 28, 38, 0.88)",
      border: "1px solid #64768a",
      boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
      fontFamily: "system-ui, -apple-system, 'Microsoft JhengHei', sans-serif",
    });

    function addBtn(text, accent, onClick) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = text;
      Object.assign(btn.style, {
        padding: "5px 10px",
        borderRadius: "4px",
        border: `1px solid ${accent}`,
        background: "#2a3546",
        color: "#f8f8f5",
        fontSize: "12px",
        fontWeight: "600",
        cursor: "pointer",
      });
      btn.addEventListener("mouseenter", () => (btn.style.background = "#3a4d66"));
      btn.addEventListener("mouseleave", () => (btn.style.background = "#2a3546"));
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        onClick();
      });
      return btn;
    }

    bar.appendChild(addBtn("匯出紀錄", "#ffd648", () => openModal("export")));
    bar.appendChild(addBtn("匯入紀錄", "#56d67a", () => openModal("import")));

    ["mousedown", "mouseup", "click", "touchstart"].forEach((ev) => {
      bar.addEventListener(ev, (e) => e.stopPropagation());
    });

    document.body.appendChild(bar);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountToolbar);
  } else {
    mountToolbar();
  }
})();
