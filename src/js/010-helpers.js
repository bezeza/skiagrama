/* ---------- helpers ---------- */
const $=id=>document.getElementById(id);
function el(tag,attrs,text){const e=document.createElement(tag);if(attrs)for(const k in attrs){if(k==='class')e.className=attrs[k];else if(attrs[k]!==false&&attrs[k]!=null)e.setAttribute(k,attrs[k]);}if(text!=null)e.textContent=text;return e;}
const num=v=>{const s=String(v??'').trim().replace(',','.');return s===''?NaN:Number(s);};
const fx=(v,d)=>isFinite(v)?v.toFixed(d).replace('.',','):'—';
/* 1 дія · 2 дії · 5 дій */
const plural=(n,one,few,many)=>{const a=Math.abs(n)%100,b=a%10;return a>10&&a<20?many:b===1?one:b>=2&&b<=4?few:many;};
const cap=s=>s?s.charAt(0).toUpperCase()+s.slice(1):s;
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;};
const addDays=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;};
const fmtD=v=>{if(!v)return '__.__.__';const [y,m,d]=v.split('-');return `${d}.${m}.${y.slice(2)}`;};
/* вік: число → «67 р.»; «5 міс.», «1 р. 6 міс.» — як є */
const ageStr=a=>{a=String(a??'').trim();return /^\d+$/.test(a)?a+' р.':a;};
const norm=s=>String(s||'').normalize('NFC').toLowerCase().replace(/[’ʼ`‘]/g,"'").replace(/\s+/g,' ').trim(); /* Мар’яненко = Мар'яненко */
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const clone=o=>JSON.parse(JSON.stringify(o));
let storeOK=true;const mem={};
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){storeOK=false;return k in mem?mem[k]:d;}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){storeOK=false;mem[k]=v;storeFail(e);}},
  del(k){try{localStorage.removeItem(k);}catch(e){delete mem[k];}}};
try{localStorage.setItem('skg.t','1');localStorage.removeItem('skg.t');}catch(e){storeOK=false;}
if(!storeOK)$('storeBanner').hidden=false;
/* збереження не вдалося — кажемо одразу, а не мовчки тримаємо в пам’яті до перезапуску */
function storeFail(e){const b=$('storeBanner');if(!b||!b.hidden)return;
  b.textContent=(e&&/quota/i.test(e.name+e.message)?'Пам’ять браузера заповнена: ':'Браузер не дав зберегти дані: ')+'налаштування й чернетка не збережуться після закриття. Підключіть папку даних у «Налаштуваннях» і збережіть копію архіву.';b.hidden=false;
  try{toast('Не вдалося зберегти — див. попередження вгорі');}catch(x){}}
function toast(t){const b=$('toast');const same=b.textContent===t&&b.classList.contains('on');b.classList.add('on');if(same){b.textContent='';requestAnimationFrame(()=>{b.textContent=t;});}else b.textContent=t; /* live-регіон завжди в DOM — читач екрана оголошує і повтор */clearTimeout(toast.h);toast.h=setTimeout(()=>{b.classList.remove('on');},2400);}
let copiedByApp=false; /* при блокуванні екрана буфер з протоколом очищається */
function copyText(text,label){copiedByApp=true;
  const fb=()=>{const ta=el('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.append(ta);ta.select();let ok=false;try{ok=document.execCommand('copy');}catch(e){}ta.remove();toast(ok?label+' скопійовано':'Не вдалося скопіювати — виділіть текст вручну');};
  try{navigator.clipboard.writeText(text).then(()=>toast(label+' скопійовано'),fb);}catch(e){fb();}
}
function download(name,content,type){
  try{const b=new Blob([content],{type});const a=el('a',{href:URL.createObjectURL(b),download:name});document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);return true;}catch(e){return false;}
}
const zf=()=>parseFloat(document.documentElement.style.getPropertyValue('--z'))||1;
const typing=e=>{const t=e.target;return t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable);};


/* ---------- іконки (набір у 005-icons.js; колір — від тексту) ---------- */
const ic=n=>ICO[n]?`<svg class="ic ic-${n}" viewBox="${ICO[n][0]}" fill="currentColor" aria-hidden="true">${ICO[n][1]}</svg>`:'';
const icEl=n=>{const t=document.createElement('template');t.innerHTML=ic(n);return t.content.firstChild;};
document.querySelectorAll('[data-ic]').forEach(e=>e.insertAdjacentHTML('afterbegin',ic(e.dataset.ic)));
document.querySelectorAll('i[data-i]').forEach(e=>{e.outerHTML=ic(e.dataset.i);});
