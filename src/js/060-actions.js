/* ===== Дії: введення, кнопки, збереження, гарячі клавіші, перегляди ===== */
function openSheet(){document.body.classList.add('sheet');}
function closeSheet(){document.body.classList.remove('sheet');}
$('mbarOpen').onclick=openSheet;$('mbarText').onclick=openSheet;$('closeSheet').onclick=closeSheet;
$('mbarCopy').onclick=()=>copyAll();
$('mbarNav').onclick=()=>openNavSheet();

const REF_LAT={А:'A',В:'B',С:'C',Е:'E',Н:'H',І:'I',К:'K',М:'M',О:'O',Р:'P',Т:'T',Х:'X'}; /* кирилиця, схожа на латиницю */
function fmtRef(v){const s=v.toUpperCase().replace(/[АВСЕНІКМОРТХ]/g,c=>REF_LAT[c]).replace(/[^0-9A-Z]/g,'');fmtRef.extra=s.length>16;return s.slice(0,16).replace(/(.{4})(?=.)/g,'$1-');}
$('pRef').addEventListener('input',e=>{const f=fmtRef(e.target.value);if(f!==e.target.value)e.target.value=f;
  const m=$('refMsg');if(!f){m.textContent='';m.className='msg';}else if(fmtRef.extra){m.textContent='Зайві символи — перевірте номер';m.className='msg warn';}else if(!REF_RE.test(f)){m.textContent='Неповний номер';m.className='msg warn';}else{m.textContent='Формат правильний';m.className='msg ok';}renderSide();});
$('pName').addEventListener('input',()=>{tick('text');const name=norm($('pName').value);const hit=byName(name).slice().sort((a,b)=>b.ts-a.ts)[0];
  if(hit&&!$('pAge').value&&!/міс|дн/.test(hit.age||'')&&!hit.example){const yrs=Math.floor(((Date.parse($('pDate').value||today())-Date.parse(hit.date||today()))/864e5)/365.25);const a0=num(hit.age);$('pAge').value=isFinite(a0)&&/^\d+$/.test(String(hit.age).trim())&&yrs>0?String(a0+yrs):(yrs>0?'':hit.age||'');if(yrs>0&&$('pAge').value)setTimeout(()=>toast(`Вік — з запису від ${fmtD(hit.date)} + ${yrs} ${plural(yrs,'рік','роки','років')}. Перевірте`),30);} /* старий запис — вік з поправкою на роки */ /* вік у міс./дн. змінюється — не підставляти старий */if(hit&&!$('pSex').value)$('pSex').value=hit.sex||'';
  S.prevId=findPrev();renderPrev();renderSide();});
$('pCount').addEventListener('input',()=>{S.countManual=true;syncCount();saveDraftSoon();});
$('cntAuto').onclick=()=>{tick();S.countManual=false;syncCount();};
function samePtAsk(){if(!$('pName').value.trim()){toast('Спершу введіть ПІБ пацієнта');$('pName').focus();return;}
  if(!editingId&&(S.manual!=null||Object.values(S.zones).some(z=>z.st==='c')||S.concl.length)&&!confirm('Поточний протокол ще не збережено («Зберегти протокол»). Почати нове дослідження цьому пацієнту?'))return;sameStudyPatient();}
