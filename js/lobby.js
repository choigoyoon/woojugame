import { Art } from './art.js';
import { trainParts } from './harbor-art.js';
import { drawSprite, drawBg, ensureSprites, SPRITE_RECTS } from './sprites.js';
import { restorationStatus, SECTOR_STORY } from './story.js';

export const CARTRIDGES = Object.freeze([
  // Top 2 Rows: Galaxy Restoration Squad — Sectors 1–4
  { id:'merge', title:'행성 팡팡 머지', sub:'아기 태양 ‘솔라’ 온기 합체!', tag:'★ 1화 · 솔라', x:34, y:244, w:312, h:208, stripe:'#ec4899', subCol:'#db2777', badge:'★ 인기', badgeCol:'#f43f5e' },
  { id:'breaker', title:'멀티볼 벽돌깨기', sub:'수정 요정 ‘프리즘’ 구출 파쇄!', tag:'★ 2화 · 프리즘', x:374, y:244, w:312, h:208, stripe:'#3b82f6', subCol:'#0284c7', badge:'★ 추천', badgeCol:'#f59e0b' },
  { id:'shooter', title:'은하 제트 슈팅', sub:'조난된 ‘제논 함장’ UFO 진압!', tag:'★ 3화 · 제논', x:34, y:468, w:312, h:208, stripe:'#8b5cf6', subCol:'#6d28d9', badge:'★ 신작', badgeCol:'#ef4444' },
  { id:'survivor', title:'스타 서바이벌', sub:'꽃밭 수호골렘 ‘모스’ 정화!', tag:'★ 4화 · 모스', x:374, y:468, w:312, h:208, stripe:'#10b981', subCol:'#059669', badge:'★ 꿀잼', badgeCol:'#10b981' },
  // Rows 3–4: Galaxy Restoration Squad — Sectors 5–8 (Sky Harbor & Starlight Express)
  { id:'battle', title:'다리 배틀 런', sub:'겁쟁이 ‘크라켄’과 기관차 구출', tag:'★ 5화 · 크라켄', x:34, y:692, w:312, h:208, stripe:'#f97316', subCol:'#ea580c' },
  { id:'stairs', title:'블록 계단 점프', sub:'등대지기 ‘루나’의 구름탑 점등!', tag:'★ 6화 · 루나', x:374, y:692, w:312, h:208, stripe:'#0ea5e9', subCol:'#0284c7' },
  { id:'runner', title:'슈퍼 블록 런', sub:'표류하는 꼬마 객차 ‘블루’ 도킹!', tag:'★ 7화 · 블루', x:34, y:916, w:312, h:208, stripe:'#22c55e', subCol:'#16a34a' },
  { id:'plaza', title:'우주 광장 도킹', sub:'태엽 요정 ‘기어’와 심장 코어!', tag:'★ 8화 · 기어', x:374, y:916, w:312, h:208, stripe:'#a855f7', subCol:'#7e22ce' },
]);

export class Lobby {
  constructor(ctx,profile,arcade=null) {
    this.art=new Art(ctx);this.profile=profile;this.arcade=arcade;this.time=0;this.pressed='';this.pressMs=0;
    this.motion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
    ensureSprites();
  }
  update(ms) { this.time+=ms;this.pressMs=Math.max(0,this.pressMs-ms); }
  tap(id) { this.pressed=id;this.pressMs=450; }

  background() {
    const a=this.art,c=a.c;
    if (!drawBg(c, 'bgLobby', 0, 0, 720, 1280)) {
      a.rect(0, 0, 720, 1280, '#38bdf8');
    } else {
      // Subtle atmospheric veil over mid-screen so game cards read with crisp contrast
      a.rect(0, 0, 720, 1132, '#0f172a1c');
    }
    a.rect(0, 1132, 720, 148, '#141026ee');
    a.rect(0, 1132, 720, 6, '#fbbf24');
    a.line([[0, 1132], [720, 1132]], '#141026', 3.5);
  }

  drawSpriteFit(name, cx, cy, maxDim, angle = 0, flipX = false) {
    const rect = SPRITE_RECTS[name];
    if (!rect) return false;
    const scale = maxDim / Math.max(rect.w, rect.h);
    return drawSprite(this.art.c, name, cx, cy, rect.w * scale, rect.h * scale, angle, flipX);
  }

