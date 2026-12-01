import { Art } from './art.js';
import { CONFIG } from './config.js';
import { PhysicsWorld, CameraRig, CalloutPool } from './engine.js';
import { webglStage } from './webgl-stage.js';

// Unified Presentation Engine: hit-stop, 3D bouncing LEGO brick physics, camera rig, and arcade callouts.
export class Juice {
  constructor(canvas,profile){
    this.canvas=canvas;this.art=new Art(canvas.getContext('2d'));this.profile=profile;
    this.time=0;this.hold=0;this.hitStops=0;this.arrivals=0;this.mode='lobby';
    this.coins=Array.from({length:32},()=>({life:0}));
    this.rings=Array.from({length:12},()=>({life:0}));
    this.sparks=Array.from({length:96},()=>({life:0}));
    this.trails=Array.from({length:4},()=>({life:0}));
    this.physics=new PhysicsWorld(36);
    this.camera=new CameraRig();
    this.callouts=new CalloutPool(8);
    this.ci=0;this.ri=0;this.si=0;this.ti=0;this.trailMs=0;this.walletPulse=0;
    this.freeze=document.createElement('canvas');this.reduced=matchMedia('(prefers-reduced-motion: reduce)');
  }
  reset(mode){
    this.mode=mode;this.hold=0;
    for(const pool of [this.coins,this.rings,this.sparks,this.trails])for(const p of pool)p.life=0;
    this.physics.clear();this.camera.reset();this.callouts.clear();
  }
  stop(){this.hold=0;}
  get target(){return [566,55];}
  impact(e,x,y){
    const eq=this.profile?.equipped??{};
    const big=e.type==='explode'&&e.boss||['brake-win','sentence','mission-win','wave-clear'].includes(e.type);
    if(big&&!this.reduced.matches){
      this.freeze.width=this.canvas.width;this.freeze.height=this.canvas.height;
      this.freeze.getContext('2d').drawImage(this.canvas,0,0);
      this.hold=CONFIG.polish.hitStopMs;this.hitStops++;
    }
    const fxX=this.mode==='runner'?Math.max(330,x):x;
    const reward=e.coins??(e.type==='word'?CONFIG.runner.wordCoins:e.type==='sentence'?CONFIG.runner.sentenceCoins:e.type==='jump'&&!e.auto&&this.mode==='stairs'?1+(e.bonus??0):e.type==='pickup'&&this.mode==='runner'?1:e.type==='smash'?3:0);
    if(reward>0)for(let i=0;i<Math.min(reward,this.reduced.matches?1:7);i++){
      const duration=580+i*45;
      Object.assign(this.coins[this.ci++%this.coins.length],{x:fxX,y,life:duration,duration,bend:(i-3)*30});
    }
    // Equipped Part Perk: Cat Rhythm Sensor / Jet Booster / Wings emit themed jump sparkles!
    if(!this.reduced.matches&&e.type==='jump'&&(eq.head==='cat'||eq.back==='jet'||eq.back==='wings'||eq.head==='crown')){
      const jCol=eq.head==='cat'?'#ff4d8d':eq.back==='jet'?'#ff9f1c':eq.head==='crown'?'#ffbe0b':'#00f5d4';
      for(let i=0;i<6;i++){
        const ang=Math.PI*.15+i*.48;
        Object.assign(this.sparks[this.si++%this.sparks.length],{x:fxX+(i-2.5)*12,y:y+18,life:420,duration:420,vx:Math.cos(ang)*(i%2?75:-75),vy:45+Math.sin(ang)*55,size:5.5,color:jCol});
      }
    }
    if(big||['word','merge-pop','brick-break','power-up','supply-pickup','shield-block','pickup','land','gate-win','smash','explode','armor-break','hit'].includes(e.type)){
      const ringCol=eq.head==='visor'?'#c084fc':eq.body==='solar'||eq.head==='crown'?'#ffbe0b':eq.body==='armor'?'#38bdf8':'#fff6c1';
      if(e.type!=='hit'||big){
        Object.assign(this.rings[this.ri++%this.rings.length],{x:fxX,y,life:big?600:360,duration:big?600:360,big,color:ringCol});
      }
      const baseSparks=this.reduced.matches?2:big?28:e.type==='hit'?4:10;
      const sparkCount=eq.head==='visor'&&!this.reduced.matches?Math.ceil(baseSparks*1.5):baseSparks;
      const perkCol=eq.head==='visor'?'#e879f9':eq.head==='cat'?'#ff70a6':eq.body==='solar'||eq.head==='crown'?'#ffbe0b':eq.body==='mint'?'#06d6a0':null;
      for(let i=0;i<sparkCount;i++){
        const angle=i*2.399;
        Object.assign(this.sparks[this.si++%this.sparks.length],{x:fxX,y,life:big?850:450,duration:big?850:450,vx:Math.cos(angle)*(big?220:115),vy:Math.sin(angle)*(big?190:95)-80,size:big?7:eq.head==='visor'?5.2:4,color:i%2===0&&perkCol?perkCol:null});
      }
      // Spawn physical bouncing crystals & star shards with floor collision!
      if(!this.reduced.matches&&['word','merge-pop','brick-break','wave-clear','power-up','sentence','smash','explode','armor-break','brake-win','mission-win','gate-win'].includes(e.type)){
        const floorY=this.mode==='runner'?868:this.mode==='battle'?Math.min(1040,y+125):Math.min(1020,y+95);
        this.physics.burst({x:fxX,y,floorY,count:big?12:6});
        this.camera.impulse({trauma:big?.55:.28,zoom:big?.045:.02});
      }
      // Spawn floating arcade callout banner!
      if(!this.reduced.matches&&e.callout!==false){
        const callout=Array.isArray(e.callout)?e.callout
          :e.type==='smash'&&e.stomp?['밟기 점프!','#7effe8']
          :e.type==='smash'?['격파!','#ffe875']
          :e.type==='armor-break'?['장갑 파괴!','#ff9e75']
          :e.type==='word'?['부스터 장착!','#8effe8']
          :e.type==='sentence'?['★ 황금 질주! ★','#ffe875']
          :e.type==='brake-win'?['★ 로켓 부스터!','#7effe8']
          :e.type==='mission-win'?['★ 코어 점화!','#ffe875']
          :e.type==='explode'&&e.boss?['★ 보스 격파! ★','#ffe875']
          :e.type==='gate-win'?['부대 합류!','#9effd8']:null;
        if(callout){
          // Prevent overlapping callout banners when multiple events fire on the same or consecutive frames
          for(const item of this.callouts.items){
            if(item.life>0)item.life=0;
          }
          const cx=this.mode==='runner'?360:x,cy=this.mode==='runner'?364:y-48;
          this.callouts.spawn(callout[0],cx,cy,callout[1]);
        }
      }
    }
  }
  update(ms){
    this.time+=ms;this.walletPulse=Math.max(0,this.walletPulse-ms);
    this.camera.step(ms);
    if(this.hold>0){this.hold=Math.max(0,this.hold-ms);return;}
    for(const p of this.coins){if(p.life>0&&p.life<=ms){this.walletPulse=180;this.arrivals++;}p.life=Math.max(0,p.life-ms);}
    for(const p of this.rings)p.life=Math.max(0,p.life-ms);
    for(const p of this.trails)p.life=Math.max(0,p.life-ms);
    for(const p of this.sparks){if(p.life<=0)continue;p.life=Math.max(0,p.life-ms);p.x+=p.vx*ms/1000;p.y+=p.vy*ms/1000;p.vy+=130*ms/1000;}
    this.physics.step(ms);
    this.callouts.step(ms);
  }
  trail(ms,x,y,scale,moving){
    const eq=this.profile?.equipped??{},mintBoost=eq.body==='mint',interval=mintBoost?36:65;
    this.trailMs+=ms;if(!moving||this.reduced.matches||this.trailMs<interval)return;this.trailMs=0;
    const p=this.trails[this.ti++%4];Object.assign(p,{x,y,scale,life:mintBoost?260:210,mint:mintBoost});
    if(eq.back==='cape'||eq.back==='wings'||mintBoost){
      const col=mintBoost?'#06d6a0':eq.back==='cape'?'#c084fc':'#fff3b0';
      Object.assign(this.sparks[this.si++%this.sparks.length],{x:x+(Math.random()-.5)*24,y:y-36,life:320,duration:320,vx:(Math.random()-.5)*40,vy:-25,size:4.5,color:col});
    }
    if(typeof OffscreenCanvas==='function'){
      if(!p.sprite){p.sprite=new OffscreenCanvas(460,460);p.art=new Art(p.sprite.getContext('2d'));}
      const c=p.art.c;c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,230,230);
      p.art.toy(115,215,1,{palette:this.profile.palette,run:true,time:this.time});
    }
  }
  frozen(){if(!this.hold)return false;this.art.c.drawImage(this.freeze,0,0,720,1280);return true;}
  render(){
    if(!['stairs','battle','runner','plaza','merge','breaker','shooter','survivor'].includes(this.mode))return;
    const a=this.art,c=a.c,[tx,ty]=this.target,eq=this.profile?.equipped??{};
    c.save();c.beginPath();c.rect(0,132,720,1148);c.rect(tx-28,ty-28,56,56);c.clip();
    for(const p of this.trails){if(p.life<=0)continue;c.save();c.globalAlpha=(p.mint?.22:.11)*p.life/(p.mint?260:210);if(p.sprite)c.drawImage(p.sprite,p.x-115*p.scale,p.y-215*p.scale,230*p.scale,230*p.scale);else a.toy(p.x,p.y,p.scale,{palette:this.profile.palette,run:true,time:this.time-90});c.restore();}
    for(const p of this.rings){if(p.life<=0)continue;const t=1-p.life/p.duration,r=15+t*(p.big?165:65);c.globalAlpha=(1-t)*.72;c.strokeStyle=p.color??'#fff6c1';c.lineWidth=(p.big?8:4)*(1-t)+1;c.beginPath();c.ellipse(p.x,p.y,r,r*.52,0,0,Math.PI*2);c.stroke();}
    // Render 2D Cel-Shaded Bouncing Energy Crystals & Star Shards on the floor plane with ground shadows
    const crystalCol=eq.body==='solar'?'#ffbe0b':eq.head==='visor'?'#c084fc':'#00f5d4';
    for(const b of this.physics.bodies){
      if(b.life<=0)continue;
      c.save();c.globalAlpha=Math.min(1,b.life/180);
      const heightAboveFloor=Math.max(0,b.floorY-b.y),shadowScale=Math.max(.35,1-heightAboveFloor/260);
      a.ellipse(b.x,b.floorY+3,b.w*.5*shadowScale,4.5*shadowScale,'#07152b55');
      c.translate(b.x,b.y);c.rotate(b.angle);
      if(b.kind==='stud'){
        a.star(0,0,b.w*.68,'#0b132b');
        a.star(0,0,b.w*.52,'#ffbe0b');
      }else{
        const rw=b.w*.75,rh=b.h*.65;
        a.poly([[0,-rh],[rw,0],[0,rh],[-rw,0]],crystalCol,'#0b132b',3);
        a.ellipse(0,0,rw*.35,rh*.35,'#ffffff');
      }
      c.restore();
    }
    for(const p of this.sparks){if(p.life<=0)continue;c.globalAlpha=Math.min(1,p.life/180);a.star(p.x,p.y,p.size*(.7+.3*Math.sin(this.time/70)),p.color??(p.size>4?'#fff2ad':'#bdfde9'));}
    for(const p of this.coins){if(p.life<=0)continue;const raw=1-p.life/p.duration,t=raw*raw*(3-2*raw),u=1-t,cx=p.x+(tx-p.x)*.25+p.bend,cy=Math.max(90,p.y-240);const x=u*u*p.x+2*u*t*cx+t*t*tx,y=u*u*p.y+2*u*t*cy+t*t*ty;c.globalAlpha=Math.min(1,p.life/65);a.coin(x,y,.38+Math.sin(raw*Math.PI)*.14);}
    // Render floating Arcade Callout Banners with spring scale-in
    for(const banner of this.callouts.items){
      if(banner.life<=0)continue;
      const age=1-banner.life/banner.duration;
      const scale=age<.18?0.6+Math.sin(age/.18*Math.PI*.65)*.62:1;
      c.save();c.globalAlpha=Math.min(1,banner.life/200);
      c.translate(banner.x,banner.y);c.scale(scale,scale);
      a.label(banner.text,0,0,26,banner.color,'#0d203b');
      c.restore();
    }
    if(this.walletPulse){c.globalAlpha=this.walletPulse/180*.65;c.strokeStyle='#fff1a3';c.lineWidth=3;c.beginPath();c.ellipse(tx,ty,36+(1-this.walletPulse/180)*22,24,0,0,Math.PI*2);c.stroke();}
    c.restore();
  }
  snapshot(){
    return{
      hold:this.hold,hitStops:this.hitStops,arrivals:this.arrivals,
      coins:this.coins.filter(p=>p.life>0).length,
      sparks:this.sparks.filter(p=>p.life>0).length,
      trails:this.trails.filter(p=>p.life>0).length,
      bricks:this.physics.activeCount,
      callouts:this.callouts.activeCount,
    };
  }
}
