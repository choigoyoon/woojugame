import { Art } from './art.js';
import { train, wagon, picoToy, trainParts } from './harbor-art.js';

export const CARTRIDGES = Object.freeze([
  // Top 2 Rows: Pure-Fun Addictive Arcade Hits ("재미를 먼저!" — Physics Merge, Multi-Ball Breaker, Space Shooter, 360° Survivor)
  { id:'merge', title:'행성 팡팡 머지', sub:'같은 행성 합체 폭발!', tag:'퍼즐 · 물리 합체', x:34, y:244, w:312, h:212, colors:['#ff4d8d','#7c3aed'], accent:'#ffd6e7', badge:'🔥 인기' },
  { id:'breaker', title:'멀티볼 벽돌깨기', sub:'×3 멀티볼 대폭발!', tag:'액션 · 핀볼 브레이커', x:374, y:244, w:312, h:212, colors:['#00bbf9','#1d4ed8'], accent:'#bae6fd', badge:'⚡ 추천' },
  { id:'shooter', title:'은하 제트 슈팅', sub:'5단 레이저 & 모선 격파', tag:'슈팅 · 1945 탄막', x:34, y:468, w:312, h:212, colors:['#ff9f1c','#e11d48'], accent:'#fff3b0', badge:'🚀 신작' },
  { id:'survivor', title:'스타 서바이벌', sub:'회전 칼날 & 번개 몰이사냥', tag:'서바이벌 · 360° 액션', x:374, y:468, w:312, h:212, colors:['#06d6a0','#0f766e'], accent:'#b8fff3', badge:'💥 꿀잼' },
  // Rows 3–4: Starlight Express Rescue Campaign
  { id:'battle', title:'다리 배틀 런', sub:'대왕오징어 크라켄 보스전', tag:'구출 1 · 부대 배틀', x:34, y:692, w:312, h:212, colors:['#fb5607','#b91c1c'], accent:'#fff1a0' },
  { id:'stairs', title:'블록 계단 점프', sub:'스피드 리듬 클라이밍', tag:'구출 2 · 무한 계단', x:374, y:692, w:312, h:212, colors:['#38bdf8','#0369a1'], accent:'#b8ffe5' },
  { id:'runner', title:'슈퍼 블록 런', sub:'3단 부스터 황금 질주', tag:'구출 3 · 터보 러너', x:34, y:916, w:312, h:212, colors:['#84cc16','#15803d'], accent:'#e6ffad' },
  { id:'plaza', title:'우주 광장 도킹', sub:'스타 코어 수송 작전', tag:'구출 4 · 광장 액션', x:374, y:916, w:312, h:212, colors:['#a855f7','#581c87'], accent:'#f5d4ff' },
]);

