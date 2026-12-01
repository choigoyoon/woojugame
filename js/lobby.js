import { Art } from './art.js';
import { train, wagon, picoToy, trainParts } from './harbor-art.js';

export const CARTRIDGES = Object.freeze([
  // Top 2 Rows: Pure-Fun Addictive Arcade Hits ("재미를 먼저!")
  { id:'merge', title:'행성 팡팡 머지', sub:'같은 행성 합체 대폭발!', tag:'물리 합체 퍼즐', x:34, y:244, w:312, h:208, lip:'#be185d', subCol:'#db2777', badge:'★ 인기', badgeCol:'#ff2a6d' },
  { id:'breaker', title:'멀티볼 벽돌깨기', sub:'×3 멀티볼 핀볼 액션!', tag:'핀볼 브레이커', x:374, y:244, w:312, h:208, lip:'#1d4ed8', subCol:'#0284c7', badge:'★ 추천', badgeCol:'#f59e0b' },
  { id:'shooter', title:'은하 제트 슈팅', sub:'5단 레이저 & 모선 격파', tag:'1945 탄막 슈팅', x:34, y:468, w:312, h:208, lip:'#6d28d9', subCol:'#7c3aed', badge:'★ 신작', badgeCol:'#ef4444' },
  { id:'survivor', title:'스타 서바이벌', sub:'회전 톱날 & 번개 몰이사냥', tag:'360° 서바이벌', x:374, y:468, w:312, h:208, lip:'#047857', subCol:'#059669', badge:'★ 꿀잼', badgeCol:'#10b981' },
  // Rows 3–4: Starlight Express Sky-Harbor Rescue
  { id:'battle', title:'다리 배틀 런', sub:'대왕오징어 크라켄 보스전', tag:'부대 슈팅 배틀', x:34, y:692, w:312, h:208, lip:'#c2410c', subCol:'#ea580c' },
  { id:'stairs', title:'블록 계단 점프', sub:'스피드 리듬 클라이밍', tag:'무한 계단 액션', x:374, y:692, w:312, h:208, lip:'#0369a1', subCol:'#0284c7' },
  { id:'runner', title:'슈퍼 블록 런', sub:'3단 부스터 황금 질주', tag:'하버 터보 러너', x:34, y:916, w:312, h:208, lip:'#15803d', subCol:'#16a34a' },
  { id:'plaza', title:'우주 광장 도킹', sub:'스타 코어 수송 작전', tag:'쿼터뷰 광장 액션', x:374, y:916, w:312, h:208, lip:'#7e22ce', subCol:'#9333ea' },
]);

export class Lobby {
  constructor(ctx,profile) {
    this.art=new Art(ctx);this.profile=profile;this.time=0;this.pressed='';this.pressMs=0;
    this.motion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  }
  update(ms) { this.time+=ms;this.pressMs=Math.max(0,this.pressMs-ms); }
  tap(id) { this.pressed=id;this.pressMs=450; }

  background() {
    const a=this.art,c=a.c;
    a.cached('sky-harbor-lobby-v2',[0,0,720,1280],()=>{
      const c=a.c;
      // Bright, joyful Sky-Harbor daytime-to-cobalt arcade backdrop!
      c.fillStyle=a.gradient(0,0,0,1280,['#1d4ed8','#0284c7','#38bdf8','#bae6fd']);
      c.fillRect(0,0,720,1280);
      // Warm Golden Harbor Sun & Soft Fluffy Clouds
      a.ellipse(626,108,74,74,'#fef08a44');
      a.ellipse(626,108,48,48,'#fde047');
      for(const [cx,cy,s]of[[112,138,1],[560,186,.85],[92,650,.9],[648,620,.85]]){
        a.ellipse(cx,cy,62*s,22*s,'#ffffff55');
        a.ellipse(cx-24*s,cy+4,38*s,18*s,'#ffffff66');
        a.ellipse(cx+26*s,cy+5,36*s,16*s,'#ffffff66');
      }
      // Distant Sky-Harbor Silhouette Hills & Wooden Boardwalk Footer
      a.poly([[0,1134],[140,1096],[310,1134]],'#0284c755');
      a.poly([[420,1134],[590,1088],[720,1134]],'#0284c755');
      a.rect(0,1132,720,150,'#0f172a');
      a.rect(0,1132,720,8,'#ffbe0b');
      a.line([[0,1132],[720,1132]],'#0b132b',4);
    });
    const t=this.motion?.matches?0:this.time;
    for(let i=0;i<12;i++){
      const x=(i*173+31)%700,y=18+(i*67)%210;
      c.globalAlpha=.35+Math.sin(t/900+i)*.2;
      a.star(x,y,3+(i%3),'#ffffff');
    }
    c.globalAlpha=1;
  }

