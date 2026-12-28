/* ===== Архів протоколів і «На контроль» ===== */
Object.keys(STUDIES).forEach(k=>$('aStudy').append(el('option',{value:k},STUDIES[k].n)));
let selected=new Set(),aLimit=300;
function aFiltered(){
  const q=norm($('aSearch').value),f=$('aFrom').value,t=$('aTo').value,s=$('aStudy').value,st=$('aStatus').value;
  return A.filter(r=>(!q||norm(r.name).includes(q)||norm(r.num).includes(q)||norm(r.ref).includes(q))&&(!f||r.date>=f)&&(!t||r.date<=t)&&(!s||r.study===s)&&(!st||r.status===st)).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||b.ts-a.ts);
}
function ctrlItems(){return A.filter(r=>r.ctrlDue&&!r.ctrlDone).sort((a,b)=>a.ctrlDue.localeCompare(b.ctrlDue));}
function updCtrlBadge(){const n=ctrlItems().filter(r=>!r.example&&r.ctrlDue<=today()).length; /* приклади не дають червоного лічильника */const u=A.filter(r=>r.urgent&&!r.notified&&!r.example).length;const b=$('ctrlBadge');b.textContent='';if(n)b.append(document.createTextNode(' '),el('span',{class:'pill w',title:'на контроль сьогодні й прострочено','aria-label':`${n} на контроль`},String(n)));if(u)b.append(document.createTextNode(' '),el('span',{class:'pill b',title:'терміново, не повідомлено','aria-label':`${u} термінових не повідомлено`},'! '+u));}
function renderCtrl(){
  const root=$('ctrlList');root.textContent='';const items=ctrlItems();const td=today(),soon=addDays(td,7);
  const shown=renderCtrl.all?items:items.filter(r=>r.ctrlDue<=soon);
  if(!shown.length){root.append(el('p',{class:'note'},items.length?`Найближчий контроль — ${fmtD(items[0].ctrlDue)} (${items[0].name}).`:'Пацієнтів на контролі немає. Термін береться з рекомендації «Rö-контроль через …».'));return;}
  shown.forEach(r=>{const it=el('div',{class:'it'});const over=r.ctrlDue<=td;
    it.append(el('span',{class:'pill '+(over?'b':'w')},over?(r.ctrlDue===td?'сьогодні':'прострочено з '+fmtD(r.ctrlDue)):'до '+fmtD(r.ctrlDue)));
    const t=el('span',{class:'t'});t.append(el('b',null,`${r.name}${r.age?', '+ageStr(r.age):''}${r.example?' (приклад)':''}`));t.append(document.createTextNode(` — ${STUDIES[r.study]?STUDIES[r.study].n:''} від ${fmtD(r.date)}: ${r.concl}`));it.append(t);
    const o=el('button',{type:'button',class:'btn sm'},'Новий опис');o.onclick=()=>startControl(r);
    const d=el('button',{type:'button',class:'btn sm'},'Знято з контролю');d.onclick=()=>{r.ctrlDone=true;if(!r.created)r.created=r.ts;r.ts=Date.now();saveA();renderCtrl();updCtrlBadge();};
    it.append(o,d);root.append(it);});
  if(items.length>shown.length){const more=el('button',{type:'button',class:'btn sm',style:'width:auto'},`Показати ще ${items.length-shown.length}`);more.onclick=()=>{renderCtrl.all=true;renderCtrl();};root.append(el('p',{class:'note'},`Ще ${items.length-shown.length} ${plural(items.length-shown.length,'пацієнт','пацієнти','пацієнтів')} із пізнішим терміном. `),more);}
}
function startControl(r){pushHist('click');newPatient(false);S=blank(r.study);$('pName').value=r.name;$('pAge').value=r.age||'';$('pSex').value=r.sex||'';setEedDefault();$('pNum').value=nextNum();
  S.prevId=r.id;showView('desc');renderAll();toast('Попереднє дослідження підтягнуто — «Як минулого разу» або новий опис');}
