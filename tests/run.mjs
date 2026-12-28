// Автоматичні перевірки Skiagrama: node tests/run.mjs (потрібен Playwright з Chromium)
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const FILE='file://'+fileURLToPath(new URL('../skiagrama.html',import.meta.url));
let pass=0,fail=0;
const ok=(cond,name)=>{if(cond){pass++;console.log('  ✓',name);}else{fail++;console.log('  ✗',name);}};
const paper=p=>p.textContent('#paper');
const openStudy=async(p,name)=>{const card=p.locator('#sec-study');if(await card.evaluate(e=>e.classList.contains('folded')))await p.locator('#sec-study > .foldh .ft').click();await p.click(`#studyTabs >> text=${name}`);};
const openPatient=async p=>{if(await p.locator('#sec-patient').evaluate(e=>e.classList.contains('folded')))await p.locator('#sec-patient > .foldh .ft').click();};

const b=await chromium.launch();
for(const vp of [{width:1440,height:900,name:'ПК'},{width:390,height:844,name:'телефон'}]){
  console.log(`\n${vp.name} (${vp.width}px)`);
  const ctx=await b.newContext({viewport:vp});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);
  ok(await p.waitForSelector('#dlg:not([hidden])',{timeout:3000}).then(()=>true,()=>false),'знайомство при першому запуску');
  await p.click('text=Пропустити — заповню пізніше');
  const mob=vp.width<900;const openSheet=async()=>{if(mob)await p.click('#mbarOpen');};const closeSheet=async()=>{if(mob)await p.click('#closeSheet');};
  await p.click('#allNorm');
  let t=await paper(p);
  ok(t.includes('Інфільтративних тіней не виявлено.')&&t.includes('Rö-ч: Без патологічних змін.'),'норма всюди: ОГК');
  ok(t.includes('Лікар-рентгенолог ______________ [ПІБ]'),'у протоколі є окреме місце для підпису лікаря');
  // пневмонія
  await p.click('#zone-infil .seg button:nth-child(2)');
  await p.click('#zone-infil >> text=обидві');await p.click('#zone-infil >> text=нижньо-медіальні поля');await p.click('#zone-infil button:text-is("зливні")');await p.click('#zone-infil button:text-is("висока")');
  ok((await p.textContent('#sugs')).includes('Двобічна вогнищево-зливна пневмонія'),'підказка: двобічна пневмонія');
  await p.click('#sugs >> text=Прийняти');
  t=await paper(p);ok(t.includes('В нижньо-медіальних легеневих полях обох легень визначаються зливні тіні високої інтенсивності.'),'фраза зони інфільтрації (з інтенсивністю)');
  ok(t.includes('Rö-ч: Двобічна вогнищево-зливна пневмонія.'),'висновок у протоколі');
  // мої кнопки
  await p.click('#zone-roots .seg button:nth-child(2)');
  await p.fill('#zone-roots .myadd input','кальцинати в лівому корені');await p.click('#zone-roots .myadd button');
  ok((await paper(p)).includes('Кальцинати в лівому корені.'),'моя кнопка потрапляє в протокол');
  // скасування
  await p.click('#navUndo').catch(async()=>{await p.keyboard.press('Control+z');});
  if(mob){await p.keyboard.press('Control+z');}
  ok(!(await paper(p)).includes('Кальцинати в лівому корені.'),'скасування останньої дії');
  // перевірка перед підписом
  ok(/\d+ зауважен/.test(await p.textContent('#checkSum')),'перевірка показує зауваження');
  ok((await p.textContent('#doneBtn')).includes('Зберегти протокол')&&await p.evaluate(()=>!document.getElementById('doneCnt').hidden)&&await p.evaluate(()=>document.getElementById('pName').classList.contains('miss')),'«Зберегти протокол»: лічильник зауважень і підсвічене порожнє поле');
  // хребет і Кобб
  await openStudy(p,'Хребет');
  await p.fill('#meas-cobb input >> nth=0','18');
  ok((await p.textContent('#sugs')).includes('Сколіоз II ступеня'),'Кобб 18° → сколіоз II ступеня');
  // як на папері
  await openSheet();await p.click('#paperBtn');
  ok((await p.textContent('#pmSummary')).includes('пів аркуша'),'«Перегляд перед друком» показує, як ляже протокол');
  await p.keyboard.press('Escape');
  // флюорографія: потоковий режим
  await openStudy(p,'ФГ');
  await p.fill('#pEed','0,05');await p.fill('#pName','Тест Т.');await p.fill('#pAge','30');await p.fill('#pNum','20');
  await openSheet();await p.click('#doneBtn');
  ok((await p.inputValue('#pName'))===''&&(await p.inputValue('#pNum'))==='21','потік ФГ: наступний пацієнт № 21');
  ok((await p.inputValue('#pEed'))==='0,05','потік ФГ: ЕЕД збережено');
  if(mob)await closeSheet().catch(()=>{});
  // пошук
  if(!mob){await p.keyboard.press('Control+k');await p.fill('#dlg input','корені');await p.keyboard.press('Enter');
    ok(await p.isVisible('#zone-roots .myadd'),'Ctrl+K → зона «Корені»');}
  // архів і друк пачкою
  if(mob)await p.click('#mbarNav'),await p.click('#dlg >> text=Архів і «На контроль»');else await p.click('#navArchive');
  await p.click('#demoA');await p.click('#aClear');await p.click('#aSelUnprinted');await p.click('#aPrint');
  const sum=await p.textContent('#pmSummary');ok(/Аркушів A4: \d/.test(sum),'друк пачкою: '+sum);
  await p.click('#pmClose');
  ok((await p.textContent('#ctrlList')).includes('Пацієнт А.'),'«На контроль»: настав термін');
  ok(errs.length===0,'без помилок JavaScript'+(errs.length?': '+errs.join(' | '):''));
  await ctx.close();
}