  cabinet(card,dy=0) {
    const a=this.art,c=a.c,{x,y,w,h,lip}=card;
    const cy=y+dy;
    // Tactile 3D Toy Cartridge: Drop shadow + thick 3D colored lip + crisp white nameplate!
    a.ellipse(x+w/2,y+h+10,w*.46,9,'#091e3a44');
    if(!dy){
      a.rect(x-3,y+6,w+6,h+4,'#0b132b',26);
      a.rect(x,y+6,w,h,lip,24,'#0b132b');
    }
    a.rect(x-3,cy-3,w+6,h+6,'#0b132b',26);
    a.rect(x,cy,w,h,a.gradient(x,cy,x,cy+h,['#ffffff','#fff8eb']),23,'#0b132b');

    // Full-Bleed Scene Artwork Viewport (Upper 142px of card)
    c.save();
    c.beginPath();
    c.roundRect(x+5,cy+5,w-10,138,[19,19,10,10]);
    c.clip();
    const sky =
      card.id==='merge' ? ['#fde68a','#fbcfe8','#ddd6fe'] :
      card.id==='breaker' ? ['#1e3a8a','#0284c7','#38bdf8'] :
      card.id==='shooter' ? ['#1e1b4b','#6d28d9','#db2777'] :
      card.id==='survivor' ? ['#34d399','#10b981','#059669'] :
      card.id==='battle' ? ['#38bdf8','#bae6fd','#fed7aa'] :
      card.id==='stairs' ? ['#0284c7','#7dd3fc','#e0f2fe'] :
      card.id==='runner' ? ['#38bdf8','#a7f3d0','#fef3c7'] :
      ['#6366f1','#a5b4fc','#fae8ff'];
    c.fillStyle=a.gradient(x,cy+5,x,cy+143,sky);
    c.fillRect(x+5,cy+5,w-10,138);
    this.mini(card.id,x+w/2,cy+78);
    c.restore();

    // Crisp Ink Frame around Artwork Window
    c.strokeStyle='#0b132b';c.lineWidth=3;
    c.beginPath();c.roundRect(x+5,cy+5,w-10,138,[19,19,10,10]);c.stroke();
  }