const ST_PILL={n:'o',p:'w',d:'i',u:'n'};
function tdConcl(r){const td=el('td',{class:'c'});if(r.status&&STATUS[r.status])td.append(el('span',{class:'pill st '+ST_PILL[r.status]},STATUS[r.status].toLowerCase()),document.createTextNode(' '));td.append(document.createTextNode(r.concl||''));return td;}
function renderArchive(){
  renderCtrl();renderDaySum();
  const bb=$('backupBanner');const fOk=folderOK();
  bb.hidden=fOk||!(A.length&&SET.lastBackup!==today());bb.textContent=SET.lastBackup?`Останню копію архіву збережено ${fmtD(SET.lastBackup)}. Збережіть сьогоднішню копію внизу сторінки або підключіть папку даних у «Налаштуваннях».`:'Копію архіву ще не зберігали. Збережіть її внизу сторінки або підключіть папку даних у «Налаштуваннях».';
  $('backupMsg').textContent=fOk?`Архів автоматично зберігається в папку даних «${folderName()}».`:'Архів зберігається лише в браузері цього пристрою. Раз на день зберігайте копію у файл або підключіть папку даних.';
  const rows=aFiltered();const tb=$('aTable');tb.textContent='';
  if(!A.length){const tr=el('tr');tr.append(el('td',{class:'empty',colspan:'8'},'Архів порожній. Протокол потрапляє сюди після кнопки «Зберегти протокол». Можна додати приклади внизу.'));tb.append(tr);updPrintBtn();return;}
  const hr=el('tr');const all=el('input',{type:'checkbox','aria-label':'Вибрати всі'});all.checked=rows.length&&rows.every(r=>selected.has(r.id));all.onchange=()=>{rows.forEach(r=>all.checked?selected.add(r.id):selected.delete(r.id));renderArchive();};
  const th0=el('th');th0.append(all);hr.append(th0);['Дата','№','ПІБ','Дослідження','Висновок','Друк',''].forEach(h=>hr.append(el('th',null,h)));tb.append(hr);
  if(!rows.length){const tr=el('tr');tr.append(el('td',{class:'empty',colspan:'8'},'За цими фільтрами протоколів немає.'));tb.append(tr);}
  rows.slice(0,aLimit).forEach(r=>{const tr=el('tr',r.example?{class:'ex'}:null);
    const c=el('input',{type:'checkbox','aria-label':'Вибрати для друку'});c.checked=selected.has(r.id);c.onchange=()=>{c.checked?selected.add(r.id):selected.delete(r.id);updPrintBtn();};
    const td0=el('td');td0.append(c);tr.append(td0);
    const nm=el('td',null,`${r.name}${r.age?', '+ageStr(r.age):''}${r.example?' (приклад)':''}`);
    if(r.urgent){nm.append(document.createTextNode(' '),el('span',{class:'pill '+(r.notified?'n':'b')},r.notified?'терміново · повідомлено':'терміново'));if(!r.notified)tr.classList.add('urgrow');}
    tr.append(el('td',null,fmtD(r.date)),el('td',null,r.num),nm,el('td',null,r.what||''),tdConcl(r));
    const tp=el('td');const ps=printState(r);const pb=el('button',{type:'button',class:'pill pbtn '+(ps==='yes'?'n':ps==='no'?'n out':'chg'),title:ps==='no'?'Позначити як надрукований':'Позначити як не надрукований'+(ps==='changed'?' (текст змінено після друку)':''),'aria-label':'Надруковано: '+PRINT_LABEL[ps]+'. Натисніть, щоб змінити'},PRINT_LABEL[ps]);
    pb.onclick=()=>{if(printState(r)==='no'){r.printed=true;r.printedSig=sigOf(r.text);r.printedAt=Date.now();}else{r.printed=false;delete r.printedSig;delete r.printedAt;}if(!r.created)r.created=r.ts;r.ts=Date.now();saveA();if(r.id===editingId){S.printedSig=r.printed?r.printedSig:null;renderPrintMark();}renderArchive();};
    tp.append(pb);tr.append(tp);
    const ta=el('td');const o=el('button',{type:'button',class:'btn sm'},'Відкрити');o.onclick=()=>openRecord(r);
    if(r.urgent&&!r.notified){const nb=el('button',{type:'button',class:'btn sm'},'Повідомлено');nb.title='Лікаря, що направив, повідомлено';nb.onclick=()=>{r.notified=true;r.notifiedAt=Date.now();if(!r.created)r.created=r.ts;r.ts=Date.now();saveA();renderArchive();};ta.append(nb,document.createTextNode(' '));}
    const del=el('button',{type:'button',class:'btn sm danger'},'Видалити');del.onclick=()=>{if(del.dataset.c){A=A.filter(x=>x!==r);folderRemoveProtocol(r);audit('protocol_deleted');selected.delete(r.id);saveA();renderArchive();renderNames();updCtrlBadge();}else{del.dataset.c='1';del.textContent='Точно?';setTimeout(()=>{del.dataset.c='';del.textContent='Видалити';},3000);}};
    ta.append(o,document.createTextNode(' '),del);tr.append(ta);tb.append(tr);});
  if(rows.length>aLimit){const tr=el('tr');const td=el('td',{colspan:'8',class:'more'});const mb=el('button',{type:'button',class:'btn sm',id:'aMore'},`Показати ще (показано ${aLimit} з ${rows.length})`);mb.onclick=()=>{aLimit+=300;renderArchive();};td.append(mb);tr.append(td);tb.append(tr);}
  updPrintBtn();
}
/* підсумок дня */
const dayOf=ts=>{const d=new Date(ts);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;};
function renderDaySum(){
  const box=$('dayBox');box.textContent='';const td=today();
  const todays=A.filter(r=>!r.example&&r.ts&&dayOf(r.created||r.ts)===td);const unpr=todays.filter(r=>printState(r)!=='yes');const allUnpr=A.filter(r=>!r.example&&printState(r)!=='yes');
  if(!todays.length){box.append(el('p',{class:'note'},'Сьогодні протоколів ще немає (приклади не враховуються).'+(allUnpr.length?` Ненадрукованих за весь час: ${allUnpr.length}.`:'')));ddButton(box);return;}
  const by={};todays.forEach(r=>{by[r.study]=(by[r.study]||0)+1;});
  const row=el('div',{class:'daynums'});
  const tile=(n,t,cls)=>{const d=el('div',{class:'dt'+(cls?' '+cls:'')});d.append(el('b',null,String(n)),el('span',null,t));row.append(d);};
  tile(todays.length,plural(todays.length,'протокол','протоколи','протоколів')+' збережено сьогодні');const imgs=todays.reduce((a,r)=>a+(+r.count||1),0);if(imgs!==todays.length)tile(imgs,'знімків');tile(unpr.length,'не надруковано',unpr.length?'w':'o');
  const ctl=todays.filter(r=>r.ctrlDue).length;if(ctl)tile(ctl,'на контроль');
  const urg=todays.filter(r=>r.urgent&&!r.notified).length;if(urg)tile(urg,'термінових не повідомлено','b');
  const pat=todays.filter(r=>r.status==='p').length,dd=todays.filter(r=>r.status==='d').length;
  if(pat)tile(pat,'з патологією');if(dd)tile(dd,'на дообстеження','w');
  box.append(row);
  box.append(el('p',{class:'note'},Object.keys(by).map(k=>`${STUDY_SHORT[k]||k} — ${by[k]}`).join(' · ')));
  if(unpr.length){const b=el('button',{type:'button',class:'btn primary'},`Вибрати й надрукувати сьогоднішні (${unpr.length})`);
    b.onclick=()=>{selected=new Set(unpr.map(r=>r.id));renderArchive();$('aPrint').click();};const r=el('div',{class:'trow'});r.append(b);box.append(r);}
  ddButton(box);
}
function ddButton(box){const n=A.filter(r=>!r.example&&r.status==='d').length;if(!n)return;
  const b=el('button',{type:'button',class:'btn',id:'ddList'});b.append(icEl('flag'),document.createTextNode(`Список на дообстеження (${n})`));
  b.onclick=()=>{['aSearch','aFrom','aTo'].forEach(i=>$(i).value='');$('aStudy').value='';$('aStatus').value='d';renderArchive();$('aTable').scrollIntoView({block:'start',behavior:calm()?'auto':'smooth'});};
  const r=el('div',{class:'trow'});r.append(b);box.append(r);}