$('samePtMenu').onclick=samePtAsk;$('newPtMenu').onclick=()=>$('newPatient').click();
$('samePtTop').onclick=samePtAsk;
['pAge','pSex','pDept','pRefDoc','pNum','pDate','pEed'].forEach(id=>$(id).addEventListener('input',()=>{tick('text');renderSide();}));
['conclFree','recFree'].forEach(id=>$(id).addEventListener('input',()=>{tick('text');renderSide();renderNav();}));
/* вік із дати народження: «12.03.1954», «12031954» або рік «1954» */
function ageFromBirth(v,ref){
  v=String(v||'').trim();let d,m,y;let mt=/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2}|\d{4})$/.exec(v)||/^(\d{2})(\d{2})(\d{4})$/.exec(v);
  const R=new Date((ref||today())+'T12:00:00');
  if(mt){d=+mt[1];m=+mt[2];y=+mt[3];if(y<100)y+=y>R.getFullYear()%100?1900:2000;}
  else if(/^(18|19|20)\d{2}$/.test(v)){y=+v;const a=R.getFullYear()-y;
    if(a<0)return {err:`Рік народження ${y} — пізніше за дату знімка. Перевірте.`};if(a>120)return {err:`Рік народження ${y} — вік понад 120 років. Перевірте.`};
    return {age:a,approx:true,y};}
  else return null;
  const B=new Date(y,m-1,d,12);if(m<1||m>12||B.getMonth()!==m-1||B.getDate()!==d)return {err:`Дати ${pad(d)}.${pad(m)}.${y} не існує. Перевірте.`};
  if(B>R)return {err:`Дата народження ${pad(d)}.${pad(m)}.${y} — пізніше за дату знімка. Перевірте.`};
  let a=R.getFullYear()-y;if(R.getMonth()+1<m||(R.getMonth()+1===m&&R.getDate()<d))a--;
  if(a>120)return {err:`Вік понад 120 років — перевірте дату народження.`};
  if(a<1){let mo=(R.getFullYear()-y)*12+R.getMonth()-(m-1);if(R.getDate()<d)mo--;mo=Math.max(0,mo);
    return {age:mo?`${mo} міс.`:`${Math.max(0,Math.round((R-B)/864e5))} дн.`,d:`${pad(d)}.${pad(m)}.${y}`};}
  return {age:a,d:`${pad(d)}.${pad(m)}.${y}`};
}
function applyBirth(){const i=$('pAge');const r=ageFromBirth(i.value,$('pDate').value);const msg=$('ageMsg');
  if(!r)return false;msg.classList.toggle('bad',!!r.err);if(r.err){msg.textContent=r.err;msg.hidden=false;return false;}
  i.value=String(r.age);msg.textContent=r.approx?`Вік ${ageStr(r.age)} — за роком народження ${r.y} (приблизно, ±1 рік)`:`Вік ${ageStr(r.age)} — дата народження ${r.d}`;msg.hidden=false;
  tick('text');renderSide();return true;}
$('pAge').addEventListener('blur',applyBirth);
/* ЕЕД: «0.35» → «0,35», без «мЗв»; ПІБ з малої → з великої */
$('pEed').addEventListener('blur',e=>{const v=e.target.value.trim().replace(/\s*м?зв\.?$/i,'').replace('.',',');if(v!==e.target.value){e.target.value=v;renderSide();}});
function capName(v){return v.replace(/[\p{L}’'’-]+\.?/gu,w=>{if(w!==w.toLowerCase())return w;if(/^\p{L}\.$/u.test(w))return w.toUpperCase();return w.split('-').map(x=>x?x[0].toUpperCase()+x.slice(1):x).join('-');});}
$('pName').addEventListener('blur',e=>{const v=capName(e.target.value);if(v!==e.target.value){e.target.value=v;renderSide();}});
$('pAge').addEventListener('input',()=>{$('ageMsg').hidden=true;});
/* Enter переводить далі: ПІБ → вік → № → дата → ЕЕД → проєкції / перша зона */
const ENTER_NEXT=['pName','pAge','pNum','pDate','pEed'];
function focusAfterPatient(){if(!isPhone()&&screenNow()==='laptop'&&isFolded('sec-study'))setFold('sec-study',false);
  if(SET.autoFold!==false&&!isPhone()&&(screenNow()==='laptop'||(matchMedia('(pointer:coarse)').matches&&innerHeight<900))&&$('pName').value.trim()&&!isFolded('sec-patient')){setFold('sec-patient',true);toast('Дані пацієнта згорнуто в рядок — клік, щоб змінити');}
  const pc=$('projChips');const c=!pc.hidden&&pc.querySelector('.chip');if(c){c.focus();c.scrollIntoView({block:'nearest'});return;}
  const z=document.querySelector('#zones .seg button');if(z){z.focus();z.scrollIntoView({block:'nearest'});}}
ENTER_NEXT.forEach((id,i)=>$(id).addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.isComposing)return;e.preventDefault();
  if(id==='pAge')applyBirth();
  const nx=ENTER_NEXT[i+1];if(nx){const n=$(nx);n.focus();if(n.select&&n.type!=='date')n.select();}else focusAfterPatient();}));
$('urgBtn').onclick=()=>{tick();S.urgent=!S.urgent;renderAll();toast(S.urgent?'Позначено: терміново':'Мітку «Терміново» знято');};
$('conclKeep').onclick=()=>{const v=$('conclFree').value;if(!v.trim()){$('conclFree').focus();toast('Спершу введіть текст висновку');return;}tick();addToList('concl',v);$('conclFree').value='';renderAll();toast('Висновок запам’ятовано як кнопку');};
$('recKeep').onclick=()=>{const v=$('recFree').value;if(!v.trim()){$('recFree').focus();toast('Спершу введіть текст рекомендації');return;}tick();addToList('rec',v);$('recFree').value='';renderAll();toast('Рекомендацію запам’ятовано як кнопку');};
$('flowChk').addEventListener('change',e=>{SET.flow=e.target.checked;saveSet();});
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>{const t=$(b.dataset.go);if(t)t.scrollIntoView({block:'start',behavior:calm()?'auto':'smooth'});}));

