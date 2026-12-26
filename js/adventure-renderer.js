import { Art } from './art.js';
import { CONFIG, ageRules } from './config.js';
import { SYMBOLS, SENTENCES } from './sentences.js';
import { GOODS } from './plaza.js';
import { train, wagon, picoToy, cocoToy, trainParts } from './harbor-art.js';
import { drawSpriteFit, drawBg, ensureSprites, spritesReady } from './sprites.js';

export class AdventureRenderer {
  constructor(ctx,runner,plaza,profile){
    this.art=new Art(ctx);this.runner=runner;this.plaza=plaza;this.profile=profile;this.time=0;this.particles=Array.from({length:96},()=>({life:0}));this.cursor=0;this.joystick=null;
    this.wagonHitMs=0;this.dockPulseMs=0;
    // Physical world state changes when hitting blocks, stomping enemies, or collecting parts:
    this.spentBlocks=Array.from({length:8},()=>({life:0}));this.sbCursor=0;
    this.powerups=Array.from({length:8},()=>({life:0}));this.puCursor=0;
    this.crushedMechs=Array.from({length:8},()=>({life:0}));this.cmCursor=0;
    this.flyingCargo=Array.from({length:6},()=>({life:0}));this.fcCursor=0;
    this.overlayCursorActive=false;this.overlayTarget='plaza-start';this._lastPlazaPhase='';
    const media=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;this.reduced=Boolean(media?.matches);media?.addEventListener?.('change',e=>this.reduced=e.matches);
  }
  syncOverlayPhase(){
    const ph=this.plaza?.state?.phase??'';
    if(ph!==this._lastPlazaPhase){
      this._lastPlazaPhase=ph;
      this.overlayTarget='plaza-start';
      if(ph==='active'||ph==='retry')this.overlayCursorActive=false;
    }
  }
  handleOverlayInput(action='',recordId=''){
    this.syncOverlayPhase();
    const s=this.plaza?.state;
    if(!s||!['briefing','success'].includes(s.phase))return{type:'noop'};
    const isKey=typeof recordId==='string'&&recordId.startsWith('key:');
    if(!isKey){
      if(action==='mission-speech')return{type:'speech'};
      if(action==='plaza-start'){
        if(s.phase==='success'&&s.resultMs<CONFIG.plaza.resultMs)return{type:'guard'};
        return{type:'start'};
      }
      return{type:'noop'};
    }
    const isActKey=recordId==='key:Space'||recordId==='key:Enter';
    if(action==='mission-speech'||action==='digit-0'){
      this.overlayCursorActive=true;
      this.overlayTarget='mission-speech';
      return{type:'speech'};
    }
    if(isActKey){
      this.overlayCursorActive=true;
      if(this.overlayTarget==='mission-speech')return{type:'speech'};
      const minMs=s.phase==='success'?CONFIG.plaza.resultMs:280;
      if((s.resultMs??0)<minMs)return{type:'guard'};
      return{type:'start'};
    }
    if(['up','down','left','right','turn'].includes(action)){
      this.overlayCursorActive=true;
      this.overlayTarget=this.overlayTarget==='plaza-start'?'mission-speech':'plaza-start';
      return{type:'focus',target:this.overlayTarget};
    }
    return{type:'noop'};
  }
  update(ms){
    this.time+=ms;this.wagonHitMs=Math.max(0,this.wagonHitMs-ms);this.dockPulseMs=Math.max(0,this.dockPulseMs-ms);
    const dt=ms/1000,speed=230;
    for(const p of this.particles){if(p.life<=0)continue;p.life=Math.max(0,p.life-ms);p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=560*dt;p.angle+=ms*.004;}
    for(const b of this.spentBlocks){if(b.life<=0)continue;b.life=Math.max(0,b.life-ms);b.x-=speed*dt;b.bumpY+=b.vy*dt;b.vy+=980*dt;if(b.bumpY>0){b.bumpY=0;b.vy=0;}}
    for(const u of this.powerups){if(u.life<=0)continue;u.life=Math.max(0,u.life-ms);const t=1-u.life/u.duration;u.x=u.sx+(u.tx-u.sx)*t;u.y=u.sy+(u.ty-u.sy)*t-Math.sin(t*Math.PI)*135;}
    for(const m of this.crushedMechs){if(m.life<=0)continue;m.life=Math.max(0,m.life-ms);m.x+=m.vx*dt;m.y+=m.vy*dt;m.vy+=1100*dt;m.angle+=m.spin*dt;}
    for(const f of this.flyingCargo){if(f.life<=0)continue;f.life=Math.max(0,f.life-ms);}
  }
  railPoint(laneFrac=0,trackX=CONFIG.runner.playerX,liftY=0){
    const u=(940-trackX)/(940-CONFIG.runner.playerX);
    const clampedU=Math.max(-0.08,Math.min(1.22,u));
    const p=clampedU<=0?0.03+(clampedU+0.08)*0.25:0.05+(clampedU**1.35)*0.95;
    const spread=42+p*170;
    const scale=0.32+p*0.76;
    const y=256+p*666-liftY*(0.42+0.58*Math.min(1.1,p));
    return{x:360+laneFrac*spread,y,scale,p,spread};
  }
  handle(e,mode){
    if(['word','sentence','smash'].includes(e.type))this.wagonHitMs=420;
    if(['pickup','mission-win','mission-miss'].includes(e.type))this.dockPulseMs=480;
    let x=e.x??360,y=e.y??800;
    if(mode==='plaza'){
      const p=this.iso(e.x??this.plaza.state.x,e.z??this.plaza.state.z);x=p.x;y=p.y-40;
      if(e.type==='pickup'){
        Object.assign(this.flyingCargo[this.fcCursor++%this.flyingCargo.length],{sx:x,sy:y,tx:360,ty:196,life:460,duration:460});
      }
    }
    if(mode==='runner'){
      const rPt=this.railPoint(e.lane??this.runner.state.lanePos??0,e.x??CONFIG.runner.playerX,this.runner.state.y);
      x=rPt.x;y=rPt.y-42;
      if(e.type==='word'||e.type==='word-miss'){
        Object.assign(this.spentBlocks[this.sbCursor++%this.spentBlocks.length],{x:rPt.x,y:rPt.y-54,bumpY:-8,vy:-220,life:720,good:e.type==='word',word:e.word??'!'});
        if(e.type==='word'){
          Object.assign(this.powerups[this.puCursor++%this.powerups.length],{sx:rPt.x,sy:rPt.y-56,tx:360,ty:236,life:520,duration:520});
        }
      }
      if(e.type==='smash'){
        const dir=(e.lane??0)>=0?1:-1;
        Object.assign(this.crushedMechs[this.cmCursor++%this.crushedMechs.length],{x:rPt.x,y:rPt.y-24,vx:e.stomp?dir*140:dir*260,vy:e.stomp?-240:-340,angle:0,spin:dir*(e.stomp?6:11),stomp:!!e.stomp,life:750});
      }
    }
    if(!['word','word-miss','sentence','pickup','smash','bump','mission-win','mission-miss','land','turn'].includes(e.type))return;
    const big=['sentence','mission-win'].includes(e.type),brick=['word','word-miss','smash','bump','pickup','mission-miss'].includes(e.type);
    const count=this.reduced?4:big?48:brick?18:8;
    for(let i=0;i<count;i++){const p=this.particles[this.cursor++%this.particles.length],a=i*2.4;Object.assign(p,{x,y,vx:Math.cos(a)*(big?260:155),vy:-140-Math.abs(Math.sin(a))*280,life:750,angle:a,brick:brick&&i%2===0,color:['#fff3ad','#ff7888','#8cffe5','#c3b5ff'][i%4]});}
  }
  effects(){const a=this.art,c=a.c;for(const p of this.particles){if(p.life<=0)continue;c.save();c.globalAlpha=Math.min(1,p.life/200);c.translate(p.x,p.y);c.rotate(p.angle);if(p.brick)a.poly([[0,-8],[7,0],[0,8],[-7,0]],p.color,'#0b132b',2.5);else a.star(0,0,6,p.color);c.restore();}}
  header(title,canHome){
    // Cookie Run / Brawl Stars Minimalist Floating Header (Zero full-width dark-navy curtain blocking the top sky!)
    const a=this.art;
    a.home(canHome);
    a.rect(532,26,164,58,'#0b132b',29);
    a.rect(535,29,158,52,'#1e293b',26,'#ffbe0b');
    a.coin(566,55,.58);
    a.counter(this.profile.coins,634,56,92,26,'#ffbe0b');
  }
  runnerView(canHome,pressed=false,leftPressed=false,rightPressed=false){
    // Vertical Pseudo-3D 3-Lane Sky-Rail Express Switcher (Subway Surfers / Maglev Trestle Perspective — Zero side-scrolling!)
    const a=this.art,c=a.c,s=this.runner.state,t=this.reduced?0:this.time,d=s.distance;
    const hitReaction=this.wagonHitMs/420;
    const zone=s.round%3;
    const skies=[['#1d4ed8','#38bdf8','#fef3c7'],['#312e81','#7c3aed','#fed7aa'],['#090d24','#1e3a8a','#67e8f9']][zone];

    // 1. Sky Horizon (y=0..258) & Shimmering Harbor Sea Canyon (y=256..1280)
    if(!drawBg(c,zone===2?'bgSpace':'bgLobby',0,0,720,340)){
      c.fillStyle=a.gradient(0,0,0,300,skies);c.fillRect(0,0,720,300);
    }else{
      a.rect(0,0,720,260,zone===2?'#090d2444':'#0ea5e91f');
    }
    c.fillStyle=a.gradient(0,256,0,1280,['#0369a1','#1e3a8a','#0b132b']);
    c.fillRect(0,256,720,1024);

    // Horizon Aurora & Flanking Harbor Sea Ripples rushing downward
    a.ellipse(360,258,290,34,s.goldMs>0?'#fde04744':'#38bdf833');
    for(let i=0;i<14;i++){
      const prog=((i/14)+(d*0.0014))%1;
      const wy=268+(prog**1.4)*820;
      const side=i%2===0?-1:1;
      const wx=360+side*(130+prog*220)+Math.sin(i*2.1)*24;
      a.line([[wx-22,wy],[wx+22,wy]],i%3===0?'#fde04755':'#7effe855',2.5+prog*2);
    }
    if(!this.reduced){
      const streakCount=s.goldMs>0?12:7;
      c.save();c.globalAlpha=s.goldMs>0?.52:.28;
      for(let i=0;i<streakCount;i++){
        const side=i%2===0?-1:1;
        const prog=((i*0.17)+(d*0.0032))%1;
        const x1=360+side*(90+prog*260),y1=262+prog*740;
        const x2=360+side*(90+(prog+0.11)*260),y2=262+(prog+0.11)*740;
        a.line([[x1,y1],[x2,y2]],s.goldMs>0?'#fde047':'#7effe8',s.goldMs>0?4:2.4);
      }
      c.restore();
    }

    // 2. Central 3-Lane Perspective Sky-Rail Trestle Viaduct
    const topL=360-76,topR=360+76,botL=360-346,botR=360+346,topY=256,botY=1066;
    a.poly([[topL-10,topY],[topR+10,topY],[botR+18,botY],[botL-18,botY]],'#0b132b');
    a.poly([[topL,topY],[topR,topY],[botR,botY],[botL,botY]],'#1e293b','#38bdf8',3);

    // Highlight Active Player Lane (-1, 0, +1) along the perspective deck
    for(const ln of [-1,0,1]){
      const active=ln===s.lane;
      const lTop1=360+(ln-0.46)*44,lTop2=360+(ln+0.46)*44;
      const lBot1=360+(ln-0.46)*216,lBot2=360+(ln+0.46)*216;
      const fill=s.goldMs>0?(active?'#fbbf2444':'#f59e0b22'):active?'#00f5d42c':'#0f172a66';
      a.poly([[lTop1,topY+2],[lTop2,topY+2],[lBot2,botY],[lBot1,botY]],fill);
    }

    // Rushing Perspective Sleepers (Crossties)
    const tieScroll=(d/58)%1;
    for(let i=0;i<15;i++){
      const u=(i+tieScroll)/15;
      const p=u**1.42;
      const y=topY+p*(botY-topY);
      const halfW=74+p*264;
      const h=Math.max(2.5,2.5+p*9);
      a.rect(360-halfW,y-h*0.5,halfW*2,h,s.goldMs>0?'#92400e':'#334155',2,'#0b132b',1.4);
    }

    // 3 Pairs of Gleaming Maglev Steel Rails (-1, 0, +1)
    for(const ln of [-1,0,1]){
      const active=ln===s.lane;
      const railCol=s.goldMs>0?'#fde047':active?'#00f5d4':'#94a3b8';
      for(const railOff of [-0.24,0.24]){
        const rx1=360+(ln+railOff)*43,rx2=360+(ln+railOff)*214;
        a.line([[rx1,topY],[rx2,botY]],'#0b132b',active?8:6);
        a.line([[rx1,topY],[rx2,botY]],railCol,active?4.2:2.8);
      }
    }

    // Passing Perspective Signal Gantry Arches
    for(let g=0;g<2;g++){
      const gu=((g*0.5)+(d*0.00085))%1;
      if(gu<0.06||gu>0.90)continue;
      const gp=gu**1.38;
      const gy=topY+gp*(botY-topY);
      const gw=82+gp*270,gh=36+gp*96;
      c.save();c.globalAlpha=0.55;
      a.rect(360-gw-6,gy-gh,8+gp*8,gh,'#334155',3,'#0b132b',2);
      a.rect(360+gw-2,gy-gh,8+gp*8,gh,'#334155',3,'#0b132b',2);
      a.rect(360-gw-8,gy-gh-10,(gw+8)*2,10+gp*8,'#1e3a8a',4,'#38bdf8',2);
      c.restore();
    }

    // 3. Runaway Carriage Blue ('꼬마 객차 블루') Rolling Ahead at the Horizon!
    const blueSway=this.reduced?0:Math.sin(t/380)*26;
    const blueX=360+blueSway,blueY=254-hitReaction*8;
    c.save();c.translate(blueX,blueY);
    wagon(a,0,0,0.48+s.slot*0.04,t,true);
    if(hitReaction>0){c.globalAlpha=hitReaction;a.star(0,-20,26,'#fef08a');}
    c.restore();
    cocoToy(a,blueX,blueY-40,0.32,t);

    // 4. Perspective Track Items Sorted Back-to-Front (Horizon -> Foreground)
    const sortedItems=[...this.runner.items.active].filter(it=>!it.dead).sort((i1,i2)=>i2.x-i1.x);
    for(const item of sortedItems){
      const pt=this.railPoint(item.lane??0,item.x,0);
      if(pt.y<248||pt.y>1070)continue;
      const sc=pt.scale;
      if(item.kind==='coin'){
        const bob=this.reduced?0:Math.sin(t/160+item.x*0.04)*4*sc;
        a.ellipse(pt.x,pt.y+6*sc,16*sc,6*sc,'#0b132b66');
        a.coin(pt.x,pt.y-18*sc+bob,0.72*sc);
      }else if(item.kind==='obstacle'){
        ensureSprites();
        const walk=this.reduced?0:Math.sin(t/75+item.x*0.05)*4*sc;
        a.ellipse(pt.x,pt.y+6*sc,40*sc,12*sc,'#0b132b88');
        a.rect(pt.x-38*sc,pt.y-6*sc,76*sc,14*sc,'#e11d48',6*sc,'#0b132b',2.4);
        if(!drawSpriteFit(c,'slime',pt.x,pt.y-28*sc+walk,76*sc)){
          a.ellipse(pt.x,pt.y-28*sc,34*sc,25*sc,'#2b1e4a','#0b132b',3);
        }
        a.ellipse(pt.x,pt.y-60*sc,22*sc,7.5*sc,'#0b132b');
        a.ellipse(pt.x,pt.y-60*sc,19*sc,6*sc,'#ffbe0b');
        a.ellipse(pt.x,pt.y-62*sc,13*sc,4*sc,'#00f5d4');
      }else if(item.kind==='word'){
        const stageIdx=(item.slot??s.slot)%3;
        const stageTag=['★ 1단 연결기','★ 2단 부스터','★ 3단 스타제트'][stageIdx];
        const wordText=SENTENCES[item.sentence]?.[item.slot]??stageTag;
        const sameLane=item.lane===s.lane;
        const archW=82*sc,archH=76*sc;
        // Twin Maglev Portal Pillars straddling the rail!
        a.rect(pt.x-archW-6*sc,pt.y-archH,12*sc,archH+4*sc,sameLane?'#00f5d4':'#fbbf24',5*sc,'#0b132b',2.4);
        a.rect(pt.x+archW-6*sc,pt.y-archH,12*sc,archH+4*sc,sameLane?'#00f5d4':'#fbbf24',5*sc,'#0b132b',2.4);
        c.save();c.globalAlpha=sameLane?0.34:0.18;
        a.rect(pt.x-archW+6*sc,pt.y-archH+14*sc,(archW-6*sc)*2,archH-14*sc,sameLane?'#00f5d4':'#fde047',8*sc);
        c.restore();
        // High-Contrast Signboard Banner across Top of Arch
        const cardW=Math.max(108,166*sc),cardH=Math.max(44,64*sc),cardY=pt.y-archH-cardH*0.62;
        a.rect(pt.x-cardW*0.5,cardY,cardW,cardH,'#0b132b',16*sc,sameLane?'#00f5d4':'#ffbe0b',3);
        a.rect(pt.x-cardW*0.42,cardY-12*sc,cardW*0.84,20*sc,'#1e3a8a',10*sc,'#ffbe0b',2);
        a.counter(stageTag,pt.x,cardY-2*sc,cardW*0.78,Math.max(10,11.5*sc),'#fde047');
        a.counter(wordText,pt.x,cardY+cardH*0.54,cardW-18,Math.max(15,22*sc),'#ffffff');
      }
    }

    // Ejected Star Core flying from docked arch to Runaway Carriage Blue!
    for(const u of this.powerups){
      if(u.life<=0)continue;
      a.ellipse(u.x,u.y,22,22,'#fff4a366');
      a.star(u.x,u.y,19,'#0b132b');
      a.star(u.x,u.y,16,'#ffbe0b');
    }
    for(const m of this.crushedMechs){
      if(m.life<=0)continue;
      c.save();c.globalAlpha=Math.min(1,m.life/220);
      c.translate(m.x,m.y);c.rotate(m.angle);
      c.scale(m.stomp?1.35:1,m.stomp?.48:.85);
      if(!drawSpriteFit(c,'slime',0,0,66))a.ellipse(0,0,32,18,'#281d3d');
      c.restore();
    }

    // 5. Coupled Booster Carriages + Uju's Banking Maglev Hover-Trolley on Active Rail!
    const groundPt=this.railPoint(s.lanePos??0,CONFIG.runner.playerX,0);
    const cartPt=this.railPoint(s.lanePos??0,CONFIG.runner.playerX,s.y);
    const bank=this.reduced?0:Math.max(-0.26,Math.min(0.26,(s.lane-(s.lanePos??0))*0.34));
    const squash=s.squashMs?Math.sin(s.squashMs/200*Math.PI):0;
    const scale=s.goldMs?1.14:0.94;
    const jumpFactor=Math.min(1.15,s.y/82);

    // Shadow on the rail surface
    const shScale=Math.max(0.5,1-s.y/260);
    a.ellipse(groundPt.x,groundPt.y+8,62*shScale,18*shScale,'#0b132b88');

    // Coupled Booster Pods trailing behind on the rail as slot 1 & slot 2 dock!
    if(s.slot>=1||s.goldMs){
      for(let pod=Math.min(2,s.goldMs?2:s.slot);pod>=1;pod--){
        const podPt=this.railPoint((s.lanePos??0)*0.94,CONFIG.runner.playerX-pod*36,s.y*0.65);
        c.save();c.translate(podPt.x,podPt.y+12);c.rotate(bank*0.6);
        a.rect(-46,-16,92,28,s.goldMs?'#f59e0b':pod===2?'#8b5cf6':'#0284c7',12,'#0b132b',3);
        a.rect(-34,-10,68,10,'#fef08a',5);
        c.restore();
      }
    }

    // Maglev Rail-Cart + Star Pilot Uju
    c.save();
    c.translate(cartPt.x,cartPt.y);
    c.rotate(bank);
    if(s.goldMs||s.slot>0){
      const auraR=s.goldMs?155:82+s.slot*18;
      const glow=c.createRadialGradient(0,-72,10,0,-72,auraR);
      glow.addColorStop(0,s.goldMs?'#fff5ae99':s.slot===2?'#c7b3ff77':'#7effe866');
      glow.addColorStop(1,'#ffe18c00');c.fillStyle=glow;c.fillRect(-160,-230,320,300);
    }
    // Maglev Hover-Trolley Chassis & Twin Thrusters beneath Uju's boots
    a.poly([[-54,-8],[54,-8],[66,18],[-66,18]],s.goldMs?'#fbbf24':'#0284c7','#0b132b',3.6);
    a.rect(-46,-14,92,14,s.goldMs?'#fef08a':'#38bdf8',7,'#0b132b',2.6);
    for(const tx of [-32,32]){
      a.ellipse(tx,16,13,9,'#0b132b');
      a.ellipse(tx,18,9,7,s.goldMs?'#fde047':'#00f5d4');
      if(!this.reduced){
        const fl=12+(s.goldMs?18:8)+Math.sin(t/45+tx)*5;
        a.poly([[tx-7,20],[tx+7,20],[tx,20+fl]],s.goldMs?'#fde047':'#7effe8');
      }
    }
    c.globalAlpha=s.invulnerableMs&&Math.floor(t/90)%2?.45:1;
    a.toy(0,-8,scale,{time:t,run:false,jump:jumpFactor,squash,turn:bank*1.6,gold:s.goldMs>0,glow:s.slot/3,palette:this.profile.palette});
    c.restore();

    this.effects();this.header('작전 3 · 3선로 특급 객차 도킹',canHome);

    // 6. Top Rescue Sentence Working-Memory Blueprint Pills (WCAG AAA Contrast)
    const sent=this.runner.sentence,showCue=(this.runner.briefMs??0)>0||ageRules(this.profile).id==='7-8';
    for(let i=0;i<3;i++){
      const x=132+i*128,filled=i<s.slot||s.goldMs>0,active=i===s.slot&&!s.goldMs;
      const pillLabel=filled?'✓ '+sent[i]:showCue?(active?'★ '+sent[i]:(i+1)+'단 '+sent[i]):active?'★ '+(i+1)+'단 기억!':(i+1)+'단 [ ? ]';
      a.rect(x-2,32,120,44,'#0b132b',22);
      a.rect(x,34,116,40,filled?'#ffbe0b':active?'#1e3a8a':'#1e293b',20,filled?'#0b132b':active?'#00f5d4':'#475569');
      a.counter(pillLabel,x+58,54,104,14.5,filled?'#141026':active?'#7effe8':'#cbd5e1');
    }
    if(s.goldMs){
      a.rect(180,88,360,14,'#0b132b',7);
      a.rect(183,91,354*s.goldMs/CONFIG.runner.goldMs,8,'#ffbe0b',4);
    }else if((this.runner.briefMs??0)>0){
      a.rect(172,81,376,24,'#0b132bf0',12,'#00f5d4',2);
      a.counter('★ 도킹 순서 기억 · 좌우 선로로 맞는 게이트 통과!',360,93,352,12,'#fde047');
    }
    const statusTxt=(s.messageMs>0&&s.message)?s.message:s.goldMs?'★ 도킹 완료! 황금 특급 폭주!':`전방 객차 블루 · 도킹 ${s.slot}/3`;
    a.rect(172,166,376,30,'#0b132bf2',15,hitReaction>0||s.messageMs>0?'#00f5d4':'#ffbe0b',2.4);
    a.counter(statusTxt,360,181,352,14.5,'#fde047');

    // 7. Bottom 3-Pad Tactile Rail Control Deck (◀ 좌선로 | ★ 터보 점프 | 우선로 ▶ — Pure-Fill WCAG AAA Contrast)
    const lOff=leftPressed?6:0,jOff=pressed?6:0,rOff=rightPressed?6:0;
    a.rect(0,1054,720,226,'#0b132be6');

    // #runner-left (#6d28d9 -> #4c1d95 + #ffffff >= 7.10:1 AAA)
    a.rect(32,1076,196,136,'#2e1065',32);
    a.rect(32,1068+lOff,196,136,'#6d28d9',32,'#0b132b',3.5);
    a.rect(32,1068+lOff,196,136,a.gradient(32,1068,32,1204,['#7c3aed','#4c1d95']),32,'#0b132b',3.5);
    a.rect(44,1076+lOff,172,38,'#ffffff22',20);
    a.label('◀ 좌선로',130,1138+lOff,26,'#ffffff','#0b132b');

    // #runner-jump (#fbbf24 -> #f59e0b + #0b132b >= 9.47:1 AAA)
    a.rect(242,1076,236,136,'#78350f',34);
    a.rect(242,1068+jOff,236,136,'#f59e0b',34,'#0b132b',3.8);
    a.rect(242,1068+jOff,236,136,a.gradient(242,1068,242,1204,['#fbbf24','#f59e0b']),34,'#0b132b',3.8);
    a.rect(256,1076+jOff,208,38,'#ffffff38',20);
    a.counter('★ 터보 점프',360,1138+jOff,204,28,'#0b132b');

    // #runner-right (#0284c7 -> #075985 + #ffffff >= 5.8:1 AA/AAA — use #0369a1 -> #075985 worstBg #0369a1 = 6.30:1!)
    a.rect(492,1076,196,136,'#082f49',32);
    a.rect(492,1068+rOff,196,136,'#0369a1',32,'#0b132b',3.5);
    a.rect(492,1068+rOff,196,136,a.gradient(492,1068,492,1204,['#0369a1','#075985']),32,'#0b132b',3.5);
    a.rect(504,1076+rOff,172,38,'#ffffff22',20);
    a.label('우선로 ▶',590,1138+rOff,26,'#ffffff','#0b132b');
  }
  iso(x,z){return{x:360+(x-z)*52,y:648+(x+z)*39};}
  good(kind,x,y,scale=1){
    ensureSprites();
    const a=this.art,c=a.c,color=GOODS[kind].color;c.save();c.translate(x,y);c.scale(scale,scale);
    a.ellipse(0,10,22,7,'#10295344');
    if(kind==='key'){
      a.line([[3,-10],[20,7],[15,12]],'#0b132b',13);
      a.line([[3,-10],[20,7],[15,12]],color,8);
      a.ellipse(-7,-17,16,16,'#0b132b');
      a.ellipse(-7,-17,13,13,color);
      a.ellipse(-7,-17,5.5,5.5,'#0b132b');
    }
    if(kind==='star'&&!drawSpriteFit(c,'star_coin',0,-11,54)){
      a.star(0,-11,30,'#0b132b');
      a.star(0,-11,25,color);
      a.ellipse(0,-11,7,7,'#ffffff');
    }
    if(kind==='gem'&&!drawSpriteFit(c,'xp_gem',0,-12,52)){
      a.poly([[0,-38],[24,-17],[14,11],[-14,11],[-24,-17]],color,'#0b132b',4);
      a.poly([[0,-28],[12,-14],[0,2],[-12,-14]],'#ffffff88');
    }
    if(kind==='book'&&!drawSpriteFit(c,'item_bag',0,-11,50)){
      a.rect(-23,-32,46,48,'#0b132b',10);
      a.rect(-19,-28,38,40,color,8,'#ffffff88');
      a.star(0,-8,13,'#0b132b');
      a.star(0,-8,10,'#ffbe0b');
    }
    if(kind==='console'){
      a.rect(-29,-27,58,40,'#0b132b',11);
      a.rect(-26,-24,52,34,color,9);
      a.rect(-13,-20,26,24,'#0b132b',6,'#00f5d4');
      a.line([[-21,-12],[-15,-12]],'#0b132b',3.5);
      a.ellipse(19,-10,5,5,'#0b132b');
      a.ellipse(19,-10,3.5,3.5,'#ff2a6d');
    }
    if(kind==='bomb'&&!drawSpriteFit(c,'bomb_brick',0,-14,56)){
      a.line([[5,-34],[14,-43],[20,-35]],'#0b132b',8);
      a.line([[5,-34],[14,-43],[20,-35]],'#ffbe0b',4);
      a.ellipse(0,-11,25,27,'#0b132b');
      a.ellipse(0,-11,21,23,'#475569');
      a.ellipse(-6,-17,7,5,'#ffffff66');
      a.star(22,-34,9,'#ff2a6d');
      a.star(22,-34,6,'#ffbe0b');
    }
    c.restore();
  }
  robot(x,y){
    // Hand-Illustrated Stationmaster Coco & Clockwork Star Fairy Gear at the Sky Harbor Reactor Dock!
    ensureSprites();
    const a=this.art,c=a.c,t=this.reduced?0:this.time,bob=Math.sin(t/220)*3;
    a.ellipse(x,y,42,14,'#0d224055');
    a.ellipse(x,y-2,30,10,'#00f5d455');
    if(!drawSpriteFit(c,'buddy_coco',x,y-36+bob,80)){
      cocoToy(a,x,y-8+bob,.62,t);
    }
  }
  plazaView(canHome){
    // Brawl Stars Spacious Isometric Arena + Top Orbital Train Docking Pier (Zero overlap with Speech Bubble!)
    const a=this.art,c=a.c,s=this.plaza.state,t=this.reduced?0:this.time;
    const dock={x:360,y:232},collectedTotal=s.collectedA+s.collectedB;
    a.cached('plaza-ground:'+spritesReady(),[0,0,720,1280],()=>{
      if(!drawBg(a.c,'bgSpace',0,0,720,1280)){
        a.c.fillStyle=a.gradient(0,0,720,1280,['#172554','#1d4ed8','#0f172a']);a.c.fillRect(0,0,720,1280);
      }else{
        a.rect(0,0,720,1280,'#0f172a66');
      }
      for(let i=0;i<24;i++)a.star((i*173+19)%720,104+(i*67)%1120,3+i%3,'#fff0bb44');
      // Subtle Orbital Station Radar Rings framing the top dock & bottom joystick deck
      a.c.save();a.c.strokeStyle='#38bdf833';a.c.lineWidth=2.5;
      a.c.beginPath();a.c.ellipse(360,234,255,44,0,0,Math.PI*2);a.c.stroke();
      a.c.beginPath();a.c.ellipse(360,1130,220,54,0,0,Math.PI*2);a.c.stroke();
      a.c.restore();
      // Top-Center Orbital Express Docking Pier (x: 136..584, y: 214..258)
      a.rect(136,214,448,44,'#0b132b',22);
      a.rect(140,216,440,36,'#1e3a8a',18,'#00f5d4');
      a.line([[168,234],[552,234]],'#38bdf888',4);
      // Energy Bridge Conduit linking the Orbital Pier into the North Vertex of the Plaza
      a.rect(344,252,32,86,'#0b132b',8);
      a.rect(348,254,24,82,'#1e293b',6,'#38bdf8');
      const corners=[this.iso(-4,-4),this.iso(4,-4),this.iso(4,4),this.iso(-4,4)];
      a.poly([corners[0],[corners[1].x,corners[1].y],[corners[2].x,corners[2].y+44],[corners[3].x,corners[3].y+44]].map(p=>Array.isArray(p)?p:[p.x,p.y+34]),'#0f172a','#0b132b',6);
      for(let x=-4;x<4;x++)for(let z=-4;z<4;z++){
        const points=[this.iso(x,z),this.iso(x+1,z),this.iso(x+1,z+1),this.iso(x,z+1)];
        const border=x===-4||x===3||z===-4||z===3;
        const fill=border?'#1d4ed8':(x+z)%2?'#93c5fd':'#dbeafe';
        a.poly(points.map(p=>[p.x,p.y]),fill,'#0b132b',2.2);
        const inset=[this.iso(x+.14,z+.14),this.iso(x+.86,z+.14),this.iso(x+.86,z+.86),this.iso(x+.14,z+.86)];
        a.poly(inset.map(p=>[p.x,p.y]),border?'#2563eb':(x+z)%2?'#bae6fd':'#eff6ff');
        const center=this.iso(x+.5,z+.5);
        a.ellipse(center.x,center.y-1,border?6.5:5,border?3:2.4,border?'#00f5d4aa':'#ffffffaa');
      }
      // 4 Corner Cel-Shaded Holo-Beacon Pylons framing the workshop arena
      for(const [cx,cz]of[[-3.8,-3.8],[3.8,-3.8],[3.8,3.8],[-3.8,3.8]]){
        const cp=this.iso(cx,cz);
        a.rect(cp.x-16,cp.y-46,32,46,'#0b132b',10);
        a.rect(cp.x-13,cp.y-43,26,40,'#2563eb',8,'#38bdf8');
        a.ellipse(cp.x,cp.y-48,11,6,'#0b132b');
        a.ellipse(cp.x,cp.y-48,8,4,'#00f5d4');
      }
    });
    const parts=trainParts(this.profile.data),captain=this.iso(0,3.15);
    const totalNeeded=this.plaza.mission.reduce((n,m)=>n+m.count,0);
    const dockPulse=this.dockPulseMs/480,dockDent=this.reduced?0:Math.sin(dockPulse*Math.PI)*.14;
    // Glowing Power Conduit along the North Bridge lighting up as core bricks are gathered
    for(let i=0;i<3;i++){
      const lit=collectedTotal>i||s.phase==='success';
      a.line([[352+i*8,256],[352+i*8,334]],lit?'#00f5d4':'#32517877',lit?4:2);
    }
    c.save();c.translate(dock.x+16,dock.y);c.scale(1+dockDent,1-dockDent*.7);
    train(a,0,0,.52,{time:t,cars:Math.max(1,parts.harborCars),beacon:parts.beacon,coach:true,reactor:parts.reactor||s.phase==='success'||collectedTotal>=totalNeeded,complete:parts.complete});
    // Progressive Cel-Shaded Engine Core modules visibly snap onto the train side as each item is collected!
    for(let i=0;i<Math.min(3,collectedTotal);i++){
      const mx=-22+i*22,my=-30;
      a.rect(mx-9,my-9,18,18,['#ff2a6d','#4cc9f0','#00f5d4'][i],5,'#0b132b');
    }
    if(dockPulse>0){c.globalAlpha=dockPulse;a.star(12,-32,30,'#fff6b8');}
    c.restore();
    cocoToy(a,dock.x+118,dock.y-4-dockPulse*10,.46,t);
    a.ellipse(captain.x,captain.y,46,22,this.plaza.ready?'#fff0a4':'#6d95b7');
    if(this.plaza.ready){
      const pulse=(Math.sin(t/150)+1)*6;
      c.save();c.strokeStyle='#ffe885';c.lineWidth=4;c.beginPath();c.ellipse(captain.x,captain.y,52+pulse,25+pulse*.4,0,0,Math.PI*2);c.stroke();c.restore();
    }
    // Fixed tiny scene: sort stable references in reusable scratch storage by floor depth.
    // Keep collected items in the scene so their workbench visibly transforms into an activated green socket!
    this.scene??=[];this.scene.length=0;
    for(const i of this.plaza.items.active)this.scene.push(i);
    for(const h of this.plaza.hazards.active)this.scene.push(h);
    this.player??={kind:'player',x:0,z:0};this.player.x=s.x;this.player.z=s.z;this.scene.push(this.player);
    this.captain??={kind:'captain',x:0,z:3.15};this.scene.push(this.captain);this.scene.sort((x,y)=>(x.x+x.z)-(y.x+y.z));
    for(const o of this.scene){const p=this.iso(o.x,o.z);
      if(o.kind==='player'){
        const moving=Math.hypot(s.vx,s.vz)>.08,boosting=Boolean(this.plaza.isBoosting)&&moving;
        const scanR=32+Math.sin(t/160)*5;
        c.save();c.strokeStyle=boosting?'#fde047':this.plaza.ready?'#ffe875':'#00f5d488';c.lineWidth=boosting?3.8:2.5;
        c.beginPath();c.ellipse(p.x,p.y,scanR+(boosting?8:0),(scanR+(boosting?8:0))*.45,0,0,Math.PI*2);c.stroke();c.restore();
        a.ellipse(p.x,p.y,29,13,boosting?'#fef08a':'#c4fff0');
        if(!this.reduced&&boosting){
          const trailIso=this.iso(s.x-s.vx*.26,s.z-s.vz*.26);
          c.save();c.globalAlpha=.28;
          a.toy(trailIso.x,trailIso.y,.69,{time:t-45,run:true,turn:s.vx-s.vz,palette:this.profile.palette});
          c.restore();
        }
        // Magnetic Tractor Beam towards nearby target parts!
        if(s.phase==='active'){
          for(const item of this.plaza.items.active){
            if(item.collected)continue;
            const d=Math.hypot(item.x-s.x,item.z-s.z),isTarget=this.plaza.mission.some(m=>m.kind===item.kind);
            if(d<1.38){
              const ip=this.iso(item.x,item.z);
              c.save();c.globalAlpha=.65;
              a.line([[p.x,p.y-28],[ip.x,ip.y-18]],isTarget?'#00f5d4':'#ff2a6d',isTarget?4:2.5);
              c.restore();
            }
          }
        }
        // Only point the return arrow once working-memory collection is complete (ready === true)!
        if(this.plaza.ready&&s.phase==='active'){
          const ang=Math.atan2(captain.y-p.y,captain.x-p.x);
          c.save();c.translate(p.x+Math.cos(ang)*42,p.y-12+Math.sin(ang)*24);c.rotate(ang);
          a.poly([[12,0],[-6,-8],[-3,0],[-6,8]],'#ffbe0b','#0b132b',2.5);
          c.restore();
        }
        const eq=this.profile?.equipped??{};
        if(eq.body==='armor'||eq.body==='solar'){
          c.save();c.strokeStyle=eq.body==='solar'?'#ffbe0b':'#00f5d4';c.lineWidth=3;
          c.beginPath();c.ellipse(p.x,p.y,36,16,0,0,Math.PI*2);c.stroke();c.restore();
        }
        c.save();c.globalAlpha=s.flashMs&&Math.floor(t/80)%2?.5:1;a.toy(p.x,p.y,.72,{time:t,run:moving,turn:s.vx-s.vz,pitch:(s.vx+s.vz)*.05,squash:s.stunMs?Math.sin(s.stunMs/120)*.4:0,hurt:s.stunMs>0||s.phase==='retry',palette:this.profile.palette});c.restore();
      }
      else if(o.kind==='captain')this.robot(p.x,p.y);
      else if(o.kind){
        if(o.collected){
          // Visibly transformed workbench socket after pickup!
          a.ellipse(p.x,p.y+4,26,11,'#0b132b');
          a.ellipse(p.x,p.y+4,22,8,'#00f5d4');
          a.label('✓',p.x,p.y-12,18,'#00f5d4','#0b132b');
        }else{
          // Preserve memory challenge: all items share neutral pedestals, but approaching shows a nearby name tag so icons are never ambiguous!
          const dist=Math.hypot(o.x-s.x,o.z-s.z),near=s.phase==='active'&&dist<ageRules(this.profile).clueRadius;
          a.ellipse(p.x,p.y+5,22,9,'#0b132b');
          a.ellipse(p.x,p.y+4,18,7,'#3b6990');
          a.ellipse(p.x,p.y+2,12,4.5,'#4cc9f0');
          if(near)a.ellipse(p.x,p.y+2,29,11,'#fff3b055');
          this.good(o.kind,p.x,p.y-11-Math.sin(t/300+o.x)*4);
          a.star(p.x+21,p.y-42,4+Math.sin(t/200+o.z)*2,'#fff3b8');
          if(near){
            a.rect(p.x-58,p.y-72,116,26,'#0b132bf0',10,'#00f5d4');
            a.label(GOODS[o.kind].name,p.x,p.y-58,13,'#fff4c8','#0b132b');
          }
        }
      }
      else{
        ensureSprites();
        const leg=this.reduced?0:Math.sin(t/90+o.x)*4;
        a.ellipse(p.x,p.y+2,26,10,'#09182e66');
        if(!drawSpriteFit(c,'bat',p.x,p.y-20+leg*.5,62)){
          a.ellipse(p.x,p.y-20,24,18,'#0b132b');
          a.ellipse(p.x,p.y-20,20,14,'#2b1e4a');
          a.rect(p.x-15,p.y-25,30,10,'#0b132b',5,'#ff2a6d');
        }
      }
    }
    if(this.plaza.ready){
      const bobY=Math.sin(t/140)*4;
      a.rect(captain.x-66,captain.y+24+bobY,132,30,'#0b132bf5',10,'#ffbe0b');
      a.label('▲ 엔진 도킹!',captain.x,captain.y+39+bobY,15,'#fff3a8','#0b132b');
    }
    this.effects();
    // Render flying Cel-Shaded engine core modules arcing from the workbench straight into the Starlight Express engine dock!
    for(const f of this.flyingCargo){
      if(f.life<=0)continue;
      const prog=1-f.life/f.duration,fx=f.sx+(f.tx-f.sx)*prog,fy=f.sy+(f.ty-f.sy)*prog-Math.sin(prog*Math.PI)*130;
      a.line([[f.sx,f.sy],[fx,fy]],'#00f5d488',4);
      a.ellipse(fx,fy,22,22,'#fff4a866');
      a.poly([[fx,fy-16],[fx+16,fy],[fx,fy+16],[fx-16,fy]],'#00f5d4','#0b132b',3.5);
      a.star(fx,fy,11,'#ffbe0b');
    }
    this.header('작전 4 · 기차 엔진 조립',canHome);
    // Compact Floating Brawl Stars Objective Pill in Top-Center (leaves 88% of the screen open for the isometric plaza!)
    a.rect(134,26,376,60,'#0b132b',30);
    a.rect(137,29,370,54,'#1e293b',27,this.plaza.ready?'#ffbe0b':'#00f5d4');
    if(s.phase==='briefing'||s.remindMs>0){
      for(let i=0;i<2;i++){
        const m=this.plaza.mission[i],count=i?s.collectedB:s.collectedA;
        this.good(m.kind,210+i*150,62,.52);a.label(count+'/'+m.count,258+i*150,56,24,'#00f5d4','#0b132b');
      }
    }else{
      let slotIdx=0;
      this.plaza.mission.forEach((m,mi)=>{
        const got=mi?s.collectedB:s.collectedA;
        for(let n=0;n<m.count;n++){
          const sx=196+slotIdx*58,filled=n<got;
          a.rect(sx-22,34,44,44,filled?'#1d4ed8':'#0f172a',12,filled?'#00f5d4':'#475569');
          if(filled)this.good(m.kind,sx,62,.42);else a.label('?',sx,56,20,'#cbd5e1','#0b132b');
          slotIdx++;
        }
      });
      a.label(this.plaza.ready?'도킹!':`${collectedTotal}/${totalNeeded}`,442,56,22,this.plaza.ready?'#ffbe0b':'#00f5d4','#0b132b');
    }
    a.rect(602,162,66,56,'#0b132b',17);
    a.rect(605,165,60,50,'#1e3a8a',15,'#00f5d4');a.label('♪',635,191,28,'#ffffff','#0b132b');
    if(s.phase==='briefing'||s.remindMs>0){
      a.rect(64,246,592,216,'#0b132bf2',28,'#00f5d4');a.label('★ 기차 엔진에 조립할 스타 코어 도면!',360,282,25,'#ffbe0b','#0b132b');
      this.plaza.mission.forEach((m,i)=>{this.good(m.kind,220+i*270,346,.92);a.label(m.count+'개',280+i*270,338,28,'#00f5d4','#0b132b');a.label(GOODS[m.kind].name,225+i*270,388,20,'#d8edff','#0b132b');});
      a.text('가까이 다가가 이름표를 확인하고, 고장·과열 부품은 피해 수거!',360,432,18,'#c9c4e8');
    }
    if(s.phase==='retry'){a.rect(110,381,500,135,'#0b132bf2',28,'#ff2a6d');a.label('앗! 고장·과열 부품이야! 도면을 다시 확인하자!',360,435,24,'#ffe0ba','#0b132b');}
    if(s.phase==='success'){
      a.rect(64,344,592,319,'#0b132bf5',32,'#ffbe0b');a.label('★ 별빛 엔진 코어 장착 완료!',360,392,33,'#ffbe0b','#0b132b');
      a.label(this.plaza.inOrder?'★ 도면 순서 퍼펙트 기억! 터보 원자로 장착!':'로비의 별빛특급에 터보 원자로가 조립되었습니다!',360,432,19,'#00f5d4','#0b132b');
      train(a,375,542,.48,{time:t,cars:parts.harborCars,beacon:parts.beacon,coach:parts.coach,reactor:true,complete:parts.complete});
      a.label('+'+CONFIG.plaza.reward,360,612,44,'#ffbe0b','#0b132b');
    }
    if(['briefing','success'].includes(s.phase)){
      a.rect(125,1058,470,134,'#0b132b',36);
      a.rect(127,1046,466,130,s.phase==='success'?'#ffbe0b':'#00f5d4',35,'#0b132b');
      a.counter(s.phase==='success'?'다음 심부름':'출동!',360,1110,412,40,'#0b132b');
      this.syncOverlayPhase();
      if(this.overlayCursorActive){
        const [rx,ry,rw,rh,rr]=this.overlayTarget==='mission-speech'?[605,165,60,50,15]:[127,1046,466,130,35];
        c.strokeStyle='#fde047';
        a.rect(rx-5,ry-5,rw+10,rh+10,'transparent',rr+5,'#fde047',4.5);
        c.strokeStyle='#38bdf8';
        a.rect(rx-9,ry-9,rw+18,rh+18,'transparent',rr+8,'#38bdf8',2.2);
      }
    }else{
      if(!this.joystick){
        a.ellipse(360,1148,46,46,'#0b132b88');
        a.ellipse(360,1148,38,38,'#00f5d433');
        a.ellipse(360,1148,16,16,'#00f5d4');
        a.label(this.plaza.ready?'코코 역장님의 황금 도크로!':'드래그하여 이동',360,1214,20,'#eaf3ff','#0b132b');
      }
      const j=this.joystick;if(j){a.ellipse(j.x,j.y,CONFIG.plaza.joystickRadius,CONFIG.plaza.joystickRadius,'#0b132b88');a.ellipse(j.x,j.y,CONFIG.plaza.joystickRadius-4,CONFIG.plaza.joystickRadius-4,'#00f5d422');a.ellipse(j.knobX,j.knobY+4,38,38,'#0b132b');a.ellipse(j.knobX,j.knobY,33,33,'#00f5d4');a.ellipse(j.knobX-8,j.knobY-10,12,6,'#ffffff88');}
    }
  }
}
