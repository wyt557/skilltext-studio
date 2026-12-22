/* ============================================================
 * 译技 SkillText · 界面交互
 * ============================================================ */
(function () {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const PAGES = ["workbench", "templates", "glossary", "about"];
  const STATUS_LABEL = { ok: "完全匹配", partial: "部分匹配", unknown: "未识别" };
  const TEMPLATE_MAP = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));
  const state = { results: [] };
  let toastTimer = null;
  let debounceTimer = null;

  /* ---------- 小工具 ---------- */
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function autoSize(ta) {
    ta.style.height = "auto";
    ta.style.height = Math.max(ta.scrollHeight, 28) + "px";
  }

  async function copyText(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* 降级到 execCommand */ }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  /* ---------- 路由与导航 ---------- */
  function currentRoute() {
    const h = (location.hash || "").replace(/^#\/?/, "").trim();
    return PAGES.includes(h) ? h : "workbench";
  }

  function showPage(page) {
    if (!PAGES.includes(page)) page = "workbench";
    $$(".page").forEach((p) => { p.hidden = p.dataset.page !== page; });
    $$(".nav-link").forEach((b) => b.classList.toggle("active", b.dataset.page === page));
    $("#mainNav").classList.remove("open");
    $("#navToggle").setAttribute("aria-expanded", "false");
    window.scrollTo(0, 0);
  }

  /* ---------- 模板库 ---------- */
  function renderTemplates() {
    $("#templateGrid").innerHTML = TEMPLATES.map((t) => `
      <article class="tpl-card">
        <div class="tpl-head">
          <span class="tpl-id">${esc(t.id)}</span>
          <h3>${esc(t.name)}</h3>
          <span class="tpl-tag">${esc(t.tag)}</span>
        </div>
        <div class="tpl-pair">
          <div class="tpl-line tpl-en"><span class="lang-tag">EN</span><p>${esc(t.en)}</p></div>
          <div class="tpl-line tpl-zh"><span class="lang-tag zh">中</span><p>${esc(t.zh)}</p></div>
        </div>
        <p class="tpl-note"><b>改写要点</b>${esc(t.note)}</p>
      </article>`).join("");
  }

  /* ---------- 词汇表 ---------- */
  function renderGlossary() {
    const input = $("#glossarySearch");
    const q = (input.value || "").trim().toLowerCase();
    let total = 0;
    const html = GLOSSARY.map((g) => {
      const entries = g.entries.filter((e) => {
        if (!q) return true;
        return (e.en + " " + e.zh + " " + (e.note || "")).toLowerCase().includes(q);
      });
      if (!entries.length) return "";
      total += entries.length;
      return `<section class="gloss-card">
        <div class="gloss-head">
          <div><h3>${esc(g.title)}</h3><p>${esc(g.desc)}</p></div>
          <span class="gloss-count">${entries.length} 条</span>
        </div>
        <div class="gloss-list">
          ${entries.map((e) => `<div class="gloss-row">
            <code>${esc(e.en)}</code>
            <span class="gloss-arrow" aria-hidden="true">→</span>
            <div class="gloss-zh"><strong>${esc(e.zh)}</strong>${e.note ? `<small>${esc(e.note)}</small>` : ""}</div>
          </div>`).join("")}
        </div>
      </section>`;
    }).join("");
    $("#glossaryGroups").innerHTML = html;
    $("#glossaryEmpty").hidden = !!html;
    $("#glossaryCount").textContent = q ? `找到 ${total} 条匹配词条` : `共 ${total} 条词条 · 7 个分组`;
  }

  /* ---------- 翻译结果 ---------- */
  function updateInputMeta() {
    const raw = $("#sourceInput").value;
    const lines = raw.split(/\r?\n/).filter((l) => l.trim()).length;
    $("#inputMeta").textContent = `${lines} 条 · ${raw.length} 字符`;
  }

  function resultCard(r, i) {
    const statusText = STATUS_LABEL[r.status] || r.status;
    const badges = r.templates.map((id) => {
      const t = TEMPLATE_MAP[id];
      return `<span class="tpl-chip" title="${esc(t ? t.name : "")}">${esc(id)}${t ? " · " + esc(t.name) : ""}</span>`;
    }).join("");
    const slots = r.slots.map((s) => `<span class="slot-chip"><i>${esc(s.k)}</i>${esc(s.v)}</span>`).join("");
    const notes = r.notes.map((n) => `<li>${esc(n)}</li>`).join("");
    const warns = r.warnings.map((w) => `<div class="warning-item">${esc(w)}</div>`).join("");
    return `<article class="result-card status-${esc(r.status)}" data-idx="${i}">
      <div class="result-top">
        <span class="result-index">#${String(i + 1).padStart(2, "0")}</span>
        <div class="result-badges">
          ${badges}
          <span class="status-chip ${esc(r.status)}"><i></i>${statusText} · ${r.coverage}%</span>
        </div>
        <div class="result-tools"><button class="btn-mini btn-copy-one" type="button">复制译文</button></div>
      </div>
      <div class="result-src">
        <span class="lang-tag">EN</span>
        <p>${esc(r.source)}</p>
      </div>
      <div class="result-zh">
        <div class="zh-head"><span class="lang-tag zh">中文草稿</span><span class="edit-hint">可直接修改</span></div>
        <textarea class="draft-input" rows="1" spellcheck="false" aria-label="第 ${i + 1} 条中文译文草稿" placeholder="未识别，可在此手动翻译…">${esc(r.draft)}</textarea>
        <div class="draft-foot"><button class="link-btn btn-restore" type="button" hidden>恢复建议译文</button></div>
      </div>
      ${slots ? `<div class="slots-row"><span class="slots-title">槽位</span>${slots}</div>` : ""}
      ${(notes || warns) ? `<div class="result-analysis">
        ${notes ? `<div class="notes-block"><div class="block-title">语序与术语说明</div><ul>${notes}</ul></div>` : ""}
        ${warns ? `<div class="warnings ${r.status === "unknown" ? "warn-unknown" : ""}">${warns}</div>` : ""}
      </div>` : ""}
    </article>`;
  }

  function renderStats() {
    const s = SkillEngine.summarize(state.results);
    $("#statsStrip").innerHTML = `
      <span class="stat"><b>${s.total}</b> 条已翻译</span>
      <span class="stat stat-ok"><i></i>完全匹配 <b>${s.ok}</b></span>
      <span class="stat stat-partial"><i></i>部分匹配 <b>${s.partial}</b></span>
      <span class="stat stat-unknown"><i></i>未识别 <b>${s.unknown}</b></span>
      <span class="stat stat-cov">平均覆盖率 <b>${s.avgCoverage}%</b></span>`;
  }

  function renderResults() {
    const list = $("#resultsList");
    const results = state.results;
    const empty = $("#resultsEmpty");
    if (!results.length) {
      list.innerHTML = "";
      empty.hidden = false;
      $("#statsStrip").innerHTML = "";
      return;
    }
    empty.hidden = true;
    list.innerHTML = results.map((r, i) => resultCard(r, i)).join("");
    $$(".draft-input", list).forEach(autoSize);
    renderStats();
  }

  function translateNow() {
    const raw = $("#sourceInput").value;
    state.results = SkillEngine.translateBatch(raw);
    state.results.forEach((r) => { r.suggestedDraft = r.draft; });
    $("#resultsSub").textContent = "译文草稿可以直接修改，复制与导出会使用你修改后的版本。";
    renderResults();
    updateInputMeta();
  }

  function scheduleTranslate() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(translateNow, 180);
  }

  async function copyAll() {
    const drafts = state.results.map((r) => r.draft.trim()).filter(Boolean);
    if (!drafts.length) { toast("没有可复制的译文"); return; }
    const ok = await copyText(drafts.join("\n"));
    toast(ok ? `已复制 ${drafts.length} 条译文` : "复制失败，请手动选择文本复制");
  }

  function exportCsv() {
    if (!state.results.length) { toast("暂无可导出的结果"); return; }
    const header = ["序号", "英文原文", "中文译文", "匹配状态", "覆盖率(%)", "命中模板", "未识别提示"];
    const rows = state.results.map((r, i) => [
      i + 1,
      r.source,
      r.draft,
      STATUS_LABEL[r.status] || r.status,
      r.coverage,
      r.templates.map((id) => { const t = TEMPLATE_MAP[id]; return t ? `${id} ${t.name}` : id; }).join(" / "),
      r.warnings.join(" ")
    ]);
    const csv = "\uFEFF" + [header, ...rows].map((row) => row.map((v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "译技SkillText_翻译结果.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
    toast(`已导出 ${state.results.length} 条结果`);
  }

  /* ---------- 事件绑定 ---------- */
  function bindEvents() {
    // 导航
    $$(".nav-link").forEach((btn) => btn.addEventListener("click", () => {
      const page = btn.dataset.page;
      if (currentRoute() === page) showPage(page);
      else location.hash = page;
    }));
    $("#navToggle").addEventListener("click", () => {
      const nav = $("#mainNav");
      const open = nav.classList.toggle("open");
      $("#navToggle").setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("click", (e) => {
      const nav = $("#mainNav");
      if (nav.classList.contains("open") && !e.target.closest("#mainNav") && !e.target.closest("#navToggle")) {
        nav.classList.remove("open");
        $("#navToggle").setAttribute("aria-expanded", "false");
      }
    });
    window.addEventListener("hashchange", () => showPage(currentRoute()));

    // 输入区
    const sourceInput = $("#sourceInput");
    sourceInput.addEventListener("input", () => {
      updateInputMeta();
      if ($("#autoTranslate").checked) {
        scheduleTranslate();
      } else {
        $("#resultsSub").textContent = "输入已变化，点击“翻译成中文”更新结果（或打开自动翻译）。";
      }
    });
    $("#autoTranslate").addEventListener("change", (e) => {
      if (e.target.checked) translateNow();
    });
    $("#btnTranslate").addEventListener("click", () => {
      clearTimeout(debounceTimer);
      translateNow();
      toast(`已翻译 ${state.results.length} 条`);
    });
    $("#btnLoadExamples").addEventListener("click", () => {
      sourceInput.value = ALL_EXAMPLES.join("\n");
      translateNow();
      toast(`已载入 ${ALL_EXAMPLES.length} 条示例`);
    });
    $("#btnClear").addEventListener("click", () => {
      sourceInput.value = "";
      translateNow();
      sourceInput.focus();
    });
    $("#btnCopyAll").addEventListener("click", copyAll);
    $("#btnExportCsv").addEventListener("click", exportCsv);

    // 结果列表：编辑、单条复制、恢复建议
    $("#resultsList").addEventListener("input", (e) => {
      const ta = e.target.closest(".draft-input");
      if (!ta) return;
      const card = ta.closest(".result-card");
      const idx = Number(card.dataset.idx);
      const r = state.results[idx];
      if (!r) return;
      r.draft = ta.value;
      autoSize(ta);
      const restore = $(".btn-restore", card);
      if (restore) restore.hidden = (r.draft === r.suggestedDraft) || !r.suggestedDraft;
    });
    $("#resultsList").addEventListener("click", async (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const card = btn.closest(".result-card");
      if (!card) return;
      const idx = Number(card.dataset.idx);
      const r = state.results[idx];
      if (!r) return;
      if (btn.classList.contains("btn-copy-one")) {
        if (!r.draft.trim()) { toast("这条还没有译文，可直接在草稿框里手动翻译"); return; }
        const ok = await copyText(r.draft);
        if (ok) {
          toast("已复制译文");
          btn.textContent = "已复制 ✓";
          setTimeout(() => { btn.textContent = "复制译文"; }, 1400);
        } else {
          toast("复制失败，请手动选择文本复制");
        }
      } else if (btn.classList.contains("btn-restore")) {
        r.draft = r.suggestedDraft;
        const ta = $(".draft-input", card);
        ta.value = r.draft;
        autoSize(ta);
        btn.hidden = true;
        toast("已恢复建议译文");
      }
    });

    // 词汇表搜索
    $("#glossarySearch").addEventListener("input", renderGlossary);
  }

  /* ---------- 初始化 ---------- */
  function init() {
    const totalTerms = GLOSSARY.reduce((a, g) => a + g.entries.length, 0);
    ["factTemplates", "statTemplates"].forEach((id) => { const el = document.getElementById(id); if (el) el.textContent = TEMPLATES.length; });
    ["factTerms", "statTerms"].forEach((id) => { const el = document.getElementById(id); if (el) el.textContent = totalTerms; });
    ["factExamples", "statExamples"].forEach((id) => { const el = document.getElementById(id); if (el) el.textContent = ALL_EXAMPLES.length; });
    const siteUrl = location.href.split("#")[0];
    const link = $("#aboutSiteUrl");
    if (link) { link.textContent = siteUrl; link.href = siteUrl; }

    renderTemplates();
    renderGlossary();
    bindEvents();

    $("#sourceInput").value = DEFAULT_EXAMPLES.join("\n");
    translateNow();
    showPage(currentRoute());
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
