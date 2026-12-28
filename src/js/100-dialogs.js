/* ===== Вікна: пошук Ctrl+K, розділи (телефон), довідка, знайомство, що нового ===== */
let dlgOnClose=null;
let dlgReturn=null;
function openDlg(build,onClose){if($('dlg').hidden)dlgReturn=document.activeElement;const box=$('dlgBox');box.textContent='';box.classList.remove('welcome'); /* стиль вітання не переходить на наступні діалоги */box.removeAttribute('aria-labelledby');box.removeAttribute('aria-label');build(box);$('dlg').hidden=false;dlgOnClose=onClose||null;
  const h=box.querySelector('h2');if(h){h.id='dlgTitle';h.tabIndex=-1;box.setAttribute('aria-labelledby','dlgTitle');}else box.setAttribute('aria-label','Вікно Skiagrama');
  const af=box.querySelector('[data-autofocus]');if(af)af.focus();else if(h)h.focus({preventScroll:true}); /* фокус у вікні, а не на сторінці позаду */}
/* Tab не виходить за межі вікна; під екраном блокування — теж */
const FOCUSABLE='button:not([disabled]),[href],input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';
function trapTab(e,root){if(e.key!=='Tab')return;const f=[...root.querySelectorAll(FOCUSABLE)].filter(x=>x.offsetParent!==null);if(!f.length)return;const a=f[0],z=f[f.length-1];
  if(!root.contains(document.activeElement)){e.preventDefault();a.focus();return;}
  if(e.shiftKey&&(document.activeElement===a||document.activeElement===root.querySelector('h2'))){e.preventDefault();z.focus();}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus();}}
document.addEventListener('keydown',e=>{if(!$('lockScr').hidden)trapTab(e,$('lockScr'));else if(!$('dlg').hidden)trapTab(e,$('dlgBox'));},true);
function closeDlg(){$('dlg').hidden=true;$('dlgBox').textContent='';$('dlgBox').removeAttribute('aria-labelledby');const f=dlgOnClose;dlgOnClose=null;if(f)f();const r=dlgReturn;dlgReturn=null;if(r&&r!==document.body&&document.body.contains(r)&&(!document.activeElement||document.activeElement===document.body))r.focus({preventScroll:true});}
$('dlg').addEventListener('click',e=>{if(e.target===$('dlg'))closeDlg();});
const dlgHead=(box,title)=>{const r=el('div',{class:'trow'});r.append(el('h2',null,title),el('span',{style:'flex:1'}));const c=el('button',{type:'button',class:'btn'},'Закрити');c.onclick=closeDlg;r.append(c);box.append(r);};

