// Manga: planejar quando, o que e quanto comer, cozinhar e comprar.
import { supabase } from './supabase.js';
import { TACO } from './taco.js';
import { scanLive, lookupEAN } from './barcode.js';
import { cleanDay, cleanProfile, cleanWeights, cleanKit, cleanShop, docId, readCopy, mergeLate, waitingCopy, waitUntil, COPY_WAIT_DAYS, TAB_COPY, tabCopy, tabCopies, adoptDoc, mergeTabs, cleanDoc, sameDoc, leftByButton, textoDoDoc, retratoDaSaida, semOsAceitos, separaPelaHora, pendingElsewhere, tripKey, tripSpent, tripDone, setTripSpent, keepSpentOnBought, parseMoney, brl, realTrips, reservedFor } from './docs.js';
import { atalhos } from './irmaos.js';
import { ligarAtalhos } from './atalho.js';
import { ficaGuardado, enxugarVizinhos, filaNosVizinhos, sessaoGuardada } from './vizinhos.js';
/* Pastas dos apps irmãos no endereço comum: vêm da configuração de build (web/.env). Sem pasta, o atalho não aparece. */
const PASTAS={aranda:import.meta.env.VITE_PASTA_ARANDA,real:import.meta.env.VITE_PASTA_REAL};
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
const MEALS=[['cafe','Café da manhã','Café'],['almoco','Almoço','Almoço'],['lanche','Lanches','Lanche'],['jantar','Jantar','Jantar']];
const mealName=id=>MEALS.find(m=>m[0]===id)?.[1]||'';
const mealNow=()=>{const h=new Date().getHours()+new Date().getMinutes()/60;return h<10.5?'cafe':h<15?'almoco':h<18?'lanche':'jantar'};

/* ---------- estado ---------- */
const DEF={kcal:2000,p:120,c:225,f:67,fib:28,water:2000};
const S={profile:null,days:{},weights:{},kit:{recipes:[],stock:[],products:[]},shop:{items:[]},real:null,tripEdit:null,view:'hoje',date:today(),example:false,sync:'local'};
const LS='manga:v1';
const T=()=>S.profile?.t||DEF;
const day=k=>S.days[k]||(S.days[k]={entries:[],plan:[],water:0});
const peek=k=>S.days[k]||{entries:[],plan:[],water:0};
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
function cacheLocal(){if(S.example||!USER)return false;try{localStorage.setItem(LS,JSON.stringify({uid:USER,pend:pendIds(),base:pendBase(),wiped:[...WIPED],profile:S.profile,days:S.days,weights:S.weights,kit:S.kit,shop:S.shop}))}catch(e){}return tabCache()}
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
const retrato=()=>({de:Date.now(),docs:retratoDaSaida(lsCopy(),tabKeys(),USER,Date.now())});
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
  if(r.copy){Object.assign(S,r.copy);r.pend.forEach(id=>touched.add(id));hora(...r.pend);WHOLE=r.wait?new Set(r.pend):'all';
    if(r.base)r.wiped.forEach(id=>{if(touched.has(id))WIPED.add(id)});else r.pend.forEach(id=>OLD.add(id));
    const b=r.base||{};Object.keys(b).forEach(id=>{if(touched.has(id))BASE.set(id,b[id])});
    if(!r.wait)['profile','weights','kitchen','shop',...Object.keys(S.days).map(k=>'d-'+k)].forEach(id=>{if(!touched.has(id)&&body(id))BASE.set(id,cleanDoc(id,body(id)))})}}
/** A cópia enxuta que espera a conta (waitingCopy, em docs.js), ou null. Só lê. */
function waiting(){let w=null;try{w=waitingCopy(JSON.parse(localStorage.getItem(LS)||'null'),Date.now())}catch(e){}
  if(w)return w;const k=tabCopies(tabKeys(),'',Date.now()).keep;return k.length?{at:Math.min(...k.map(c=>c.at))}:null} // fila que uma aba deixou também espera a conta (só a data vai para o aviso)
const lsCopy=()=>{try{return JSON.parse(localStorage.getItem(LS)||'null')}catch(e){return null}};
/** Sem sessão, a cópia do aparelho ou some ou fica enxuta: se guarda alteração por enviar, fica só com os documentos
    pendentes, o id da conta e a data, esperando a mesma conta voltar por até COPY_WAIT_DAYS dias; o resto (perfil, peso,
    alimentação, cozinha e compras que a conta já tem) é apagado. Sem nada por enviar, ou vencido o prazo, some inteira. */
function dropIdleCopy(){try{const w=waitingCopy(lsCopy(),Date.now());if(w)localStorage.setItem(LS,JSON.stringify(w));else localStorage.removeItem(LS)}
  catch(e){try{localStorage.removeItem(LS)}catch(e2){}} // sem espaço para regravar: não fica nada
  dropKeys(tabCopies(tabKeys(),'',Date.now()).drop)} // fila de aba vencida ou torta sai; a que está no prazo já é enxuta (só o que falta enviar)
function body(id){if(id==='avisos')return agenda();if(id==='profile')return S.profile;if(id==='weights')return {log:S.weights};if(id==='kitchen')return S.kit;if(id==='shop')return S.shop;
  const d=S.days[id.slice(2)];return d&&(d.entries.length||d.plan.length||d.water)?d:null}
function save(...ids){if(S.example)return;if(!ids.includes('avisos'))ids.push('avisos');ids.forEach(id=>{if(col)dirty.add(id);else touched.add(id)});hora(...ids);cacheLocal();if(col){clearTimeout(ftimer);ftimer=setTimeout(flush,500)}}
const saveDay=k=>save('d-'+k);
async function flush(){if(flushing||!col)return;flushing=true;const c=col;
  while(dirty.size&&col===c){const id=dirty.values().next().value;dirty.delete(id);sending=id;
    try{if(id==='avisos')await c.doc(id).set(clone(body(id)));else await sendDoc(c,id);if(!dirty.has(id))AT.delete(id)}
    catch(e){if(col!==c)break; // saiu da conta no meio do envio: nada desta conta volta para a fila
      dirty.add(id);if(e&&e.code==='unavailable')setTimeout(flush,5000);else toast('Não deu para salvar na conta agora. Os dados seguem neste aparelho.');break}
    finally{sending=null}}
  flushing=false;if(col===c)cacheLocal();else if(col&&dirty.size)flush();
  if(col===c&&WROTE){WROTE=false;byeSay({by:'gravei',uid:USER})}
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
    if(!m||(isDay(id)&&!m.entries.length&&!m.plan.length&&!m.water))m=null;
    if(m?there&&sameDoc(m,there):!row){SENT++;return}
    const sent=m&&clone(m),done=m?(row?await c.doc(id).update(sent,row.updated_at):await c.doc(id).insert(sent)):await c.doc(id).delete(row.updated_at);
    if(col!==c)throw {code:'saiu'};
    if(done){m?BASE.set(id,cleanDoc(id,sent)):BASE.delete(id);WROTE=true;SENT++;return}}
  throw {code:'unavailable'}} // disputado quatro vezes seguidas: fica na fila e tenta de novo daqui a pouco
/** Redesenha a tela, se a pessoa não está com uma folha aberta nem digitando. */
function redraw(){const a=document.activeElement;if(!SH&&!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.value))render()}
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
    // O que a tela já tinha, com base conhecida: só o que ESTA aba mudou vai por cima do que veio da conta.
    const mix={};Object.keys(keep).forEach(t=>{if(t==='avisos'||WIPED.has(t)||OLD.has(t))return;const row=docs.find(d=>d.id===t),b=keep[t]??(isDay(t)?EMPTYDAY():null);if(row&&b)mix[t]=mergeTabs(t,BASE.get(t),b,row.data)});
    Object.assign(S,R);OLD.clear();BASE.clear();docs.forEach(d=>{const b=cleanDoc(d.id,d.data||{});if(b)BASE.set(d.id,b)});
    Object.entries(keep).forEach(([t,b])=>{if(Object.hasOwn(mix,t))b=mix[t];else if(WHOLE!=='all'&&!WHOLE.has(t)&&t!=='avisos')b=mergeLate(t,body(t),b); // documento que abriu vazio: soma com o da conta
      if(t==='profile')S.profile=b;else if(t==='weights')S.weights=b?b.log:{};else if(t==='kitchen'&&b)S.kit=b;else if(t==='shop'&&b)S.shop=b;else if(t.startsWith('d-')){if(b)S.days[t.slice(2)]=b;else delete S.days[t.slice(2)]}});
    col=c;touched.forEach(t=>dirty.add(t))}
  // Conta sem nada e aparelho sem nada: primeira visita, e só agora dá para saber. Abre o dia de exemplo.
  else{col=c;if(!S.example&&semNada()){S.example=true;buildExample()}if(!S.example){['profile','weights','kitchen','shop'].forEach(x=>body(x)&&dirty.add(x));Object.keys(S.days).forEach(k=>dirty.add('d-'+k))}}
  touched.clear();WHOLE='all';BUSCA='';S.sync='conta';cacheLocal();flush();render();loadReal()}