function updPrintBtn(){const n=[...selected].filter(id=>A.some(r=>r.id===id)).length;$('aPrint').textContent=n?`Друкувати вибрані (${n})`:'Друкувати вибрані';$('aPrint').disabled=!n;}
function openRecord(r){
  pushHist('click'); /* відкриття з архіву поверх незбереженого — Ctrl+Z повертає */
  if(!STUDIES[(r.state&&r.state.study)||r.study||'ogk'])r={...r,state:null,study:'ogk'}; /* запис з новішої версії / невідомий вид — відкриваємо як текст */
  if(r.state){S=clone(r.state);S.zones=Object.assign(blankZones(S.study),S.zones);S.open=null;}else{S=blank(r.study||'ogk');S.manual=r.text||'';}
  if(r.fields)setFields(r.fields);else{$('pName').value=r.name||'';$('pAge').value=r.age||'';$('pNum').value=r.num||'';$('pDate').value=r.date||'';$('pEed').value=r.eed||'';}
  S.printedSig=r.printed?(r.printedSig||sigOf(r.text)):null;S.printedAt=r.printedAt||null;
  editingId=r.id;clicks=0;t0=null;tDone=null;firstPaint=true;showView('desc');
  let drift=false;if(r.state&&r.text&&S.manual==null){try{const core=t=>String(t||'').split('\n').filter(l=>!/^\s*ЕЕД|_{6,}/.test(l)&&!(DOC_TITLE()&&l.includes(DOC_TITLE()))&&!(SET.doctor&&l.includes(SET.doctor))).join('\n').trim(); /* підпис і ЕЕД беруться з поточних налаштувань — не рахуються зміною */
    if(core(protocolText())!==core(r.text)){S.manual=r.text;S.manualHtml=null;S.fromSaved=true;drift=true;}}catch(e){}} /* кнопки чи зони змінилися після збереження — відкриваємо збережений текст, а не перескладений */
  renderAll();toast(drift?'Відкрито збережений текст. Ctrl+Z — назад':'Відкрито протокол з архіву. Попередній стан — Ctrl+Z');
}
['aSearch','aFrom','aTo','aStudy','aStatus'].forEach(id=>$(id).addEventListener('input',()=>{aLimit=300;renderArchive();}));
$('aToday').onclick=()=>{$('aFrom').value=today();$('aTo').value=today();renderArchive();};
$('aClear').onclick=()=>{['aSearch','aFrom','aTo'].forEach(i=>$(i).value='');$('aStudy').value='';$('aStatus').value='';renderArchive();};
$('aSelUnprinted').onclick=()=>{selected=new Set(aFiltered().filter(r=>printState(r)!=='yes').map(r=>r.id));renderArchive();if(!selected.size)toast('Ненадрукованих протоколів у вибірці немає');};
$('aPrint').onclick=()=>{const items=A.filter(r=>selected.has(r.id)).sort((a,b)=>(a.date||'').localeCompare(b.date||'')||a.ts-b.ts).map(recordItem);if(items.length)openPrint(items);};
$('backupBtn').onclick=()=>{const ok=download(`Skiagrama_архів_${today()}.json`,JSON.stringify({app:'skiagrama',v:2,saved:new Date().toISOString(),archive:A},null,1),'application/json');
  if(ok){SET.lastBackup=today();saveSet();}toast(ok?`Копію архіву (${A.length}) збережено у файл`:'Не вдалося зберегти файл');renderArchive();};
