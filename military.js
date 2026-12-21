/* military.js — 军事理论思考题背诵册（数据在 data-military.js 的 JUNLI）
 * 结构：组 A/B -> 专题 -> 题目卡片（概念/简答/论述/时间/引述，★ 为老师特别提醒）。
 * 卡片只显示题目；点击展开答案要点与助记提示（markdown，marked 渲染）。
 * 打卡状态用 localStorage（key: military.checkin.<题目编号>，值为打卡日期）。
 */
(function () {
  "use strict";

  var PREFIX = "military.checkin.";
  var app = document.getElementById("app");

  /* ---------- localStorage helpers ---------- */
  function getCheckin(id) {
    try { return localStorage.getItem(PREFIX + id); } catch (e) { return null; }
  }
  function setCheckin(id, val) {
    try {
      if (val) localStorage.setItem(PREFIX + id, val);
      else localStorage.removeItem(PREFIX + id);
    } catch (e) { /* ignore */ }
  }
  function todayStr() {
    var d = new Date();
    function p(n) { return String(n).padStart(2, "0"); }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  /* ---------- markdown -> html ---------- */
  function renderMd(src) {
    if (!window.marked) return "<p>" + esc(src).replace(/\n/g, "<br>") + "</p>";
    return marked.parse(src);
  }

  /* ---------- HTML builders ---------- */
  function checkBtnHtml(id) {
    var done = getCheckin(id);
    if (done) {
      return '<button class="check done" type="button" data-check="' + id +
        '" title="点击取消打卡">✅ ' + done + '</button>';
    }
    return '<button class="check" type="button" data-check="' + id + '" title="标记为已打卡">打卡</button>';
  }

  function typeBadge(t) {
    return '<span class="tag tag-' + t + '">' + t + "</span>";
  }

  function renderInline(src) {
    if (window.marked && marked.parseInline) return marked.parseInline(src);
    return esc(src);
  }

  function tipsHtml(tips) {
    if (!tips || !tips.length) return "";
    return tips.map(function (t) {
      return '<div class="tipbox"><b class="tip-label">' + esc(t[0]) +
        '</b><span class="tip-text">' + renderInline(t[1]) + "</span></div>";
    }).join("");
  }

  function bodyHtml(q) {
    var meta = "📌 " + q.label + (q.src ? '　<span class="src-note">' + esc(q.src) + "</span>" : "");
    return '<div class="meta">' + meta + "</div>" +
      '<div class="sec md">' + renderMd(q.body) + "</div>" +
      tipsHtml(q.tips);
  }

  /* ---------- render ---------- */
  function render() {
    var html = "";
    JUNLI.forEach(function (grp, gi) {
      html += '<section class="group chapter' + (gi === 0 ? " open" : "") + '" data-chapter="' + grp.id + '">' +
        '<div class="group-head chapter-head" role="button" tabindex="0" data-toggle="chapter">' +
        '<span class="chev">▶</span>' +
        '<span class="ginfo">' +
        "<h2>" + esc(grp.title) + "</h2>" +
        '<p class="gnote">' + esc(grp.note) + "</p>" +
        "</span>" +
        '<span class="gprog"><span class="gprog-text" data-cprog="' + grp.id + '"></span>' +
        '<span class="bar"><i data-cbar="' + grp.id + '" style="width:0%"></i></span></span>' +
        "</div>" +
        '<div class="group-body">';

      grp.topics.forEach(function (tp) {
        html += '<section class="group lecture" data-lecture="' + tp.id + '">' +
          '<div class="group-head lecture-head" role="button" tabindex="0" data-toggle="lecture">' +
          '<span class="chev">▶</span>' +
          '<span class="ginfo">' +
          '<h3 class="ltitle">' + esc(tp.title) +
          ' <span class="trange">' + esc(tp.range) + "</span></h3>" +
          '<p class="gnote lnote">' + esc(tp.date) + " · " + esc(tp.note) + "</p>" +
          "</span>" +
          '<span class="gprog"><span class="gprog-text" data-lprog="' + tp.id + '"></span>' +
          '<span class="bar"><i data-lbar="' + tp.id + '" style="width:0%"></i></span></span>' +
          "</div>" +
          '<div class="group-body">';

        tp.qs.forEach(function (q) {
          html += '<article class="card no-body" data-card="' + q.id + '">' +
            '<div class="card-head" role="button" tabindex="0" data-toggle="card">' +
            '<span class="arrow">▶</span>' +
            '<span class="cno">' + esc(q.no) + "</span>" +
            (q.star ? '<span class="star" title="老师特别提醒">★</span>' : "") +
            typeBadge(q.type) +
            '<span class="ctitle">' + esc(q.title) + "</span>" +
            checkBtnHtml(q.id) +
            "</div>" +
            '<div class="card-body"></div>' +
            "</article>";
        });

        html += tipsHtml(tp.tips);
        html += "</div></section>"; // topic
      });

      html += "</div></section>"; // group
    });
    app.innerHTML = html;
    updateProgress();
  }

  /* ---------- progress ---------- */
  function updateProgress() {
    var total = 0, done = 0;
    JUNLI.forEach(function (grp) {
      var ct = 0, cd = 0;
      grp.topics.forEach(function (tp) {
        var lt = 0, ld = 0;
        tp.qs.forEach(function (q) {
          lt += 1;
          if (getCheckin(q.id)) ld += 1;
        });
        ct += lt; cd += ld;
        setProg('[data-lprog="' + tp.id + '"]', '[data-lbar="' + tp.id + '"]', ld, lt);
      });
      total += ct; done += cd;
      setProg('[data-cprog="' + grp.id + '"]', '[data-cbar="' + grp.id + '"]', cd, ct);
    });
    document.getElementById("overall-text").textContent = done + " / " + total;
    document.getElementById("overall-bar").style.width = (total ? (done / total) * 100 : 0) + "%";
  }
  function setProg(textSel, barSel, d, t) {
    var tEl = document.querySelector(textSel);
    var bEl = document.querySelector(barSel);
    if (tEl) tEl.innerHTML = "<b>" + d + "</b> / " + t + " 已打卡";
    if (bEl) bEl.style.width = (t ? (d / t) * 100 : 0) + "%";
  }

  /* ---------- events ---------- */
  app.addEventListener("click", function (ev) {
    var checkBtn = ev.target.closest("[data-check]");
    if (checkBtn) {
      ev.stopPropagation();
      var cid = checkBtn.getAttribute("data-check");
      if (getCheckin(cid)) {
        setCheckin(cid, null);
      } else {
        setCheckin(cid, todayStr());
      }
      var done = getCheckin(cid);
      if (done) {
        checkBtn.classList.add("done");
        checkBtn.textContent = "✅ " + done;
        checkBtn.title = "点击取消打卡";
      } else {
        checkBtn.classList.remove("done");
        checkBtn.textContent = "打卡";
        checkBtn.title = "标记为已打卡";
      }
      updateProgress();
      return;
    }

    var head = ev.target.closest("[data-toggle]");
    if (!head) return;

    var kind = head.getAttribute("data-toggle");
    if (kind === "chapter" || kind === "lecture") {
      head.parentElement.classList.toggle("open");
      return;
    }

    var card = head.closest(".card");
    if (!card) return;
    var isOpen = card.classList.contains("open");
    if (isOpen) {
      card.classList.remove("open");
      return;
    }
    if (card.classList.contains("no-body")) {
      var q = findQuestion(card.getAttribute("data-card"));
      if (!q) return;
      card.querySelector(".card-body").innerHTML = bodyHtml(q);
      card.classList.remove("no-body");
    }
    card.classList.add("open");
  });

  app.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    var head = ev.target.closest && ev.target.closest("[data-toggle]");
    if (!head) return;
    ev.preventDefault();
    head.click();
  });

  function findQuestion(id) {
    for (var i = 0; i < JUNLI.length; i++) {
      var grp = JUNLI[i];
      for (var j = 0; j < grp.topics.length; j++) {
        var tp = grp.topics[j];
        for (var k = 0; k < tp.qs.length; k++) {
          if (tp.qs[k].id === id) return tp.qs[k];
        }
      }
    }
    return null;
  }

  render();
})();
