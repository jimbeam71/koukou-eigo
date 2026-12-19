(function () {
  'use strict';
  var E = window.Eigo, KEY = 'eigo_choubun_v1', esc = E.esc;
  var app = document.getElementById('app'), D = null, T = {}, W = [], st = E.load(KEY, { done: {} }), au = null;
  function play(f, rate) { try { if (au) au.pause(); au = new Audio(f); au.preservesPitch = true; au.webkitPreservesPitch = true; au.playbackRate = rate || 1; au.play().catch(function () {}); } catch (e) {} }
  Promise.all([fetch('data/choubun.json').then(function (r) { return r.json(); }), fetch('data/tango.json').then(function (r) { return r.json(); })]).then(function (r) {
    D = r[0]; W = r[1].words; W.forEach(function (w) { T[w.id] = w; }); route();
  });
  window.addEventListener('hashchange', route);
  function find(id) { return D.items.filter(function (x) { return x.id === id; })[0]; }
  function route() {
    var m = /^#(c\d+)$/.exec(location.hash), it = m ? find(m[1]) : null;
    document.getElementById('back').setAttribute('href', it ? 'choubun.html' : 'index.html');
    document.getElementById('back').textContent = it ? '← 一覧' : '← トップ';
    window.scrollTo(0, 0);
    if (it) read(it); else list();
  }
  function list() {
    var h = '<h1>長文</h1><p class="lead">1本 約100語（1〜2分）。単語帳で覚えた語がたくさん出てきます。「読む → 聞く → 内容の問題 → 単語の確認」。いまは ' + D.items.length + ' 本。</p><div class="menu">';
    D.items.forEach(function (it, i) {
      var d = st.done[it.id];
      h += '<a class="card" href="#' + it.id + '"><span class="num' + (d ? ' done' : '') + '">' + (d ? '✓' : i + 1) + '</span><span class="body"><b>' + esc(it.title) + '</b><span class="muted small">' + esc(it.titleJa) + '　<span class="tag">' + esc(it.tag) + '</span>' + (d ? '<br>前回：' + d.score + ' / ' + d.total : '') + '</span></span><span class="go">›</span></a>';
    });
    app.innerHTML = h + '</div>';
  }
  function body(it) {
    return it.en.replace(/\{\{([^|}]+)\|([^}]+)\}\}/g, function (_, s, lem) {
      var w = W.filter(function (x) { return x.en.toLowerCase() === lem.toLowerCase(); })[0];
      return w ? '<span class="vw" data-id="' + w.id + '">' + esc(s) + '</span>' : esc(s);
    }).replace(/&amp;/g, '&');
  }
  function read(it) {
    var h = '<div class="muted small"><span class="tag">' + esc(it.tag) + '</span> 約' + it.words + '語</div><h1 style="font-size:22px">' + esc(it.title) + '</h1><div class="muted small">' + esc(it.titleJa) + '</div>' +
      '<p><button class="btn sm" id="p1">▶ 聞く</button> <button class="btn sm" id="p2">▶ ゆっくり</button></p>' +
      '<div class="card"><p class="passage">' + body(it) + '</p></div>' +
      '<p class="muted small">点線の語をタップすると意味が出ます（単語帳の語です）。</p><div id="wb" class="wbox"></div>' +
      '<button class="btn block" id="tr">日本語訳を見る</button><div id="trb"></div>' +
      '<div class="box"><b class="t">一言まとめ</b>' + esc(it.summary) + '</div>' +
      '<button class="btn primary block" id="go">問題へ（内容 ' + it.qs.length + '問 ＋ 単語 ' + (it.quiz || it.vocab).length + '問）</button>';
    app.innerHTML = h;
    document.getElementById('p1').onclick = function () { play('audio/c/' + it.id + '.mp3', 1); };
    document.getElementById('p2').onclick = function () { play('audio/c/' + it.id + '.mp3', 0.75); };
    document.getElementById('tr').onclick = function () { var b = document.getElementById('trb'); b.innerHTML = b.innerHTML ? '' : '<div class="card"><p style="line-height:1.9;margin:0">' + esc(it.ja) + '</p></div>'; };
    Array.prototype.forEach.call(app.querySelectorAll('.vw'), function (s) {
      s.onclick = function () {
        Array.prototype.forEach.call(app.querySelectorAll('.vw.on'), function (x) { x.classList.remove('on'); });
        s.classList.add('on');
        var w = T[s.getAttribute('data-id')];
        document.getElementById('wb').innerHTML = '<div class="card"><b style="font-size:19px">' + esc(w.en) + '</b> <span class="tag">' + esc(w.pos) + '</span> <button class="btn sm" id="wp">▶</button><div style="font-weight:700">' + esc(w.ja) + '</div><div class="muted small">' + esc(w.exJa) + '</div></div>';
        document.getElementById('wp').onclick = function () { play('audio/w/' + w.id + '.mp3', 1); };
      };
    });
    document.getElementById('go').onclick = function () { quiz(it); };
  }
  function distract(w) {
    var pool = W.filter(function (x) { return x.id !== w.id && x.ja !== w.ja && x.pos === w.pos && !(w.grp && x.grp === w.grp); });
    return E.shuffle(pool).slice(0, 3).map(function (x) { return x.ja; });
  }
  function quiz(it) {
    var Q = [];
    it.qs.forEach(function (q) {
      var opts = E.shuffle(q.opts.map(function (o, i) { return { o: o, a: i === q.ans }; }));
      Q.push({ type: 'r', q: q.q, opts: opts.map(function (x) { return x.o; }), ans: q.opts[q.ans], w: q.why });
    });
    E.shuffle(it.quiz || it.vocab).forEach(function (id) {
      var w = T[id];
      Q.push({ type: 'v', q: w.en, opts: E.shuffle([w.ja].concat(distract(w))), ans: w.ja, w: w.en + '＝' + w.ja + '\n' + w.ex, id: id });
    });
    var i = 0, score = 0, miss = [];
    function show() {
      var q = Q[i];
      var h = '<div class="muted small">' + (i + 1) + ' / ' + Q.length + '　<span class="tag">' + (q.type === 'r' ? '内容' : '単語') + '</span></div><div class="card"><div style="font-size:' + (q.type === 'v' ? '24px;font-weight:800' : '18px') + ';line-height:1.7">' + esc(q.q) + '</div></div><div class="choices">';
      q.opts.forEach(function (o, j) { h += '<button class="choice" data-j="' + j + '">' + esc(o) + '</button>'; });
      app.innerHTML = h + '</div><div id="fb"></div>';
      Array.prototype.forEach.call(app.querySelectorAll('.choice'), function (b) {
        b.onclick = function () {
          var j = +b.getAttribute('data-j'), ok = q.opts[j] === q.ans;
          if (ok) score++; else miss.push(i);
          Array.prototype.forEach.call(app.querySelectorAll('.choice'), function (x) {
            x.disabled = true; var k = +x.getAttribute('data-j');
            if (q.opts[k] === q.ans) x.classList.add('ok'); else if (k === j) x.classList.add('ng');
          });
          document.getElementById('fb').innerHTML = '<div class="box ' + (ok ? '' : 'point') + '"><b class="t">' + (ok ? '正解！' : '正解は「' + esc(q.ans) + '」') + '</b>' + esc(q.w).replace(/\n/g, '<br>') + '</div>' + (q.id ? '<button class="btn sm" id="pl">▶ 単語を聞く</button> ' : '') + '<button class="btn primary block" id="nx" style="margin-top:10px">' + (i + 1 < Q.length ? '次へ' : '結果を見る') + '</button>';
          if (q.id) document.getElementById('pl').onclick = function () { play('audio/w/' + q.id + '.mp3', 1); };
          document.getElementById('nx').onclick = function () { i++; if (i < Q.length) show(); else fin(); };
        };
      });
      window.scrollTo(0, 0);
    }
    function fin() {
      E.markActive();
      var best = st.done[it.id];
      st.done[it.id] = { score: Math.max(score, best ? best.score : 0), total: Q.length };
      E.save(KEY, st);
      var h = '<h1>' + score + ' / ' + Q.length + '</h1><p class="lead">' + (score === Q.length ? '全問正解！' : score >= Q.length * 0.8 ? 'いい感じ。まちがえたところだけ見直そう。' : 'もう一度、読み直してからやってみよう。') + '</p>';
      if (miss.length) {
        h += '<h3>まちがえた問題</h3>';
        miss.forEach(function (k) { var q = Q[k]; h += '<div class="card"><b>' + esc(q.q) + '</b><div class="muted small">正解：' + esc(q.ans) + '</div></div>'; });
      }
      h += '<button class="btn block" id="re">もう一度</button><p></p><a class="btn block" href="#' + it.id + '" id="rd">読み直す</a><p></p><a class="btn block" href="choubun.html">一覧へ</a>';
      app.innerHTML = h;
      document.getElementById('re').onclick = function () { quiz(it); };
      document.getElementById('rd').onclick = function (e) { e.preventDefault(); read(it); };
    }
    show();
  }
})();