function mergeArchive(list){const byId=new Map(A.map(r=>[r.id,r]));let n=0;list.forEach(r=>{if(!r||!r.id)return;aDeleted.delete(r.id);const o=byId.get(r.id);if(!o){A.push(r);byId.set(r.id,r);n++;}else if((r.ts||0)>(o.ts||0)){Object.assign(o,r);}});return n;}
$('restoreFile').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;const rd=new FileReader();rd.onload=()=>{try{const d=JSON.parse(rd.result);const list=Array.isArray(d)?d:(d.archive||d.journal);if(!Array.isArray(list))throw 0;
  const bad=list.filter(r=>!r||typeof r!=='object'||!r.id).length;const n=mergeArchive(list.filter(r=>r&&typeof r==='object'&&r.id));{const y=today().slice(0,4);const mx=Math.max(...A.filter(r=>!r.example&&String(r.date||'').startsWith(y)).map(r=>num(r.num)).filter(isFinite),-1);if(mx>=0&&(SET.lastNumYear!==y||!(num(SET.lastNum)>=mx))){SET.lastNum=String(mx);SET.lastNumYear=y;saveSet();if(!$('pNum').value)$('pNum').value=nextNum();}} /* нумерація з відновленої копії */saveA();audit('archive_restored');renderNames();updCtrlBadge();toast(`Відновлено ${n} нових ${plural(n,'протокол','протоколи','протоколів')} (усього ${A.length})${bad?`, пропущено ${bad} без id`:''}`);renderArchive();}catch(err){toast('Це не файл копії архіву Skiagrama');}e.target.value='';};rd.readAsText(f);});
