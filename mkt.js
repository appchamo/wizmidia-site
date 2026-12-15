/* Wiz Midia: Visao Geral so com vendas do MARKETING (anuncios Meta + e-mail + WhatsApp API + Instagram organico).
   Substitui injectLojaStats/injectFunnel do index_3.html (carregado pelo comparativo.js). */
(function(){var st=document.createElement('style');st.textContent=".mkt-canais{margin-bottom:16px}.mkt-tbl{width:100%;border-collapse:collapse;font-size:14px}.mkt-tbl th{text-align:left;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#64748b);padding:8px 10px;border-bottom:1px solid var(--line,#e5e7eb)}.mkt-tbl td{padding:10px;border-bottom:1px solid var(--line,#e5e7eb)}.mkt-tbl td:nth-child(n+2),.mkt-tbl th:nth-child(n+2){text-align:right}.mkt-tbl tr.tot td{font-weight:800;border-bottom:0}.mkt-nota{font-size:12px;color:var(--muted,#64748b);margin-top:10px}#repContent[data-mkt-wait]>*:not(.mkt-wait){display:none!important}";document.head.appendChild(st);})();
// Visao Geral: so vendas do MARKETING (anuncios Meta + e-mail + WhatsApp API + Instagram organico).
// Meta vem do relatorio (Compras/Faturamento atribuidos pela Meta); o resto vem da funcao mkt-stats.
function mktStats(d){
  const days=d||REP.range||30;
  if(REP._mkt&&REP._mkt.days===days&&REP._mkt.cid===CLIENT.id)return REP._mkt.p;
  const p=(async()=>{const {data:{session}}=await sb.auth.getSession();if(!session)return null;
    const r=await fetch(SUPA_URL+'/functions/v1/mkt-stats',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPA_KEY,Authorization:'Bearer '+session.access_token},body:JSON.stringify({clientId:CLIENT.id,days})});
    const j=await r.json();return (j&&j.ok)?j:null;})().catch(()=>null);
  REP._mkt={days,cid:CLIENT.id,p};return p;
}
function mktMeta(){
  const S=REP.D&&(REP.D['TOTAL']||REP.D[REP.source])||{};
  const g=rx=>{const k=(S.kpis||[]).find(k=>rx.test((k.l||'').trim()));return k?repNum(k.v):0;};
  return {pedidos:Math.round(g(/^compras$/i)),receita:g(/^faturamento$/i)};
}
async function injectLojaStats(){
  try{
    const grid=document.getElementById('repKpis');if(!grid)return;
    if(CLIENT&&(CLIENT.slug==='sydra'||String(CLIENT.id)==='06b0c919-1d58-4a00-add5-17bc738a92a9'))return; // Sydra: layout proprio
    const j=await mktStats();
    if(!j||document.getElementById('repKpis')!==grid)return;
    const meta=mktMeta();
    const ch=[['Anúncios Meta',meta],['E-mail marketing',j.email||{pedidos:0,receita:0}],['WhatsApp API',j.whatsapp||{pedidos:0,receita:0}]];
    if(j.organico)ch.push(['Instagram orgânico',j.organico]);
    const totP=ch.reduce((a,c)=>a+(Number(c[1].pedidos)||0),0),totR=ch.reduce((a,c)=>a+(Number(c[1].receita)||0),0);
    if(!totP&&!totR)return;
    grid.querySelectorAll('.rep-kpi-loja').forEach(c=>c.remove());
    const money=v=>'R$ '+(Number(v)||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
    const card=(l,v)=>{const d=document.createElement('div');d.className='rep-kpi rep-kpi-loja';d.innerHTML='<div class="l">'+l+'</div><div class="v">'+v+'</div>';return d;};
    grid.insertBefore(card('Faturamento do marketing',money(totR)),grid.firstChild);
    grid.insertBefore(card('Vendas do marketing',Math.round(totP).toLocaleString('pt-BR')),grid.firstChild);
    const old=document.getElementById('mktCanais');if(old)old.remove();
    const box=document.createElement('div');box.className='card mkt-canais';box.id='mktCanais';
    box.innerHTML='<h2><svg class="ic" viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="M7 14l3-3 3 3 5-5"/></svg>Vendas por canal de marketing</h2>'+
      '<table class="mkt-tbl"><thead><tr><th>Canal</th><th>Vendas</th><th>Faturamento</th></tr></thead><tbody>'+
      ch.map(c=>'<tr><td>'+c[0]+'</td><td>'+Math.round(Number(c[1].pedidos)||0).toLocaleString('pt-BR')+'</td><td>'+money(c[1].receita)+'</td></tr>').join('')+
      '<tr class="tot"><td>Total</td><td>'+Math.round(totP).toLocaleString('pt-BR')+'</td><td>'+money(totR)+'</td></tr></tbody></table>'+
      '<div class="mkt-nota">Cada canal com o seu próprio critério: anúncios pela atribuição da Meta, e-mail e WhatsApp pelos pedidos de quem recebeu a mensagem, Instagram orgânico pelo Google Analytics. Um pedido pode ser contado em mais de um canal.</div>';
    grid.parentNode.insertBefore(box,grid.nextSibling);
  }catch(e){}
}
async function injectFunnel(){
  try{
    const el=document.getElementById('repFunnel');if(!el)return;
    // Cliente de LEAD (sem compras/faturamento no relatorio): funil Visualizacoes > Alcance > Cliques > Contatos
    {const S0=REP.D['TOTAL']||REP.D[REP.source]||{};const K0=S0.kpis||[];
     const g0=rx=>{const k=K0.find(k=>rx.test((k.l||'').trim()));return k?repNum(k.v):null;};
     if(g0(/^leads$/i)!=null&&g0(/^compras$/i)==null&&g0(/^faturamento$/i)==null){
       const st=[];const v0=g0(/^visualiza[çc][õo]es$/i),a0=g0(/^alcance/i),c0=g0(/^cliques( no link)?$/i);
       if(v0!=null)st.push({l:'Visualizações',v:v0});if(a0!=null)st.push({l:'Alcance',v:a0});if(c0!=null)st.push({l:'Cliques',v:c0});
       st.push({l:'Contatos',v:g0(/^leads$/i)});renderFunnel(st);return;}}
    const j=await mktStats();
    if(!j||document.getElementById('repFunnel')!==el)return;
    const St=REP.D['TOTAL']||REP.D[REP.source]||{};
    const ak=(St.kpis||[]).find(k=>/^alcance/i.test((k.l||'').trim()));
    const alcance=ak?repNum(ak.v):0;
    const meta=mktMeta();
    const compras=(meta.pedidos||0)+((j.email&&j.email.pedidos)||0)+((j.whatsapp&&j.whatsapp.pedidos)||0)+((j.organico&&j.organico.pedidos)||0);
    const steps=[];
    if(alcance)steps.push({l:'Alcance',v:alcance});
    if(j.funil){steps.push({l:'Visitas do marketing',v:j.funil.visitas||0});steps.push({l:'Adição ao carrinho',v:j.funil.carrinho||0});}
    steps.push({l:'Compras do marketing',v:Math.round(compras)});
    renderFunnel(steps);
  }catch(e){}
}
// Tela inteira de uma vez: na Visao Geral, segura a tela (mostrando "Puxando os dados...") ate os cards
// e o funil do marketing estarem prontos, em vez de mostrar a versao antiga e trocar depois.
// Os dados do marketing comecam a carregar junto com o pedido ao vivo da Meta.
let _mktJobs=[];
const _ils0=injectLojaStats,_ifn0=injectFunnel;
injectLojaStats=function(){const p=_ils0.apply(this,arguments);_mktJobs.push(p);return p;};
injectFunnel=function(){const p=_ifn0.apply(this,arguments);_mktJobs.push(p);return p;};
function mktSydra(){try{return CLIENT.slug==='sydra'||String(CLIENT.id)==='06b0c919-1d58-4a00-add5-17bc738a92a9';}catch(e){return true;}}
function mktHold(orig,isGeral){
  return function(){
    const box=document.getElementById('repContent');
    const hold=!!box&&isGeral()&&!mktSydra();
    _mktJobs=[];
    if(hold){box.setAttribute('data-mkt-wait','1');}
    let r;try{r=orig.apply(this,arguments);}catch(e){if(box)box.removeAttribute('data-mkt-wait');throw e;}
    if(hold){
      const jobs=_mktJobs.slice();
      if(!jobs.length){box.removeAttribute('data-mkt-wait');return r;}
      const w=document.createElement('div');w.className='card mkt-wait';w.innerHTML='<div class="rep-empty">Puxando os dados do período… pode levar alguns segundos.</div>';
      box.insertBefore(w,box.firstChild);
      const show=()=>{if(w.parentNode)w.remove();box.removeAttribute('data-mkt-wait');};
      Promise.race([Promise.all(jobs),new Promise(ok=>setTimeout(ok,12000))]).then(show,show);
    }
    return r;
  };
}
if(typeof window.renderCli==='function'){window.renderCli=mktHold(window.renderCli,()=>document.body.classList.contains('cli-ui')&&(REP.cliSec||'geral')==='geral');}
if(typeof window.renderSource==='function'){window.renderSource=mktHold(window.renderSource,()=>!document.body.classList.contains('cli-ui')&&REP.source==='TOTAL');}
if(typeof window.loadRangeLive==='function'){
  const _lrl=window.loadRangeLive;
  window.loadRangeLive=function(payload){
    try{const n=parseInt(payload&&payload.preset,10);if(n>0&&typeof CLIENT!=='undefined'&&CLIENT&&!mktSydra())mktStats(n);}catch(e){}
    return _lrl.apply(this,arguments);
  };
}
// se a Visao Geral ja estava na tela quando este arquivo chegou, refaz os cards e o funil
(function(){try{
  if(typeof REP==='undefined'||!REP||!REP.D||!document.getElementById('repKpis'))return;
  const geral=document.body.classList.contains('cli-ui')?((REP.cliSec||'geral')==='geral'):(REP.source==='TOTAL');
  if(!geral)return;
  injectLojaStats();injectFunnel();
}catch(e){}})();
