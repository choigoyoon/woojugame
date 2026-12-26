import { CONFIG } from './config.js';

/** Cache updates wait for an explicit safe reload; no mid-game forced activation. */
const retained = new Set();

export function parseSwMetadata(swText) {
  if (typeof swText !== 'string' || swText.length === 0 || swText.length > 262144) return null;
  const revMatch = swText.match(/const\s+VERSION\s*=\s*["']([a-f0-9]{8,32})["']\s*;/);
  if (!revMatch) return null;
  const hasVerKey = /\bAPP_VERSION\b/.test(swText);
  const verMatch = swText.match(/const\s+APP_VERSION\s*=\s*["'](\d+\.\d+\.\d+)["']\s*;/);
  if (hasVerKey && !verMatch) return null;
  const hasBuildKey = /\bAPP_BUILD\b/.test(swText);
  const buildMatch = swText.match(/const\s+APP_BUILD\s*=\s*(\d+)\s*;/);
  if (hasBuildKey && !buildMatch) return null;
  const build = buildMatch ? Number(buildMatch[1]) : CONFIG.release.build;
  if (!Number.isSafeInteger(build) || build < 1 || build > 1000000) return null;
  return {
    revision: revMatch[1],
    version: verMatch ? verMatch[1] : CONFIG.release.version,
    build,
  };
}

export function parseUpdateSearch(search = '') {
  const params = new URLSearchParams(String(search ?? ''));
  const openHub = params.get('update') === '1';
  const rawFrom = params.get('from');
  const parsed = rawFrom !== null && /^\d+$/.test(rawFrom) ? Number(rawFrom) : 0;
  const fromBuild = Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= 100000 ? parsed : 0;
  return { openHub, fromBuild };
}

export function compareBuildState({
  currentVersion = CONFIG.release.version,
  currentBuild = CONFIG.release.build,
  currentRevision = '',
  remote = null,
  hasWaitingWorker = false,
  fromApkBuild = 0,
} = {}) {
  const latestBuild = Math.max(currentBuild, remote?.build ?? 0);
  const latestVersion = (remote?.build ?? 0) > currentBuild && remote?.version ? remote.version : currentVersion;
  if (fromApkBuild >= 1) {
    if (fromApkBuild < latestBuild) {
      return {
        status: 'apk-update-available',
        fromBuild: fromApkBuild,
        latestVersion,
        latestBuild,
        message: `★ 새 업데이트 발견! (설치됨 #${fromApkBuild} → 최신 v${latestVersion} #${latestBuild})`,
      };
    }
    return {
      status: 'apk-up-to-date',
      fromBuild: fromApkBuild,
      latestVersion,
      latestBuild,
      message: `✓ 이미 최신 앱(v${latestVersion} · 빌드 #${latestBuild})이 설치되어 있어요!`,
    };
  }
  const remoteNewer = Boolean(
    remote && (remote.build > currentBuild || (currentRevision && remote.revision && remote.revision !== currentRevision))
  );
  if (hasWaitingWorker || remoteNewer) {
    const targetVer = remote?.version ?? latestVersion;
    const targetBuild = remote?.build ?? latestBuild;
    return {
      status: 'update-ready',
      latestVersion: targetVer,
      latestBuild: targetBuild,
      remoteRevision: remote?.revision ?? '',
      message: `★ 새 버전(v${targetVer})이 준비됐어요! 저장 후 바로 적용합니다.`,
    };
  }
  return {
    status: 'up-to-date',
    latestVersion: currentVersion,
    latestBuild: currentBuild,
    remoteRevision: remote?.revision ?? currentRevision,
    message: `✓ 현재 최신 버전(v${currentVersion} · 빌드 #${currentBuild})을 사용 중이에요!`,
  };
}

export const appUpdater = {
  version: CONFIG.release.version,
  build: CONFIG.release.build,
  currentRevision: '',
  remote: null,
  checking: false,
  ready: false,
  fromApkBuild: 0,
  lastMessage: '',
  beforeReload: () => {},
  applyWaiting: null,
  currentStatus() {
    return compareBuildState({
      currentVersion: this.version,
      currentBuild: this.build,
      currentRevision: this.currentRevision,
      remote: this.remote,
      hasWaitingWorker: this.ready,
      fromApkBuild: this.fromApkBuild,
    });
  },
  async syncInstalledCacheRevision() {
    if (typeof caches === 'undefined' || typeof caches.keys !== 'function') return '';
    try {
      const keys = await caches.keys();
      for (const k of keys) {
        const m = String(k).match(/^uju-arcade:[^:]+:([a-f0-9]{8,32})$/);
        if (m) {
          this.currentRevision = m[1];
          return m[1];
        }
      }
    } catch {}
    return '';
  },
  async checkAndAct({ autoApply = false, beforeReload = null } = {}) {
    const saveHook = beforeReload ?? this.beforeReload;
    if (typeof globalThis.__ujuAndroidUpdate?.openUpdate === 'function') {
      saveHook?.();
      const ch = String(globalThis.__ujuAndroidUpdate.getChannel?.() || 'family');
      const opened = Boolean(globalThis.__ujuAndroidUpdate.openUpdate());
      this.lastMessage = opened
        ? (ch === 'play'
          ? 'Google Play 스토어 업데이트 확인 화면을 열었어요!'
          : '브라우저에서 최신 앱 업데이트 확인 창을 열었어요 (기존 기록 100% 유지)!')
        : '업데이트 화면을 열지 못했어요. 잠시 후 다시 시도해 주세요.';
      return { status: ch === 'play' ? 'native-play' : 'native-family', opened, message: this.lastMessage };
    }
    if (this.ready && autoApply && typeof this.applyWaiting === 'function') {
      this.lastMessage = '★ 새 버전을 저장하고 안전하게 다시 시작합니다…';
      this.applyWaiting();
      return { status: 'applying', message: this.lastMessage };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.lastMessage = '오프라인 상태예요. 인터넷 연결 후 업데이트를 확인해 주세요.';
      return { status: 'offline', message: this.lastMessage };
    }
    this.checking = true;
    try {
      if (!this.currentRevision) await this.syncInstalledCacheRevision();
      const reg = await globalThis.navigator?.serviceWorker?.getRegistration?.().catch(() => null);
      if (reg) await reg.update().catch(() => {});
      const loc = globalThis.location;
      if (
        typeof fetch === 'function' &&
        loc &&
        ['https:', 'http:'].includes(loc.protocol) &&
        loc.hostname !== 'appassets.androidplatform.net' &&
        !loc.pathname.includes('/dist/')
      ) {
        const res = await fetch(`./sw.js?t=${Date.now()}`, { cache: 'no-store' }).catch(() => null);
        if (res?.ok) {
          const parsed = parseSwMetadata(await res.text());
          if (parsed) this.remote = parsed;
        }
      }
      if (reg?.waiting) this.ready = true;
      else if (reg?.installing) {
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, 2200);
          reg.installing?.addEventListener?.('statechange', () => {
            if (reg.waiting || reg.installing?.state === 'installed' || reg.installing?.state === 'redundant') {
              clearTimeout(timer);
              resolve();
            }
          });
        });
        if (reg?.waiting) this.ready = true;
      }
      const st = this.currentStatus();
      this.lastMessage = st.message;
      if (autoApply && st.status === 'update-ready') {
        if (reg?.waiting) {
          saveHook?.();
          if (typeof this.applyWaiting === 'function') this.applyWaiting();
          else reg.waiting.postMessage({ type: 'ACTIVATE' });
          return { status: 'applying', message: `★ 새 버전(v${st.latestVersion})을 저장하고 다시 시작합니다…` };
        }
        if (typeof loc?.reload === 'function') {
          saveHook?.();
          loc.reload();
          return { status: 'applying', message: st.message };
        }
      }
      return st;
    } finally {
      this.checking = false;
    }
  },
};

export function setupPWA(beforeReload = () => {}) {
  appUpdater.beforeReload = beforeReload;
  if (typeof location !== 'undefined') {
    const q = parseUpdateSearch(location.search);
    if (q.fromBuild > 0) appUpdater.fromApkBuild = q.fromBuild;
  }
  appUpdater.syncInstalledCacheRevision();
  if(!('serviceWorker' in navigator)||!['https:','http:'].includes(location.protocol))return;
  // The optional standalone export has no service-worker files; Pages serves the root app.
  if(location.pathname.includes('/dist/')||location.hostname==='appassets.androidplatform.net')return;
  let applying=false,recoveryBudget=3;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(applying)location.reload();});
  function offer(registration){
    if(!registration?.waiting||!navigator.serviceWorker.controller)return;
    appUpdater.ready=true;
    appUpdater.applyWaiting=()=>{beforeReload();applying=true;registration.waiting?.postMessage({type:'ACTIVATE'});};
    let banner=document.querySelector('#app-update');if(banner)return;
    banner=document.createElement('aside');banner.id='app-update';banner.setAttribute('aria-label','앱 업데이트');
    const label=document.createElement('span');label.textContent='★ 새 버전이 준비됐어요';
    const apply=document.createElement('button');apply.textContent='저장하고 다시 열기';
    const later=document.createElement('button');later.textContent='나중에';
    apply.addEventListener('click',()=>appUpdater.applyWaiting());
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
