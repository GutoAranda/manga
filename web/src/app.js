// Manga: planejar quando, o que e quanto comer, cozinhar e comprar.
import { supabase } from './supabase.js';
import { TACO } from './taco.js';
import { scanLive, lookupEAN } from './barcode.js';
import { cleanDay, cleanProfile, cleanWeights, cleanKit, cleanShop, docId, readCopy, mergeLate, keepNew, isModel, waitingCopy, waitUntil, COPY_WAIT_DAYS, TAB_COPY, tabCopy, tabCopies, adoptDoc, mergeTabs, cleanDoc, sameDoc, leftByButton, textoDoDoc, retratoDaSaida, semOsAceitos, separaPelaHora, pendingElsewhere, tripKey, tripSpent, tripDone, setTripSpent, keepSpentOnBought, parseMoney, brl, realTrips, reservedFor } from './docs.js';
import { atalhos } from './irmaos.js';
import { ligarAtalhos } from './atalho.js';
import { aoSair, aoVivo } from './aovivo.js';
import { ficaGuardado, enxugarVizinhos, filaNosVizinhos, sessaoGuardada } from './vizinhos.js';
/* Pastas dos apps irmãos no endereço comum: vêm da configuração de build (web/.env). Sem pasta, o atalho não aparece. */
const PASTAS={aranda:import.meta.env.VITE_PASTA_ARANDA,real:import.meta.env.VITE_PASTA_REAL};
import { cleanBodyQueue, looseWeights, queueFate, takeSent, unaccepted } from './corpo-copia.js';
import { BODY_STEPS, POSES, SETUP, bodyApi, bodyDue, bodyFigure, cleanNum, figuresReady, lastValues, loadFigures, photoStore, photoSync } from './corpo.js';
/* ---------- utilidades ---------- */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const pad=n=>String(n).padStart(2,'0');
const dkey=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pkey=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(k,n)=>{const d=pkey(k);d.setDate(d.getDate()+n);return dkey(d)};
const today=()=>dkey(new Date());
const dayDiff=(a,b)=>Math.round((pkey(b)-pkey(a))/864e5);
const nf=(n,d=0)=>Number(n||0).toLocaleString('pt-BR',{maximumFractionDigits:d});
const r1=x=>Math.round(x*10)/10;
const num=s=>{const v=parseFloat(String(s??'').replace(',','.'));return isFinite(v)?v:0};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const clone=o=>JSON.parse(JSON.stringify(o));
const WD=['dom','seg','ter','qua','qui','sex','sáb'];
const longDate=k=>{const s=pkey(k).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});return s[0].toUpperCase()+s.slice(1)};
const relDate=k=>{const d=dayDiff(today(),k);return d===0?'Hoje':d===-1?'Ontem':d===1?'Amanhã':longDate(k)};

/* ---------- tabela de alimentos ----------
   Fonte: TACO, Tabela Brasileira de Composição de Alimentos, 4ª ed. revista e ampliada, NEPA/Unicamp, 2011. Valores por 100 g de parte comestível,
   na precisão impressa na tabela. Linha: [nº TACO, descrição, seção do mercado, kcal, proteína g, carboidrato g, lipídeos g, fibra g, sódio mg, medidas caseiras, sinônimos de busca].
   "Tr" = traço; null = sem valor publicado. Medidas caseiras: IBGE, POF 2008-2009, Tabela de Medidas Referidas para os Alimentos Consumidos no Brasil. */
const CAT={h:'Hortifrúti',a:'Açougue e peixaria',l:'Laticínios e ovos',m:'Mercearia',p:'Padaria',b:'Bebidas',c:'Congelados e prontos',o:'Outros'};
const NUTN=['kcal','proteína','carboidrato','gordura','fibra','sódio'];
const FOODS=TACO.map(r=>{const o={id:r[0],n:r[1],cat:r[2],m:r[9],al:r[10]||''},tr=[],nd=[];['k','p','c','f','fb','na'].forEach((x,i)=>{const v=r[3+i];if(v==='Tr'){tr.push(NUTN[i]);o[x]=0}else if(v==null){nd.push(NUTN[i]);o[x]=0}else o[x]=v});o.tr=tr.join(', ');o.nd=nd.join(', ');return o});
const FID=Object.fromEntries(FOODS.map(f=>[f.id,f]));
const FM=Object.fromEntries(FOODS.map(f=>[f.n,f]));
const BUILTIN=[
 {"id":"r-marmita","name":"Marmita de frango, arroz e brócolis","y":4,"ing":[["Frango, peito, sem pele, cru",600],["Arroz, tipo 1, cru",240],["Brócolis, cru",320],["Azeite, de oliva, extra virgem",13]]},
 {"id":"r-frango","name":"Frango desfiado temperado","y":5,"ing":[["Frango, peito, sem pele, cru",750],["Tomate, com semente, cru",200],["Azeite, de oliva, extra virgem",13]]},
 {"id":"r-carne","name":"Carne moída com legumes","y":5,"ing":[["Carne, bovina, acém, moído, cru",750],["Cenoura, crua",150],["Tomate, com semente, cru",200],["Azeite, de oliva, extra virgem",13]]},
 {"id":"r-arroz","name":"Arroz branco (panela)","y":6,"ing":[["Arroz, tipo 1, cru",360]]},
 {"id":"r-feijao","name":"Feijão carioca (panela)","y":8,"ing":[["Feijão, carioca, cru",400],["Azeite, de oliva, extra virgem",13]]},
 {"id":"r-legumes","name":"Legumes assados","y":4,"ing":[["Abobrinha, italiana, crua",300],["Cenoura, crua",200],["Brócolis, cru",300],["Azeite, de oliva, extra virgem",26]]},
 {"id":"r-aveia","name":"Aveia de véspera com banana","y":2,"ing":[["Aveia, flocos, crua",80],["Iogurte, natural",340],["Banana, prata, crua",140],["Mel, de abelha",20]]}
];
/* refeições: quantas e com os nomes que a pessoa quiser; ficam no documento da cozinha (S.kit.meals). Sem nada salvo, valem as quatro padrão. */
const DEFMEALS=[{id:'cafe',name:'Café da manhã',short:'Café'},{id:'almoco',name:'Almoço'},{id:'lanche',name:'Lanches',short:'Lanche'},{id:'jantar',name:'Jantar'}];
const mTri=m=>[m.id,m.name,m.short||m.name,m.time||''];
let MEALS=DEFMEALS.map(mTri);
function syncMeals(){const l=S.kit&&Array.isArray(S.kit.meals)?S.kit.meals.filter(m=>m&&m.id&&m.name):[];MEALS=(l.length?l:DEFMEALS).map(mTri)}
const mealName=id=>MEALS.find(m=>m[0]===id)?.[1]||'';
const hm=t=>{const m=/^(\d{1,2}):(\d{2})$/.exec(t||'');return m?+m[1]+m[2]/60:null};
/* refeição sugerida agora: a de horário mais próximo, quando todas têm horário */
const mealNow=()=>{const h=new Date().getHours()+new Date().getMinutes()/60,ts=MEALS.map(m=>[m[0],hm(m[3])]).filter(x=>x[1]!=null);
  if(ts.length&&ts.length===MEALS.length)return ts.sort((a,b)=>Math.abs(a[1]-h)-Math.abs(b[1]-h))[0][0];
  const d=h<10.5?'cafe':h<15?'almoco':h<18?'lanche':'jantar';return MEALS.some(m=>m[0]===d)?d:MEALS[0][0]};
/* item de uma refeição que foi excluída aparece na última, para nunca sumir da tela */
const mOf=e=>MEALS.some(m=>m[0]===e.meal)?e.meal:MEALS[MEALS.length-1][0];

/* ---------- estado ---------- */
const DEF={kcal:2000,p:120,c:225,f:67,fib:28,water:2000};
const S={profile:null,days:{},weights:{},kit:{recipes:[],stock:[],products:[]},shop:{items:[]},real:null,tripEdit:null,view:'hoje',date:today(),example:false,sync:'local'};
const LS='manga:v1';
const OPEN={};const EXMSG='Dados de exemplo. Toque em “Começar do zero” na tela Hoje.';
const T=()=>S.profile?.t||DEF;
/* Plano de várias semanas: a semana-modelo (S.kit.plano.sem, por dia da semana) vale para cada dia do período.
   O dia só ganha cópia própria quando é mexido; `pm` guarda de qual plano veio, para não repetir. */
const tplFor=k=>{const p=S.kit.plano;if(!p||!p.sem||!p.start||k<p.start||k<today()||k>addDays(p.start,7*(p.weeks||8)-1))return null;const l=p.sem[pkey(k).getDay()];return l&&l.length?l.map((e,i)=>({...e,id:'t'+k.replace(/-/g,'')+'-'+i})):null};
/* Dia que veio de um plano anterior (outro aparelho trocou o plano): o que era do modelo antigo dá lugar ao novo, sem dobrar. */
const semModelo=d=>d.pm?d.plan.filter(e=>!isModel(e.id)):d.plan;
const day=k=>{const d=S.days[k]||(S.days[k]={entries:[],plan:[],water:0});const p=S.kit.plano;if(p&&d.pm!==p.id){const t=tplFor(k);if(t){d.plan=semModelo(d).concat(clone(t));d.pm=p.id}}return d};
const peek=k=>{const d=S.days[k]||{entries:[],plan:[],water:0},p=S.kit.plano;if(p&&d.pm!==p.id){const t=tplFor(k);if(t)return {...d,plan:semModelo(d).concat(t)}}return d};
const recipes=()=>BUILTIN.concat(S.kit.recipes||[]);
const recById=id=>recipes().find(r=>r.id===id);
function recItem(r){ // receita como item da busca (por 100 g + medida "porção")
  const t={k:0,p:0,c:0,f:0,fb:0,na:0};let w=0;
  r.ing.forEach(([n,g])=>{const f=findFood(n);if(!f)return;w+=g;for(const x in t)t[x]+=f[x]*g/100});
  if(!w)w=1;const o={n:r.name,cat:'c',rid:r.id,y:r.y,m:[['porção',Math.round(w/r.y)]],al:''};for(const x in t)o[x]=t[x]/w*100;return o}
const prodItem=p=>({n:p.name,cat:p.cat||'b',k:p.k,p:p.p,c:p.c,f:p.f,fb:p.fb||0,na:p.na||0,m:p.pk?[['embalagem',p.pk],...(p.pg&&p.pg!==p.pk?[['porção',p.pg]]:[])]:[['porção',p.pg||100]],prod:1,ean:p.ean||''});
const byEAN=e=>e?(S.kit.products||[]).find(p=>p.ean===e):null;
const catalog=()=>recipes().map(recItem).concat((S.kit.products||[]).map(prodItem),FOODS);
const findFood=n=>(Object.hasOwn(FM,n)?FM[n]:null)||(S.kit.products||[]).map(prodItem).find(p=>p.n===n);
const nut=(it,g)=>({kcal:r1(it.k*g/100),p:r1(it.p*g/100),c:r1(it.c*g/100),f:r1(it.f*g/100),fib:r1(it.fb*g/100),na:Math.round(it.na*g/100)});
function mkEntry(it,g,meal,por){const e={id:uid(),meal,name:it.n,g:Math.round(g),por:por||`${Math.round(g)} g`,...nut(it,g)};
  if(it.rid){e.rid=it.rid;e.pn=r1(g/it.m[0][1]);e.g=0}else{e.fn=it.n;if(it.id)e.taco=it.id}return e}
const U=it=>it.rid?it.m:[...it.m,['gramas',1]];
function totals(k,what='entries'){const t={kcal:0,p:0,c:0,f:0,fib:0,na:0};(peek(k)[what]||[]).forEach(e=>{for(const x in t)t[x]+=+e[x]||0});return t}

/* ---------- guardar: cache local + conta (privado por pessoa) ----------
   A cópia do aparelho (manga:v1) leva o id da conta que a gravou (uid) e os documentos alterados que ainda não chegaram
   à conta (pend). Só a mesma conta lê a cópia; de outra conta ou sem dono, ela é descartada (readCopy, em docs.js). */
let col=null,USER=null,sending=null,NOTICE='';const dirty=new Set(),touched=new Set();let flushing=false,ftimer=null;
const pendIds=()=>[...new Set([...dirty,...touched,...(sending?[sending]:[])])];
/* BASE: cada documento como estava na conta da última vez que esta aba soube dela. A diferença entre ele e a tela é o que
   ESTA aba mudou: só isso vai para a conta, por cima do que estiver lá (sendDoc). WIPED: documentos que a pessoa mandou
   apagar por inteiro ("Apagar todos os meus dados"): esses não se somam com nada. */
const BASE=new Map(),WIPED=new Set(),OLD=new Set(); // OLD: pendentes de uma cópia gravada por versão sem base (vale o documento do aparelho, como era)
const pendBase=()=>Object.fromEntries(pendIds().filter(id=>BASE.has(id)&&!WIPED.has(id)).map(id=>[id,BASE.get(id)]));
/* Quando cada documento da fila foi alterado: a aba que sai porque outra apertou Sair separa o que estava no aviso do que veio depois (LEO-17). */
const AT=new Map(),hora=(...ids)=>ids.forEach(id=>AT.set(id,Date.now()));
const EMPTYDAY=()=>({entries:[],plan:[],water:0}),isDay=id=>id.startsWith('d-');
/** O documento como esta aba o tem; dia sem nada vale como dia vazio (é o que diz que a pessoa apagou o que havia nele). */
const have=id=>body(id)??(isDay(id)?EMPTYDAY():null);
function cacheLocal(){if(S.example||!USER)return false;try{localStorage.setItem(LS,JSON.stringify({uid:USER,pend:pendIds(),base:pendBase(),wiped:[...WIPED],profile:S.profile,days:S.days,weights:S.weights,kit:S.kit,shop:S.shop,corpo:B.list}))}catch(e){}return tabCache()}
/* Duas abas (OF-R7, a correção R5-04a do Real). A cópia inteira (manga:v1) é uma só para todas as abas e a última que
   grava vence. Por isso o que ESTA aba tem por enviar vai também numa chave só dela, manga:pend:<aba>: outra aba que
   regrave a cópia inteira não apaga a pendência desta. A chave some quando a fila esvazia. Regras em docs.js (tabCopy,
   tabCopies, adoptDoc). */
const TAB=Math.random().toString(36).slice(2),PK=TAB_COPY+TAB;
let PEND_AT=0; // desde quando a fila desta aba espera (a adoção herda a data mais antiga: não renova o prazo)
const pendReal=()=>pendIds().filter(x=>x!=='avisos');
function tabCache(){if(S.example||!USER)return false;
  try{const ids=pendReal();if(!ids.length)PEND_AT=0;else if(!PEND_AT)PEND_AT=Date.now();
    const c=tabCopy(USER,ids.filter(id=>!WIPED.has(id)),have,PEND_AT,id=>BASE.get(id));if(c)localStorage.setItem(PK,JSON.stringify(c));else localStorage.removeItem(PK);return true}
  catch(e){return false}} // sem espaço: a fila desta aba segue só na memória (e em manga:v1, se couber)
/** As filas que as abas deixaram no aparelho: [chave, valor lido] de cada manga:pend:*, a desta aba inclusive. */
function tabKeys(){const out=[];
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k||!k.startsWith(TAB_COPY))continue;let v=null;try{v=JSON.parse(localStorage.getItem(k))}catch(e){}out.push([k,v])}}catch(e){}
  return out}
const dropKeys=ks=>ks.forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
/** Apaga do aparelho tudo o que é do Manga e guarda dado: a cópia inteira e a fila de cada aba. Só chaves do Manga. */
const wipeLocal=()=>dropKeys([LS,...tabKeys().map(([k])=>k)]);
/** O que espera envio no aparelho agora, com a hora: o retrato do que o aviso de saída vai dizer que se perde (LEO-17). */
const retrato=()=>({de:Date.now(),docs:retratoDaSaida(lsCopy(),tabKeys(),USER,Date.now()),corpo:bq()});
/** Fim da saída pelo botão: sai do aparelho o que a conta já tem e o que a pessoa aceitou perder; o que veio depois espera a conta. */
function wipeAccepted(docs){const f=semOsAceitos(lsCopy(),tabKeys(),docs,Date.now());
  try{if(f.copy)localStorage.setItem(LS,JSON.stringify(f.copy));else dropKeys([LS])}catch(e){dropKeys([LS])}
  for(const [k,v] of f.items)if(v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}else dropKeys([k])} // sem espaço: fica a fila inteira, nada se perde
function putDoc(t,b){if(t==='profile')S.profile=b;else if(t==='weights')S.weights=b?b.log:{};else if(t==='kitchen'){if(b)S.kit=b}else if(t==='shop'){if(b)S.shop=b}else if(t.startsWith('d-')){if(b)S.days[t.slice(2)]=b;else delete S.days[t.slice(2)]}}
/** Adota as filas que outras abas deixaram no aparelho (aba fechada sem enviar, aba que ficou para trás, ou esta mesma
    aba antes de a sessão cair): soma cada documento com o da memória (adoptDoc), põe na fila desta aba, grava a chave
    desta aba e só então apaga a da outra. Adotar a fila de uma aba ainda aberta não perde nada: as duas enviam a soma.
    Fila de outra conta, vencida ou torta é apagada sem ser lida. Devolve se a memória mudou. */
function adoptTabs(){if(S.example||!USER)return false;const {keep,drop}=tabCopies(tabKeys(),USER,Date.now());let changed=false;
  for(const c of keep){if(c.key!==PK||!pendReal().length)for(const id of c.pend){if(WIPED.has(id))continue;const mine=dirty.has(id)||touched.has(id)||sending===id,known=mine||BASE.has(id),cur=known?have(id):null;
      if(!known&&c.base[id])BASE.set(id,c.base[id]); // esta aba não tinha o documento: herda também de onde ele partiu
      const m=adoptDoc(id,cur,c.docs[id],mine,c.base[id]);if(!m)continue;if(!cur||!sameDoc(m,cur)){changed=true;putDoc(id,m)}(col?dirty:touched).add(id);hora(id)}
    PEND_AT=Math.min(PEND_AT||c.at,c.at)}
  if(!keep.length&&!drop.length)return false;
  if(keep.length)(col?dirty:touched).add('avisos');
  const safe=cacheLocal(); // primeiro a chave desta aba (regravada ou apagada por tabCache), depois apagar as das outras
  dropKeys((safe?[...drop,...keep.map(c=>c.key)]:drop).filter(k=>k!==PK||!safe)); // sem conseguir gravar a própria fila, a da outra aba fica onde está
  if(keep.length&&col){clearTimeout(ftimer);ftimer=setTimeout(flush,500)}
  return changed}
/* WHOLE diz quais documentos a memória tem INTEIROS, vindos do aparelho: 'all' (cópia inteira, ou a conta já respondeu) ou
   a lista dos pendentes (cópia enxuta); vazia em aparelho sem cópia. Documento fora dela abriu vazio na tela: o que a
   pessoa registrar nele antes de a conta responder é SOMADO ao da conta (mergeLate, docs.js), nunca gravado por cima. */
let WHOLE=new Set(),lateTold=false;
/* Este aparelho não tem os dados inteiros e a conta ainda não respondeu: 'busca' (esperando) ou 'falhou'. Vazio = nada a
   dizer. Sem isto a tela abria vazia (ou com o dia de exemplo) como se a pessoa não tivesse dado nenhum (item 15). */
let BUSCA='';
const buscaNote=()=>!BUSCA?'':BUSCA==='busca'?'<div class="note" id="busca" role="status"><span>Buscando seus dados…</span></div>'
  :'<div class="note" id="busca" role="status"><span>Não deu para buscar seus dados. Confira a internet e tente de novo. Nada se perdeu.</span><button class="btn sm" data-a="buscaconta">Tentar de novo</button></div>';
const buscaDiz=v=>{if(BUSCA===v)return;BUSCA=v;redraw()};
function loadLocal(uid){WHOLE=new Set();BASE.clear();WIPED.clear();OLD.clear();lateTold=false;let raw=null;try{raw=localStorage.getItem(LS)}catch(e){}const r=readCopy(raw,uid);
  if(r.drop){try{localStorage.removeItem(LS)}catch(e){}
    if(r.drop==='semdono'&&r.had)NOTICE='A cópia antiga deste aparelho não dizia de que conta era e foi descartada. Seus dados vêm da conta.'
    if(r.drop==='vencida')NOTICE=`Alterações que esperavam neste aparelho há mais de ${COPY_WAIT_DAYS} dias foram descartadas sem ser enviadas. Seus dados vêm da conta.`}
  if(r.copy){Object.assign(S,r.copy);if(r.corpo){B.list=r.corpo;B.cached=true}r.pend.forEach(id=>touched.add(id));hora(...r.pend);WHOLE=r.wait?new Set(r.pend):'all';
    if(r.base)r.wiped.forEach(id=>{if(touched.has(id))WIPED.add(id)});else r.pend.forEach(id=>OLD.add(id));
    const b=r.base||{};Object.keys(b).forEach(id=>{if(touched.has(id))BASE.set(id,b[id])});
    if(!r.wait)['profile','weights','kitchen','shop',...Object.keys(S.days).map(k=>'d-'+k)].forEach(id=>{if(!touched.has(id)&&body(id))BASE.set(id,cleanDoc(id,body(id)))})}}
/** A cópia enxuta que espera a conta (waitingCopy, em docs.js), ou null. Só lê. */
function waiting(){let w=null;try{w=waitingCopy(JSON.parse(localStorage.getItem(LS)||'null'),Date.now())}catch(e){}
  if(w)return w;const k=tabCopies(tabKeys(),'',Date.now()).keep;const ats=k.map(c=>c.at);if(bq().length)ats.push(lsGet(BD,null)?.at||Date.now());return ats.length?{at:Math.min(...ats)}:null} // fila que uma aba deixou também espera a conta (só a data vai para o aviso)
const lsCopy=()=>{try{return JSON.parse(localStorage.getItem(LS)||'null')}catch(e){return null}};
/** Sem sessão, a cópia do aparelho ou some ou fica enxuta: se guarda alteração por enviar, fica só com os documentos
    pendentes, o id da conta e a data, esperando a mesma conta voltar por até COPY_WAIT_DAYS dias; o resto (perfil, peso,
    alimentação, cozinha e compras que a conta já tem) é apagado. Sem nada por enviar, ou vencido o prazo, some inteira. */
function dropIdleCopy(){try{const w=waitingCopy(lsCopy(),Date.now());if(w)localStorage.setItem(LS,JSON.stringify(w));else localStorage.removeItem(LS)}
  catch(e){try{localStorage.removeItem(LS)}catch(e2){}} // sem espaço para regravar: não fica nada
  dropKeys(tabCopies(tabKeys(),'',Date.now()).drop)} // fila de aba vencida ou torta sai; a que está no prazo já é enxuta (só o que falta enviar)
function body(id){if(id==='avisos')return agenda();if(id==='profile')return S.profile;if(id==='weights')return {log:S.weights};if(id==='kitchen')return S.kit;if(id==='shop')return S.shop;
  const d=S.days[id.slice(2)];return d&&(d.entries.length||d.plan.length||d.water||d.pm)?d:null} // `pm`: a pessoa tirou tudo o que o plano pedia; sem ele, o modelo voltaria
function save(...ids){if(S.example)return;if(!ids.includes('avisos'))ids.push('avisos');ids.forEach(id=>{if(col)dirty.add(id);else touched.add(id)});hora(...ids);cacheLocal();if(col){clearTimeout(ftimer);ftimer=setTimeout(flush,500)}}
const saveDay=k=>save('d-'+k);
async function flush(){if(flushing||!col)return;flushing=true;const c=col;
  while(dirty.size&&col===c){const id=dirty.values().next().value;dirty.delete(id);sending=id;
    try{if(id==='avisos')await c.doc(id).set(clone(body(id)));else await sendDoc(c,id);if(!dirty.has(id))AT.delete(id)}
    catch(e){if(col!==c)break; // saiu da conta no meio do envio: nada desta conta volta para a fila
      dirty.add(id);if(e&&e.code==='unavailable')setTimeout(flush,5000);else toast('Não deu para salvar na conta agora. Os dados seguem neste aparelho.');break}
    finally{sending=null}}
  flushing=false;if(col===c)cacheLocal();else if(col&&dirty.size)flush();
  if(col===c&&WROTE){WROTE=false;byeSay({by:'gravei',uid:USER});VIVO?.avisar()}
  if(col===c&&NEWS){NEWS=false;redraw()}}
let WROTE=false,NEWS=false,SENT=0; // esta aba gravou algo (as outras são avisadas); chegou algo de fora no envio; quantos documentos já foram
/* Envia UM documento: lê como ele está na conta agora, põe por cima só o que esta aba mudou (mergeTabs, docs.js) e grava só
   se ninguém gravou no meio; se gravou, lê de novo. Antes o documento inteiro da tela ia por cima do que estivesse lá, e a
   aba parada apagava da conta o que a outra tinha acabado de gravar. */