  mini(mode,x,y) {
    const a=this.art,c=a.c,t=this.motion?.matches?0:this.time;
    c.save();c.translate(x,y);
    if(mode==='merge'){
      // Cozy Glass Jar Rim + Cute Detailed Planets (Ringed Saturn, Blue Earth, Honey Moon, Candy Star)
      a.rect(-104,-46,208,108,'#ffffff66',18,'#0b132b');
      // Blue Earth with green continent
      a.ellipse(-44,20,27,27,'#0b132b');a.ellipse(-44,20,24,24,'#00bbf9');
      a.ellipse(-36,24,10,8,'#06d6a0');a.ellipse(-52,12,7,5,'#ffffffaa');
      a.ellipse(-50,18,3,3.5,'#0b132b');a.ellipse(-38,18,3,3.5,'#0b132b');
      // Ringed Orange Saturn in center-right
      c.save();c.translate(28,16);c.rotate(-0.22);
      a.ellipse(0,0,40,12,'#0b132b');a.ellipse(0,0,36,9,'#fde047');
      c.restore();
      a.ellipse(28,16,28,28,'#0b132b');a.ellipse(28,16,25,25,'#f97316');
      a.ellipse(20,8,9,5,'#fed7aa');
      a.ellipse(21,15,3.2,4,'#0b132b');a.ellipse(35,15,3.2,4,'#0b132b');
      c.save();c.translate(28,16);c.rotate(-0.22);
      c.strokeStyle='#0b132b';c.lineWidth=6;c.beginPath();c.ellipse(0,0,37,9.5,0,0.1,Math.PI-0.1);c.stroke();
      c.strokeStyle='#fde047';c.lineWidth=3.5;c.beginPath();c.ellipse(0,0,37,9.5,0,0.1,Math.PI-0.1);c.stroke();
      c.restore();
      // Honey Moon & Pink Candy on top + Merge Burst Star
      a.ellipse(-10,-16,19,19,'#0b132b');a.ellipse(-10,-16,16,16,'#ffd166');
      a.ellipse(-15,-17,2.5,3,'#0b132b');a.ellipse(-5,-17,2.5,3,'#0b132b');
      a.ellipse(-74,26,17,17,'#0b132b');a.ellipse(-74,26,14,14,'#ff4d8d');
      a.star(2,-40,14,'#0b132b');a.star(2,-40,10,'#ffbe0b');
    }else if(mode==='breaker'){
      // Pinball Side Rails + 3D Lego Gem Bricks + Mecha Bumper + Blazing Comet Balls!
      a.rect(-142,-68,14,136,'#ffbe0b',6,'#0b132b');
      a.rect(128,-68,14,136,'#ffbe0b',6,'#0b132b');
      const cols=['#ff2a6d','#ffbe0b','#06d6a0','#a855f7'];
      for(let r=0;r<2;r++)for(let col=-2;col<=1;col++){
        const bx=col*52+6,by=-46+r*22,fill=cols[(r*2+col+4)%4];
        a.rect(bx-23,by-9,46,18,'#0b132b',6);
        a.rect(bx-21,by-7,42,14,fill,5);
        a.rect(bx-16,by-5,32,4,'#ffffff66',2);
      }
      // Mecha Hover Paddle
      a.rect(-48,34,96,18,'#0b132b',9);
      a.rect(-45,36,90,14,'#00f5d4',7,'#ffffff');
      a.ellipse(-44,43,9,9,'#ff2a6d');a.ellipse(44,43,9,9,'#ff2a6d');
      // 3 Comet Balls
      for(const [bx,by,vx,vy]of[[-34,4,10,14],[8,-8,-8,14],[46,10,-12,12]]){
        a.ellipse(bx+vx,by+vy,5,5,'#00f5d488');
        a.ellipse(bx,by,9.5,9.5,'#0b132b');a.ellipse(bx,by,7,7,'#fff3b0');
      }
      a.star(8,-18,12,'#ffbe0b');
    }else if(mode==='shooter'){
      // Distant Ringed Planet + Armored Mecha UFO + Sleek White-Blue Chibi Starfighter!
      a.ellipse(-96,-34,20,20,'#f472b666');
      // Armored UFO Boss top-right
      a.ellipse(54,-32,26,18,'#0b132b');a.ellipse(54,-32,22,14,'#38bdf8');
      a.ellipse(54,-18,48,18,'#0b132b');a.ellipse(54,-18,44,14,'#ef4444');
      for(const lx of[-26,0,26])a.ellipse(54+lx,-18,4.5,4.5,'#fde047');
      // 5-Way Cyan Plasma Lasers
      for(const [lx,ly]of[[-56,-14],[-42,-24],[-28,-14]]){
        a.rect(lx-4,ly-12,8,22,'#0b132b',4);a.rect(lx-2.5,ly-10,5,18,'#00f5d4',2.5);
      }
      // White & Cobalt Starfighter
      c.save();c.translate(-42,26);
      a.poly([[-12,18],[-5,18],[-8,36]],'#ff9f1c','#0b132b',2.5);
      a.poly([[5,18],[12,18],[8,36]],'#ff9f1c','#0b132b',2.5);
      a.poly([[0,-32],[38,16],[14,20],[0,12],[-14,20],[-38,16]],'#ffffff','#0b132b',3.5);
      a.poly([[-34,14],[-14,2],[14,2],[34,14]],'#2563eb');
      a.ellipse(0,-2,12,14,'#0b132b');a.ellipse(0,-2,9,11,'#00f5d4');
      a.star(0,-2,6,'#ffbe0b');
      c.restore();
      a.star(10,-8,13,'#ffbe0b');
    }else if(mode==='survivor'){
      // Bright Mint Turf Checkerboard + Spinning Gold Buzzsaws + Horned Purple Space-Slimes!
      for(let gx=-3;gx<=2;gx++)for(let gy=-2;gy<=1;gy++){
        if((gx+gy)%2===0)a.rect(gx*52,gy*38,52,38,'#05966944',4);
      }
      c.strokeStyle='#ffffffaa';c.lineWidth=3;c.beginPath();c.arc(0,6,44,0,Math.PI*2);c.stroke();
      for(let i=0;i<3;i++){
        const ang=t/240+i*2.09,bx=Math.cos(ang)*44,by=6+Math.sin(ang)*44;
        a.star(bx,by,15,'#0b132b');a.star(bx,by,11,'#ffbe0b');a.ellipse(bx,by,4,4,'#ffffff');
      }
      // Cute Horned Space-Slimes
      for(const [mx,my,col]of[[-88,-14,'#a855f7'],[90,-10,'#f43f5e'],[82,30,'#fb923c'],[-82,28,'#a855f7']]){
        a.poly([[mx-10,my-8],[mx-15,my-20],[mx-3,my-12]],'#fde047','#0b132b',2);
        a.poly([[mx+10,my-8],[mx+15,my-20],[mx+3,my-12]],'#fde047','#0b132b',2);
        a.ellipse(mx,my,16,14,'#0b132b');a.ellipse(mx,my,13,11,col);
        a.ellipse(mx-4,my-1,2.8,3.2,'#0b132b');a.ellipse(mx+4,my-1,2.8,3.2,'#0b132b');
      }
      a.toy(0,30,.36,{time:t,run:true,palette:this.profile.palette});
    }else if(mode==='battle'){
      // Suspension Bridge + Giant Squid Kraken + Astro Squad!
      a.poly([[-96,62],[-34,-48],[34,-48],[96,62]],'#cbd5e1','#0b132b',2.5);
      a.line([[-92,62],[-32,-48]],'#f59e0b',5);a.line([[92,62],[32,-48]],'#f59e0b',5);
      a.poly([[0,-50],[44,-24],[24,-10],[-24,-10],[-44,-24]],'#fb7185','#0b132b',3);
      a.poly([[0,-48],[20,-28],[24,-6],[-24,-6],[-20,-28]],'#e11d48','#0b132b',3);
      a.ellipse(-9,-14,5,4,'#fde047');a.ellipse(9,-14,5,4,'#fde047');
      for(const [px,py]of[[-22,48],[22,48],[0,36]])a.toy(px,py,.27,{time:t,run:true,back:true,palette:this.profile.palette});
    }else if(mode==='stairs'){
      a.ellipse(82,-32,32,12,'#ffffffaa');
      for(let i=0;i<3;i++){
        const sx=-56+i*52,sy=28-i*22;
        a.scaledBlock(sx-24,sy-10,1,48,18,12,i===0?'#fbbf24':'#38bdf8',i===0?'#fef08a':'#bae6fd','#0284c7');
      }
      a.toy(-40,22,.38,{time:t,run:false,jump:.35,palette:this.profile.palette});
    }else if(mode==='runner'){
      a.rect(-136,28,272,16,'#00f5d4',5,'#0b132b');
      wagon(a,56,28,.38,t,true);
      a.toy(-52,30,.38,{time:t,run:true,gold:true,jump:.2,palette:this.profile.palette});
    }else{
      a.poly([[-94,10],[0,-34],[94,10],[0,50]],'#38bdf8','#0b132b',3);
      a.poly([[-74,10],[0,-24],[74,10],[0,38]],'#bae6fd');
      picoToy(a,44,-16,.4,t);
      a.toy(-14,34,.38,{time:t,palette:this.profile.palette});
    }
    c.restore();
  }