  cabinet(card,dy=0) {
    const a=this.art,c=a.c,{x,y,w,h,stripe}=card;
    const cy=y+dy;
    if(!dy) a.rect(x+3,y+6,w,h,'#14102655',24);
    a.rect(x,cy,w,h,'#fffdf9',24,'#141026',3.5);

    // Hand-Painted Scene Window (Upper 136px)
    c.save();
    c.beginPath();
    c.roundRect(x+6,cy+6,w-12,134,[18,18,10,10]);
    c.clip();
    const bgKey =
      card.id==='merge' || card.id==='breaker' || card.id==='shooter' ? 'bgSpace' :
      card.id==='survivor' || card.id==='plaza' ? 'bgMeadow' : 'bgLobby';
    const srcY = card.id==='merge' ? -220 : card.id==='breaker' ? -480 : card.id==='battle' ? -360 : -120;
    if (!drawBg(c, bgKey, x - 40, cy + srcY, 420, 740)) {
      a.rect(x+6,cy+6,w-12,134,'#1e293b');
    }
    this.mini(card.id, x + w/2, cy + 76);
    c.restore();

    a.rect(x+6,cy+6,w-12,134,'#00000000',14,'#141026',3);
    a.rect(x+18,cy+144,54,5,stripe,2.5);
  }

  mini(mode,x,y) {
    const a=this.art,c=a.c,t=this.motion?.matches?0:this.time;
    const bob = Math.sin(t / 320) * 3;
    c.save();c.translate(x,y);
    if(mode==='merge'){
      a.rect(-108,-42,216,102,'#0f172acc',18,'#38bdf8',3);
      this.drawSpriteFit('planet_3', -48, 18, 56);
      this.drawSpriteFit('planet_4', 30, 16, 78);
      this.drawSpriteFit('planet_1', -8, -16 + bob * 0.6, 42);
      this.drawSpriteFit('planet_0', -80, 24, 38);
      this.drawSpriteFit('star_coin', 78, -22, 32);
    }else if(mode==='breaker'){
      a.rect(-140,-64,280,128,'#0f172a55',12);
      const cols=['#fb7185','#fbbf24','#34d399','#38bdf8'];
      for(let r=0;r<2;r++)for(let col=-2;col<=1;col++){
        const bx=col*54+27,by=-38+r*22;
        if (r===1 && (col===-1 || col===1)) {
          this.drawSpriteFit('bomb_brick', bx, by, 30);
        } else {
          a.rect(bx-22,by-8,44,16,cols[(r*2+col+4)%4],6,'#141026',2.5);
          a.rect(bx-15,by-5,18,3.5,'#ffffffaa',2);
        }
      }
      a.rect(-46,34,92,15,'#fffdf9',7.5,'#141026',3);
      a.rect(-32,37,64,9,'#2dd4bf',4.5);
      this.drawSpriteFit('star_coin', -28, 8, 22);
      this.drawSpriteFit('star_coin', 14, -6, 22);
      this.drawSpriteFit('xp_gem', 48, 12, 22);
    }else if(mode==='shooter'){
      this.drawSpriteFit('ufo_boss', 52, -20 + bob * 0.5, 96);
      this.drawSpriteFit('viper', -88, -18, 48);
      for(const [lx,ly]of[[-52,-12],[-38,-22],[-24,-12]]){
        a.rect(lx-3.5,ly-10,7,20,'#2dd4bf',3.5,'#141026',2);
      }
      this.drawSpriteFit('jet', -38, 24, 76);
      this.drawSpriteFit('star_coin', 12, 18, 26);
    }else if(mode==='survivor'){
      c.strokeStyle='#ffffffaa';c.lineWidth=3;c.beginPath();c.arc(0,4,44,0,Math.PI*2);c.stroke();
      for(let i=0;i<3;i++){
        const ang=t/240+i*2.09;
        this.drawSpriteFit('sawblade', Math.cos(ang)*44, 4+Math.sin(ang)*44, 30, t/90);
      }
      this.drawSpriteFit('slime', -88, -14, 42);
      this.drawSpriteFit('bat', 90, -14, 46);
      this.drawSpriteFit('golem', 84, 24, 54);
      this.drawSpriteFit('xp_gem', -82, 26, 28);
      this.drawSpriteFit('pilot_run', 0, 6 + bob * 0.5, 74);
    }else if(mode==='battle'){
      a.rect(-140,24,280,34,'#cbd5e1dd',0,'#141026',2.5);
      this.drawSpriteFit('kraken', 0, -14 + bob * 0.5, 92);
      this.drawSpriteFit('pilot_back', -54, 26, 58);
      this.drawSpriteFit('pilot_back', 54, 26, 58);
      this.drawSpriteFit('star_coin', -98, -18, 28);
    }else if(mode==='stairs'){
      for(let i=0;i<3;i++){
        const sx=-56+i*56,sy=32-i*22;
        a.rect(sx-25,sy-8,50,16,i===0?'#fbbf24':'#fffdf9',8,'#141026',3);
      }
      this.drawSpriteFit('star_coin', 56, -34 + bob * 0.6, 30);
      this.drawSpriteFit('pilot_jump', -46, -4 + bob * 0.6, 74);
    }else if(mode==='runner'){
      a.rect(-140,30,280,14,'#2dd4bf',6,'#141026',3);
      this.drawSpriteFit('train', 52, 6, 86);
      this.drawSpriteFit('pilot_gold', -58, 2 + bob * 0.8, 74);
      this.drawSpriteFit('star_coin', -4, -18, 26);
    }else{
      a.ellipse(0,28,76,18,'#bae6fddd','#141026',3);
      this.drawSpriteFit('hero', -22, 2 + bob * 0.5, 72);
      this.drawSpriteFit('buddy_pico', 52, -10 - bob * 0.5, 56);
      this.drawSpriteFit('xp_gem', 38, 26, 28);
    }
    c.restore();
  }