export class Lobby {
  constructor(ctx,profile) { this.art=new Art(ctx);this.profile=profile;this.time=0;this.pressed='';this.pressMs=0;this.motion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null; }
  update(ms) { this.time+=ms;this.pressMs=Math.max(0,this.pressMs-ms); }
  tap(id) { this.pressed=id;this.pressMs=450; }
  background() {
    const a=this.art,c=a.c;
    a.cached('arcade-room-8',[0,0,720,1280],()=>{
      const c=a.c;
      c.fillStyle=a.gradient(0,0,720,1280,['#0b132b','#1e1b4b','#0f172a']);c.fillRect(0,0,720,1280);
      const light=c.createRadialGradient(360,340,20,360,460,680);light.addColorStop(0,'#38bdf826');light.addColorStop(1,'#516b9800');c.fillStyle=light;c.fillRect(0,0,720,1280);
      a.ellipse(638,108,82,82,'#7c3aed24');a.ellipse(638,108,60,60,'#1e3a8a');
      for(let row=0;row<11;row++){
        const y=240+row*98;a.line([[0,y],[720,y]],'#a4c2d90b',2);
      }
      a.poly([[0,1140],[720,1140],[720,1280],[0,1280]],'#091124');
      a.line([[0,1142],[720,1142]],'#38bdf833',2);
    });
    const t=this.motion?.matches?0:this.time;
    for(let i=0;i<18;i++){
      const x=(i*173+17)%720,y=(i*229+35)%1140;
      c.globalAlpha=.2+Math.sin(t/1600+i)*.1;a.star(x,y,2+i%3,'#c7e9ff');
    }c.globalAlpha=1;
  }
  cabinet(card) {
    const a=this.art,{x,y,w,h,accent,colors}=card;
    a.cached('cabinet8-'+card.id,[x-6,y-4,w+16,h+18],()=>{
      a.ellipse(x+w/2+3,y+h+8,w*.45,10,'#040e2266');
      a.rect(x-3,y-2,w+6,h+8,'#0b132b',26);
      a.rect(x,y,w,h,a.gradient(x,y,x+w,y+h,[colors[0],colors[1]]),23,'#0b132b');
      a.rect(x+12,y+34,w-24,108,'#0b132b',16);
      const sky=card.id==='merge'?['#1e1b4b','#4c1d95']:card.id==='breaker'?['#0f172a','#1d4ed8']:card.id==='shooter'?['#090d1f','#311068']:card.id==='survivor'?['#0f172a','#134e4a']:card.id==='battle'?['#efaa9c','#ffd69d']:card.id==='runner'?['#81d5e0','#d4f1c6']:card.id==='plaza'?['#8d9bdf','#ddbcdf']:['#32558f','#619cc7'];
      a.rect(x+16,y+38,w-32,100,a.gradient(x,y+38,x,y+138,sky),13,'#0b132b');
      a.rect(x+10,y+148,w-20,56,'#0b132b',14,accent);
    });
  }
  mini(mode,x,y) {
    const a=this.art,c=a.c,t=this.motion?.matches?0:this.time;
    c.save();c.translate(x,y);
    if(mode==='merge'){
      a.rect(-72,-38,144,82,'#1e293b99',12,'#38bdf8');
      for(const [ox,oy,r,col]of[[-36,20,18,'#00bbf9'],[4,22,22,'#ffbe0b'],[42,24,16,'#ff70a6'],[-14,-4,15,'#06d6a0'],[22,-10,17,'#f77f00']]){
        a.ellipse(ox,oy,r+2.5,r+2.5,'#0b132b');a.ellipse(ox,oy,r,r,col);
        a.ellipse(ox-4,oy-2,2.5,3,'#0b132b');a.ellipse(ox+4,oy-2,2.5,3,'#0b132b');
      }
      a.star(4,-26,11,'#fff3b0');
    }else if(mode==='breaker'){
      for(let r=0;r<2;r++)for(let col=-2;col<=2;col++){
        a.rect(col*38-16,-38+r*18,32,13,['#ff2a6d','#ffbe0b','#06d6a0','#00bbf9'][(r+col+4)%4],4,'#0b132b');
      }
      a.rect(-38,28,76,12,'#00f5d4',6,'#0b132b');
      for(const [bx,by]of[[-24,4],[8,-8],[32,10]]){
        a.ellipse(bx,by,7,7,'#0b132b');a.ellipse(bx,by,5,5,'#fff3b0');
      }
    }else if(mode==='shooter'){
      a.ellipse(36,-22,34,15,'#0b132b');a.ellipse(36,-22,30,12,'#e11d48');
      a.ellipse(36,-30,18,11,'#38bdf8');
      for(const lx of[-42,-28])a.rect(lx,-28,5,22,'#00f5d4',2);
      a.poly([[-35,2], [-10,32], [-35,24], [-60,32]],'#2563eb','#0b132b',3);
      a.star(6,-10,10,'#ffbe0b');
    }else if(mode==='survivor'){
      c.strokeStyle='#00f5d466';c.lineWidth=2;c.beginPath();c.arc(0,4,36,0,Math.PI*2);c.stroke();
      for(let i=0;i<3;i++){
        const ang=t/260+i*2.09;
        a.star(Math.cos(ang)*36,4+Math.sin(ang)*36,10,'#ffbe0b');
      }
      for(const [mx,my,col]of[[-72,-16,'#a855f7'],[74,-12,'#ff2a6d'],[68,24,'#ff9f1c'],[-68,22,'#a855f7']]){
        a.ellipse(mx,my,13,12,'#0b132b');a.ellipse(mx,my,10,9,col);
      }
      a.toy(0,26,.34,{time:t,run:true,palette:this.profile.palette});
    }else if(mode==='stairs'){
      for(let i=0;i<3;i++){
        const sx=-52+i*48,sy=26-i*20;
        a.poly([[sx-28,sy],[sx,sy-11],[sx+28,sy],[sx,sy+11]],i===0?'#ffe66d':'#90e0ef','#0b132b',2.5);
      }
      a.toy(-36,24,.36,{time:t,run:false,jump:.3,palette:this.profile.palette});
    }else if(mode==='battle'){
      a.poly([[-88,48],[-32,-46],[32,-46],[88,48]],'#94a3b8','#0b132b',2);
      a.poly([[0,-46],[42,-24],[24,-12],[-24,-12],[-42,-24]],'#fb7185','#0b132b',2.5);
      a.poly([[0,-44],[20,-28],[24,-8],[-24,-8],[-20,-28]],'#e11d48','#0b132b',2.5);
      a.ellipse(-10,-16,5,4,'#ffbe0b');a.ellipse(10,-16,5,4,'#ffbe0b');
      for(const [px,py]of[[-18,44],[18,44],[0,32]])a.toy(px,py,.26,{time:t,run:true,back:true,palette:this.profile.palette});
    }else if(mode==='runner'){
      a.rect(-110,24,220,16,'#00f5d4',4,'#0b132b');
      wagon(a,54,24,.36,t,true);
      a.toy(-48,26,.36,{time:t,run:true,jump:.2,palette:this.profile.palette});
    }else{
      a.poly([[-84,8],[0,-32],[84,8],[0,46]],'#38bdf8','#0b132b',2.5);
      picoToy(a,42,-16,.38,t);
      a.toy(-12,32,.38,{time:t,palette:this.profile.palette});
    }
    c.restore();
  }
  render(profileView=false) {
    if(profileView){this.profileView();return;}
    this.background();const a=this.art,c=a.c,t=this.motion?.matches?0:this.time;
    const parts=trainParts(this.profile.data);
    // Compact Vibrant Header (y: 24..98)
    a.label('우주 스타',34,44,36,'#00f5d4','#0b132b','left');
    a.label('특급 오락실',34,84,38,'#ffbe0b','#0b132b','left');
    a.rect(252,58,184,34,'#1e3a8a',17,'#00f5d4');
    a.label('8종 종합 오락실',344,75,15,'#ffffff','#0b132b');
    a.rect(456,28,230,68,'#0b132b',28);
    a.rect(459,31,224,62,'#162d54',25,'#ffbe0b');
    a.coin(494,62,.68);
    a.counter(this.profile.coins,530,63,134,26,'#ffbe0b','left');

    // Compact Avatar + Starlight Express Dock + Shop Shelf (y: 110..230)
    a.rect(34,110,652,118,'#0b132b',28);
    a.rect(37,113,646,112,a.gradient(37,113,683,225,['#1e3a8a','#0f172a']),26,'#4cc9f0');
    a.ellipse(98,214,48,10,'#00f5d4');
    a.toy(98,208,.56,{time:t,palette:this.profile.palette});
    a.label('나만의 아스트로봇',166,144,18,'#ffffff','#0b132b','left');
    a.counter(`기차 조립 ${parts.doneCount}/4 · 전 게임 코인 통합`,166,172,208,13.5,'#bae6fd','left');
    parts.ops.forEach((op,i)=>{
      const ox=178+i*42;
      a.ellipse(ox,202,14,11,op.done?'#ffbe0b':'#1e293b');
      a.text(op.short,ox,202,10.5,op.done?'#0b132b':'#94a3b8');
    });
    // Train Dock Bay (388..536)
    a.rect(388,124,148,90,'#0b132b',18,'#00f5d4');
    c.save();c.beginPath();c.roundRect(390,126,144,86,16);c.clip();
    train(a,472,200,.24,{time:t,cars:Math.max(1,parts.harborCars),beacon:parts.beacon,coach:parts.coach,reactor:parts.reactor,complete:parts.complete});
    c.restore();
    // Shop Button (548..668)
    a.rect(548,124,120,90,'#1d4ed8',20,'#ffbe0b');
    a.bag(608,156,.78);
    a.label('꾸미기',608,195,18,'#fff1c7','#0b132b');

    // 8-Cartridge 2x4 Mega Arcade Grid!
    for(const card of CARTRIDGES){
      const {x,y,w,h}=card;
      this.cabinet(card);
      a.label(card.tag,x+18,y+20,14,'#fff8d6','#0b132b','left');
      if(card.badge){
        a.rect(x+w-88,y+7,74,24,'#ffbe0b',10,'#0b132b');
        a.label(card.badge,x+w-51,y+19,12.5,'#ffffff','#0b132b');
      }
      c.save();c.beginPath();c.roundRect(x+16,y+38,w-32,100,13);c.clip();
      this.mini(card.id,x+w/2,y+88);
      c.restore();
      a.label(card.title,x+22,y+167,20,'#ffffff','#0b132b','left');
      a.counter(card.sub,x+22,y+190,182,12.5,'#00f5d4','left');
      const pressed=this.pressed===card.id&&this.pressMs>0;
      const dy=pressed?3:0;
      a.rect(x+w-96,y+158+dy,76,36,'#ffbe0b',12,'#0b132b');
      a.label('시작 ▶',x+w-58,y+176+dy,15,'#ffffff','#0b132b');
    }

    // Bottom Bar (y: 1146..1212)
    a.text('8가지 장르를 마음껏 즐기고 모은 코인으로 캐릭터를 진화시켜요!',34,1178,16,'#bae6fd','left',490);
    a.rect(536,1144,150,64,'#0b132b',20);
    a.rect(538,1146,146,60,'#1e3a8a',18,'#4cc9f0');
    a.label('보호자',611,1176,21,'#ffffff','#0b132b');
  }
  profileView(){
    this.background();const a=this.art;
    a.home(true);a.text('내 캐릭터',360,66,33,'#fff0c7');
    a.toy(350,530,2,{time:this.time,palette:this.profile.palette});
    a.rect(70,637,580,102,'#17284e',26,'#96abe657');a.coin(120,687,1.2);a.text(this.profile.coins,365,689,49,'#ffe89b');
  }
}