async function sendDoc(c,id){
  for(let n=0;n<4;n++){
    if(WIPED.has(id)){dirty.delete(id);const b=body(id);if(b==null)await c.doc(id).delete();else await c.doc(id).set(clone(b));WIPED.delete(id);b==null?BASE.delete(id):BASE.set(id,cleanDoc(id,b));WROTE=true;SENT++;return}
    const row=await c.doc(id).get();if(col!==c)throw {code:'saiu'};
    const there=row?cleanDoc(id,row.data):null,cur=have(id);dirty.delete(id); // daqui até o pedido de gravar não há espera: vale a tela deste instante
    let m=there&&cur?mergeTabs(id,BASE.get(id),cur,there):cur;
    if(there&&m&&!sameDoc(m,cleanDoc(id,cur))){putDoc(id,m);NEWS=true}
    if(there)BASE.set(id,there);else BASE.delete(id);
    if(!m||(isDay(id)&&!m.entries.length&&!m.plan.length&&!m.water&&!m.pm))m=null;
    if(m?there&&sameDoc(m,there):!row){SENT++;return}
    const sent=m&&clone(m),done=m?(row?await c.doc(id).update(sent,row.updated_at):await c.doc(id).insert(sent)):await c.doc(id).delete(row.updated_at);
    if(col!==c)throw {code:'saiu'};
    if(done){m?BASE.set(id,cleanDoc(id,sent)):BASE.delete(id);WROTE=true;SENT++;return}}
  throw {code:'unavailable'}} // disputado quatro vezes seguidas: fica na fila e tenta de novo daqui a pouco
/** Redesenha a tela, se a pessoa não está com uma folha aberta nem digitando. */
function redraw(){const a=document.activeElement;if(!SH&&!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.value))renderNoLugar()}
/** Redesenha e devolve o foco ao mesmo botão ou campo: novidade que chega sozinha não tira a pessoa de onde está. */
function renderNoLugar(){const a=document.activeElement,s=!a||a===document.body?'':a.id?'#'+CSS.escape(a.id):a.dataset?.a?`[data-a="${CSS.escape(a.dataset.a)}"]${a.dataset.id?`[data-id="${CSS.escape(a.dataset.id)}"]`:''}${a.dataset.v?`[data-v="${CSS.escape(a.dataset.v)}"]`:''}`:'';render();if(s)$(s)?.focus({preventScroll:true})}
/* Traz da conta o que outra aba (ou outro aparelho) gravou: ao voltar para a frente e quando outra aba avisa que gravou.
   O que esta aba tem por enviar continua por cima. Com folha aberta ou envio em andamento, espera. */
let ptimer=null,pulling=false;
const pullSoon=(ms=300)=>{clearTimeout(ptimer);ptimer=setTimeout(()=>pull().catch(()=>{}),ms)};
async function pull(){const c=col;if(!c||S.example||!started)return;if(SH||flushing||pulling)return pullSoon(1500);
  const n=SENT;let docs;pulling=true;try{docs=await c.get()}catch(e){return}finally{pulling=false}
  if(col!==c)return;if(SH||flushing||n!==SENT)return pullSoon(1500); // um envio terminou no meio: a resposta já pode ser velha
  docs=(Array.isArray(docs)?docs:[]).filter(d=>d&&docId(d.id)&&d.id!=='avisos');if(!docs.length)return; // conta sem nada: não apaga a tela por isso
  let changed=false;const seen=new Set();
  docs.forEach(d=>{const id=d.id,there=cleanDoc(id,d.data);seen.add(id);if(!there||WIPED.has(id))return;
    const cur=have(id),m=dirty.has(id)&&cur?mergeTabs(id,BASE.get(id),cur,there):there;BASE.set(id,clone(there)); // cópia: a tela mexe no documento dela, a base não pode mudar junto
   
    if(!cur||!sameDoc(m,cleanDoc(id,cur))){putDoc(id,m);changed=true}});
  Object.keys(S.days).forEach(k=>{const id='d-'+k;if(!seen.has(id)&&BASE.has(id)&&!dirty.has(id)){BASE.delete(id);delete S.days[k];changed=true}}); // dia esvaziado pela outra aba
  if(!seen.has('profile')&&BASE.has('profile')&&!dirty.has('profile')){BASE.delete('profile');S.profile=null;changed=true}
  if(changed){cacheLocal();redraw()}}
/* A conta guarda um documento por assunto (perfil, pesos, cozinha, compras, um por dia) na tabela manga_docs, protegida por linha. */
const remote=uid=>({
  get:async()=>{const {data,error}=await supabase.from('manga_docs').select('id,data').eq('user_id',uid);if(error)throw error;return data},
  doc:id=>({set:async b=>{const {error}=await supabase.from('manga_docs').upsert({user_id:uid,id,data:b,updated_at:new Date().toISOString()});if(error)throw netErr(error)},
    get:async()=>{const {data,error}=await supabase.from('manga_docs').select('data,updated_at').eq('user_id',uid).eq('id',id).maybeSingle();if(error)throw netErr(error);return data},
    // As três abaixo dizem se gravaram: falso = a conta mudou desde a leitura (a linha não está mais como foi lida).
    insert:async b=>{const {error}=await supabase.from('manga_docs').insert({user_id:uid,id,data:b,updated_at:new Date().toISOString()});if(error&&error.code!=='23505')throw netErr(error);return !error},
    update:async(b,seen)=>{const {data,error}=await supabase.from('manga_docs').update({data:b,updated_at:new Date().toISOString()}).eq('user_id',uid).eq('id',id).eq('updated_at',seen).select('id');if(error)throw netErr(error);return data.length>0},
    delete:async seen=>{let q=supabase.from('manga_docs').delete().eq('user_id',uid).eq('id',id);if(seen)q=q.eq('updated_at',seen);const {data,error}=await q.select('id');if(error)throw netErr(error);return !seen||data.length>0}})});
const netErr=e=>(!navigator.onLine||!e.code||/fetch/i.test(e.message||''))?{code:'unavailable'}:e;
let connecting=false;
async function initRemote(uid){if(connecting||col||uid!==USER)return;connecting=true;if(WHOLE!=='all')buscaDiz('busca');
  const c=remote(uid);let docs;try{docs=await Promise.race([c.get(),new Promise((_,rej)=>setTimeout(()=>rej({code:'timeout'}),10000))])}catch(e){connecting=false;if(uid!==USER)return;if(WHOLE!=='all')buscaDiz('falhou');
    if(WHOLE!=='all'&&!lateTold){lateTold=true;toast('A conta ainda não respondeu. O que você registrar agora é somado aos seus dados quando ela responder.',7000)}return}
  connecting=false;if(uid!==USER)return; // a conta mudou enquanto a resposta vinha: o que chegou não é de quem está na tela
  docs=(Array.isArray(docs)?docs:[]).filter(d=>d&&docId(d.id)&&d.id!=='avisos');
  if(docs.length){const keep={};touched.forEach(t=>keep[t]=body(t)?clone(body(t)):null);
    const R={profile:null,days:{},weights:{},kit:{recipes:[],stock:[],products:[]},shop:{items:[]}};
    // O que vem da conta passa pelo mesmo conferente da cópia do aparelho (docs.js) antes de chegar à tela.
    docs.forEach(d=>{const b=d.data||{};if(d.id==='profile')R.profile=cleanProfile(b);else if(d.id==='weights')R.weights=cleanWeights(b);else if(d.id==='kitchen')R.kit=cleanKit(b);else if(d.id==='shop')R.shop=cleanShop(b);else R.days[d.id.slice(2)]=cleanDay(b)});
    if(S.example){S.example=false}
    if(keep.weights){const q=bq(),l=looseWeights(keep.weights.log,R.weights,BASE.get('weights')?.log,q);if(l.length)bqSet(q.concat(l))}
    // O que a tela já tinha, com base conhecida: só o que ESTA aba mudou vai por cima do que veio da conta.
    const mix={};Object.keys(keep).forEach(t=>{if(t==='avisos'||WIPED.has(t))return;const row=docs.find(d=>d.id===t),b=keep[t]??(isDay(t)?EMPTYDAY():null);if(row&&b)mix[t]=OLD.has(t)?keepNew(t,row.data,b):mergeTabs(t,BASE.get(t),b,row.data)});
    Object.assign(S,R);OLD.clear();BASE.clear();docs.forEach(d=>{const b=cleanDoc(d.id,d.data||{});if(b)BASE.set(d.id,b)});
    Object.entries(keep).forEach(([t,b])=>{if(Object.hasOwn(mix,t))b=mix[t];else if(WHOLE!=='all'&&!WHOLE.has(t)&&t!=='avisos')b=mergeLate(t,body(t),b); // documento que abriu vazio: soma com o da conta
      if(t==='profile')S.profile=b;else if(t==='weights')S.weights=b?b.log:{};else if(t==='kitchen'&&b)S.kit=b;else if(t==='shop'&&b)S.shop=b;else if(t.startsWith('d-')){if(b)S.days[t.slice(2)]=b;else delete S.days[t.slice(2)]}});
    col=c;touched.forEach(t=>dirty.add(t))}
  else{col=c;if(!S.example){['profile','weights','kitchen','shop'].forEach(x=>body(x)&&dirty.add(x));Object.keys(S.days).forEach(k=>dirty.add('d-'+k))}}
  touched.clear();WHOLE='all';BUSCA='';S.sync='conta';cacheLocal();flush();render();loadReal()}
/* O que o Real reservou para cada ida ao mercado: só leitura do documento `plan` de real_docs (INTEGRACAO.md do Real, R3).
   Fica só na memória: valor do Real não é guardado na cópia do Manga. Se não der para ler, a tela segue como sempre foi. */
async function loadReal(){const u=USER;if(!u||!supabase||S.example)return;let t=null;
  try{const {data,error}=await supabase.from('real_docs').select('data').eq('user_id',u).eq('id','plan').maybeSingle();if(!error)t=realTrips(data?.data)}catch(e){}
  if(USER!==u)return;const was=JSON.stringify(S.real);S.real=t;
  if(was!==JSON.stringify(t)&&S.view==='compras')redraw()}
/* Sem tocar em nada: o que muda no Real ou em outro aparelho aparece aqui, e o que mudou aqui segue ao sair (aovivo.js). */
const VIVO=supabase?aoVivo({livre:()=>started&&!!col&&!S.example&&!SH&&!flushing&&!pulling&&!dirty.size&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||''),
  sonda:async()=>{const u=USER,[d,r]=await Promise.all([supabase.from('manga_docs').select('id,updated_at').eq('user_id',u).order('id'),supabase.from('real_docs').select('updated_at').eq('user_id',u).eq('id','plan').maybeSingle()]);
    return d.error?null:JSON.stringify([u,d.data,r.error?null:r.data])},
  buscar:async()=>{await pull();await loadReal()}}):null;
aoSair(()=>{if(started&&col&&dirty.size){clearTimeout(ftimer);flush()}});
addEventListener('online',()=>{if(col&&dirty.size)flush();else if(!col&&USER)initRemote(USER).catch(()=>{})});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'||!USER)return;if(started&&adoptTabs()&&!SH)render();if(!col)initRemote(USER).catch(()=>{});else{pullSoon(0);loadReal()}});

/* ---------- corpo: medidas e fotos, os mesmos registros do Aranda ---------- */
/* No aparelho: a lista das medidas vai dentro da cópia do Manga (manga:v1), que tem dono e some na saída. A fila do que
   falta enviar fica em BQ, uma só para todas as abas, e BD diz de que conta ela é e desde quando espera (corpo-copia.js).
   BLS era a lista solta da versão anterior, sem dono: nunca é lida, só apagada (a conta tem tudo o que havia nela). */
const BLS='manga:corpo',BQ='manga:corpo:fila',BSN='manga:corpo:adiar',BD='manga:corpo:dono',BODYKEYS=[BLS,BQ,BSN,BD];
const BVAZIO=()=>({list:[],view:[],photos:[],every:14,snooze:null,ok:false,cached:false,api:null,ph:null,at:0,uid:null,fok:null});
const B=BVAZIO();
const lsGet=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??d}catch(e){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const bq=()=>cleanBodyQueue(lsGet(BQ,[]));
const bqSet=q=>q.length?lsSet(BQ,q):dropKeys([BQ]);
const btxt=v=>v==null||v===''?'':String(v).replace('.',',');
const bval=(v,st)=>cleanNum(v,st.max);
/** Entrou a conta `uid`: a fila de outra conta, ou vencida, sai sem ser lida; a que fica passa a ter dono. */
function bodyOwn(uid){const f=queueFate(lsGet(BD,null),uid,Date.now(),COPY_WAIT_DAYS);
  if(f==='outra')dropKeys(BODYKEYS);else{dropKeys([BLS]);if(f==='vencida'){if(bq().length)NOTICE=`Medidas que esperavam neste aparelho há mais de ${COPY_WAIT_DAYS} dias foram descartadas sem ser enviadas.`;dropKeys([BQ])}}
  lsSet(BD,{uid})}
/** Sem sessão: só a fila do que falta enviar fica, com a conta e a data. `aceitas`: o que a pessoa aceitou perder no aviso de saída. */
function bodyLeave(aceitas){const d=lsGet(BD,null),q=queueFate(d,null,Date.now(),COPY_WAIT_DAYS)==='fica'?unaccepted(bq(),aceitas):[];
  if(!q.length)return dropKeys(BODYKEYS);dropKeys([BLS,BSN]);bqSet(q);lsSet(BD,{...(d?.uid?{uid:d.uid}:{}),at:d?.at||Date.now()})}
function bodyReset(){Object.assign(B,BVAZIO());bsyncing=null}
/* Lista mostrada: o que veio da conta mais o que ainda está na fila de envio. O peso do gráfico sai daqui. Enquanto a conta
   não responde (ou os pesos que só existiam no Manga ainda não subiram), nenhum peso já conhecido sai: só entram os da fila. */
function bodyApply(){const l=B.list.map(r=>({...r})),q=bq();
  q.forEach(x=>{let r=l.find(y=>y.date===x.date);if(!r){r={date:x.date};BODY_STEPS.forEach(st=>r[st.key]=null);l.push(r)}BODY_STEPS.forEach(st=>{const v=bval(x.vals[st.key],st);if(v!=null)r[st.key]=v})});
  l.sort((a,b)=>a.date<b.date?-1:1);B.view=l;
  const pesos=x=>Object.fromEntries(x.filter(r=>r.weight_kg>0).map(r=>[r.date,r.weight_kg]));
  const w=B.ok&&S.kit.corpo?pesos(l):{...S.weights,...pesos(l.filter(r=>q.some(x=>x.date===r.date&&x.vals.weight_kg>0)))};
  if(!sameDoc(w,S.weights)){S.weights=w;save('weights')}}
/** Envia a fila, um registro por vez. Sai dela só o que foi enviado: outra aba pode ter posto ou tirado algo no meio. */
async function bodyFlush(eu){for(let q=bq();q.length;q=bq()){try{await B.api.save(q[0].date,q[0].vals)}catch(e){return false}if(!eu())return false;bqSet(takeSent(bq(),q[0]))}return true}
let bsyncing=null;
function bodySync(){if(!B.api)return Promise.resolve();if(bsyncing)return bsyncing;const p=bodyRun().catch(()=>{}).then(()=>{if(bsyncing===p)bsyncing=null});return bsyncing=p}
async function bodyRun(){const api=B.api,eu=()=>!!api&&B.api===api; // a conta pode sair (ou mudar) enquanto a resposta vem: aí nada disto vale
  try{
    if(await bodyFlush(eu)&&eu()){const [l,p]=await Promise.all([api.list(),api.prefs().catch(()=>null)]);if(!eu())return;B.list=l;if(p){B.every=p.every;B.snooze=p.snooze}
      /* Uma vez só: pesos que existiam apenas no Manga sobem para o registro compartilhado. */
      if(col&&!S.kit.corpo){const have=new Set(l.filter(r=>r.weight_kg!=null).map(r=>r.date)),q=bq();Object.entries(S.weights).forEach(([k,w])=>{if(!have.has(k)&&w>0&&!q.some(x=>x.date===k))q.push({date:k,vals:{weight_kg:w}})});
        if(!q.length||bqSet(q)){S.kit.corpo=1;save('kitchen');if(q.length&&await bodyFlush(eu)&&eu()){const l2=await api.list();if(!eu())return;B.list=l2}}}
      if(!eu())return;B.ok=true;B.at=Date.now()}
  }catch(e){}
  if(!eu())return;try{const f=await B.ph.list();if(!eu())return;B.photos=f}catch(e){}
  if(!eu())return;bodyApply();cacheLocal();redraw();fotosSync()}
/* Fotos: o aparelho e a conta ficam iguais. Só roda com os dados da conta já carregados (a lista de excluídas vem de lá). */
let fsyncing=false;
async function fotosSync(){if(fsyncing||!col||!navigator.onLine)return;fsyncing=true;const u=B.uid,ph=B.ph;try{const r=await photoSync(supabase,u,ph,S.kit.fdel||[]);if(B.ph===ph){B.fok=true;if(r.down||r.up){const f=await ph.list();if(B.ph===ph){B.photos=f;redraw()}}}}catch(e){if(B.ph===ph)B.fok=false}fsyncing=false}
function initBody(uid){if(USER!==uid||B.api)return;B.uid=uid;B.api=bodyApi(supabase,uid);B.ph=photoStore(uid);return bodySync()}
async function bodySave(date,vals){const q=bq();q.push({date,vals});if(!bqSet(q)){try{await B.api.save(date,vals)}catch(e){return false}} // aparelho sem espaço: vai direto
  bodyApply();cacheLocal();await bodySync();if(bq().length)await bodySync();return !bq().length} // a segunda vez cobre a busca que já estava em andamento
const bodyRefresh=()=>{if(B.api&&!SH&&Date.now()-B.at>30000)bodySync()};
addEventListener('online',bodyRefresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)bodyRefresh()});
const bodySnooze=()=>[B.snooze,lsGet(BSN,null)].filter(Boolean).sort().pop()||null;
/* Um registro por data: as medidas do dia e as fotos do dia. */
function bodyRecs(){const m=new Map();B.view.forEach(r=>m.set(r.date,{date:r.date,m:r,ph:[]}));B.photos.forEach(p=>{if(!m.has(p.date))m.set(p.date,{date:p.date,m:null,ph:[]});m.get(p.date).ph.push(p)});return [...m.values()].sort((a,b)=>a.date<b.date?1:-1)}
const recLine=r=>{const a=[];if(r.m){BODY_STEPS.forEach(st=>{if(r.m[st.key]!=null)a.push((st.key==='weight_kg'?'':st.label.toLowerCase()+' ')+nf(r.m[st.key],1)+(st.unit==='%'?'%':' '+st.unit))})}
  const s=a.slice(0,3).join(' · ')+(a.length>3?' · +'+(a.length-3):'');return [s,r.ph.length?r.ph.length+(r.ph.length>1?' fotos':' foto'):''].filter(Boolean).join(' · ')};
function fillPhotos(){document.querySelectorAll('img[data-ph]').forEach(async im=>{try{const d=await B.ph.get(+im.dataset.ph);if(d)im.src=d}catch(e){}})}
const BSTEPS=[...BODY_STEPS.map(x=>({...x,kind:'m'})),...POSES.map(x=>({...x,kind:'p'})),{key:'sum',kind:'s',title:'Registro de hoje'}];
function openCorpo(){SH={t:'corpo',i:0,a:{},shots:{},last:lastValues(B.view),err:'',busy:false};if(!figuresReady()){loadFigures().then(()=>{if(SH?.t==='corpo')drawCorpo()})}drawCorpo()}
function drawCorpo(){const A=SH,st=BSTEPS[A.i],n=BSTEPS.length,low=(st.label||'').toLowerCase();
  const top=`<div class="row" style="gap:10px"><button class="ico" data-a="bprev" ${A.i?'':'disabled'} aria-label="Tela anterior">‹</button><div class="flowbar" role="progressbar" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${A.i+1}" aria-label="Tela ${A.i+1} de ${n}">${BSTEPS.map((_,j)=>`<i class="${j<=A.i?'on':''}"></i>`).join('')}</div><button class="ico" data-a="bclose" aria-label="Fechar o registro">${IC.x}</button></div>`;
  let body='',foot='';
  if(st.kind==='m'){const bf=A.last[st.key],has=bval(A.a[st.key],st)!=null;
    body=(st.tape?`<div class="bguide">${bodyFigure('front','Onde medir: '+low,st)}</div>`:'')+`<p class="mut">${st.how}</p>
    <form class="mentry" data-f="bnext"><button type="button" data-a="bnud" data-d="-1" aria-label="Menos ${btxt(st.step)} ${st.unit}">−</button><label><input id="b-in" type="text" inputmode="decimal" autocomplete="off" value="${esc(A.a[st.key]||'')}" placeholder="${bf?btxt(bf.v):'—'}" aria-label="${st.label} em ${st.unit}"><span>${st.unit}</span></label><button type="button" data-a="bnud" data-d="1" aria-label="Mais ${btxt(st.step)} ${st.unit}">+</button></form>
    <p class="sm mut ctr">${bf?`Da última vez: ${nf(bf.v,1)} ${st.unit}. ${has?'':'<button class="link" data-a="bsame" id="b-same">Continua igual</button>'}`:'Primeira vez desta medida.'}</p>`;
    foot=`<button class="btn" data-a="bnext" id="b-next">${has?'Próxima':'Pular'}</button>`}
  else if(st.kind==='p'){const sh=A.shots[st.key];
    body=`<div class="bguide pose">${sh?`<img src="${sh.url}" alt="Sua foto de ${low}">`:bodyFigure(st.key,'Pose: '+low)}</div>`+(sh?'<p class="sm mut ctr">Foto escolhida. <button class="link" data-a="bdrop">Remover</button></p>':`<ul class="ptips">${[...st.tips,SETUP].map(x=>`<li>${x}</li>`).join('')}</ul>`);
    foot=sh?'<button class="btn" data-a="bnext">Próxima</button>':`<label class="btn">Tirar foto<input type="file" accept="image/*" capture="environment" hidden data-bp="${st.key}" aria-label="Tirar a foto de ${low}"></label><div class="row"><label class="btn ghost grow">Da galeria<input type="file" accept="image/*" hidden data-bp="${st.key}" aria-label="Escolher da galeria a foto de ${low}"></label><button class="btn ghost grow" data-a="bnext">Pular</button></div>`}
  else{const fl=BODY_STEPS.filter(x=>bval(A.a[x.key],x)!=null);
    const dl=x=>{const bf=A.last[x.key];if(!bf)return '';const d=r1(bval(A.a[x.key],x)-bf.v);return d===0?' · igual':` · ${d>0?'+':'−'}${nf(Math.abs(d),1)}`};
    body=(fl.length?`<div class="tiles">${fl.map(x=>`<div><b>${nf(bval(A.a[x.key],x),1)}<small> ${x.unit}</small></b><span>${x.label}${dl(x)}</span></div>`).join('')}</div>`:'<p class="mut">Nenhuma medida informada.</p>')+
    `<div class="prow">${POSES.map(p=>{const sh=A.shots[p.key];return `<button class="pslot ${sh?'has':''}" data-a="bgo" data-i="${BSTEPS.findIndex(x=>x.key===p.key)}" aria-label="${p.label}: ${sh?'foto escolhida':'sem foto'}. Tocar para voltar a esta pose.">${sh?`<img src="${sh.url}" alt="">`:bodyFigure(p.key,'')}<span>${p.label}${sh?'':' · sem foto'}</span></button>`}).join('')}</div>
    <p class="sm mut">As medidas e as fotos acompanham a sua conta, em área privada: só você vê. As medidas aparecem também no Aranda.</p>`;
    foot=`<button class="btn" data-a="bsave" ${A.busy?'disabled':''}>${A.busy?'Guardando…':'Salvar registro'}</button>`}
  openSheet(`${top}<div class="sh-b"><div><p class="xs mut eyebrow">Corpo · ${st.kind==='s'?'resumo':`${A.i+1} de ${n-1} · opcional`}</p><h2 class="j" style="font-size:24px;font-weight:600">${st.title}</h2></div>${body}${A.err?`<p class="sm" style="color:var(--pro)" role="alert">${esc(A.err)}</p>`:''}</div><div class="bfoot">${foot}</div>`,true)}
const corpoTouched=()=>Object.values(SH.a).some(v=>v!=='')||Object.keys(SH.shots).length>0;
function corpoEnd(){Object.values(SH.shots).forEach(x=>URL.revokeObjectURL(x.url));closeSheet()}
function openBRec(k){const r=bodyRecs().find(x=>x.date===k);if(!r)return;SH={t:'brec',k};const prev=lastValues(B.view,k);
  const tiles=r.m?BODY_STEPS.filter(x=>r.m[x.key]!=null).map(x=>{const bf=prev[x.key],d=bf?r1(r.m[x.key]-bf.v):null;return `<div><b>${nf(r.m[x.key],1)}<small> ${x.unit}</small></b><span>${x.label}${d==null?'':d===0?' · igual':` · ${d>0?'+':'−'}${nf(Math.abs(d),1)}`}</span></div>`}).join(''):'';
  const old=p=>B.photos.find(x=>x.date<k&&x.pose===p);
  const ph=r.ph.length?POSES.map(p=>{const now=r.ph.find(x=>x.pose===p.key),bf=old(p.key);if(!now)return '';return `<div><h3 class="sm" style="font-weight:600;margin-bottom:6px">${p.label}</h3><div class="cmp">${bf?`<figure><img data-ph="${bf.id}" alt="${p.label}, registro anterior"><figcaption>${shortDate(bf.date)}</figcaption></figure>`:''}<figure><img data-ph="${now.id}" alt="${p.label}, este registro"><figcaption>${shortDate(k)}</figcaption></figure></div></div>`}).join('')+r.ph.filter(x=>!x.pose).map(x=>`<div class="cmp"><figure><img data-ph="${x.id}" alt="Foto do registro"></figure></div>`).join(''):'';
  openSheet(`${shHead(longDate(k))}<div class="sh-b">${tiles?`<div class="tiles">${tiles}</div><p class="xs mut">A variação compara com a medida anterior de cada item.</p>`:''}${ph}
  <button class="btn sm ghost" data-a="bdel" data-k="${k}" style="align-self:flex-start">Excluir este registro</button></div>`,true);fillPhotos()}