/* пошук */
function searchItems(){
  const L=[];const act=(t,go,s)=>L.push({k:'Дія',t,s:s||'',go});
  visibleZones().forEach((d,i)=>L.push({k:'Зона',t:d.name,s:String(i+1),go:()=>{showView('desc');const z=S.zones[d.id];if(z.st!=='c'){tick();z.st='c';}openZone(d.id,true);renderAll();}}));
  Object.keys(STUDIES).forEach(k=>L.push({k:'Дослідження',t:STUDIES[k].n,go:()=>{showView('desc');switchStudy(k);}}));
  conclChipList().forEach(t=>L.push({k:'Висновок',t,go:()=>{showView('desc');if(!S.concl.includes(t)){tick();S.concl.push(t);renderAll();}toast('Додано у висновок');}}));
  effList('rec').map(x=>x.t).forEach(t=>L.push({k:'Рекомендація',t,go:()=>{showView('desc');if(!S.recs.includes(t)){tick();S.recs.push(t);renderAll();}toast('Додано рекомендацію');}}));
  lexFlat().forEach(x=>L.push({k:'Моя фраза',t:x.n.t,s:x.path,go:()=>{showView('desc');lexInsert(x.n.t);}}));
  TPL.filter(t=>t.study===S.study).forEach(t=>L.push({k:'Шаблон',t:t.name,go:()=>{showView('desc');tick();applyTpl(t);}}));
  act('Копіювати протокол',copyAll,'Ctrl+Enter');act('Зберегти протокол',done,'Ctrl+S');act('Друк',()=>$('printBtn').click(),'Ctrl+P');
  act('Норма всюди',()=>allNorm(),'Alt+N');act('Мої фрази — лексичне дерево',()=>{showView('desc');lexOpen();},'Alt+L');act('Прийняти підказки висновку',acceptSugs,'Alt+Enter');act('Новий пацієнт',()=>$('newPatient').click(),'Alt+P');act('Скасувати останню дію',undo,'Ctrl+Z');act('Повторити дію',redo,'Ctrl+Y');
  act('Перегляд перед друком (як на папері)',()=>openPrint([currentItem()]));act('Вигляд: тема, екран, розташування, масштаб',()=>{showView('desc');setTimeout(()=>{$('viewMenu').open=true;},50);});act('Згорнути / розгорнути всі блоки',toggleFoldAll);act('Правити текст протоколу',()=>{if(document.body.classList.contains('sheet')===false&&window.innerWidth<=760)openSheet();if(paperView)setView(false);const t=$('ptext');if(t){t.focus();}});
  BLANK_ORDER.forEach(b=>act(`Бланк ${b} · ${BLANKS[b].n}`,()=>{tick();S.blank=b;renderSide();}));act('Пакет фраз',()=>showView('settings'));act('Скорочення',()=>{showView('settings');setTimeout(()=>$('abbrCard').scrollIntoView({block:'start'}),50);});act('Список на дообстеження',()=>{showView('archive');$('aStatus').value='d';renderArchive();});act('Ще дослідження цьому пацієнту',sameStudyPatient);act('Терміново — критична знахідка',()=>$('urgBtn').click());act('Вивантажити архів в Excel',()=>{showView('archive');$('aCsv').click();});act('Зберегти як PDF',()=>$('pdfBtn').click());act('Пам’ятка (1 сторінка)',openMemo);
  act('Архів',()=>showView('archive'));act('На контроль',()=>showView('archive'));act('Налаштування',()=>showView('settings'));act('Довідка',openHelp);act('Помилка чи ідея — повідомити розробнику',openFeedback);
  act('Папка даних',()=>showView('settings'));act('Пробний аркуш друку',testSheet);act('Знайомство: дані лікаря',openWelcome);
  return L;
}
function openSearch(){
  if(!$('dlg').hidden)return;
  const items=searchItems();let sel=0,shown=[];
  openDlg(box=>{
    const q=el('input',{type:'search',placeholder:'Що знайти? Зону, висновок, дію…','aria-label':'Пошук'});const list=el('div',{class:'cmdlist',role:'listbox'});
    const nz=t=>String(t).toLowerCase().replace(/[’’']/g,'');
    const draw=()=>{const words=nz(q.value.trim()).split(/\s+/).filter(Boolean);
      shown=words.length?items.filter(it=>{const x=nz(it.t+' '+(it.s||''));return words.every(w=>x.includes(w)||nz(it.k).startsWith(w));}).sort((a,b)=>(b.k==='Дія')-(a.k==='Дія')).slice(0,40):items.filter(it=>it.k==='Дія'||it.k==='Зона');
      sel=Math.min(sel,Math.max(0,shown.length-1));list.textContent='';
      if(!shown.length)list.append(el('p',{class:'note'},'Нічого не знайдено'));
      shown.forEach((it,i)=>{const b=el('button',{type:'button',class:'cmdi'+(i===sel?' on':''),role:'option'});b.append(el('span',{class:'k'},it.k),el('span',null,it.t));if(it.s)b.append(el('span',{class:'s'},it.s));b.onclick=()=>run(it);list.append(b);});};
    const run=it=>{closeDlg();it.go();};
    q.addEventListener('input',()=>{sel=0;draw();});
    q.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){sel=Math.min(sel+1,shown.length-1);draw();e.preventDefault();}else if(e.key==='ArrowUp'){sel=Math.max(sel-1,0);draw();e.preventDefault();}else if(e.key==='Enter'&&shown[sel]){e.preventDefault();run(shown[sel]);}});
    box.append(q,list,el('p',{class:'note'},'↑↓ — вибір, Enter — відкрити, Esc — закрити.'));draw();q.dataset.autofocus='1';
  });
}
$('navSearch').onclick=openSearch;