function allNorm(force){
  const ae=document.activeElement;if(ae&&ae.id==='ptext')ae.blur(); /* інакше текст на екрані не перемалюється і лікар бачить старий висновок */
  const nch=visibleZones().filter(d=>S.zones[d.id]&&S.zones[d.id].st==='c').length;
  if(!force&&(S.manual!=null||S.urgent)){ /* ручну правку тексту не скидати мовчки; змінені зони повертає Ctrl+Z */openDlg(box=>{dlgHead(box,'Норма всюди?');box.append(el('p',null,`Буде скинуто: ${nch?`${nch} ${plural(nch,'змінену зону','змінені зони','змінених зон')}, `:''}висновки${S.manual!=null?', ручну правку тексту':''}${S.status?', вибраний статус':''}${S.urgent?', «Терміново»':''}. Повернути — Ctrl+Z.`));
    const r=el('div',{class:'trow'});const y=el('button',{type:'button',class:'btn primary','data-autofocus':''},'Так, норма всюди');y.onclick=()=>{closeDlg();allNorm(true);};const n=el('button',{type:'button',class:'btn'},'Ні');n.onclick=closeDlg;r.append(y,n);box.append(r);});return;}
  tick();visibleZones().forEach(d=>S.zones[d.id]={st:'n',sel:{}});S.concl=[];S.dismissed=[];S.open=null;S.manual=null;S.manualHtml=null;S.status=null;S.urgent=false;$('conclFree').value='';foldLaptopSetup();renderAll();toast(S.recs&&S.recs.length?'Норму виставлено. Рекомендації лишились — перевірте':nch?`Норму виставлено (скинуто ${nch} ${plural(nch,'зону','зони','зон')}). Повернути: Ctrl+Z`:'Норму виставлено в усіх зонах');}
$('allNorm').onclick=()=>allNorm();
/* дата, яку програма поставила сама (сьогодні): після півночі потік ФГ переходить на нову дату */
let autoDay=today();
function newPatient(keep){
  hist=hist.slice(-1);future=[]; /* лише крок «повернути попереднього пацієнта» цілком; давніша історія іншого пацієнта не змішується з новим */
  let date=keep?$('pDate').value:today();if(keep&&date===autoDay&&autoDay!==today()){date=today();newPatient.dayNote=' Нова доба — дата знімка '+fmtD(date)+'.';}if(date===today())autoDay=date;const eedKeep=$('pEed').value;
  S=blank(S.study);editingId=null;editZone=null;editList=null;
  ['pName','pAge','pRef','pRefDoc','conclFree','recFree','pDept'].forEach(i=>$(i).value='');$('pSex').value='';$('pCount').value='1';
  $('pDate').value=date;setEedDefault();if(keep&&eedKeep)$('pEed').value=eedKeep;$('pNum').value=nextNum();$('refMsg').textContent='';
  clicks=0;t0=null;tDone=null;store.del(DRAFT_KEY);firstPaint=true;$('ageMsg').hidden=true;if(isFolded('sec-patient'))setFold('sec-patient',false);renderAll();
  setTimeout(()=>{if(!$('view-desc').hidden&&window.innerWidth>760){$('pName').focus();}},0);
}
/* ще одне дослідження тому самому пацієнту (напр. ОГК + коліно): окремий протокол, № і ЕЕД, дані пацієнта лишаються */
function sameStudyPatient(){
  pushHist('click');const keep={};['pName','pAge','pSex','pDept','pRefDoc','pDate'].forEach(i=>keep[i]=$(i).value);const wasNum=num($('pNum').value),unsaved=!editingId;
  newPatient(true);Object.keys(keep).forEach(i=>$(i).value=keep[i]);setEedDefault();$('pNum').value=nextNum();if(!$('pNum').value&&isFinite(wasNum))$('pNum').value=String(wasNum+1);S.prevId=findPrev();renderAll();
  if(isFolded('sec-study'))setFold('sec-study',false);$('sec-study').scrollIntoView({block:'start',behavior:calm()?'auto':'smooth'});setTimeout(()=>{const t=document.querySelector('#studyTabs [aria-selected="true"],#studyTabs button');if(t)t.focus({preventScroll:true});},300);toast(unsaved?'Той самий пацієнт — виберіть вид дослідження. Попередній протокол не збережено — Ctrl+Z повертає':'Той самий пацієнт — виберіть вид дослідження');
}
function unsavedWork(){if(editingId){const r=A.find(x=>x.id===editingId);return !!(r&&r.text!==protocolText());}return !!(S.printedAt||S.manual!=null||Object.values(S.zones).some(z=>z&&z.st==='c')||S.concl.length||String($('conclFree').value||'').trim());}
$('newPatient').onclick=e=>{if(!(e&&e.force)&&unsavedWork()){const pr=!!S.printedAt&&!editingId;openDlg(box=>{dlgHead(box,'Протокол не збережено');
    box.append(el('p',null,pr?'Цей протокол уже надруковано, але в архів він не потрапив. Збережіть його, щоб він був у журналі.':'Поточний протокол не збережено в архів.'));
    const r=el('div',{class:'trow'});const sv=el('button',{type:'button',class:'btn primary','data-autofocus':''},'Зберегти');sv.onclick=()=>{closeDlg();done();};
    const go=el('button',{type:'button',class:'btn'},'Не зберігати — новий пацієнт');go.onclick=()=>{closeDlg();$('newPatient').onclick({force:true});};
    const no=el('button',{type:'button',class:'btn'},'Скасувати');no.onclick=closeDlg;r.append(sv,go,no);box.append(r);setTimeout(()=>sv.focus(),0);});return;} /* надрукований чи змінений протокол не зникає мовчки */
  pushHist('click');const d0=$('pDate').value,keepD=!!newPatient.dateManual&&d0===newPatient.dateManual;newPatient(false);if(keepD)$('pDate').value=d0;toast(keepD?`Новий пацієнт. Дата знімка лишилась ${fmtD(d0)} — змініть, якщо треба`:'Новий пацієнт. Попередній стан можна повернути: Ctrl+Z');};