const shortDate=k=>pkey(k).toLocaleDateString('pt-BR',{day:'numeric',month:'short',year:'numeric'});
function corpoCard(last,ago,m){const recs=bodyRecs(),lv=lastValues(B.view),ex=BODY_STEPS.filter(x=>x.key!=='weight_kg'&&lv[x.key]);
  return `<section class="card"><div class="row between"><h2>Corpo</h2>${last?`<span class="num">${nf(m[last],1)} kg${ago&&ago!==last?` <span class="mut sm">(${m[last]-m[ago]>0?'+':''}${nf(m[last]-m[ago],1)} em ${dayDiff(ago,last)} dias)</span>`:''}</span>`:''}</div>${weightChart()}
  ${ex.length?`<p class="sm mut">${ex.map(x=>`${x.label} <b class="num" style="color:var(--ink)">${nf(lv[x.key].v,1)}</b>${x.unit==='%'?'%':' '+x.unit}`).join(' · ')}</p>`:''}
  <button class="btn" data-a="corpo">Novo registro de medidas e fotos</button>
  <form class="row" data-f="weight"><input class="inp grow" id="w-new" inputmode="decimal" placeholder="Peso de hoje (kg)" aria-label="Peso de hoje em kg" value="${S.weights[today()]?btxt(S.weights[today()]):''}"><button class="btn ghost" type="submit">Registrar</button></form>
  ${recs.length?fold('regs',`Registros anteriores (${recs.length})`,()=>`<div>${recs.slice(0,30).map(r=>`<button class="it" data-a="brec" data-k="${r.date}"><span class="nm">${shortDate(r.date)}<small>${recLine(r)}</small></span><span class="mut" aria-hidden="true">›</span></button>`).join('')}</div>`):''}
  <p class="xs mut">São os mesmos registros do Aranda: o que entra em um app aparece no outro.${bq().length?' Há registros aguardando conexão para subir.':''}</p></section>`}

/* ---------- dia de exemplo (primeira visita; nada é salvo) ---------- */
function buildExample(){
  const C=Object.fromEntries(catalog().map(i=>[i.n,i]));
  const E=(n,g,meal,por)=>mkEntry(C[n],g||C[n].m[0][1],meal,por||(g?g+' g':'1 porção'));
  const t=today();
  const cafe=()=>[E('Pão, trigo, francês',50,'cafe'),E('Ovo, de galinha, inteiro, cozido/10minutos',100,'cafe'),E('Café, infusão 10%',200,'cafe'),E('Mamão, Papaia, cru',150,'cafe')];
  const marm=m=>E('Marmita de frango, arroz e brócolis',0,m,'1 porção');
  const lanche=()=>[E('Iogurte, natural',170,'lanche'),E('Banana, prata, crua',70,'lanche'),E('Aveia, flocos, crua',30,'lanche')];
  const jantar=i=>i%2?[E('Carne moída com legumes',0,'jantar','1 porção'),E('Arroz branco (panela)',0,'jantar','1 porção'),E('Feijão carioca (panela)',0,'jantar','1 porção')]:[E('Merluza, filé, assado',150,'jantar'),E('Batata, doce, cozida',200,'jantar'),E('Alface, crespa, crua',60,'jantar'),E('Azeite, de oliva, extra virgem',13,'jantar')];
  for(let i=13;i>=1;i--){const k=addDays(t,-i);const e=[...cafe(),marm('almoco'),E('Feijão carioca (panela)',0,'almoco','1 porção'),...lanche(),...jantar(i)];if(i%4===0)e.push(E('Pastel, de carne, frito',160,'jantar'));if(i%5===0)e.splice(4,3);S.days[k]={entries:e,plan:[],water:1500+250*(i%4)};S.weights[k]=r1(72.6-(13-i)*.07+((i*7)%5-2)*.12)}
  S.weights[t]=71.6;
  S.days[t]={entries:cafe(),plan:[marm('almoco'),E('Feijão carioca (panela)',0,'almoco','1 porção'),...lanche(),...jantar(1)],water:750};
  for(let i=1;i<=4;i++)S.days[addDays(t,i)]={entries:[],plan:[E('Aveia de véspera com banana',0,'cafe','1 porção'),marm('almoco'),...jantar(i+1)],water:0};
  S.kit.stock=[{id:'s1',rid:'r-marmita',name:'Marmita de frango, arroz e brócolis',left:2,made:addDays(t,-2),loc:'gel',per:pick(marm('almoco'))},{id:'s2',rid:'r-feijao',name:'Feijão carioca (panela)',left:5,made:addDays(t,-6),loc:'frz',per:pick(E('Feijão carioca (panela)',0,'','1 porção'))}];
  S.shop.items=genShopItems().concat([{id:'m1',name:'Café em pó',qty:'1 pacote',cat:'m',done:false,src:'manual'},{id:'m2',name:'Papel-toalha',qty:'',cat:'o',done:true,src:'manual'}]);
  if(S.shop.items[1])S.shop.items[1].done=true}
const pick=e=>({g:e.g,kcal:e.kcal,p:e.p,c:e.c,f:e.f,fib:e.fib,na:e.na});
function leaveExample(){if(!S.example)return;S.example=false;S.days={};S.weights={};S.kit={recipes:[],stock:[],products:[]};S.shop={items:[]};S.profile=S.profile||{started:true};save('profile')}

