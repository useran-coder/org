#!/usr/bin/env node
/* HUB 조직도 자료(JSON 파일) → index.html 의 조직 자료 갱신
   사용:  node sync/apply.js hub.json  [--dry]
   - 색·메모·배치·보좌조직 설정은 그대로 두고 이름·직급·직책·소속·정원만 바꿉니다.
   - 바뀐 내용이 없으면 파일을 건드리지 않고 NOCHANGE 를 찍습니다. */
'use strict';
var fs = require('fs'), path = require('path');
var ROOT = path.join(__dirname, '..');
var FILE = path.join(ROOT, 'index.html');
var hubPath = process.argv[2], dry = process.argv.indexOf('--dry') > 0;
if (!hubPath) { console.error('사용법: node sync/apply.js hub.json [--dry]'); process.exit(2); }

var html = fs.readFileSync(FILE, 'utf8');

/* 변환기는 index.html 안에 들어 있는 사본(HUB2SEED 표시 구간)을 그대로 읽어 씁니다.
   화면과 자동 반영이 서로 다른 규칙으로 돌아가는 일을 막기 위해 사본을 따로 두지 않습니다. */
var H;
(function () {
  var m = /\/\*HUB2SEED_START\*\/([\s\S]*?)\/\*HUB2SEED_END\*\//.exec(html);
  if (m) {
    var mod = { exports: {} };
    new Function('module', 'exports', m[1])(mod, mod.exports);
    H = mod.exports;
    fs.writeFileSync(path.join(__dirname, 'hub2seed.js'), m[1]);   /* 읽기용 사본 갱신 */
  } else {
    H = require('./hub2seed.js');
  }
})();
var hub = JSON.parse(fs.readFileSync(hubPath, 'utf8'));
if (typeof hub === 'string') hub = JSON.parse(hub);          /* 문자열로 저장된 경우 */

var re = /(<script type="application\/json" id="seed">)([\s\S]*?)(<\/script>)/;
var m = re.exec(html);
if (!m) { console.error('index.html 에서 조직 자료를 찾지 못했습니다'); process.exit(1); }
var data = JSON.parse(m[2]);

var next = H.convert(hub, data.root);
var diff = H.diff(data.root, next);
var cnt = H.count(next);

if (!diff.length) { console.log('NOCHANGE 현원 ' + cnt.cur + ' / 정원 ' + cnt.q); process.exit(0); }
console.log('CHANGED ' + diff.length + '건 · 현원 ' + cnt.cur + ' / 정원 ' + cnt.q);
diff.forEach(function (d) { console.log(' - ' + d); });
if (dry) process.exit(0);

var now = new Date(Date.now() + 9 * 3600 * 1000);            /* 한국 시간 */
data.root = next;
data.asOf = now.toISOString().slice(0, 10);
var json = JSON.stringify(data).replace(/</g, '\\u003c');
html = html.replace(re, function (all, a, b, c) { return a + json + c; });
html = html.replace(/var ORG_VER='v(\d+)';/, function (all, n) { return "var ORG_VER='v" + (+n + 1) + "';"; });
html = html.replace(/<meta name="org-count" content="[^"]*">/, '<meta name="org-count" content="' + cnt.cur + '/' + cnt.q + '">');
fs.writeFileSync(FILE, html);
console.log('WROTE ' + FILE + ' · ' + (/var ORG_VER='(v\d+)'/.exec(html) || [])[1] + ' · 기준일 ' + data.asOf);
