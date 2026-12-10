/* === Wiz: comparacao com o periodo anterior (setas nos cards do relatorio) ===
   Cada indicador e comparado com o periodo imediatamente anterior, do mesmo tamanho
   (ultimos 30 dias x os 30 dias antes deles; periodo com datas x o mesmo numero de dias antes).
   - Ao vivo (padrao do portal): o periodo anterior vem da funcao report-prev, pedida junto com o report-range.
   - Foto salva (quando o ao vivo falha, ou cliente so de Google): vem das linhas "ANT,..." do relatorio.
   Sem dado anterior confiavel, o card fica sem seta (nunca seta chutada).
   Liberacao: o admin ve as setas em todos os clientes; o cliente so ve se portal_clients.comparativo = true.
   Este arquivo so ACRESCENTA as setas. Unica correcao de numero: taxa em % no total aparecia arredondada (2,4% virava 2). */
(function(){
  try{
    if(window.__wizComparativo)return;
    if(typeof renderReport!=='function'||typeof parseRich!=='function'||typeof buildTotal!=='function'||typeof repNum!=='function'||typeof esc!=='function')return;
    window.__wizComparativo=true;

    /* --- estilo (as cores .kpi-delta.up/.down ja existem na pagina) --- */
    try{
      var st=document.createElement('style');
      st.textContent='.kpi-delta{white-space:nowrap;cursor:default}.kpi-delta.flat{color:var(--muted)}'
        +'.kpi-cmp{font-size:11.5px;color:var(--muted);margin:-6px 0 16px}'
        +'body.cli-ui .kpi-delta{font-size:11.5px;margin-top:5px}body.cli-ui .kpi-delta.flat{color:var(--c-mut)}'
        +'body.cli-ui .kpi-cmp{color:var(--c-mut);margin:4px 0 14px}';
      document.head.appendChild(st);
    }catch(e){}

    var ANT_SRC={IG:'INSTAGRAM',GO:'GOOGLE'},ANT_BLK={K:'KPI',S:'IGSTATS'};
    var WM=(typeof WeakMap==='function')?new WeakMap():null;
    var CUR=null;          // de onde vieram as linhas que estao na tela (ao vivo de qual periodo, ou foto salva)
    var mySnap=false;      // true enquanto a foto salva (applyRange) esta montando a tela
    var lastPayload=null;  // ultimo periodo pedido ao vivo
    var PREV={};           // periodo anterior ao vivo, por cliente + periodo
    var PM=null,PD=null;   // modelo anterior / atual usados na pintura em curso

    function cid(){try{return (typeof CLIENT!=='undefined'&&CLIENT&&CLIENT.id)||'';}catch(e){return '';}}
    // quem ve as setas: o admin (em qualquer cliente) e o cliente que estiver liberado no cadastro
    function liberado(){try{if(typeof IS_ADMIN!=='undefined'&&IS_ADMIN)return true;return !!(typeof CLIENT!=='undefined'&&CLIENT&&CLIENT.comparativo===true);}catch(e){return false;}}
    function selNow(){try{return String(REP._sel||REP.range||'30');}catch(e){return '30';}}
    function antDay(o){return new Date(Date.now()-o*864e5).toISOString().slice(0,10);}
    function antDiff(a,b){return Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/864e5);}
    // periodo que a foto salva realmente mostra (cai pros 30 dias quando o escolhido nao existe nela)
    function useRange(){
      var range=30;try{range=parseInt(REP.range,10)||30;}catch(e){}
      try{var av={};(REP_RAW||[]).forEach(function(r){var g=rangeOf(r[1]);if(g)av[g]=1;});if(range!==30&&!av[range])return 30;}catch(e){}
      return range;
    }
    // separa as linhas do periodo anterior de `dias` (0 = resposta ao vivo)
    function splitPrev(rows,dias){
      var by={},per={};
      (rows||[]).forEach(function(r){
        if(!r||String(r[0]||'').trim().toUpperCase()!=='ANT')return;
        var m=String(r[1]||'').trim().toUpperCase().match(/^(IG|GO)\.(K|S)\.(\d+)$/);
        if(!m||parseInt(m[3],10)!==dias)return;
        var rot=String(r[4]||'').trim();
        if(rot==='_periodo'){var p=String(r[5]||'').trim().split('|');if(p.length===2&&/^\d{4}-\d{2}-\d{2}$/.test(p[0])&&/^\d{4}-\d{2}-\d{2}$/.test(p[1]))per[m[1]]={since:p[0],until:p[1]};return;}
        if(rot.charAt(0)==='_')return;
        var c=r.slice();c[0]=ANT_SRC[m[1]];c[1]=ANT_BLK[m[2]];(by[m[1]]=by[m[1]]||[]).push(c);
      });
      var prev=[],pp=null;
      ['IG','GO'].forEach(function(s){
        if(!by[s]||!per[s])return;
        // foto salva: so vale se for mesmo o periodo logo antes do atual (robo parado = sem seta)
        if(dias>0&&Math.abs(antDiff(per[s].until,antDay(dias)))>2)return;
        prev=prev.concat(by[s]);if(!pp)pp=per[s];
      });
      return {prev:prev,per:pp};
    }
    function prevKey(l){l=String(l||'').trim();return /^investido$|investimento ads/i.test(l)?'Investimento Ads':l;}
    function hasKey(X,s,key){return !!(X&&X[s]&&(X[s].kpis||[]).some(function(k){return prevKey(k.l)===key;}));}
    function hasStat(X,key){return !!(X&&X.INSTAGRAM&&(X.INSTAGRAM.igstats||[]).some(function(k){return String(k.l||'').trim()===key;}));}
    // valor do periodo anterior pro card `label` da fonte `src` (null = sem comparacao)
    function prevFor(src,label){
      var P=PM,D=PD;if(!P||!P[src]||!D)return null;var key=prevKey(label);
      if(src==='TOTAL'){
        // o total so compara quando TODAS as fontes que somam nesse numero tem o periodo anterior
        var n=0,ks=Object.keys(D);
        for(var i=0;i<ks.length;i++){var s=ks[i];if(s==='TOTAL'||!hasKey(D,s,key))continue;n++;if(!hasKey(P,s,key))return null;}
        if(!n&&!(hasStat(D,key)&&hasStat(P,key)))return null;
      }
      var k=(P[src].kpis||[]).filter(function(x){return prevKey(x.l)===key;})[0];
      return k?k.v:null;
    }
    function prevStat(label){var a=(PM&&PM.INSTAGRAM&&PM.INSTAGRAM.igstats)||[];var k=a.filter(function(x){return String(x.l||'').trim()===String(label||'').trim();})[0];return k?k.v:null;}
    // seta + variacao entre o valor atual e o anterior ('' quando nao da pra comparar)
    function kpiDelta(label,curRaw,prevRaw,mark){
      if(prevRaw==null||curRaw==null)return '';
      var cs=String(curRaw).trim(),ps=String(prevRaw).trim();
      if(!/\d/.test(cs)||!/\d/.test(ps))return '';
      var c=repNum(cs),p=repNum(ps),lab=String(label||'').toLowerCase();
      var custo=/custo|cpc|cpl|cpm|frequ/.test(lab);   // nesses, subir e ruim
      var neutro=/investi/.test(lab);                  // investir mais ou menos nao e bom nem ruim
      if(custo&&(c===0||p===0))return '';              // custo zerado = sem resultado no periodo
      var f1=function(x){return x.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});};
      var dir,txt,d,a;
      if(/%\s*$/.test(cs)){d=Math.round((c-p)*10)/10;dir=d>0?1:(d<0?-1:0);txt=f1(Math.abs(d))+' p.p.';}
      else if(p===0){if(c===0)return '';dir=c>0?1:-1;txt='antes: 0';}
      else{d=(c-p)/Math.abs(p)*100;a=Math.abs(d);dir=a<0.05?0:(d>0?1:-1);txt=dir===0?'igual':((a>=100?Math.round(a).toLocaleString('pt-BR'):f1(a))+'%');}
      var cls=dir===0?'flat':(dir>0?'up':'down');
      if(custo&&dir)cls=dir>0?'down':'up';
      if(neutro)cls='flat';
      return '<div class="kpi-delta '+cls+'" data-cmp="'+(mark||'k')+'" title="Período anterior: '+esc(typeof fmtKpi==='function'?fmtKpi(ps):ps)+'">'+(dir>0?'▲':(dir<0?'▼':'●'))+' '+txt+'</div>';
    }
    // legenda embaixo dos cards (so quando algum card tem seta)
    function setNote(grid,per,dias){
      try{
        var nx=grid.nextElementSibling;if(nx&&nx.classList&&nx.classList.contains('kpi-cmp'))nx.remove();
        if(!grid.querySelector('.kpi-delta'))return;
        var f=function(y){var a=String(y||'').split('-');return a.length===3?a[2]+'/'+a[1]:'';};
        var t='▲▼ Comparação com '+(dias>0?('os '+dias+' dias anteriores'):'o período anterior');
        if(per&&f(per.since)&&f(per.until))t+=' ('+(per.since===per.until?f(per.since):(f(per.since)+' a '+f(per.until)))+')';
        var d=document.createElement('div');d.className='kpi-cmp';d.textContent=t;
        grid.insertAdjacentElement('afterend',d);
      }catch(e){}
    }

    /* --- periodo anterior AO VIVO (report-prev), com cache curto --- */
    function ensurePrev(p){
      var c0=cid();if(!p||!c0||!liberado())return null;
      if(String(p.preset||'')==='hoje')return null;          // dia pela metade nao se compara
      var k=c0+'|'+JSON.stringify(p),e=PREV[k],now=Date.now();
      if(e&&now-e.t<(e.fail?60000:300000))return e;
      e=PREV[k]={t:now,data:null,done:false,fail:false,cbs:[]};
      var fim=function(){e.done=true;if(!e.data)e.fail=true;var c=e.cbs;e.cbs=[];c.forEach(function(f){try{f();}catch(_e){}});};
      try{
        sb.auth.getSession().then(function(x){
          var s=x&&x.data&&x.data.session;if(!s)throw new Error('sem sessao');
          return fetch(SUPA_URL+'/functions/v1/report-prev',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPA_KEY,Authorization:'Bearer '+s.access_token},body:JSON.stringify(Object.assign({clientId:c0},p))});
        }).then(function(r){return r.json();}).then(function(j){e.data=(j&&j.ok)?j:null;},function(){e.data=null;}).then(fim,fim);
      }catch(_e){fim();}
      return e;
    }
    // modelo do periodo anterior pras linhas `info`: {P,per,dias} | null (sem comparacao) | 'wait' (ainda chegando)
    function model(info){
      if(!info)return null;
      if(info.m!==undefined)return info.m;
      var sp,n;
      if(info.t==='snap'){
        sp=splitPrev((typeof REP_RAW!=='undefined'&&REP_RAW)||[],info.dias);
        info.m=sp.prev.length?{P:buildTotal(_pr(sp.prev)),per:sp.per,dias:info.dias}:null;
        return info.m;
      }
      if(!info.payload||info.cid!==cid())return (info.m=null);
      var e=ensurePrev(info.payload);if(!e)return (info.m=null);
      if(!e.done){
        if(!info.waiting){info.waiting=true;e.cbs.push(function(){info.waiting=false;if(CUR===info)decorate();});}
        return 'wait';
      }
      if(!e.data)return (info.m=null);
      sp=splitPrev(e.data.rows||[],0);
      n=/^\d+$/.test(String(info.payload.preset||''))?parseInt(info.payload.preset,10):0;
      // "ultimos N dias": legenda com os N dias anteriores; periodo com datas: as datas que o servidor comparou
      info.m=sp.prev.length?{P:buildTotal(_pr(sp.prev)),per:n?{since:antDay(2*n-1),until:antDay(n)}:(e.data.prev||sp.per),dias:n}:null;
      return info.m;
    }
    function guess(){ // linhas que entraram antes deste arquivo carregar: o ao vivo zera o "atualizado em"
      var upd=null;try{upd=REP.updated;}catch(e){}
      if(upd==null){var sel=selNow();return {t:'live',payload:(/^\d+$/.test(sel)||sel==='ontem')?{preset:sel}:null,cid:cid()};}
      return {t:'snap',dias:useRange()};
    }
    function infoFor(body){
      if(!body||!body.length)return null;
      var i,f;
      if(WM){for(i=0;i<body.length&&i<3;i++){f=(body[i]&&typeof body[i]==='object')?WM.get(body[i]):null;if(f)return f;}}
      f=guess();
      if(WM){try{WM.set(body[0],f);}catch(e){}}
      return f;
    }

    /* --- quais cards existem na tela e de qual indicador vem cada um --- */
    function cardMap(src,S,sec){
      var map={},put=function(shown,label,cur,prev){shown=String(shown||'').trim();if(shown&&!(shown in map))map[shown]={label:label,cur:cur,prev:prev};};
      if(sec==='insta'){(S.igstats||[]).forEach(function(s){put(s.l,s.l,s.v,prevStat(s.l));});return map;}
      var tag=function(l){return typeof adsTag==='function'?adsTag(l):String(l||'').trim();};
      var conv=function(l){return typeof convLbl==='function'?convLbl(l):l;};
      (S.kpis||[]).forEach(function(k){put(sec==='geral'?conv(tag(k.l)):(sec==='google'?k.l:tag(k.l)),k.l,k.v,prevFor(src,k.l));});
      if(sec==='geral'){
        var find=function(rx){return (S.kpis||[]).filter(function(k){return rx.test(k.l||'');})[0]||null;};
        var num=function(k){return k?repNum(k.v):0;};
        var pnum=function(k){if(!k)return null;var v=prevFor(src,k.l);return v==null?null:repNum(v);};
        var f1={minimumFractionDigits:1,maximumFractionDigits:1},f2={minimumFractionDigits:2,maximumFractionDigits:2};
        var kc=find(/^Cliques/i),kv=find(/Visualiza/i),kcv=find(/^Convers/i),ki=find(/Investi/i);
        var pc=pnum(kc),pv=pnum(kv),pcv=pnum(kcv),pi=pnum(ki);
        if(num(kc)>0&&num(kv)>0)put('Taxa de cliques','Taxa de cliques',(num(kc)/num(kv)*100).toLocaleString('pt-BR',f1)+'%',(pc!=null&&pv>0)?((pc/pv*100).toLocaleString('pt-BR',f1)+'%'):null);
        if(num(kcv)>0&&num(ki)>0)put('Custo por '+(typeof convSing==='function'?convSing():'conversão'),'Custo por conversão','R$ '+(num(ki)/num(kcv)).toLocaleString('pt-BR',f2),(pcv>0&&pi>0)?('R$ '+(pi/pcv).toLocaleString('pt-BR',f2)):null);
        var kco=find(/^\s*compras\s*$/i),kfa=find(/^\s*faturamento\s*$/i);   // cards da Sydra
        if(kco)put('Compras (anúncios)',kco.l,kco.v,prevFor(src,kco.l));
        if(kfa)put('Faturamento (anúncios)',kfa.l,kfa.v,prevFor(src,kfa.l));
      }
      return map;
    }
    /* --- pinta as setas nos cards que ja estao na tela --- */
    function decorate(){
      try{
        var box=document.getElementById('repContent');if(!box||!liberado())return;
        var cli=document.body.classList.contains('cli-ui'),sec,src;
        if(cli){
          sec=REP.cliSec||'geral';
          if(sec==='geral')src='TOTAL';else if(sec==='insta')src='INSTAGRAM';else if(sec==='google')src='GOOGLE';else return;
        }else{src=REP.source||'TOTAL';if(src==='SEGUIDORES')return;sec='adm';}
        var grid=(sec==='geral'||sec==='adm')?document.getElementById('repKpis'):box.querySelector('.rep-kpis.csec');
        if(!grid||!box.contains(grid))return;
        var old=grid.querySelectorAll('.kpi-delta[data-cmp="k"]');for(var i=0;i<old.length;i++)old[i].remove();
        var S=REP.D&&REP.D[src];
        var m=S?model(CUR):null;
        if(m&&m!=='wait'){
          PM=m.P;PD=REP.D;
          var map=cardMap(src,S,sec);
          var cards=grid.querySelectorAll('.rep-kpi');
          for(i=0;i<cards.length;i++){
            var l=cards[i].querySelector('.l');if(!l)continue;
            var it=map[String(l.textContent||'').trim()];if(!it)continue;
            var h=kpiDelta(it.label,it.cur,it.prev,'k');if(h)cards[i].insertAdjacentHTML('beforeend',h);
          }
          PM=null;PD=null;
          setNote(grid,m.per,m.dias);
        }else setNote(grid,lojaPer(),lojaDias());
      }catch(e){PM=null;PD=null;}
    }

    /* --- cards da loja (Nuvemshop): N dias anteriores = (ultimos 2N dias) - (ultimos N dias) --- */
    function semCardLoja(){try{return CLIENT.slug==='sydra'||String(CLIENT.id)==='06b0c919-1d58-4a00-add5-17bc738a92a9';}catch(e){return true;}}
    function lojaDias(){try{var N=parseInt(REP.range,10)||30;return (liberado()&&CLIENT&&CLIENT.nuvemshop_store_id&&!semCardLoja()&&/^\d+$/.test(selNow())&&N<=60)?N:0;}catch(e){return 0;}}
    function lojaPer(){var N=lojaDias();return N?{since:antDay(2*N-1),until:antDay(N)}:null;}
    function lojaCall(days){
      try{
        var c0=cid();
        return sb.auth.getSession().then(function(x){
          var s=x&&x.data&&x.data.session;if(!s)return null;
          // mesma chamada (mesmo corpo) que a pagina faz: reaproveita o cache curto do portal
          return fetch(SUPA_URL+'/functions/v1/loja-stats',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPA_KEY,Authorization:'Bearer '+s.access_token},body:JSON.stringify({clientId:c0,days:days})}).then(function(r){return r.json();});
        }).then(function(j){return j;},function(){return null;});
      }catch(e){return Promise.resolve(null);}
    }
    function decorLoja(){
      try{
        var N=lojaDias();if(!N)return;
        var grid=document.getElementById('repKpis');if(!grid)return;
        Promise.all([lojaCall(N),lojaCall(2*N)]).then(function(a){
          try{
            var j=a[0],j2=a[1];
            if(!(j&&j.ok&&j.connected&&j.days===N&&j2&&j2.ok&&j2.connected&&j2.days===2*N))return;
            if(document.getElementById('repKpis')!==grid||lojaDias()!==N)return;
            var money=function(v){return 'R$ '+(Number(v)||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});};
            var pO=Math.max(0,(j2.orders||0)-(j.orders||0)),pR=Math.max(0,(Number(j2.revenue)||0)-(Number(j.revenue)||0));
            var cards=grid.querySelectorAll('.rep-kpi-loja');
            for(var i=0;i<cards.length;i++){
              var l=cards[i].querySelector('.l');if(!l||cards[i].querySelector('.kpi-delta'))continue;
              var t=String(l.textContent||'').trim(),h='';
              if(t==='Vendas da loja')h=kpiDelta(t,String(j.orders||0),String(pO),'l');
              else if(t==='Faturamento da loja')h=kpiDelta(t,money(j.revenue),money(pR),'l');
              if(h)cards[i].insertAdjacentHTML('beforeend',h);
            }
            var nx=grid.nextElementSibling;
            if(!(nx&&nx.classList&&nx.classList.contains('kpi-cmp')))setNote(grid,lojaPer(),N);
          }catch(e){}
        });
      }catch(e){}
    }

    /* --- ganchos (este arquivo carrega depois do automacoes.js, entao fica por fora dos ganchos dele) --- */
    var _pr=parseRich;
    parseRich=function(body){try{CUR=infoFor(body);}catch(e){CUR=null;}return _pr.apply(this,arguments);};

    var _bt=buildTotal;   // taxa em % nao se soma nem se arredonda no total
    buildTotal=function(D){
      var R=_bt.apply(this,arguments);
      try{
        var T=R&&R.TOTAL;
        if(T&&T.kpis)T.kpis.forEach(function(k){
          var lab=String(k.l||'').trim();
          for(var s in R){
            if(s==='TOTAL'||!R[s]||!R[s].kpis)continue;
            var o=R[s].kpis.filter(function(x){return String(x.l||'').trim()===lab;})[0];
            if(o){if(/%\s*$/.test(String(o.v||'').trim()))k.v=String(o.v).trim();break;}
          }
        });
      }catch(e){}
      return R;
    };

    var _rr=renderReport;
    renderReport=function(rows){
      try{
        if(WM&&rows&&rows.length){
          var info=mySnap?{t:'snap',dias:useRange()}:{t:'live',payload:lastPayload,cid:cid()};
          for(var i=0;i<rows.length&&i<3;i++){if(rows[i]&&typeof rows[i]==='object')WM.set(rows[i],info);}
        }
      }catch(e){}
      return _rr.apply(this,arguments);
    };

    if(typeof applyRange==='function'){
      var _ar=applyRange;
      applyRange=function(){mySnap=true;try{return _ar.apply(this,arguments);}finally{mySnap=false;}};
    }

    if(typeof loadRangeLive==='function'){
      var _lrl=loadRangeLive;
      loadRangeLive=function(payload){
        try{lastPayload=payload?JSON.parse(JSON.stringify(payload)):null;}catch(e){lastPayload=null;}
        var r=_lrl.apply(this,arguments);
        // periodo anterior e loja dos 2N dias saem JUNTO com o pedido ao vivo, pra seta entrar na mesma pintura
        try{ensurePrev(lastPayload);var N=lojaDias();if(N)lojaCall(2*N);}catch(e){}
        return r;
      };
    }

    ['renderCli','renderSource'].forEach(function(n){
      var f=window[n];if(typeof f!=='function')return;
      window[n]=function(){var r=f.apply(this,arguments);try{decorate();}catch(e){}return r;};
    });

    if(typeof injectLojaStats==='function'){
      var _ils=injectLojaStats;
      injectLojaStats=function(){
        var r=_ils.apply(this,arguments);
        try{if(r&&typeof r.then==='function')r.then(decorLoja,function(){});else decorLoja();}catch(e){}
        return r;
      };
    }

    /* --- arranque: se a tela ja estava montada (ou o 1o pedido ao vivo ja saiu) quando este arquivo chegou --- */
    var tries=0;
    (function kick(){
      try{
        if(cid()){
          if(document.body.classList.contains('cli-ui')){
            var sel=selNow();
            if(/^\d+$/.test(sel)){if(!lastPayload)lastPayload={preset:sel};ensurePrev({preset:sel});var N=lojaDias();if(N)lojaCall(2*N);}
          }
          if(typeof REP!=='undefined'&&REP&&REP.D&&Object.keys(REP.D).length){if(!CUR)CUR=guess();decorate();decorLoja();}
          return;
        }
      }catch(e){}
      if(tries++<40)setTimeout(kick,250);
    })();
  }catch(e){}
})();

// Visao Geral (marketing): carrega /mkt.js, que troca os cards de loja pelas vendas do marketing.
(function(){try{if(document.querySelector('script[src="/mkt.js"]'))return;var s=document.createElement('script');s.src='/mkt.js';document.head.appendChild(s);}catch(e){}})();