/* O que o Real reservou para cada ida ao mercado: só leitura do documento `plan` de real_docs (INTEGRACAO.md do Real, R3).
   Fica só na memória: valor do Real não é guardado na cópia do Manga. Se não der para ler, a tela segue como sempre foi. */
async function loadReal(){const u=USER;if(!u||!supabase||S.example)return;let t=null;
  try{const {data,error}=await supabase.from('real_docs').select('data').eq('user_id',u).eq('id','plan').maybeSingle();if(!error)t=realTrips(data?.data)}catch(e){}
  if(USER!==u)return;const was=JSON.stringify(S.real);S.real=t;
  if(was!==JSON.stringify(t)&&S.view==='compras'&&!SH&&!$('#scroll').contains(document.activeElement))render()}
addEventListener('online',()=>{if(col&&dirty.size)flush();else if(!col&&USER)initRemote(USER).catch(()=>{})});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'||!USER)return;if(started&&adoptTabs()&&!SH)render();if(!col)initRemote(USER).catch(()=>{});else{pullSoon(0);loadReal()}});

/* ---------- dia de exemplo (primeira visita; nada é salvo) ---------- */
/** Nada neste aparelho e nada por enviar. Com pendência guardada, o exemplo entraria no lugar do documento pendente e seria
    gravado na conta quando ela respondesse. */
function semNada(){if(!touched.size&&!S.profile&&!Object.keys(S.days).some(k=>body('d-'+k))&&!Object.keys(S.weights).length&&!(S.shop.items||[]).length&&!(S.kit.stock||[]).length)return true;return false}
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
const LOGO='<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><path d="M16 6c7 0 12 5 12 11s-5 10-11 10S4 23 4 17c0-5 5-11 12-11z" fill="var(--manga)"/><path d="M4 17c0 6 6 10 13 10 3 0 6-1 8-3-9 1-17-2-21-7z" fill="var(--pro)"/><path d="M16 6c1-3 4-4 7-4-1 3-3 5-7 4z" fill="var(--ok)"/></svg>';
function band(){const cols=['--manga','--pro','--ok','--fat','--car'];let g='';for(let i=0;i<16;i++)g+=`<g transform="translate(${i*28} 0)"><rect width="28" height="28" fill="var(${cols[i%5]})"/><path d="M0 0H28A28 28 0 0 1 0 28Z" fill="var(${cols[(i+2)%5]})" transform="rotate(${(i*90)%360} 14 14)"/></g>`;
  return `<svg viewBox="0 0 448 28" preserveAspectRatio="xMidYMid slice" width="100%" height="18" aria-hidden="true" style="display:block;border-radius:9px">${g}</svg>`}
