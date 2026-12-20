/* HUB 조직도 화면(hub.dbang.co.kr/org-chart)에서 조직·구성원을 읽어 JSON 문자열로 돌려줍니다.
   - 조직도 HTML의 [HUB 조직도 가져오기] 창에 붙여 넣을 자료를 만듭니다.
   - 자동 업데이트 작업도 이 코드를 HUB 화면에서 실행해 자료를 받습니다. */
(function () {
  'use strict';
  var cntByOpen = {};
  document.querySelectorAll('[data-open]').forEach(function (e) {
    var c = e.querySelector('.org-cnt');
    if (c && c.getAttribute('title')) cntByOpen[e.getAttribute('data-open')] = c.getAttribute('title');
  });
  var best = {};
  document.querySelectorAll('[data-path]').forEach(function (e) {
    var p = e.getAttribute('data-path');
    var ms = [].slice.call(e.querySelectorAll('.org-p')).filter(function (d) { return d.closest('[data-path]') === e; });
    var cur = best[p];
    if (!cur || ms.length > cur.m.length) {
      var t = e.getAttribute('data-title');
      var o = { m: ms.map(function (d) {
        var a = d.querySelector('.org-p-name a');
        var g = function (s) { var x = d.querySelector(s); return x ? x.textContent.trim() : ''; };
        return [ a ? a.textContent.trim() : g('.org-p-name'),
                 a ? a.getAttribute('href').split('/').pop() : '',
                 g('.org-p-pos'), g('.org-p-duty'),
                 /org-p-lead/.test(d.className + '') ? 1 : 0 ].join('|');
      }) };
      if (t) o.t = t; else o.g = 1;                 /* 이름표가 없는 묶음 = 부문 */
      if (cur && cur.c) o.c = cur.c;
      best[p] = o;
    }
    if (!best[p].c) {
      var txt = cntByOpen[p];
      if (!txt && e.hasAttribute('data-expand')) {            /* 본부·센터 카드는 «7/8» 글씨로만 있음 */
        var mm = /(\d+)\s*\/\s*(\d+)/.exec(e.textContent.replace(/\s+/g, ''));
        if (mm) txt = '현원 ' + mm[1] + ' / 정원 ' + mm[2];
      }
      if (txt) best[p].c = txt;
    }
  });
  if (Object.keys(best).length < 5) throw new Error('조직도 화면이 아닙니다 — hub.dbang.co.kr/org-chart 에서 실행하세요');
  return JSON.stringify(best);
})();