/* лікар описує вчорашні (нічні) знімки — вибрана вручну дата лишається для наступного пацієнта */
newPatient.dateManual='';$('pDate').addEventListener('change',()=>{newPatient.dateManual=$('pDate').value!==today()?$('pDate').value:'';}); /* лише значення, вибране вручну, не дата відкритого з архіву */
$('navUndo').onclick=undo;$('navRedo').onclick=redo;
$('blankSel').addEventListener('change',e=>{tick();S.blank=e.target.value;renderSide();});
$('saveTpl').onclick=()=>{closeSheet();$('tplSave').hidden=false;$('sec-zones').scrollIntoView({block:'start',behavior:calm()?'auto':'smooth'});setTimeout(()=>$('tplName').focus(),300);};
$('tplSaveCancel').onclick=()=>{$('tplSave').hidden=true;};
$('tplSaveOk').onclick=()=>{const n=$('tplName').value.trim();if(!n){$('tplName').focus();return;}
  TPL=TPL.filter(t=>!(t.study===S.study&&t.name===n));
  TPL.push({name:n,study:S.study,data:clone({zones:S.zones,concl:S.concl,recs:S.recs,proj:S.proj,obj:S.obj,dept:S.dept,skull:S.skull}) /* без боку й вимірів: це дані конкретного пацієнта */});
  if(S.manual!=null)setTimeout(()=>toast('Увага: ручні правки тексту в шаблон не потрапляють — лише вибрані кнопки'),1500);
  saveTpl();$('tplName').value='';$('tplSave').hidden=true;renderTpl();toast('Шаблон збережено');};
function copyAll(){copyText(protocolText(),'Протокол');if(hasGaps())setTimeout(()=>toast('Увага: у тексті є незаповнені пропуски «__»'),1200);}
$('copyAll').onclick=copyAll;
$('copyDesc').onclick=()=>{if(S.manual!=null){copyText(manualDesc(),'Опис');return;}const P=protocol();copyText([P.ref,P.body.map(x=>x.t).join(' ')].join('\n'),'Опис');};
$('copyConcl').onclick=()=>{const m=manualPart(/^Rö-ч:\s*/);copyText(m!=null?m:conclText().t.replace(/^Rö-ч:\s*/,''),'Висновок');};
$('copyRec').onclick=()=>{const m=manualPart(/^Рекомендовано:\s*/);const t=m!=null?(m?'Рекомендовано: '+m:''):recText();if(!t){toast('Рекомендацій немає');return;}copyText(t.replace(/^Рекомендовано:\s*/,''),'Рекомендації');};
$('pfsBtn').onclick=()=>{const o=['s','m','l','xl'];SET.pfs=o[(o.indexOf(SET.pfs)+1)%o.length];saveSet();applyLook();toast({s:'Текст протоколу: менший',m:'Текст протоколу: звичайний',l:'Текст протоколу: більший',xl:'Текст протоколу: великий'}[SET.pfs]);if(paperView)renderSide();};
/* меню «▾» і «⋯»: закриваються після вибору або кліку поза ними */
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('[data-keep]'))return;document.querySelectorAll('details.menu[open]').forEach(d=>{if(!d.contains(e.target)||(e.target.closest('.mpop button')&&!e.target.closest('[data-keep]')))d.open=false;});});
window.addEventListener('resize',()=>{if(paperView){clearTimeout(window.__rz);window.__rz=setTimeout(renderSide,200);}});