const MCOL={cafe:'--manga',almoco:'--ok',lanche:'--pro',jantar:'--fat'};
const IC={
 hoje:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></svg>',
 code:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6v12M7.5 6v12M11 6v12M14 6v12M17 6v12M20 6v12" stroke-dasharray="none"/></svg>',
 semana:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
 cozinha:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M2 11h20M9 7c0-1.5 1.5-1.5 1.5-3M13.5 7c0-1.5 1.5-1.5 1.5-3"/></svg>',
 compras:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1.2 11H6.2z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
 plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
 voce:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 19l5-6 4 3 7-9"/><path d="M15 7h5v5"/></svg>',
 x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'};

/* ---------- telas ---------- */
function phrase(k){const t=totals(k),g=T(),n=peek(k).entries.length,r=g.kcal-t.kcal;
  if(!n)return k===today()?'Nada registrado ainda hoje.':'Nenhum registro neste dia.';
  if(r<-50)return `${nf(-r)} kcal acima da meta. Um dia não muda a tendência.`;
  if(r<=100)return t.p/g.p>=.9?'Dia fechado, com a proteína em dia.':'Calorias no alvo. A proteína ficou um pouco abaixo.';
  if(t.p/g.p<t.kcal/g.kcal-.12)return 'A proteína está atrás do resto. Vale priorizar na próxima refeição.';
  const pl=totals(k,'plan').kcal;return pl?`O que está planejado soma ${nf(pl)} kcal.`:'Tudo em equilíbrio até aqui.'}
function vHoje(){const k=S.date,d=peek(k),t=totals(k),g=T(),rem=g.kcal-t.kcal;
  const mon=addDays(k,-((pkey(k).getDay()+6)%7));
  const wk=Array.from({length:7},(_,i)=>{const x=addDays(mon,i);return `<button data-a="date" data-k="${x}" class="${x===k?'on':''} ${x>today()?'fut':''}" aria-label="${longDate(x)}"><span>${WD[pkey(x).getDay()]}</span><b>${pkey(x).getDate()}</b>${ring(18,kfrac(x),'--fab','--bd',16)}</button>`}).join('');
  const mc=(l,col,v,tg)=>`<div class="mc"><span class="l"><i style="background:var(${col})"></i>${l}</span><span class="v">${nf(v)} <span class="mut sm">/ ${nf(tg)} g</span></span><div class="bar"><i style="width:${Math.min(100,v/tg*100)}%;background:var(${col})"></i></div></div>`;
  const stock=k===today()?(S.kit.stock||[]).filter(s=>s.left>0):[];
  const meals=MEALS.map(([id,name])=>{const es=d.entries.filter(e=>e.meal===id),ps=d.plan.filter(e=>e.meal===id);const sum=es.reduce((a,e)=>a+e.kcal,0);
    const y=peek(addDays(k,-1)).entries.filter(e=>e.meal===id);
    return `<section class="card meal"><header><i class="tile" style="--c:var(${MCOL[id]})"></i><h3>${name}</h3>${sum?`<span class="num mut">${nf(sum)} kcal</span>`:''}<button class="plus" data-a="add" data-meal="${id}" aria-label="Adicionar em ${name}">+</button></header>
    ${es.map(e=>`<button class="it" data-a="edit" data-id="${esc(e.id)}"><span class="nm">${esc(e.name)}<small>${esc(e.por)}${e.g&&!/ g$/.test(e.por)?` · ${e.g} g`:''}${e.est?' · valores estimados':e.estq?' · quantidade estimada':''}</small></span><span class="kc">${nf(e.kcal)}</span></button>`).join('')}
    ${ps.map(e=>`<div class="it pl"><span class="nm">${esc(e.name)}<small>planejado · ${esc(e.por)} · ${nf(e.kcal)} kcal</small></span><button class="btn sm ghost" data-a="ate" data-id="${esc(e.id)}">Comi</button></div>`).join('')}
    ${!es.length&&!ps.length?`<p class="emp">Nada aqui.${y.length?` <button class="link" data-a="rep" data-meal="${id}">Repetir de ontem</button>`:''}</p>`:''}</section>`}).join('');
  const cups=Math.round(g.water/250);
  return `<div class="row between"><div class="brand">${LOGO}Manga</div><div class="row"><button class="ico" data-a="scan" aria-label="Ler código de barras">${IC.code}</button><button class="ico" data-a="go" data-v="voce" aria-label="Metas e progresso">${IC.voce}</button></div></div>${band()}
  ${BUSCA?buscaNote():S.example?`<div class="note"><span>Estes são dados de exemplo, para você ver o app cheio. Nada foi salvo.</span><button class="btn sm" data-a="fresh">Começar do zero</button></div>`:!S.profile?.t?`<div class="note"><span>As metas ainda são as padrão (2.000 kcal).</span><button class="btn sm" data-a="go" data-v="voce">Calcular as minhas</button></div>`:''}
  <div class="datebar"><button class="ico" data-a="date" data-k="${addDays(k,-1)}" aria-label="Dia anterior">‹</button><b>${k===today()?'Hoje, '+pkey(k).toLocaleDateString('pt-BR',{day:'numeric',month:'long'}):longDate(k)}</b><button class="ico" data-a="date" data-k="${addDays(k,1)}" aria-label="Próximo dia">›</button></div>
  <div class="wk">${wk}</div>
  <section class="card hero2"><div class="ringbox">${ring(132,t.kcal/g.kcal,'--hero-ink','--track')}<div><b>${nf(Math.abs(rem))}</b><span>kcal ${rem>=0?'restantes':'acima'}</span></div></div><div class="grow"><div class="num" style="font:600 18px var(--disp)">${nf(t.kcal)} de ${nf(g.kcal)} kcal</div><p class="sm" style="margin-top:6px">${phrase(k)}</p></div></section>
  <section class="card"><div class="macros">${mc('Proteína','--pro',t.p,g.p)}${mc('Carboidrato','--car',t.c,g.c)}${mc('Gordura','--fat',t.f,g.f)}</div></section>
  ${(()=>{if(k!==today())return '';const sc=schedule(),ck=sc.cook.filter(c=>c.k<=k),nb=sc.buy.filter(b=>b.w<=k).length;return ck.length||nb?`<section class="card" style="gap:0"><h2 style="padding-bottom:6px">O plano pede hoje</h2>${ck.map(c=>`<div class="it" style="border-top:1px solid var(--bd)"><i class="tile" style="--c:var(--car)"></i><span class="nm">Cozinhar ${esc(c.r.name)}<small>${c.batches} ${c.batches>1?'receitas':'receita'} = ${c.r.y*c.batches} porções</small></span><button class="btn sm ghost" data-a="go" data-v="cozinha">Ver</button></div>`).join('')}${nb?`<div class="it" style="border-top:1px solid var(--bd)"><i class="tile" style="--c:var(--ok)"></i><span class="nm">Ir ao mercado<small>${nb} ${nb>1?'itens':'item'} para o plano</small></span><button class="btn sm ghost" data-a="genshop">Lista</button></div>`:''}</section>`:''})()}
  ${stock.length?`<div class="row between"><h2 class="j" style="font-size:18px;font-weight:600">Prontas para comer</h2><button class="link" data-a="go" data-v="cozinha">Ver cozinha</button></div><div class="strip">${stock.map(s=>`<div class="pronta"><b class="sm" style="line-height:1.25">${esc(s.name)}</b><span class="xs mut">${s.left} ${s.left>1?'porções':'porção'} · ${s.loc==='frz'?'freezer':'geladeira'} · ${nf(s.per.kcal)} kcal</span><button class="btn sm" data-a="eat" data-id="${esc(s.id)}">Comer agora</button></div>`).join('')}</div>`:''}
  ${meals}
  <section class="card"><div class="row between"><h2>Água</h2><span class="num mut">${nf(d.water/1000,2)} de ${nf(g.water/1000,1)} L</span></div><div class="cups">${Array.from({length:cups},(_,i)=>`<i class="${d.water>=(i+1)*250?'on':''}"></i>`).join('')}</div><div class="row"><button class="btn sm" data-a="water" data-n="250">+ 1 copo (250 ml)</button><button class="btn sm ghost" data-a="water" data-n="-250" ${d.water?'':'disabled'}>Tirar</button></div>
  <div class="row wrap sm mut" style="border-top:1px solid var(--bd);padding-top:10px;gap:16px"><span>Fibra <b class="num" style="color:var(--ink)">${nf(t.fib)}</b> / ${g.fib} g</span><span>Sódio <b class="num" style="color:var(--ink)">${nf(t.na)}</b> / 2.000 mg</span></div></section>`}

function vSemana(){const t0=today(),g=T(),sc=schedule();let np=0,sk=0,nd=0;
  const trips=Object.create(null);sc.buy.forEach(b=>trips[b.w]=(trips[b.w]||0)+1);
  const days=Array.from({length:7},(_,i)=>{const k=addDays(t0,i),d=peek(k),pl=totals(k,'plan'),lg=totals(k);np+=d.plan.length;const tot=pl.kcal+lg.kcal;if(tot){sk+=tot;nd++}
    const ck=sc.cook.filter(c=>c.k===k);
    return `<section class="card dayc"><div class="row between"><h3 style="font-size:18px;font-weight:600">${relDate(k)}${i>1?'':`<span class="mut sm" style="font-family:var(--ui);font-weight:400"> · ${WD[pkey(k).getDay()]}, ${pkey(k).getDate()}</span>`}</h3><span class="row" style="gap:8px">${ring(22,tot/g.kcal,'--fab','--sf2',16)}<span class="num sm mut">${tot?nf(tot)+' kcal':'livre'}</span></span></div>
    ${ck.length||trips[k]?`<div class="row wrap" style="gap:6px">${trips[k]?`<button class="tag ok" data-a="go" data-v="compras">mercado · ${trips[k]} ${trips[k]>1?'itens':'item'}</button>`:''}${ck.map(c=>`<button class="tag car" data-a="go" data-v="cozinha">cozinhar · ${esc(c.r.name)} · ${c.r.y*c.batches} porções</button>`).join('')}</div>`:''}
    ${MEALS.map(([id,,short])=>{const es=d.entries.filter(e=>e.meal===id),ps=d.plan.filter(e=>e.meal===id);return `<div class="pm"><span class="ml">${short}</span><div class="its">${es.map(e=>`<span class="pchip done">${esc(e.name)}</span>`).join('')}${ps.map(e=>`<button class="pchip" data-a="pl" data-k="${k}" data-id="${esc(e.id)}">${esc(e.name)} · ${esc(e.por)}</button>`).join('')}</div><button class="plus" data-a="plan" data-k="${k}" data-meal="${id}" aria-label="Planejar ${short} de ${relDate(k)}">+</button></div>`}).join('')}</section>`}).join('');
  const q=(col,t,body,v)=>`<button class="it" data-a="go" data-v="${v}" style="border-top:1px solid var(--bd);align-items:flex-start"><i class="tile" style="--c:var(${col});margin-top:2px"></i><span class="nm">${t}<small>${body}</small></span></button>`;
  return `<h1 class="h1">Plano</h1><p class="mut">Você decide quando, o que e quanto comer nos próximos 7 dias. O Manga calcula quando, o que e quanto cozinhar e comprar.</p>
  <section class="card" style="gap:0">
  ${q('--manga','Comer',np?`${np} ${np>1?'itens planejados':'item planejado'} em ${nd} ${nd>1?'dias':'dia'} · média de ${nf(sk/nd)} kcal por dia · meta ${nf(g.kcal)}`:'Nada planejado ainda. Use o + em cada refeição abaixo.','hoje')}
  ${q('--car','Cozinhar',sc.cook.length?sc.cook.map(c=>`${dl(c.k)}: ${esc(c.r.name)}, ${c.batches} ${c.batches>1?'receitas':'receita'} (${c.r.y*c.batches} porções)`).join('<br>'):'Nada a cozinhar: o plano não tem receitas ou já há porções prontas.','cozinha')}
  ${q('--ok','Comprar',Object.keys(trips).length?Object.keys(trips).sort().map(w=>`${dl(w)}: ${trips[w]} ${trips[w]>1?'itens':'item'}`).join('<br>'):'Nada a comprar para o plano.','compras')}
  </section>
  <div class="row wrap"><button class="btn sm" data-a="genshop" ${sc.buy.length?'':'disabled'}>Montar lista de compras</button></div>${days}`}

/* cozinha */
const stockOf=rid=>(S.kit.stock||[]).filter(s=>s.rid===rid).reduce((a,s)=>a+s.left,0);
/* rotina: em que dias da semana você cozinha e vai ao mercado (0 = domingo) */
const RT=()=>Object.assign({cook:[0],shop:[6]},S.kit.rt||{});
const WDF=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const dl=k=>k<=today()?'hoje':k===addDays(today(),1)?'amanhã':`${WDF[pkey(k).getDay()]}, dia ${pkey(k).getDate()}`;
const slot=(k,days)=>{for(let x=k;x>=today();x=addDays(x,-1))if(days.includes(pkey(x).getDay()))return x;return today()};
/* Do plano de refeições (o que comer) sai: quando, o que e quanto cozinhar; quando, o que e quanto comprar.
   Cada receita é marcada para o último dia de cozinha antes de ser comida; cada ingrediente, para a última ida ao mercado antes de ser usado. Porção comida 4 dias ou mais depois de pronta vai para o freezer. */
function schedule(){const rt=RT(),have=Object.create(null),lots=[],loose=[];
  (S.kit.stock||[]).forEach(x=>have[x.rid]=(have[x.rid]||0)+x.left);
  for(let i=0;i<7;i++){const k=addDays(today(),i);(peek(k).plan||[]).forEach(e=>{
    if(!e.rid){if(e.fn&&e.g)loose.push({n:e.fn,g:e.g,k});return}
    const r=recById(e.rid);if(!r)return;let need=e.pn||1;
    const h=Math.min(have[e.rid]||0,need);have[e.rid]=(have[e.rid]||0)-h;need-=h;
    while(need>1e-6){let lot=lots.find(l=>l.r===r&&l.left>1e-6);
      if(!lot){lot={r,k:slot(k,rt.cook),left:r.y,eat:0,frz:0};lots.push(lot)}
      const u=Math.min(lot.left,need);lot.left-=u;need-=u;lot.eat+=u;if(dayDiff(lot.k,k)>=4)lot.frz+=u}})}
  const m=Object.create(null);lots.forEach(l=>{const id=l.k+'|'+l.r.id,x=m[id]||(m[id]={k:l.k,r:l.r,batches:0,eat:0,frz:0,left:0});x.batches++;x.eat+=l.eat;x.frz+=l.frz;x.left+=l.left});
  const cook=Object.values(m).sort((a,b)=>a.k<b.k?-1:a.k>b.k?1:0),buy=Object.create(null);
  const add=(n,g,k)=>{const w=slot(k,rt.shop),id=w+'|'+n;(buy[id]||(buy[id]={n,g:0,w})).g+=g};
  cook.forEach(c=>c.r.ing.forEach(([n,g])=>add(n,g*c.batches,c.k)));loose.forEach(l=>add(l.n,l.g,l.k));
  return {cook,buy:Object.values(buy).sort((a,b)=>a.w<b.w?-1:a.w>b.w?1:0)}}
const toCook=()=>schedule().cook;
/* avisos: o app grava uma agenda dos próximos 7 dias; a função de notificações lê esse documento para saber o que avisar */
const AVN=[['meal','Hora de cada refeição','o que e quanto comer, no horário'],['day','Resumo da manhã','mercado, cozinha e porções do dia'],['thaw','Descongelar','na noite anterior à refeição'],['exp','Validade','porção na geladeira perto dos 4 dias'],['log','Faltou registrar','à noite, se houver refeição sem registro'],['plan','Planejar a semana','na véspera do dia de mercado']];
const AV=()=>Object.assign({meal:true,day:true,thaw:true,exp:true,log:true,plan:true},RT().av||{});
function agenda(){const sc=schedule(),rt=RT(),days={},gel=Object.create(null),t=today();
  (S.kit.stock||[]).forEach(x=>{if(x.loc!=='frz')gel[x.rid]=(gel[x.rid]||0)+x.left});
  for(let i=0;i<7;i++){const k=addDays(t,i),d=peek(k),o={comer:{},cozinhar:[],comprar:0,descongelar_na_vespera:[]};
    MEALS.forEach(([id,name])=>{const ps=d.plan.filter(e=>e.meal===id);if(ps.length)o.comer[name]=ps.map(e=>`${e.name}: ${e.por}, ${Math.round(e.kcal)} kcal`)});
    d.plan.forEach(e=>{if(!e.rid)return;const n=e.pn||1,h=Math.min(gel[e.rid]||0,n);gel[e.rid]=(gel[e.rid]||0)-h;if(n-h>1e-6&&(S.kit.stock||[]).some(x=>x.rid===e.rid&&x.loc==='frz'&&x.left>0)&&!o.descongelar_na_vespera.includes(e.name))o.descongelar_na_vespera.push(e.name)});
    sc.cook.filter(c=>c.k===k||(i===0&&c.k<k)).forEach(c=>o.cozinhar.push(`${c.r.name}: ${c.batches} receita(s), ${c.r.y*c.batches} porções`));
    o.comprar=sc.buy.filter(b=>b.w===k||(i===0&&b.w<k)).length;days[k]=o}
  return {avisos_ligados:AV(),dias_de_cozinha:rt.cook.map(i=>WDF[i]),dias_de_mercado:rt.shop.map(i=>WDF[i]),fuso:Intl.DateTimeFormat().resolvedOptions().timeZone||'',
    porcoes_na_geladeira:(S.kit.stock||[]).filter(x=>x.left>0&&x.loc!=='frz').map(x=>({nome:x.name,porcoes:x.left,consumir_ate:addDays(x.made,4)})),dias:days,atualizado:new Date().toISOString()}}
const rtChips=t=>`<div class="chips">${WD.map((w,i)=>`<button class="chip ${RT()[t].includes(i)?'on':''}" data-a="rt" data-t="${t}" data-i="${i}" aria-pressed="${RT()[t].includes(i)}">${w}</button>`).join('')}</div>`;
const buyName=n=>n.replace(/,?\s+(cozid[oa]s?|grelhad[oa]s?|assad[oa]s?|refogad[oa]s?|frit[oa]s?|torrad[oa]s?|crua?s?)(?=,|$)/gi,'').trim();
function qtyTxt(f,g){const u=f.m.find(m=>m[0]==='unidade');
  if(u){const n=Math.ceil(g/u[1]-1e-9);return `${n} un (${nf(g)} g)`}
  return g>=1000?`${nf(g/1000,2)} kg`:`${nf(Math.ceil(g))} g`}
function genShopItems(){return schedule().buy.map(b=>{const f=findFood(b.n);if(!f)return null;return {id:uid(),name:buyName(b.n),qty:qtyTxt(f,b.g),cat:f.cat||'o',done:false,src:'plano',when:b.w}}).filter(Boolean)}
const shelf=s=>{const lim=s.loc==='frz'?90:4,left=lim-dayDiff(s.made,today());return left<0?['passou do prazo sugerido','pro']:left<=1?[left===0?'consumir hoje':'consumir até amanhã','car']:[`bom por mais ${left} dias`,'ok']};
function vCozinha(){const cook=toCook(),st=(S.kit.stock||[]).filter(s=>s.left>0);
  return `<h1 class="h1">Cozinha</h1>
  <section class="card"><h2>Quando, o que e quanto cozinhar</h2>${cook.length?cook.map(c=>`<div class="it" style="border-top:1px solid var(--bd);flex-wrap:wrap"><span class="nm"><span class="tag ${c.k<=today()?'car':'ok'}">${dl(c.k)}</span> ${esc(c.r.name)}<small>${c.batches} ${c.batches>1?'receitas':'receita'} = ${c.r.y*c.batches} porções · ${nf(c.eat-c.frz,1)} para a geladeira${c.frz?` · ${nf(c.frz,1)} para o freezer (serão comidas 4 dias ou mais depois)`:''}${c.left>=.5?` · ${nf(c.left,1)} além do plano`:''}</small><small>${c.r.ing.map(([n,g])=>`${esc(buyName(n))} ${nf(g*c.batches)} g`).join(' · ')}</small></span><button class="btn sm" data-a="cook" data-id="${esc(c.r.id)}" data-n="${c.batches}">Cozinhei</button></div>`).join(''):`<p class="mut sm">Nada pendente. O que está no plano já tem porção pronta, ou ainda não há receitas planejadas.</p>`}
  <div style="border-top:1px solid var(--bd);padding-top:10px"><p class="sm mut" style="margin-bottom:8px">Meus dias de cozinhar</p>${rtChips('cook')}</div></section>
  <section class="card"><h2>Porções prontas</h2>${st.length?st.map(s=>{const [tx,cl]=shelf(s);return `<div class="it" style="border-top:1px solid var(--bd);flex-wrap:wrap"><span class="nm">${esc(s.name)}<small>${s.left} ${s.left>1?'porções':'porção'} · ${nf(s.per.kcal)} kcal e ${nf(s.per.p)} g de proteína cada</small></span><span class="tag ${cl}">${tx}</span><div class="row" style="width:100%"><button class="btn sm" data-a="eat" data-id="${esc(s.id)}">Comer agora</button><button class="btn sm ghost" data-a="loc" data-id="${esc(s.id)}">${s.loc==='frz'?'No freezer':'Na geladeira'} ⇄</button><button class="btn sm ghost" data-a="dec" data-id="${esc(s.id)}" aria-label="Tirar uma porção sem registrar">− 1</button></div></div>`}).join(''):`<p class="mut sm">Quando você marcar uma receita como cozida, as porções aparecem aqui com o prazo sugerido (4 dias na geladeira, 3 meses no freezer).</p>`}</section>
  <section class="card"><div class="row between"><h2>Receitas</h2><button class="btn sm ghost" data-a="newrec">Nova receita</button></div>
  ${recipes().map(r=>{const it=recItem(r),n=nut(it,it.m[0][1]);return `<div class="it" style="border-top:1px solid var(--bd)"><span class="nm">${esc(r.name)}<small>rende ${r.y} · por porção: ${nf(n.kcal)} kcal · P ${nf(n.p)} · C ${nf(n.c)} · G ${nf(n.f)}</small></span>${r.custom?`<button class="link" data-a="delrec" data-id="${esc(r.id)}">Excluir</button>`:''}<button class="btn sm ghost" data-a="cook" data-id="${esc(r.id)}" data-n="1">Cozinhei</button></div>`}).join('')}</section>
  ${(S.kit.products||[]).length?`<section class="card"><h2>Meus produtos</h2><p class="mut sm">Lidos pelo código de barras ou pelo rótulo. Aparecem na busca.</p>${S.kit.products.map(p=>`<div class="it" style="border-top:1px solid var(--bd)"><span class="nm">${esc(p.name)}<small>por 100: ${nf(p.k)} kcal · P ${nf(p.p,1)} · C ${nf(p.c,1)} · G ${nf(p.f,1)}${p.ean?' · código '+esc(p.ean):''}</small></span><button class="link" data-a="delprod" data-id="${esc(p.id)}">Excluir</button></div>`).join('')}</section>`:''}`}

/* compras */
/* Ida ao mercado: o que o Real reservou (só leitura) e, com a ida concluída, o campo opcional "Quanto custou?". O valor
   fica no próprio documento `shop`, no campo `spent` de um item comprado da ida (docs.js); o Real lê e sugere no lançamento. */
function tripBox(w,sub){const rs=reservedFor(S.real,sub),sp=tripSpent(sub),dn=tripDone(sub),real=atalhos(PASTAS).find(a=>a.id==='real');
  const res=rs?`<p class="sm mut trip-r"><span class="tag real">Real</span><span>Reservado para esta ida: <b class="num">${brl(rs.v)}</b>${rs.launched?' · compra já lançada no Real':''}</span>${real?`<a class="link" href="${esc(real.href)}">Abrir o Real</a>`:''}</p>`:'';
  if(!dn)return res+(sp!=null?`<p class="sm mut">Valor já informado para esta ida: <b class="num">${brl(sp)}</b></p>`:'');
  if(sp!=null&&S.tripEdit!==w)return res+`<section class="card trip"><div class="row between"><div><div class="sm mut">Ida concluída · custou</div><div class="num big">${brl(sp)}</div></div><button class="btn sm ghost" data-a="tripedit" data-w="${w}">Alterar</button></div>${rs&&rs.launched?'':'<p class="xs mut">O Real sugere esse valor quando você lançar a compra.</p>'}</section>`;
  return res+`<form class="card trip" data-f="tripspent" data-w="${w}"><label class="f" for="ts-${w}">Ida concluída. Quanto custou? (opcional)</label><div class="row"><input class="inp grow num" id="ts-${w}" inputmode="decimal" autocomplete="off" placeholder="R$ 0,00" value="${sp!=null?esc(sp.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})):''}"><button class="btn" type="submit">Guardar</button></div><p class="xs mut">${sp!=null?'Apague o valor e guarde para tirar. ':''}Fica guardado na lista; o Real sugere esse valor quando você lançar a compra.</p></form>`}
function vCompras(){const its=S.shop.items||[],done=its.filter(i=>i.done).length,t0=today();
  const ws=[...new Set(its.map(i=>tripKey(i,t0)))].sort((a,b)=>!a?1:!b?-1:a<b?-1:1);
  const groups=ws.map(w=>{const sub=its.filter(i=>tripKey(i,t0)===w);
    return `<h2 class="j" style="font-size:18px;font-weight:600;margin-top:6px">${w?'Comprar '+dl(w):'Sem data'}<span class="mut sm" style="font-family:var(--ui);font-weight:400"> · ${sub.length} ${sub.length>1?'itens':'item'}</span></h2>`+(w?tripBox(w,sub):'')+Object.keys(CAT).map(c=>{const g=sub.filter(i=>i.cat===c).sort((a,b)=>a.done-b.done);return g.length?`<section class="card" style="gap:0;padding:10px 16px"><h3 style="font-size:16px;font-weight:600;padding:6px 0">${CAT[c]}</h3>${g.map(i=>`<button class="ck ${i.done?'done':''}" data-a="ck" data-id="${esc(i.id)}" role="checkbox" aria-checked="${!!i.done}"><i>${i.done?'✓':''}</i><span class="nm">${esc(i.name)}</span><span class="num mut sm">${esc(i.qty||'')}</span></button>`).join('')}</section>`:''}).join('')}).join('');
  return `<h1 class="h1">Compras</h1>
  <section class="card"><div class="row between"><div><div class="num" style="font:500 26px var(--disp)">${done} de ${its.length}</div><div class="mut sm">${its.length?(done===its.length?'tudo no carrinho':'itens no carrinho'):'lista vazia'}</div></div><div class="bar grow" style="max-width:140px"><i style="width:${its.length?done/its.length*100:0}%;background:var(--ok)"></i></div></div>
  <form class="row" data-f="shopadd"><input class="inp grow" id="shop-new" placeholder="Adicionar item" autocomplete="off" aria-label="Novo item da lista"><button class="btn" type="submit">Incluir</button></form>
  <div class="row wrap"><button class="btn sm ghost" data-a="genshop">Atualizar com o plano</button>${done?`<button class="btn sm ghost" data-a="clearshop">Tirar os ${done} comprados</button>`:''}</div>
  <div style="border-top:1px solid var(--bd);padding-top:10px"><p class="sm mut" style="margin-bottom:8px">Meus dias de mercado</p>${rtChips('shop')}</div></section>
  ${groups||`<p class="mut">Planeje as refeições e toque em “Atualizar com o plano”, ou inclua itens à mão. A lista sai separada por ida ao mercado e por setor.</p>`}`}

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
function weekBars(){const g=T(),ks=Array.from({length:7},(_,i)=>addDays(today(),i-6)),vs=ks.map(k=>totals(k).kcal),mx=Math.max(g.kcal*1.15,...vs),W=340,H=150,B=22,Tp=16,bw=30,gap=(W-7*bw)/8;
  const y=v=>Tp+(H-Tp-B)*(1-v/mx);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Calorias dos últimos 7 dias"><path d="M0 ${y(g.kcal)}H${W}" stroke="var(--mut)" stroke-dasharray="4 4"/><text x="${W}" y="${y(g.kcal)-4}" text-anchor="end">meta ${nf(g.kcal)}</text>
  ${ks.map((k,i)=>{const xx=gap+i*(bw+gap),v=vs[i];return `${v?`<rect x="${xx}" y="${y(v)}" width="${bw}" height="${H-B-y(v)}" rx="6" fill="var(${i===6?'--ink':'--bd'})"/><text x="${xx+bw/2}" y="${y(v)-4}" text-anchor="middle" style="font-size:10px">${nf(v)}</text>`:`<rect x="${xx}" y="${H-B-3}" width="${bw}" height="3" rx="1.5" fill="var(--sf2)"/>`}<text x="${xx+bw/2}" y="${H-6}" text-anchor="middle">${WD[pkey(k).getDay()]}</text>`}).join('')}</svg>`}
function vVoce(){const p=Object.assign({sex:'f',age:30,h:165,w:65,act:1.375,goal:0},S.profile||{}),g=T(),{ks,m}=trendMap(),est=tdeeEst();
  const last=ks.at(-1),ago=ks.filter(k=>k>=addDays(today(),-14))[0];
  const ks7=Array.from({length:7},(_,i)=>addDays(today(),-i)).filter(k=>totals(k).kcal>=600),avg=f=>ks7.length?ks7.reduce((a,k)=>a+totals(k)[f],0)/ks7.length:0;
  const o=(v,l,cur)=>`<option value="${v}" ${String(cur)===String(v)?'selected':''}>${l}</option>`;
  return `<div class="row"><button class="ico" data-a="go" data-v="hoje" aria-label="Voltar para Hoje">‹</button><h1 class="h1">Metas e progresso</h1></div>
  <section class="card"><div class="row between"><h2>Peso</h2>${last?`<span class="num">tendência ${nf(m[last],1)} kg${ago&&ago!==last?` <span class="mut sm">(${m[last]-m[ago]>0?'+':''}${nf(m[last]-m[ago],1)} em ${dayDiff(ago,last)} dias)</span>`:''}</span>`:''}</div>${weightChart()}
  <form class="row" data-f="weight"><input class="inp grow" id="w-new" inputmode="decimal" placeholder="Peso de hoje, em kg" aria-label="Peso de hoje em kg" value="${S.weights[today()]||''}"><button class="btn" type="submit">Registrar</button></form></section>
  <section class="card" style="gap:0"><h2>Avisos</h2><p class="mut sm" style="padding:4px 0 8px">Escolha o que quer receber. Os avisos começam a chegar quando os horários das refeições forem definidos no plano nutricional.</p>${AVN.map(([id,t,sub])=>`<button class="ck ${AV()[id]?'done':''}" data-a="av" data-id="${esc(id)}" role="switch" aria-checked="${AV()[id]}" style="text-decoration:none"><i>${AV()[id]?'✓':''}</i><span class="nm" style="text-decoration:none;opacity:1">${t}<small style="display:block" class="mut">${sub}</small></span></button>`).join('')}</section>
  <section class="card"><h2>Últimos 7 dias</h2>${weekBars()}<div class="row wrap sm mut" style="gap:16px"><span>Média <b class="num" style="color:var(--ink)">${nf(avg('kcal'))}</b> kcal</span><span>Proteína <b class="num" style="color:var(--ink)">${nf(avg('p'))}</b> g</span><span>Fibra <b class="num" style="color:var(--ink)">${nf(avg('fib'))}</b> g</span><span>${ks7.length} de 7 dias registrados</span></div></section>
  <section class="card"><h2>Gasto estimado</h2>${est.tdee?`<div class="num" style="font:500 32px var(--disp)">${nf(est.tdee)} <span class="sm mut" style="font-family:var(--ui)">kcal por dia</span></div><p class="sm mut">Calculado com o que você comeu em ${est.n} dias e a tendência do peso no período. É mais fiel que a fórmula, porque usa os seus dados.</p><div><button class="btn sm" data-a="usetdee" data-n="${est.tdee}">Usar como base das metas</button></div>`:`<p class="sm mut">Com pelo menos 10 dias de registro e 3 pesagens em 4 semanas, o app estima quanto você gasta de verdade e ajusta as metas. Até aqui: ${est.n} dias e ${est.wn} pesagens.</p>`}</section>
  <section class="card"><h2>Metas</h2><form data-f="goals" style="display:flex;flex-direction:column;gap:10px">
   <div class="grid2"><label class="f">Sexo<select class="inp" id="g-sex">${o('f','Feminino',p.sex)}${o('m','Masculino',p.sex)}</select></label><label class="f">Idade<input class="inp" id="g-age" inputmode="numeric" value="${p.age}"></label>
   <label class="f">Altura (cm)<input class="inp" id="g-h" inputmode="numeric" value="${p.h}"></label><label class="f">Peso (kg)<input class="inp" id="g-w" inputmode="decimal" value="${p.w}"></label></div>
   <label class="f">Rotina<select class="inp" id="g-act">${o(1.2,'Pouco movimento',p.act)}${o(1.375,'Exercício leve, 1 a 3 vezes por semana',p.act)}${o(1.55,'Exercício 3 a 5 vezes por semana',p.act)}${o(1.725,'Exercício intenso quase todo dia',p.act)}</select></label>
   <label class="f">Objetivo<select class="inp" id="g-goal">${o(-500,'Perder cerca de 0,5 kg por semana',p.goal)}${o(-250,'Perder cerca de 0,25 kg por semana',p.goal)}${o(0,'Manter o peso',p.goal)}${o(250,'Ganhar cerca de 0,25 kg por semana',p.goal)}</select></label>
   <div id="g-out"></div><button class="btn" type="submit">Salvar metas</button></form>
   <p class="xs mut">Estimativas pela fórmula de Mifflin-St Jeor. Não substituem a orientação de nutricionista ou médico, principalmente com alguma condição de saúde.</p></section>
  ${(()=>{const sib=atalhos(PASTAS);return sib.length?`<section class="card" style="gap:0"><h2>Apps irmãos</h2><p class="mut sm" style="padding:4px 0 8px">Mesma conta, neste mesmo endereço.</p>${sib.map(a=>`<a class="it sib" href="${esc(a.href)}"><span class="nm">${esc(a.nome)}<small>${esc(a.sobre)}</small></span><span class="mut" aria-hidden="true">›</span></a>`).join('')}</section>`:''})()}
  <section class="card"><h2>Seus dados</h2><p class="sm mut">${S.sync==='conta'?'Salvos na sua conta, em área privada: só você lê, em qualquer aparelho.':'Guardados neste aparelho; sobem para a conta quando houver conexão.'} O código de barras lido é consultado no Open Food Facts. Descrições e fotos de refeição vão para o Claude só para identificar os alimentos.</p><div class="row wrap"><button class="btn sm ghost" data-a="logout">Sair da conta</button><button class="btn sm ghost" data-a="wipe">Apagar todos os meus dados</button></div></section>`}
function readGoals(){return {sex:$('#g-sex').value,age:num($('#g-age').value),h:num($('#g-h').value),w:num($('#g-w').value),act:num($('#g-act').value),goal:num($('#g-goal').value),tdee:S.profile?.tdee||null}}
function goalsOut(){const el=$('#g-out');if(!el)return;const p=readGoals();if(!(p.age>10&&p.h>100&&p.w>30)){el.innerHTML='<p class="sm mut">Preencha idade, altura e peso.</p>';return}const c=calc(p);
  el.innerHTML=`<div class="prev"><div><b>${nf(c.kcal)}</b><span>kcal</span></div><div><b>${c.p}</b><span>proteína g</span></div><div><b>${c.c}</b><span>carbo g</span></div><div><b>${c.f}</b><span>gordura g</span></div></div><p class="xs mut" style="margin-top:8px">Gasto de base: ${nf(c.base)} kcal${p.tdee?' (estimado pelos seus registros)':''} · fibra ${c.fib} g · água ${nf(c.water/1000,1)} L${c.floored?' · a meta foi mantida no mínimo seguro':''}</p>`}

/* ---------- desenho geral ---------- */
const VIEWS={hoje:vHoje,semana:vSemana,cozinha:vCozinha,compras:vCompras,voce:vVoce};
/* Nome de tela vem do endereço (#...), que qualquer link ou favorito pode trazer. Só vale o que é chave PRÓPRIA do mapa:
   "constructor", "__proto__", "valueOf" e "toString" existem em todo objeto e não são telas (antes, #constructor desenhava
   "[object Object]"). A mesma conferência vale para os outros mapas lidos com chave de fora (ACT, FM, FID). */
const isView=v=>typeof v==='string'&&Object.hasOwn(VIEWS,v);
/** A tela que o endereço pede, ou 'hoje'. Endereço que não é tela é trocado por #hoje, sem criar passo no histórico. */
function hashView(){const h=location.hash.slice(1);if(isView(h))return h;if(h){try{history.replaceState(null,'','#hoje')}catch(e){}}return 'hoje'}
function render(){const v=isView(S.view)?VIEWS[S.view]:vHoje;$('#scroll').innerHTML=(v===vHoje?'':buscaNote())+v(); // em Hoje o aviso fica abaixo da faixa
  $('#nav').innerHTML=[['hoje','Hoje'],['semana','Plano'],['+','Registrar'],['cozinha','Cozinha'],['compras','Compras']].map(([v,l])=>v==='+'?`<button class="fab" data-a="add" aria-label="Registrar refeição"><span>${IC.plus}</span></button>`:`<button data-a="go" data-v="${v}" class="${S.view===v?'on':''}" ${S.view===v?'aria-current="page"':''}>${IC[v]}${l}</button>`).join('');
  if(S.view==='voce')goalsOut()}
function go(v){S.view=isView(v)?v:'hoje';if(S.view==='compras')loadReal();if(location.hash.slice(1)!==S.view)try{history.replaceState(null,'','#'+S.view)}catch(e){location.hash=S.view}render();$('#scroll').scrollTop=0}
let tt;function toast(m,ms){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,ms||Math.max(2600,m.length*60))}

/* ---------- folhas ---------- */
let SH=null;
function openSheet(html,full){const s=$('#sheet');s.innerHTML=`<div class="sh ${full?'full':''}" role="dialog" aria-modal="true">${html}</div>`;s.hidden=false}
function closeSheet(){$('#sheet').hidden=true;$('#sheet').innerHTML='';SH=null;irAoReal?.(false);irAoReal=null;render()}
const shHead=t=>`<div class="row between"><h2 class="j" style="font-size:22px;font-weight:600">${t}</h2><button class="ico" data-a="close" aria-label="Fechar">${IC.x}</button></div>`;

/* registrar / planejar */
function openAdd(meal,mode,k){leaveExample();SH={t:'add',mode:mode||'log',date:k||(mode==='plan'?today():S.date),meal:meal||mealNow(),tab:'buscar',pick:null,ai:{},n:0};drawAdd()}
function drawAdd(){const A=SH,plan=A.mode==='plan';
  const tabs=[['buscar','Buscar'],...(plan?[]:[['codigo','Código de barras'],['texto','Descrever'],['foto','Foto do prato'],['rapido','Rápido']])];
  openSheet(`${shHead(plan?`Planejar · ${relDate(A.date)}`:`Registrar${A.date!==today()?' · '+relDate(A.date):''}`)}
  <div class="chips" role="tablist" aria-label="Refeição">${MEALS.map(([id,,s])=>`<button class="chip ${A.meal===id?'on':''}" data-a="smeal" data-meal="${id}">${s}</button>`).join('')}</div>
  ${tabs.length>1?`<div class="chips" role="tablist" aria-label="Como registrar">${tabs.map(([id,l])=>`<button class="chip ${A.tab===id?'on':''}" data-a="stab" data-tab="${id}">${l}</button>`).join('')}</div>`:''}
  <div class="sh-b" id="sh-b"></div>
  <button class="btn ghost" data-a="close">${A.n?`Concluir (${A.n} ${A.n>1?'itens':'item'})`:'Fechar'}</button>`,true);drawAddBody()}
function drawAddBody(){const A=SH,b=$('#sh-b');
  if(A.pick){const it=A.pick,units=U(it);if(A.unit==null){A.unit=0;A.qty=units[0][1]===1?100:1}const u=units[A.unit],g=A.qty*u[1],n=nut(it,g);
    b.innerHTML=`<button class="link" data-a="unpick" style="align-self:flex-start">‹ Voltar para a busca</button><h3 style="font-size:22px;font-weight:600">${esc(it.n)}</h3>${it.id?`<p class="xs mut">TACO 4ª ed. (NEPA/Unicamp, 2011), nº ${it.id}. Por 100 g: ${nf(it.k)} kcal · proteína ${nf(it.p,1)} g · carboidrato ${nf(it.c,1)} g · gordura ${nf(it.f,1)} g · fibra ${nf(it.fb,1)} g · sódio ${nf(it.na,1)} mg.${it.tr?` Traço: ${it.tr}.`:''}${it.nd?` Sem valor publicado (conta como zero): ${it.nd}.`:''}${it.m.length?' Medidas caseiras: IBGE, POF 2008-2009.':''}</p>`:it.rid?'<p class="xs mut">Soma dos ingredientes dividida pelo rendimento.</p>':''}
    <div class="chips">${units.map((x,i)=>`<button class="chip ${i===A.unit?'on':''}" data-a="unit" data-i="${i}">${esc(x[0])}${!it.rid&&x[1]>1?` · ${nf(x[1],1)} g`:''}</button>`).join('')}</div>
    <div class="row"><button class="plus" data-a="qty" data-d="-1" aria-label="Menos">−</button><input class="inp num" id="qty" inputmode="decimal" value="${nf(A.qty,2)}" style="text-align:center;font-size:22px" aria-label="Quantidade"><button class="plus" data-a="qty" data-d="1" aria-label="Mais">+</button></div>
    <div class="prev" id="pv"></div><button class="btn" data-a="addpick">${A.mode==='plan'?'Planejar':'Adicionar'} em ${mealName(A.meal)}</button>`;pv();return}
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
  const row=(it,i)=>`<button class="it" data-a="pick" data-n="${esc(it.n)}"><span class="nm">${esc(it.n)}<small>${it.rid?'receita · 1 porção':it.prod?'meu produto · '+esc(it.m[0][0]):'TACO nº '+it.id+' · '+(it.m[0]?esc(it.m[0][0])+' · '+nf(it.m[0][1],1)+' g':'100 g')}</small></span><span class="kc">${nf(it.k*(it.m[0]?it.m[0][1]:100)/100)}<span class="mut xs"> kcal</span></span></button>`;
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
function drawCook(){const r=recById(SH.rid);openSheet(`${shHead('Cozinhei')}<p>${esc(r.name)}</p><div class="row between"><span class="mut">Quantas receitas</span><div class="row"><button class="plus" data-a="cookn" data-d="-1" aria-label="Menos">−</button><b class="num" style="font-size:22px;width:28px;text-align:center">${SH.n}</b><button class="plus" data-a="cookn" data-d="1" aria-label="Mais">+</button></div></div><p class="mut sm">Entram ${r.y*SH.n} porções em “Porções prontas”.</p><div class="chips"><button class="chip ${SH.loc==='gel'?'on':''}" data-a="cookloc" data-l="gel">Geladeira · 4 dias</button><button class="chip ${SH.loc==='frz'?'on':''}" data-a="cookloc" data-l="frz">Freezer · 3 meses</button></div><button class="btn" data-a="cookok">Guardar porções</button>`)}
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
 go:d=>go(d.v),close:()=>closeSheet(),
 date:d=>{S.date=d.k;render()},
 fresh:()=>{leaveExample();render()},
 add:d=>openAdd(d.meal),plan:d=>openAdd(d.meal,'plan',d.k),
 smeal:d=>{SH.meal=d.meal;drawAdd()},stab:d=>{SH.tab=d.tab;SH.pick=null;SH.ai={};drawAdd()},
 scan:()=>{openAdd();SH.tab='codigo';drawAdd()},scanlive:async()=>{const A=SH;let e='';try{e=await scanLive()}catch(x){A.ai.err=x&&x.name==='NotAllowedError'?'A câmera não foi autorizada. Libere a câmera para este site ou digite o código.':'Não consegui abrir a câmera. Digite o código.';if(SH===A)drawAddBody();return}if(e&&SH===A)gotEAN(e)},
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
   save(...ids);toast('Registrado');SH?closeSheet():render()},
 rep:d=>{leaveExample();const y=peek(addDays(S.date,-1)).entries.filter(e=>e.meal===d.meal);day(S.date).entries.push(...y.map(e=>({...clone(e),id:uid()})));saveDay(S.date);render()},
 edit:d=>{if(S.example){toast('Dados de exemplo. Toque em “Começar do zero” para usar de verdade.');return}openEdit(d.id)},
 edsave:()=>{const d=day(S.date),e=d.entries.find(x=>x.id===SH.id),b=SH.base;if(e&&b.g){const g=num($('#ed-g').value);if(g>0){const k=g/b.g;Object.assign(e,{g:Math.round(g),kcal:r1(b.kcal*k),p:r1(b.p*k),c:r1(b.c*k),f:r1(b.f*k),fib:r1(b.fib*k),na:Math.round(b.na*k)});if(/ g$/.test(e.por)||k!==1)e.por=`${Math.round(g)} g`;if(e.pn)e.pn=r1(e.pn*k)}}saveDay(S.date);closeSheet()},
 eddel:()=>{const d=day(S.date);d.entries=d.entries.filter(x=>x.id!==SH.id);saveDay(S.date);closeSheet()},
 pl:d=>{if(S.example){toast('Dados de exemplo. Toque em “Começar do zero” na tela Hoje.');return}openPl(d.k,d.id)},
 pldel:()=>{const d=day(SH.k);d.plan=d.plan.filter(x=>x.id!==SH.id);saveDay(SH.k);closeSheet()},
 water:d=>{leaveExample();const x=day(S.date);x.water=Math.max(0,(x.water||0)+ +d.n);saveDay(S.date);render()},
 aireset:()=>{SH.ai={text:SH.ai.text};drawAddBody()},aitext:()=>runAI('text'),aiphoto:()=>runAI('photo'),aidel:d=>{SH.ai.items.splice(+d.i,1);drawAddBody()},
 aiadd:()=>{const n=SH.ai.items.length;SH.ai.items.forEach(e=>commit({...e}));SH.ai={};toast(`${n} ${n>1?'itens adicionados':'item adicionado'}`);drawAdd()},
 rt:d=>{const rt=RT(),a=rt[d.t].slice(),i=+d.i;if(a.includes(i)){if(a.length>1)a.splice(a.indexOf(i),1)}else a.push(i);rt[d.t]=a;S.kit.rt=rt;save('kitchen');render()},
 av:d=>{const rt=RT(),a=AV();a[d.id]=!a[d.id];rt.av=a;S.kit.rt=rt;save('kitchen');render()},
 cook:d=>openCook(d.id,d.n),cookn:d=>{SH.n=Math.max(1,SH.n+ +d.d);drawCook()},cookloc:d=>{SH.loc=d.l;drawCook()},
 cookok:()=>{const r=recById(SH.rid),it=recItem(r),per=nut(it,it.m[0][1]);per.g=it.m[0][1];(S.kit.stock=S.kit.stock||[]).push({id:uid(),rid:r.id,name:r.name,left:r.y*SH.n,made:today(),loc:SH.loc,per});save('kitchen');toast(`${r.y*SH.n} porções guardadas`);closeSheet()},
 loc:d=>{if(S.example)return toast('Dados de exemplo.');const s=S.kit.stock.find(x=>x.id===d.id);if(!s)return render();s.loc=s.loc==='frz'?'gel':'frz';save('kitchen');render()},
 dec:d=>{if(S.example)return toast('Dados de exemplo.');const s=S.kit.stock.find(x=>x.id===d.id);if(!s)return render();s.left--;S.kit.stock=S.kit.stock.filter(x=>x.left>0);save('kitchen');render()},
 newrec:()=>openRec(),
 ingadd:d=>{recSync();SH.ing.push([d.n,100]);SH.q='';drawRec()},ingdel:d=>{recSync();SH.ing.splice(+d.i,1);drawRec()},
 recsave:()=>{recSync();if(!SH.name.trim()||!SH.ing.length)return toast('Dê um nome e inclua ao menos um ingrediente.');(S.kit.recipes=S.kit.recipes||[]).push({id:'u-'+uid(),name:SH.name.trim().slice(0,80),y:SH.y,ing:SH.ing.filter(x=>x[1]>0),custom:1});save('kitchen');toast('Receita salva');closeSheet()},
 delrec:d=>{S.kit.recipes=S.kit.recipes.filter(r=>r.id!==d.id);save('kitchen');render()},
 delprod:d=>{S.kit.products=S.kit.products.filter(p=>p.id!==d.id);save('kitchen');render()},
 genshop:()=>{leaveExample();const gen=genShopItems(),its=S.shop.items||[];S.shop.items=its.filter(i=>i.src!=='plano'||i.done).concat(gen.filter(g=>!its.some(i=>i.done&&i.src==='plano'&&i.name===g.name&&i.when===g.when)));save('shop');toast(gen.length?`${gen.length} itens do plano na lista`:'O plano da semana não pede compras agora');go('compras')},
 ck:d=>{const i=(S.shop.items||[]).find(x=>x.id===d.id);if(!i)return;i.done=!i.done;const w=tripKey(i,today());
   keepSpentOnBought(S.shop.items.filter(x=>tripKey(x,today())===w)); // o valor pago da ida nunca fica em item por comprar
   if(S.tripEdit===w)S.tripEdit=null;if(!S.example)save('shop');render()},
 tripedit:d=>{S.tripEdit=d.w;render();const el=document.getElementById('ts-'+d.w);if(el){el.focus();el.select()}},
 clearshop:()=>{leaveExample();S.shop.items=(S.shop.items||[]).filter(i=>!i.done);save('shop');render()},
 usetdee:d=>{const p=Object.assign({sex:'f',age:30,h:165,w:65,act:1.375,goal:0},S.profile||{});p.tdee=+d.n;p.t=calc(p);p.started=true;S.profile=p;save('profile');toast('Metas recalculadas com o gasto estimado');render()},
 // Tela de entrada: descartar a cópia que espera a conta voltar (só a chave do Manga).
 waitask:()=>redrawWait(true,'#lg-wait [data-a="waitkeep"]'),waitkeep:()=>redrawWait(false,'#lg-wait [data-a="waitask"]'),
 waitdrop:()=>{if(started)return;wipeLocal();$('#lg-wait')?.remove();toast('Alterações descartadas deste aparelho.');$('#lg-e')?.focus()},
 wipe:d=>{if(!d.sure){const b=$('[data-a="wipe"]');b.dataset.sure='1';b.textContent='Toque de novo para apagar tudo';return}
   const ids=['profile','weights','kitchen','shop',...Object.keys(S.days).map(k=>'d-'+k)];S.profile=null;S.days={};S.weights={};S.kit={recipes:[],stock:[],products:[]};S.shop={items:[]};S.example=false;wipeLocal();
   ids.forEach(i=>{WIPED.add(i);(col?dirty:touched).add(i);hora(i)});cacheLocal();if(col)flush();toast('Dados apagados');go('hoje')} // sem conexão, o pedido de apagar fica na cópia e segue quando a conta responder
};
/* Sem conta, a tela de entrada só responde ao aviso da cópia que espera: nada que registre roda sem ter onde guardar (MANGA-2). */
const FORA=new Set(['waitask','waitkeep','waitdrop']);
document.addEventListener('click',ev=>{const s=$('#sheet');if(ev.target===s)return closeSheet();const b=ev.target.closest('[data-a]');if(!b||b.disabled||(!started&&!FORA.has(b.dataset.a)))return;const f=Object.hasOwn(ACT,b.dataset.a)?ACT[b.dataset.a]:null;if(f)f(b.dataset)});
document.addEventListener('input',ev=>{const t=ev.target;
  if(t.id==='q'){SH.q=t.value;drawRes()}else if(t.id==='qty'){SH.qty=num(t.value);pv()}else if(t.id==='ed-g')edPv()
  else if(t.id==='rc-q'){SH.q=t.value;drawRecRes()}else if(t.id&&t.id.startsWith('g-'))goalsOut()});
document.addEventListener('change',async ev=>{const t=ev.target;if(t.id==='ai-file'&&t.files[0]){const A=SH;A.ai.text=$('#ai-note')?.value||'';A.ai.blob=await shrink(t.files[0]);if(A.ai.url)URL.revokeObjectURL(A.ai.url);A.ai.url=URL.createObjectURL(A.ai.blob);A.ai.err='';if(SH===A)drawAddBody()}else if(t.id&&t.id.startsWith('g-'))goalsOut()});
document.addEventListener('submit',ev=>{ev.preventDefault();const f=ev.target.dataset.f;if(!started&&f!=='login')return;
  if(f==='ean')return gotEAN($('#ean-in').value);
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
  else if(f==='weight'){const w=num($('#w-new').value);if(w<25||w>350)return toast('Informe o peso em kg.');leaveExample();S.weights[today()]=r1(w);save('weights');toast('Peso registrado');render()}
  else if(f==='goals'){const p=readGoals();if(!(p.age>10&&p.h>100&&p.w>30))return toast('Preencha idade, altura e peso.');leaveExample();p.t=calc(p);p.started=true;S.profile=p;save('profile');toast('Metas salvas');go('hoje')}});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&SH)closeSheet()});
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
function reset(){col=null;dirty.clear();touched.clear();AT.clear();clearTimeout(ftimer);sending=null;USER=null;started=false;SH=null;PEND_AT=0;BUSCA='';BASE.clear();WIPED.clear();OLD.clear();WROTE=NEWS=false;clearTimeout(ptimer);const s=$('#sheet');s.hidden=true;s.innerHTML='';
  Object.assign(S,{profile:null,days:{},weights:{},kit:{recipes:[],stock:[],products:[]},shop:{items:[]},real:null,tripEdit:null,view:'hoje',date:today(),example:false,sync:'local'})}
/* Saiu da conta.
   - Pelo botão Sair, desta aba ou de outra (byButton): sai do aparelho o que a conta já tem e o que a pessoa leu no aviso
     e aceitou perder. O que outra aba guardou depois do aviso fica à espera da conta (LEO-17).
   - Por fora (outra aba, Aranda ou Real no mesmo endereço, sessão vencida): se há alteração por enviar, fica no aparelho
     só o que falta enviar (dropIdleCopy), marcado com o id da conta e a data; é enviado quando a mesma conta voltar,
     descartado se outra entrar e descartado depois de COPY_WAIT_DAYS dias. Sem nada por enviar, tudo é apagado.
   Depois da própria cópia, enxuga a do Real e a do Aranda (vizinhos.js): sai do aparelho o que a conta já tem e fica o
   que falta enviar. Não segura a tela de entrada, e só acontece com a sessão de fato encerrada. */
function leave(byButton){let docs=[],say=null;
  if(LEAVING){docs=ACCEPTED.docs;markByButton(USER,ACCEPTED.de);say={by:'botao',uid:USER,t:Date.now(),de:ACCEPTED.de,docs};leavingUi(false)}
  else if(byButton){const m=readMark(),{antes,depois}=separaPelaHora(pendReal(),AT,m?.de??m?.t); // outra aba apertou Sair: o que esta alterou depois do aviso de lá fica (LEO-17)
    docs=[...antes.map(id=>[id,textoDoDoc(id,have(id),WIPED.has(id))]),...(HEARD?.uid===USER?HEARD.docs:[])];dirty.clear();touched.clear();sending=null;depois.forEach(id=>dirty.add(id));tabCache()}
  else if(USER&&pendReal().length){cacheLocal();LEFT={at:new Map(AT),wiped:new Set(WIPED)}}
  const left=LEFT;reset();LEFT=left;HEARD=null;
  if(byButton)wipeAccepted(docs);else dropIdleCopy();
  if(say)byeSay(say); // só depois de apagar: outra aba que tenha lido a cópia antes e regravado agora limpa também
  showLogin();enxugarVizinhos('manga')}
let ACCEPTED={de:0,docs:[]}; // o retrato do que a pessoa aceitou perder nesta saída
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
  try{if(col&&dirty.size&&!sure)await flush();ret=retrato();fora=await pendingInOtherTabs(before);viz=ficaGuardado(await filaNosVizinhos('manga',u))}finally{BUSYOUT=false}
  if(USER!==u||!started||SH!==sh)return; // saiu por fora, ou tocou em "Ficar", enquanto perguntava
  const n=pendReal().length,shown=sure?sh.out:null;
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
  if(started)return;LEFT=HEARD=null;started=true;USER=uid;SINCE=Date.now();$('#nav').hidden=false;loadLocal(uid);adoptTabs(); // o que outra aba deixou por enviar entra antes de decidir o dia de exemplo
  // Sem os dados inteiros neste aparelho, a tela diz que está buscando; o dia de exemplo espera a conta dizer que é vazia (initRemote).
  if(WHOLE!=='all')BUSCA='busca';else if(semNada()){S.example=true;buildExample()}
  S.view=hashView();render();if(NOTICE){toast(NOTICE,7000);NOTICE=''}initRemote(uid).catch(()=>{})}
if(!supabase){$('#scroll').innerHTML='<div class="login"><h1 class="h1">Configuração pendente</h1><p class="mut">Falta informar o projeto Supabase em web/.env. Veja o README.</p></div>';$('#nav').hidden=true}
else{supabase.auth.onAuthStateChange((ev,s)=>{if(s)start(s.user.id);else if(ev==='SIGNED_OUT')leave(LEAVING||byButtonMark());else if(ev==='INITIAL_SESSION'){dropIdleCopy();showLogin();enxugarVizinhos('manga')}})} // abriu sem sessão: cópia sem nada por enviar é apagada, aqui e nos vizinhos