/* розділи на телефоні */
function openNavSheet(){
  openDlg(box=>{dlgHead(box,'Розділи');const l=el('div',{class:'nsl navsheet'});
    const sec=t=>l.append(el('div',{class:'nk'},t));
    const item=(t,dot,go)=>{const b=el('button',{type:'button'});if(dot)b.append(el('span',{class:'dot '+dot,'aria-hidden':'true'}));b.append(document.createTextNode(t));b.onclick=()=>{closeDlg();go();};l.append(b);};
    sec('Пацієнт');item('Дані і знімок',null,()=>$('sec-patient').scrollIntoView({block:'start'}));
    sec('Опис');visibleZones().forEach(d=>item(d.name,zoneState(d),()=>gotoZone(d.id)));
    sec('Висновок');if(activeMeas().length)item('Вимірювання',null,()=>$('measPanel').scrollIntoView({block:'start'}));item('Висновок',null,()=>$('sec-concl').scrollIntoView({block:'start'}));item('Рекомендації',null,()=>$('sec-rec').scrollIntoView({block:'start'}));
    sec('Інструменти');item('Архів і «На контроль»',null,()=>showView('archive'));item('Налаштування',null,()=>showView('settings'));item('Довідка',null,openHelp);
    box.append(l);});
}

/* довідка */
function openHelp(){
  openDlg(box=>{dlgHead(box,'Довідка');const h=el('div',{class:'help'});
    h.innerHTML=`<p class="note">Skiagrama ${esc(VERSION)} · бета-версія: основні функції готові, програма проходить перевірку в реальній роботі. Повідомляйте про помилки та ідеї. Програма готує текст протоколу; перевіряє й підписує лікар.</p>
<h3>Як скласти протокол</h3><ol>
<li>Угорі — пацієнт: ПІБ · вік (або дата народження) · № · дата · ЕЕД. Enter переводить до наступного поля.</li>
<li>«Дослідження»: ОГК, ФГ, кістки, хребет, ОЧП, череп; проєкції.</li>
<li>«Норма всюди», потім у зміненій зоні — «Зміни» і кнопки. «—» — не згадувати зону.</li>
<li>Висновок: прийміть підказку, виберіть кнопку або напишіть свій.</li>
<li>Над протоколом: <b>Зберегти протокол</b> — в архів (цифра на кнопці — скільки зауважень), <b>Копіювати ▾</b> — для h24 (частинами — стрілка), <b>Друк</b>, <b>Зберегти як ▾</b> — PDF, Word, LibreOffice.</li></ol>
<h3>Корисне</h3><ul>
<li>Текст протоколу правиться прямо в ньому. Alt+клік по реченню — відкрити його зону.</li>
<li>Кілька досліджень одному пацієнту (напр. ОГК і коліно) — після «Зберегти протокол» натисніть «+ Ще дослідження цьому пацієнту»: окремий протокол зі своїм № і ЕЕД, дані пацієнта лишаються.</li>
<li>«Терміново» біля висновку — для критичних знахідок; в архіві такі протоколи підсвічені, доки не натиснете «Повідомлено».</li>
<li><b>Розділи</b> під рядком пацієнта: клік — перехід до пацієнта, дослідження, опису, висновку чи рекомендацій.</li>
<li><b>Ще дослідження цьому пацієнту</b>: «Новий пацієнт ▾» вгорі або кнопка праворуч від «Додатково».</li>
<li><b>Ширина протоколу</b>: потягніть ручку між кнопками й протоколом; подвійний клік по ній — як було.</li>
<li><b>Зберегти як</b> → Word або LibreOffice — бланк, який можна правити й друкувати з Word.</li>
<li><b>Подвійне клацання</b> по реченню протоколу міняє бік: справа ↔ зліва (у зоні, у висновку, у назві дослідження кістки). Програма питає, чи змінити бік і там, де він ще згадується: в описі чи у висновку.</li>
<li><b>Скорочення</b>: <code>.кт</code> + пробіл → «КТ ОГК для уточнення характеру змін». Свої — у «Налаштуваннях» → «Скорочення». <code>__</code> — пропуск, <b>Tab</b> — до наступного.</li>
<li>Програма попереджає, якщо в описі справа, а у висновку зліва; якщо у висновку патологія, а її зона в нормі; якщо лишилися пропуски «__».</li>
<li><b>Помилка чи ідея</b> — кнопка-хмаринка вгорі: відгук записується в програму і в папку даних («відгуки.txt»); скопіюйте його й надішліть розробнику.</li>
<li><b>Результат</b> біля висновку: норма / патологія / дообстеження — визначається сам, можна змінити. В архіві — фільтр і «Список на дообстеження».</li>
<li>Бланк A, B, C, D — над аркушем. <b>«Перегляд перед друком»</b> — аркуш на весь екран (масштаб: −/+, Ctrl+коліщатко), праворуч — примірники (1 / 2 / цілий аркуш), шапка, дані пацієнта, підпис і штамп, поле під підшивку, зсув принтера. Esc — назад. Реквізити закладу — у «Налаштуваннях».</li>
<li><b>Профіль кабінету</b> («Налаштування» → «Чи все готово до пілоту?»): реквізити, бланк, логотип одним файлом — для іншого комп’ютера. Там же — «Журнал пілоту (CSV)» і час, після якого дані пацієнта ховаються.</li>
<li><b>Вигляд</b> — кнопка з монітором угорі: тема; екран «ноутбук» (щільно, текст як є) чи «монітор» (просторо); розташування А–Г; масштаб усієї програми <kbd class="k">Alt</kbd>+<kbd class="k">+</kbd> / <kbd class="k">Alt</kbd>+<kbd class="k">−</kbd>, <kbd class="k">Alt</kbd>+<kbd class="k">0</kbd> — 100 %. Друк і файли масштаб не змінює.</li>
<li><b>Розташування Б «Робоче місце»</b> (типово): висновок і рекомендації — праворуч під протоколом. Межу між ними можна потягнути; подвійний клік — порівну.</li>
<li><b>Згорнути</b> будь-який блок — стрілка біля заголовка; згорнутий показує рядок-підсумок і крапку, якщо щось не заповнено. «Згорнути все» — у рядку розділів. На ноутбуці дані пацієнта згортаються самі після Enter в останньому полі.</li>
<li><b>Форматування</b> — клацніть у текст протоколу, і зверху з’явиться панель:  Ж, К, П, вирівнювання, «прибрати форматування» — іде на друк, у PDF і Word. Копія для h24 — простим текстом.</li>
<li><b>Під себе без коду.</b> Олівець біля кожної зони — напис і фраза кнопок, фраза норми, назва зони, шаблон речення, сховати зону. Внизу опису — «+ Своя зона». Висновок і рекомендації — «Редагувати кнопки». Проєкції — олівець у рядку проєкцій. Кістки — «✎ Список кісток». Усе зберігається в налаштуваннях і папці даних; «Повернути як було» скидає лише цей список.</li>
<li>«Архів»: друк пачкою, «На контроль», підсумок дня, вивантаження в Excel.</li>
<li>Папка даних («Налаштування»): архів, копія кожного протоколу як аркуша й налаштування зберігаються на диск самі.</li></ul>
<h3>Гарячі клавіші</h3>
<div class="keys"><span><kbd class="k">Ctrl</kbd>+<kbd class="k">Enter</kbd></span><span>копіювати протокол</span><span><kbd class="k">Ctrl</kbd>+<kbd class="k">S</kbd></span><span>зберегти протокол в архів</span><span><kbd class="k">Ctrl</kbd>+<kbd class="k">P</kbd></span><span>друк</span><span><kbd class="k">Ctrl</kbd>+<kbd class="k">K</kbd></span><span>пошук</span><span><kbd class="k">Ctrl</kbd>+<kbd class="k">Z</kbd></span><span>скасувати</span><span><kbd class="k">Ctrl</kbd>+<kbd class="k">Y</kbd> або <kbd class="k">Ctrl</kbd>+<kbd class="k">Shift</kbd>+<kbd class="k">Z</kbd></span><span>повторити</span><span><kbd class="k">Alt</kbd>+<kbd class="k">N</kbd></span><span>норма всюди</span><span><kbd class="k">Alt</kbd>+<kbd class="k">P</kbd></span><span>новий пацієнт</span><span><kbd class="k">Alt</kbd>+<kbd class="k">Enter</kbd></span><span>прийняти підказки висновку</span><span><kbd class="k">←</kbd><kbd class="k">→</kbd><kbd class="k">↑</kbd><kbd class="k">↓</kbd></span><span>по кнопках зони: ←→ у групі, ↑↓ між групами; пробіл — вибрати</span><span><kbd class="k">1</kbd>…<kbd class="k">9</kbd></span><span>зона: норма ↔ зміни</span><span><kbd class="k">Alt</kbd>+<kbd class="k">+</kbd> / <kbd class="k">−</kbd> / <kbd class="k">0</kbd></span><span>масштаб програми / 100 %</span><span><kbd class="k">Alt</kbd>+<kbd class="k">L</kbd></span><span>«Мої фрази» — лексичне дерево</span></div>`;
    box.append(h);const r=el('div',{class:'trow'});const w=el('button',{type:'button',class:'btn'},'Що нового');w.onclick=()=>{closeDlg();openWhatsNew();};const fbb=el('button',{type:'button',class:'btn'},'Помилка чи ідея');fbb.onclick=()=>{closeDlg();openFeedback();};const m=el('button',{type:'button',class:'btn'},'Пам’ятка на 1 сторінку');m.onclick=()=>{closeDlg();openMemo();};r.append(w,m,fbb);box.append(r);});
}
$('navHelp').onclick=openHelp;

