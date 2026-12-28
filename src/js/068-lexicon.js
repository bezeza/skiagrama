/* ===== Мої фрази — лексичне дерево (як «Лексичний конструктор» у «Первинному огляді») =====
   Своє дерево фраз лікаря: гілки (орган, тема) → фрази. Спочатку порожнє: медичних фраз програма не вигадує.
   Клік по фразі вставляє її туди, де стояв курсор: у текст протоколу, «Свій висновок» або «Свій текст» рекомендацій.
   «__» у фразі — пропуск: курсор стає туди сам, Tab — до наступного (як у скороченнях).
   Зберігається в налаштуваннях (SET.lex) → папка даних і пакет фраз. Вузол: {t: текст, c: [підгілки]}.
   Файл з «Первинного огляду» (po-lexicon) теж імпортується: «#» стає «__». */
const LEX_MAX=1500,LEX_DEPTH=6,LEX_LEN=500,LEX_OPEN_KEY='skiagrama.lex.open';
let lexTarget=null,lexRange=null,lexEdit=false,lexSel=null,lexQ='';
const lexOpenSet=new WeakSet();
function lexClean(list,depth,count,po){
  const out=[];if(!Array.isArray(list)||depth>LEX_DEPTH)return out;
  for(const x of list){if(!x||typeof x.t!=='string'||count.n>=LEX_MAX)continue;
    let t=x.t.replace(/\s+/g,' ').trim().slice(0,LEX_LEN);if(po)t=t.replace(/#(?!\d)/g,'__');if(!t)continue;
    count.n++;out.push({t,c:lexClean(x.c,depth+1,count,po)});}
  return out;
}
const lexList=()=>Array.isArray(SET.lex)?SET.lex:[];
const lexSize=n=>1+n.c.reduce((a,x)=>a+lexSize(x),0);
const lexTotal=()=>lexList().reduce((a,x)=>a+lexSize(x),0);
function lexPath(node,list=lexList(),path=[]){
  for(let i=0;i<list.length;i++){const n=list[i];if(n===node)return [...path,{list,i,n}];const r=lexPath(node,n.c,[...path,{list,i,n}]);if(r)return r;}
  return null;
}
function lexFlat(list=lexList(),path=[],out=[]){list.forEach(n=>{out.push({n,path:path.join(' › ')});lexFlat(n.c,[...path,n.t],out);});return out;}
/* злиття: гілки з тим самим текстом об'єднуються, нові додаються в кінець */
function lexMerge(dst,src,count){let n=0;
  src.forEach(s=>{const d=dst.find(x=>x.t===s.t);if(d){n+=lexMerge(d.c,s.c,count);return;}
    if(count.n+lexSize(s)>LEX_MAX)return;count.n+=lexSize(s);dst.push(s);n+=lexSize(s);});
  return n;}
function lexChange(fn){if(!Array.isArray(SET.lex))SET.lex=[];fn(SET.lex);saveSet();lexDraw();}

/* куди вставляти: останнє текстове поле опису, де стояв курсор */
const lexField=t=>!!t&&(t.id==='ptext'||t.id==='conclFree'||t.id==='recFree'||(t.tagName==='TEXTAREA'&&!!t.closest('#view-desc')));
const lexWhere=t=>!t?'':t.id==='ptext'?'у протокол':t.id==='conclFree'?'у «Свій висновок»':t.id==='recFree'?'у рекомендації':'у поле';
document.addEventListener('focusin',e=>{if(lexField(e.target)){lexTarget=e.target;lexHead();}},true);
document.addEventListener('selectionchange',()=>{const tx=$('ptext'),s=getSelection();
  if(tx&&s.rangeCount&&document.activeElement===tx&&tx.contains(s.anchorNode))lexRange=s.getRangeAt(0).cloneRange();});
/* пробіл перед фразою, велика літера на початку речення, розділовий знак — впритул */
function lexGlue(before,text,after){
  if(/^[.,:;]/.test(text))return text+(after&&/^[\p{L}\d]/u.test(after)?' ':'');
  let t=text;if(!before.trim()||/[.!?]\s*$/.test(before))t=cap(t);
  if(before&&!/[\s(«"\/]$/.test(before))t=' '+t;
  if(after&&/^[\p{L}\d(«]/u.test(after))t+=' '; /* вставка перед словом — не склеювати */
  return t;
}
function lexInsert(text){
  let t=lexTarget;if(t&&!t.isConnected&&t.id==='ptext')t=$('ptext');
  const punct=/^[.,:;]/.test(text);
  if(!t||!t.isConnected){toast('Спершу поставте курсор у текст протоколу або в поле «Свій висновок»');return false;}
  if(t.id==='ptext'){
    const r=lexRange;if(paperView||!r||!t.contains(r.startContainer)){toast('Поставте курсор у текст протоколу — туди, куди вставити фразу');return false;}
    t.focus({preventScroll:true});const s=getSelection();s.removeAllRanges();s.addRange(r.cloneRange());
    const upto=root=>{const x=document.createRange();x.selectNodeContents(root);x.setEnd(r.startContainer,r.startOffset);return x.toString();};
    const sc=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement;const blk=[...t.children].find(c=>c.contains(sc));
    let before=upto(blk||t),start=upto(t).length;
    if(punct&&s.isCollapsed){const m=/[ \u00a0]+$/.exec(before);if(m){for(let i=0;i<m[0].length;i++)s.modify('extend','backward','character');start-=m[0].length;before=before.slice(0,-m[0].length);}}
    const aft=(()=>{const x=document.createRange();x.selectNodeContents(blk||t);x.setStart(r.endContainer,r.endOffset);return x.toString();})();
    const txt=lexGlue(before,text,aft);
    document.execCommand('insertText',false,txt);
    if(/_{2,}/.test(txt))ceSelectGap(t,start);
    return true;
  }
  t.focus({preventScroll:true});
  let a=t.selectionStart??t.value.length;const b=t.selectionEnd??a;const before=t.value.slice(0,a);
  if(punct)a=before.replace(/\s+$/,'').length;
  const txt=lexGlue(t.value.slice(0,a),text,t.value.slice(b));
  t.setSelectionRange(a,b);
  if(!document.execCommand('insertText',false,txt)){t.setRangeText(txt,a,b,'end');t.dispatchEvent(new Event('input',{bubbles:true}));}
  if(/_{2,}/.test(txt))inSelectGap(t,a);
  return true;
}

/* панель */
function lexOpen(target,auto){
  const p=$('lexPanel');
  if(target)lexTarget=target;else if(lexField(document.activeElement))lexTarget=document.activeElement;
  if(!p.hidden){if(!target)lexClose();return;}
  if(SET.lex!=null)SET.lex=lexClean(SET.lex,1,{n:0});
  lexQ='';p.hidden=false;store.set(LEX_OPEN_KEY,true);lexTop();lexDraw();
  if(lexTarget&&lexTarget.id!=='ptext'&&matchMedia('(max-width:760px)').matches)lexTarget.scrollIntoView({block:'start',behavior:calm()?'auto':'smooth'});
  if(!lexTarget&&!auto)setTimeout(()=>{const q=$('lexQ');if(q)q.focus();},0);
}
function lexClose(quiet){const p=$('lexPanel');if(p.hidden)return;p.hidden=true;lexEdit=false;lexSel=null;if(quiet)return;store.set(LEX_OPEN_KEY,false);
  const t=lexTarget;if(t&&t.isConnected){t.focus({preventScroll:true});if(t.id==='ptext'&&lexRange&&t.contains(lexRange.startContainer)){const s=getSelection();s.removeAllRanges();s.addRange(lexRange.cloneRange());}}}
/* смуга починається під шапкою (шапка прокручується разом зі сторінкою) */
function lexTop(){const p=$('lexPanel');if(p.hidden)return;const h=document.querySelector('header.top');p.style.setProperty('--lextop',Math.max(12,Math.round(h?h.getBoundingClientRect().bottom+6:12))+'px');}
{let q=0;const f=()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;lexTop();});};addEventListener('scroll',f,{passive:true});addEventListener('resize',f);}
/* панель — з протилежного боку від поля, куди вставляємо: не затуляє ні протокол, ні поле висновку */
function lexPlace(){const p=$('lexPanel');let t=lexTarget;if(!t||!t.isConnected||!t.getBoundingClientRect().width)t=$('side');if(!t)return;const r=t.getBoundingClientRect();if(!r.width)return;
  p.classList.toggle('right',r.left+r.width/2<window.innerWidth/2);}
function lexHead(){lexPlace();const w=$('lexWhere');if(w)w.textContent=lexTarget?'Вставляється '+lexWhere(lexTarget):'Поставте курсор у протокол або в поле висновку';}
function lexDraw(){
  const p=$('lexPanel');if(!p||p.hidden)return;
  const scroll=p.querySelector('.lextree')?p.querySelector('.lextree').scrollTop:0;
  p.textContent='';
  const head=el('div',{class:'lexh'});head.append(el('h2',null,'Мої фрази'),el('span',{style:'flex:1'}));
  const ed=el('button',{type:'button',class:'btn sm','aria-pressed':String(lexEdit),'data-lex':'edit'},lexEdit?'Готово':'Правити');
  ed.onclick=()=>{lexEdit=!lexEdit;lexSel=null;lexDraw();if(lexEdit){const i=$('lexNew');if(lexRange&&!lexRange.collapsed&&i&&!i.value){i.value=lexRange.toString().replace(/\s+/g,' ').trim().slice(0,LEX_LEN);}}};
  const x=el('button',{type:'button',class:'btn sm','aria-label':'Закрити (Esc)',title:'Закрити (Esc)'},'✕');x.onclick=()=>lexClose();
  head.append(ed,x);p.append(head,el('p',{class:'note',id:'lexWhere'}));lexHead();
  const q=el('input',{type:'search',id:'lexQ',placeholder:'Пошук фрази…','aria-label':'Пошук фрази',autocomplete:'off'});q.value=lexQ;
  q.addEventListener('input',()=>{lexQ=q.value;lexDrawTree();});
  q.addEventListener('keydown',e=>{if(e.key==='Enter'){const f=p.querySelector('.lext');if(f){e.preventDefault();f.click();}}});
  const pr=el('div',{class:'lexpunct'});[['.','Крапка'],[',','Кома'],[':','Двокрапка'],[';','Крапка з комою']].forEach(([c,l])=>{const b=el('button',{type:'button',class:'btn sm','aria-label':l},c);b.onclick=()=>lexInsert(c);pr.append(b);});
  const top=el('div',{class:'lexq'});top.append(q,pr);p.append(top);
  const tree=el('div',{class:'lextree',id:'lexTree',role:'tree','aria-label':'Дерево фраз'});
  p.append(tree);lexDrawTree();tree.scrollTop=scroll;
  if(lexEdit)p.append(lexTools());
  else p.append(el('p',{class:'note lexfoot'},'Клік — вставити фразу, ▸ — розгорнути гілку, ⤶ — вставити назву гілки. Alt+L — відкрити / закрити.'));
}
function lexDrawTree(){
  const tree=$('lexTree');if(!tree)return;tree.textContent='';
  const list=lexList();
  const row=(n,path)=>{
    const kids=n.c.length>0,open=lexOpenSet.has(n);
    const w=el('div',{class:'lexn',role:'treeitem'});if(kids)w.setAttribute('aria-expanded',String(open));
    const r=el('div',{class:'lexr'+(lexEdit&&lexSel===n?' sel':'')});
    const tw=el('button',{type:'button',class:'lextw',tabindex:'-1','aria-hidden':'true'},kids?(open?'▾':'▸'):'·');
    const nm=el('button',{type:'button',class:'lext'+(kids&&!path?' br':''),title:lexEdit?'Вибрати для правки':kids&&!path?'Розгорнути':'Вставити'},n.t);
    if(path&&path.trim())nm.append(el('span',{class:'lexpath'},path));
    const toggle=()=>{open?lexOpenSet.delete(n):lexOpenSet.add(n);lexDraw();};
    tw.onclick=()=>{if(kids)toggle();};
    nm.onclick=()=>{if(lexEdit){lexSel=lexSel===n?null:n;lexDraw();const i=$('lexNew');if(i&&lexSel)i.value=n.t;return;}
      if(kids&&!path)toggle();else lexInsert(n.t);};
    r.append(tw,nm);
    if(kids&&!path&&!lexEdit){const ins=el('button',{type:'button',class:'lexins',title:'Вставити назву гілки як текст','aria-label':'Вставити «'+n.t+'»'},'⤶');ins.onclick=()=>lexInsert(n.t);r.append(ins);}
    w.append(r);
    if(kids&&open&&!path){const g=el('div',{class:'lexc',role:'group'});n.c.forEach(c=>g.append(row(c)));w.append(g);}
    return w;
  };
  if(lexQ.trim()){const ws=norm(lexQ).split(' ');const hits=lexFlat().filter(x=>{const s=norm(x.n.t+' '+x.path);return ws.every(w=>s.includes(w));}).slice(0,60);
    if(!hits.length)tree.append(el('p',{class:'note'},'Нічого не знайдено'));hits.forEach(x=>tree.append(row(x.n,x.path||' ')));}
  else if(!list.length){tree.append(el('p',{class:'note'},'Дерево порожнє — наповнюєте його ви: гілка (напр. орган чи тема) → фрази в ній. «__» у фразі — пропуск.'));
    if(!lexEdit){const go=el('button',{type:'button',class:'btn sm primary'},'+ Перша гілка');go.onclick=()=>{lexEdit=true;lexSel=null;lexDraw();const i=$('lexNew');if(i)i.focus();};tree.append(go);}}
  else list.forEach(n=>tree.append(row(n)));
}
function lexTools(){
  const box=el('div',{class:'lextools'});
  const inp=el('input',{type:'text',id:'lexNew',placeholder:lexSel?'Текст для вибраної гілки':'Назва гілки або фраза; __ — пропуск','aria-label':'Текст фрази',autocomplete:'off',maxlength:String(LEX_LEN)});
  const val=()=>{const t=inp.value.replace(/\s+/g,' ').trim();if(!t){toast('Впишіть текст');inp.focus();}return t;};
  const sel=()=>{const s=lexSel&&lexPath(lexSel);if(!s){toast('Спершу виберіть гілку в дереві');return null;}return s;};
  const full=n=>{if(lexTotal()+n>LEX_MAX){toast(`Забагато фраз (до ${LEX_MAX}) — видаліть зайві`);return true;}return false;};
  const b=(label,fn,attrs)=>{const x=el('button',Object.assign({type:'button',class:'btn sm'},attrs||{}),label);x.onclick=fn;return x;};
  const add=b('+ Гілка',()=>{const t=val();if(!t||full(1))return;lexChange(l=>{const n={t,c:[]};l.push(n);lexSel=n;});toast('Гілку додано');},{'data-lex':'add',title:'Нова гілка верхнього рівня'});
  const child=b('+ У гілку',()=>{const t=val();if(!t||full(1))return;const s=sel();if(!s)return;if(s.length>=LEX_DEPTH){toast('Глибше гілку не вкласти');return;}
    lexChange(()=>{s[s.length-1].n.c.push({t,c:[]});lexOpenSet.add(s[s.length-1].n);});const ni=$('lexNew');if(ni)ni.focus();},{'data-lex':'child',title:'Фраза або підгілка у вибраній гілці'});
  const ren=b('Замінити текст',()=>{const s=sel();if(!s)return;const t=val();if(!t)return;lexChange(()=>{s[s.length-1].n.t=t;});});
  const mv=d=>()=>{const s=sel();if(!s)return;const {list,i}=s[s.length-1];const j=i+d;if(j<0||j>=list.length)return;lexChange(()=>{[list[i],list[j]]=[list[j],list[i]];});};
  const del=b('Видалити',()=>{const s=sel();if(!s)return;const {list,i,n}=s[s.length-1];
    if(del.dataset.c!=='1'){del.dataset.c='1';del.textContent=lexSize(n)>1?`Видалити з усім усередині (${lexSize(n)})?`:'Точно видалити?';setTimeout(()=>{del.dataset.c='';del.textContent='Видалити';},4000);return;}
    lexChange(()=>{list.splice(i,1);lexSel=null;});},{class:'btn sm danger'});
  const file=el('input',{type:'file',accept:'application/json,.json',hidden:''});
  file.addEventListener('change',()=>{const f=file.files&&file.files[0];if(!f)return;const rd=new FileReader();
    rd.onload=()=>{const n=lexImport(rd.result);toast(n<0?'Це не файл фраз Skiagrama чи «Первинного огляду»':`Додано гілок і фраз: ${n}${lexTotal()>=LEX_MAX?` — досягнуто ліміту ${LEX_MAX}, решта не вмістилась`:''}`);};rd.readAsText(f);file.value='';});
  const exp=b('Зберегти у файл',()=>{if(!lexList().length){toast('Дерево порожнє');return;}toast(download(`Skiagrama_мої_фрази_${today()}.json`,JSON.stringify({type:'skiagrama-lexicon',v:1,saved:new Date().toISOString(),tree:lexList()},null,1),'application/json')?'Фрази збережено у файл':'Не вдалося зберегти файл');});
  const imp=b('Завантажити з файлу',()=>file.click(),{title:'Файл фраз Skiagrama або «Первинного огляду» — додається до вашого дерева'});
  const r1=el('div',{class:'trow'});r1.append(add,child,ren,b('↑',mv(-1),{'aria-label':'Вище'}),b('↓',mv(1),{'aria-label':'Нижче'}),del);
  const r2=el('div',{class:'trow'});r2.append(exp,imp,file,el('span',{class:'note'},`${lexTotal()} з ${LEX_MAX}`));
  inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();(lexSel?child:add).click();}});
  box.append(inp,r1,r2,el('p',{class:'note'},'Фрази переносяться пакетом фраз і зберігаються в папці даних разом із налаштуваннями.'));
  return box;
}
function lexImport(text){
  let o;try{o=JSON.parse(text);}catch(e){return -1;}
  if(!o||!Array.isArray(o.tree)||(o.type!=='skiagrama-lexicon'&&o.type!=='po-lexicon'))return -1;
  const count={n:lexTotal()};const add=lexClean(o.tree,1,{n:0},o.type==='po-lexicon');let n=0;
  lexChange(l=>{n=lexMerge(l,add,count);});return n;
}
/* клік у панелі не забирає курсор із протоколу чи поля */
$('lexPanel').addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault();});
document.querySelectorAll('[data-lexfor]').forEach(b=>{b.addEventListener('mousedown',e=>e.preventDefault());b.onclick=()=>{const f=$(b.dataset.lexfor);lexTarget=f;f.focus();lexOpen(f);};});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('lexPanel').hidden&&$('dlg').hidden){e.preventDefault();e.stopPropagation();lexClose();return;}
  if(!e.altKey||e.ctrlKey||e.metaKey||e.code!=='KeyL')return;
  if($('view-desc').hidden||!$('dlg').hidden)return;e.preventDefault();lexOpen();
},true);
/* смуга лишається відкритою між протоколами й після перезапуску; в архіві й налаштуваннях ховається */
const lexReopen=()=>{if(store.get(LEX_OPEN_KEY,false)&&!$('view-desc').hidden&&$('dlg').hidden&&$('lexPanel').hidden)lexOpen(null,true);};
new MutationObserver(()=>{if($('view-desc').hidden)lexClose(true);else lexReopen();}).observe($('view-desc'),{attributes:true,attributeFilter:['hidden']});
setTimeout(lexReopen,400);
/* кнопка «Фрази» в шапці протоколу */
{const b=$('lexDocBtn');b.addEventListener('mousedown',e=>e.preventDefault());
  b.onclick=()=>{const tx=$('ptext');if(tx){lexTarget=tx;const s=getSelection();if(s.rangeCount&&tx.contains(s.anchorNode))lexRange=s.getRangeAt(0).cloneRange();}lexOpen(tx||null);};}