  render(profileView=false) {
    if(profileView){this.profileView();return;}
    this.background();
    const a=this.art,c=a.c,t=this.motion?.matches?0:this.time;
    const parts=trainParts(this.profile.data);
    const storyStatus=restorationStatus(this.arcade??{},this.profile);
    const bob=Math.sin(t/360)*3;

    // 1. Expressive Game Logo, Interactive Story Theater Button & Coin Pill
    a.label('우주 스타',34,42,36,'#ffffff','#141026','left');
    a.label('특급 오락실',34,82,40,'#fde047','#141026','left');
    const pulse=Math.sin(t/260)*1.5;
    a.rect(250,48-pulse*0.5,192,42,'#f43f5e',21,'#fde047',3.2);
    a.label(storyStatus.complete?'★ 엔딩 극장':'★ 스토리 극장',346,69-pulse*0.5,16.5,'#ffffff','#141026');

    a.rect(459,30,224,58,'#141026e6',29,'#fbbf24',3.2);
    a.coin(496,59,.85);
    a.counter(this.profile.coins,534,60,130,28,'#fde047','left');

    // 2. Hero & Galaxy Restoration Squad Showcase Card
    a.rect(40,118,646,111,'#14102644',26);
    a.rect(37,113,646,111,'#fffdf9',26,'#141026',3.5);
    a.toy(98,213,.56,{time:t,palette:this.profile.palette});
    a.text('은하계 재건 수호대 · 우주',164,142,19.5,'#141026','left',900);
    const harborActiveCount=['battle','stairs','runner','plaza'].filter(id=>storyStatus.done[id]).length;
    a.counter(`은하 재건 ${storyStatus.count}/8 · 별빛특급 ${harborActiveCount}/4`,164,169,212,14,'#0284c7','left');
    parts.ops.forEach((op,i)=>{
      const ox=180+i*44;
      const sectorLit=storyStatus.done[op.id];
      const fullGold=op.done&&(op.id!=='battle'||parts.battleCleared>=3);
      const chipFill=fullGold?'#fde047':sectorLit?'#a7f3d0':'#f1f5f9';
      a.rect(ox-18,187,36,24,chipFill,8,'#141026',2.5);
      a.text(op.short,ox,199,11.5,'#141026','center',900);
    });
    // Illustrated Train Dock Bay
    a.rect(388,124,148,90,'#0284c7',16,'#141026',3);
    c.save();c.beginPath();c.roundRect(390,126,144,86,14);c.clip();
    drawBg(c, 'bgSpace', 360, 0, 220, 360);
    a.rect(390,192,144,20,'#2dd4bf',0,'#141026',2.5);
    this.drawSpriteFit('train', 462, 166, 112);
    c.restore();
    // Golden Customize Button
    a.rect(548,124,120,90,'#fbbf24',18,'#141026',3.5);
    a.rect(558,130,44,6,'#ffffffbb',3);
    a.bag(608,154,.72);
    a.label('꾸미기',608,193,19,'#ffffff','#141026');

    // 3. 8 Hand-Illustrated Game Cards!
    for(const card of CARTRIDGES){
      const {x,y,w,h}=card;
      const pressed=this.pressed===card.id&&this.pressMs>0;
      const dy=pressed?3:0;
      this.cabinet(card,dy);

      // Interactive Story Episode Pill on top-left of every game card!
      const epTag = SECTOR_STORY[card.id]?.epLabel ?? card.tag;
      a.rect(x+12,y+11+dy,126,26,'#141026ee',13,'#fde047',2.2);
      a.text(epTag,x+75,y+24+dy,12,'#fde047','center',900);

      const sectorRestored=storyStatus.done[card.id];
      const isResumable=this.profile.data.activeRun?.mode===card.id;
      const badgeTxt=isResumable?'★ 진행 중':sectorRestored?'★ 복구됨':card.badge;
      const badgeCol=isResumable?'#0284c7':sectorRestored?'#10b981':card.badgeCol;
      if(badgeTxt){
        a.rect(x+w-88,y+12+dy,74,25,badgeCol,12.5,'#141026',2.5);
        a.label(badgeTxt,x+w-51,y+24.5+dy,13,'#ffffff','#141026');
      }

      a.text(card.title,x+18,y+164+dy,21.5,'#141026','left',900);
      a.counter(card.sub,x+18,y+188+dy,212,13.5,card.subCol,'left');

      a.ellipse(x+w-39,y+173+dy,23,23,'#fbbf24','#141026',3);
      a.poly([[x+w-45,y+163+dy],[x+w-29,y+173+dy],[x+w-45,y+183+dy]],'#141026');
    }

    // 4. Footer (with Active Run Resume Banner when an interrupted run exists!)
    const activeRun=this.profile.data.activeRun;
    if(activeRun){
      a.rect(34,1146,430,60,'#fde047',18,'#141026',3.5);
      a.text('★ 중단한 작전 이어하기',52,1164,12.5,'#b45309','left',900);
      a.counter(this.describeActiveRun(activeRun),52,1188,364,16,'#141026','left');
      a.ellipse(436,1176,16,16,'#141026');
      a.poly([[432,1169],[443,1176],[432,1183]],'#fde047');
      a.rect(472,1146,52,60,'#334155',16,'#141026',3.2);
      a.label('×',498,1176,26,'#ffffff','#141026');
    }else{
      const footerTxt = storyStatus.complete
        ? '★ 8구역 전원 복구 완료! 상단 [★ 엔딩 극장]에서 대단원을 감상하세요!'
        : '원하는 게임을 골라 신나게 놀고 코인으로 캐릭터를 진화시켜요!';
      a.counter(footerTxt,34,1178,486,16,'#fde047','left');
    }
    a.rect(538,1146,146,60,'#38bdf8',18,'#141026',3.5);
    a.label('보호자',611,1176,21,'#ffffff','#141026');

    // Quick 1-Tap BGM / SFX Audio Pills on Lobby Footer
    const bgmOn=this.profile.data.settings.bgm!==false&&this.profile.data.settings.sound!==false;
    const sfxOn=this.profile.data.settings.sfx!==false&&this.profile.data.settings.sound!==false;
    a.rect(34,1216,212,44,bgmOn?'#1e3a8a':'#334155',22,bgmOn?'#38bdf8':'#64748b',2.6);
    a.label(bgmOn?'♪ 배경음 켜짐':'♪ 배경음 꺼짐',140,1238,15.5,bgmOn?'#fde047':'#cbd5e1','#141026');
    a.rect(258,1216,212,44,sfxOn?'#065f46':'#334155',22,sfxOn?'#2dd4bf':'#64748b',2.6);
    a.label(sfxOn?'★ 효과음 켜짐':'★ 효과음 꺼짐',364,1238,15.5,sfxOn?'#7effe8':'#cbd5e1','#141026');
    a.text('원터치 사운드',582,1238,13.5,'#94a3b8','center',800);
  }

