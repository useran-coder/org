
/* HUB 조직도(hub.dbang.co.kr/org-chart) 추출자료 → 전사 조직도 데이터 변환
   브라우저(조직도 HTML 안) · Node(자동 업데이트 스크립트) 공용.
   입력: {"경로":{t:조직명, g:1(부문), c:"현원 N / 정원 M", m:["이름|HUB번호|직급|직책|대표(1/0)", ...]}, ...} */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HUB2SEED = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var CHILD_TYPE = {'임원':'본부','실':'팀','본부':'팀','센터':'팀','부문':'팀','팀':'파트','파트':'라인','라인':'기타','기타':'기타'};
  var PALETTE = ['#d7263d','#2f6fd6','#159a6c','#e08a1e','#7b5cc4','#0e8a8a','#b8456b','#4a7c2f'];

  function hash(s){var h=5381,i;for(i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(36);}
  function parseCnt(s){var m=/현원\s*(\d+)\s*\/\s*정원\s*(\d+)/.exec(s||'');return m?{cur:+m[1],q:+m[2]}:null;}
  function lastSeg(p){var i=p.lastIndexOf(' ');return i<0?p:p.slice(i+1);}

  /* 기존 데이터 색인: 경로(임원은 임원#n) → 조직, HUB번호 → 구성원 */
  function indexPrev(rootUnit){
    var byPath={}, byHub={}, byHubUnit={}, ui={n:0};
    (function walk(u,anc){
      var p = (u.type==='임원') ? ('임원#'+(ui.n++)) : anc.concat([u.name]).join(' ');
      byPath[p]=u;
      (u.members||[]).forEach(function(m){ if(m.hubId){ byHub[String(m.hubId)]=m; byHubUnit[String(m.hubId)]=p; } });
      var nextAnc = (u.type==='임원') ? [] : anc.concat([u.name]);
      (u.children||[]).forEach(function(c){ walk(c,nextAnc); });
    })(rootUnit,[]);
    return {byPath:byPath, byHub:byHub, byHubUnit:byHubUnit};
  }

  function convert(hub, prevRoot){
    var prev = prevRoot ? indexPrev(prevRoot) : {byPath:{},byHub:{},byHubUnit:{}};
    var paths = Object.keys(hub);
    var execs = paths.filter(function(p){return /^임원#/.test(p);})
                     .sort(function(a,b){return (+a.split('#')[1])-(+b.split('#')[1]);});
    var others = paths.filter(function(p){return !/^임원#/.test(p);});
    if(!execs.length) throw new Error('임원(회장) 자료가 없습니다 — HUB 조직도 화면에서 다시 가져와 주세요');
    if(others.length<3) throw new Error('조직 자료가 너무 적습니다 ('+others.length+'개) — 가져오기를 다시 해 주세요');

    var nodes={};
    function mk(path){
      var h=hub[path]||{}, pv=prev.byPath[path];
      var name = /^임원#/.test(path) ? (h.t||'임원') : (h.t || lastSeg(path));
      var n={ id:(pv&&pv.id)||('u'+hash(path)), name:name, type:'팀', quota:null, members:[], children:[] };
      if(pv){ if(pv.color)n.color=pv.color; if(pv.layout)n.layout=pv.layout; if(pv.staff)n.staff=true; if(pv.memo)n.memo=pv.memo; }
      n._path=path; n._h=h;
      (h.m||[]).forEach(function(s){
        var f=String(s).split('|'), nm=(f[0]||'').trim(), hubId=(f[1]||'').trim();
        if(!hubId) return;                       /* 공석 표시 줄은 제외 (정원으로만 표시) */
        var pm=prev.byHub[hubId]||{};
        var rank=(f[2]||'').trim(), duty=(f[3]||'').trim();
        if(rank==='—')rank=''; if(duty==='공석')duty='';
        n.members.push({ id:pm.id||('m'+hubId), name:nm, rank:rank, duty:duty, lead:f[4]==='1', hubId:hubId });
      });
      nodes[path]=n; return n;
    }
    paths.forEach(mk);

    /* 상위 조직 연결: 자기 경로의 가장 긴 접두 경로가 부모 */
    var rootUnit = nodes[execs[0]];
    for(var i=1;i<execs.length;i++) nodes[execs[i-1]].children.push(nodes[execs[i]]);
    var lastExec = nodes[execs[execs.length-1]];
    others.forEach(function(p){
      var parent=null;
      others.forEach(function(q){ if(q!==p && p.indexOf(q+' ')===0 && (!parent||q.length>parent.length)) parent=q; });
      (parent?nodes[parent]:lastExec).children.push(nodes[p]);
    });

    /* 유형 */
    (function typeWalk(u,parentType){
      var h=u._h||{}, pv=prev.byPath[u._path];
      if(/^임원#/.test(u._path)) u.type='임원';
      else if(h.g) u.type='부문';
      else if(pv&&pv.type) u.type=pv.type;
      else if(/본부$/.test(u.name)) u.type='본부';
      else if(/센터$/.test(u.name)) u.type='센터';
      else if(/실$/.test(u.name)) u.type='실';
      else if(/팀$/.test(u.name)) u.type='팀';
      else if(/파트$/.test(u.name)) u.type='파트';
      else if(/라인$/.test(u.name)) u.type='라인';
      else u.type=CHILD_TYPE[parentType]||'팀';
      u.children.forEach(function(c){ typeWalk(c,u.type); });
    })(rootUnit,'임원');

    /* 정원: HUB 숫자는 하위 포함 → 직속 정원 = 전체 − 하위 합계 */
    (function quotaWalk(u){
      u.children.forEach(quotaWalk);
      var t=parseCnt(u._h&&u._h.c);
      if(!t){ var pv=prev.byPath[u._path]; u.quota = pv && pv.quota!==undefined ? pv.quota : null; return; }
      var sum=0;
      u.children.forEach(function(c){ var ct=parseCnt(c._h&&c._h.c); if(ct) sum+=ct.q; });
      var own=t.q-sum;
      u.quota = own<0 ? t.q : own;      /* HUB 정원이 하위보다 작게 입력된 경우 그대로 씀 */
    })(rootUnit);

    /* 색: 임원 바로 아래 본부·센터·실에 색이 없으면 채움 */
    var ci=0;
    (function colorWalk(u){
      u.children.forEach(function(c){
        if(u.type==='임원' && c.type!=='임원' && !c.color && !c.staff) c.color=PALETTE[(ci++)%PALETTE.length];
        colorWalk(c);
      });
    })(rootUnit);

    /* 업무상 파견 다시 적용: 공식 소속은 HUB 를 따르되, 업무이동해 둔 사람은 일하던 조직에 그대로 둡니다 */
    var byId={};
    (function w(u){ byId[u.id]=u; u.children.forEach(w); })(rootUnit);
    Object.keys(prev.byHub).forEach(function(k){
      var pm=prev.byHub[k];
      if(!pm.workFrom || !byId[pm.workFrom]) return;
      var dest=nodes[prev.byHubUnit[k]];
      if(!dest) return;
      var cur=null, idx=-1;
      (function w(u){ u.members.forEach(function(m,i){ if(!cur && String(m.hubId)===k){ cur=u; idx=i; } }); u.children.forEach(w); })(rootUnit);
      if(!cur || cur===dest) return;
      var m=cur.members.splice(idx,1)[0];
      m.workLead=!!(m.lead||pm.workLead); m.workPos=pm.workPos!=null?pm.workPos:idx;
      m.lead=false; m.workFrom=pm.workFrom; if(pm.workAt)m.workAt=pm.workAt;
      if(pm.lead&&!dest.members.some(function(x){return x.lead;})){m.lead=true;dest.members.unshift(m);} else dest.members.push(m);
    });

    /* 겸직: 같은 사람이 두 곳 이상이면 마지막 한 곳만 인원으로 셈 */
    var occ={};
    (function walk(u){ u.members.forEach(function(m){ (occ[m.hubId]=occ[m.hubId]||[]).push(m); }); u.children.forEach(walk); })(rootUnit);
    Object.keys(occ).forEach(function(k){
      var list=occ[k];
      list.forEach(function(m,i){ if(list.length>1 && i<list.length-1) m.concurrent=true; else delete m.concurrent; });
    });

    (function clean(u){ delete u._path; delete u._h; u.children.forEach(clean); })(rootUnit);
    return rootUnit;
  }

  /* 바뀐 내용 요약 */
  function diff(prevRoot, nextRoot){
    function flat(r){
      var p={}, o={};
      if(!r) return {p:p,o:o};
      (function walk(u,anc){
        var path=anc.concat([u.name]).join(' > ');
        o[path]={name:u.name,quota:u.quota};
        u.members.forEach(function(m){ if(m.hubId) p[m.hubId]={name:m.name,rank:m.rank,duty:m.duty,org:u.name,path:path}; });
        u.children.forEach(function(c){ walk(c,anc.concat([u.name])); });
      })(r,[]);
      return {p:p,o:o};
    }
    var A=flat(prevRoot), B=flat(nextRoot), out=[];
    Object.keys(B.p).forEach(function(k){
      var b=B.p[k], a=A.p[k];
      if(!a){ out.push('입사·추가: '+b.name+' ('+b.org+(b.rank?' '+b.rank:'')+')'); return; }
      if(a.org!==b.org) out.push('이동: '+b.name+' — '+a.org+' → '+b.org);
      if(a.rank!==b.rank) out.push('직급: '+b.name+' — '+(a.rank||'없음')+' → '+(b.rank||'없음'));
      if(a.duty!==b.duty) out.push('직책: '+b.name+' — '+(a.duty||'없음')+' → '+(b.duty||'없음'));
      if(a.name!==b.name) out.push('이름: '+a.name+' → '+b.name);
    });
    Object.keys(A.p).forEach(function(k){ if(!B.p[k]) out.push('퇴사·제외: '+A.p[k].name+' ('+A.p[k].org+')'); });
    Object.keys(B.o).forEach(function(k){ if(!A.o[k]) out.push('조직 생김: '+k); });
    Object.keys(A.o).forEach(function(k){ if(!B.o[k]) out.push('조직 없어짐: '+k); });
    Object.keys(B.o).forEach(function(k){ if(A.o[k] && A.o[k].quota!==B.o[k].quota) out.push('정원: '+B.o[k].name+' — '+(A.o[k].quota===null?'미입력':A.o[k].quota)+' → '+(B.o[k].quota===null?'미입력':B.o[k].quota)); });
    return out;
  }

  function count(rootUnit){
    var cur=0,q=0;
    (function walk(u){ u.members.forEach(function(m){ if(!m.concurrent)cur++; }); if(u.quota)q+=u.quota; u.children.forEach(walk); })(rootUnit);
    return {cur:cur,q:q};
  }

  return {convert:convert, diff:diff, count:count};
});