/* Word і LibreOffice */
function groupsOf(units){const groups=[];units.forEach(u=>{const g=groups[groups.length-1];if(g&&g.p===u.p)g.t.push(u.t);else groups.push({p:u.p,c:u.c,t:[u.t]});});return groups;}
const fileBase=()=>`Rö_${($('pName').value.trim()||'протокол').normalize('NFC').slice(0,60).replace(/[^\p{L}\p{N}]+/gu,'_')}_${$('pDate').value||today()}`;
$('wordBtn').onclick=()=>saveDocx();
$('odtBtn').onclick=()=>saveOdt();

/* Готово → архів */
function done(){const w=checks();if(w.length){renderChecks(true);openSheet();$('checkBox').scrollIntoView({block:'nearest'});$('checkSum').focus(); /* читач екрана чує, що збереження зупинила перевірка */return;}doSave();}
$('doneBtn').onclick=done;
function dueFrom(texts,base){
  const W={один:1,одну:1,два:2,дві:2,три:3,чотири:4,шести:6,вісім:8,дванадцять:12,півтора:1.5,півтори:1.5,пять:5,'п’ять':5,"п'ять":5,шість:6,сім:7,десять:10,чотирнадцять:14,пів:0.5};
  const SUF={дн:'|і|ів|я|ень',доб:'|а|и|у',діб:'',тиж:'день|дні|ні|нів|ня',міс:'|яць|яці|яців|ця|яця',рік:'',рок:'у|и|ів'};
  const addMonths=(b,n)=>{const d=new Date(b+'T12:00'),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,last));return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}; /* 31.01 + 1 міс → 28.02, не 03.03 */
  for(const t of texts){const re=/через\s+(\d+(?:[.,]\d+)?|[а-яіїє’']+)?\s*(?:[–-]\s*\d+\s*)?(дн|доб|діб|тиж|міс|рік|рок)([а-яіїєґ]*)/gi;let m;
    while((m=re.exec(t))){ /* усі «через …» у рядку: «через місцевий набряк; контроль через 2 тижні» */
      if(!new RegExp('^('+SUF[m[2].toLowerCase()]+')$','i').test(m[3]))continue; /* «через місце…», «через дно…» — не термін */
      let n=m[1]?(/^\d/.test(m[1])?Number(m[1].replace(',','.')):W[m[1].toLowerCase()]):1;if(n==null||!isFinite(n))continue;const u=m[2].toLowerCase();
      if(/^р[іо]/.test(u)&&n===0.5)return addMonths(base,6);
      if(/^міс/.test(u)&&n===1.5){const d=addMonths(base,1);return addDays(d,15);}
      if((/^міс/.test(u)||/^р[іо]/.test(u))&&Number.isInteger(n))return addMonths(base,n*(/^міс/.test(u)?1:12)); /* календарні місяці */
      const mult=/^тиж/.test(u)?7:/^міс/.test(u)?30:/^р[іо]/.test(u)?365:1;return addDays(base,Math.round(n*mult));}
    const h=/через\s+пів\s*(року|рок|міс)/i.exec(t);if(h)return /^р/i.test(h[1])?addMonths(base,6):addDays(base,15);}
  return '';
}
/* без папки даних (телефон, Firefox) копія архіву робиться лише вручну — раз на день нагадуємо */
function backupNudge(){if(folderOK()||SET.lastBackup===today()||SET.nudged===today())return;const n=A.filter(r=>!r.example).length;if(n<3)return;
  SET.nudged=today();store.set(SET_KEY,SET);const show=()=>{if(!$('dlg').hidden||!$('lockScr').hidden||Date.now()-lastKeyAt<4000){setTimeout(show,3000);return;} /* не перебивати набір наступного пацієнта */openDlg(box=>{dlgHead(box,'Копія архіву');
    box.append(el('p',null,`В архіві ${n} ${plural(n,'протокол','протоколи','протоколів')}, і вони зберігаються лише в цьому браузері. ${SET.lastBackup?'Останню копію збережено '+fmtD(SET.lastBackup)+'.':'Копію ще не зберігали.'}`));
    box.append(el('p',{class:'note'},FOLDER_SUPPORTED?'Найкраще — підключити папку даних: тоді копії робляться самі.':'На цьому пристрої копії самі не робляться — збережіть файл і перешліть собі або на ПК.'));
    const r=el('div',{class:'trow'});const s=el('button',{type:'button',class:'btn primary',id:'nudgeSave'},'Зберегти копію зараз');s.onclick=()=>{closeDlg();$('backupBtn').click();};
    r.append(s);if(FOLDER_SUPPORTED){const f=el('button',{type:'button',class:'btn'},'Підключити папку');f.onclick=()=>{closeDlg();showView('settings');};r.append(f);}
    const l=el('button',{type:'button',class:'btn'},'Пізніше');l.onclick=closeDlg;r.append(l);box.append(r);});};setTimeout(show,900);}
let lastKeyAt=0;document.addEventListener('keydown',()=>{lastKeyAt=Date.now();},true);
function doSave(mode){
  const P=protocol();const text=protocolText();const units=currentUnits();const date=$('pDate').value||today();
  let prev=editingId&&A.find(r=>r.id===editingId);
  /* інший ПІБ поверх збереженого (не натиснули «Новий пацієнт») — спитати: новий протокол чи виправлення запису */
  if(prev&&!mode&&norm(prev.name)!==norm($('pName').value)){const pv=prev;const tail=t=>String(t||'').split('\n').slice(1).join('\n');const same=tail(pv.text)===tail(protocolText())&&String(pv.age||'').trim()===$('pAge').value.trim()&&String(pv.sex||'')===String($('pSex').value||''); /* інший вік чи стать — це інший пацієнт */ /* опис той самий — схоже на описку; змінено — схоже на іншого пацієнта */openDlg(box=>{dlgHead(box,'Інший пацієнт?');
    box.append(el('p',null,`Цей протокол уже збережено як «${pv.name||'без ПІБ'}»${pv.num?`, № ${pv.num}`:''}. Тепер у полі ПІБ — «${$('pName').value.trim()||'порожньо'}».`));
    const ul=el('ul',{class:'steps'});ul.append(el('li',null,'«Новий протокол» — це інший пацієнт: попередній протокол лишиться в архіві. Перевірте № знімка.'),el('li',null,same?'«Виправити ПІБ» — описка в збереженому протоколі: запис оновиться.':`«Виправити ПІБ» — замінить збережений протокол «${pv.name||'без ПІБ'}» новим. ${tail(pv.text)!==tail(protocolText())?'Опис змінено':'Змінено вік чи стать'} — схоже, це інший пацієнт.`));box.append(ul);
    const r=el('div',{class:'trow'});const nw=el('button',{type:'button',class:'btn'+(same?'':' primary')},'Новий протокол');nw.onclick=()=>{closeDlg();editingId=null;S.printedSig=null;S.printedAt=null; /* новий протокол ще не друкували */
      if($('pNum').value.trim()===String(pv.num||'').trim()){const nx=nextNum();if(nx){$('pNum').value=nx;doSave.note=' № знімка змінено на '+nx+' — перевірте.';}}renderAll();done();};
    const up=el('button',{type:'button',class:'btn'+(same?' primary':'')},'Виправити ПІБ');up.onclick=()=>{closeDlg();doSave('update');};r.append(...(same?[up,nw]:[nw,up])) /* основна дія — першою, як в інших діалогах */;box.append(r);setTimeout(()=>(same?up:nw).focus(),0); /* Enter: опис той самий — виправити описку; змінено — новий протокол (нічого не знищує) */});return;}
  if(mode==='new'){prev=null;editingId=null;}
  const rec={file:(prev&&prev.file)||'',created:prev?(prev.created||prev.ts):Date.now(),id:editingId||('r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)),ts:Date.now(),date,num:$('pNum').value.trim(),
    name:$('pName').value.trim(),age:$('pAge').value.trim(),sex:$('pSex').value,dept:$('pDept').value.trim(),ref:$('pRef').value.trim(),
    study:S.study,what:headerLine().replace(/^На\s*/,'').replace(/ від .*$/,''),eed:$('pEed').value.trim(),
    concl:S.manual!=null?(manualPart(CONCL_RE)||''):P.concl.t.replace(/^Rö-ч:\s*/,''),text,units,doc:docData(),blank:curBlank(),
    ctrlDue:dueFrom(S.manual!=null?[manualPart(/^Рекомендовано:\s*/)||''].concat(S.manual.split('\n').filter(l=>/контрол/i.test(l))):recList(),date),ctrlDone:prev?!!prev.ctrlDone:false,urgent:!!S.urgent,status:statusOf(),count:Math.max(1,+$('pCount').value||1),notified:prev?!!prev.notified:false,printed:S.printedSig?true:(prev?!!prev.printed:false),printedSig:S.printedSig||(prev&&prev.printedSig)||null,printedAt:S.printedAt||(prev&&prev.printedAt)||null,pilot:pilotStamp(prev),state:clone(S),fields:fieldsObj()};
  if(aDeleted.has(rec.id)){aDeleted.delete(rec.id);store.set(DEL_KEY,[...aDeleted]);} /* збережений знову після видалення — не зникає */
  const i=A.findIndex(r=>r.id===rec.id);if(i>=0)A[i]=rec;else A.push(rec);
  const n=num(rec.num);const ty=today().slice(0,4),yr0=(SET.lastNumYear||'')>ty?'':(SET.lastNumYear||''); /* рік з майбутнього (описка чи годинник) не блокує нумерацію */
  if(isFinite(n)&&date.slice(0,4)<=ty&&date.slice(0,4)>=yr0&&(SET.lastNumYear>ty||SET.lastNumYear!==date.slice(0,4)||!isFinite(num(SET.lastNum))||n>=num(SET.lastNum))){ /* правка протоколу минулого року не скидає нумерацію */SET.lastNum=String(n);SET.lastNumYear=date.slice(0,4);store.set(SET_KEY,SET);}
  saveA();audit(prev?'protocol_updated':'protocol_saved');store.del(DRAFT_KEY);renderNames();updCtrlBadge();folderSaveProtocol(rec);
  if(S.study==='fg'&&SET.flow){const nx=nextNum();closeSheet();newPatient(true);hist=[];future=[]; /* збережене вже в архіві — Ctrl+Z не повертає його як незбережену копію */renderAll();$('pName').focus();toast(`Збережено. Наступний пацієнт${nx?' — № '+nx:''}.${newPatient.dayNote||''}`);newPatient.dayNote='';return;}
  editingId=rec.id;tDone=Date.now();renderChecks();renderMeter();const note=doSave.note||'';doSave.note='';toast((i>=0?'Протокол оновлено в архіві':'Збережено в архів')+note+(rec.urgent&&!rec.notified?'. Терміново: повідомте лікаря й позначте «Повідомлено» в архіві':''));backupNudge();usbNudge();
}

function acceptSugs(){const sg=suggestions().filter(([t])=>!S.concl.includes(t)&&!S.dismissed.includes(t));if(!sg.length){toast('Підказок висновку немає');return;}tick();sg.forEach(([t])=>S.concl.push(t));renderAll();toast('Прийнято: '+sg.map(x=>x[0]).join('; '));}
/* гарячі клавіші — як у «Первинному огляді» */
document.addEventListener('keydown',e=>{
  if(!$('lockScr').hidden)return; /* під екраном блокування гарячі клавіші не змінюють протокол */
  const mod=e.ctrlKey||e.metaKey;
  if(e.key==='Escape'){if(!$('dlg').hidden){closeDlg();return;}if(!$('printModal').hidden){closePrint();return;}if(document.body.classList.contains('sheet')){closeSheet();return;}}
  if(mod&&(e.code==='KeyK')){e.preventDefault();openSearch();return;}
  if($('view-desc').hidden||!$('dlg').hidden||!$('printModal').hidden)return;
  if(e.altKey&&!mod&&e.code==='KeyN'){e.preventDefault();allNorm();return;}
  if(e.altKey&&!mod&&e.code==='KeyP'){e.preventDefault();$('newPatient').click();return;} /* Alt+P — новий пацієнт */
  if(e.altKey&&!mod&&e.key==='Enter'){e.preventDefault();acceptSugs();return;}
  if(mod&&e.key==='Enter'){e.preventDefault();copyAll();return;}
  if(mod&&e.code==='KeyS'){e.preventDefault();done();return;}
  if(mod&&e.code==='KeyP'){e.preventDefault();$('printBtn').click();return;}
  if(mod&&!e.shiftKey&&e.code==='KeyZ'&&e.target.id==='pName'&&!e.target.value){e.preventDefault();undo();return;} /* щойно «Новий пацієнт»: Ctrl+Z у порожньому ПІБ повертає попереднього */
  if(typing(e))return;
  if(mod&&!e.shiftKey&&e.code==='KeyZ'){e.preventDefault();undo();return;}
  if(mod&&(e.code==='KeyY'||(e.shiftKey&&e.code==='KeyZ'))){e.preventDefault();redo();return;}
  if(!mod&&!e.altKey&&/^Digit[1-9]$/.test(e.code)){const i=Number(e.code.slice(5))-1;const d=visibleZones()[i];if(!d)return;e.preventDefault();tick();
    const z=S.zones[d.id];if(z.st==='c'&&S.open===d.id){z.st='n';S.open=null;}else{z.st='c';S.open=d.id;}S.focus=d.id;renderAll();const n=$('zone-'+d.id);if(n){n.scrollIntoView({block:'nearest'});const f=z.st==='c'?n.querySelector('.group button.chip, .group input'):null;if(f)f.focus({preventScroll:true});}}
});

/* ширина панелі протоколу: тягнемо «ручку» між формою і протоколом */
function applySideW(){const w=document.querySelector('main.wrap');if(!w)return;if(SET.sideW&&window.innerWidth>760){w.style.setProperty('--sidew',SET.sideW+'px');w.classList.add('customw');}else{w.classList.remove('customw');w.style.removeProperty('--sidew');}}
(()=>{const g=$('sideGrip');let drag=null;
  const lim=x=>{const w=document.querySelector('main.wrap').getBoundingClientRect().width/zf();return Math.round(Math.max(320,Math.min(w-420,x)));};
  g.addEventListener('pointerdown',e=>{if(window.innerWidth<=760)return;e.preventDefault();g.setPointerCapture(e.pointerId);drag={x:e.clientX,w:$('side').getBoundingClientRect().width/zf()};document.body.classList.add('resizing');});
  g.addEventListener('pointermove',e=>{if(!drag)return;SET.sideW=lim(drag.w+(layoutNow()==='C'?e.clientX-drag.x:drag.x-e.clientX)/zf());applySideW();});
  const end=()=>{if(!drag)return;drag=null;document.body.classList.remove('resizing');saveSet();if(paperView)renderSide();};
  g.addEventListener('pointerup',end);g.addEventListener('pointercancel',end);
  g.addEventListener('dblclick',()=>{delete SET.sideW;saveSet();applySideW();if(paperView)renderSide();toast('Ширина протоколу — як було');});
  g.addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;e.preventDefault();SET.sideW=lim(($('side').getBoundingClientRect().width/zf())+((e.key==='ArrowLeft')!==(layoutNow()==='C')?40:-40));applySideW();saveSet();});
  window.addEventListener('resize',applySideW);applySideW();})();