  describeActiveRun(run){
    const s=run?.state??{};
    if(run.mode==='stairs')return `블록 계단 점프 · ${s.count??1}층 등반 중`;
    if(run.mode==='battle')return `다리 배틀 런 · ${(s.roundIndex??0)+1}라운드 (분대 ${s.squadSize??5}명)`;
    if(run.mode==='runner')return `슈퍼 블록 런 · 부스터 ${s.slot??0}/3단 추격 중`;
    if(run.mode==='plaza')return `우주 광장 도킹 · 부품 ${(s.collectedA??0)+(s.collectedB??0)}/${(s.totalA??2)+(s.totalB??1)}개 수거`;
    if(run.mode==='merge')return `행성 팡팡 머지 · ${s.score??0}점 진행 중`;
    if(run.mode==='breaker')return `멀티볼 벽돌깨기 · W${s.wave??1} · ${s.score??0}점`;
    if(run.mode==='shooter')return `은하 제트 슈팅 · W${s.wave??1} · ${s.score??0}점`;
    if(run.mode==='survivor')return `스타 서바이벌 · Lv.${s.level??1} · ${s.score??0}점`;
    return '이어하기';
  }

  profileView(){
    this.background();const a=this.art;
    a.home(true);a.label('내 캐릭터',360,66,34,'#ffffff','#141026');
    if (!this.drawSpriteFit('hero', 360, 390, 260)) {
      a.toy(350,530,2,{time:this.time,palette:this.profile.palette});
    }
    a.rect(70,637,580,102,'#fffdf9',26,'#141026',3.5);a.coin(120,687,1.2);a.text(this.profile.coins,365,689,49,'#141026');
  }
}