  render(profileView=false) {
    if(profileView){this.profileView();return;}
    this.background();
    const a=this.art,c=a.c,t=this.motion?.matches?0:this.time;
    const parts=trainParts(this.profile.data);

    // 1. Tactile 3D Title & Glossy Gold Coin Pill (y: 22..98)
    a.label('우주 스타',34,42,35,'#ffffff','#0b132b','left');
    a.label('특급 오락실',34,82,39,'#fde047','#0b132b','left');
    a.rect(254,55,180,34,'#0b132b',17);
    a.rect(256,55,176,31,'#ff2a6d',15,'#ffffff');
    a.label('8종 메가 오락실',344,71,14.5,'#ffffff','#0b132b');

    a.rect(456,28,230,66,'#0b132b',30);
    a.rect(459,30,224,58,'#1e293b',27,'#fde047');
    a.coin(495,59,.68);
    a.counter(this.profile.coins,532,60,132,27,'#fde047','left');

    // 2. Bright Toybox Hero Showcase & Express Dock (y: 110..228)
    a.rect(34,112,652,118,'#0b132b',28);
    a.rect(37,113,646,111,a.gradient(37,113,37,224,['#ffffff','#eff6ff']),25,'#0b132b');
    a.ellipse(98,211,44,10,'#38bdf866');
    a.toy(98,207,.57,{time:t,palette:this.profile.palette});
    a.text('나만의 아스트로봇',164,142,19,'#0f172a','left',900);
    a.counter(`별빛특급 ${parts.doneCount}/4 · 코인 100% 공유`,164,169,212,13.5,'#0284c7','left');
    parts.ops.forEach((op,i)=>{
      const ox=180+i*44;
      a.rect(ox-18,187,36,24,op.done?'#fbbf24':'#e2e8f0',8,'#0b132b');
      a.text(op.short,ox,199,11,'#0f172a','center',900);
    });
    // Starlight Express Mini Window (388..536)
    a.rect(388,124,148,90,'#0f172a',18,'#0b132b');
    c.save();c.beginPath();c.roundRect(391,127,142,84,15);c.clip();
    c.fillStyle=a.gradient(391,127,391,211,['#1e3a8a','#0284c7']);c.fillRect(391,127,142,84);
    train(a,472,199,.24,{time:t,cars:Math.max(1,parts.harborCars),beacon:parts.beacon,coach:parts.coach,reactor:parts.reactor,complete:parts.complete});
    c.restore();
    // Chunky 3D Gold-Orange Shop Button (548..668)
    a.rect(548,128,120,88,'#b45309',20,'#0b132b');
    a.rect(548,123,120,86,'#ffbe0b',20,'#0b132b');
    a.bag(608,153,.74);
    a.label('꾸미기',608,191,18,'#ffffff','#0b132b');

    // 3. 8 Full-Bleed Tactile 3D Game Cartridges!
    for(const card of CARTRIDGES){
      const {x,y,w,h}=card;
      const pressed=this.pressed===card.id&&this.pressMs>0;
      const dy=pressed?4:0;
      this.cabinet(card,dy);

      // Floating Genre Tag Pill (Top-Left over Artwork)
      a.rect(x+13,y+12+dy,118,24,'#0b132bcc',12);
      a.text(card.tag,x+72,y+24+dy,11.5,'#fef08a','center',850);

      // Floating Pop Badge (Top-Right over Artwork)
      if(card.badge){
        a.rect(x+w-86,y+10+dy,74,26,'#0b132b',13);
        a.rect(x+w-84,y+11+dy,70,23,card.badgeCol,11,'#ffffff');
        a.label(card.badge,x+w-49,y+23+dy,12.5,'#ffffff','#0b132b');
      }

      // Clean Dark-on-Cream Title & Vibrant Subtitle + 3D Play Puck!
      a.text(card.title,x+18,y+164+dy,20.5,'#0b132b','left',900);
      a.counter(card.sub,x+18,y+188+dy,212,13,card.subCol,'left');

      // Round 3D Yellow Play Button on Bottom-Right
      a.rect(x+w-68,y+154+dy,54,42,'#d97706',14,'#0b132b');
      a.rect(x+w-68,y+150+dy,54,41,'#fde047',14,'#0b132b');
      a.poly([[x+w-46,y+161+dy],[x+w-30,y+170.5+dy],[x+w-46,y+180+dy]],'#0b132b');
    }

    // 4. Harbor Boardwalk Footer & 3D Parents Button (y: 1144..1212)
    a.text('원하는 게임을 골라 신나게 놀고 코인으로 캐릭터를 진화시켜요!',34,1178,16,'#fde68a','left',850);
    a.rect(536,1148,150,62,'#0b132b',20);
    a.rect(538,1145,146,58,'#38bdf8',18,'#0b132b');
    a.label('보호자',611,1174,20,'#ffffff','#0b132b');
  }

  profileView(){
    this.background();const a=this.art;
    a.home(true);a.label('내 캐릭터',360,66,34,'#ffffff','#0b132b');
    a.toy(350,530,2,{time:this.time,palette:this.profile.palette});
    a.rect(70,637,580,102,'#fffdf7',26,'#0b132b');a.coin(120,687,1.2);a.text(this.profile.coins,365,689,49,'#0f172a');
  }
}