/* що нового */
function openWhatsNew(){
  openDlg(box=>{dlgHead(box,'Що нового');const part=(host,[v,items])=>{host.append(el('h3',{style:'margin:4px 0 0;font-size:15px'},'Версія '+v));const ul=el('ul',{class:'steps'});items.forEach(t=>ul.append(el('li',null,t)));host.append(ul);};
    CHANGELOG.slice(0,1).forEach(x=>part(box,x)); /* поточна версія; решта — під «Попередні версії» */
    if(CHANGELOG.length>1){const det=el('details');det.append(el('summary',null,'Попередні версії'));CHANGELOG.slice(1).forEach(x=>part(det,x));box.append(det);}},
    ()=>{SET.seenVersion=VERSION;saveSet();});
}
$('vBadge').onclick=openWhatsNew;

/* знайомство */
function openWelcome(){
  openDlg(box=>{
    box.classList.add('welcome');
    box.append(el('h2',null,'Вітаю у Skiagrama'));
    box.append(el('p',{class:'wlead'},'Вкажіть, хто підписує протоколи, — і можна починати. Решту можна змінити будь-коли в «Налаштуваннях».'));
    const f=el('div',{class:'fields'});
    const mk=(par,lab,val,ph,cls,mode)=>{const l=el('label',{class:'f'+(cls?' '+cls:'')},lab);const i=el('input',{type:'text',placeholder:ph||'',inputmode:mode||null});i.value=val||'';l.append(i);par.append(l);return i;};
    const d=mk(f,'ПІБ лікаря (для підпису)',SET.doctor,'Прізвище І. Б.','wide');
    box.append(f);
    const r2=el('div',{class:'trow'});const ok=el('button',{type:'button',class:'btn primary'},'Почати');
    r2.append(ok);
    if(FOLDER_SUPPORTED){const fb=el('button',{type:'button',class:'btn'},folderOK()?'Папку даних підключено ✓':'Обрати папку даних');fb.title='Туди самі зберігатимуться архів, копії протоколів і налаштування';fb.onclick=async()=>{await folderPick();fb.textContent=folderOK()?'Папку даних підключено ✓':'Обрати папку даних';};r2.append(fb);}
    const skip=el('button',{type:'button',class:'btn ghost'},'Пропустити — заповню пізніше');r2.append(skip);box.append(r2);
    const more=el('details',{class:'wmore'});more.append(el('summary',null,'Більше: профіль кабінету, ЕЕД, поради'));box.append(more);
    const pr=el('div',{class:'trow wprof'});const pb=el('button',{type:'button',class:'btn'},'Завантажити профіль кабінету…');pb.onclick=()=>pickProfile(()=>{pb.textContent='Профіль завантажено ✓';d.value=SET.doctor||d.value;e1.value=SET.eed.ogk||'';e2.value=SET.eed.fg||'';});
    pr.append(pb,el('span',{class:'note'},'Є файл від колеги чи адміністратора? Реквізити, бланк, відділення, ЕЕД — одним кліком.'));more.append(pr);
    const f2=el('div',{class:'fields'});
    const e1=mk(f2,'ЕЕД ОГК, мЗв',SET.eed.ogk,'0,35',null,'decimal');const e2=mk(f2,'ЕЕД флюорографії, мЗв',SET.eed.fg,'',null,'decimal');
    more.append(f2);
    const tips=el('ol',{class:'steps'});[['Встановіть програму','у Chrome чи Edge — значок «Встановити» в адресному рядку або кнопка вгорі. Тоді вона відкривається як звичайна програма і оновлюється сама, коли є інтернет.'],['Оберіть папку даних','кнопка нижче, напр. «Документи». Туди самі зберігатимуться архів, копії протоколів і налаштування. Без папки архів сидить лише в браузері.'],['Реквізити закладу','— у «Налаштуваннях» → «Бланк і реквізити закладу». Без назви закладу бланки A/B/D не друкувати.'],['Тема','у «Налаштуваннях» є «Кабінет» — темно-сіра, під приглушене світло рентгенкабінету.']].forEach(([b,t])=>{const li=el('li');li.append(el('b',null,b+' '),document.createTextNode(t));tips.append(li);});more.append(tips);
    const r=el('div',{class:'trow'});
    const t=el('button',{type:'button',class:'btn'},'Пробний аркуш друку');t.onclick=()=>{save();closeDlg();testSheet();};r.append(t);
    more.append(r);
    more.append(el('p',{class:'note'},'Дані зберігаються лише на цьому пристрої. Skiagrama — бета-версія: текст протоколу перевіряє й підписує лікар.'));
    const save=()=>{SET.doctor=d.value.trim();SET.eed.ogk=e1.value.trim();SET.eed.fg=e2.value.trim();SET.welcomed=true;SET.seenVersion=VERSION;saveSet();setEedDefault();renderSide();};
    const afterWelcome=()=>{if(window.isSecureContext&&!folderOK())showFolderBanner('Папка даних не підключена. Архів живе лише в цьому браузері — підключіть папку, щоб не втратити протоколи.',true);};
    ok.onclick=()=>{save();closeDlg();toast('Збережено');afterWelcome();};
    skip.onclick=()=>{SET.welcomed=true;SET.seenVersion=VERSION;saveSet();closeDlg();afterWelcome();if(window.innerWidth>760)setTimeout(()=>$('pName').focus(),0);};
    d.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();ok.click();}});
    setTimeout(()=>d.focus(),30);
  });
}

/* пам’ятка на 1 сторінку: окремий файл поруч (сайт) або вбудована (офлайн-файл) */
function openMemo(){
  const html=$('memoTpl').innerHTML;
  openDlg(box=>{dlgHead(box,'Пам’ятка');const r=el('div',{class:'trow'});const pr=el('button',{type:'button',class:'btn primary'},'Друкувати (1 аркуш A4)');
    pr.onclick=()=>{closeDlg();runPrint(`<div class="ppage full">${html}</div>`);};r.append(pr,el('span',{class:'note'},'Повісьте біля робочого місця рентгенолога й лаборанта.'));box.append(r);
    const v=el('div',{class:'memo-view'});v.innerHTML=html;box.append(v);});
}
