/* sixiang.js — 大学生思想文化素养 思考题与知识点（数据在 data.js 的 SIXIANG）
 * 结构：老师 teacher -> 讲 lecture -> 小节 card（思考题/知识点/事务）。
 * 卡片标题只显示题目；点击展开原视频截图与需要记忆的知识点（markdown，MathJax 懒渲染）。
 * 打卡状态用 localStorage（key: sixiang.checkin.<小节id>，值为打卡日期）。
 */
(function () {
  "use strict";

  var PREFIX = "sixiang.checkin.";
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

  /* ---------- MathJax ---------- */
  function typeset(el) {
    if (window.MathJax && window.MathJax.typesetPromise) {
      window.MathJax.typesetPromise(el ? [el] : undefined).catch(function () {});
    }
  }

  /* ---------- markdown -> html（数学保护） ---------- */
  function renderMd(src) {
    if (!window.marked) return "<p>" + src.replace(/\n/g, "<br>") + "</p>";
    var math = [];
    var s = src.replace(/\$\$[\s\S]*?\$\$/g, function (m) {
      math.push(m); return "\u0000M" + (math.length - 1) + "\u0000";
    });
    s = s.replace(/\$[^$\n]*?\$/g, function (m) {
      math.push(m); return "\u0000M" + (math.length - 1) + "\u0000";
    });
    var html = marked.parse(s);
    html = html.replace(/\u0000M(\d+)\u0000/g, function (_, i) { return math[+i]; });
    return html;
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

  function tagBadge(tag) {
    return '<span class="tag tag-' + tag + '">' + tag + "</span>";
  }

  function framesHtml(sec) {
    if (!sec.frames || !sec.frames.length) return "";
    var items = sec.frames.map(function (f) {
      var src = "images/" + sec.dateDir + "/" + f.file;
      return '<figure class="shot">' +
        '<a href="' + src + '" target="_blank" rel="noopener">' +
        '<img src="' + src + '" alt="' + f.file + '" loading="lazy"></a>' +
        "</figure>";
    }).join("");
    return '<h3 class="sec-title">原视频截图（' + sec.frames.length + " 张，点击看原图）</h3>" +
      '<div class="shots">' + items + "</div>" +
      '<p class="frame-caption">' + sec.frames[0].caption + "</p>";
  }

  function bodyHtml(sec) {
    var md = sec.body || "";
    return '<div class="meta">🕐 时间 ' + (sec.time || "—") + "</div>" +
      '<div class="sec md">' + renderMd(md) + "</div>" +
      framesHtml(sec);
  }

  /* ---------- render ---------- */
  function render() {
    var html = "";
    SIXIANG.forEach(function (ch, ci) {
      html += '<section class="group chapter' + (ci === 0 ? " open" : "") + '" data-chapter="' + ch.id + '">' +
        '<div class="group-head chapter-head" role="button" tabindex="0" data-toggle="chapter">' +
        '<span class="chev">▶</span>' +
        '<span class="ginfo">' +
        "<h2>" + ch.title + "</h2>" +
        '<p class="gnote">' + ch.note + "</p>" +
        "</span>" +
        '<span class="gprog"><span class="gprog-text" data-cprog="' + ch.id + '"></span>' +
        '<span class="bar"><i data-cbar="' + ch.id + '" style="width:0%"></i></span></span>' +
        "</div>" +
        '<div class="group-body">';

      ch.lectures.forEach(function (lec) {
        html += '<section class="group lecture" data-lecture="' + lec.dateDir + '">' +
          '<div class="group-head lecture-head" role="button" tabindex="0" data-toggle="lecture">' +
          '<span class="chev">▶</span>' +
          '<span class="ginfo">' +
          '<h3 class="ltitle">' + lec.title + "</h3>" +
          '<p class="gnote lnote">' + lec.note + "</p>" +
          "</span>" +
          '<span class="gprog"><span class="gprog-text" data-lprog="' + lec.dateDir + '"></span>' +
          '<span class="bar"><i data-lbar="' + lec.dateDir + '" style="width:0%"></i></span></span>' +
          "</div>" +
          '<div class="group-body">';

        lec.sections.forEach(function (sec) {
          sec.dateDir = lec.dateDir; // for image paths
          html += '<article class="card no-body" data-card="' + sec.id + '">' +
            '<div class="card-head" role="button" tabindex="0" data-toggle="card">' +
            '<span class="arrow">▶</span>' +
            '<span class="cno">' + sec.no + "</span>" +
            tagBadge(sec.tag) +
            '<span class="ctitle">' + sec.title + "</span>" +
            '<span class="ctime">' + (sec.time || "") + "</span>" +
            checkBtnHtml(sec.id) +
            "</div>" +
            '<div class="card-body"></div>' +
            "</article>";
        });

        html += "</div></section>"; // lecture
      });

      html += "</div></section>"; // chapter
    });
    app.innerHTML = html;
    updateProgress();
  }

  /* ---------- progress ---------- */
  function updateProgress() {
    var total = 0, done = 0;
    SIXIANG.forEach(function (ch) {
      var ct = 0, cd = 0;
      ch.lectures.forEach(function (lec) {
        var lt = 0, ld = 0;
        lec.sections.forEach(function (sec) {
          lt += 1;
          if (getCheckin(sec.id)) ld += 1;
        });
        ct += lt; cd += ld;
        setProg('[data-lprog="' + lec.dateDir + '"]', '[data-lbar="' + lec.dateDir + '"]', ld, lt);
      });
      total += ct; done += cd;
      setProg('[data-cprog="' + ch.id + '"]', '[data-cbar="' + ch.id + '"]', cd, ct);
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

    // card toggle (lazy-render body on first expand)
    var card = head.closest(".card");
    if (!card) return;
    var isOpen = card.classList.contains("open");
    if (isOpen) {
      card.classList.remove("open");
      return;
    }
    if (card.classList.contains("no-body")) {
      var sec = findSection(card.getAttribute("data-card"));
      if (!sec) return;
      card.querySelector(".card-body").innerHTML = bodyHtml(sec);
      card.classList.remove("no-body");
      typeset(card.querySelector(".card-body"));
    }
    card.classList.add("open");
  });

  // keyboard support for the div "buttons"
  app.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    var head = ev.target.closest && ev.target.closest("[data-toggle]");
    if (!head) return;
    ev.preventDefault();
    head.click();
  });

  function findSection(sid) {
    for (var i = 0; i < SIXIANG.length; i++) {
      var ch = SIXIANG[i];
      for (var j = 0; j < ch.lectures.length; j++) {
        var lec = ch.lectures[j];
        for (var k = 0; k < lec.sections.length; k++) {
          if (lec.sections[k].id === sid) return lec.sections[k];
        }
      }
    }
    return null;
  }

  render();
})();