/* ---------- hexágono do dia: proteína, carboidrato, gordura ---------- */
function ring(size,v,col='--fab',track='--sf2',sw=13){v=Math.max(0,Math.min(1,v||0));const r=50-sw/2,c=2*Math.PI*r;
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" style="flex:none;display:block"><circle cx="50" cy="50" r="${r}" fill="none" stroke="var(${track})" stroke-width="${sw}"/>${v>0?`<circle cx="50" cy="50" r="${r}" fill="none" stroke="var(${col})" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(c*v).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/>`:''}</svg>`}
const kfrac=k=>totals(k).kcal/T().kcal;
const LOGO='<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><defs><linearGradient id="mg" x1="0.15" y1="0.1" x2="0.8" y2="0.95"><stop offset="0" stop-color="#F0503A"/><stop offset=".38" stop-color="#FF9A1F"/><stop offset=".75" stop-color="#FFC93C"/><stop offset="1" stop-color="#F6D84A"/></linearGradient></defs><path d="M10.6 7.4C6.3 9.6 3.9 14.3 5 19.2c1.3 5.7 6.9 9.3 13.2 8.6 5.2-.6 9-3.6 9.8-7.9.4-2-.3-3.4-1.6-4.2-1-.6-1.6-1.5-2.3-2.7-1.5-2.7-3.6-5.3-7-6.2-2.2-.6-4.5-.4-6.5.6z" fill="url(#mg)"/><path d="M12.8 6.7c-.3-1.4 0-2.7.8-3.8" fill="none" stroke="#6B4A1E" stroke-width="1.5" stroke-linecap="round"/><path d="M13.6 4.6c2.2-2.7 6-3.3 9-1.9-1.5 3-5.2 4.5-9 1.9z" fill="#178A5A"/><path d="M8.2 13.2c-1 1.5-1.4 3.2-1.1 4.9" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round"/></svg>';
function band(){const cols=['--manga','--pro','--ok','--fat','--car'];let g='';for(let i=0;i<16;i++)g+=`<g transform="translate(${i*28} 0)"><rect width="28" height="28" fill="var(${cols[i%5]})"/><path d="M0 0H28A28 28 0 0 1 0 28Z" fill="var(${cols[(i+2)%5]})" transform="rotate(${(i*90)%360} 14 14)"/></g>`;
  return `<svg viewBox="0 0 448 28" preserveAspectRatio="xMidYMid slice" width="100%" height="18" aria-hidden="true" style="display:block;border-radius:9px">${g}</svg>`}
/* ---------- o prato: grupos de alimentos, cores e figuras ---------- */
const GR=[['v','verduras e legumes','--ok'],['f','frutas','--pro'],['c','cereais, pães e raízes','--manga'],['p','carnes, peixes e ovos','--car'],['l','feijões','--roxo'],['d','leite e queijos','--fat'],['o','outros','--neutro']];
const GRC=Object.fromEntries(GR.map(g=>[g[0],g[2]]));
const TUB=/^(batata|mandioca|cará|inhame|farinha, de mandioca|polvilho)/i;
// grupo pelo número da TACO (a tabela é ordenada por categoria); bebidas ficam fora do prato
const grpOf=f=>{const i=f&&f.id;if(!i)return 'o';if(i<64)return 'c';if(i<163)return TUB.test(f.n)?'c':'v';if(i<259)return 'f';if(i<273)return 'o';if(i<446)return 'p';if(i<470)return 'd';if(i<484)return '';if(i<491)return 'p';if(i<557)return 'o';if(i<587)return 'l';return 'o'};
function segs(es){const t={};const add=(g,w)=>{if(g&&w>0)t[g]=(t[g]||0)+w};
  es.forEach(e=>{if(e.rid){const r=recById(e.rid);if(r)r.ing.forEach(([n,g])=>add(grpOf(findFood(n)),g*(e.pn||1)/r.y));return}
    add(e.taco?grpOf(FID[e.taco]):'o',e.g||0)});
  return GR.map(g=>[g[0],t[g[0]]||0]).filter(x=>x[1]>0)}
/* Anel de calorias do dia: quanto falta (ou quanto passou) da meta. */
function kring(kcal,goal){const rem=goal-kcal,C=2*Math.PI*42,fr=Math.max(0,Math.min(1,kcal/goal));
  return `<svg viewBox="0 0 100 100" width="128" height="128" role="img" aria-label="${nf(kcal)} de ${nf(goal)} kcal" style="flex:none;display:block"><defs><linearGradient id="kg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--manga)"/><stop offset="1" stop-color="var(--fab)"/></linearGradient></defs><circle cx="50" cy="50" r="42" fill="none" stroke="var(--sf2)" stroke-width="9"/>${fr>0?`<circle cx="50" cy="50" r="42" fill="none" stroke="${rem<0?'var(--pro)':'url(#kg)'}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(C*fr).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/>`:''}<text x="50" y="51" text-anchor="middle" style="font:700 21px var(--disp);fill:var(--ink)">${nf(Math.abs(rem))}</text><text x="50" y="64" text-anchor="middle" style="font:8.5px var(--ui);fill:var(--mut)">${rem<0?'kcal acima':'kcal restantes'}</text></svg>`}
const EMO=[['banana','🍌'],['maca','🍎'],['laranja','🍊'],['tangerina','🍊'],['manga','🥭'],['abacaxi','🍍'],['melancia','🍉'],['melao','🍈'],['uva','🍇'],['morango','🍓'],['abacate','🥑'],['limao','🍋'],['pera','🍐'],['pessego','🍑'],['kiwi','🥝'],['coco','🥥'],['mamao','🍈'],
 ['arroz','🍚'],['feijao','🫘'],['lentilha','🫘'],['grao-de-bico','🫘'],['macarrao','🍝'],['lasanha','🍝'],['pao','🥖'],['biscoito','🍪'],['bolo','🍰'],['milho','🌽'],['aveia','🥣'],['cereal','🥣'],['pizza','🍕'],['pastel','🥟'],
 ['frango','🍗'],['peru','🍗'],['carne','🥩'],['bovin','🥩'],['porco','🥓'],['linguica','🌭'],['presunto','🥓'],['salmao','🐟'],['atum','🐟'],['sardinha','🐟'],['camarao','🦐'],['ovo','🥚'],
 ['leite','🥛'],['iogurte','🥛'],['queijo','🧀'],['manteiga','🧈'],['requeijao','🧀'],
 ['tomate','🍅'],['cenoura','🥕'],['alface','🥬'],['couve','🥬'],['espinafre','🥬'],['rucula','🥬'],['brocolis','🥦'],['batata','🥔'],['mandioca','🥔'],['cebola','🧅'],['alho','🧄'],['pepino','🥒'],['abobrinha','🥒'],['berinjela','🍆'],['pimentao','🫑'],['abobora','🎃'],['cogumelo','🍄'],
 ['azeite','🫒'],['oleo','🫒'],['amendoim','🥜'],['castanha','🥜'],['noz','🥜'],['mel','🍯'],['chocolate','🍫'],['acucar','🍬'],['sorvete','🍨'],
 ['cafe','☕'],['cha','🍵'],['suco','🧃'],['refrigerante','🥤'],['coca','🥤'],['cerveja','🍺'],['vinho','🍷'],['agua','💧'],['marmita','🍱'],['sopa','🍲'],['salada','🥗'],['sanduiche','🥪'],['hamburguer','🍔']];
const GEMO={v:'🥦',f:'🍎',c:'🍚',p:'🍗',l:'🫘',d:'🥛',o:'🍽️'};
const emo=(name,g)=>{const n=norm(name).split(/[^a-z-]+/);for(const [k,e] of EMO)if(n.some(w=>w===k||w.startsWith(k)&&k.length>3))return e;return GEMO[g]||'🍽️'};
const eEmo=e=>`<span class="emo" aria-hidden="true">${emo(e.name,e.rid?'':e.taco?grpOf(FID[e.taco]):'o')}</span>`;
const MCOL={cafe:'--manga',almoco:'--ok',lanche:'--pro',jantar:'--fat'};
const IC={
 hoje:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></svg>',
 code:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6v12M7.5 6v12M11 6v12M14 6v12M17 6v12M20 6v12" stroke-dasharray="none"/></svg>',
 semana:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
 cozinha:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M2 11h20M9 7c0-1.5 1.5-1.5 1.5-3M13.5 7c0-1.5 1.5-1.5 1.5-3"/></svg>',
 compras:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1.2 11H6.2z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
 plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
 voce:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 19l5-6 4 3 7-9"/><path d="M15 7h5v5"/></svg>',
 user:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8.5" r="3.7"/><path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4"/></svg>',
 back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5.5L8 12l6.5 6.5"/></svg>',
 x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'};

let ME='';
const topbar=t=>`<header class="top">${t?`<h1 class="h1">${t}</h1>`:`<div class="brand">${LOGO}Manga</div>`}<div class="row" style="gap:8px"><button class="ico" data-a="scan" aria-label="Ler código de barras">${IC.code}</button><button class="ico" data-a="go" data-v="ajustes" aria-label="Perfil e ajustes">${IC.user}</button></div></header>`;
const shortName=n=>String(n).replace(/\s*\(.*?\)\s*/g,' ').split(',')[0].trim();
/* tema: automático (segue o aparelho), claro ou escuro */
const themeGet=()=>{try{const t=localStorage.getItem('manga.theme');return t==='light'||t==='dark'?t:'auto'}catch(e){return 'auto'}};
function themeApply(){const t=themeGet(),r=document.documentElement;if(t==='auto')r.removeAttribute('data-theme');else r.setAttribute('data-theme',t);const dark=t==='dark'||(t==='auto'&&matchMedia('(prefers-color-scheme:dark)').matches);document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.setAttribute('content',dark?'#131716':'#FFF7E6'))}
themeApply();matchMedia('(prefers-color-scheme:dark)').addEventListener('change',themeApply);

/* ---------- telas ---------- */
function phrase(k){const t=totals(k),g=T(),n=peek(k).entries.length,r=g.kcal-t.kcal;
  if(!n)return k===today()?'Nada registrado ainda hoje.':'Nenhum registro neste dia.';
  if(r<-50)return `${nf(-r)} kcal acima da meta. Um dia não muda a tendência.`;
  if(r<=100)return t.p/g.p>=.9?'Dia fechado, com a proteína em dia.':'Calorias no alvo. A proteína ficou um pouco abaixo.';
  if(t.p/g.p<t.kcal/g.kcal-.12)return 'A proteína está atrás do resto. Vale priorizar na próxima refeição.';
  const pl=totals(k,'plan').kcal;return pl?`O que está planejado soma ${nf(pl)} kcal.`:'Tudo em equilíbrio até aqui.'}
function vHoje(){const k=S.date,d=peek(k),t=totals(k),g=T(),rem=g.kcal-t.kcal,isT=k===today();
  const meals=MEALS.map(([id,name,,time])=>{const es=d.entries.filter(e=>mOf(e)===id),ps=d.plan.filter(e=>mOf(e)===id);const sum=es.reduce((a,e)=>a+e.kcal,0);
    const y=peek(addDays(k,-1)).entries.filter(e=>mOf(e)===id);
    return `<section class="card meal"><header><h3>${esc(name)}${time?` <span class="mut sm" style="font-family:var(--ui);font-weight:400">${time}</span>`:''}</h3>${sum?`<span class="num mut">${nf(sum)} kcal</span>`:''}<button class="plus" data-a="add" data-meal="${id}" aria-label="Adicionar em ${esc(name)}">+</button></header>
    ${es.map(e=>`<button class="it" data-a="edit" data-id="${esc(e.id)}">${eEmo(e)}<span class="nm">${esc(e.name)}<small>${esc(e.por)}${e.est?' · valores estimados':e.estq?' · quantidade estimada':''}</small></span><span class="kc">${nf(e.kcal)}</span></button>`).join('')}
    ${ps.map(e=>`<div class="it pl">${eEmo(e)}<span class="nm">${esc(e.name)}<small>planejado · ${esc(e.por)}</small></span><button class="btn sm ghost" data-a="ate" data-id="${esc(e.id)}">Comi</button></div>`).join('')}
    ${!es.length&&!ps.length&&y.length?`<button class="link" data-a="rep" data-meal="${id}" style="align-self:flex-start;padding:2px 0 10px">Repetir de ontem</button>`:''}</section>`}).join('');
  const cups=Math.round(g.water/250);
  const pr=g.p-t.p,msg=!d.entries.length?(d.plan.length?'Seu dia está planejado. Toque em “Comi” conforme for comendo.':'Nada registrado ainda. Toque no + para começar.'):rem<0?`Você passou ${nf(-rem)} kcal da meta de hoje.`:pr>0?`Faltam ${nf(pr)} g de proteína para fechar o dia.`:'Meta de proteína batida.';
  const ml=(l,col,v,tg)=>`<div><div class="row between sm"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${l}</span><span class="mut" style="white-space:nowrap"><b class="num" style="color:var(--ink);font-size:15px">${nf(v)}</b> de ${nf(tg)} g</span></div><div class="bar" style="height:6px;margin-top:5px"><i style="width:${Math.min(100,v/tg*100)}%;background:var(${col})"></i></div></div>`;
  const bd=isT&&B.ok?bodyDue(B.view,B.photos,B.every,bodySnooze(),today()):null;
  const sc=isT?schedule():null,ck=sc?sc.cook.filter(c=>c.k<=k).length:0,nb=sc?sc.buy.filter(b=>b.w<=k).length:0;
  return `${topbar()}
  ${BUSCA?buscaNote():S.example?`<div class="note"><span>Estes são dados de exemplo. Nada foi salvo.</span><button class="btn sm" data-a="fresh">Começar do zero</button></div>`:!S.profile?.t?`<div class="note"><span>As metas ainda são as padrão (2.000 kcal).</span><button class="btn sm" data-a="go" data-v="ajustes" data-o="metas">Calcular as minhas</button></div>`:''}
  ${bd&&bd.late?`<div class="note"><span><b>Hora de um novo registro de medidas e fotos.</b> ${bd.days==null?'Você ainda não fez nenhum registro.':`O último foi há ${bd.days} dias.`}</span><span class="row wrap"><button class="btn sm" data-a="corpo">Registrar agora</button><button class="btn sm ghost" data-a="bsnz">Lembrar em 3 dias</button></span></div>`:''}
  <div class="datebar"><button class="ico" data-a="date" data-k="${addDays(k,-1)}" aria-label="Dia anterior">‹</button><b>${isT?'Hoje, '+pkey(k).toLocaleDateString('pt-BR',{day:'numeric',month:'long'}):longDate(k)}</b><button class="ico" data-a="date" data-k="${addDays(k,1)}" aria-label="Próximo dia">›</button></div>
  ${isT?prepCard():''}
  <section class="card hero4"><div class="row" style="gap:18px">${kring(t.kcal,g.kcal)}<div class="grow" style="display:flex;flex-direction:column;gap:11px;min-width:0">${ml('Proteína','--pro',t.p,g.p)}${ml('Carboidrato','--car',t.c,g.c)}${ml('Gordura','--fat',t.f,g.f)}</div></div>
    <p class="sm">${msg}</p>
    <button class="row between sm herok" data-a="tg" data-k="num" aria-expanded="${!!OPEN.num}"><span class="mut"><b class="num" style="color:var(--ink)">${nf(t.kcal)}</b> de ${nf(g.kcal)} kcal</span><span>${OPEN.num?'ocultar':'fibra e sódio'}</span></button>
    ${OPEN.num?`<div class="row wrap sm mut" style="gap:16px"><span>Fibra <b class="num" style="color:var(--ink)">${nf(t.fib)}</b> / ${g.fib} g</span><span>Sódio <b class="num" style="color:var(--ink)">${nf(t.na)}</b> / 2.000 mg</span></div>`:''}</section>
  ${ck||nb?`<div class="row wrap todo">${ck?`<button class="tag car" data-a="go" data-v="cozinha">Cozinhar hoje · ${ck} ${ck>1?'receitas':'receita'} ›</button>`:''}${nb?`<button class="tag ok" data-a="genshop">Mercado hoje · ${nb} ${nb>1?'itens':'item'} ›</button>`:''}</div>`:''}
  ${meals}
  <div class="row todo"><button class="btn sm ghost" data-a="meals">Editar refeições</button></div>
  <section class="card"><div class="row between"><h2>Água</h2><span class="num mut">${nf(d.water/1000,2)} de ${nf(g.water/1000,1)} L</span></div><div class="cups">${Array.from({length:cups},(_,i)=>`<i class="${d.water>=(i+1)*250?'on':''}"></i>`).join('')}</div><div class="row"><button class="btn sm" data-a="water" data-n="250">+ 1 copo</button>${d.water?`<button class="btn sm ghost" data-a="water" data-n="-250">Tirar</button>`:''}</div></section>`}

/* O plano cobre 7 dias a partir da data de início; sem data (ou com ela no passado), a partir de hoje. */
const planStart=()=>{const x=S.kit.plano&&S.kit.plano.start;return /^\d{4}-\d{2}-\d{2}$/.test(x||'')?x:null};
const planWeeks=()=>Math.min(52,Math.max(1,Math.round(+(S.kit.plano&&S.kit.plano.weeks)||8)));
const planEnd=()=>planStart()?addDays(planStart(),7*planWeeks()-1):null;
const WKS=[8,12,16,24];
const P0=()=>{const x=planStart(),t=today();return x&&x>t?x:t};
function planStats(){let np=0,sk=0,nd=0;const ds=[];for(let i=0;i<7;i++){const k=addDays(P0(),i),d=peek(k);np+=d.plan.length;if(d.plan.length)ds.push(k);const tot=totals(k,'plan').kcal+totals(k).kcal;if(tot){sk+=tot;nd++}}return {np,ds,avg:nd?sk/nd:0}}
function vSemana(){const t0=P0(),g=T(),sc=schedule(),ps=planStats();
  const hist=Array.from({length:7},(_,i)=>peek(addDays(t0,i-7)).entries.length).some(Boolean);
  const step=(n,on,done,t,sub,btn)=>`<div class="step ${on?'on':''} ${done?'ok':''}"><b>${done?'✓':n}</b><span class="nm">${t}<small>${sub}</small></span>${on?btn:''}</div>`;
  const top=ps.ds.length<2?`<section class="card"><h2>Seu plano em 3 passos</h2>
    ${step(1,!ps.np,!!ps.np,'Planeje um dia','Escolha o que comer em cada refeição.',`<button class="btn sm" data-a="plan" data-k="${t0}">${t0>today()?'Planejar o 1º dia':'Planejar hoje'}</button>`)}
    ${step(2,ps.ds.length===1,false,'Repita nos outros dias','Copie o dia pronto para o resto da semana.',`<button class="btn sm" data-a="copyday" data-k="${ps.ds[0]}">Repetir</button>`)}
    ${step(3,false,false,'Gere a lista de compras','O Manga calcula o que cozinhar e o que comprar.','')}
    ${!ps.np?`<div class="row wrap" style="border-top:1px solid var(--bd);padding-top:12px"><button class="btn sm ghost" data-a="plimport">Importar um plano</button>${hist?`<button class="btn sm ghost" data-a="lastweek">Repetir a semana passada</button>`:''}</div>`:''}</section>`
   :`<section class="card"><div><div class="num" style="font:600 24px var(--disp)">${nf(ps.avg)} kcal por dia</div><div class="mut sm">${ps.np} itens planejados em ${ps.ds.length} dias · sua meta é ${nf(g.kcal)}</div>${planInfo()}</div>
    ${sc.cook.length||sc.buy.length?`<div class="row wrap todo">${sc.cook.length?`<button class="tag car" data-a="go" data-v="cozinha">Cozinhar ${dl(sc.cook[0].k)} · ${sc.cook.length} ${sc.cook.length>1?'receitas':'receita'} ›</button>`:''}${sc.buy.length?`<button class="tag ok" data-a="genshop">Mercado ${dl(sc.buy[0].w)} · ${sc.buy.length} ${sc.buy.length>1?'itens':'item'} ›</button>`:''}</div>`:''}
    <div class="row wrap"><button class="btn sm" data-a="genshop" ${sc.buy.length?'':'disabled'}>Montar lista de compras</button><button class="btn sm ghost" data-a="plmore">Exportar ou importar</button><button class="btn sm ghost" data-a="plstart">${S.kit.plano&&S.kit.plano.sem?'Início e duração':'Definir início e duração'}</button></div></section>`;
  const days=Array.from({length:7},(_,i)=>{const k=addDays(t0,i),d=peek(k),tot=totals(k,'plan').kcal+totals(k).kcal;
    const rows=MEALS.map(([id,,short])=>{const es=d.entries.filter(e=>mOf(e)===id),pl=d.plan.filter(e=>mOf(e)===id);if(!es.length&&!pl.length)return '';
      const kc=[...es,...pl].reduce((a,e)=>a+e.kcal,0);return `<button class="pm" data-a="pl" data-k="${k}" data-meal="${id}"><span class="ml">${esc(short)}</span><span class="its">${[...es.map(e=>'✓ '+esc(shortName(e.name))),...pl.map(e=>esc(shortName(e.name)))].join(' · ')}</span><span class="num xs mut">${nf(kc)}</span></button>`}).join('');
    return `<section class="card dayc"><div class="row between"><h3 style="font-size:18px;font-weight:600">${relDate(k)}</h3><span class="num sm mut">${tot?nf(tot)+' kcal':'livre'}</span></div>${rows}
    <div class="row wrap" style="padding-top:6px"><button class="btn sm ghost" data-a="plan" data-k="${k}">+ Adicionar</button>${d.plan.length?`<button class="btn sm ghost" data-a="copyday" data-k="${k}">Repetir em outros dias</button>`:''}</div></section>`}).join('');
  return `${topbar('Plano')}<p class="mut">Você monta uma semana e ela se repete pelo tempo do plano. O Manga diz o que cozinhar e comprar.</p>${prepCard()}${planOver()}${top}${days}`}
/* ---------- preparação: do dia em que o plano é marcado até a data de início ---------- */
const shortDay=k=>pkey(k).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
/* Preparar é comprar e cozinhar. Dos alimentos soltos do plano, entram em "cozinhar" os que a TACO descreve já prontos. */
const COOKED=/cozid|grelhad|assad|refogad|frit|ensopad/i;
function prepCook(st){const m=Object.create(null);for(let i=0;i<7;i++)peek(addDays(st,i)).plan.forEach(e=>{if(!e.rid&&e.fn&&e.g&&COOKED.test(e.fn))m[e.fn]=(m[e.fn]||0)+e.g});return Object.entries(m).sort((x,y)=>y[1]-x[1])}
function prep(){const st=planStart(),t=today();if(!st||st<=t)return null;const sc=schedule(),rt=RT(),items=S.shop.items||[],loose=prepCook(st),nc=sc.cook.length+loose.length;
  const cd=sc.cook.length?sc.cook[0].k:slot(addDays(st,-1),rt.cook),done=!!(S.kit.plano&&S.kit.plano.cooked);
  const steps=[['Compras',sc.buy.length?`${sc.buy.length} ${sc.buy.length>1?'itens':'item'} para ${BUYN.find(x=>x[0]===sc.days)[1]} · mercado ${dl(sc.buy[0].w)}`:'Nada para comprar.',sc.buy.length===0||(items.length>0&&items.every(i=>i.done)),'genshop','Ver lista'],
   ['Cozinha',nc?`${nc} ${nc>1?'preparos':'preparo'} · cozinhar ${dl(cd)}`:'Nada para cozinhar antes.',sc.cook.length===0&&(!loose.length||done),'prepcook','Ver o que cozinhar']];
  return {st,days:dayDiff(t,st),steps,loose,cook:sc.cook,cd,done}}
function prepCard(){const p=prep();if(!p)return '';const nx=p.steps.findIndex(x=>!x[2]);
  return `<section class="card"><div><p class="xs mut eyebrow">Preparação</p><h2>Seu plano começa ${dl(p.st)}</h2><p class="mut sm">${p.days===1?'Falta 1 dia':`Faltam ${p.days} dias`}${nx<0?' · tudo pronto para começar':' · antes, compras e cozinha'}</p></div>
  ${p.steps.map((x,i)=>`<div class="step on ${x[2]?'ok':''}"><b>${x[2]?'✓':i+1}</b><span class="nm">${x[0]}<small>${x[1]}</small></span><button class="btn sm ${i===nx?'':'ghost'}" data-a="${x[3]}">${x[4]}</button></div>`).join('')}
  <button class="link" data-a="plstart" style="align-self:flex-start">Mudar a data de início</button></section>`}
function openPrepCook(){const p=prep();if(!p)return;SH={t:'prepcook'};
  openSheet(`${shHead('O que cozinhar')}<div class="sh-b"><p class="mut sm">Para os 7 dias do plano, cozinhando ${dl(p.cd)}.</p>
  ${p.cook.length?`<div>${p.cook.map(c=>`<div class="it"><span class="nm">${esc(c.r.name)}<small>${c.batches>1?c.batches+' receitas':'1 receita'} · ${nf(c.eat,1)} porções para o plano</small></span></div>`).join('')}</div><button class="btn sm ghost" data-a="go" data-v="cozinha" style="align-self:flex-start">Abrir a Cozinha</button>`:''}
  ${p.loose.length?`<div>${p.loose.map(([n,g])=>`<div class="it"><span class="nm">${esc(n)}</span><span class="kc">${g>=1000?nf(g/1000,2)+' kg':nf(g)+' g'}</span></div>`).join('')}</div><p class="xs mut">Quantidade do alimento já pronto, como na TACO: é quanto precisa sair da panela para a semana.</p>`:''}
  ${!p.cook.length&&!p.loose.length?'<p>Este plano não tem nada para cozinhar antes.</p>':''}</div>
  ${p.loose.length?`<button class="btn ${p.done?'ghost':''}" data-a="prepdone">${p.done?'Desmarcar: ainda falta cozinhar':'Marcar como pronto'}</button>`:''}`,true)}
function openStart(){SH={t:'pstart',d:P0(),weeks:WKS.includes(planWeeks())?planWeeks():8};drawStart()}
function drawStart(){const t=today(),has=!!(S.kit.plano&&S.kit.plano.sem);openSheet(`${shHead('Início e duração')}<p class="mut sm">${has?'Ao mudar a data, o plano inteiro acompanha.':'A semana que você montou passa a se repetir pelo tempo escolhido.'} Até o início, o Manga mostra o que comprar e o que cozinhar.</p>
  <label class="f">Começa em<input class="inp" type="date" id="ps-d" min="${t}" value="${SH.d}"></label>
  <div><div class="f">Por quanto tempo?</div><div class="chips" style="margin-top:6px">${WKS.map(w=>`<button class="chip ${SH.weeks===w?'on':''}" data-a="psw" data-w="${w}">${w} semanas</button>`).join('')}</div></div>
  <p class="mut sm">Termina ${shortDay(addDays(SH.d,7*SH.weeks-1))}.</p><button class="btn" data-a="plstartok">Salvar</button>`)}
/* A semana visível (7 dias a partir do início ou de hoje) vira a semana-modelo, por dia da semana. */
function semFromWindow(){const sem={};for(let i=0;i<7;i++){const k=addDays(P0(),i),pl=peek(k).plan;if(pl.length)sem[pkey(k).getDay()]=pl.map(e=>{const c=clone(e);delete c.id;return c})}return sem}
/* Tira dos dias de hoje em diante o que veio do plano; devolve os documentos mexidos. */
function planWipe(){const ids=[],t=today();Object.keys(S.days).forEach(k=>{const d=S.days[k];if(k>=t&&(d.plan.length||d.pm)){d.plan=[];delete d.pm;ids.push('d-'+k)}});return ids}
/* Define o plano: início, duração e semana-modelo. Os dias futuros voltam a seguir o modelo. */
function planSet(start,weeks,sem){const ids=planWipe();S.kit.plano={id:uid(),start,weeks,sem};save('kitchen',...ids)}
function planInfo(){const p=S.kit.plano,st=planStart();if(!p||!p.sem||!st)return '';const t=today(),end=planEnd();if(t>end)return '';
  return `<div class="mut sm">${st>t?`${planWeeks()} semanas · de ${shortDate(st)} a ${shortDate(end)}`:`Semana ${Math.floor(dayDiff(st,t)/7)+1} de ${planWeeks()} · até ${shortDate(end)}`}</div>`}
function planOver(){const p=S.kit.plano;if(!p||!p.sem||!planStart()||today()<=planEnd())return '';
  return `<div class="note"><span>Seu plano de ${planWeeks()} semanas terminou em ${shortDate(planEnd())}.</span><button class="btn sm" data-a="plrenew">Renovar por 8 semanas</button></div>`}
const PLAN_TEMPLATE=()=>({app:'manga',tipo:'plano',versao:1,leia:'Modelo de plano do Manga. Cada dia tem wd (0 = domingo ... 6 = sábado) e as refeições (cafe, almoco, lanche, jantar ou o código de uma refeição sua). Cada item: taco (número do alimento na tabela TACO) com gramas, ou nome com kcal, proteina, carbo e gordura. O app recalcula os valores dos itens com número TACO. Até 7 dias, que se repetem pelo número de semanas (semanas).',
  semanas:8,
  dias:[{dia:'segunda',wd:1,refeicoes:{cafe:[{nome:'Pão, trigo, francês',taco:53,gramas:50,porcao:'1 unidade'},{nome:'Ovo, de galinha, inteiro, cozido/10minutos',taco:488,gramas:90,porcao:'2 unidades'}],almoco:[{nome:'Arroz, integral, cozido',taco:1,gramas:150,porcao:'150 g'}],jantar:[{nome:'Prato do restaurante',porcao:'1 prato',kcal:650,proteina:40,carbo:70,gordura:20,fibra:8,sodio_mg:900}]}},
   {dia:'terça',wd:2,refeicoes:{cafe:[{nome:'Mamão, Papaia, cru',taco:226,gramas:310,porcao:'1 unidade'}]}}],receitas:[]});
/* plano: copiar um dia, exportar, importar */
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
function planOut(){const dias=[],rids=new Set();
  for(let i=0;i<7;i++){const k=addDays(P0(),i),pl=peek(k).plan;if(!pl.length)continue;const ref=Object.create(null);
    MEALS.forEach(([id])=>{const x=pl.filter(e=>mOf(e)===id);if(x.length)ref[id]=x.map(e=>{if(e.rid)rids.add(e.rid);return {nome:e.name,taco:e.taco||null,receita:e.rid||null,porcoes:e.pn||null,gramas:e.g||0,porcao:e.por,kcal:e.kcal,proteina:e.p,carbo:e.c,gordura:e.f,fibra:e.fib,sodio_mg:e.na}})});
    dias.push({dia:WDF[pkey(k).getDay()],wd:pkey(k).getDay(),refeicoes:ref})}
  return {app:'manga',tipo:'plano',versao:1,criado:new Date().toISOString(),semanas:planWeeks(),dias,receitas:(S.kit.recipes||[]).filter(r=>rids.has(r.id)).map(r=>({id:r.id,nome:r.name,rende:r.y,ingredientes:r.ing}))}}
function planText(){const sc=schedule();let o='Plano Manga\n';
  for(let i=0;i<7;i++){const k=addDays(today(),i),pl=peek(k).plan;if(!pl.length)continue;const ld=longDate(k);o+=`\n${ld[0].toUpperCase()+ld.slice(1)} · ${nf(totals(k,'plan').kcal)} kcal\n`;
    MEALS.forEach(([id,name])=>{const x=pl.filter(e=>mOf(e)===id);if(x.length)o+=`${name}: ${x.map(e=>`${e.name} (${e.por})`).join('; ')}\n`})}
  if(sc.cook.length)o+='\nCozinhar\n'+sc.cook.map(c=>`- ${dl(c.k)}: ${c.r.name}, ${c.r.y*c.batches} porções`).join('\n')+'\n';
  if(sc.buy.length)o+='\nComprar\n'+sc.buy.map(b=>{const f=findFood(b.n);return `- ${dl(b.w)}: ${buyName(b.n)}${f?', '+qtyTxt(f,b.g):''}`}).join('\n')+'\n';
  return o}
/* Lê um arquivo de plano. Nada do arquivo é usado sem conferência: alimento da TACO e receita têm os valores recalculados aqui; texto é cortado; número é convertido. */
function planIn(obj,start){if(!obj||obj.app!=='manga'||obj.tipo!=='plano'||!Array.isArray(obj.dias))return null;
  const out0=[],src=Object.create(null),recs=(Array.isArray(obj.receitas)?obj.receitas:[]).slice(0,50).map(r=>{if(!r||!r.nome)return null;const all=(Array.isArray(r.ingredientes)?r.ingredientes:[]).filter(x=>Array.isArray(x)&&num(x[1])>0),ing=all.filter(x=>Object.hasOwn(FM,x[0])).slice(0,40).map(x=>[x[0],num(x[1])]);
    all.filter(x=>!Object.hasOwn(FM,x[0])).forEach(x=>out0.push(`ingrediente “${String(x[0]).slice(0,50)}” da receita “${String(r.nome).slice(0,40)}”`));if(!ing.length)out0.push(`receita “${String(r.nome).slice(0,50)}” (sem ingredientes conhecidos)`);
    if(!ing.length)return null;const o={id:/^u-[a-z0-9-]{1,30}$/.test(String(r.id))?String(r.id):'u-'+uid(),name:String(r.nome).slice(0,80),y:Math.min(100,Math.max(1,Math.round(num(r.rende))||1)),ing,custom:1};if(r.id!=null)src[String(r.id)]=o;return o}).filter(Boolean);
  const R=id=>src[id]||recById(id),days={};let n=0;
  obj.dias.slice(0,7).forEach(dd=>{if(!dd||typeof dd.refeicoes!=='object'||!dd.refeicoes)return;const wd=Math.round(num(dd.wd));if(!(wd>=0&&wd<=6))return;let k=start&&start>today()?start:today();while(pkey(k).getDay()!==wd)k=addDays(k,1);const out=[];
    Object.keys(dd.refeicoes).slice(0,12).forEach(key=>{const id=MEALS.some(m=>m[0]===key)?key:MEALS[MEALS.length-1][0];(Array.isArray(dd.refeicoes[key])?dd.refeicoes[key]:[]).slice(0,20).forEach(x=>{if(!x)return;let e=null;const g=Math.min(5000,num(x.gramas)),por=String(x.porcao||'').slice(0,60),r=x.receita&&R(String(x.receita));
      if(r){const it=recItem(r),pn=Math.min(20,Math.max(.25,num(x.porcoes)||1));e=mkEntry(it,pn*it.m[0][1],id,por||`${nf(pn,2)} porção`)}
      else if(Object.hasOwn(FID,x.taco)&&g>0)e=mkEntry(FID[x.taco],g,id,por)
      else if(x.nome)e={id:uid(),meal:id,name:String(x.nome).slice(0,80),por:por||'1 porção',g:Math.round(g),kcal:r1(num(x.kcal)),p:r1(num(x.proteina)),c:r1(num(x.carbo)),f:r1(num(x.gordura)),fib:r1(num(x.fibra)),na:Math.round(num(x.sodio_mg))};
      if(e){out.push(e);n++}else out0.push(x.receita?`item da receita “${String(x.receita).slice(0,40)}”, que não veio no arquivo`:`item sem nome nem alimento da tabela`)})});
    if(out.length)days[k]=(days[k]||[]).concat(out)});
  return n?{days,recs,n,out:out0}:null}
function pickPlanFile(){const i=document.createElement('input');i.type='file';i.accept='application/json,.json';
  i.onchange=async()=>{const f=i.files[0];if(!f)return;if(f.size>1e6)return toast('Arquivo grande demais para ser um plano.');let p=null,obj=null;try{obj=JSON.parse(await f.text());p=planIn(obj,today())}catch(e){}
    if(!p)return toast('Este arquivo não é um plano do Manga.');SH={t:'imp',p,obj,start:today(),weeks:Math.min(52,Math.max(1,Math.round(+obj.semanas)||8))};drawImp()};i.click()}
function drawImp(){const p=SH.p,ks=Object.keys(p.days).sort(),old=ks.reduce((a,k)=>a+peek(k).plan.length,0);
  const t=today(),mon=(()=>{let k=addDays(t,1);while(pkey(k).getDay()!==1)k=addDays(k,1);return k})(),ch=(k,l)=>`<button class="chip ${SH.start===k?'on':''}" data-a="impd" data-k="${k}">${l}</button>`;
  openSheet(`${shHead('Importar plano')}<p>${p.n} ${p.n>1?'itens':'item'} em ${ks.length} ${ks.length>1?'dias':'dia'}.</p>
  <label class="f">Quando o plano começa?<input class="inp" type="date" id="imp-d" min="${t}" value="${SH.start}"></label><div class="chips">${ch(t,'Hoje')}${ch(addDays(t,1),'Amanhã')}${mon!==addDays(t,1)?ch(mon,'Próxima segunda'):''}</div>
  <p class="mut sm">${SH.start>t?`Começa ${shortDay(SH.start)}. Até lá, o Manga mostra o que comprar e o que cozinhar.`:'Vale a partir de hoje.'}</p>${p.recs.length?`<p class="mut sm">Traz ${p.recs.length} ${p.recs.length>1?'receitas':'receita'} junto.</p>`:''}${p.out&&p.out.length?`<div class="note"><span><b>${p.out.length} ${p.out.length>1?'coisas ficaram':'coisa ficou'} de fora:</b> ${esc([...new Set(p.out)].slice(0,6).join('; '))}${new Set(p.out).size>6?'…':''}. Confira o arquivo antes de importar.</span></div>`:''}
  <div><div class="f">Por quanto tempo?</div><div class="chips" style="margin-top:6px">${WKS.map(w=>`<button class="chip ${SH.weeks===w?'on':''}" data-a="impw" data-w="${w}">${w} semanas</button>`).join('')}</div></div>
  <p class="mut sm">A semana do arquivo se repete até ${shortDay(addDays(SH.start,7*SH.weeks-1))}.${S.kit.plano&&S.kit.plano.sem||planStats().np?' Substitui o plano atual.':''}</p><button class="btn" data-a="impok">Importar</button><button class="btn ghost" data-a="close">Cancelar</button>`)}
function openCopy(k){SH={t:'copy',k,to:Array.from({length:7},(_,i)=>addDays(P0(),i)).filter(x=>x!==k)};drawCopy()}
function drawCopy(){const all=Array.from({length:7},(_,i)=>addDays(P0(),i)).filter(x=>x!==SH.k),n=SH.to.length;
  openSheet(`${shHead('Repetir o dia')}<p class="mut sm">Copia o plano de ${relDate(SH.k).toLowerCase()} para os dias marcados. O que já estiver planejado neles é substituído.</p><div>${all.map(x=>{const on=SH.to.includes(x);return `<button class="ck ${on?'done':''}" data-a="cdtog" data-k="${x}" role="checkbox" aria-checked="${on}"><i>${on?'✓':''}</i><span class="nm" style="text-decoration:none;color:var(--ink)">${relDate(x)}${peek(x).plan.length?`<small class="mut" style="display:block">já tem ${peek(x).plan.length} ${peek(x).plan.length>1?'itens':'item'}</small>`:''}</span></button>`}).join('')}</div>
  <button class="btn" data-a="cdok" ${n?'':'disabled'}>Copiar para ${n} ${n===1?'dia':'dias'}</button>`)}
function drawPlanMore(){SH={t:'plmore'};const has=planStats().np>0;
  openSheet(`${shHead('Plano')}<p class="mut sm">O arquivo guarda a semana do plano, por dia da semana, e a duração. Serve para guardar um plano, trocar de aparelho, enviar a alguém ou receber um plano pronto. Ao importar, você escolhe a data de início.</p>
  <button class="btn" data-a="plexport" ${has?'':'disabled'}>Exportar arquivo</button><button class="btn ghost" data-a="pltext" ${has?'':'disabled'}>Copiar como texto</button><button class="btn ghost" data-a="plimport">Importar arquivo</button><button class="link" data-a="pltemplate" style="align-self:center;padding:8px">Baixar um arquivo de modelo</button>${has&&S.kit.plano&&S.kit.plano.sem?`<button class="btn ghost" data-a="plresem">Usar esta semana nas próximas</button><p class="xs mut">Mudanças feitas num dia valem só para aquele dia. Este botão faz a semana que está na tela valer até o fim do plano.</p>`:''}${has?`<button class="link" data-a="plclear" style="align-self:center;padding:8px">Limpar o plano</button>`:''}`)}

/* cozinha */
const stockOf=rid=>(S.kit.stock||[]).filter(s=>s.rid===rid).reduce((a,s)=>a+s.left,0);
/* rotina: em que dias da semana você cozinha e vai ao mercado (0 = domingo) */
const RT=()=>Object.assign({cook:[0],shop:[6]},S.kit.rt||{});
const WDF=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const dl=k=>k<=today()?'hoje':k===addDays(today(),1)?'amanhã':`${WDF[pkey(k).getDay()]}, dia ${pkey(k).getDate()}`;
const slot=(k,days)=>{for(let x=k;x>=today();x=addDays(x,-1))if(days.includes(pkey(x).getDay()))return x;return today()};
/* Do plano de refeições (o que comer) sai: quando, o que e quanto cozinhar; quando, o que e quanto comprar.
   Cada receita é marcada para o último dia de cozinha antes de ser comida; cada ingrediente, para a última ida ao mercado antes de ser usado. Porção comida 4 dias ou mais depois de pronta vai para o freezer. */
/* Período coberto por uma ida ao mercado, em dias (7, 14 ou 28). A cozinha segue semanal. */
const BUYN=[[7,'1 semana'],[14,'2 semanas'],[28,'4 semanas']];
const buyN=()=>{const n=+(S.kit.rt&&S.kit.rt.buy);return BUYN.some(x=>x[0]===n)?n:7};
function schedule(){const rt=RT(),have=Object.create(null),lots=[],loose=[],p0=P0(),N=buyN();
  (S.kit.stock||[]).forEach(x=>have[x.rid]=(have[x.rid]||0)+x.left);
  for(let k=today(),end=addDays(p0,N-1);k<=end;k=addDays(k,1)){(peek(k).plan||[]).forEach(e=>{
    if(!e.rid){if(e.fn&&e.g)loose.push({n:e.fn,g:e.g,k});return}
    const r=recById(e.rid);if(!r)return;let need=e.pn||1;
    const h=Math.min(have[e.rid]||0,need);have[e.rid]=(have[e.rid]||0)-h;need-=h;
    while(need>1e-6){let lot=lots.find(l=>l.r===r&&l.left>1e-6);
      if(!lot){lot={r,k:slot(k,rt.cook),left:r.y,eat:0,frz:0};lots.push(lot)}
      const u=Math.min(lot.left,need);lot.left-=u;need-=u;lot.eat+=u;if(dayDiff(lot.k,k)>=4)lot.frz+=u}})}
  const m=Object.create(null);lots.forEach(l=>{const id=l.k+'|'+l.r.id,x=m[id]||(m[id]={k:l.k,r:l.r,batches:0,eat:0,frz:0,left:0});x.batches++;x.eat+=l.eat;x.frz+=l.frz;x.left+=l.left});
  const all=Object.values(m).sort((a,b)=>a.k<b.k?-1:a.k>b.k?1:0),buy=Object.create(null),wkEnd=addDays(p0,6);
  /* Uma ida ao mercado cobre o período inteiro: cai no dia de mercado anterior à primeira necessidade. */
  const first=[...all.map(c=>c.k),...loose.map(l=>l.k)].sort()[0],w=first?slot(first,rt.shop):today();
  const add=(n,g)=>{(buy[n]||(buy[n]={n,g:0,w})).g+=g};
  all.forEach(c=>c.r.ing.forEach(([n,g])=>add(n,g*c.batches)));loose.forEach(l=>add(l.n,l.g));
  const cook=all.filter(c=>c.k<=wkEnd);
  return {cook,days:N,buy:Object.values(buy).sort((a,b)=>a.w<b.w?-1:a.w>b.w?1:0)}}
const toCook=()=>schedule().cook;
/* avisos: o app grava uma agenda dos próximos 7 dias; a função de notificações lê esse documento para saber o que avisar */
const AVN=[['meal','Hora de cada refeição','o que e quanto comer, no horário'],['day','Resumo da manhã','mercado, cozinha e porções do dia'],['thaw','Descongelar','na noite anterior à refeição'],['exp','Validade','porção na geladeira perto dos 4 dias'],['log','Faltou registrar','à noite, se houver refeição sem registro'],['plan','Planejar a semana','na véspera do dia de mercado']];
const AV=()=>Object.assign({meal:true,day:true,thaw:true,exp:true,log:true,plan:true},RT().av||{});
function agenda(){syncMeals();const sc=schedule(),rt=RT(),days={},gel=Object.create(null),t=today();
  (S.kit.stock||[]).forEach(x=>{if(x.loc!=='frz')gel[x.rid]=(gel[x.rid]||0)+x.left});
  for(let i=0;i<7;i++){const k=addDays(t,i),d=peek(k),o={comer:{},cozinhar:[],comprar:0,descongelar_na_vespera:[]};
    MEALS.forEach(([id,name])=>{const ps=d.plan.filter(e=>mOf(e)===id);if(ps.length)o.comer[name]=ps.map(e=>`${e.name}: ${e.por}, ${Math.round(e.kcal)} kcal`)});
    d.plan.forEach(e=>{if(!e.rid)return;const n=e.pn||1,h=Math.min(gel[e.rid]||0,n);gel[e.rid]=(gel[e.rid]||0)-h;if(n-h>1e-6&&(S.kit.stock||[]).some(x=>x.rid===e.rid&&x.loc==='frz'&&x.left>0)&&!o.descongelar_na_vespera.includes(e.name))o.descongelar_na_vespera.push(e.name)});
    sc.cook.filter(c=>c.k===k||(i===0&&c.k<k)).forEach(c=>o.cozinhar.push(`${c.r.name}: ${c.batches} receita(s), ${c.r.y*c.batches} porções`));
    o.comprar=sc.buy.filter(b=>b.w===k||(i===0&&b.w<k)).length;days[k]=o}
  return {avisos_ligados:AV(),refeicoes:MEALS.map(m=>({nome:m[1],hora:m[3]})),dias_de_cozinha:rt.cook.map(i=>WDF[i]),dias_de_mercado:rt.shop.map(i=>WDF[i]),fuso:Intl.DateTimeFormat().resolvedOptions().timeZone||'',
    porcoes_na_geladeira:(S.kit.stock||[]).filter(x=>x.left>0&&x.loc!=='frz').map(x=>({nome:x.name,porcoes:x.left,consumir_ate:addDays(x.made,4)})),dias:days,atualizado:new Date().toISOString()}}
const rtChips=t=>`<div class="chips wd">${WD.map((w,i)=>`<button class="chip ${RT()[t].includes(i)?'on':''}" data-a="rt" data-t="${t}" data-i="${i}" aria-pressed="${RT()[t].includes(i)}">${w}</button>`).join('')}</div>`;
const buyName=n=>n.replace(/,?\s+(cozid[oa]s?|grelhad[oa]s?|assad[oa]s?|refogad[oa]s?|frit[oa]s?|torrad[oa]s?|crua?s?)(?=,|$)/gi,'').trim();
function qtyTxt(f,g){const u=f.m.find(m=>m[0]==='unidade');
  if(u){const n=Math.ceil(g/u[1]-1e-9);return `${n} un (${nf(g)} g)`}
  return g>=1000?`${nf(g/1000,2)} kg`:`${nf(Math.ceil(g))} g`}
function genShopItems(){return schedule().buy.map(b=>{const f=findFood(b.n);if(!f)return null;return {id:uid(),name:buyName(b.n),qty:qtyTxt(f,b.g),cat:f.cat||'o',done:false,src:'plano',when:b.w}}).filter(Boolean)}
const shelf=s=>{const lim=s.loc==='frz'?90:4,left=lim-dayDiff(s.made,today());return left<0?['passou do prazo sugerido','pro']:left<=1?[left===0?'consumir hoje':'consumir até amanhã','car']:[`bom por mais ${left} dias`,'ok']};
const fold=(key,label,body)=>`<button class="fold" data-a="tg" data-k="${key}" aria-expanded="${!!OPEN[key]}"><span>${label}</span><span class="mut" aria-hidden="true">${OPEN[key]?'−':'+'}</span></button>${OPEN[key]?body():''}`;
function vCozinha(){const cook=toCook(),st=(S.kit.stock||[]).filter(s=>s.left>0),rt=RT();
  return `${topbar('Cozinha')}
  <section class="card"><h2>Para cozinhar</h2>${cook.length?cook.map(c=>`<div class="it" style="border-top:1px solid var(--bd)"><span class="nm"><span class="tag ${c.k<=today()?'car':'ok'}">${dl(c.k)}</span> ${esc(c.r.name)}<small>${c.r.y*c.batches} ${c.r.y*c.batches>1?'porções':'porção'}${c.batches>1?` (${c.batches} receitas)`:''}${c.frz?` · ${nf(c.frz,1)} para o freezer`:''}</small>${OPEN.ing?`<small>${c.r.ing.map(([n,g])=>`${esc(buyName(n))} ${nf(g*c.batches)} g`).join(' · ')}</small>`:''}</span><button class="btn sm" data-a="cook" data-id="${esc(c.r.id)}" data-n="${c.batches}">Cozinhei</button></div>`).join('')+`<button class="link" data-a="tg" data-k="ing" style="align-self:flex-start">${OPEN.ing?'Ocultar ingredientes':'Ver ingredientes'}</button>`:`<p class="mut sm">Nada para cozinhar agora. Aparece aqui o que o seu plano pedir.</p>`}</section>
  <section class="card"><h2>Porções prontas</h2>${st.length?st.map(s=>{const [tx,cl]=shelf(s);return `<div class="it" style="border-top:1px solid var(--bd);flex-wrap:wrap"><span class="nm">${esc(s.name)}<small>${s.left} ${s.left>1?'porções':'porção'} · ${s.loc==='frz'?'freezer':'geladeira'} · <span class="tag ${cl}">${tx}</span></small></span><button class="btn sm" data-a="eat" data-id="${esc(s.id)}">Comer</button>${OPEN.stk?`<div class="row" style="width:100%"><button class="btn sm ghost" data-a="loc" data-id="${esc(s.id)}">Mover para ${s.loc==='frz'?'a geladeira':'o freezer'}</button><button class="btn sm ghost" data-a="dec" data-id="${esc(s.id)}">Tirar 1 porção</button></div>`:''}</div>`}).join('')+`<button class="link" data-a="tg" data-k="stk" style="align-self:flex-start">${OPEN.stk?'Pronto':'Ajustar porções'}</button>`:`<p class="mut sm">Ao marcar “Cozinhei”, as porções aparecem aqui com o prazo (4 dias na geladeira, 3 meses no freezer).</p>`}</section>
  <section class="card">${fold('recs',`Receitas (${recipes().length})`,()=>recipes().map(r=>{const it=recItem(r),n=nut(it,it.m[0][1]);return `<div class="it" style="border-top:1px solid var(--bd)"><span class="nm">${esc(r.name)}<small>rende ${r.y} ${r.y>1?'porções':'porção'} · ${nf(n.kcal)} kcal cada</small></span>${r.custom?`<button class="link" data-a="delrec" data-id="${esc(r.id)}">Excluir</button>`:''}<button class="btn sm ghost" data-a="cook" data-id="${esc(r.id)}" data-n="1">Cozinhei</button></div>`}).join('')+`<button class="btn sm ghost" data-a="newrec" style="align-self:flex-start">Nova receita</button>`)}</section>
  ${(S.kit.products||[]).length?`<section class="card">${fold('prods',`Meus produtos (${S.kit.products.length})`,()=>`<p class="mut sm">Lidos pelo código de barras ou cadastrados pelo rótulo. Aparecem na busca.</p>`+S.kit.products.map(p=>`<div class="it" style="border-top:1px solid var(--bd)"><span class="nm">${esc(p.name)}<small>${nf(p.k)} kcal por 100${p.ean?' · código '+esc(p.ean):''}</small></span><button class="link" data-a="delprod" data-id="${esc(p.id)}">Excluir</button></div>`).join(''))}</section>`:''}
  <button class="link" data-a="go" data-v="ajustes" data-o="ckd" style="align-self:flex-start">Dias de cozinhar: ${rt.cook.slice().sort().map(i=>WD[i]).join(', ')} · mudar</button>`}

/* compras */
/* Ida ao mercado: o que o Real reservou (só leitura) e, com a ida concluída, o campo opcional "Quanto custou?". O valor
   fica no próprio documento `shop`, no campo `spent` de um item comprado da ida (docs.js); o Real lê e sugere no lançamento. */
function tripBox(w,sub){const rs=reservedFor(S.real,sub),sp=tripSpent(sub),dn=tripDone(sub),real=atalhos(PASTAS).find(a=>a.id==='real');
  const res=rs?`<p class="sm mut trip-r"><span class="tag real">Real</span><span>Reservado para esta ida: <b class="num">${brl(rs.v)}</b>${rs.launched?' · compra já lançada no Real':''}</span>${real?`<a class="link" href="${esc(real.href)}">Abrir o Real</a>`:''}</p>`:'';
  if(!dn)return res+(sp!=null?`<p class="sm mut">Valor já informado para esta ida: <b class="num">${brl(sp)}</b></p>`:'');
  if(sp!=null&&S.tripEdit!==w)return res+`<section class="card trip"><div class="row between"><div><div class="sm mut">Ida concluída · custou</div><div class="num big">${brl(sp)}</div></div><button class="btn sm ghost" data-a="tripedit" data-w="${w}">Alterar</button></div>${rs&&rs.launched?'':'<p class="xs mut">O Real sugere esse valor quando você lançar a compra.</p>'}</section>`;
  return res+`<form class="card trip" data-f="tripspent" data-w="${w}"><label class="f" for="ts-${w}">Ida concluída. Quanto custou? (opcional)</label><div class="row"><input class="inp grow num" id="ts-${w}" inputmode="decimal" autocomplete="off" placeholder="R$ 0,00" value="${sp!=null?esc(sp.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})):''}"><button class="btn" type="submit">Guardar</button></div><p class="xs mut">${sp!=null?'Apague o valor e guarde para tirar. ':''}Fica guardado na lista; o Real sugere esse valor quando você lançar a compra.</p></form>`}
function vCompras(){const its=S.shop.items||[],done=its.filter(i=>i.done).length,rt=RT();
  const ws=[...new Set(its.map(i=>tripKey(i,today())))].sort((a,b)=>!a?1:!b?-1:a<b?-1:1);
  const groups=ws.map(w=>{const sub=its.filter(i=>tripKey(i,today())===w);
    return `<h2 class="j" style="font-size:18px;font-weight:600;margin-top:6px">${w?'Comprar '+dl(w):'Outros itens'}<span class="mut sm" style="font-family:var(--ui);font-weight:400"> · ${sub.length} ${sub.length>1?'itens':'item'}</span></h2>`+(w?tripBox(w,sub):'')+Object.keys(CAT).map(c=>{const g=sub.filter(i=>i.cat===c).sort((a,b)=>a.done-b.done);return g.length?`<section class="card" style="gap:0;padding:10px 16px"><h3 style="font-size:16px;font-weight:600;padding:6px 0">${CAT[c]}</h3>${g.map(i=>`<button class="ck ${i.done?'done':''}" data-a="ck" data-id="${esc(i.id)}" role="checkbox" aria-checked="${i.done}"><i>${i.done?'✓':''}</i><span class="nm">${esc(i.name)}</span><span class="num mut sm">${esc(i.qty||'')}</span></button>`).join('')}</section>`:''}).join('')}).join('');
  return `${topbar('Compras')}
  <section class="card">${its.length?`<div class="row between"><div class="num" style="font:600 22px var(--disp)">${done} de ${its.length} no carrinho</div><div class="bar grow" style="max-width:120px"><i style="width:${done/its.length*100}%;background:var(--ok)"></i></div></div>`:`<p class="mut sm">Lista vazia. Puxe do plano ou inclua itens à mão.</p>`}
  <div><div class="sm mut">Comprar para</div><div class="chips" style="margin-top:6px;flex-wrap:wrap;overflow:visible">${BUYN.map(x=>`<button class="chip ${buyN()===x[0]?'on':''}" data-a="buyn" data-n="${x[0]}">${x[1]}</button>`).join('')}</div></div>
  <div class="row wrap"><button class="btn sm" data-a="genshop">Puxar do plano</button>${done?`<button class="btn sm ghost" data-a="clearshop">Tirar os ${done} comprados</button>`:''}</div>
  <form class="row" data-f="shopadd"><input class="inp grow" id="shop-new" placeholder="Adicionar item à mão" autocomplete="off" aria-label="Novo item da lista"><button class="btn ghost" type="submit">Incluir</button></form></section>
  ${groups}
  <button class="link" data-a="go" data-v="ajustes" data-o="shd" style="align-self:flex-start">Dias de mercado: ${rt.shop.slice().sort().map(i=>WD[i]).join(', ')} · mudar</button>`}

/* você: metas e progresso */
function calc(p){const bmr=10*p.w+6.25*p.h-5*p.age+(p.sex==='m'?5:-161),base=p.tdee||bmr*p.act,floor=p.sex==='m'?1500:1200;
  let kcal=base+p.goal;const floored=kcal<floor;kcal=Math.round(Math.max(floor,kcal)/10)*10;
  const P=Math.round((p.goal<0?2:p.goal>0?1.8:1.6)*p.w),Fg=Math.round(kcal*.27/9),C=Math.max(0,Math.round((kcal-P*4-Fg*9)/4));
  return {kcal,p:P,c:C,f:Fg,fib:Math.round(kcal*14/1000),water:Math.round(p.w*35/250)*250,base:Math.round(base),floored}}
function trendMap(){const ks=Object.keys(S.weights).sort(),m={};let tr=null;ks.forEach(k=>{tr=tr==null?S.weights[k]:tr+.2*(S.weights[k]-tr);m[k]=tr});return {ks,m}}
function tdeeEst(){const {ks,m}=trendMap(),end=today(),start=addDays(end,-27),w=ks.filter(k=>k>=start);let sum=0,n=0;
  for(let i=0;i<28;i++){const t=totals(addDays(end,-i)).kcal;if(t>=600){sum+=t;n++}}
  if(n<10||w.length<3||dayDiff(w[0],w.at(-1))<10)return {n,wn:w.length};
  const d=dayDiff(w[0],w.at(-1));return {tdee:Math.round((sum/n-(m[w.at(-1)]-m[w[0]])*7700/d)/50)*50,n}}
function weightChart(){const {ks,m}=trendMap(),end=today(),start=addDays(end,-44),pts=ks.filter(k=>k>=start);
  if(!pts.length)return `<p class="mut sm">Registre o peso algumas vezes por semana. A linha de tendência suaviza as oscilações do dia a dia.</p>`;
  const W=340,H=150,L=38,R=14,Tp=12,B=22,vals=pts.flatMap(k=>[S.weights[k],m[k]]),lo=Math.floor(Math.min(...vals)-.3),hi=Math.ceil(Math.max(...vals)+.3);
  const x=k=>L+(W-L-R)*dayDiff(start,k)/44,y=v=>Tp+(H-Tp-B)*(hi-v)/(hi-lo||1);
  const line=pts.map((k,i)=>`${i?'L':'M'}${x(k).toFixed(1)} ${y(m[k]).toFixed(1)}`).join(''),last=pts.at(-1);
  const grid=[];for(let v=lo;v<=hi;v+=Math.max(1,Math.round((hi-lo)/3)))grid.push(v);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Peso dos últimos 45 dias com linha de tendência">${grid.map(v=>`<path d="M${L} ${y(v)}H${W-R}" stroke="var(--bd)"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end">${v}</text>`).join('')}
  <path d="${line}L${x(last)} ${H-B}L${x(pts[0])} ${H-B}Z" fill="var(--fat-s)" opacity=".6"/>${pts.map(k=>`<circle cx="${x(k)}" cy="${y(S.weights[k])}" r="2.5" fill="var(--mut)" opacity=".6"/>`).join('')}
  <path d="${line}" fill="none" stroke="var(--fat)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(last)}" cy="${y(m[last])}" r="5" fill="var(--fat)" stroke="var(--sf)" stroke-width="2"/>
  <text x="${L}" y="${H-5}">${pkey(start).toLocaleDateString('pt-BR',{day:'numeric',month:'short'})}</text><text x="${W-R}" y="${H-5}" text-anchor="end">hoje</text></svg>`}
/* progresso: relatório do período, peso, metas */
function report(n){const ks=Array.from({length:n},(_,i)=>addDays(today(),i-n+1)),lg=ks.filter(k=>peek(k).entries.length),sum={kcal:0,p:0,fib:0};let nk=0;
  lg.forEach(k=>{const t=totals(k);if(t.kcal>=600){nk++;sum.kcal+=t.kcal;sum.p+=t.p;sum.fib+=t.fib}});
  const e=nk||1;return {ks,n:lg.length,nk,kcal:sum.kcal/e,p:sum.p/e,fib:sum.fib/e}}
function dayBars(ks){const g=T(),n=ks.length,vs=ks.map(k=>totals(k).kcal),mx=Math.max(g.kcal*1.15,...vs),W=340,H=140,B=22,Tp=16,gap=n>7?3:14,bw=(W-gap*(n+1))/n;
  const y=v=>Tp+(H-Tp-B)*(1-v/mx);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Calorias por dia nos últimos ${n} dias, com a linha da meta"><path d="M0 ${y(g.kcal)}H${W}" stroke="var(--mut)" stroke-dasharray="4 4"/><text x="${W}" y="${y(g.kcal)-4}" text-anchor="end">meta ${nf(g.kcal)}</text>
  ${ks.map((k,i)=>{const xx=gap+i*(bw+gap),v=vs[i];return `${v?`<rect x="${xx.toFixed(1)}" y="${y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(H-B-y(v)).toFixed(1)}" rx="${n>7?2:6}" fill="var(--manga)"><title>${longDate(k)}: ${nf(v)} kcal</title></rect>`:`<rect x="${xx.toFixed(1)}" y="${H-B-3}" width="${bw.toFixed(1)}" height="3" rx="1.5" fill="var(--sf2)"/>`}${n<=7?`<text x="${(xx+bw/2).toFixed(1)}" y="${H-6}" text-anchor="middle">${WD[pkey(k).getDay()]}</text>`:''}`}).join('')}
  ${n>7?`<text x="0" y="${H-6}">${pkey(ks[0]).toLocaleDateString('pt-BR',{day:'numeric',month:'short'})}</text><text x="${W}" y="${H-6}" text-anchor="end">hoje</text>`:''}</svg>`}
function reportCSV(n){const r=report(n),f=(v,d=0)=>String(Math.round(v*10**d)/10**d).replace('.',',');
  return '﻿data;kcal;proteina_g;carboidrato_g;gordura_g;fibra_g;sodio_mg;peso_kg\n'+r.ks.filter(k=>peek(k).entries.length||S.weights[k]).map(k=>{const t=totals(k);return [k,f(t.kcal),f(t.p,1),f(t.c,1),f(t.f,1),f(t.fib,1),f(t.na),S.weights[k]?f(S.weights[k],1):''].join(';')}).join('\n')+'\n'}
function vVoce(){const p=Object.assign({sex:'f',age:30,h:165,w:65,act:1.375,goal:0},S.profile||{}),g=T(),{ks,m}=trendMap(),N=S.per||7,r=report(N);
  const last=ks.at(-1),ago=ks.filter(k=>k>=addDays(today(),-14))[0];
  const o=(v,l,cur)=>`<option value="${v}" ${String(cur)===String(v)?'selected':''}>${l}</option>`;
  const dk=r.kcal-g.kcal,verd=!r.n?'Sem registros neste período.':!r.nk?'Ainda não há um dia completo registrado para tirar a média.':Math.abs(dk)<=g.kcal*.1?'Na média, você ficou dentro da meta de calorias.':dk<0?`Na média, ${nf(-dk)} kcal abaixo da meta.`:`Na média, ${nf(dk)} kcal acima da meta.`;
  return `${topbar('Progresso')}
  <div class="chips" role="tablist" aria-label="Período">${[7,30].map(x=>`<button class="chip ${N===x?'on':''}" data-a="per" data-n="${x}">${x} dias</button>`).join('')}</div>
  <section class="card"><div class="prev p3"><div><b>${r.n}<span class="mut sm"> de ${N}</span></b><span>dias registrados</span></div><div><b>${r.nk?nf(r.kcal):'–'}</b><span>kcal por dia</span></div><div><b>${r.nk?nf(r.p):'–'}<span class="mut sm"> g</span></b><span>proteína por dia</span></div></div>
  <p class="sm">${verd}</p>${dayBars(r.ks)}</section>
  ${corpoCard(last,ago,m)}`}

function vAjustes(){const p=Object.assign({sex:'f',age:30,h:165,w:65,act:1.375,goal:0},S.profile||{}),g=T(),N=S.per||7,rt=RT(),th=themeGet();
  const o=(v,l,cur)=>`<option value="${v}" ${String(cur)===String(v)?'selected':''}>${l}</option>`;
  return `<header class="top"><div class="row" style="gap:10px"><button class="ico" data-a="go" data-v="${S.prev||'hoje'}" aria-label="Voltar">${IC.back}</button><h1 class="h1">Ajustes</h1></div></header>
  <section class="card"><div class="row" style="gap:12px"><div class="ava">${IC.user}</div><div class="grow"><b style="font:600 17px var(--disp);overflow-wrap:anywhere">${esc(ME||'Sua conta')}</b><div class="sm mut">${S.sync==='conta'?'Dados salvos na sua conta':'Dados neste aparelho; sobem quando houver conexão'}</div></div></div></section>
  <section class="card"><h2>Aparência</h2><div class="seg">${[['auto','Automático'],['light','Claro'],['dark','Escuro']].map(([v,l])=>`<button class="${th===v?'on':''}" data-a="theme" data-v="${v}" aria-pressed="${th===v}">${l}</button>`).join('')}</div></section>
  <section class="card">${fold('metas',`Metas: ${nf(g.kcal)} kcal por dia`,()=>{const est=tdeeEst(),cm=calc(p),man=!!S.profile?.t&&(p.manual||g.kcal!==cm.kcal||g.p!==cm.p||g.c!==cm.c||g.f!==cm.f),mv=k=>man?g[k]:'';return `<form data-f="goals" style="display:flex;flex-direction:column;gap:10px">
   <div class="grid2"><label class="f">Sexo<select class="inp" id="g-sex">${o('f','Feminino',p.sex)}${o('m','Masculino',p.sex)}</select></label><label class="f">Idade<input class="inp" id="g-age" inputmode="numeric" value="${p.age}"></label>
   <label class="f">Altura (cm)<input class="inp" id="g-h" inputmode="numeric" value="${p.h}"></label><label class="f">Peso (kg)<input class="inp" id="g-w" inputmode="decimal" value="${p.w}"></label></div>
   <label class="f">Rotina<select class="inp" id="g-act">${o(1.2,'Pouco movimento',p.act)}${o(1.375,'Exercício leve, 1 a 3 vezes por semana',p.act)}${o(1.55,'Exercício 3 a 5 vezes por semana',p.act)}${o(1.725,'Exercício intenso quase todo dia',p.act)}</select></label>
   <label class="f">Objetivo<select class="inp" id="g-goal">${o(-500,'Perder cerca de 0,5 kg por semana',p.goal)}${o(-250,'Perder cerca de 0,25 kg por semana',p.goal)}${o(0,'Manter o peso',p.goal)}${o(250,'Ganhar cerca de 0,25 kg por semana',p.goal)}</select></label>
   <div id="g-out"></div>
   <div style="border-top:1px solid var(--bd);padding-top:10px;display:flex;flex-direction:column;gap:8px"><div><b style="font:600 16px var(--disp)">Metas definidas à mão</b><p class="xs mut">Se quem te acompanha passou outros números, preencha os quatro: eles valem no lugar do cálculo. Em branco, vale o cálculo acima.</p></div>
   <div class="grid4"><label class="f">kcal<input class="inp" id="mt-k" inputmode="numeric" value="${mv('kcal')}"></label><label class="f">Prot. g<input class="inp" id="mt-p" inputmode="numeric" value="${mv('p')}"></label><label class="f">Carbo g<input class="inp" id="mt-c" inputmode="numeric" value="${mv('c')}"></label><label class="f">Gord. g<input class="inp" id="mt-f" inputmode="numeric" value="${mv('f')}"></label></div>${man?`<button class="link" type="button" data-a="mtclr" style="align-self:flex-start">Limpar e usar o cálculo</button>`:''}</div>
   <button class="btn" type="submit">Salvar metas</button></form>
   <p class="xs mut">Estimativas pela fórmula de Mifflin-St Jeor. Não substituem a orientação de nutricionista ou médico, principalmente com alguma condição de saúde.</p>
   ${est.tdee?`<div style="border-top:1px solid var(--bd);padding-top:10px"><p class="sm">Pelos seus registros e pelo peso, seu gasto real é de cerca de <b class="num">${nf(est.tdee)} kcal</b> por dia (${est.n} dias de registro).</p><button class="btn sm ghost" data-a="usetdee" data-n="${est.tdee}" style="margin-top:8px">Usar como base das metas</button></div>`:`<p class="xs mut">Com 10 dias de registro e 3 pesagens em 4 semanas, o app passa a estimar seu gasto real. Até aqui: ${est.n} dias e ${est.wn||0} pesagens.</p>`}`})}</section>
  <section class="card"><button class="fold" data-a="meals"><span>Refeições e horários</span><span class="mut" aria-hidden="true">›</span></button></section>
  <section class="card">${fold('ckd',`Dias de cozinhar: ${rt.cook.slice().sort().map(i=>WD[i]).join(', ')}`,()=>`<p class="mut sm">O plano marca cada receita para o último dia de cozinha antes de ela ser comida.</p>${rtChips('cook')}`)}</section>
  <section class="card">${fold('shd',`Dias de mercado: ${rt.shop.slice().sort().map(i=>WD[i]).join(', ')}`,()=>`<p class="mut sm">Cada ingrediente entra na última ida ao mercado antes de ser usado.</p>${rtChips('shop')}`)}</section>
  <section class="card">${fold('avs','Avisos',()=>`<p class="mut sm">Escolha o que quer receber. Os avisos começam a chegar quando os horários das refeições forem definidos.</p><div>${AVN.map(([id,t,sub])=>`<button class="ck ${AV()[id]?'done':''}" data-a="av" data-id="${id}" role="switch" aria-checked="${AV()[id]}"><i>${AV()[id]?'✓':''}</i><span class="nm" style="text-decoration:none;color:var(--ink)">${t}<small style="display:block" class="mut">${sub}</small></span></button>`).join('')}</div>`)}</section>
  <section class="card">${fold('dados','Meus dados',()=>`<p class="sm mut">${S.sync==='conta'?'Salvos na sua conta, em área privada: só você lê, em qualquer aparelho.':'Guardados neste aparelho; sobem para a conta quando houver conexão.'} O código de barras lido é consultado no Open Food Facts. Descrições e fotos de refeição vão para o Claude só para identificar os alimentos.</p>
   <div class="row wrap"><button class="btn sm ghost" data-a="repcsv">Baixar relatório (${N} dias)</button><button class="btn sm ghost" data-a="backup">Baixar cópia de tudo</button></div>
   <div class="row wrap"><button class="btn sm ghost" data-a="wipe">Apagar todos os meus dados</button></div>`)}</section>
  ${(()=>{const sib=atalhos(PASTAS);return sib.length?`<section class="card" style="gap:0"><h2>Apps irmãos</h2><p class="mut sm" style="padding:4px 0 8px">Mesma conta, neste mesmo endereço.</p>${sib.map(a=>`<a class="it sib" href="${esc(a.href)}"><span class="nm">${esc(a.nome)}<small>${esc(a.sobre)}</small></span><span class="mut" aria-hidden="true">›</span></a>`).join('')}</section>`:''})()}
  <button class="btn ghost" data-a="logout">Sair da conta</button>`}

function readGoals(){return {sex:$('#g-sex').value,age:num($('#g-age').value),h:num($('#g-h').value),w:num($('#g-w').value),act:num($('#g-act').value),goal:num($('#g-goal').value),tdee:S.profile?.tdee||null}}
function goalsOut(){const el=$('#g-out');if(!el)return;const p=readGoals();if(!(p.age>10&&p.h>100&&p.w>30)){el.innerHTML='<p class="sm mut">Preencha idade, altura e peso.</p>';return}const c=calc(p);
  el.innerHTML=`<div class="prev"><div><b>${nf(c.kcal)}</b><span>kcal</span></div><div><b>${c.p}</b><span>proteína g</span></div><div><b>${c.c}</b><span>carbo g</span></div><div><b>${c.f}</b><span>gordura g</span></div></div><p class="xs mut" style="margin-top:8px">Gasto de base: ${nf(c.base)} kcal${p.tdee?' (estimado pelos seus registros)':''} · fibra ${c.fib} g · água ${nf(c.water/1000,1)} L${c.floored?' · a meta foi mantida no mínimo seguro':''}</p>`}

/* ---------- desenho geral ---------- */
const VIEWS={hoje:vHoje,semana:vSemana,cozinha:vCozinha,compras:vCompras,voce:vVoce,ajustes:vAjustes};
/* Nome de tela vem do endereço (#...), que qualquer link ou favorito pode trazer. Só vale o que é chave PRÓPRIA do mapa:
   "constructor", "__proto__", "valueOf" e "toString" existem em todo objeto e não são telas (antes, #constructor desenhava
   "[object Object]"). A mesma conferência vale para os outros mapas lidos com chave de fora (ACT, FM, FID). */
const isView=v=>typeof v==='string'&&Object.hasOwn(VIEWS,v);
/** A tela que o endereço pede, ou 'hoje'. Endereço que não é tela é trocado por #hoje, sem criar passo no histórico. */
function hashView(){const h=location.hash.slice(1);if(isView(h))return h;if(h){try{history.replaceState(null,'','#hoje')}catch(e){}}return 'hoje'}
function render(){syncMeals();const v=isView(S.view)?VIEWS[S.view]:vHoje;$('#scroll').innerHTML=(v===vHoje?'':buscaNote())+v(); // em Hoje o aviso fica abaixo da faixa
  $('#nav').innerHTML=`<div class="tabs">${[['hoje','Hoje'],['semana','Plano'],['cozinha','Cozinha'],['compras','Compras'],['voce','Progresso']].map(([v,l])=>`<button data-a="go" data-v="${v}" class="${S.view===v?'on':''}" ${S.view===v?'aria-current="page"':''}>${IC[v]}<span>${l}</span></button>`).join('')}</div><button class="fab" data-a="add" aria-label="Registrar refeição"><span>${IC.plus}</span></button>`;
  if(S.view==='ajustes')goalsOut()}
function go(v){if(v==='ajustes'&&S.view!=='ajustes')S.prev=S.view;S.view=isView(v)?v:'hoje';if(S.view==='compras')loadReal();if(location.hash.slice(1)!==S.view)try{history.replaceState(null,'','#'+S.view)}catch(e){location.hash=S.view}render();$('#scroll').scrollTop=0;window.scrollTo(0,0)}
let tt;function toast(m,ms){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,ms||Math.max(2600,m.length*60))}

/* ---------- folhas ---------- */
let SH=null;
function openSheet(html,full){const s=$('#sheet');s.innerHTML=`<div class="sh ${full?'full':''}" role="dialog" aria-modal="true">${html}</div>`;s.hidden=false}
function closeSheet(){$('#sheet').hidden=true;$('#sheet').innerHTML='';SH=null;irAoReal?.(false);irAoReal=null;render()}
const shHead=t=>`<div class="row between"><h2 class="j" style="font-size:22px;font-weight:600">${t}</h2><button class="ico" data-a="close" aria-label="Fechar">${IC.x}</button></div>`;

function openEdit(id){const e=day(S.date).entries.find(x=>x.id===id);if(!e)return;SH={t:'edit',id,base:clone(e),meal:mOf(e)};drawEdit()}
function drawEdit(){const A=SH,b=A.base,q=b.g||b.pn||1;
  openSheet(`${shHead('Editar item')}<div class="sh-b"><div><h3 style="font-size:20px;font-weight:600">${esc(b.name)}</h3><p class="sm mut">${esc(b.por)}</p></div>
  <div><div class="sm mut">${b.g?'Quantidade (g)':'Quantidade (porções)'}</div><div class="row" style="margin-top:6px"><button class="plus" data-a="edq" data-d="-1" aria-label="Menos">−</button><input class="inp num" id="ed-g" inputmode="decimal" value="${nf(A.q??q,2)}" style="text-align:center;font-size:22px" aria-label="Quantidade"><button class="plus" data-a="edq" data-d="1" aria-label="Mais">+</button></div></div>
  <div class="prev" id="ed-pv"></div>
  <div><div class="sm mut">Refeição</div><div class="chips" style="margin-top:6px">${MEALS.map(([id,,sh])=>`<button class="chip ${A.meal===id?'on':''}" data-a="edmeal" data-meal="${id}">${esc(sh)}</button>`).join('')}</div></div></div>
  <button class="btn" data-a="edsave">Salvar</button><button class="btn ghost" data-a="eddel" style="color:var(--pro)">Excluir do dia</button>`);edPv()}
function edPv(){const A=SH,b=A.base,q=b.g||b.pn||1,el=$('#ed-pv'),inp=$('#ed-g');if(!el||!inp)return;const v=num(inp.value),k=v>0?v/q:0;A.q=v;el.innerHTML=`<div><b>${nf(b.kcal*k)}</b><span>kcal</span></div><div><b>${nf(b.p*k,1)}</b><span>proteína</span></div><div><b>${nf(b.c*k,1)}</b><span>carbo</span></div><div><b>${nf(b.f*k,1)}</b><span>gordura</span></div>`}
function openPl(k,meal){SH={t:'pl',k,meal};drawPl()}
function drawPl(){const A=SH,d=peek(A.k),es=d.entries.filter(e=>mOf(e)===A.meal),pl=d.plan.filter(e=>mOf(e)===A.meal),can=A.k<=today();
  openSheet(`${shHead(`${esc(mealName(A.meal))} · ${relDate(A.k)}`)}<div class="sh-b"><div class="res">${es.map(e=>`<div class="it"><span class="nm">${esc(e.name)}<small>comido · ${esc(e.por)}</small></span><span class="kc">${nf(e.kcal)}</span></div>`).join('')}${pl.map(e=>`<div class="it"><span class="nm">${esc(e.name)}<small>${esc(e.por)} · ${nf(e.kcal)} kcal</small></span>${can?`<button class="btn sm ghost" data-a="ate" data-k="${A.k}" data-id="${esc(e.id)}">Comi</button>`:''}<button class="ico" style="background:var(--sf2)" data-a="plrm" data-id="${esc(e.id)}" aria-label="Tirar ${esc(e.name)} do plano">${IC.x}</button></div>`).join('')}${!es.length&&!pl.length?'<p class="emp" style="border:0">Nada planejado nesta refeição.</p>':''}</div>${pl.length?'<p class="xs mut">Tirar um item vale só para este dia.</p>':''}</div><button class="btn" data-a="plan" data-k="${A.k}" data-meal="${A.meal}">+ Adicionar</button>`)}

/* registrar / planejar */
function openAdd(meal,mode,k){leaveExample();SH={t:'add',mode:mode||'log',date:k||(mode==='plan'?today():S.date),meal:meal||mealNow(),tab:'buscar',pick:null,ai:{},n:0};drawAdd()}
function drawAdd(){const A=SH,plan=A.mode==='plan';
  const tabs=[['buscar','Buscar'],...(plan?[]:[['codigo','Código'],['texto','Texto'],['foto','Foto'],['rapido','Rápido']])];
  openSheet(`${shHead(plan?`Planejar · ${relDate(A.date)}`:`Registrar${A.date!==today()?' · '+relDate(A.date):''}`)}
  ${plan?'':(()=>{const es=peek(A.date).entries.filter(e=>mOf(e)===A.meal),k=es.reduce((a,e)=>a+e.kcal,0);return `<div class="row" style="gap:12px"><div><b style="font:600 17px var(--disp)">${es.length?`${es.length} ${es.length>1?'itens':'item'} nesta refeição`:'Nada nesta refeição ainda'}</b><div class="sm mut">${es.length?nf(k)+' kcal · ':''}${esc(mealName(A.meal))}</div></div></div>`})()}
  <div class="chips" role="tablist" aria-label="Refeição">${MEALS.map(([id,,s])=>`<button class="chip ${A.meal===id?'on':''}" data-a="smeal" data-meal="${id}">${esc(s)}</button>`).join('')}</div>
  ${tabs.length>1?`<div class="seg" role="tablist" aria-label="Como registrar">${tabs.map(([id,l])=>`<button class="${A.tab===id?'on':''}" data-a="stab" data-tab="${id}">${l}</button>`).join('')}</div>`:''}
  <div class="sh-b" id="sh-b"></div>
  <button class="btn ghost" data-a="close">${A.n?`Concluir (${A.n} ${A.n>1?'itens':'item'})`:'Fechar'}</button>`,true);drawAddBody()}
function drawAddBody(){const A=SH,b=$('#sh-b');
  if(A.pick){const it=A.pick,units=U(it);if(A.unit==null){A.unit=0;A.qty=units[0][1]===1?100:1}const u=units[A.unit],g=A.qty*u[1],n=nut(it,g);
    b.innerHTML=`<button class="link" data-a="unpick" style="align-self:flex-start">‹ Voltar para a busca</button><h3 style="font-size:22px;font-weight:600">${esc(it.n)}</h3>${it.id?`<p class="xs mut">TACO 4ª ed. (NEPA/Unicamp, 2011), nº ${it.id}. Por 100 g: ${nf(it.k)} kcal · proteína ${nf(it.p,1)} g · carboidrato ${nf(it.c,1)} g · gordura ${nf(it.f,1)} g · fibra ${nf(it.fb,1)} g · sódio ${nf(it.na,1)} mg.${it.tr?` Traço: ${it.tr}.`:''}${it.nd?` Sem valor publicado (conta como zero): ${it.nd}.`:''}${it.m.length?' Medidas caseiras: IBGE, POF 2008-2009.':''}</p>`:it.rid?'<p class="xs mut">Soma dos ingredientes dividida pelo rendimento.</p>':''}
    <div class="chips">${units.map((x,i)=>`<button class="chip ${i===A.unit?'on':''}" data-a="unit" data-i="${i}">${esc(x[0])}${!it.rid&&x[1]>1?` · ${nf(x[1],1)} g`:''}</button>`).join('')}</div>
    <div class="row"><button class="plus" data-a="qty" data-d="-1" aria-label="Menos">−</button><input class="inp num" id="qty" inputmode="decimal" value="${nf(A.qty,2)}" style="text-align:center;font-size:22px" aria-label="Quantidade"><button class="plus" data-a="qty" data-d="1" aria-label="Mais">+</button></div>
    <div class="prev" id="pv"></div><button class="btn" data-a="addpick">${A.mode==='plan'?'Planejar':'Adicionar'} em ${esc(mealName(A.meal))}</button>`;pv();return}
  if(A.tab==='buscar'){b.innerHTML=`<input class="inp" id="q" type="search" placeholder="Buscar alimento, receita ou produto" autocomplete="off" aria-label="Buscar" value="${esc(A.q||'')}"><div class="res" id="res"></div>`;drawRes();if(matchMedia('(pointer:fine)').matches)$('#q').focus();return}
  if(A.tab==='rapido'){b.innerHTML=`<p class="mut sm">Para quando não dá para detalhar: um nome e as calorias bastam.</p><form data-f="quick" style="display:flex;flex-direction:column;gap:10px"><label class="f">O que foi<input class="inp" id="qk-n" placeholder="Ex.: almoço no restaurante"></label><div class="grid4"><label class="f">kcal<input class="inp" id="qk-k" inputmode="numeric"></label><label class="f">Prot. g<input class="inp" id="qk-p" inputmode="decimal"></label><label class="f">Carbo g<input class="inp" id="qk-c" inputmode="decimal"></label><label class="f">Gord. g<input class="inp" id="qk-f" inputmode="decimal"></label></div><button class="btn" type="submit">Adicionar em ${mealName(A.meal)}</button></form>`;return}
  const ai=A.ai;
  if(ai.busy){b.innerHTML=`<p class="mut">${A.tab==='codigo'?'Buscando o produto…':'Identificando os alimentos…'}</p>`;return}
  if(ai.prod){const p=ai.prod;b.innerHTML=`<p class="sm mut">${p.src==='off'?'Dados do Open Food Facts, base aberta preenchida por voluntários. Confira com o rótulo antes de salvar: da próxima vez o código registra direto.':p.ean?`Não achei o código ${esc(p.ean)} no Open Food Facts. Preencha com os valores do rótulo: da próxima vez o código registra direto.`:'Preencha com os valores do rótulo.'} Valores por 100 g ou 100 ml.</p><form data-f="prod" style="display:flex;flex-direction:column;gap:10px"><label class="f">Produto<input class="inp" id="pd-n" value="${esc(p.name)}"></label><div class="grid4"><label class="f">kcal<input class="inp" id="pd-k" inputmode="decimal" value="${nf(p.k,1)}"></label><label class="f">Prot.<input class="inp" id="pd-p" inputmode="decimal" value="${nf(p.p,1)}"></label><label class="f">Carbo<input class="inp" id="pd-c" inputmode="decimal" value="${nf(p.c,1)}"></label><label class="f">Gord.<input class="inp" id="pd-f" inputmode="decimal" value="${nf(p.f,1)}"></label></div><div class="grid2"><label class="f">Fibra g<input class="inp" id="pd-fb" inputmode="decimal" value="${nf(p.fb,1)}"></label><label class="f">Sódio mg<input class="inp" id="pd-na" inputmode="numeric" value="${nf(p.na)}"></label></div><div class="grid2"><label class="f">Embalagem (g ou ml)<input class="inp" id="pd-pk" inputmode="decimal" value="${p.pk?nf(p.pk):''}"></label><label class="f">Porção (g ou ml)<input class="inp" id="pd-pg" inputmode="decimal" value="${nf(p.pg)}"></label></div><label class="f">Código de barras<input class="inp" id="pd-ean" inputmode="numeric" value="${esc(p.ean||'')}" placeholder="opcional"></label><button class="btn" type="submit">Salvar produto e escolher a porção</button><button class="btn ghost" type="button" data-a="aireset">Voltar</button></form>`;return}
  const err=ai.err?`<p class="sm" style="color:var(--pro)">${esc(ai.err)}</p>`:'';
  if(ai.items){const tot=ai.items.reduce((a,e)=>a+e.kcal,0);b.innerHTML=ai.items.length?`<p class="sm mut">O Claude identificou os alimentos e estimou as quantidades; as calorias e os nutrientes são calculados pela TACO. Tire o que não confere; a quantidade pode ser ajustada depois, tocando no item.</p><div class="res">${ai.items.map((e,i)=>`<div class="it"><span class="nm">${esc(e.name)}<small>${esc(e.por)}${e.g?` · ${e.g} g`:''} · ${e.taco?'TACO nº '+e.taco:'valores estimados, fora da TACO'}</small></span><span class="kc">${nf(e.kcal)}</span><button class="ico" style="background:var(--sf2)" data-a="aidel" data-i="${i}" aria-label="Tirar ${esc(e.name)}">${IC.x}</button></div>`).join('')}</div><button class="btn" data-a="aiadd">Adicionar ${ai.items.length} ${ai.items.length>1?'itens':'item'} · ${nf(tot)} kcal</button><button class="btn ghost" data-a="aireset">Tentar de novo</button>`:`<p>Não identifiquei comida. Tente outra descrição ou outra foto.</p><button class="btn ghost" data-a="aireset">Tentar de novo</button>`;return}
  if(A.tab==='texto'){b.innerHTML=`<p class="mut sm">Escreva como contaria para alguém. O Claude separa os alimentos e estima as quantidades; os valores saem da TACO.</p><textarea class="inp" id="ai-t" placeholder="Ex.: 2 ovos mexidos, 1 pão francês com manteiga e um café com leite" aria-label="Descrição da refeição">${esc(ai.text||'')}</textarea>${err}<button class="btn" data-a="aitext">Identificar</button>`;return}
  if(A.tab==='foto'){b.innerHTML=`<p class="mut sm">Fotografe o prato de cima, com boa luz. Se quiser, diga o que não dá para ver (óleo, molho, tamanho).</p>
  <label class="drop">${ai.url?`<img src="${ai.url}" alt="Foto escolhida">`:''}<span class="btn ghost sm">${ai.url?'Trocar foto':'Tirar ou escolher foto'}</span><input type="file" id="ai-file" accept="image/*" capture="environment" hidden></label>
  <input class="inp" id="ai-note" placeholder="Observação (opcional)" aria-label="Observação" value="${esc(ai.text||'')}">${err}<button class="btn" data-a="aiphoto" ${ai.blob?'':'disabled'}>Identificar</button>`;return}
  b.innerHTML=`<p class="mut sm">Aponte a câmera para o código de barras da embalagem. Produto já lido entra direto na escolha da quantidade; produto novo é buscado no Open Food Facts e fica guardado com o código.</p>${err}
  <button class="btn" data-a="scanlive">${IC.code} Abrir a câmera</button>
  <form class="row" data-f="ean"><input class="inp grow" id="ean-in" inputmode="numeric" placeholder="ou digite o código" aria-label="Código de barras" autocomplete="off"><button class="btn ghost" type="submit">Buscar</button></form>
  <button class="link" data-a="newprod" style="align-self:flex-start">Cadastrar um produto pelo rótulo, à mão</button>`}
function pv(){const A=SH,it=A.pick,u=U(it)[A.unit],g=A.qty*u[1],n=nut(it,g);$('#pv').innerHTML=`<div><b>${nf(n.kcal)}</b><span>kcal</span></div><div><b>${nf(n.p,1)}</b><span>proteína</span></div><div><b>${nf(n.c,1)}</b><span>carbo</span></div><div><b>${nf(n.f,1)}</b><span>gordura</span></div>`}
function recents(){const seen=Object.create(null);for(let i=0;i<30;i++)(peek(addDays(today(),-i)).entries||[]).forEach(e=>{const s=seen[e.name]||(seen[e.name]={e,c:0});s.c++});return Object.values(seen).sort((a,b)=>b.c-a.c).slice(0,8).map(x=>x.e)}
function drawRes(){const A=SH,q=norm(A.q||'').trim(),el=$('#res');if(!el)return;const cat=catalog();
  const row=(it,i)=>`<button class="it" data-a="pick" data-n="${esc(it.n)}"><span class="emo" aria-hidden="true">${emo(it.n,it.rid?'':it.id?grpOf(it):'o')}</span><span class="nm">${esc(it.n)}<small>${it.rid?'receita · 1 porção':it.prod?'meu produto · '+esc(it.m[0][0]):'TACO nº '+it.id+' · '+(it.m[0]?esc(it.m[0][0])+' · '+nf(it.m[0][1],1)+' g':'100 g')}</small></span><span class="kc">${nf(it.k*(it.m[0]?it.m[0][1]:100)/100)}<span class="mut xs"> kcal</span></span></button>`;
  if(!q){const rc=A.mode==='plan'?[]:recents(),st=A.mode==='plan'?[]:(S.kit.stock||[]).filter(s=>s.left>0);
    el.innerHTML=(st.length?`<div class="sec">Prontas</div>`+st.map(s=>`<button class="it" data-a="eat" data-id="${esc(s.id)}" data-keep="1"><span class="nm">${esc(s.name)}<small>${s.left} na ${s.loc==='frz'?'freezer':'geladeira'} · um toque registra</small></span><span class="kc">${nf(s.per.kcal)}</span></button>`).join(''):'')
    +(rc.length?`<div class="sec">Recentes · um toque repete</div>`+rc.map(e=>`<button class="it" data-a="again" data-n="${esc(e.name)}"><span class="nm">${esc(e.name)}<small>${esc(e.por)}</small></span><span class="kc">${nf(e.kcal)}</span></button>`).join(''):'')
    +`<div class="sec">${A.mode==='plan'?'Receitas':'Receitas e básicos'}</div>`+cat.filter(i=>i.rid).concat(A.mode==='plan'?[]:[3,561,410,488,53,182].map(i=>FID[i])).map(row).join('');return}
  const tk=q.split(/\s+/),hit=cat.filter(i=>{const n=norm(i.n+' '+(i.al||''));return tk.every(t=>n.includes(t))||(i.ean&&i.ean.includes(q))}).sort((a,b)=>norm(a.n).startsWith(tk[0])===norm(b.n).startsWith(tk[0])?0:norm(a.n).startsWith(tk[0])?-1:1).slice(0,40);
  el.innerHTML=hit.length?hit.map(row).join(''):`<p class="emp" style="border:0">Não achei “${esc(A.q)}” na TACO nem nos seus produtos.${A.mode==='plan'?'':' Use <b>Código de barras</b> para um produto de embalagem, <b>Descrever</b> ou <b>Rápido</b>.'}</p>`}
function commit(e){const A=SH,d=day(A.date);e.meal=A.meal;e.id=uid();(A.mode==='plan'?d.plan:d.entries).push(e);saveDay(A.date);A.n++}
function pickProd(p){SH.ai={};SH.tab='buscar';SH.pick=prodItem(p);SH.unit=null;drawAdd()}
async function shrink(file){try{const bm=await createImageBitmap(file),k=Math.min(1,1400/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(x=>r(x||file),'image/jpeg',.85))}catch(e){return file}}
const b64=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=rej;r.readAsDataURL(blob)});
/* Descrever e Foto do prato: o Claude devolve alimento da TACO + gramas; os valores nutricionais são calculados aqui, pela tabela. */
function aiItems(out){return (Array.isArray(out?.itens)?out.itens:[]).slice(0,12).map(i=>{const g=Math.round(num(i.gramas)),f=Object.hasOwn(FID,i.taco_id)?FID[i.taco_id]:null,por=String(i.porcao||'').slice(0,60)||`${g} g`;
  if(f&&g>0)return {...mkEntry(f,g,'',por),estq:1};
  const x=i.estimado;return x?{name:String(i.nome||'Item').slice(0,80),por,g,kcal:r1(num(x.kcal)),p:r1(num(x.proteina)),c:r1(num(x.carbo)),f:r1(num(x.gordura)),fib:r1(num(x.fibra)),na:Math.round(num(x.sodio_mg)),est:1}:null}).filter(Boolean)}
async function runAI(kind){const A=SH,ai=A.ai,body={alimentos:FOODS.map(f=>[f.id,f.n])};
  if(kind==='text'){ai.text=($('#ai-t')?.value||'').trim();if(!ai.text){ai.err='Escreva o que você comeu.';return drawAddBody()}body.texto=ai.text}
  else{ai.text=($('#ai-note')?.value||'').trim();if(!ai.blob)return;body.texto=ai.text;body.imagem=await b64(ai.blob)}
  ai.err='';ai.busy=true;drawAddBody();
  const {data,error}=await supabase.functions.invoke('estimar',{body});if(SH!==A)return;ai.busy=false;
  if(error){let code='';try{code=(await error.context.json()).erro}catch(e){}
    ai.err=code==='sem_chave'?'A função de estimativa ainda não tem a chave da API configurada no Supabase.':code==='limite'?'Muitas tentativas seguidas. Espere um pouco e tente de novo.':code==='recusado'?'O pedido não pôde ser atendido. Tente descrever de outro jeito.':!navigator.onLine?'Sem conexão. Use a busca ou o registro rápido.':'Não consegui identificar agora. Tente de novo ou use a busca.'}
  else ai.items=aiItems(data);
  drawAddBody()}
async function gotEAN(raw){const A=SH,ai=A.ai,e=String(raw||'').replace(/\D/g,'');if(e.length<8){ai.err='Não li um código válido. Tente de novo ou digite os números.';return drawAddBody()}
  const known=byEAN(e);if(known){toast('Produto já conhecido');return pickProd(known)}
  ai.err='';ai.busy=true;drawAddBody();let p=null;try{p=await lookupEAN(e)}catch(x){ai.busy=false;if(SH!==A)return;ai.err='Sem conexão para buscar o produto. Você pode cadastrar pelo rótulo.';ai.ean=e;return drawAddBody()}
  if(SH!==A)return;ai.busy=false;ai.prod=p?{...p,src:'off'}:{ean:e,name:'',pg:100,pk:0,k:0,p:0,c:0,f:0,fb:0,na:0};drawAddBody()}
function openCook(rid,n){const r=recById(rid);if(!r)return;leaveExample();SH={t:'cook',rid,n:Math.max(1,+n||1),loc:'gel'};drawCook()}
function drawCook(){const r=recById(SH.rid);openSheet(`${shHead('Cozinhei')}<p>${esc(r.name)}</p><div class="row between"><span class="mut">Quantas receitas</span><div class="row"><button class="plus" data-a="cookn" data-d="-1" aria-label="Menos">−</button><b class="num" style="font-size:22px;width:28px;text-align:center">${SH.n}</b><button class="plus" data-a="cookn" data-d="1" aria-label="Mais">+</button></div></div><p class="mut sm">${r.y*SH.n>1?'Entram':'Entra'} ${r.y*SH.n} ${r.y*SH.n>1?'porções':'porção'} em “Porções prontas”.</p><div class="chips"><button class="chip ${SH.loc==='gel'?'on':''}" data-a="cookloc" data-l="gel">Geladeira · 4 dias</button><button class="chip ${SH.loc==='frz'?'on':''}" data-a="cookloc" data-l="frz">Freezer · 3 meses</button></div><button class="btn" data-a="cookok">Guardar porções</button>`)}
/* refeições do dia: nome, horário, quantas quiser */
function openMeals(){SH={t:'meals',list:MEALS.map(m=>({id:m[0],name:m[1],time:m[3]}))};drawMeals()}
function drawMeals(){const L=SH.list;openSheet(`${shHead('Refeições')}<p class="mut sm">Crie quantas quiser, com o nome que fizer sentido para você. O horário é opcional: com ele o app sabe qual refeição sugerir e, mais adiante, quando avisar.</p>
  <div class="sh-b">${L.map((m,i)=>`<div class="row"><input class="inp grow" style="min-width:0" data-mn="${i}" value="${esc(m.name)}" placeholder="Nome da refeição" maxlength="30" aria-label="Nome da refeição ${i+1}"><input class="inp" type="time" data-mt="${i}" value="${esc(m.time)}" aria-label="Horário da refeição ${i+1}" style="width:138px;flex:none;padding-left:10px;padding-right:8px"><button class="ico" style="background:var(--sf2)" data-a="mdel" data-i="${i}" aria-label="Excluir a refeição ${i+1}" ${L.length>1?'':'disabled'}>${IC.x}</button></div>`).join('')}
  <button class="btn sm ghost" data-a="madd" style="align-self:flex-start">+ Nova refeição</button><p class="xs mut">Se você excluir uma refeição, o que estava nela passa a aparecer na última da lista.</p></div><button class="btn" data-a="msave">Salvar</button>`,true)}
function mealsSync(){document.querySelectorAll('[data-mn]').forEach(i=>{SH.list[+i.dataset.mn].name=i.value});document.querySelectorAll('[data-mt]').forEach(i=>{SH.list[+i.dataset.mt].time=i.value})}
/* nova receita */
function openRec(){leaveExample();SH={t:'rec',name:'',y:4,ing:[],q:''};drawRec()}
function drawRec(){const R=SH;openSheet(`${shHead('Nova receita')}<div class="sh-b"><label class="f">Nome<input class="inp" id="rc-n" value="${esc(R.name)}" placeholder="Ex.: Escondidinho de frango"></label><label class="f">Rende quantas porções<input class="inp" id="rc-y" inputmode="numeric" value="${R.y}"></label>
  <div class="sec">Ingredientes em gramas, no estado descrito (cru ou cozido)</div><div id="rc-ing">${R.ing.map((x,i)=>`<div class="row" style="padding:4px 0"><span class="grow sm">${esc(x[0])}</span><input class="inp num" data-ing="${i}" inputmode="decimal" value="${x[1]}" style="width:90px;min-height:40px;padding:8px" aria-label="Gramas de ${esc(x[0])}"><button class="ico" style="background:var(--sf2)" data-a="ingdel" data-i="${i}" aria-label="Tirar">${IC.x}</button></div>`).join('')||'<p class="mut sm">Busque abaixo e toque para incluir.</p>'}</div>
  <input class="inp" id="rc-q" type="search" placeholder="Buscar ingrediente" autocomplete="off" aria-label="Buscar ingrediente" value="${esc(R.q)}"><div class="res" id="rc-res"></div></div><button class="btn" data-a="recsave">Salvar receita</button>`,true);drawRecRes()}
function drawRecRes(){const q=norm(SH.q||'').trim(),el=$('#rc-res');if(!el)return;const base=FOODS.concat((S.kit.products||[]).map(prodItem));
  el.innerHTML=(q?base.filter(i=>q.split(/\s+/).every(t=>norm(i.n+' '+(i.al||'')).includes(t))).slice(0,20):[]).map(i=>`<button class="it" data-a="ingadd" data-n="${esc(i.n)}"><span class="nm">${esc(i.n)}</span><span class="kc mut sm">${nf(i.k)} kcal/100 g</span></button>`).join('')}
function recSync(){if(SH?.t!=='rec')return;SH.name=$('#rc-n').value;SH.y=Math.max(1,Math.round(num($('#rc-y').value))||1);document.querySelectorAll('[data-ing]').forEach(i=>{SH.ing[+i.dataset.ing][1]=num(i.value)})}

/* ---------- ações ---------- */
function eat(sid,keep){leaveExample();const s=(S.kit.stock||[]).find(x=>x.id===sid);if(!s||s.left<1)return;const k=today(),d=day(k),meal=SH?.t==='add'?SH.meal:mealNow();
  d.entries.push({id:uid(),meal,name:s.name,por:'1 porção',rid:s.rid,pn:1,...s.per});const i=d.plan.findIndex(p=>p.rid===s.rid);if(i>=0)d.plan.splice(i,1);
  s.left--;S.kit.stock=S.kit.stock.filter(x=>x.left>0);save('kitchen','d-'+k);toast(`${s.name}: registrado em ${mealName(meal)}`);if(SH?.t==='add'){SH.n++;drawAdd()}else render()}
const ACT={
 corpo:()=>openCorpo(),bprev:()=>{SH.i=Math.max(0,SH.i-1);SH.err='';drawCorpo()},bnext:()=>{SH.i=Math.min(BSTEPS.length-1,SH.i+1);drawCorpo()},bgo:d=>{SH.i=+d.i;drawCorpo()},
 bnud:d=>{const st=BSTEPS[SH.i],cur=bval(SH.a[st.key],st),from=cur??SH.last[st.key]?.v;if(from==null)return;const v=cur==null?from:Math.min(st.max,Math.max(0,from+ +d.d*st.step));SH.a[st.key]=btxt(+v.toFixed(1));drawCorpo()},
 bsame:()=>{const st=BSTEPS[SH.i];SH.a[st.key]=btxt(SH.last[st.key].v);drawCorpo()},bdrop:()=>{const k=BSTEPS[SH.i].key;URL.revokeObjectURL(SH.shots[k].url);delete SH.shots[k];drawCorpo()},
 bclose:()=>{if(SH.t!=='corpo')return closeSheet();if(!corpoTouched()||SH.sure)return corpoEnd();SH.sure=true;const A=SH;setTimeout(()=>{A.sure=false},4000);toast('Toque de novo para sair sem salvar este registro.')},
 bsave:async()=>{const A=SH,vals={};BODY_STEPS.forEach(st=>{const v=bval(A.a[st.key],st);if(v!=null)vals[st.key]=v});const shots=POSES.filter(p=>A.shots[p.key]);
   if(!Object.keys(vals).length&&!shots.length){A.err='Informe ao menos uma medida ou uma foto.';return drawCorpo()}
   A.busy=true;A.err='';drawCorpo();const date=today();
   try{for(const p of shots)await B.ph.add(A.shots[p.key].file,date,p.key)}catch(e){A.busy=false;A.err='Não foi possível guardar a foto neste aparelho.';if(SH===A)drawCorpo();return}
   const sent=Object.keys(vals).length?await bodySave(date,vals):(await bodySync(),true);fotosSync();if(SH===A)corpoEnd();toast(sent?'Registro salvo':'Sem conexão: o registro sobe para a conta quando a internet voltar.')},
 brec:d=>openBRec(d.k),bsnz:()=>{lsSet(BSN,addDays(today(),2));render()},
 bdel:async d=>{if(!d.sure){const b=$('[data-a="bdel"]');b.dataset.sure='1';b.textContent='Toque de novo para excluir';return}const r=bodyRecs().find(x=>x.date===d.k);if(!r)return closeSheet();
   try{if(r.m){bqSet(bq().filter(x=>x.date!==d.k));if(B.list.some(x=>x.date===d.k))await B.api.remove(d.k);B.list=B.list.filter(x=>x.date!==d.k);bodyApply();cacheLocal()}if(r.ph.length){S.kit.fdel=[...(S.kit.fdel||[]),...r.ph.map(x=>x.id)];save('kitchen');await B.ph.remove(r.ph.map(x=>x.id))}}catch(e){return toast('Não deu para excluir agora. Verifique a internet e tente de novo.')}
   closeSheet();toast('Registro excluído');bodySync()},
 go:d=>{if(d.o)OPEN[d.o]=true;go(d.v)},close:()=>closeSheet(),
 tg:d=>{OPEN[d.k]=!OPEN[d.k];render()},
 meals:()=>openMeals(),
 madd:()=>{mealsSync();if(SH.list.length>=12)return toast('No máximo 12 refeições.');SH.list.push({id:'m-'+uid(),name:'',time:''});drawMeals();const a=document.querySelectorAll('[data-mn]');a[a.length-1].focus()},
 mdel:d=>{mealsSync();SH.list.splice(+d.i,1);drawMeals()},
 msave:()=>{mealsSync();const l=SH.list.map(m=>{const name=m.name.trim().slice(0,30),o={id:m.id,name,time:/^\d{2}:\d{2}$/.test(m.time)?m.time:''},df=DEFMEALS.find(x=>x.id===m.id&&x.name===name);if(df&&df.short)o.short=df.short;return o}).filter(m=>m.name);
   if(!l.length)return toast('Dê nome a pelo menos uma refeição.');if(l.every(m=>m.time))l.sort((a,b)=>a.time<b.time?-1:a.time>b.time?1:0);S.kit.meals=l;syncMeals();save('kitchen');toast('Refeições salvas');closeSheet()},per:d=>{S.per=+d.n;render()},
 copyday:d=>{if(S.example)return toast(EXMSG);openCopy(d.k)},
 cdtog:d=>{const i=SH.to.indexOf(d.k);if(i<0)SH.to.push(d.k);else SH.to.splice(i,1);drawCopy()},
 cdok:()=>{const src=peek(SH.k).plan,ids=[],n=SH.to.length;SH.to.forEach(x=>{day(x).plan=src.map(e=>({...clone(e),id:uid()}));ids.push('d-'+x)});save(...ids);toast(`Plano copiado para ${n} ${n>1?'dias':'dia'}`);closeSheet()},
 plmore:()=>drawPlanMore(),plimport:()=>pickPlanFile(),
 plexport:()=>{download(`manga-plano-${today()}.json`,JSON.stringify(planOut(),null,1),'application/json');toast('Plano exportado')},
 pltext:async()=>{const t=planText();try{await navigator.clipboard.writeText(t);toast('Plano copiado como texto')}catch(e){download(`manga-plano-${today()}.txt`,t,'text/plain')}},
 plstart:()=>openStart(),prepcook:()=>openPrepCook(),prepdone:()=>{S.kit.plano.cooked=!S.kit.plano.cooked;save('kitchen');closeSheet()},psw:d=>{SH.d=$('#ps-d').value||SH.d;SH.weeks=+d.w;drawStart()},plstartok:()=>{const v=$('#ps-d').value,t=today();if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||v<t)return toast('Escolha uma data de hoje em diante.');const sem=S.kit.plano&&S.kit.plano.sem?S.kit.plano.sem:semFromWindow();if(!Object.keys(sem).length)return toast('Monte ao menos um dia do plano antes.');planSet(v,SH.weeks,sem);closeSheet();toast(v>t?'Início marcado: '+dl(v):`Plano de ${SH.weeks} semanas a partir de hoje`)},
 pltemplate:()=>download('manga-plano-modelo.json',JSON.stringify(PLAN_TEMPLATE(),null,1),'application/json'),
 impd:d=>{SH.start=d.k;SH.p=planIn(SH.obj,SH.start);drawImp()},
 impw:d=>{SH.weeks=+d.w;drawImp()},
 impok:()=>{const p=SH.p,sem={};leaveExample();if(p.recs.length){S.kit.recipes=S.kit.recipes||[];p.recs.forEach(r=>{if(!recById(r.id))S.kit.recipes.push(r)})}
   Object.entries(p.days).forEach(([k,es])=>{sem[pkey(k).getDay()]=es});planSet(SH.start,SH.weeks,sem);toast(`Plano de ${SH.weeks} semanas importado`);closeSheet();go('semana')},
 plclear:d=>{if(S.example)return toast(EXMSG);if(!d.sure){const b=$('[data-a="plclear"]');b.dataset.sure='1';b.textContent='Toque de novo para limpar';return}const ids=planWipe();delete S.kit.plano;save('kitchen',...ids);toast('Plano limpo');closeSheet()},
 plresem:()=>{planSet(P0(),planWeeks(),semFromWindow(),true);toast('Esta semana agora vale para as próximas');closeSheet()},
 plrenew:()=>{const p=S.kit.plano;planSet(today(),8,p.sem);toast('Plano renovado por 8 semanas');render()},
 lastweek:()=>{if(S.example)return toast(EXMSG);const ids=[];for(let i=0;i<7;i++){const k=addDays(today(),i),src=peek(addDays(k,-7)).entries;if(src.length){day(k).plan=src.map(e=>({...clone(e),id:uid()}));ids.push('d-'+k)}}save(...ids);toast('Semana passada copiada para o plano');render()},
 repcsv:()=>download(`manga-relatorio-${today()}.csv`,reportCSV(S.per||7),'text/csv'),
 backup:()=>download(`manga-copia-${today()}.json`,JSON.stringify({app:'manga',tipo:'copia',criado:new Date().toISOString(),profile:S.profile,days:S.days,weights:S.weights,kit:S.kit,shop:S.shop},null,1),'application/json'),
 date:d=>{S.date=d.k;render()},
 fresh:()=>{leaveExample();render()},
 add:d=>openAdd(d.meal),plan:d=>openAdd(d.meal||'cafe','plan',d.k),
 smeal:d=>{SH.meal=d.meal;drawAdd()},stab:d=>{SH.tab=d.tab;SH.pick=null;SH.ai={};drawAdd()},
 scan:()=>{openAdd();SH.tab='codigo';drawAdd();ACT.scanlive()},scanlive:async()=>{const A=SH;let e='';try{e=await scanLive()}catch(x){A.ai.err=x&&x.name==='NotAllowedError'?'A câmera não foi autorizada. Libere a câmera para este site ou digite o código.':'Não consegui abrir a câmera. Digite o código.';if(SH===A)drawAddBody();return}if(e&&SH===A)gotEAN(e)},
 buscaconta:()=>{if(USER)initRemote(USER).catch(()=>{})},
 newprod:()=>{SH.ai={prod:{ean:SH.ai.ean||'',name:'',pg:100,pk:0,k:0,p:0,c:0,f:0,fb:0,na:0}};drawAddBody()},logout:()=>sair(false),logoutgo:()=>sair(true),irreal:()=>{const f=irAoReal;irAoReal=null;closeSheet();f?.(true)},
 pick:d=>{SH.pick=catalog().find(i=>i.n===d.n);SH.unit=null;drawAddBody()},unpick:()=>{SH.pick=null;drawAddBody()},
 unit:d=>{SH.unit=+d.i;SH.qty=U(SH.pick)[SH.unit][1]===1?100:1;drawAddBody()},
 qty:d=>{const g=U(SH.pick)[SH.unit][1]===1,st=g?10:.5;SH.qty=Math.max(st,r1(SH.qty+st*d.d));$('#qty').value=nf(SH.qty,2);pv()},
 addpick:()=>{const it=SH.pick,u=U(it)[SH.unit],g=SH.qty*u[1];if(g<=0)return;commit(mkEntry(it,g,SH.meal,u[1]===1?`${Math.round(g)} g`:`${nf(SH.qty,2)} ${u[0]}`));toast(`${it.n}: ${SH.mode==='plan'?'planejado':'adicionado'}`);SH.pick=null;SH.q='';drawAdd()},
 again:d=>{const e=recents().find(x=>x.name===d.n);if(!e)return;const c=clone(e);commit(c);toast(`${e.name}: adicionado`);drawAdd()},
 eat:d=>eat(d.id,d.keep),
 ate:d=>{const k=d.k||S.date,dd=day(k),i=dd.plan.findIndex(x=>x.id===d.id);if(i<0)return;leaveExample();const e=dd.plan.splice(i,1)[0];dd.entries.push(e);const ids=['d-'+k];
   if(e.rid){const s=(S.kit.stock||[]).filter(x=>x.rid===e.rid&&x.left>0).sort((a,b)=>a.made<b.made?-1:1)[0];if(s){s.left--;S.kit.stock=S.kit.stock.filter(x=>x.left>0);ids.push('kitchen')}}
   save(...ids);toast('Registrado');SH&&SH.t==='pl'?drawPl():SH?closeSheet():render()},
 rep:d=>{leaveExample();const y=peek(addDays(S.date,-1)).entries.filter(e=>mOf(e)===d.meal);day(S.date).entries.push(...y.map(e=>({...clone(e),id:uid()})));saveDay(S.date);render()},
 edit:d=>{if(S.example){toast('Dados de exemplo. Toque em “Começar do zero” para usar de verdade.');return}openEdit(d.id)},
 edsave:()=>{const d=day(S.date),e=d.entries.find(x=>x.id===SH.id),b=SH.base,q=b.g||b.pn||1,v=num($('#ed-g').value);if(!e)return closeSheet();if(!(v>0))return toast('Informe a quantidade.');const k=v/q;
   Object.assign(e,{kcal:r1(b.kcal*k),p:r1(b.p*k),c:r1(b.c*k),f:r1(b.f*k),fib:r1((b.fib||0)*k),na:Math.round((b.na||0)*k),meal:SH.meal});
   if(k!==1){if(b.g){e.g=Math.round(v);e.por=`${Math.round(v)} g`;if(b.pn)e.pn=r1(b.pn*k)}else{e.pn=r1(v);e.por=`${nf(v,2)} ${v>1?'porções':'porção'}`}}
   saveDay(S.date);toast('Item atualizado');closeSheet()},
 edq:d=>{const st=SH.base.g?10:.5,v=Math.max(st,r1(num($('#ed-g').value)+st*d.d));$('#ed-g').value=nf(v,2);edPv()},edmeal:d=>{SH.q=num($('#ed-g').value);SH.meal=d.meal;drawEdit()},
 mtclr:()=>{['k','p','c','f'].forEach(x=>{const e=$('#mt-'+x);if(e)e.value=''});toast('Campos limpos. Toque em “Salvar metas” para valer o cálculo.')},
 theme:d=>{try{d.v==='auto'?localStorage.removeItem('manga.theme'):localStorage.setItem('manga.theme',d.v)}catch(e){}themeApply();render()},
 eddel:()=>{const d=day(S.date);d.entries=d.entries.filter(x=>x.id!==SH.id);saveDay(S.date);closeSheet()},
 pl:d=>{if(S.example){toast('Dados de exemplo. Toque em “Começar do zero” na tela Hoje.');return}openPl(d.k,d.meal)},
 plrm:d=>{const x=day(SH.k);x.plan=x.plan.filter(e=>e.id!==d.id);saveDay(SH.k);drawPl()},
 water:d=>{leaveExample();const x=day(S.date);x.water=Math.max(0,(x.water||0)+ +d.n);saveDay(S.date);render()},
 aireset:()=>{SH.ai={text:SH.ai.text};drawAddBody()},aitext:()=>runAI('text'),aiphoto:()=>runAI('photo'),aidel:d=>{SH.ai.items.splice(+d.i,1);drawAddBody()},
 aiadd:()=>{const n=SH.ai.items.length;SH.ai.items.forEach(e=>commit({...e}));SH.ai={};toast(`${n} ${n>1?'itens adicionados':'item adicionado'}`);drawAdd()},
 rt:d=>{const rt=RT(),a=rt[d.t].slice(),i=+d.i;if(a.includes(i)){if(a.length>1)a.splice(a.indexOf(i),1)}else a.push(i);S.kit.rt={...S.kit.rt,[d.t]:a};save('kitchen');render()},
 av:d=>{S.kit.rt={...S.kit.rt,av:{...S.kit.rt?.av,[d.id]:!AV()[d.id]}};save('kitchen');render()},
 cook:d=>openCook(d.id,d.n),cookn:d=>{SH.n=Math.max(1,SH.n+ +d.d);drawCook()},cookloc:d=>{SH.loc=d.l;drawCook()},
 cookok:()=>{const r=recById(SH.rid),it=recItem(r),per=nut(it,it.m[0][1]);per.g=it.m[0][1];(S.kit.stock=S.kit.stock||[]).push({id:uid(),rid:r.id,name:r.name,left:r.y*SH.n,made:today(),loc:SH.loc,per});save('kitchen');toast(`${r.y*SH.n} porções guardadas`);closeSheet()},
 loc:d=>{if(S.example)return toast('Dados de exemplo.');const s=S.kit.stock.find(x=>x.id===d.id);if(!s)return render();s.loc=s.loc==='frz'?'gel':'frz';save('kitchen');render()},
 dec:d=>{if(S.example)return toast('Dados de exemplo.');const s=S.kit.stock.find(x=>x.id===d.id);if(!s)return render();s.left--;S.kit.stock=S.kit.stock.filter(x=>x.left>0);save('kitchen');render()},
 newrec:()=>openRec(),
 ingadd:d=>{recSync();SH.ing.push([d.n,100]);SH.q='';drawRec()},ingdel:d=>{recSync();SH.ing.splice(+d.i,1);drawRec()},
 recsave:()=>{recSync();if(!SH.name.trim()||!SH.ing.length)return toast('Dê um nome e inclua ao menos um ingrediente.');(S.kit.recipes=S.kit.recipes||[]).push({id:'u-'+uid(),name:SH.name.trim().slice(0,80),y:SH.y,ing:SH.ing.filter(x=>x[1]>0),custom:1});save('kitchen');toast('Receita salva');closeSheet()},
 delrec:d=>{S.kit.recipes=S.kit.recipes.filter(r=>r.id!==d.id);save('kitchen');render()},
 delprod:d=>{S.kit.products=S.kit.products.filter(p=>p.id!==d.id);save('kitchen');render()},
 buyn:d=>{S.kit.rt={...S.kit.rt,buy:+d.n};save('kitchen');if((S.shop.items||[]).some(i=>i.src==='plano'))return ACT.genshop();render()},
 genshop:()=>{leaveExample();const gen=genShopItems(),its=S.shop.items||[];S.shop.items=its.filter(i=>i.src!=='plano'||i.done).concat(gen.filter(g=>!its.some(i=>i.done&&i.src==='plano'&&i.name===g.name&&i.when===g.when)));save('shop');toast(gen.length?`${gen.length} itens do plano para ${BUYN.find(x=>x[0]===buyN())[1]}`:'O plano não pede compras neste período');go('compras')},
 ck:d=>{const i=(S.shop.items||[]).find(x=>x.id===d.id);if(!i)return;i.done=!i.done;const w=tripKey(i,today());
   keepSpentOnBought(S.shop.items.filter(x=>tripKey(x,today())===w)); // o valor pago da ida nunca fica em item por comprar
   if(S.tripEdit===w)S.tripEdit=null;if(!S.example)save('shop');render()},
 tripedit:d=>{S.tripEdit=d.w;render();const el=document.getElementById('ts-'+d.w);if(el){el.focus();el.select()}},
 clearshop:()=>{leaveExample();S.shop.items=(S.shop.items||[]).filter(i=>!i.done);save('shop');render()},
 usetdee:d=>{const p=Object.assign({sex:'f',age:30,h:165,w:65,act:1.375,goal:0},S.profile||{});p.tdee=+d.n;p.t=calc(p);p.manual=false;p.started=true;S.profile=p;save('profile');toast('Metas recalculadas com o gasto estimado');render()},
 // Tela de entrada: descartar a cópia que espera a conta voltar (só a chave do Manga).
 waitask:()=>redrawWait(true,'#lg-wait [data-a="waitkeep"]'),waitkeep:()=>redrawWait(false,'#lg-wait [data-a="waitask"]'),
 waitdrop:()=>{if(started)return;wipeLocal();dropKeys(BODYKEYS);$('#lg-wait')?.remove();toast('Alterações descartadas deste aparelho.');$('#lg-e')?.focus()},
 wipe:d=>{if(!d.sure){const b=$('[data-a="wipe"]');b.dataset.sure='1';b.textContent='Toque de novo para apagar tudo';return}
   const ids=['profile','weights','kitchen','shop',...Object.keys(S.days).map(k=>'d-'+k)];S.profile=null;S.days={};S.weights={};S.kit={recipes:[],stock:[],products:[],...(S.kit.fdel?{fdel:S.kit.fdel}:{})};S.shop={items:[]};S.example=false;wipeLocal(); // `fdel` fica: sem a lista, foto já excluída voltaria de outro aparelho
  
   ids.forEach(i=>{WIPED.add(i);(col?dirty:touched).add(i);hora(i)});cacheLocal();if(col)flush();toast('Dados apagados');go('hoje')} // sem conexão, o pedido de apagar fica na cópia e segue quando a conta responder
};
/* Sem conta, a tela de entrada só responde ao aviso da cópia que espera: nada que registre roda sem ter onde guardar (MANGA-2). */
const FORA=new Set(['waitask','waitkeep','waitdrop']);
document.addEventListener('click',ev=>{const s=$('#sheet');if(ev.target===s)return ACT.bclose();const b=ev.target.closest('[data-a]');if(!b||b.disabled||(!started&&!FORA.has(b.dataset.a)))return;const f=Object.hasOwn(ACT,b.dataset.a)?ACT[b.dataset.a]:null;if(f)f(b.dataset)});
document.addEventListener('input',ev=>{const t=ev.target;
  if(t.id==='b-in'){const st=BSTEPS[SH.i];if(!/^\d{0,3}([.,]\d{0,2})?$/.test(t.value)){t.value=SH.a[st.key]||'';return}SH.a[st.key]=t.value;const has=bval(t.value,st)!=null;$('#b-next').textContent=has?'Próxima':'Pular';const sm=$('#b-same');if(sm)sm.hidden=has;return}
  if(t.id==='q'){SH.q=t.value;drawRes()}else if(t.id==='qty'){SH.qty=num(t.value);pv()}else if(t.id==='ed-g')edPv()
  else if(t.id==='rc-q'){SH.q=t.value;drawRecRes()}else if(t.id&&t.id.startsWith('g-'))goalsOut()});
document.addEventListener('change',async ev=>{const t=ev.target;if(t.id==='ps-d'&&SH?.t==='pstart'){if(/^\d{4}-\d{2}-\d{2}$/.test(t.value)&&t.value>=today())SH.d=t.value;return drawStart()}if(t.id==='imp-d'&&SH?.t==='imp'){const v=/^\d{4}-\d{2}-\d{2}$/.test(t.value)&&t.value>=today()?t.value:today();return ACT.impd({k:v})}if(t.dataset.bp&&SH?.t==='corpo'){const f=t.files[0];t.value='';if(!f)return;const k=t.dataset.bp;if(SH.shots[k])URL.revokeObjectURL(SH.shots[k].url);SH.shots[k]={file:f,url:URL.createObjectURL(f)};return drawCorpo()}if(t.id==='ai-file'&&t.files[0]){const A=SH;A.ai.text=$('#ai-note')?.value||'';A.ai.blob=await shrink(t.files[0]);if(A.ai.url)URL.revokeObjectURL(A.ai.url);A.ai.url=URL.createObjectURL(A.ai.blob);A.ai.err='';if(SH===A)drawAddBody()}else if(t.id&&t.id.startsWith('g-'))goalsOut()});
document.addEventListener('submit',ev=>{ev.preventDefault();const f=ev.target.dataset.f;if(!started&&f!=='login')return;
  if(f==='ean')return gotEAN($('#ean-in').value);
  if(f==='bnext')return ACT.bnext();
  if(f==='login')return doLogin();
  if(f==='quick'){const n=$('#qk-n').value.trim(),k=num($('#qk-k').value);if(!n&&!k)return toast('Informe um nome ou as calorias.');commit({name:n||'Registro rápido',por:'registro rápido',g:0,kcal:k,p:num($('#qk-p').value),c:num($('#qk-c').value),f:num($('#qk-f').value),fib:0,na:0});toast('Adicionado');drawAdd()}
  else if(f==='prod'){const p={id:'p-'+uid(),name:$('#pd-n').value.trim().slice(0,80)||'Produto',k:num($('#pd-k').value),p:num($('#pd-p').value),c:num($('#pd-c').value),f:num($('#pd-f').value),fb:num($('#pd-fb').value),na:num($('#pd-na').value),pg:num($('#pd-pg').value)||100,pk:num($('#pd-pk').value)||0,ean:$('#pd-ean').value.replace(/\D/g,'')};
    S.kit.products=(S.kit.products||[]).filter(x=>x.name!==p.name&&!(p.ean&&x.ean===p.ean)).concat(p);save('kitchen');SH.ai={};SH.tab='buscar';SH.pick=prodItem(p);SH.unit=null;toast('Produto salvo');drawAdd()}
  else if(f==='tripspent'){const w=ev.target.dataset.w,v=parseMoney(ev.target.querySelector('input').value);
    if(Number.isNaN(v))return toast('Informe o valor em reais. Exemplo: 243,90');
    if(S.example)return toast('Dados de exemplo. Toque em “Começar do zero” na tela Hoje.');
    const sub=(S.shop.items||[]).filter(i=>tripKey(i,today())===w);S.tripEdit=null;if(!tripDone(sub))return render();
    const ch=setTripSpent(sub,v);if(ch)save('shop');if(v!=null)toast('Valor guardado');else if(ch)toast('Valor apagado');render()}
  else if(f==='shopadd'){const v=$('#shop-new').value.trim();if(!v)return;leaveExample();const m=FOODS.find(x=>norm(buyName(x.n)).includes(norm(v))||norm(v).includes(norm(buyName(x.n))));(S.shop.items=S.shop.items||[]).push({id:uid(),name:v.slice(0,80),qty:'',cat:m?m.cat:'o',done:false,src:'manual'});save('shop');render();$('#shop-new').focus()}
  else if(f==='weight'){const w=num($('#w-new').value);if(w<25||w>350)return toast('Informe o peso em kg.');leaveExample();S.weights[today()]=r1(w);save('weights');render();bodySave(today(),{weight_kg:r1(w)}).then(ok=>toast(ok?'Peso registrado':'Peso guardado neste aparelho; sobe para a conta quando a internet voltar.'))}
  else if(f==='goals'){const p=readGoals();if(!(p.age>10&&p.h>100&&p.w>30))return toast('Preencha idade, altura e peso.');const mv=['k','p','c','f'].map(x=>($('#mt-'+x)?.value||'').trim()),mn=mv.map(num),some=mv.some(Boolean);if(some&&!(mv.every(Boolean)&&mn[0]>=800&&mn[0]<=6000&&mn[1]>0&&mn[2]>=0&&mn[3]>0))return toast('Preencha as quatro metas à mão (calorias entre 800 e 6.000) ou deixe todas em branco.');
    leaveExample();p.t=calc(p);if(some){Object.assign(p.t,{kcal:Math.round(mn[0]),p:Math.round(mn[1]),c:Math.round(mn[2]),f:Math.round(mn[3]),fib:Math.round(mn[0]*14/1000),floored:false});p.manual=true}else p.manual=false;p.started=true;S.profile=p;save('profile');toast(some?'Metas à mão salvas':'Metas salvas');go('hoje')}});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&SH)ACT.bclose()});
let sw=null;
document.addEventListener('touchstart',ev=>{const sh=ev.target.closest('.sh');if(!sh||!SH)return;const y=ev.touches[0].clientY;if(y-sh.getBoundingClientRect().top>56)return;sw={y,sh,dy:0}},{passive:true});
document.addEventListener('touchmove',ev=>{if(!sw)return;sw.dy=Math.max(0,ev.touches[0].clientY-sw.y);sw.sh.style.transform=`translateY(${sw.dy}px)`},{passive:true});
document.addEventListener('touchend',()=>{if(!sw)return;const x=sw;sw=null;x.sh.style.transform='';if(x.dy>90)ACT.bclose()});
addEventListener('hashchange',()=>{if(!started)return;const v=hashView();if(v!==S.view){S.view=v;render()}});

/* ---------- início ---------- */
function showLogin(msg){$('#nav').hidden=true;$('#scroll').innerHTML=`<form class="login" data-f="login"><div class="brand" style="font-size:34px">${LOGO}Manga</div><p class="mut">Planeje quando, o que e quanto comer, cozinhar e comprar. Entre para continuar.</p>${band()}
  <label class="f">E-mail<input class="inp" id="lg-e" type="email" autocomplete="username" required></label><label class="f">Senha<input class="inp" id="lg-p" type="password" autocomplete="current-password" required></label>
  ${msg?`<p class="sm" style="color:var(--pro)" role="alert">${esc(msg)}</p>`:''}<button class="btn" type="submit">Entrar</button><p class="xs mut">É a mesma conta do Aranda e do Real.</p>${waitNote()}</form>`}
/* Aviso da tela de entrada: há, neste aparelho, alterações esperando a mesma conta voltar (waitingCopy). É neutro: não diz
   de quem são nem o que são, só que existem, até quando ficam e como apagar. Descartar pede confirmação e só mexe na
   chave do Manga (manga:v1). */
const dateBR=k=>k.split('-').reverse().join('/');
function waitNote(ask){const w=waiting();if(!w)return '';
  return ask?`<div class="note wait" id="lg-wait" role="alert"><span>Descartar apaga deste aparelho o que ainda não foi enviado para a conta. Não dá para desfazer.</span><span class="row"><button type="button" class="btn sm ghost" data-a="waitkeep">Cancelar</button><button type="button" class="btn sm" data-a="waitdrop">Descartar</button></span></div>`
    :`<div class="note wait" id="lg-wait"><span>Há alterações deste aparelho esperando a conta voltar. Se a mesma conta entrar, elas são enviadas; se outra entrar, são descartadas. Ficam guardadas até ${dateBR(waitUntil(w))}.</span><span class="row"><button type="button" class="btn sm ghost" data-a="waitask">Descartar</button></span></div>`}
function redrawWait(ask,focus){const el=$('#lg-wait');if(!el||started)return;el.outerHTML=waitNote(ask);$(focus)?.focus()}
async function doLogin(){const email=$('#lg-e').value.trim(),password=$('#lg-p').value;const {error}=await supabase.auth.signInWithPassword({email,password});
  if(error)showLogin(error.code==='invalid_credentials'?'E-mail ou senha incorretos.':error.status?'Não foi possível entrar. Tente de novo.':'Sem conexão com o servidor. Verifique a internet.')}
let started=false;
/* Zera a memória: nada da conta que saiu fica na tela nem na fila de envio. */
function reset(){col=null;dirty.clear();touched.clear();AT.clear();clearTimeout(ftimer);sending=null;USER=null;started=false;SH=null;PEND_AT=0;BUSCA='';BASE.clear();WIPED.clear();OLD.clear();WROTE=NEWS=false;clearTimeout(ptimer);bodyReset();ME='';Object.keys(OPEN).forEach(k=>{delete OPEN[k]});const s=$('#sheet');s.hidden=true;s.innerHTML='';
  Object.assign(S,{profile:null,days:{},weights:{},kit:{recipes:[],stock:[],products:[]},shop:{items:[]},real:null,tripEdit:null,view:'hoje',date:today(),example:false,sync:'local'})}
/* Saiu da conta.
   - Pelo botão Sair, desta aba ou de outra (byButton): sai do aparelho o que a conta já tem e o que a pessoa leu no aviso
     e aceitou perder. O que outra aba guardou depois do aviso fica à espera da conta (LEO-17).
   - Por fora (outra aba, Aranda ou Real no mesmo endereço, sessão vencida): se há alteração por enviar, fica no aparelho
     só o que falta enviar (dropIdleCopy), marcado com o id da conta e a data; é enviado quando a mesma conta voltar,
     descartado se outra entrar e descartado depois de COPY_WAIT_DAYS dias. Sem nada por enviar, tudo é apagado.
   Depois da própria cópia, enxuga a do Real e a do Aranda (vizinhos.js): sai do aparelho o que a conta já tem e fica o
   que falta enviar. Não segura a tela de entrada, e só acontece com a sessão de fato encerrada. */
function leave(byButton){let docs=[],say=null;const meu=LEAVING;
  if(LEAVING){docs=ACCEPTED.docs;markByButton(USER,ACCEPTED.de);say={by:'botao',uid:USER,t:Date.now(),de:ACCEPTED.de,docs};leavingUi(false)}
  else if(byButton){const m=readMark(),{antes,depois}=separaPelaHora(pendReal(),AT,m?.de??m?.t); // outra aba apertou Sair: o que esta alterou depois do aviso de lá fica (LEO-17)
    docs=[...antes.map(id=>[id,textoDoDoc(id,have(id),WIPED.has(id))]),...(HEARD?.uid===USER?HEARD.docs:[])];dirty.clear();touched.clear();sending=null;depois.forEach(id=>dirty.add(id));tabCache()}
  else if(USER&&pendReal().length){cacheLocal();LEFT={at:new Map(AT),wiped:new Set(WIPED)}}
  const left=LEFT;reset();LEFT=left;HEARD=null;
  if(byButton)wipeAccepted(docs);else dropIdleCopy();
  if(meu)bodyLeave(ACCEPTED.corpo);else if(!byButton)bodyLeave(); // a fila das medidas é uma só para todas as abas: na saída pelo botão, quem cuida dela é a aba do botão
  if(say)byeSay(say); // só depois de apagar: outra aba que tenha lido a cópia antes e regravado agora limpa também
  showLogin();enxugarVizinhos('manga')}
let ACCEPTED={de:0,docs:[],corpo:[]}; // o retrato do que a pessoa aceitou perder nesta saída
let LEFT=null; // saiu por fora: quando cada documento da fila desta aba tinha sido alterado, para o aviso 'botao' que vier atrás
let HEARD=null; // o aviso 'botao' que chegou com esta aba ainda dentro da conta: vale para a saída que vem logo atrás
let LEAVING=false; // o botão Sair desta aba está em andamento: o SIGNED_OUT que vier é dele
let BUSYOUT=false; // o botão Sair está perguntando às abas; o que o aviso mostrou fica em SH.out ({n, fora, ret})
/* A marca da saída pelo botão: id da conta e hora, sem dado nenhum, gravada no aparelho assim que a sessão TERMINA, nunca
   antes: gravada antes, se a aba do botão fechasse no meio de uma saída lenta, a marca ficava com a sessão de pé e outra
   aba tomava uma saída por fora, muito depois, como "foi pelo botão" e apagava a fila sem aviso (LEO-16). A aba
   que recebe a saída (na hora ou ao acordar, muito depois) lê a marca: se já estava dentro quando ela foi gravada, a
   saída foi pelo botão de alguma aba do Manga e nada fica no aparelho (leftByButton, docs.js). */
const MK='manga:saiu';let SINCE=0; // quando esta aba entrou na conta
const readMark=()=>{try{return JSON.parse(localStorage.getItem(MK)||'null')}catch(e){return null}},byButtonMark=()=>leftByButton(readMark(),USER,SINCE,Date.now());
/* Antes de sair, a aba do botão pergunta às outras se têm algo por enviar ('pergunta') e cada aba que está dentro responde
   com quantos documentos tem na fila ('resposta'). A espera é curta (400 ms): aba que não responde (dormindo, ou já
   fechada) é coberta pelo que ela deixou no aparelho: a fila dela (manga:pend:*) e a cópia como estava antes. */
const BYE=(()=>{try{return new BroadcastChannel('manga:saida')}catch(e){return null}})();
const byeSay=m=>{try{BYE?.postMessage(m)}catch(e){}};
/** A saída pelo botão terminou: grava a marca (`t`, a hora do fim; `de`, a do aviso que a pessoa leu). As outras abas do Manga são avisadas em leave, depois de a cópia ser apagada. */
function markByButton(uid,de){try{if(uid)localStorage.setItem(MK,JSON.stringify({uid,t:Date.now(),de}))}catch(e){}}
let ASK=null; // { q, got: Map(aba -> quantos) } enquanto esta aba espera as respostas
async function pendingInOtherTabs(before){const mine=pendReal(),ask=BYE?{q:`${TAB}-${Date.now()}`,got:new Map()}:null;
  if(ask){ASK=ask;byeSay({by:'pergunta',q:ask.q});await new Promise(r=>setTimeout(r,400));if(ASK===ask)ASK=null}
  const ids=new Set();for(const c of tabCopies(tabKeys(),USER,Date.now()).keep)if(c.key!==PK)c.pend.forEach(id=>ids.add(id));
  const said=ask?[...ask.got.values()]:[]; // a fila de outra aba conta inteira, mesmo quando é do mesmo documento que esta aba tem na fila
  return Math.max(pendingElsewhere(before,USER,mine,said),pendingElsewhere({uid:USER,pend:[...ids]},USER,[],said))}
BYE?.addEventListener('message',ev=>{const m=ev.data;if(!m)return;
  if(m.by==='pergunta'){if(started&&!S.example&&typeof m.q==='string')byeSay({by:'resposta',q:m.q,tab:TAB,n:pendReal().length});return}
  if(m.by==='gravei'){if(started&&col&&m.uid===USER)pullSoon();return}
  if(m.by==='resposta'){if(ASK&&m.q===ASK.q&&typeof m.tab==='string')ASK.got.set(m.tab,m.n);return}
  if(m.by!=='botao')return;const vistos=Array.isArray(m.docs)?m.docs.filter(Array.isArray):[]; // o retrato do aviso, só em memória entre abas do Manga
  if(started){HEARD={uid:m.uid,docs:vistos};return} // ainda dentro: a marca do aparelho (MK), já gravada, diz que a saída foi pelo botão
  // Já saiu, e pode ter guardado a cópia à espera: apaga o que estava no aviso. O que esta aba alterou depois dele fica.
  const w=waitingCopy(lsCopy(),Date.now()),de=m.de??m.t,docs=LEFT?tabCopies(tabKeys().filter(([k])=>k===PK),'',Date.now()).keep.flatMap(c=>separaPelaHora(c.pend,LEFT.at,de).antes.map(id=>[id,textoDoDoc(id,c.docs[id])])):[];
  if(LEFT&&w)for(const [id,t] of retratoDaSaida(w,[],w.uid,Date.now()))if(LEFT.wiped.has(id)&&separaPelaHora([id],LEFT.at,de).antes.length)docs.push([id,t]); // pedido de apagar só existe na cópia inteira
  wipeAccepted([...docs,...vistos]);if(!waiting())$('#lg-wait')?.remove()});
/* Sem internet e com o acesso vencido, a biblioteca leva até meio minuto para sair. Nesse tempo a tela fica parada: o que
   a pessoa digitasse seria apagado junto, sem aviso. Se demorar, diz "Saindo…". */
let leavingT=null;
function leavingUi(on){clearTimeout(leavingT);$('#scroll').inert=$('#nav').inert=on;const t=$('#toast');
  if(on)leavingT=setTimeout(()=>{clearTimeout(tt);t.textContent='Saindo…';t.hidden=false},300);else if(t.textContent==='Saindo…')t.hidden=true}
/* O botão Sair. Com alteração que ainda não chegou à conta, NESTA aba ou em outra aba do Manga, pergunta antes: saindo, a cópia
   deste aparelho é apagada e a outra aba sai junto. "Sair mesmo assim" (sure) pergunta de novo às abas: se apareceu mais coisa
   por enviar desde o aviso, o aviso é refeito em vez de sair. Fila do Real ou do Aranda não se perde ao sair por aqui, mas a
   pessoa fica sabendo antes (item 17). */
async function sair(sure){const u=USER,sh=SH,before=lsCopy();if(BUSYOUT||(sure&&sh?.t!=='sair'))return;BUSYOUT=true;let ret,fora=0,viz='';
  try{if(col&&dirty.size&&!sure)await flush();if(B.api&&bq().length&&!sure)await Promise.race([bodySync(),new Promise(r=>setTimeout(r,4000))]);ret=retrato();fora=await pendingInOtherTabs(before);viz=ficaGuardado(await filaNosVizinhos('manga',u))}finally{BUSYOUT=false}
  if(USER!==u||!started||SH!==sh)return; // saiu por fora, ou tocou em "Ficar", enquanto perguntava
  const n=pendReal().length+bq().length,shown=sure?sh.out:null;
  if((n||fora||viz)&&(!shown||n>shown.n||fora>shown.fora)){
    const p=[n||fora?(shown?'Apareceu mais uma alteração. ':'')+'O Manga tem alterações que ainda não foram para a conta. Se sair agora, elas se perdem.':'',fora?'Sair aqui também sai da outra aba do Manga.':'',viz];
    return dialogo({t:'sair',out:{n,fora,ret}},n||fora?'Sair sem enviar?':'Sair agora?',p,'logoutgo',n||fora?'Sair mesmo assim':'Sair')}
  if(sure)closeSheet();signOut(shown?shown.ret:ret)}
/* Pergunta em que ficar é o melhor caminho: "Ficar" é o botão principal. */
function dialogo(sh,titulo,textos,acao,ir){SH=sh;openSheet(`<h2 class="j" id="dl-t" style="font-size:22px;font-weight:600">${titulo}</h2><div class="sh-b" id="dl-d">${textos.filter(Boolean).map(t=>`<p>${esc(t)}</p>`).join('')}</div><button class="btn" data-a="close">Ficar</button><button class="btn ghost" data-a="${acao}">${ir}</button>`);
  const d=$('#sheet .sh');d.setAttribute('role','alertdialog');d.setAttribute('aria-labelledby','dl-t');d.setAttribute('aria-describedby','dl-d');$('#sheet [data-a="close"]').focus()}
/* Atalho para o Real: a lista de compras segue antes de a página mudar (SB-3, atalho.js). O Real reserva a ida ao mercado a partir dela. */
let irAoReal=null;
function esperaReal(on){const t=$('#toast');clearTimeout(irT);if(on)irT=setTimeout(()=>{clearTimeout(tt);t.textContent='Enviando para o Real…';t.hidden=false},300);else if(t.textContent==='Enviando para o Real…')t.hidden=true}
let irT=null;
ligarAtalhos({pastas:()=>atalhos(PASTAS).filter(a=>a.id==='real').map(a=>a.href),falta:()=>started&&pendReal().length>0,espera:esperaReal,
  enviar:async()=>{clearTimeout(ftimer);for(let i=0;i<2&&pendReal().length;i++){while(flushing)await new Promise(r=>setTimeout(r,40));await flush()}},
  perguntar:()=>!pendReal().includes('shop')||new Promise(ok=>{irAoReal=ok;dialogo({t:'ir'},'Abrir o Real agora?',['A lista de compras ainda não foi para a conta. O Real pode abrir sem ela.','Ela fica guardada aqui e segue quando a internet voltar.'],'irreal','Abrir o Real')})});
/* Encerra a sessão só neste aparelho (os outros aparelhos seguem dentro). Se a saída falhar e a sessão continuar de pé,
   nada é apagado e a pessoa é avisada. */
async function signOut(ret=retrato()){if(LEAVING)return;ACCEPTED=ret;let still=false;const uid=USER,alive=async()=>{try{return !!(await supabase.auth.getSession()).data?.session}catch(e){return true}};
  LEAVING=true;leavingUi(true);try{const {error}=await supabase.auth.signOut({scope:'local'});if(error)still=await alive()}catch(e){still=await alive()}
  if(started&&USER===uid&&(still||sessaoGuardada())){LEAVING=false;leavingUi(false);toast('Não foi possível sair agora. Nada foi apagado deste aparelho. Tente de novo.');return}
  if(started&&USER===uid)leave(true);LEAVING=false} // o normal é já ter saído, no SIGNED_OUT
function start(uid){if(started&&uid!==USER)reset(); // entrou outra conta sem passar pela saída: nada da anterior fica na memória
  if(started)return;LEFT=HEARD=null;started=true;USER=uid;SINCE=Date.now();$('#nav').hidden=false;loadLocal(uid);adoptTabs();
  // Sem os dados inteiros neste aparelho, a tela diz que está buscando.
  if(WHOLE!=='all')BUSCA='busca';
  bodyOwn(uid);bodyApply();
  S.view=hashView();render();if(NOTICE){toast(NOTICE,7000);NOTICE=''}initRemote(uid).catch(()=>{}).then(()=>initBody(uid))}
if(!supabase){$('#scroll').innerHTML='<div class="login"><h1 class="h1">Configuração pendente</h1><p class="mut">Falta informar o projeto Supabase em web/.env. Veja o README.</p></div>';$('#nav').hidden=true}
else{supabase.auth.onAuthStateChange((ev,s)=>{if(s){ME=s.user.email||'';start(s.user.id)}else if(ev==='SIGNED_OUT')leave(LEAVING||byButtonMark());else if(ev==='INITIAL_SESSION'){dropIdleCopy();bodyLeave();showLogin();enxugarVizinhos('manga')}})} // abriu sem sessão: cópia sem nada por enviar é apagada, aqui e nos vizinhos