$('demoA').onclick=()=>{
  if(A.some(r=>r.example)){toast('Приклади вже є в архіві');return;}
  const td=today();const mk=(o)=>{const r=Object.assign({id:'ex'+Math.random().toString(36).slice(2,8),ts:Date.now()+Math.random(),date:td,sex:'',eed:'0,35',printed:false,ctrlDue:'',ctrlDone:false,example:true,study:'ogk'},o);r.units=unitsFromText(r.text);return r;};
  const d=`${DOC_TITLE()}: ${SET.doctor||'____________'}`;
  A.push(
   mk({num:'401',name:'Пацієнт А.',age:'27',what:'Rö-гр. ОГК',concl:'Гострий бронхіт.',ctrlDue:addDays(td,-1),date:addDays(td,-12),
     text:`Пацієнт А., 27 р.\nНа Rö-гр. ОГК від ${fmtD(addDays(td,-12))} р. № 401:\nІнфільтративних тіней не виявлено. Легеневий малюнок посилений, збагачений, більше зліва. Корені розширені, тяжисті, малоструктурні. Синуси вільні. Cor — R.N.\nRö-ч: Гострий бронхіт.\nРекомендовано: Rö-контроль через 10–14 днів.\nЕЕД 0,35 мЗв.   ${d}`}),
   mk({num:'402',name:'Пацієнтка К.',age:'59',what:'Rö-гр. ОГК',concl:'Двобічна вогнищево-зливна пневмонія.',ctrlDue:addDays(td,10),
     text:`Пацієнтка К., 59 р.\nНа Rö-гр. ОГК від ${fmtD(td)} р. № 402:\nВ нижньо-медіальних легеневих полях обох легень визначаються зливні тіні високої інтенсивності, на тлі яких легеневий малюнок не візуалізується. Корені розширені, інтенсивні, нечіткі. Синуси вільні. Cor — R.N.\nRö-ч: Двобічна вогнищево-зливна пневмонія.\nРекомендовано: Rö-контроль через 10–14 днів.\nЕЕД 0,35 мЗв.   ${d}`}),
   mk({num:'403',name:'Пацієнт Д.',age:'44',what:'Rö-гр. ОГК',concl:'ЗЗТБ. Хронічний обструктивний бронхіт. Емфізема легень. Хронічне легеневе серце.',
     text:`Пацієнт Д., 44 р.\nНа Rö-гр. ОГК від ${fmtD(td)} р. № 403:\nІнфільтративних тіней не виявлено. Легені підвищеної пневматизації, розширення міжреберних проміжків. В верхній долі правої легені множинні дрібні щільні вогнища, вогнищевий фіброз. Легеневий малюнок деформований, збіднілий. Корені малоструктурні, помірно розширені. Правий корінь підтягнутий вгору. Синуси вільні. Серце — легеневе.\nRö-ч: ЗЗТБ. Хронічний обструктивний бронхіт. Емфізема легень. Хронічне легеневе серце.\nРекомендовано: Консультація фтизіатра; Порівняти з попередніми знімками.\nЕЕД 0,35 мЗв.   ${d}`}),
   mk({num:'404',name:'Пацієнт С.',age:'63',study:'spine',what:'Rö-гр. поперекового відділу хребта (пряма, бічна проєкції)',eed:'',concl:'Остеохондроз поперекового відділу хребта. Спондильоз. Спондилоартроз. Антелістез тіла хребця L5 I ст.',
     text:`Пацієнт С., 63 р.\nНа Rö-гр. поперекового відділу хребта (пряма, бічна проєкції) від ${fmtD(td)} р. № 404:\nФізіологічний лордоз випрямлений. Сколіотична деформація вершиною вліво на рівні L2–L3. Висота тіл хребців збережена. Міжхребцеві щілини нерівномірно звужені на рівні L3–L4, L4–L5, L5–S1. Визначаються субхондральний склероз замикальних пластинок, крайові остеофіти тіл хребців, ознаки спондилоартрозу на рівні L3–S1. Антелістез тіла хребця L5 I ст. Кут Кобба 12° — лівобічний сколіоз II ступеня (за Чакліним). Поперековий лордоз 34° — сплощений.\nRö-ч: Остеохондроз поперекового відділу хребта. Спондильоз. Спондилоартроз. Антелістез тіла хребця L5 I ст. Лівобічний сколіоз II ступеня. Сплощення поперекового лордозу.\nРекомендовано: Консультація невролога; Консультація травматолога; Rö-контроль після лікування.\nЕЕД ___ мЗв.   ${d}`}),
   mk({num:'405',name:'Пацієнтка Н.',age:'35',study:'fg',what:'ФГ ОГК',eed:'',concl:'Патології не виявлено.',
     text:`Пацієнтка Н., 35 р.\nНа ФГ ОГК від ${fmtD(td)} р. № 405:\nІнфільтративних тіней не виявлено. Легеневий малюнок не змінений. Корені структурні, не розширені. Синуси вільні. Cor — R.N.\nRö-ч: Патології не виявлено.\nЕЕД ___ мЗв.   ${d}`}));
  saveA();renderArchive();renderNames();updCtrlBadge();toast('Додано 5 прикладів');};