/* липка панель пацієнта: її висота — відступ, щоб обраний розділ чи зона не ховались під нею */
(()=>{const pb=$('sec-patient');const set=()=>{const h=window.innerWidth>760?Math.ceil(pb.getBoundingClientRect().height/zf()):0;document.documentElement.style.setProperty('--pbarh',h+'px');};
  if(window.ResizeObserver)new ResizeObserver(set).observe(pb);window.addEventListener('resize',set);set();
  const ids=['sec-study','sec-zones','measPanel','sec-concl','sec-rec'];
  const upd=()=>{const top=((parseInt(getComputedStyle(document.documentElement).getPropertyValue('--pbarh'))||0)+40)*zf();let cur='sec-patient';
    ids.forEach(id=>{const e=$(id);if(e&&!e.hidden&&e.offsetParent&&e.closest('.form')&&!e.classList.contains('folded')&&e.getBoundingClientRect().top<=top)cur=id;});
    if(cur!==secCur){secCur=cur;document.querySelectorAll('#secNav button').forEach(b=>b.classList.toggle('on',b.dataset.sec===cur));}};
  window.addEventListener('scroll',()=>{if(!upd.t)upd.t=requestAnimationFrame(()=>{upd.t=0;upd();});},{passive:true});})();
/* перегляди */
/* плавний перехід між екранами (де браузер уміє і користувач не просив менше руху) */
const calm=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function showView(v){const cur=['desc','archive','settings'].find(k=>!$('view-'+k).hidden);if(cur!==v&&document.startViewTransition&&!calm()&&!navigator.webdriver){document.startViewTransition(()=>showViewNow(v));return;}showViewNow(v);}
function showViewNow(v){['desc','archive','settings'].forEach(k=>{$('view-'+k).hidden=k!==v;});$('navDesc').classList.toggle('on',v==='desc');$('navArchive').classList.toggle('on',v==='archive');$('mbar').style.display=v==='desc'?'':'none';closeSheet();window.scrollTo(0,0);
  if(v==='archive')renderArchive();if(v==='settings')renderSettings();}
$('navArchive').onclick=()=>showView('archive');$('navDesc').onclick=()=>showView('desc');$('navSettings').onclick=()=>{showView('settings');renderReady();};
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>showView('desc'));
