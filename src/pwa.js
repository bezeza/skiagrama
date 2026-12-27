(function(){
  var deferred=null,ib=document.getElementById('installBtn');
  window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferred=e;ib.hidden=false;});
  ib.addEventListener('click',function(){if(!deferred)return;deferred.prompt();deferred.userChoice.finally(function(){deferred=null;ib.hidden=true;});});
  window.addEventListener('appinstalled',function(){ib.hidden=true;});
  if(!('serviceWorker' in navigator)||!/^https?:/.test(location.protocol))return;
  var mine=false,waiting=null,ub=document.getElementById('updBanner');
  function show(w){waiting=w;ub.hidden=false;}
  document.getElementById('updBtn').addEventListener('click',function(){mine=true;if(waiting)waiting.postMessage('skip');});
  navigator.serviceWorker.register('./sw.js').then(function(reg){
    if(reg.waiting&&navigator.serviceWorker.controller)show(reg.waiting);
    reg.addEventListener('updatefound',function(){var w=reg.installing;if(!w)return;w.addEventListener('statechange',function(){if(w.state==='installed'&&navigator.serviceWorker.controller)show(w);});});
    setInterval(function(){reg.update().catch(function(){});},60*60*1000);
  }).catch(function(){});
  var reloaded=false,hadCtl=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',function(){if(reloaded)return;if(!hadCtl){hadCtl=true;return;} /* перше встановлення — не перезавантажувати */
    if(!mine&&localStorage.getItem('skiagrama.draft.v1')){ub.hidden=false;waiting=null;var t=ub.querySelector('#updBtn');if(t)t.onclick=function(){location.reload();};return;} /* оновлено з іншої вкладки — тут незбережений протокол: не перезавантажувати без лікаря */
    reloaded=true;location.reload();});
})();
