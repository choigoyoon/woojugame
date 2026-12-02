/** Cache updates wait for an explicit safe reload; no mid-game forced activation. */
const retained = new Set();

export function setupPWA(beforeReload = () => {}) {
  if(!('serviceWorker' in navigator)||!['https:','http:'].includes(location.protocol))return;
  // The optional standalone export has no service-worker files; Pages serves the root app.
  if(location.pathname.includes('/dist/'))return;
  let applying=false,recoveryBudget=3;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(applying)location.reload();});
  function offer(registration){
    if(!registration?.waiting||!navigator.serviceWorker.controller)return;
    let banner=document.querySelector('#app-update');if(banner)return;
    banner=document.createElement('aside');banner.id='app-update';banner.setAttribute('aria-label','앱 업데이트');
    const label=document.createElement('span');label.textContent='새 버전이 준비됐어요';
    const apply=document.createElement('button');apply.textContent='저장하고 다시 열기';
    const later=document.createElement('button');later.textContent='나중에';
    apply.addEventListener('click',()=>{beforeReload();applying=true;registration.waiting?.postMessage({type:'ACTIVATE'});});
    later.addEventListener('click',()=>banner.remove());banner.append(label,apply,later);document.body.append(banner);
  }
  function attach(registration){
    if(!registration||retained.has(registration))return;
    retained.add(registration);
    function checkOffer(){offer(registration);queueMicrotask(()=>offer(registration));}
    function scheduleRecovery(){
      if(recoveryBudget<=0)return;
      recoveryBudget-=1;
      setTimeout(()=>{
        if(!registration.waiting&&!registration.installing&&navigator.onLine!==false){
          registration.update().catch(()=>{});
        }
      },2300);
    }
    function track(worker){
      if(!worker)return;
      retained.add(worker);
      if(worker.state==='installed'){retained.delete(worker);checkOffer();return;}
      if(worker.state==='redundant'){retained.delete(worker);scheduleRecovery();return;}
      worker.addEventListener('statechange',()=>{
        if(worker.state==='installed'||worker.state==='redundant')retained.delete(worker);
        if(worker.state==='installed')checkOffer();
        else if(worker.state==='redundant')scheduleRecovery();
      });
    }
    checkOffer();
    track(registration.installing);
    registration.addEventListener('updatefound',()=>{checkOffer();track(registration.installing);});
  }
  navigator.serviceWorker.getRegistration().then(attach).catch(()=>{});
  if(navigator.onLine!==false||!navigator.serviceWorker.controller){
    navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(attach).catch(()=>{/* Initial offline/private sessions remain playable from loaded assets. */});
  }
  setInterval(()=>{for(const item of retained)if(item?.waiting)offer(item);},800);
}