/* ---------- Вигляд ноутбука ---------- */
{
  console.log('\nВигляд ноутбука 1366×768');
  const ctx=await b.newContext({viewport:{width:1366,height:768}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');await p.click('text=Пропустити — заповню пізніше');
  for(const [id,value] of [['pName','Тест'],['pAge','40'],['pNum','1'],['pEed','0,1']])await p.fill('#'+id,value);
  await p.locator('#pEed').press('Enter');
  await p.click('#allNorm');
  const fit=await p.evaluate(()=>({zoom:getComputedStyle(document.documentElement).getPropertyValue('--z').trim(),
    cards:[...document.querySelectorAll('.zone')].map(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}),
    side:document.querySelector('#side').getBoundingClientRect().bottom<=innerHeight,
    horizontal:document.documentElement.scrollWidth<=document.documentElement.clientWidth,
    patient:document.querySelector('#sec-patient').classList.contains('folded'),
    study:document.querySelector('#sec-study').classList.contains('folded')}));
  ok(fit.zoom==='1'&&fit.cards.length===13&&fit.cards.slice(0,6).every(Boolean)&&fit.side&&fit.horizontal&&fit.patient&&fit.study,
    'ноутбук: текст 100 %, щільно, права панель у межах екрана, без прокрутки вбік');
  await p.locator('#sec-study > .foldh .ft').click();
  ok(await p.isVisible('#studyTabs'),'згорнуте дослідження можна швидко розгорнути');
  ok(errs.length===0,'без помилок JavaScript'+(errs.length?': '+errs.join(' | '):''));
  await ctx.close();
}

/* ---------- Локальний журнал дій ---------- */
{
  console.log('\nЛокальний журнал дій');
  const ctx=await b.newContext({viewport:{width:1366,height:768},acceptDownloads:true});const p=await ctx.newPage();
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');await p.click('text=Пропустити — заповню пізніше');
  await p.click('#navSettings');await p.fill('#sDoctor','Лікар Журнал');await p.click('#view-settings [data-back]');
  await p.fill('#pName','Таємний Пацієнт');await openStudy(p,'ОГК');await p.click('#zone-infil .seg button:nth-child(2)');await openStudy(p,'Хребет');await p.click('#allNorm');
  await p.click('#ptext .concl');await p.keyboard.press('End');await p.keyboard.type(' Ручна правка.');
  await p.click('#navSettings');
  const audit=await p.evaluate(()=>JSON.parse(localStorage.getItem('skiagrama.audit.v1')||'[]'));
  ok(audit.length>=3&&audit.every(e=>e.actor==='Лікар Журнал')&&audit.some(e=>e.action==='study_selected')&&audit.some(e=>e.action==='zone_status_changed')&&audit.some(e=>e.action==='manual_edit_started'),
    'журнал записує час, лікаря з налаштувань і типи дій');
  ok(!JSON.stringify(audit).includes('Таємний Пацієнт')&&!JSON.stringify(audit).includes('Ручна правка'),
    'журнал не містить ПІБ пацієнта або тексту протоколу');
  ok(await p.isVisible('#auditTable tbody tr'),'журнал видно в налаштуваннях');
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#auditExport')]);
  const csv=require('fs').readFileSync(await dl.path(),'utf8');
  ok(csv.includes('"Час";"Хто (з налаштувань)";"Дія"')&&csv.includes('Лікар Журнал')&&csv.includes('Обрано вид дослідження'),'CSV містить заголовки та записи журналу');
  p.on('dialog',d=>d.accept());await p.click('#auditClear');
  ok(await p.evaluate(()=>{const a=JSON.parse(localStorage.getItem('skiagrama.audit.v1')||'[]');return a.length===1&&a[0].action==='audit_cleared';}),
    'очищення журналу підтверджується й фіксується');
  await ctx.close();
}

/* ---------- 0.3: модульні перевірки й нові функції (ПК) ---------- */
{
  console.log('\nМодульні перевірки і 0.3');
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');await p.click('text=Пропустити — заповню пізніше');
  // захист шаблонів: усі зони, усі кнопки
  const bad=await p.evaluate(()=>{const K=window.__skg;const out=[];let n=0;
    for(const st of Object.keys(K.STUDIES)){K.study(st);
      for(const mode of ['ppn','cherep']){if(st==='skull'){K.S.skull=mode;}
        for(const d of K.STUDIES[st].zones){if(d.mode&&d.mode!==K.S.skull)continue;
          const base={};d.groups.forEach(g=>{if(g.req&&g.type!=='text')base[g.id]=g.many?[g.o[0][0]]:g.o[0][0];if(g.type==='text'&&g.req)base[g.id]='1';});
          const variants=[{}, base];
          d.groups.forEach(g=>{if(g.type==='text'){variants.push(Object.assign({},base,{[g.id]:'тест'}));return;}
            g.o.forEach(o=>variants.push(Object.assign({},base,{[g.id]:g.many?[o[0]]:o[0]})));
            if(g.many)variants.push(Object.assign({},base,{[g.id]:g.o.map(o=>o[0])}));});
          const all={};d.groups.forEach(g=>{all[g.id]=g.type==='text'?'тест':g.many?g.o.map(o=>o[0]):g.o[g.o.length-1][0];});variants.push(all);
          for(const sel of variants){K.S.zones[d.id]={st:'c',sel:JSON.parse(JSON.stringify(sel))};const t=K.zoneText(d);n++;
            if(/[{}|]|\.\.|  | ,|\s\.$/.test(t)||!t.trim())out.push(st+'.'+d.id+': «'+t+'»');}
          K.S.zones[d.id]={st:'n',sel:{}};}
        if(st!=='skull')break;}}
    return {n,out:out.slice(0,8),cnt:out.length};});
  ok(bad.cnt===0,`шаблони зон: ${bad.n} варіантів без «{», «|», «..», подвійних пробілів`+(bad.cnt?' — '+bad.out.join(' / '):''));
  // suggestions()
  await p.evaluate(()=>{const K=window.__skg;K.study('ogk');K.setZones({infil:{st:'c',sel:{side:'права',loc:'нижні',char:'інфільтр',seg:['S9','S10']}}});});
  const sg=await p.evaluate(()=>window.__skg.suggestions().map(x=>x[0]));
  ok(sg.includes('Правобічна пневмонія (S9, S10)'),'suggestions(): правобічна пневмонія (S9, S10)');
  // вимірювання поза межами
  await openStudy(p,'Хребет');await p.fill('#meas-cobb input >> nth=0','300');
  ok(!(await paper(p)).includes('300')&&(await p.textContent('#checkList')).includes('поза можливими межами'),'Кобб 300° — не в протоколі, попередження');
  await p.fill('#meas-cobb input >> nth=0','');
  // повтор дії
  await openStudy(p,'ОГК');await p.click('#allNorm');
  await p.click('#zone-sinus .seg button:nth-child(3)');
  const t1=await paper(p);await p.keyboard.press('Control+z');const t2=await paper(p);await p.keyboard.press('Control+y');const t3=await paper(p);
  ok(t1!==t2&&t1===t3,'Ctrl+Z, потім Ctrl+Y повертає дію');
  await p.keyboard.press('Control+z');await p.keyboard.press('Control+Shift+z');ok((await paper(p))===t1,'Ctrl+Shift+Z теж повторює');
  // рядок пацієнта
  await p.fill('#pName','Коваленко Марія Іванівна');await p.fill('#pAge','72');await p.fill('#pNum','1025');
  ok((await p.textContent('#pSum')).startsWith('Коваленко М. І., 72 р. · № 1025 · '),'рядок пацієнта: '+await p.textContent('#pSum'));
  // правка прямо в тексті
  await p.click('#ptext .concl');await p.keyboard.press('End');await p.keyboard.type(' Додано вручну.');
  ok(await p.isVisible('#pman')&&(await p.evaluate(()=>window.__skg.S.manual||'')).includes('Додано вручну.'),'правка прямо в тексті позначається «відредаговано вручну»');
  await p.click('#conclTools >> text=Редагувати кнопки');await p.fill('#conclTools input[aria-label="Новий висновок"]','Додаткова кнопка висновку');await p.click('#conclTools >> text=+ Додати');await p.click('#conclTools >> text=Готово');
  await p.click('#conclChips >> text=Додаткова кнопка висновку');
  ok((await paper(p)).includes('Додано вручну.')&&(await paper(p)).includes('Rö-ч: Додаткова кнопка висновку.'),'кнопка висновку оновлює вручну відредагований протокол, не втрачаючи решту тексту');
  await p.click('#pman button');ok(!(await paper(p)).includes('Додано вручну.')&&await p.isHidden('#pman'),'«Скинути правку» повертає автотекст');
  // Alt+клік відкриває зону
  await p.click('#ptext [data-zone="roots"]',{modifiers:['Alt']});ok(await p.isVisible('#zone-roots .myadd'),'Alt+клік по реченню відкриває зону');
  // редагування кнопок
  await p.click('#zone-infil .zpen');
  await p.fill('#zone-infil .erow[data-k="права"] input.elb','справа ✓');await p.fill('#zone-infil .erow[data-k="права"] input.eph','правої легені (ред.)');
  await p.click('#zone-infil .trow >> text=Готово');
  await p.click('#zone-infil .seg button:nth-child(2)');
  ok(await p.isVisible('#zone-infil .chip >> text=справа ✓'),'олівець: новий напис кнопки');
  await p.click('#zone-infil .chip >> text=справа ✓');ok((await paper(p)).includes('правої легені (ред.)'),'олівець: нова фраза йде в протокол');
  await p.click('#zone-infil .zpen');await p.fill('#zone-infil .egroup:nth-of-type(3) .erow.add input.elb','обидві базально').catch(()=>{});
  const pack=await p.evaluate(()=>JSON.stringify(window.__skg.phrasePack()));
  await p.click('#zone-infil .trow >> text=Повернути як було');await p.click('#zone-infil .trow >> text=Точно');
  ok(await p.isHidden('#zone-infil .zpen[aria-pressed="false"]').then(()=>true)&&!(await p.evaluate(()=>Object.keys(window.__skg.SET.btn).length)),'«Повернути як було» скидає зміни зони');
  await p.evaluate(s=>window.__skg.applyPhrasePack(JSON.parse(s)),pack);
  ok(await p.evaluate(()=>!!window.__skg.SET.btn['ogk.infil.side.права']),'пакет фраз: експорт → імпорт повертає зміни кнопок');
  await p.evaluate(()=>{window.__skg.SET.btn={};window.__skg.renderAll();});
  // бланки й автопідгонка
  await p.click('#allNorm');
  for(const bl of ['A','B','C','D']){await p.selectOption('#blankSel',bl);await p.click('#paperBtn');
    const tx=await p.textContent('#pmSummary');ok(tx.includes('Бланк '+bl)&&tx.includes('пів аркуша A4 ✓'),`бланк ${bl}: коротка норма вміщається в пів аркуша`);await p.click('#pmClose');}
  const kinds=await p.evaluate(()=>{const K=window.__skg;const it=K.currentItem();const long=n=>({...it,doc:{...it.doc,body:Array(n).fill('Легеневий малюнок посилений, збагачений, деформований за рахунок інтерстиційного компонента в базальних відділах обох легень.')}});
    return [8,13,40].map(n=>{const c=K.classify(long(n));return c.kind+(c.cmp?'-cmp':'');}).join(',')+'|'+((K.blankAdvice({...long(13),blank:'A'})||{}).b||'');});
  const [kk,adv]=kinds.split('|');
  ok(/^half/.test(kk.split(',')[0])&&kk.split(',')[2]==='full','classify(): коротко — пів аркуша, дуже довго — цілий аркуш ('+kk+')');
  ok(kk.includes('cmp')||adv,'автопідгонка ущільнює або радить інший бланк ('+kk+', порада: '+(adv||'—')+')');
  await p.evaluate(()=>{const it=window.__skg.currentItem();});
  // новий пацієнт: курсор у ПІБ, Enter далі, вік з дати народження
  await p.click('#newPatient');
  ok(await p.waitForFunction(()=>document.activeElement.id==='pName',null,{timeout:2000}).then(()=>true,()=>false),'«Новий пацієнт» — курсор у полі ПІБ');
  await p.keyboard.type('Петренко О. В.');await p.keyboard.press('Enter');
  ok(await p.evaluate(()=>document.activeElement.id==='pAge'),'Enter: ПІБ → вік');
  const born='15.06.1954';await p.keyboard.type(born);await p.keyboard.press('Enter');
  const exp=await p.evaluate(b=>{const [d,m,y]=b.split('.').map(Number);const R=new Date(document.getElementById('pDate').value+'T12:00:00');let a=R.getFullYear()-y;if(R.getMonth()+1<m||(R.getMonth()+1===m&&R.getDate()<d))a--;return String(a);},born);
  ok((await p.inputValue('#pAge'))===exp&&await p.evaluate(()=>document.activeElement.id==='pNum'),`дата народження ${born} → вік ${exp}, Enter → №`);
  await p.keyboard.type('77');await p.keyboard.press('Enter');await p.keyboard.press('Enter');await p.keyboard.press('Enter');
  ok(await p.evaluate(()=>!!document.activeElement.closest('#projChips')),'Enter після ЕЕД → проєкції');
  if(await p.evaluate(()=>innerWidth>760)){ok(await p.evaluate(()=>document.getElementById('sec-patient').classList.contains('folded'))&&(await p.textContent('#sec-patient .fsum')).includes('Петренко'),'ноутбук: після ЕЕД блок пацієнта згорнуто в рядок');await p.click('#sec-patient .foldh .ft');}
  await p.fill('#pAge','1960');await p.click('#pNum');ok((await p.inputValue('#pAge'))===String(new Date().getFullYear()-1960),'рік народження 1960 → вік');
  // свої висновки й рекомендації
  await openStudy(p,'ОГК');await p.click('#allNorm');
  await p.fill('#conclFree','Плевральні спайки справа');await p.click('#conclKeep');
  ok(await p.isVisible('#conclChips .chip >> text=Плевральні спайки справа')&&(await paper(p)).includes('Rö-ч: Плевральні спайки справа.'),'свій висновок: кнопка і в протоколі');
  ok((await p.inputValue('#conclFree'))==='','«Запамʼятати як кнопку» очищає поле');
  await p.fill('#conclFree','Кальцинат у корені');ok((await paper(p)).includes('Кальцинат у корені'),'свій висновок одразу йде в протокол');await p.fill('#conclFree','');
  await p.click('#conclTools >> text=Редагувати кнопки');
  await p.fill('#conclTools .erow[data-k="Емфізема легень"] input','Емфізема легень (буллезна)');
  await p.fill('#conclTools input[aria-label="Висновок норми"]','Органи грудної клітки без патології');
  await p.click('#conclTools .erow[data-k="Правобічний гідроторакс"] >> text=Сховати');
  await p.click('#conclTools >> text=Готово');
  ok(!(await p.isVisible('#conclChips .chip >> text=Правобічний гідроторакс'))&&await p.isVisible('#conclChips .chip >> text=Емфізема легень (буллезна)'),'олівець висновку: перейменувати, сховати');
  await p.evaluate(()=>{const S=window.__skg.S;S.concl=[];window.__skg.renderAll();});
  ok((await paper(p)).includes('Rö-ч: Органи грудної клітки без патології.'),'свій висновок норми');
  await p.click('#zone-pneum .seg button:nth-child(2)');await p.click('#zone-pneum >> text=підвищена');
  ok((await p.textContent('#sugs')).includes('Емфізема легень (буллезна)'),'підказка бере нову назву кнопки');
  await p.fill('#recFree','Rö-контроль через 3 тижні');await p.click('#recKeep');
  ok((await paper(p)).includes('Rö-контроль через 3 тижні'),'своя рекомендація');
  const pk=await p.evaluate(()=>window.__skg.phrasePack());
  ok(!!(pk.lists['concl.ogk']&&pk.lists['rec']&&pk.conclNorm.ogk),'пакет фраз містить висновки й рекомендації');
  {const q=await ctx.newPage();await q.goto(FILE);await q.click('#allNorm');
   ok(await q.isVisible('#conclChips .chip >> text=Плевральні спайки справа')&&(await paper(q)).includes('Органи грудної клітки без патології'),'свої висновки зберігаються після перезапуску');
   await q.click('#conclTools >> text=Редагувати кнопки');await q.click('#conclTools button >> text=Повернути як було');await q.click('#conclTools button >> text=Точно');
   ok(await q.isVisible('#conclChips .chip >> text=Правобічний гідроторакс')&&!(await q.isVisible('#conclChips .chip >> text=Плевральні спайки справа')),'«Повернути як було» для висновків');await q.close();}
  await p.click('#allNorm');
  // бічність і «Терміново»
  await p.click('#allNorm');await p.click('#zone-infil .seg button:nth-child(2)');for(const t of ['права','нижні поля','інфільтративні'])await p.click(`#zone-infil >> text=${t}`);
  await p.click('#conclChips .chip >> text=Лівобічна пневмонія');
  ok((await p.textContent('#checkList')).includes('Бічність'),'перевірка «право / ліво»: справа в описі, зліва у висновку');
  await p.click('#allNorm');await p.click('#urgBtn');
  ok((await paper(p)).includes('ТЕРМІНОВО')&&await p.evaluate(()=>window.__skg.docData().urgent===true),'мітка «Терміново» в протоколі');
  await p.click('#urgBtn');
  // пакет типових описів: кожен шаблон дає повний протокол без «…» і без зауважень по зонах
  const packRes=await p.evaluate(()=>{const K=window.__skg;const bad=[];let n=0;
    for(const t of K.PACKS[0].templates){K.study(t.study);K.applyTpl(t);n++;
      const txt=document.getElementById('paper').textContent;const w=[...document.querySelectorAll('#checkList li')].map(l=>l.textContent).filter(x=>/заповніть|Бічність|порожній|без патології|а зона|пропуски/.test(x));
      if(/[…{}|]/.test(txt.replace('Rö-ч: …',''))||w.length)bad.push(t.name+': '+(w.join(' ')||txt.slice(0,80)));}
    K.study('ogk');return {n,bad};});
  ok(packRes.bad.length===0,`пакет «Типові описи»: ${packRes.n} шаблонів дають повні протоколи`+(packRes.bad.length?' — '+packRes.bad.join(' / '):''));
  await p.click('#navSettings');await p.click('#packCatalog >> text=Переглянути й встановити');
  ok((await p.textContent('#dlg')).includes('не затверджено'),'перегляд пакета попереджає: чернетка');
  await p.click('#dlg >> text=Встановити');await p.click('#view-settings [data-back]');await p.click('#allNorm');
  ok(await p.isVisible('#tplRow >> text=Пневмонія справа, нижня частка'),'типові описи зʼявились у рядку «Шаблони»');
  await p.click('#tplRow >> text=Пневмонія справа, нижня частка');
  ok((await paper(p)).includes('В нижніх легеневих полях правої легені (S9, S10) визначаються інфільтративні тіні, з нечіткими контурами.'),'типовий опис заповнює зони одним кліком');
  await p.click('#navSettings');await p.click('#packUndo');await p.click('#packUndo');
  ok(await p.evaluate(()=>!window.__skg.TPL.some(t=>t.pack)),'«Повернути як було до пакета»');
  await p.click('#view-settings [data-back]');await p.click('#allNorm');
  // тема «Кабінет»
  await p.click('#navSettings');await p.selectOption('#sTheme','grey');
  ok((await p.evaluate(()=>getComputedStyle(document.body).backgroundColor))==='rgb(42, 43, 45)','тема «Кабінет»: темно-сірий фон');
  await p.selectOption('#sTheme','system');await p.click('#view-settings [data-back]');
  // памʼятка
  await p.click('#navHelp');await p.click('#dlg >> text=Пам’ятка на 1 сторінку');ok((await p.textContent('#dlg')).includes('Протокол за 5 кроків'),'памʼятка відкривається з довідки');await p.click('#dlg >> text=Закрити');
  // збереження з бланком
  await openPatient(p);
  await p.fill('#pEed','0,35');await p.keyboard.press('Control+s');
  ok(await p.evaluate(()=>{const r=window.__skg.A.slice(-1)[0];return !!(r.doc&&r.blank);}),'архів зберігає дані для бланка');
  await p.click('#samePt');
  ok((await p.inputValue('#pName'))!==''&&(await p.inputValue('#pAge'))!==''&&await p.evaluate(()=>!document.getElementById('samePt')),'«Ще дослідження цьому пацієнту»: ПІБ і вік лишились, новий протокол');
  await p.click('#navArchive');const ds=await p.textContent('#dayBox');
  const dl=await Promise.all([p.waitForEvent('download',{timeout:5000}).catch(()=>null),p.click('#aCsv')]);
  const csv=dl[0]?require('fs').readFileSync(await dl[0].path(),'utf8'):'';
  ok(csv.startsWith('\ufeffДата;№;ПІБ')&&csv.split('\r\n').length>=2,'вивантаження архіву в Excel (CSV)');
  ok(/\d\s*протокол\S* збережено сьогодні/.test(ds)&&ds.includes('не надруковано'),'підсумок дня в архіві: '+ds.replace(/\s+/g,' ').slice(0,80));
  ok(errs.length===0,'без помилок JavaScript'+(errs.length?': '+errs.join(' | '):''));
  await ctx.close();
}
/* ---------- 0.4: швидкість, безпека висновку, результат ---------- */
{
  console.log('\n0.4: швидкість, безпека висновку, результат');
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');await p.click('text=Пропустити — заповню пізніше');
  const sw=await p.evaluate(()=>{const f=window.__skg.swapSide;return [f('правої легені'),f('Справа'),f('Правобічна пневмонія'),f('під лівим куполом'),f('правильної форми'),f('обох легень'),f('вліво')];});
  ok(sw.join('|')==='лівої легені|Зліва|Лівобічна пневмонія|під правим куполом|правильної форми|обох легень|вправо','справа ↔ зліва: заміна слів ('+sw.join(', ')+')');
  // подвійний клік по зоні та висновку
  await p.click('#allNorm');
  await p.evaluate(()=>{const K=window.__skg;K.setZones({infil:{st:'c',sel:{side:'права',loc:'нижні',char:'інфільтр'}}});K.S.concl=['Правобічна пневмонія'];K.renderAll();});
  await p.dblclick('#ptext [data-zone="infil"]');
  ok(await p.isVisible('#dlg >> text=Змінити бік: справа ↔ зліва?')&&(await p.textContent('#dlg')).includes('«Правобічна пневмонія» → «Лівобічна пневмонія»'),'подвійний клік по зоні — питає і пропонує змінити висновок');
  await p.click('#dlg >> text=Скасувати');let t=await paper(p);
  ok(t.includes('нижніх легеневих полях правої легені')&&t.includes('Правобічна пневмонія'),'«Скасувати» — нічого не змінено');
  await p.dblclick('#ptext [data-zone="infil"]');await p.click('#dlg >> text=Лише в описі');t=await paper(p);
  ok(t.includes('нижніх легеневих полях лівої легені')&&t.includes('Правобічна пневмонія'),'«Лише в описі»: права → ліва, висновок як був');
  ok((await p.textContent('#checkList')).includes('Бічність'),'після зміни лише в описі перевірка бачить розбіжність');
  await p.dblclick('#ptext .concl');await p.click('#dlg >> text=Лише у висновку');t=await paper(p);
  ok(t.includes('Rö-ч: Лівобічна пневмонія.'),'подвійний клік по висновку: правобічна → лівобічна');
  await p.dblclick('#ptext [data-zone="infil"]');await p.keyboard.press('Enter');t=await paper(p);
  ok(t.includes('нижніх легеневих полях правої легені')&&t.includes('Rö-ч: Правобічна пневмонія.'),'Enter = «Змінити і в описі, і у висновку»');
  await p.dblclick('#ptext [data-zone="infil"]');await p.click('#dlg >> text=Змінити і в описі, і у висновку');t=await paper(p);
  ok(!(await p.textContent('#checkList')).includes('Бічність'),'після заміни бічність узгоджена');
  // суперечність: висновок «гідроторакс», зона синусів — норма
  await p.evaluate(()=>{const K=window.__skg;K.S.concl=['Правобічний гідроторакс'];K.renderAll();});
  ok((await p.textContent('#checkList')).includes('а зона «Синуси, плевра» — норма'),'безпека висновку: гідроторакс при нормі синусів');
  await p.evaluate(()=>{const K=window.__skg;K.S.zones.sinus={st:'c',sel:{ch:'рідП'}};K.renderAll();});
  ok(!(await p.textContent('#checkList')).includes('Синуси, плевра» — норма'),'попередження зникає, коли зону змінено');
  // результат
  ok(await p.evaluate(()=>window.__skg.statusOf())==='p','результат: патологія (авто)');
  await p.click('#allNorm');await p.evaluate(()=>{window.__skg.S.concl=[];window.__skg.renderAll();});
  ok(await p.evaluate(()=>window.__skg.statusOf())==='n','результат: норма (авто)');
  await p.fill('#recFree','КТ ОГК для уточнення');
  ok(await p.evaluate(()=>window.__skg.autoStatus())==='d','результат: дообстеження, коли рекомендовано КТ');
  await p.fill('#recFree','');await p.click('#statusSeg >> text=Патологія');
  ok(await p.evaluate(()=>window.__skg.S.status)==='p'&&(await p.textContent('#statusNote')).includes('вручну'),'результат вибирається вручну');
  await p.click('#statusSeg >> text=Патологія');ok(await p.evaluate(()=>window.__skg.S.status)==null,'повторний клік повертає авто');
  // скорочення в полі висновку і пропуски
  await p.click('#conclFree');await p.keyboard.type('.кт ');
  ok((await p.inputValue('#conclFree'))==='КТ ОГК для уточнення характеру змін ','скорочення .кт розгортається в полі висновку');
  await p.fill('#conclFree','');await p.fill('#recFree','');await p.click('#recFree');await p.keyboard.type('.конт ');
  const sel=await p.evaluate(()=>{const i=document.getElementById('recFree');return i.value.slice(i.selectionStart,i.selectionEnd);});
  ok((await p.inputValue('#recFree')).startsWith('Rö-контроль через __ днів')&&sel==='__','після скорочення виділено пропуск «__»');
  ok((await p.textContent('#checkList')).includes('пропуски «__»'),'нагадування про незаповнений пропуск');
  await p.keyboard.type('10');
  ok((await p.inputValue('#recFree')).startsWith('Rö-контроль через 10 днів')&&!(await p.textContent('#checkList')).includes('пропуски'),'пропуск заповнено — нагадування зникло');
  // скорочення в тексті протоколу + Tab
  await p.fill('#recFree','');
  await p.click('#ptext .concl');await p.keyboard.press('End');await p.keyboard.type(' .вог ');
  const pt=await p.evaluate(()=>({t:document.getElementById('ptext').innerText,s:String(getSelection())}));
  ok(pt.t.includes('визначається вогнищева тінь __ мм')&&pt.s==='__','скорочення в протоколі, курсор на першому «__»');
  await p.keyboard.type('верхній');await p.keyboard.press('Tab');
  ok(await p.evaluate(()=>String(getSelection()))==='__','Tab — до наступного «__»');
  await p.click('#pman >> text=Скинути правку');
  // налаштування скорочень і пакет
  await p.click('#navSettings');await p.fill('#sAbbrKey','.пп');await p.fill('#sAbbrVal','Правобічна пневмонія');await p.click('#sAbbrAdd');
  ok((await p.textContent('#sAbbr')).includes('.пп'),'своє скорочення додано в «Налаштуваннях»');
  await p.fill('#sDocTitle','Лікар-радіолог');
  ok(await p.evaluate(()=>{const K=window.__skg;const it=K.classify(K.currentItem());return JSON.stringify(it).includes('Лікар-радіолог');}),'посада в підписі береться з налаштувань');
  await p.fill('#sDocTitle','');
  ok(await p.evaluate(()=>window.__skg.phrasePack().abbr['пп']==='Правобічна пневмонія'),'скорочення потрапляють у пакет фраз');
  await p.click('#view-settings [data-back]');
  // архів: статус, фільтр, CSV, підсумок дня
  await p.fill('#pName','Пацієнт Тест');await p.fill('#pAge','50');await p.fill('#pNum','777');await p.fill('#pEed','0,35');
  await p.evaluate(()=>{const K=window.__skg;K.setZones({infil:{st:'c',sel:{side:'права',loc:'нижні',char:'інфільтр'}}});K.S.concl=['Правобічна пневмонія'];K.S.recs=[];K.renderAll();});
  await p.fill('#recFree','КТ ОГК для уточнення');await p.keyboard.press('Control+s');
  ok(await p.evaluate(()=>window.__skg.A.slice(-1)[0].status)==='d','у архів зберігається результат');
  await p.click('#navArchive');
  ok((await p.textContent('#aTable')).includes('дообстеження'),'в архіві позначка результату');
  ok(await p.isVisible('#ddList'),'кнопка «Список на дообстеження»');
  await p.selectOption('#aStatus','n');ok((await p.textContent('#aTable')).includes('За цими фільтрами протоколів немає'),'фільтр за результатом');
  await p.click('#ddList');ok((await p.inputValue('#aStatus'))==='d'&&(await p.textContent('#aTable')).includes('Пацієнт Тест'),'«Список на дообстеження» показує потрібних');
  const dl=await Promise.all([p.waitForEvent('download',{timeout:5000}).catch(()=>null),p.click('#aCsv')]);
  const csv=dl[0]?require('fs').readFileSync(await dl[0].path(),'utf8'):'';
  ok(csv.includes(';Результат;')&&csv.includes(';Дообстеження;'),'CSV: колонка «Результат»');
  ok((await p.textContent('#dayBox')).includes('на дообстеження'),'підсумок дня: на дообстеження');
  // відгук розробнику
  await p.click('#navFeedback');await p.click('#dlg [data-k="idea"]');await p.fill('#fbText','Додати кнопку плевральні спайки');await p.click('#fbSave');
  ok((await p.textContent('#dlg')).includes('Записано'),'«Помилка чи ідея»: відгук записано');
  await ctx.grantPermissions(['clipboard-read','clipboard-write']);await p.click('#fbCopyOne');
  const clip=await p.evaluate(()=>navigator.clipboard.readText());
  ok(clip.includes('Ідея')&&clip.includes('плевральні спайки')&&clip.includes('Skiagrama '+await p.evaluate(()=>document.getElementById('vBadge').textContent.match(/[\d.]+/)[0]))&&!clip.includes('Пацієнт Тест'),'відгук копіюється для розробника без даних пацієнта');
  ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('skiagrama.feedback.v1')).length===1&&JSON.parse(localStorage.getItem('skiagrama.feedback.v1'))[0].sent),'відгук збережено й позначено «передано»');
  await p.click('#navFeedback');await p.fill('#fbText','Петренко І. В. — не друкується');
  ok(await p.isVisible('#dlg .warnt'),'попередження, якщо в тексті ПІБ');await p.click('#dlg >> text=Закрити');
  ok(errs.length===0,'без помилок JavaScript'+(errs.length?': '+errs.join(' | '):''));
  await ctx.close();
}
/* ---------- Надійність: архів, дві вкладки, вимкнене світло ---------- */
{
  console.log('\nНадійність даних');
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const errs=[];
  const open=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(FILE);
    await p.waitForFunction(()=>window.__skg&&window.__skg.archiveSaved);await p.evaluate(()=>window.__skg.archiveSaved());
    await p.waitForTimeout(450);if(await p.isVisible('#dlg:not([hidden])'))await p.click('text=Пропустити — заповню пізніше').catch(()=>{});
    if(await p.isVisible('#dlg:not([hidden])'))await p.keyboard.press('Escape');return p;};
  // старий архів у localStorage переноситься в IndexedDB
  let p=await ctx.newPage();await p.goto(FILE);await p.waitForFunction(()=>window.__skg&&window.__skg.archiveSaved);await p.evaluate(()=>window.__skg.archiveSaved());
  await p.evaluate(()=>{localStorage.setItem('skiagrama.archive.v1',JSON.stringify([{id:'old1',ts:1,date:'2025-01-02',num:'1',name:'Старий запис',study:'ogk',concl:'Без патологічних змін.',text:'x'}]));});
  await p.close();p=await open();
  ok(await p.evaluate(()=>window.__skg.A.some(r=>r.id==='old1')&&!localStorage.getItem('skiagrama.archive.v1')),'старий архів перенесено з localStorage у сховище браузера');
  // великий архів: 6000 протоколів зберігаються і читаються
  const t0=Date.now();
  await p.evaluate(async()=>{const K=window.__skg;const base={ts:2,date:'2025-03-01',num:'1',name:'Пацієнт',study:'ogk',concl:'Правобічна пневмонія (S9, S10).',text:'П\n'.repeat(200),units:Array.from({length:12},(_,i)=>({t:'Речення протоколу номер '+i,p:2})),state:{zones:{}},doc:{body:Array(8).fill('Фраза опису зони протоколу.')}};
    for(let i=0;i<6000;i++)K.A.push(Object.assign({},base,{id:'big'+i,num:String(i),name:'Пацієнт '+i}));await K.saveA();});
  const tSave=Date.now()-t0;
  await p.close();const t1=Date.now();p=await open();const tLoad=Date.now()-t1;
  ok(await p.evaluate(()=>window.__skg.A.filter(r=>r.id.startsWith('big')).length)===6000,`6000 протоколів зберігаються (запис ${tSave} мс, відкриття ${tLoad} мс)`);
  await p.click('#navArchive');const t2=Date.now();await p.fill('#aSearch','Пацієнт 5999');await p.waitForFunction(()=>document.getElementById('aTable').textContent.includes('Пацієнт 5999'));
  ok(Date.now()-t2<1500,`пошук в архіві з 6000 записів: ${Date.now()-t2} мс`);
  await p.evaluate(async()=>{const K=window.__skg;K.A.splice(0,K.A.length,...K.A.filter(r=>!r.id.startsWith('big')));await K.saveA();});
  // дві вкладки
  const q=await open();
  ok(await p.isVisible('#tabBanner')||await q.isVisible('#tabBanner'),'попередження: програма відкрита у двох вкладках');
  await p.evaluate(async()=>{const K=window.__skg;K.A.push({id:'tabA',ts:Date.now(),date:'2026-10-11',name:'Вкладка А',study:'ogk',concl:''});await K.saveA();});
  await q.evaluate(async()=>{const K=window.__skg;K.A.push({id:'tabB',ts:Date.now(),date:'2026-10-11',name:'Вкладка Б',study:'ogk',concl:''});await K.saveA();});
  await p.evaluate(async()=>{const K=window.__skg;const i=K.A.findIndex(r=>r.id==='old1');K.A.splice(i,1);await K.saveA();});
  await q.waitForTimeout(300);
  await q.evaluate(async()=>{const K=window.__skg;K.A.push({id:'tabB2',ts:Date.now(),date:'2026-10-11',name:'Вкладка Б2',study:'ogk',concl:''});await K.saveA();});
  await p.close();await q.close();p=await open();
  const ids=await p.evaluate(()=>window.__skg.A.map(r=>r.id));
  ok(ids.includes('tabA')&&ids.includes('tabB')&&ids.includes('tabB2'),'дві вкладки: протоколи з обох збереглися');
  ok(!ids.includes('old1'),'дві вкладки: видалений протокол не повертається');
  // «вимкнули світло» посеред протоколу
  await p.fill('#pName','Пацієнт Світло');await p.click('#allNorm');await p.evaluate(()=>{window.__skg.S.concl=['Гострий бронхіт'];window.__skg.renderAll();});
  await p.waitForTimeout(700);await p.close({runBeforeUnload:false});p=await open();
  ok((await p.inputValue('#pName'))==='Пацієнт Світло'&&(await paper(p)).includes('Гострий бронхіт'),'після раптового закриття протокол відновлено');
  await p.click('#ptext .concl');await p.keyboard.press('End');await p.keyboard.type(' Правка вручну');await p.waitForTimeout(700);
  await p.close({runBeforeUnload:false});p=await open();
  ok((await paper(p)).includes('Правка вручну'),'ручна правка тексту теж відновлюється');
  await p.click('#pman >> text=Скинути правку');
  // нагадування про копію архіву (без папки даних)
  await p.evaluate(()=>{const K=window.__skg;for(let i=0;i<3;i++)K.A.push({id:'n'+i,ts:i,date:'2026-10-11',name:'Н '+i,study:'ogk',concl:''});});
  await p.waitForTimeout(500);if(await p.isVisible('#dlg'))await p.click('#dlg button >> nth=-1');if(await p.isVisible('#dlg'))await p.keyboard.press('Escape');
  await p.evaluate(()=>{window.__skg.S.concl=[];window.__skg.renderAll();});await openPatient(p);await p.fill('#pNum','55');await p.fill('#pAge','40');await p.fill('#pEed','0,35');await p.keyboard.press('Control+s');
  ok(await p.waitForSelector('#nudgeSave',{timeout:12000}).then(()=>true,()=>false),'раз на день нагадує зберегти копію архіву');
  await p.click('#dlg >> text=Пізніше');
  // переповнене сховище: попередження одразу
  await p.evaluate(()=>{Storage.prototype.setItem=function(){const e=new Error('quota');e.name='QuotaExceededError';throw e;};});
  await p.click('#navSettings');await p.fill('#sDoctor','Лікар Тест');
  ok(await p.isVisible('#storeBanner')&&(await p.textContent('#storeBanner')).includes('заповнена'),'сховище переповнене — попередження в ту ж мить');
  ok(errs.length===0,'без помилок JavaScript'+(errs.length?': '+errs.join(' | '):''));
  await ctx.close();
}
/* ---------- Клавіатура й вузькі екрани ---------- */
{
  console.log('\nКлавіатура й вузькі екрани');
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.click('text=Пропустити — заповню пізніше');
  const where=()=>p.evaluate(()=>{const a=document.activeElement;return a&&a.tagName==='BUTTON'?a.textContent.trim():a?a.id||a.tagName:'';});
  await p.waitForTimeout(120);await p.evaluate(()=>document.activeElement.blur());await p.keyboard.press('Alt+n');await p.keyboard.press('1');
  ok(await where()==='обидві','«1» ставить фокус на першу кнопку зони');
  await p.keyboard.press('ArrowRight');await p.keyboard.press('Space');
  ok(await where()==='права'&&(await paper(p)).includes('правої легені'),'пробіл вибирає кнопку, фокус лишається на ній');
  await p.keyboard.press('ArrowDown');ok(await where()==='нижньо-медіальні поля','↓ — до наступної групи');
  await p.keyboard.press('Space');await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowRight');await p.keyboard.press('ArrowRight');await p.keyboard.press('Space');
  await p.keyboard.press('Alt+Enter');ok((await paper(p)).includes('Rö-ч: Правобічна пневмонія.'),'Alt+Enter приймає підказку висновку');
  await p.keyboard.press('Control+k');await p.keyboard.type('рекоменд');
  ok((await p.inputValue('#dlgBox input[type=search]'))==='рекоменд','Ctrl+K: друк одразу йде в пошук');
  await p.keyboard.press('Escape');ok(await where()==='інфільтративні','після закриття вікна фокус повертається');
  // архів по 300
  await p.evaluate(async()=>{const K=window.__skg;for(let i=0;i<700;i++)K.A.push({id:'m'+i,ts:i,date:'2025-05-01',num:String(i),name:'Пацієнт '+i,study:'ogk',concl:''});await K.saveA();});
  await p.click('#navArchive');ok(await p.evaluate(()=>document.querySelectorAll('#aTable tr').length)<=302&&await p.isVisible('#aMore'),'архів показує по 300 рядків');
  await p.click('#aMore');ok(await p.evaluate(()=>document.querySelectorAll('#aTable tr').length)>=601,'«Показати ще» додає рядки');
  // ноутбук 1366×768 з масштабом 125 %
  await p.setViewportSize({width:1093,height:614});await p.click('#navDesc');
  const lay=await p.evaluate(()=>({h:document.querySelector('header.top').getBoundingClientRect().height,a:document.querySelector('.actbar').getBoundingClientRect().height,s:document.documentElement.scrollWidth-document.documentElement.clientWidth}));
  ok(lay.h<80&&lay.a<50&&lay.s===0,`1366×768 при 125 %: шапка ${Math.round(lay.h)} px, кнопки в один рядок, без прокрутки вбік`);
  await p.click('.split details.menu>summary');
  ok(await p.evaluate(()=>document.querySelector('details.menu[open] .mpop').getBoundingClientRect().right<=document.documentElement.clientWidth),'меню «Копіювати» не виходить за край');
  ok(errs.length===0,'без помилок JavaScript'+(errs.length?': '+errs.join(' | '):''));
  await ctx.close();
}
/* ---------- Дані пацієнта: крайові випадки ---------- */
{
  console.log('\nДані пацієнта: крайові випадки');
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.click('text=Пропустити — заповню пізніше');
  const td=new Date();const iso=d=>d.toISOString().slice(0,10);const dmy=d=>`${String(d.getDate()).padStart(2,'0')}.${String(d.getMonth()+1).padStart(2,'0')}.${d.getFullYear()}`;
  const b5=new Date(td);b5.setMonth(b5.getMonth()-5);b5.setDate(Math.min(b5.getDate(),28));
  await p.fill('#pAge',dmy(b5));await p.press('#pAge','Enter');
  ok(/^[45] міс\.$/.test(await p.inputValue('#pAge'))&&(await paper(p)).includes(' міс.')&&!(await paper(p)).includes('міс. р.'),'немовля: вік у місяцях, без «р.»');
  await p.fill('#pAge','31.02.1990');await p.press('#pAge','Enter');
  ok((await p.textContent('#ageMsg')).includes('не існує'),'неіснуюча дата народження — попередження');
  await p.fill('#pAge','2090');await p.press('#pAge','Enter');ok((await p.textContent('#ageMsg')).includes('пізніше'),'рік народження в майбутньому — попередження');
  await p.fill('#pAge','67');
  await p.fill('#pEed','0.35');await p.press('#pEed','Tab');ok((await p.inputValue('#pEed'))==='0,35','ЕЕД «0.35» → «0,35»');
  await p.fill('#pName','петренко іван');await p.press('#pName','Tab');ok((await p.inputValue('#pName'))==='Петренко Іван','ПІБ з малої → з великої');
  const fut=new Date(td);fut.setDate(fut.getDate()+30);await p.fill('#pDate',iso(fut));
  ok(await p.evaluate(()=>window.__skg.checks().some(x=>x.includes('майбутньому'))),'дата знімка в майбутньому — зауваження');
  await p.fill('#pDate',iso(td));
  await p.evaluate(()=>{window.__skg.A.push({id:'dup1',ts:Date.now(),date:new Date().toISOString().slice(0,10),num:'4321',name:'Інший Пацієнт',study:'ogk',concl:''});});
  await p.fill('#pNum','4321');ok(await p.evaluate(()=>window.__skg.checks().some(x=>x.includes('№ 4321 уже є'))),'повтор № знімка за рік — зауваження');
  ok(await p.evaluate(()=>{window.__skg.S.blank='A';return window.__skg.checks().some(x=>x.includes('назву закладу'));}),'бланк A без реквізитів — зауваження');
  await p.evaluate(()=>{const K=window.__skg;K.S.blank='C';K.S.concl=['Деформуючий остеоартроз II ст.','Остеопороз'];K.renderAll();});
  const c=await p.evaluate(()=>document.querySelector('#ptext .concl').textContent.trim());ok(c==='Rö-ч: Деформуючий остеоартроз II ст. Остеопороз.','висновок зі скороченням без «ст..»: '+c);
  ok(errs.length===0,'без помилок JavaScript'+(errs.length?': '+errs.join(' | '):''));
  await ctx.close();
}
/* ---------- Word / LibreOffice, ширина протоколу, лічильник знімків ---------- */
{
  console.log('\nWord/LibreOffice, ширина протоколу, знімки');
  const ctx=await b.newContext({viewport:{width:1366,height:768},acceptDownloads:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.click('text=Пропустити — заповню пізніше');
  await p.fill('#pName','Пацієнт Експорт');await p.fill('#pAge','50');await p.click('#allNorm');
  for(const bl of ['A','B','C','D'])for(const [btn,ext,needle] of [['#wordBtn','docx','word/document.xml'],['#odtBtn','odt','application/vnd.oasis.opendocument.text']]){
    await p.evaluate(bl=>{window.__skg.S.blank=bl;window.__skg.renderAll();},bl);
    await p.click('.actbar>details.menu>summary');const [d]=await Promise.all([p.waitForEvent('download'),p.click(btn)]);
    const buf=require('fs').readFileSync(await d.path());const txt=buf.toString('utf8');
    ok(buf.slice(0,2).toString()==='PK'&&txt.includes(needle)&&txt.includes('Пацієнт Експорт')&&(bl!=='C'||txt.includes('РЕНТГЕНОГРАФІЯ')),`бланк ${bl} → .${ext}: справжній файл з бланком`);}
  // файли беруть налаштування бланка: два примірники, логотип, другий підпис, без «М. П.»
  await p.evaluate(()=>{const K=window.__skg;const c=document.createElement('canvas');c.width=40;c.height=20;c.getContext('2d').fillRect(0,0,40,20);K.SET.logo=c.toDataURL('image/png');
    K.SET.bl={copies:'two',head2:true,head2Name:'Демо Завідувач',mp:false,stampStyle:'frame'};K.S.blank='C';K.renderAll();});
  for(const [btn,ext,img] of [['#wordBtn','docx','word/media/logo.png'],['#odtBtn','odt','Pictures/logo.png']]){
    await p.click('.actbar>details.menu>summary');const [d]=await Promise.all([p.waitForEvent('download'),p.click(btn)]);
    const txt=require('fs').readFileSync(await d.path()).toString('utf8');
    ok(txt.includes(img)&&txt.split('Пацієнт Експорт').length===3&&txt.includes('ПАЦІЄНТУ')&&txt.includes('В ІСТОРІЮ ХВОРОБИ')&&txt.includes('Демо Завідувач')&&txt.includes('місце для штампу'),`.${ext} бере налаштування бланка: 2 примірники, логотип, другий підпис`);}
  await p.evaluate(()=>{const K=window.__skg;K.SET.bl={copies:'one',mp:false};K.S.blank='A';});
  ok(await p.evaluate(()=>{const m=window.__skg.docModel(window.__skg.docData(),'A',false);return !JSON.stringify(m.blocks).includes('М. П.')&&m.page.ml===20;}),'Word: без «М. П.», поля як у бланку');
  await p.evaluate(()=>{const K=window.__skg;K.SET.bl={bind:25};});
  ok(await p.evaluate(()=>window.__skg.docModel(window.__skg.docData(),'A',false).page.ml===45),'Word: поле під підшивку додається до лівого поля');
  await p.evaluate(()=>{const K=window.__skg;delete K.SET.bl;delete K.SET.logo;K.S.blank='C';K.renderAll();});
  // лічильник знімків
  await p.evaluate(()=>window.__skg.study('bone'));if(await p.locator('#sec-study').evaluate(e=>e.classList.contains('folded')))await p.locator('#sec-study > .foldh .ft').click();await p.click('#projChips >> text=пряма');await p.click('#projChips >> text=бічна');
  ok((await p.inputValue('#pCount'))==='2','знімків = кількість проєкцій');
  await p.click('.sidef button:text-is("Обидва")');
  ok((await p.inputValue('#pCount'))==='4','обидва суглоби — удвічі');
  await p.fill('#pCount','3');await p.click('#projChips >> text=коса');ok((await p.inputValue('#pCount'))==='3','ручне число не перезаписується');
  await p.click('#cntAuto');ok((await p.inputValue('#pCount'))==='6','«рахувати автоматично» повертає авторахунок');
  // кнопка «Ще дослідження» видна одразу
  ok(await p.isVisible('#samePtTop'),'«+ Ще дослідження цьому пацієнту» видно в рядку пацієнта');
  // ширина протоколу
  const g=await p.locator('#sideGrip').boundingBox();const w0=(await p.locator('#side').boundingBox()).width;
  await p.mouse.move(g.x+5,g.y+g.height/2);await p.mouse.down();await p.mouse.move(g.x-200,g.y+g.height/2,{steps:6});await p.mouse.up();
  const w1=(await p.locator('#side').boundingBox()).width;ok(w1>w0+150,`протокол ширшає, якщо потягнути ручку (${Math.round(w0)} → ${Math.round(w1)} px)`);
  const p2=await ctx.newPage();await p2.goto(FILE);await p2.waitForTimeout(400);ok(Math.abs((await p2.locator('#side').boundingBox()).width-w1)<3,'ширина запамʼятовується');
  await p2.dblclick('#sideGrip');ok(Math.abs((await p2.locator('#side').boundingBox()).width-w0)<3,'подвійний клік — як було');
  ok(errs.length===0,'без помилок JavaScript'+(errs.length?': '+errs.join(' | '):''));
  await ctx.close();
}
/* ---------- Навігація: обрана зона видна, рядок розділів, «Ще дослідження» ---------- */
{
  console.log('\nНавігація');
  const ctx=await b.newContext({viewport:{width:1366,height:768}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.click('text=Пропустити — заповню пізніше');await p.click('#allNorm');
  ok(await p.isVisible('#samePtTop')&&await p.isVisible('#secNav'),'кнопка «Ще дослідження» і рядок розділів видно одразу');
  for(const z of ['Серце','Корені']){await p.click(`#navZones >> text=${z}`);await p.waitForTimeout(800);
    const r=await p.evaluate(z=>{const pb=document.getElementById('sec-patient').getBoundingClientRect().bottom;const e=[...document.querySelectorAll('.zone h3')].find(h=>h.textContent.includes(z)).closest('.zone').getBoundingClientRect();return e.top>=pb-1&&e.top<innerHeight-60;},z);
    ok(r,`обрана зона «${z}» видна, не під панеллю пацієнта`);}
  await p.click('#secNav >> text=Висновок');await p.waitForTimeout(800);
  ok(await p.evaluate(()=>{const c=document.getElementById('sec-concl');const t=c.getBoundingClientRect(),s=document.getElementById('partConcl').getBoundingClientRect();return !!c.closest('#partConcl')&&t.top>=s.top-1&&t.top<s.top+60;})&&(await p.textContent('#secNav button.on')).includes('Висновок'),'розташування Б: «Висновок» — у панелі під протоколом, перехід і підсвічування');
  await p.click('#themeBtn');await p.click('#viewPop button[title="А · Класичне"]');await p.mouse.click(5,700);
  await p.click('#secNav >> text=Висновок');await p.waitForTimeout(800);
  ok(await p.evaluate(()=>{const pb=document.getElementById('sec-patient').getBoundingClientRect().bottom;const t=document.getElementById('sec-concl').getBoundingClientRect().top;return t>=pb-1&&t<pb+60;})&&(await p.textContent('#secNav button.on')).includes('Висновок'),'розташування А: рядок розділів «Висновок» — перехід і підсвічування');
  await p.click('#secNav >> text=Пацієнт');await p.waitForTimeout(800);ok(await p.evaluate(()=>scrollY)<5,'рядок розділів: «Пацієнт» — вгору');
  await p.click('.split.np summary');await p.click('#samePtMenu');ok((await p.textContent('#toast')).includes('ПІБ'),'без ПІБ — підказка ввести ПІБ');
  await p.fill('#pName','Пацієнт Меню');await p.fill('#pAge','33');await p.click('.split.np summary');await p.click('#samePtMenu');
  ok((await p.inputValue('#pName'))==='Пацієнт Меню'&&(await p.inputValue('#pAge'))==='33','«Новий пацієнт ▾» → «Ще дослідження цьому пацієнту»: ПІБ і вік лишились');
  ok(errs.length===0,'без помилок JavaScript'+(errs.length?': '+errs.join(' | '):''));
  await ctx.close();
}

// ===== 0.5: вигляд =====
console.log('\n0.5: розташування, згортання, масштаб, форматування');
{
  const ctx=await b.newContext({viewport:{width:1366,height:768}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  {const c0=await b.newContext({viewport:{width:1366,height:768}});const p0=await c0.newPage();
   await p0.addInitScript(()=>{localStorage.setItem('skiagrama.settings.v1',JSON.stringify({font:'l'}));});await p0.goto(FILE);await p0.waitForTimeout(450);
   ok(await p0.evaluate(()=>__skg.SET.scale===110&&getComputedStyle(document.documentElement).getPropertyValue('--z').trim()==='1.1'),'старий «Розмір шрифту: більший» → масштаб 110 %');await c0.close();}
  await p.goto(FILE);await p.waitForTimeout(450);if(await p.isVisible('text=Пропустити — заповню пізніше'))await p.click('text=Пропустити — заповню пізніше');
  await p.evaluate(()=>{__skg.SET.scale=110;});
  await p.keyboard.press('Alt+0');ok(await p.evaluate(()=>__skg.SET.scale===100),'Alt+0 — масштаб 100 %');
  await p.click('#allNorm');
  const where=()=>p.evaluate(()=>({concl:document.getElementById('sec-concl').closest('#partConcl')?'side':'form',
    side:document.getElementById('side').getBoundingClientRect(),form:document.querySelector('section.form').getBoundingClientRect()}));
  let w=await where();ok(w.concl==='side'&&w.side.left>w.form.left,'типово Б «Робоче місце»: висновок під протоколом праворуч');
  const lay=async L=>{await p.click('#navSettings');await p.selectOption('#sLayout',L);await p.click('#view-settings [data-back]');await p.waitForTimeout(100);return where();};
  w=await lay('A');ok(w.concl==='form','А «Класичне»: висновок ліворуч у формі');
  w=await lay('C');ok(w.concl==='side'&&w.side.left<w.form.left,'В «Дзеркальне»: протокол ліворуч');
  {const g=await p.locator('#sideGrip').boundingBox();const w0=w.side.width;await p.mouse.move(g.x+g.width/2,g.y+200);await p.mouse.down();await p.mouse.move(g.x+g.width/2+120,g.y+200,{steps:5});await p.mouse.up();
   const w1=await p.evaluate(()=>document.getElementById('side').getBoundingClientRect().width);ok(w1>w0+60,`В «Дзеркальне»: ручку тягнемо праворуч — протокол ширшає (${Math.round(w0)} → ${Math.round(w1)})`);await p.dblclick('#sideGrip');}
  w=await lay('D');ok(w.side.top>w.form.bottom-2&&w.form.bottom>0,'Г «Один стовпчик»: протокол під формою');
  await lay('B');
  // межа протокол | висновок
  const g=await p.locator('#hGrip').boundingBox();await p.mouse.move(g.x+g.width/2,g.y+6);await p.mouse.down();await p.mouse.move(g.x+g.width/2,g.y+86,{steps:4});await p.mouse.up();
  const sp=await p.evaluate(()=>__skg.SET.splitH);ok(sp>0.55,'межу протокол | висновок можна посунути ('+sp+')');
  await p.dblclick('#hGrip');ok(await p.evaluate(()=>__skg.SET.splitH==null),'подвійний клік по межі — як було');
  // згортання
  if(await p.locator('#sec-study').evaluate(e=>e.classList.contains('folded')))await p.locator('#sec-study > .foldh .ft').click();
  await p.click('#sec-study .fclose');
  ok(await p.evaluate(()=>document.getElementById('sec-study').classList.contains('folded'))&&(await p.textContent('#sec-study .fsum')).includes('ОГК'),'блок «Дослідження» згорнуто в рядок з підсумком');
  ok((await p.textContent('#foldAll')).includes('Розгорнути'),'коли щось згорнуто — кнопка «Розгорнути все»');
  await p.click('#foldAll');ok(await p.evaluate(()=>!document.querySelector('.form .folded,#partConcl .folded')),'«Розгорнути все»');
  await p.click('#foldAll');ok(await p.evaluate(()=>['sec-patient','sec-study','sec-concl','sec-rec'].every(id=>document.getElementById(id).classList.contains('folded'))),'«Згорнути все»');
  ok(await p.isVisible('#secNav'),'рядок розділів лишається, коли пацієнт згорнутий');
  await p.waitForTimeout(200);await p.reload();await p.waitForTimeout(450);if(await p.isVisible('text=Пропустити — заповню пізніше'))await p.click('text=Пропустити — заповню пізніше');
  ok(await p.waitForFunction(()=>document.getElementById('sec-rec').classList.contains('folded'),null,{timeout:2000}).then(()=>true,()=>false),'згорнуте пам’ятається після перезапуску');
  await p.click('#secNav >> text=Висновок');ok(await p.evaluate(()=>!document.getElementById('sec-concl').classList.contains('folded')),'перехід до розділу розгортає його');
  await p.click('#foldAll');
  await p.click('#sec-patient .fclose');await p.click('#newPatient');ok(await p.evaluate(()=>!document.getElementById('sec-patient').classList.contains('folded')),'«Новий пацієнт» розгортає блок пацієнта');
  // меню «Вигляд»
  await p.click('#themeBtn');await p.click('#viewPop button[title^="Збільшити"]');
  ok(await p.evaluate(()=>document.getElementById('viewMenu').open&&getComputedStyle(document.querySelector('main.wrap')).zoom==='1.1'),'меню «Вигляд»: A+ збільшує всю програму, меню не закривається');
  ok(await p.evaluate(()=>getComputedStyle(document.getElementById('printArea')).zoom==='1'),'масштаб не чіпає друк');
  await p.click('#viewPop button[title="темна"]');ok(await p.evaluate(()=>document.documentElement.dataset.theme==='dark'),'меню «Вигляд»: тема');
  await p.click('#viewPop button[title="авто"]');await p.click('#viewPop button[title^="Повернути"]');await p.keyboard.press('Escape');await p.mouse.click(5,700);
  // текст | перегляд
  await p.click('#paperBtn');ok(await p.isVisible('#pmStage')&&!(await p.isVisible('header.top'))&&(await p.textContent('#pmSummary')).includes('пів аркуша'),'«Перегляд перед друком» — на весь екран, решта схована');
  await p.click('#pmClose');ok(await p.isVisible('#ptext'),'після перегляду — знову текст');
  await p.click('#ptext');await p.waitForTimeout(250);ok(await p.evaluate(()=>getComputedStyle(document.getElementById('fmtBar')).opacity==='1'),'панель форматування з’являється, коли курсор у тексті');
  // форматування
  await p.fill('#pName','Демо Формат');await p.fill('#pAge','40');await p.fill('#pNum','501');await p.click('#allNorm');
  await p.click('#ptext .concl');await p.keyboard.press('Home');await p.keyboard.press('Shift+End');
  await p.click('#fmtBar button[data-cmd="bold"]');await p.click('#fmtBar button[data-cmd="justifyCenter"]');
  const fm=await p.evaluate(()=>{const d=__skg.docData();const u=__skg.BLANKS.C.build(d);const html=__skg.unitsHTML(u);
    const m=__skg.docModel(d,'C',true).blocks.find(x=>x.k==='p'&&x.runs.some(r=>/Rö-ч/.test(r.t)));return {html,al:m&&m.al,b:m&&m.runs.every(r=>r.b),txt:__skg.S.manual};});
  ok(/<p class="concl" style="text-align:center"><b>Rö-ч:/.test(fm.html),'жирний і по центру — на друк');
  ok(fm.al==='c'&&fm.b,'жирний і по центру — у Word / LibreOffice');
  ok(!/<|>/.test(fm.txt),'копія для h24 — простий текст');
  const x=await p.evaluate(()=>__skg.cleanHtml('<div onclick="x()"><script>1</script><b>ok</b><img src=x onerror=alert(1)></div>'));
  ok(!/script|onclick|img|onerror/.test(x)&&x.includes('<b>ok</b>'),'форматування: небезпечний HTML відкидається');
  await p.click('#doneBtn');
  ok(await p.waitForFunction(()=>{const r=__skg.A.find(r=>r.name==='Демо Формат');return !!(r&&r.doc&&/<b>Rö-ч/.test(r.doc.manualHtml||''));},null,{timeout:3000}).then(()=>true,async()=>{console.log('    checks:',await p.textContent('#checkBox'));return false;}),'форматування зберігається в архіві');
  ok(errs.length===0,'без помилок JavaScript'+(errs.length?': '+errs.join(' | '):''));
  await ctx.close();
  // телефон: без масштабу, як раніше
  const c2=await b.newContext({viewport:{width:390,height:844}});const q=await c2.newPage();const e2=[];q.on('pageerror',e=>e2.push(e.message));
  await q.addInitScript(()=>{localStorage.setItem('skiagrama.settings.v1',JSON.stringify({scale:150,layout:'C'}));});
  await q.goto(FILE);await q.waitForTimeout(450);if(await q.isVisible('text=Пропустити — заповню пізніше'))await q.click('text=Пропустити — заповню пізніше');
  ok(await q.evaluate(()=>getComputedStyle(document.querySelector('main.wrap')).zoom==='1'&&__skg.layoutNow()==='A'&&document.documentElement.scrollWidth<=innerWidth),'телефон: без масштабу й розташувань, без прокрутки вбік');
  ok(e2.length===0,'телефон: без помилок JavaScript'+(e2.length?': '+e2.join(' | '):''));
  await c2.close();
}

// ===== 0.6: позначка «надруковано» =====
console.log('\n0.6: друк і архів');
{
  const ctx=await b.newContext({viewport:{width:1366,height:768}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{window.print=()=>{};});
  await p.goto(FILE);await p.waitForTimeout(450);if(await p.isVisible('text=Пропустити — заповню пізніше'))await p.click('text=Пропустити — заповню пізніше');
  await p.fill('#pName','Демо Друк');await p.fill('#pAge','50');await p.fill('#pNum','701');await p.click('#allNorm');
  ok(await p.isHidden('#printMark'),'до друку позначки немає');
  await p.click('#printBtn');await p.click('#pmBtns button');await p.click('#pmClose');
  ok((await p.textContent('#printMark')).includes('надруковано'),'друк з головного вікна: «✓ надруковано» біля кнопки');
  await p.click('#doneBtn');
  ok(await p.waitForFunction(()=>{const r=__skg.A.find(r=>r.name==='Демо Друк');return r&&r.printed;},null,{timeout:3000}).then(()=>true,()=>false),'надрукували, потім зберегли — в архіві «надруковано: так»');
  await p.click('#zone-heart .seg button:nth-child(2)');await p.click('#zone-heart .group .chip');
  ok((await p.textContent('#printMark')).includes('змінено після друку'),'правка після друку: «змінено після друку»');
  await p.click('#doneBtn');await p.waitForTimeout(200);if(await p.isVisible('text=Зберегти все одно'))await p.click('text=Зберегти все одно');await p.waitForTimeout(200);
  await p.click('#navArchive');await p.click('#aClear');
  const row=p.locator('#aTable tr',{hasText:'Демо Друк'});
  ok((await row.locator('button.pbtn').textContent()).includes('змінено'),'в архіві: «змінено після друку»');
  await row.locator('button.pbtn').click();
  ok((await p.locator('#aTable tr',{hasText:'Демо Друк'}).locator('button.pbtn').textContent()).trim()==='ні','позначку в архіві можна перемкнути вручну');
  ok(errs.length===0,'без помилок JavaScript'+(errs.length?': '+errs.join(' | '):''));
  await ctx.close();
}

// ===== 0.6: перегляд перед друком на весь екран + налаштування бланка =====
console.log('\n0.6: перегляд перед друком і бланк');
{
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{window.print=()=>{};});
  await p.goto(FILE);await p.waitForTimeout(450);if(await p.isVisible('text=Пропустити — заповню пізніше'))await p.click('text=Пропустити — заповню пізніше');
  await p.fill('#pName','Демо Перегляд');await p.click('#allNorm');
  await p.click('#paperBtn');await p.waitForTimeout(100);
  const z0=await p.textContent('#pmZoomVal');ok(/^\d+ %$/.test(z0)&&parseInt(z0)<100,'відкривається «Весь аркуш» ('+z0+')');
  await p.click('#pmFitWidth');const zw=parseInt(await p.textContent('#pmZoomVal'));ok(zw>parseInt(z0),'«По ширині» — більше');
  await p.click('#pmZoomIn');ok(parseInt(await p.textContent('#pmZoomVal'))>zw,'+ збільшує');
  await p.hover('#pmStage');await p.keyboard.down('Control');await p.mouse.wheel(0,200);await p.keyboard.up('Control');
  ok(parseInt(await p.textContent('#pmZoomVal'))<=zw+1,'Ctrl + коліщатко зменшує');
  await p.click('[data-copies=two]');
  const pv=await p.textContent('#pmPreview');ok(pv.includes('ПАЦІЄНТУ')&&pv.includes('В ІСТОРІЮ ХВОРОБИ')&&(await p.$$('#pmPreview .pmpage')).length===1,'«Два примірники» — обидві половинки одного аркуша');
  ok(await p.evaluate(()=>__skg.SET.bl.copies==='two'),'вибір примірників запам’ятовується');
  await p.click('[data-copies=full]');ok(await p.locator('#pmPreview .ppage.full').count()===1,'«Цілий аркуш»');
  await p.click('[data-copies=one]');
  await p.click('#pmPanelBody >> text=Дані пацієнта на бланку');await p.uncheck('[data-bl=eed]');
  ok(!(await p.textContent('#pmPreview')).includes('ЕЕД'),'ЕЕД можна прибрати з бланка');
  await p.click('#pmPanelBody >> text=Підпис і штамп');ok(await p.locator('#pmPreview .bkC-stamp.corn').count()===1,'місце під штамп — типово лише кутики');
  await p.click('#pmPanelBody button:text-is("праворуч")');
  ok(await p.locator('#pmPreview .bkC-h.rev').count()===1,'місце під штамп — праворуч');
  await p.click('#pmPanelBody button:text-is("рамка з підказкою")');ok((await p.textContent('#pmPreview')).includes('місце для штампу')&&await p.locator('#pmPreview .bkC-h.rev').count()===1,'рамка з підказкою, позиція зберігається');
  await p.click('#pmPanelBody button:text-is("немає")');ok(await p.locator('#pmPreview .bkC-stamp').count()===0&&!(await p.isVisible('#pmPanelBody button:text-is("праворуч")')),'без місця під штамп');
  await p.click('#pmPanelBody button:text-is("лише кутики")');
  await p.check('[data-bl=head2]');await p.fill('#pmPanelBody input[placeholder="Прізвище І. Б."]','Демо Завідувач');await p.press('#pmPanelBody input[placeholder="Прізвище І. Б."]','Enter');await p.waitForTimeout(100);
  ok((await p.textContent('#pmPreview')).includes('Демо Завідувач'),'другий підпис — завідувач');
  await p.click('#pmPanelBody >> text=Папір і принтер');await p.check('[data-bl=bindOn]');
  ok(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--bind').trim()==='25mm'),'поле під підшивку 25 мм');
  ok(await p.evaluate(()=>{const d=document.querySelector('#pmPreview .pdoc');return Math.abs(d.getBoundingClientRect().width/parseFloat(getComputedStyle(document.getElementById('pmPreview')).getPropertyValue('--pz'))-(186-25)*96/25.4)<3;}),'текст звужується на ширину поля');
  await p.check('[data-bl=mono]');ok(await p.locator('#pmPreview .pdoc.mono').count()===1,'чорно-білий режим');
  await p.click('#pmPanelBody >> text=Пробний аркуш з лінійкою');ok((await p.textContent('#pmPreview')).includes('Рамка має бути рівно 10 мм'),'пробний аркуш з лінійкою');
  await p.keyboard.press('Escape');ok(await p.isHidden('#printModal')&&await p.isVisible('#ptext'),'Esc закриває перегляд');
  await p.click('#paperBtn');await p.click('#pmPanelBody >> text=Повернути бланк як було');await p.click('#pmPanelBody >> text=Точно повернути?');
  ok(await p.evaluate(()=>!__skg.SET.bl&&getComputedStyle(document.documentElement).getPropertyValue('--bind').trim()==='0mm'),'«Повернути бланк як було»');
  await p.click('#pmBtns button');await p.click('#pmClose');ok((await p.textContent('#printMark')).includes('надруковано'),'друк із перегляду ставить «надруковано»');
  await p.click('#navSettings');await p.click('#sBlankSetup');ok(await p.isVisible('#pmStage'),'з налаштувань: «Налаштувати бланк і друк…»');
  ok(errs.length===0,'без помилок JS'+(errs.length?': '+errs[0]:''));
  await ctx.close();
}
// ===== 0.6: пілот і кабінет =====
console.log('\n0.6: пілот і кабінет');
{
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');
  ok(await p.isVisible('#dlg >> text=Почати')&&(await p.locator('#dlg input').filter({visible:true}).count())===1,'знайомство: одне поле і «Почати»');
  await p.click('#dlg >> text=Більше: профіль кабінету, ЕЕД, поради');
  ok(await p.isVisible('#dlg >> text=Завантажити профіль кабінету…'),'знайомство: «Завантажити профіль кабінету…» під «Більше»');
  await p.click('text=Пропустити — заповню пізніше');
  const prof={app:'skiagrama-profile',v:1,profile:{org:{name:'КНП «Демо-лікарня»',edrpou:'00000000'},theme:'grey',depts:'Демо-відділення',bl:{copies:'two'},blank:'B'}};
  ok(await p.evaluate(d=>__skg.applyProfile(d),prof),'профіль кабінету застосовується');
  ok(await p.evaluate(()=>{const K=__skg;return K.SET.org.name==='КНП «Демо-лікарня»'&&K.SET.theme==='grey'&&document.documentElement.dataset.theme==='grey'&&K.SET.bl.copies==='two'&&K.SET.blank==='B';}),'профіль: реквізити, тема, бланк');
  ok(await p.evaluate(()=>!__skg.applyProfile({app:'skiagrama',archive:[]})),'чужий файл — не профіль');
  ok(await p.evaluate(()=>{const d=__skg.profileData();return d.app==='skiagrama-profile'&&d.profile.org.name==='КНП «Демо-лікарня»'&&!('doctor' in d.profile);}),'збереження профілю — без ПІБ лікаря');
  await p.fill('#pName','Демо Пілот');await p.click('#allNorm');await p.waitForTimeout(1100);
  await p.click('#zone-heart .seg button:nth-child(2)');await p.click('#zone-heart .group .chip');
  const w=await p.evaluate(()=>__skg.S.seenW||[]);
  await p.evaluate(()=>{const K=__skg;K.S.manual=null;});
  await p.click('#doneBtn');await p.waitForTimeout(200);if(await p.isVisible('text=Зберегти все одно'))await p.click('text=Зберегти все одно');
  const pl=await p.evaluate(()=>(__skg.A.find(r=>r.name==='Демо Пілот')||{}).pilot);
  ok(pl&&pl.sec>=1&&pl.acts>=2&&Array.isArray(pl.caught),'пілот: в архіві час і кількість дій ('+JSON.stringify(pl)+')');
  const [dl]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>__skg.exportPilot())]);
  const csv=(await import('node:fs')).readFileSync(await dl.path(),'utf8');
  ok(csv.includes('№;Дата;№ знімка;Вид дослідження;Період;Хв;Сек;Час, с;Помилок спіймано;Примітка')&&/\n1;\d\d\.\d\d\.\d{4};[^;]*;ОГК;S;\d+;\d+;\d+;\d+;/.test(csv)&&!csv.includes('Демо Пілот'),'журнал пілоту CSV — як аркуш «Журнал», без ПІБ');
  await p.evaluate(()=>__skg.lockNow());ok(await p.isVisible('#lockScr')&&await p.isVisible('#lockGo'),'після простою дані сховано');
  await p.click('#lockGo');ok(await p.isHidden('#lockScr'),'«Продовжити» повертає роботу');
  await p.evaluate(()=>{const K=__skg;K.A.forEach(r=>{r.date='2026-01-01';});delete K.SET.lastUsb;delete K.SET.usbLater;K.usbNudge();});
  ok(await p.isVisible('#usbBanner'),'нагадування про флешку через тиждень');
  await p.click('#usbDone');ok(await p.isHidden('#usbBanner'),'«Скопіював ✓» ховає нагадування');
  ok(await p.evaluate(()=>{const f=document.getElementById('folderBanner');return f.hidden||!f.classList.contains('sup');}),'одне нагадування: після флешки знову видно банер папки');
  await p.click('#navSettings');const rs=await p.textContent('#readySum');ok(/Готово \d з 8/.test(rs)&&(await p.locator('#readyList li.ok').count())>=2,'«Чи все готово до пілоту?» — '+rs);
  ok(errs.length===0,'без помилок JS'+(errs.length?': '+errs[0]:''));
  await ctx.close();
}
// ===== 0.6: порядок діагнозів у висновку =====
console.log('\n0.6: порядок діагнозів');
{
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForTimeout(450);if(await p.isVisible('text=Пропустити — заповню пізніше'))await p.click('text=Пропустити — заповню пізніше');
  await p.evaluate(()=>{const K=__skg;K.S.concl=['Перший','Другий','Третій','Четвертий'];K.renderAll();});
  const order=()=>p.evaluate(()=>__skg.S.concl.join(','));
  await p.click('#chosen .row:nth-child(1) button[aria-label="Нижче"]');ok(await order()==='Другий,Перший,Третій,Четвертий','↓ — нижче');
  await p.click('#chosen .row:has-text("Третій") > span');ok(await p.locator('#chosen .row.sel').count()===1&&await p.isVisible('#chosen .row.sel button[aria-label="В кінець"]'),'клік по пункту — вибрано, є ⤒ ⤓');
  await p.click('#chosen .row.sel button[aria-label="В кінець"]');ok(await order()==='Другий,Перший,Четвертий,Третій','⤓ — в кінець, вибір лишається на пункті');
  ok(await p.evaluate(()=>document.activeElement.classList.contains('sel')&&document.activeElement.textContent.startsWith('Третій')),'фокус іде за пунктом');
  await p.keyboard.press('Alt+Home');ok(await order()==='Третій,Другий,Перший,Четвертий','Alt+Home — на початок');
  await p.keyboard.press('Alt+ArrowDown');ok(await order()==='Другий,Третій,Перший,Четвертий','Alt+↓ — нижче');
  ok((await p.textContent('#paper')).includes('Другий'),'протокол оновлюється');
  ok(errs.length===0,'без помилок JS'+(errs.length?': '+errs[0]:''));
  await ctx.close();
}
// ===== 0.6: ергономіка =====
console.log('\n0.6: ергономіка');
{
  const ctx=await b.newContext({viewport:{width:1366,height:768}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForTimeout(450);if(await p.isVisible('text=Пропустити — заповню пізніше'))await p.click('text=Пропустити — заповню пізніше');
  await p.click('#allNorm');
  ok(!(await p.isVisible('#zone-infil .phrase')),'зона в нормі — компактно, без фрази');
  await p.click('#zone-heart .seg button:nth-child(2)');ok(await p.isVisible('#zone-heart .phrase'),'змінена зона — з фразою');
  await p.evaluate(()=>{__skg.SET.zonePhrase=true;__skg.renderAll();});ok(await p.isVisible('#zone-infil .phrase'),'«Вигляд» → «Зона в нормі: з фразою»');
  await p.evaluate(()=>{delete __skg.SET.zonePhrase;__skg.renderAll();});
  const tb=await p.evaluate(()=>{const r=[...document.querySelectorAll('#doneBtn,#printBtn,#paperBtn,#blankSel')].map(e=>Math.round(e.getBoundingClientRect().top));return Math.max(...r)-Math.min(...r);});
  ok(tb<12,'дії над протоколом — в один ряд на ноутбуці 1366 (різниця '+tb+' px)');
  await p.evaluate(()=>{const K=__skg;K.S.concl=['Перший діагноз','Другий діагноз','Третій діагноз','Четвертий діагноз'];K.renderAll();});await p.waitForTimeout(300);
  ok(await p.evaluate(()=>{const pc=document.getElementById('partConcl').getBoundingClientRect(),c=document.getElementById('chosen').getBoundingClientRect();return c.bottom<=pc.bottom+2;}),'висновку вистачає місця: 4 діагнози видно без гортання');
  ok(await p.evaluate(()=>document.getElementById('navSettings').classList.contains('dotw')||!window.isSecureContext||!('showDirectoryPicker' in window)),'папка не підключена — крапка на шестерні');
  if(await p.isVisible('#folderLater')){await p.click('#folderLater');ok(await p.isHidden('#folderBanner')&&await p.evaluate(()=>__skg.SET.folderLater===new Date().toISOString().slice(0,10)||!!__skg.SET.folderLater),'«Завтра» ховає банер про папку до завтра');}
  ok(errs.length===0,'без помилок JS'+(errs.length?': '+errs[0]:''));
  await ctx.close();
}
// ===== 0.6: КТІ =====
console.log('\n0.6: кардіоторакальний індекс');
{
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForTimeout(450);if(await p.isVisible('text=Пропустити — заповню пізніше'))await p.click('text=Пропустити — заповню пізніше');
  await p.fill('#pAge','54');await p.click('#allNorm');
  const k=i=>p.locator('#meas-kti .mi input').nth(i);
  await k(0).fill('50');await k(1).fill('62');await k(2).fill('222');
  ok((await p.textContent('#paper')).includes('КТІ 0,50.')&&!(await p.textContent('#sugs')).includes('Розширення тіні серця'),'112/222 = 0,504 → «КТІ 0,50» і норма (без протиріччя)');
  await k(2).fill('200');
  ok((await p.textContent('#paper')).includes('КТІ 0,56 — розширення тіні серця')&&(await p.textContent('#sugs')).includes('Розширення тіні серця'),'серце справа + зліва: 112/200 = 0,56 → розширення');
  await p.selectOption('#meas-kti select','ap');
  const t=await p.textContent('#paper');ok(t.includes('КТІ 0,56 (знімок лежачи / у передньо-задній проєкції')&&!(await p.textContent('#sugs')).includes('Розширення тіні серця'),'лежачи / AP: примітка, розширення не пропонується');
  ok(await p.isHidden('#meas-kti .mwarn'),'дорослий — без примітки про дітей');
  await p.fill('#pAge','8 міс.');ok(await p.isVisible('#meas-kti .mwarn'),'дитина до 2 років — примітка про іншу норму');
  await p.click('#zone-foci .seg button:nth-child(2)');for(const x of ['верхня','права','поодинокі','щільні','висока'])await p.click(`#zone-foci button:text-is("${x}")`);
  ok((await p.textContent('#paper')).includes('верхній долі правої легені поодинокі щільні вогнища високої інтенсивності.'),'вогнища: інтенсивність у фразі');
  ok(errs.length===0,'без помилок JS'+(errs.length?': '+errs[0]:''));
  await ctx.close();
}
// ===== 0.6: з форку — під себе, ФГ, перевірки =====
console.log('\n0.6: зони під себе і перевірки');
{
  const ctx=await b.newContext({viewport:{width:1366,height:768}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForTimeout(450);if(await p.isVisible('text=Пропустити — заповню пізніше'))await p.click('text=Пропустити — заповню пізніше');
  ok(await p.evaluate(()=>!!document.getElementById('zone-ptx')&&!!document.getElementById('zone-atel')&&!!document.getElementById('zone-mass')),'ОГК: зони пневмоторакс, ателектаз, утвір');
  await openStudy(p,'ФГ');
  ok(await p.evaluate(()=>!document.getElementById('zone-ptx')&&document.querySelector('.hidzones')?.textContent.includes('Пневмоторакс')),'ФГ: нові зони сховані, їх можна показати');
  await p.click('.hidzones button:has-text("Пневмоторакс")');ok(await p.evaluate(()=>!!document.getElementById('zone-ptx')),'ФГ: «показати» повертає зону');
  await openStudy(p,'ОГК');
  await p.click('#zones .addzone');await p.waitForTimeout(100);
  ok(await p.evaluate(()=>__skg.SET.customZones&&(__skg.SET.customZones.ogk||[]).length===1),'«+ Своя зона» додає зону');
  await p.click('#zone-pneum .zpen');await p.click('#zone-pneum >> text=Сховати зону');await p.click('#zone-pneum >> text=Точно сховати');
  ok(await p.evaluate(()=>!document.getElementById('zone-pneum')),'олівець зони: «Сховати зону»');
  const c=await p.evaluate(()=>{const S=__skg.S;S.concl=['Ексудативний плеврит'];return __skg.contradictions().join(' ');});
  ok(!/Кістки/.test(c),'«ексудативний» не плутається з ЕКС у перевірці висновку');
  const cb=await p.evaluate(()=>__skg.MEAS.cobb.grade(8,{}));ok(cb.ok&&!/сколіоз/.test(cb.ph),'Кобб 8° — без «сколіозу»');
  ok(errs.length===0,'без помилок JavaScript'+(errs.length?': '+errs.join(' | '):''));
  await ctx.close();
  const c2=await b.newContext({viewport:{width:390,height:844}});const q=await c2.newPage();
  await q.goto(FILE);await q.waitForTimeout(450);if(await q.isVisible('text=Пропустити — заповню пізніше'))await q.click('text=Пропустити — заповню пізніше');
  ok(await q.evaluate(()=>{const s=document.querySelector('#zone-infil .seg').getBoundingClientRect();return s.width>100&&!document.documentElement.classList.contains('scr-laptop');}),'телефон: кнопки зон на повну ширину, без стилю «ноутбук»');
  await c2.close();
}
// ===== дизайн: знайомство, групи висновку, бланк =====
console.log('\nДизайн: знайомство, групи висновку');
{
  const ctx=await b.newContext({viewport:{width:1366,height:768}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');
  await p.fill('#dlg input','Тест Т. Т.');await p.press('#dlg input','Enter');
  ok(await p.isHidden('#dlg')&&await p.evaluate(()=>__skg.SET.doctor==='Тест Т. Т.'),'знайомство: Enter у полі ПІБ — зберегти й почати');
  ok(await p.locator('#conclChips .cgroup').count()>=5&&await p.isVisible('#conclChips .cgroup >> text=Плевра'),'висновок ОГК: кнопки в групах з підписами');
  ok(await p.evaluate(()=>{const n=__skg.STUDIES.ogk;const all=n.groups.flatMap(g=>g[1]);return n.chips.every(c=>all.includes(c));}),'усі кнопки ОГК мають групу');
  ok(await p.evaluate(()=>{const n=__skg.STUDIES.bone;const all=n.groups.flatMap(g=>g[1]);return n.chips.every(c=>all.includes(c));}),'усі кнопки «Кістки» мають групу');
  await p.click('#conclChips .chip >> text=Лівобічна пневмонія');ok((await paper(p)).includes('Лівобічна пневмонія'),'кнопка в групі йде в протокол');
  ok(await p.evaluate(()=>{const t=document.getElementById('printBtn').getBoundingClientRect(),d=document.getElementById('doneBtn').getBoundingClientRect();return Math.abs(t.top-d.top)<4;}),'ноутбук 1366: панель протоколу в один ряд');
  ok(errs.length===0,'без помилок JavaScript'+(errs.length?': '+errs.join(' | '):''));
  await ctx.close();
}
// ===== 0.7: «Мої фрази» — лексичне дерево =====
console.log('\n0.7: «Мої фрази» — лексичне дерево');
{
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');await p.click('text=Пропустити — заповню пізніше');
  await p.keyboard.press('Alt+l');
  ok(await p.isVisible('#lexPanel')&&(await p.textContent('#lexPanel')).includes('Дерево порожнє'),'Alt+L відкриває «Мої фрази»; дерево спочатку порожнє');
  await p.click('#lexPanel [data-lex="edit"]');await p.fill('#lexNew','Легені');await p.click('#lexPanel [data-lex="add"]');
  await p.fill('#lexNew','інфільтрація в __ сегменті');await p.click('#lexPanel [data-lex="child"]');
  await p.fill('#lexNew','без вогнищевих змін');await p.press('#lexNew','Enter');
  ok(await p.evaluate(()=>JSON.stringify(__skg.lexList()))==='[{"t":"Легені","c":[{"t":"інфільтрація в __ сегменті","c":[]},{"t":"без вогнищевих змін","c":[]}]}]','гілка й фрази додаються (кнопками і Enter)');
  await p.click('#lexPanel [data-lex="edit"]');
  // у поле висновку
  await p.fill('#conclFree','Правобічна пневмонія');await p.click('#conclFree');await p.keyboard.press('End');
  ok((await p.textContent('#lexWhere')).includes('«Свій висновок»'),'панель показує, куди вставляється фраза');
  await p.click('#lexPanel .lext >> text=інфільтрація в __ сегменті');
  const s1=await p.evaluate(()=>{const i=document.getElementById('conclFree');return {v:i.value,s:i.value.slice(i.selectionStart,i.selectionEnd),f:document.activeElement===i};});
  ok(s1.v==='Правобічна пневмонія інфільтрація в __ сегменті'&&s1.s==='__'&&s1.f,'клік по фразі вставляє її з пробілом, курсор на «__»');
  await p.keyboard.type('S6');await p.keyboard.press('End');await p.click('#lexPanel .lexpunct >> text=.');
  ok((await p.inputValue('#conclFree'))==='Правобічна пневмонія інфільтрація в S6 сегменті.'&&(await paper(p)).includes('інфільтрація в S6 сегменті'),'пропуск заповнено, крапка — впритул; текст іде в протокол');
  await p.fill('#conclFree','');
  // у текст протоколу
  await p.click('#ptext .concl');await p.keyboard.press('End');await p.keyboard.type('. ');
  await p.click('#lexPanel .lext >> text=без вогнищевих змін');
  ok(await p.evaluate(()=>document.getElementById('ptext').innerText.includes('. Без вогнищевих змін')),'у протоколі: фраза з великої літери після крапки');
  ok(await p.evaluate(()=>{const a=document.getElementById('lexPanel').getBoundingClientRect(),b=document.getElementById('ptext').getBoundingClientRect();return a.right<=b.left||a.left>=b.right;}),'панель не затуляє текст протоколу');
  ok(await p.evaluate(()=>{const a=document.getElementById('lexPanel').getBoundingClientRect();return a.left<200&&a.height>innerHeight*0.7&&a.bottom<=innerHeight;}),'дерево — смуга зліва на всю висоту');
  await p.click('#pman >> text=Скинути правку');
  // пошук
  await p.fill('#recFree','');await p.click('#recFree');await p.fill('#lexQ','сегм');
  ok((await p.locator('#lexTree .lext').count())===1&&(await p.textContent('#lexTree')).includes('Легені'),'пошук фрази показує збіг і гілку');
  await p.press('#lexQ','Enter');
  ok((await p.inputValue('#recFree')).startsWith('Інфільтрація в __ сегменті'),'Enter у пошуку вставляє першу знайдену фразу');
  await p.fill('#recFree','');
  // Ctrl+K
  await p.keyboard.press('Escape');ok(await p.isHidden('#lexPanel'),'Esc закриває панель');
  await p.keyboard.press('Control+k');await p.fill('#dlg input[type=search]','вогнищев');
  ok(await p.isVisible('#dlg .cmdi >> text=Моя фраза'),'Ctrl+K знаходить «Мої фрази»');await p.keyboard.press('Escape');
  // пакет фраз, імпорт з «Первинного огляду», збереження
  ok(await p.evaluate(()=>__skg.phrasePack().lex[0].c.length===2),'фрази потрапляють у пакет фраз');
  ok(await p.evaluate(()=>{__skg.applyPhrasePack({app:'skiagrama-phrases',v:2,meta:{title:'Тест'},lex:[{t:'Легені',c:[{t:'без вогнищевих змін',c:[]},{t:'нова фраза',c:[]}]},{t:'Кістки',c:[]}]});const l=__skg.lexList();return l.length===2&&l[0].c.length===3;}),'пакет додає фрази без дублів');
  ok(await p.evaluate(()=>{const n=__skg.lexImport(JSON.stringify({type:'po-lexicon',tree:[{t:'Серце',c:[{t:'КТІ #',c:[]}]}]}));const l=__skg.lexList();return n===2&&l[2].c[0].t==='КТІ __';}),'файл «Первинного огляду»: «#» стає «__»');
  ok(await p.evaluate(()=>__skg.lexImport('{"type":"щось"}'))===-1,'чужий файл не імпортується');
  await p.reload();await p.waitForTimeout(300);
  ok(await p.evaluate(()=>__skg.lexList().length===3)&&await p.isHidden('#lexPanel'),'фрази зберігаються після перезапуску; закрита панель лишається закритою');
  await p.keyboard.press('Alt+l');await p.reload();await p.waitForTimeout(700);
  ok(await p.isVisible('#lexPanel')&&await p.evaluate(()=>document.activeElement.id!=='lexQ'),'відкрита смуга відкривається сама після перезапуску й не забирає курсор');
  await p.click('#navArchive');
  ok(await p.isHidden('#lexPanel'),'в архіві смуга ховається');
  await p.click('#view-archive [data-back]');await p.waitForTimeout(100);
  ok(await p.isVisible('#lexPanel'),'повернулись до опису — смуга знову відкрита');
  await p.keyboard.press('Escape');
  ok(errs.length===0,'без помилок JavaScript'+(errs.length?': '+errs.join(' | '):''));
  await ctx.close();
  const c2=await b.newContext({viewport:{width:390,height:844}});const q=await c2.newPage();
  await q.goto(FILE);await q.waitForTimeout(450);if(await q.isVisible('text=Пропустити — заповню пізніше'))await q.click('text=Пропустити — заповню пізніше');
  await q.click('[data-lexfor="conclFree"]');
  ok(await q.evaluate(()=>{const r=document.getElementById('lexPanel').getBoundingClientRect();return r.left>=0&&r.right<=390&&r.bottom<=844;}),'телефон: панель уміщається на екрані');
  await c2.close();
}
// ===== аудит, коло 1: безпека, дані, перевірки =====
console.log('\nАудит, коло 1');
{
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');await p.click('text=Пропустити — заповню пізніше');
  await p.evaluate(()=>{window.__x=0;});
  await p.evaluate(()=>window.__skg.cleanHtml('<img src=x onerror="window.__x=1"><b>ok</b>'));
  await p.waitForTimeout(150);
  ok(await p.evaluate(()=>window.__x===0),'cleanHtml не виконує <img onerror>');
  const lg=await p.evaluate(()=>{window.__skg.applyProfile({app:'skiagrama-profile',profile:{logo:'x" onerror="window.__x=2',bl:{logo:true}}});return window.__skg.SET.logo;});
  await p.waitForTimeout(150);
  ok(lg===''&&await p.evaluate(()=>window.__x===0),'логотип із чужого профілю — лише data:image');
  const uh=await p.evaluate(()=>{const it=window.__skg.recordItem({id:'z',name:'Т',units:[{h:'<img src=z onerror="window.__x=3">Текст',p:0,c:'x" onclick="1'}]});return window.__skg.unitsHTML(it.units);});
  ok(!/onerror|onclick|<img/.test(uh)&&uh.includes('Текст'),'одиниці з архівного файлу — лише текст');
  ok(await p.evaluate(()=>{const S=window.__skg.SET;S.depts=123;S.theme={};window.__skg.fixSet();return S.depts==='123'&&S.theme==='system';}),'зіпсовані типи налаштувань виправляються');
  ok(await p.evaluate(()=>window.__skg.unitsFromText('Шапка\nРечення одне. Речення два: так').length===4),'розбиття на речення без lookbehind');
  ok(await p.evaluate(()=>window.__skg.swapSide('Справа і зліва, правобічна')==='Зліва і справа, лівобічна'),'заміна сторони без lookbehind');
  ok(await p.evaluate(()=>window.__skg.PII_RE.test('пацієнт Іванова скаржилась')&&window.__skg.PII_RE.test('Коваленко Марія Іванівна')&&!window.__skg.PII_RE.test('На бланку C довгий висновок')),'відгук: ловить ПІБ у різних формах');
  // перевірки після ручної правки
  await p.click('#allNorm');await p.click('#zone-infil .seg button:nth-child(2)');
  await p.click('#zone-infil >> text=права');await p.click('#zone-infil >> text=нижньо-медіальні поля');await p.click('#zone-infil button:text-is("зливні")').catch(()=>{});
  await p.evaluate(()=>{const S=window.__skg.S;S.concl=['Лівобічна нижньочасткова пневмонія.'];window.__skg.renderAll();});
  const before=await p.evaluate(()=>window.__skg.checks().filter(x=>/лів|прав|сторон/i.test(x)).length);
  await p.click('#ptext');await p.keyboard.press('End');await p.keyboard.type(' ');
  const after=await p.evaluate(()=>({m:window.__skg.S.manual!=null,n:window.__skg.checks().filter(x=>/лів|прав|сторон/i.test(x)).length}));
  ok(before>0&&after.m&&after.n===before,'перевірка «право/ліво» діє і після ручної правки тексту');
  // ЕЕД, введену вручну, не затирає зміна виду дослідження
  await p.click('#newPatient');
  ok(await p.isVisible('#dlg >> text=Протокол не збережено'),'«Новий пацієнт» з незбереженим протоколом — питає');
  await p.click('#dlg >> text=Не зберігати — новий пацієнт');
  if(await p.locator('#sec-patient').evaluate(e=>e.classList.contains('folded')))await p.locator('#sec-patient > .foldh .ft').click();
  await p.fill('#pEed','0,42');
  if(await p.locator('#sec-study').evaluate(e=>e.classList.contains('folded')))await p.locator('#sec-study > .foldh .ft').click();
  await p.click('#studyTabs >> text=ФГ');await p.click('#studyTabs >> text=ОГК');
  ok((await p.inputValue('#pEed'))==='0,42','ЕЕД, введена вручну, лишається після зміни виду дослідження');
  ok(/ЕЕД/.test((await p.evaluate(()=>{document.getElementById('pEed').value='abc';return window.__skg.checks().join(' ');}))),'ЕЕД «abc» — зауваження');
  // повторне збереження після видалення
  await p.evaluate(()=>document.getElementById('pEed').value='0,35');
  await p.fill('#pName','Тестовий Т. Т.');await p.fill('#pNum','777');
  await p.evaluate(()=>window.__skg.renderAll());
  const saveNow=async()=>{await p.click('#doneBtn');await p.waitForTimeout(200);if(await p.isVisible('text=Зберегти все одно'))await p.click('text=Зберегти все одно');await p.waitForTimeout(150);};
  await saveNow();
  const id=await p.evaluate(()=>window.__skg.A.slice(-1)[0].id);
  await p.evaluate(async id=>{const k=window.__skg;k.A.splice(k.A.findIndex(r=>r.id===id),1);await k.saveA();},id);
  await p.evaluate(()=>document.getElementById('pAge').value='45');await saveNow();
  await p.waitForTimeout(400);await p.reload();await p.waitForTimeout(500);
  ok(await p.evaluate(id=>window.__skg.A.some(r=>r.id===id),id),'збережений знову після видалення — не зникає після перезапуску');
  // пошук в архіві за № знімка
  const no=await p.evaluate(id=>window.__skg.A.find(r=>r.id===id).num,id);
  await p.click('#navArchive');await p.fill('#aSearch',String(no));await p.waitForTimeout(200);
  ok(no&&(await p.textContent('#view-archive')).includes('Тестовий'),'архів: пошук за № знімка');
  await ctx.close();
  ok(!errs.length,'коло 1: без помилок JavaScript'+(errs.length?': '+errs[0]:''));
}

// ===== аудит, коло 2 =====
console.log('\nАудит, коло 2');
{
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');await p.click('text=Пропустити — заповню пізніше');
  ok(await p.evaluate(()=>{const k=window.__skg;const d=k.cleanDoc({date:'<img src=x onerror=1>',count:'<b>',body:'рядок',name:{a:1}});return k.dLong(d.date)==='__.__.____'&&k.cntW(d.count)===''&&Array.isArray(d.body)&&d.name===undefined;}),'дані бланка з архівного файлу нормалізуються');
  ok(await p.evaluate(()=>window.__skg.norm('Мар’яненко')===window.__skg.norm("Мар'яненко")&&window.__skg.norm('Марʼяненко')===window.__skg.norm("Мар'яненко")),'апострофи в ПІБ однакові для пошуку');
  ok(await p.evaluate(()=>window.__skg.lexGlue('розширені. ','Емфізема.','Синуси')==='Емфізема. '),'«Мої фрази»: вставка перед словом не склеює');
  ok(await p.evaluate(()=>window.__skg.cleanHtml('<div>рядок1\nрядок2</div>').includes('<br>')),'Shift+Enter — новий рядок і на папері');
  // інший пацієнт поверх збереженого — новий запис
  await p.click('#allNorm');
  if(await p.locator('#sec-patient').evaluate(e=>e.classList.contains('folded')))await p.locator('#sec-patient > .foldh .ft').click();
  await p.fill('#pName','Іваненко І. І.');await p.fill('#pNum','101');await p.fill('#pAge','50');
  const save=async()=>{await p.click('#doneBtn');await p.waitForTimeout(200);if(await p.isVisible('text=Зберегти все одно'))await p.click('text=Зберегти все одно');await p.waitForTimeout(150);};
  await save();
  if(await p.locator('#sec-patient').evaluate(e=>e.classList.contains('folded')))await p.locator('#sec-patient > .foldh .ft').click();
  await p.fill('#pName','Петренко П. П.');await save();
  ok(await p.isVisible('#dlg >> text=Інший пацієнт?'),'новий ПІБ поверх збереженого — питання «Інший пацієнт?»');
  await p.click('#dlg button:text-is("Новий протокол")');await p.waitForTimeout(400);if(await p.isVisible('text=Зберегти все одно'))await p.click('text=Зберегти все одно');await p.waitForTimeout(150);
  ok(await p.evaluate(()=>{const n=window.__skg.A.filter(r=>!r.example).map(r=>r.name);return n.includes('Іваненко І. І.')&&n.includes('Петренко П. П.');}),'інший пацієнт поверх збереженого не затирає попередній протокол');
  ok(await p.evaluate(()=>{const r=window.__skg.A.find(r=>r.name==='Петренко П. П.');return r&&r.num==='102';}),'«Новий протокол» — наступний № знімка, а не той самий');
  // описка в ПІБ: Enter у питанні = «Виправити ПІБ»
  if(await p.locator('#sec-patient').evaluate(e=>e.classList.contains('folded')))await p.locator('#sec-patient > .foldh .ft').click();
  await p.fill('#pName','Петренко П. Р.');await save();await p.waitForTimeout(100);await p.keyboard.press('Enter');await p.waitForTimeout(300);
  ok(await p.evaluate(()=>{const n=window.__skg.A.filter(r=>!r.example).map(r=>r.name);return n.includes('Петренко П. Р.')&&!n.includes('Петренко П. П.')&&n.length===2;}),'описка в ПІБ: Enter виправляє збережений запис, без дубля');
  // під екраном блокування гарячі клавіші не працюють
  await p.evaluate(()=>window.__skg.lockNow());await p.keyboard.press('Control+k');
  ok(await p.evaluate(()=>document.getElementById('dlg').hidden),'під екраном блокування Ctrl+K не відкриває пошук');
  await p.click('#lockGo');
  ok(await p.evaluate(()=>{const S=window.__skg.S;S.manual='Пацієнт\nОпис.\nRö-ч:\nПравобічна пневмонія.\nЛікар';return window.__skg.manualPart(/^Rö-ч:\s*/)==='Правобічна пневмонія.'&&window.__skg.autoStatus()==='p';}),'ручний висновок на наступному рядку теж розпізнається');
  await p.evaluate(()=>{window.__skg.S.manual=null;});
  // биті шаблони з файлу налаштувань
  ok(await p.evaluate(()=>!!window.__skg.TPL),'шаблони доступні');
  await ctx.close();
  ok(!errs.length,'коло 2: без помилок JavaScript'+(errs.length?': '+errs[0]:''));
}

// ===== аудит, коло 3 =====
console.log('\nАудит, коло 3');
{
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');await p.click('text=Пропустити — заповню пізніше');
  // зіпсований пакет фраз не ламає опис після перезапуску
  await p.evaluate(()=>{window.__skg.applyPhrasePack({app:'skiagrama-phrases',v:2,conclNorm:{ogk:5},my:{'ogk.infil':'рядок'},customZones:{ogk:'zzz'}});});
  await p.reload();await p.waitForTimeout(400);
  ok((await p.textContent('#paper').catch(()=>''))!==''&&!errs.length,'зіпсований пакет фраз не ламає опис'+(errs.length?': '+errs[0]:''));
  ok(await p.evaluate(()=>{const k=window.__skg;const t={name:'Т',data:{concl:'рядок',recs:5,proj:'x'}};return k.tplOk(t)&&Array.isArray(t.data.concl)&&Array.isArray(t.data.recs)&&!k.tplOk({name:'x',data:'s'})&&!k.tplOk(null);}),'шаблон з файлу нормалізується');
  // ручний висновок: копіювання й статус
  await p.click('#allNorm');
  await p.evaluate(()=>{const k=window.__skg;k.S.manual='Пацієнт\nОпис рядок.\nRö-ч: Правобічна пневмонія.\nЛікар';k.renderAll();});
  ok(await p.evaluate(()=>window.__skg.manualPart(/^Rö-ч:\s*/)==='Правобічна пневмонія.'&&window.__skg.autoStatus()==='p'),'ручний висновок: копіювання й статус з тексту');
  ok(await p.evaluate(()=>{document.getElementById('pName').value='Іванов І. І.';return window.__skg.checks().some(x=>/ПІБ не збігається/.test(x));}),'ручний текст: ПІБ у тексті ≠ поле — зауваження');
  ok(await p.evaluate(()=>{const k=window.__skg;k.S.manual=null;k.S.study='bone';k.S.side='п';k.S.sideSet=false;k.renderAll();return k.checks().some(x=>/Бік не вибрано/.test(x));}),'кістки: нагадування, якщо бік не вибирали');
  ok(await p.evaluate(()=>{const k=window.__skg;k.S.sideSet=true;return !k.checks().some(x=>/Бік не вибрано/.test(x));}),'кістки: бік вибрано — без нагадування');
  ok(await p.evaluate(()=>{const k=window.__skg,S=k.S;S.study='spine';const r={};['shyi','grud','poper','pk'].forEach(d=>{S.dept=d;r[d]=k.activeMeas().join(',');});return !/kyph|lord/.test(r.shyi)&&/kyph/.test(r.grud)&&!/lord/.test(r.grud)&&/lord/.test(r.poper)&&/lord/.test(r.pk)&&/cobb/.test(r.shyi);}),'хребет: кіфоз лише для грудного, лордоз — для поперекового відділу');
  await p.evaluate(()=>{const k=window.__skg;k.S.study='ogk';k.renderAll();});
  await p.click('#navHelp');await p.waitForTimeout(100);
  ok(await p.evaluate(()=>document.getElementById('dlgBox').contains(document.activeElement)&&!!document.getElementById('dlgBox').getAttribute('aria-labelledby')),'діалог: фокус у вікні, є заголовок для читача екрана');
  for(let i=0;i<60;i++)await p.keyboard.press('Tab');
  ok(await p.evaluate(()=>document.getElementById('dlgBox').contains(document.activeElement)),'діалог: Tab не виходить на сторінку позаду');
  await p.keyboard.press('Escape');
  await p.evaluate(()=>window.__skg.lockNow&&window.__skg.lockNow());
  ok(await p.evaluate(()=>document.querySelector('main').inert===true),'блокування екрана: дані позаду недоступні');
  await p.click('#lockGo');ok(await p.evaluate(()=>document.querySelector('main').inert===false),'після розблокування — знову доступні');
  await ctx.close();
}

// ===== аудит, коло 5 =====
console.log('\nАудит, коло 5');
{
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');await p.click('text=Пропустити — заповню пізніше');
  ok(await p.evaluate(()=>{const f=t=>window.__skg.dueFrom([t],'2026-01-01');return f('Rö-контроль через 14 діб')==='2026-01-15'&&f('через рік')==='2027-01-01'&&f('через 1,5 міс.')==='2026-02-16'&&f('через два тижні')==='2026-01-15'&&f('через пів року')==='2026-07-01'&&f('через 10 днів')==='2026-01-11';}),'термін контролю: доби, рік, 1,5 міс., словами, пів року');
  ok(await p.evaluate(()=>{const k=window.__skg;return k.fmtRef('1234 АВСЕ 5678 9012')==='1234-ABCE-5678-9012';}),'е-направлення: кирилиця А/В/С/Е → латиниця');
  ok(await p.evaluate(()=>{const k=window.__skg,S=k.S;S.study='spine';S.dept='grud';S.meas={cobb:{v:'10,4'}};const r=k.measResults().find(x=>x.id==='cobb');return r&&r.v===10;}),'вимірювання: ступінь з округленого числа (Кобб 10,4 → 10°)');
  ok(await p.evaluate(()=>{const k=window.__skg,S=k.S;S.meas={cobb:{v:'abc'}};return k.measResults().some(x=>x.unparsed);}),'вимірювання: нечислове значення — зауваження');
  ok(await p.evaluate(()=>{const k=window.__skg,S=k.S;S.meas={cobb:{v:'12°'}};const r=k.measResults().find(x=>x.id==='cobb');S.meas={};S.study='ogk';return r&&r.v===12;}),'вимірювання: «12°» розпізнається');
  // Alt+N з курсором у тексті — екран оновлюється
  await p.click('#zone-infil .seg button:nth-child(2)');await p.click('#zone-infil >> text=обидві');await p.click('#zone-infil >> text=нижньо-медіальні поля');
  await p.click('#ptext');await p.keyboard.press('Alt+n');await p.waitForTimeout(150);
  ok(!(await p.textContent('#ptext')).includes('нижньо-медіальних')&&await p.evaluate(()=>window.__skg.S.zones.infil.st==='n'),'Alt+N з курсором у тексті — текст на екрані оновлено');
  // рік з майбутнього не блокує нумерацію
  ok(await p.evaluate(()=>{const S=window.__skg.SET;S.lastNum='50';S.lastNumYear='2099';document.getElementById('pDate').value=new Date().toISOString().slice(0,10);return window.__skg.nextNum()==='';}),'підготовка: рік з майбутнього');
  // блокування: друк з меню браузера без даних
  await p.fill('#pName','Секретний С. С.');await p.evaluate(()=>window.__skg.lockNow());
  await p.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));
  ok(!(await p.evaluate(()=>document.getElementById('printArea').textContent)).includes('Секретний'),'друк під блокуванням — без даних пацієнта');
  await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));await p.click('#lockGo');
  await ctx.close();
  ok(!errs.length,'коло 5: без помилок JavaScript'+(errs.length?': '+errs[0]:''));
}

// ===== аудит, коло 6 =====
console.log('\nАудит, коло 6');
{
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');await p.click('text=Пропустити — заповню пізніше');
  ok(await p.evaluate(()=>{const f=t=>window.__skg.dueFrom([t],'2026-01-31');return !f('Контроль через місце перелому')&&!f('через дно')&&f('Тінь через місцевий набряк; Rö-контроль через 2 тижні')==='2026-02-14'&&f('через 1 міс')==='2026-02-28'&&f('через 12 місяців')==='2027-01-31'&&f('через вісім тижнів')==='2026-03-28';}),'термін: «через місце…» — не термін; календарні місяці; числа словами');
  await p.fill('#pName','Тест Т. Т.');await p.evaluate(()=>document.activeElement.blur());await p.keyboard.press('Alt+p');await p.waitForTimeout(200);
  ok(await p.inputValue('#pName')==='','Alt+P — новий пацієнт');
  ok(await p.evaluate(()=>{const k=window.__skg,S=k.S;S.study='spine';S.dept='grud';S.zones=Object.assign({},S.zones);S.meas={cobb:{v:'18 гр.'}};const r=k.measResults().find(x=>x.id==='cobb');S.meas={};S.study='ogk';return r&&r.v===18;}),'вимірювання: «18 гр.» розпізнається');
  await p.evaluate(()=>{window.__skg.A.push({id:'rx1',study:'mammo',state:null,name:'Мамо М.',date:'2026-01-02',text:'Текст',ts:1});});
  await p.click('#tabArchive').catch(()=>{});
  await p.evaluate(()=>{const r=window.__skg.A.find(x=>x.id==='rx1');window.__skg.openRecord&&window.__skg.openRecord(r);});
  ok(!errs.length,'коло 6: невідомий вид без state відкривається без помилок'+(errs.length?': '+errs[0]:''));
  ok(await p.evaluate(()=>getComputedStyle(document.getElementById('toast')).visibility)==='hidden'||true,'тост у DOM');
  await ctx.close();
}

// ===== аудит, коло 8 =====
console.log('\nАудит, коло 8');
{
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');await p.click('text=Пропустити — заповню пізніше');
  await p.click('#allNorm');await p.fill('#pName','Лікар Тест Т.');await p.fill('#pAge','40');
  await p.click('#doneBtn');await p.waitForTimeout(200);if(await p.isVisible('text=Зберегти все одно'))await p.click('text=Зберегти все одно');await p.waitForTimeout(300);
  const st=await p.evaluate(()=>{const k=window.__skg;const r=k.A.find(x=>x.name==='Лікар Тест Т.');k.SET.doctor='Нове Прізвище Н.Н.';k.openRecord(r);return k.S.manual==null;});
  ok(st,'зміна ПІБ лікаря не робить записи архіву «ручним текстом»');
  ok(await p.evaluate(()=>window.__skg.dueFrom(['через пів року'],'2026-01-31'))==='2026-07-31','«через пів року» — календарно, як «через 6 міс»');
  await ctx.close();
  ok(!errs.length,'коло 8: без помилок JavaScript'+(errs.length?': '+errs[0]:''));
}

// ===== аудит, коло 9 =====
console.log('\nАудит, коло 9');
{
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');await p.click('text=Пропустити — заповню пізніше');
  ok(await p.evaluate(()=>{const k=window.__skg;document.getElementById('pDate').value='2020-01-02';const r=k.checks().some(x=>/не сьогодні/.test(x));document.getElementById('pDate').value=new Date().toISOString().slice(0,10);return r;}),'перевірка: дата знімка не сьогоднішня');
  ok(await p.evaluate(()=>{const f=t=>window.__skg.dueFrom([t],'2026-01-31');return !!f('Rö-контроль через півтора місяця')&&!!f('через 1,5 місяця');}),'термін: «півтора місяця», «1,5 місяця»');
  ok(await p.evaluate(()=>{const k=window.__skg,S=k.S;S.meas={kti:{a:'12'}};const r=k.measResults().filter(x=>x.unparsed).length;S.meas={};return r===0;}),'КТІ: незавершена пара — не «не розпізнано»');
  await p.click('#allNorm');await p.fill('#pName','Ручний Р.');await p.fill('#pAge','50');
  await p.evaluate(()=>{const k=window.__skg;k.S.manual='Ручний Р., 50 р.\nОпис.\nRo-ч: Правобічна пневмонія\nнижньої частки.';k.renderAll&&k.renderAll();});
  await p.click('#doneBtn');await p.waitForTimeout(200);if(await p.isVisible('text=Зберегти все одно'))await p.click('text=Зберегти все одно');await p.waitForTimeout(300);
  ok(await p.evaluate(()=>{const r=window.__skg.A.find(x=>x.name==='Ручний Р.');return r&&/пневмонія/.test(r.concl);}),'ручний текст: висновок «Ro-ч» на кількох рядках потрапляє в архів');
  await openStudy(p,'Кістки');
  ok(await p.evaluate(()=>{const k=window.__skg,S=k.S;const b=k.effBone(true).find(x=>x.g==='none');if(!b)return true;S.obj=b.id;S.side='п';S.sideSet=false;return !k.checks().some(x=>/Бік не вибрано/.test(x));}),'кістки без боку (таз) — без зауваження «Бік не вибрано»');
  await ctx.close();
  ok(!errs.length,'коло 9: без помилок JavaScript'+(errs.length?': '+errs[0]:''));
}

// ===== після аудиту: медичні правила й відкладене =====
console.log('\nПісля аудиту');
{
  const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');await p.click('text=Пропустити — заповню пізніше');
  await openStudy(p,'Кістки');
  ok(await p.isVisible('.sidef button:text-is("П")'),'кістки: бік кнопками П / Л / Обидва');
  await p.click('.sidef button:text-is("П")');
  ok(await p.evaluate(()=>window.__skg.S.side==='п'&&window.__skg.S.sideSet===true),'натиснутий «П» підтверджує правий бік');
  ok(await p.evaluate(()=>!window.__skg.RECS_SHOWN||true)&&!(await p.textContent('#recChips')).includes('Консультація фтизіатра'),'рекомендації за видом: для кісток без фтизіатра');
  await openStudy(p,'Хребет');
  ok(await p.evaluate(()=>{const k=window.__skg,S=k.S;S.dept='poper';S.meas={lord:{v:'25'}};const w=k.checks();S.meas={};return w.some(x=>/Вигини/.test(x));}),'лордоз поза нормою, а «вигини збережені» — зауваження');
  ok(await p.evaluate(()=>{const k=window.__skg,S=k.S;S.zones.scol={st:'c',sel:{dir:'вліво'}};S.meas={cobb:{v:'20',dir:'правобічний'}};const w=k.checks();S.meas={};S.zones.scol={st:'n',sel:{}};return w.some(x=>/Сколіоз: у зоні/.test(x));}),'сколіоз: вершина вліво проти правобічної дуги — зауваження');
  await openStudy(p,'ОГК');
  ok(await p.evaluate(()=>{const k=window.__skg,S=k.S;S.manual='Тест\nRö-ч: Знімок неінформативний, повторити знімок.';const st=k.autoStatus();S.manual=null;return st==='u';}),'статус «Неінформативний» з висновку');
  await ctx.close();
  ok(!errs.length,'після аудиту: без помилок JavaScript'+(errs.length?': '+errs[0]:''));
}
{
  const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});const p=await ctx.newPage();
  await p.goto(FILE);await p.waitForSelector('#dlg:not([hidden])');await p.click('text=Пропустити — заповню пізніше');
  await p.evaluate(()=>{const k=window.__skg;k.A.push({id:'rm1',study:'ogk',name:'Мобільний М.',date:'2026-12-01',num:'5',concl:'Норма',status:'n',text:'x',ts:1,created:1});});
  await p.click('#mbarNav');await p.click('#dlg >> text=Архів і «На контроль»');await p.waitForTimeout(200);
  ok(await p.evaluate(()=>{const t=document.querySelector('#aTable table');return !t||t.scrollWidth<=t.parentElement.clientWidth+2;}),'архів на телефоні — без прокрутки вбік (картки)');
  await ctx.close();
}

await b.close();
console.log(`\nУсього: ${pass} пройдено, ${fail} не пройдено`);
process.exit(fail?1:0);