/* вивантаження в Excel (CSV з «;» — так відкриває український Excel) */
$('aCsv').onclick=()=>{const rows=aFiltered().filter(r=>!r.example);if(!rows.length){toast('За цими фільтрами протоколів немає');return;}
  const q=v=>{v=String(v==null?'':v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};
  const head=['Дата','№','ПІБ','Вік','Стать','Відділення','Дослідження','ЕЕД, мЗв','Знімків','Висновок','Результат','Терміново','Надруковано','Контроль до','Лікар-рентгенолог','Лікар, що направив','№ е-направлення','Повідомлено'];
  const lines=[head.join(';')].concat(rows.slice().reverse().map(r=>[fmtD(r.date),r.num,r.name,r.age,r.sex,r.dept,r.what,r.eed,r.count||'',r.concl,STATUS[r.status]||'',r.urgent?'так':'',PRINT_LABEL[printState(r)],r.ctrlDue?fmtD(r.ctrlDue):'',(r.doc&&r.doc.doctor)||'',(r.doc&&r.doc.refDoc)||'',r.ref||'',r.notified?'так':''].map(q).join(';')));
  const f=$('aFrom').value,t=$('aTo').value;const ok=download(`Skiagrama_архів_${f||'усі'}${t?'_'+t:''}.csv`,'\ufeff'+lines.join('\r\n'),'text/csv');toast(ok?`Вивантажено ${rows.length} протоколів`:'Не вдалося зберегти файл');};
