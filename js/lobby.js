import { Art } from './art.js';
import { train, wagon, picoToy, trainParts } from './harbor-art.js';

export const CARTRIDGES = Object.freeze([
  // Top 2 Rows: Pure-Fun Addictive 2D Arcade Hits ("재미를 먼저!")
  { id:'merge', title:'행성 팡팡 머지', sub:'같은 행성 합체 대폭발!', tag:'물리 합체 퍼즐', x:34, y:244, w:312, h:208, bg:'#fff1f2', stripe:'#fb7185', subCol:'#e11d48', badge:'★ 인기', badgeCol:'#ff2a6d' },
  { id:'breaker', title:'멀티볼 벽돌깨기', sub:'×3 멀티볼 핀볼 액션!', tag:'핀볼 브레이커', x:374, y:244, w:312, h:208, bg:'#e0f2fe', stripe:'#38bdf8', subCol:'#0284c7', badge:'★ 추천', badgeCol:'#f59e0b' },
  { id:'shooter', title:'은하 제트 슈팅', sub:'5단 레이저 & 모선 격파', tag:'1945 탄막 슈팅', x:34, y:468, w:312, h:208, bg:'#ede9fe', stripe:'#8b5cf6', subCol:'#6d28d9', badge:'★ 신작', badgeCol:'#ef4444' },
  { id:'survivor', title:'스타 서바이벌', sub:'회전 톱날 & 번개 몰이사냥', tag:'360° 서바이벌', x:374, y:468, w:312, h:208, bg:'#d1fae5', stripe:'#10b981', subCol:'#047857', badge:'★ 꿀잼', badgeCol:'#059669' },
  // Rows 3–4: Starlight Express 2D Rescue Modes
  { id:'battle', title:'다리 배틀 런', sub:'대왕오징어 크라켄 보스전', tag:'부대 슈팅 배틀', x:34, y:692, w:312, h:208, bg:'#ffedd5', stripe:'#fb923c', subCol:'#c2410c' },
  { id:'stairs', title:'블록 계단 점프', sub:'스피드 리듬 클라이밍', tag:'무한 계단 액션', x:374, y:692, w:312, h:208, bg:'#e0f2fe', stripe:'#0ea5e9', subCol:'#0369a1' },
  { id:'runner', title:'슈퍼 블록 런', sub:'3단 부스터 황금 질주', tag:'하버 터보 러너', x:34, y:916, w:312, h:208, bg:'#dcfce7', stripe:'#22c55e', subCol:'#15803d' },
  { id:'plaza', title:'우주 광장 도킹', sub:'스타 코어 수송 작전', tag:'광장 도킹 액션', x:374, y:916, w:312, h:208, bg:'#f3e8ff', stripe:'#a855f7', subCol:'#7e22ce' },
]);

export class Lobby {
  constructor(ctx,profile) {
    this.art=new Art(ctx);this.profile=profile;this.time=0;this.pressed='';this.pressMs=0;
    this.motion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  }
  update(ms) { this.time+=ms;this.pressMs=Math.max(0,this.pressMs-ms); }
  tap(id) { this.pressed=id;this.pressMs=450; }

  drawCloud(x, y, s = 1) {
    const a = this.art;
    // Crisp Pure-2D Outlined Cartoon Cloud (zero airbrush blur!)
    a.ellipse(x - 26 * s, y + 4 * s, 24 * s + 3, 16 * s + 3, '#0b132b');
    a.ellipse(x + 26 * s, y + 5 * s, 22 * s + 3, 15 * s + 3, '#0b132b');
    a.ellipse(x, y - 4 * s, 32 * s + 3, 22 * s + 3, '#0b132b');
    a.rect(x - 28 * s, y + 2 * s, 56 * s, 18 * s + 3, '#0b132b', 8);
    a.ellipse(x - 26 * s, y + 4 * s, 24 * s, 16 * s, '#ffffff');
    a.ellipse(x + 26 * s, y + 5 * s, 22 * s, 15 * s, '#ffffff');
    a.ellipse(x, y - 4 * s, 32 * s, 22 * s, '#ffffff');
    a.rect(x - 28 * s, y + 2 * s, 56 * s, 18 * s, '#ffffff', 8);
  }

  background() {
    const a=this.art;
    a.cached('pure-2d-lobby-bg',[0,0,720,1280],()=>{
      // 100% Pure Flat 2D Sky Bands + Outlined Cartoon Sun & Clouds!
      a.rect(0,0,720,1280,'#38bdf8');
      a.rect(0,520,720,620,'#7dd3fc');
      a.rect(0,880,720,260,'#bae6fd');
      // Crisp 2D Sun
      a.ellipse(634,104,46,46,'#fde047','#0b132b',3.5);
      a.ellipse(622,92,12,7,'#fef9c3');
      // Crisp 2D Cartoon Clouds
      this.drawCloud(258, 42, 0.72);
      this.drawCloud(68, 224, 0.78);
      this.drawCloud(652, 458, 0.75);
      // Flat 2D Footer Bar
      a.rect(0,1132,720,148,'#0f172a');
      a.rect(0,1132,720,7,'#fde047');
      a.line([[0,1132],[720,1132]],'#0b132b',4);
    });
  }

  cabinet(card,dy=0) {
    const a=this.art,c=a.c,{x,y,w,h,bg,stripe}=card;
    const cy=y+dy;
    // Pure 2D Comic Sticker Card: Clean flat offset shadow + crisp white card + bold ink border!
    if(!dy) a.rect(x+4,y+5,w,h,'#0b132b33',22);
    a.rect(x,cy,w,h,'#ffffff',22,'#0b132b',3.5);

    // Pure Flat 2D Scene Window (Upper 138px)
    c.save();
    c.beginPath();
    c.roundRect(x+6,cy+6,w-12,134,[16,16,8,8]);
    c.clip();
    const sceneBg =
      card.id==='merge' ? '#fce7f3' :
      card.id==='breaker' ? '#0284c7' :
      card.id==='shooter' ? '#1e1b4b' :
      card.id==='survivor' ? '#34d399' :
      card.id==='battle' ? '#bae6fd' :
      card.id==='stairs' ? '#7dd3fc' :
      card.id==='runner' ? '#a7f3d0' : '#ddd6fe';
    a.rect(x+6,cy+6,w-12,134,sceneBg);
    // Subtle 2D flat horizon band inside card
    a.rect(x+6,cy+96,w-12,44,bg);
    this.mini(card.id,x+w/2,cy+76);
    c.restore();

    a.rect(x+6,cy+6,w-12,134,'#00000000',14,'#0b132b',3);
    // Clean 2D Accent Stripe along bottom inside card
    a.rect(x+16,cy+143,56,5,stripe,2.5);
  }

  mini(mode,x,y) {
    const a=this.art,c=a.c,t=this.motion?.matches?0:this.time;
    c.save();c.translate(x,y);
    if(mode==='merge'){
      // Pure 2D Jar + Flat Cel-Shaded Planets (Earth, Ringed Saturn, Moon, Candy)
      a.rect(-102,-44,204,104,'#fffbeb',16,'#0b132b',3);
      // 2D Blue Earth
      a.ellipse(-44,20,25,25,'#38bdf8','#0b132b',3);
      a.ellipse(-36,24,10,8,'#10b981');a.ellipse(-52,11,7,4.5,'#ffffff');
      a.ellipse(-50,18,3,3.5,'#0b132b');a.ellipse(-38,18,3,3.5,'#0b132b');
      // 2D Ringed Saturn
      c.save();c.translate(28,16);c.rotate(-0.22);
      a.ellipse(0,0,38,10,'#fde047','#0b132b',3);
      c.restore();
      a.ellipse(28,16,25,25,'#fb923c','#0b132b',3);
      a.ellipse(20,7,8,4.5,'#ffffff');
      a.ellipse(21,15,3.2,4,'#0b132b');a.ellipse(35,15,3.2,4,'#0b132b');
      c.save();c.translate(28,16);c.rotate(-0.22);
      c.strokeStyle='#0b132b';c.lineWidth=6;c.beginPath();c.ellipse(0,0,38,10,0,0.08,Math.PI-0.08);c.stroke();
      c.strokeStyle='#fde047';c.lineWidth=3.5;c.beginPath();c.ellipse(0,0,38,10,0,0.08,Math.PI-0.08);c.stroke();
      c.restore();
      // 2D Honey Moon & Pink Candy + Star
      a.ellipse(-10,-16,17,17,'#fde047','#0b132b',3);
      a.ellipse(-15,-17,2.5,3,'#0b132b');a.ellipse(-5,-17,2.5,3,'#0b132b');
      a.ellipse(-74,26,15,15,'#ff4d8d','#0b132b',3);
      a.star(4,-40,12,'#fde047','#0b132b',2.5);
    }else if(mode==='breaker'){
      // Pure 2D Flat Candy Bricks + Flat Paddle + 3 Crisp Balls!
      const cols=['#ff4d8d','#fde047','#10b981','#a855f7'];
      for(let r=0;r<2;r++)for(let col=-2;col<=1;col++){
        const bx=col*54+4,by=-44+r*22,fill=cols[(r*2+col+4)%4];
        a.rect(bx-23,by-8,46,16,fill,5,'#0b132b',2.5);
        a.rect(bx-17,by-5,18,3.5,'#ffffffaa',2);
      }
      a.rect(-46,34,92,15,'#00f5d4',7.5,'#0b132b',3);
      a.ellipse(-38,41.5,6,6,'#ff2a6d','#0b132b',2);
      a.ellipse(38,41.5,6,6,'#ff2a6d','#0b132b',2);
      for(const [bx,by]of[[-32,4],[8,-8],[44,10]]){
        a.ellipse(bx,by,8,8,'#fde047','#0b132b',2.5);
      }
      a.star(8,-20,11,'#fde047','#0b132b',2);
    }else if(mode==='shooter'){
      // Pure 2D Space Scene: Flat Outlined Planet + 2D Alien UFO + 2D Chibi Starfighter!
      a.ellipse(-98,-32,16,16,'#fb7185','#0b132b',2.5);
      // 2D UFO Top-Right
      a.ellipse(54,-30,22,14,'#7dd3fc','#0b132b',3);
      a.ellipse(54,-18,44,14,'#f43f5e','#0b132b',3);
      for(const lx of[-24,0,24])a.ellipse(54+lx,-18,4,4,'#fde047','#0b132b',1.5);
      // 2D Cyan Lasers
      for(const [lx,ly]of[[-56,-12],[-42,-22],[-28,-12]]){
        a.rect(lx-3.5,ly-10,7,20,'#00f5d4',3.5,'#0b132b',2);
      }
      // 2D Starfighter
      c.save();c.translate(-42,24);
      a.poly([[-11,16],[-4,16],[-7.5,32]],'#fb923c','#0b132b',2.5);
      a.poly([[4,16],[11,16],[7.5,32]],'#fb923c','#0b132b',2.5);
      a.poly([[0,-30],[36,15],[14,19],[0,12],[-14,19],[-36,15]],'#ffffff','#0b132b',3);
      a.poly([[-30,13],[-12,2],[12,2],[30,13]],'#3b82f6');
      a.ellipse(0,-2,10,12,'#38bdf8','#0b132b',2.5);
      a.star(0,-2,5.5,'#fde047');
      c.restore();
    }else if(mode==='survivor'){
      // Pure 2D Checkerboard Turf + Flat Toothed Buzzsaws + 2D Horned Slimes!
      for(let gx=-3;gx<=2;gx++)for(let gy=-2;gy<=1;gy++){
        if((gx+gy)%2===0)a.rect(gx*52,gy*38,52,38,'#10b981');
      }
      c.strokeStyle='#ffffffcc';c.lineWidth=3;c.beginPath();c.arc(0,6,42,0,Math.PI*2);c.stroke();
      for(let i=0;i<3;i++){
        const ang=t/240+i*2.09,bx=Math.cos(ang)*42,by=6+Math.sin(ang)*42;
        a.star(bx,by,13,'#fde047','#0b132b',2.5);
        a.ellipse(bx,by,4,4,'#ff2a6d');
      }
      for(const [mx,my,col]of[[-88,-14,'#a855f7'],[90,-10,'#f43f5e'],[82,28,'#fb923c'],[-82,28,'#a855f7']]){
        a.poly([[mx-9,my-8],[mx-14,my-19],[mx-3,my-11]],'#fde047','#0b132b',2);
        a.poly([[mx+9,my-8],[mx+14,my-19],[mx+3,my-11]],'#fde047','#0b132b',2);
        a.ellipse(mx,my,14,12,col,'#0b132b',2.5);
        a.ellipse(mx-4,my-1,2.5,3,'#0b132b');a.ellipse(mx+4,my-1,2.5,3,'#0b132b');
      }
      a.toy(0,30,.35,{time:t,run:true,palette:this.profile.palette});
    }else if(mode==='battle'){
      // Pure 2D Front-View Squid Kraken Boss + Squad (no steep 3D road trapezoid!)
      a.rect(-140,22,280,26,'#94a3b8',0,'#0b132b',2.5);
      a.poly([[0,-50],[44,-22],[24,-8],[-24,-8],[-44,-22]],'#fb7185','#0b132b',3);
      a.poly([[0,-48],[20,-26],[24,-4],[-24,-4],[-20,-26]],'#e11d48','#0b132b',3);
      a.ellipse(-9,-13,5,4,'#fde047','#0b132b',2);a.ellipse(9,-13,5,4,'#fde047','#0b132b',2);
      for(const [px,py]of[[-38,44],[38,44],[0,44]])a.toy(px,py,.27,{time:t,run:true,palette:this.profile.palette});
    }else if(mode==='stairs'){
      // Pure 2D Side-View Floating Candy Steps (zero isometric 3D LEGO cubes!)
      for(let i=0;i<3;i++){
        const sx=-58+i*56,sy=28-i*22;
        a.rect(sx-24,sy-7,48,14,i===0?'#fde047':'#ffffff',7,'#0b132b',2.8);
      }
      a.coin(54,-34,.42);
      a.toy(-46,21,.37,{time:t,run:false,jump:.35,palette:this.profile.palette});
    }else if(mode==='runner'){
      a.rect(-136,28,272,14,'#2dd4bf',6,'#0b132b',2.8);
      wagon(a,56,28,.37,t,true);
      a.toy(-52,29,.37,{time:t,run:true,gold:true,jump:.2,palette:this.profile.palette});
    }else{
      // Pure 2D Harbor Landing Pad + Astro-bot + Bit-Buddy
      a.ellipse(0,30,78,18,'#bae6fd','#0b132b',2.8);
      a.ellipse(0,30,52,11,'#38bdf8');
      picoToy(a,44,-14,.39,t);
      a.toy(-14,32,.37,{time:t,palette:this.profile.palette});
    }
    c.restore();
  }

  render(profileView=false) {
    if(profileView){this.profileView();return;}
    this.background();
    const a=this.art,c=a.c,t=this.motion?.matches?0:this.time;
    const parts=trainParts(this.profile.data);

    // 1. Crisp 2D Header & Flat Coin Badge (y: 22..98)
    a.label('우주 스타',34,42,35,'#ffffff','#0b132b','left');
    a.label('특급 오락실',34,82,39,'#fde047','#0b132b','left');
    a.rect(254,54,180,34,'#ff2a6d',17,'#0b132b',3);
    a.label('8종 2D 오락실',344,71,14.5,'#ffffff','#0b132b');

    a.rect(459,30,224,58,'#1e293b',29,'#0b132b',3.5);
    a.coin(495,59,.68);
    a.counter(this.profile.coins,532,60,132,27,'#fde047','left');

    // 2. Pure Flat 2D Hero Card & Express Window (y: 112..226)
    a.rect(41,117,646,111,'#0b132b2e',25);
    a.rect(37,113,646,111,'#ffffff',25,'#0b132b',3.5);
    a.ellipse(98,210,38,9,'#bae6fd');
    a.toy(98,207,.57,{time:t,palette:this.profile.palette});
    a.text('나만의 아스트로봇',164,142,19,'#0f172a','left',900);
    a.counter(`별빛특급 ${parts.doneCount}/4 · 코인 100% 공유`,164,169,212,13.5,'#0284c7','left');
    parts.ops.forEach((op,i)=>{
      const ox=180+i*44;
      a.rect(ox-18,187,36,24,op.done?'#fde047':'#f1f5f9',8,'#0b132b',2.5);
      a.text(op.short,ox,199,11,'#0f172a','center',900);
    });
    // 2D Express Train Window
    a.rect(388,124,148,90,'#0284c7',16,'#0b132b',3);
    c.save();c.beginPath();c.roundRect(390,126,144,86,14);c.clip();
    a.rect(390,188,144,24,'#0369a1');
    train(a,472,199,.24,{time:t,cars:Math.max(1,parts.harborCars),beacon:parts.beacon,coach:parts.coach,reactor:parts.reactor,complete:parts.complete});
    c.restore();
    // Crisp 2D Shop Button
    a.rect(548,124,120,90,'#fde047',18,'#0b132b',3.5);
    a.rect(558,130,44,6,'#ffffffaa',3);
    a.bag(608,154,.72);
    a.label('꾸미기',608,193,18,'#ffffff','#0b132b');

    // 3. 8 Pure-2D Sticker Game Cards!
    for(const card of CARTRIDGES){
      const {x,y,w,h}=card;
      const pressed=this.pressed===card.id&&this.pressMs>0;
      const dy=pressed?3:0;
      this.cabinet(card,dy);

      // Clean 2D Genre Tag Pill
      a.rect(x+14,y+13+dy,114,24,'#0b132b',12);
      a.text(card.tag,x+71,y+25+dy,11.5,'#fde047','center',850);

      // Clean 2D Badge Pill
      if(card.badge){
        a.rect(x+w-84,y+12+dy,70,25,card.badgeCol,12.5,'#0b132b',2.5);
        a.label(card.badge,x+w-49,y+24.5+dy,12.5,'#ffffff','#0b132b');
      }

      // Crisp Dark-on-White Typography + Flat 2D Play Circle!
      a.text(card.title,x+18,y+164+dy,20.5,'#0b132b','left',900);
      a.counter(card.sub,x+18,y+188+dy,212,13,card.subCol,'left');

      a.ellipse(x+w-39,y+173+dy,23,23,'#fde047','#0b132b',3);
      a.poly([[x+w-45,y+163+dy],[x+w-29,y+173+dy],[x+w-45,y+183+dy]],'#0b132b');
    }

    // 4. Flat 2D Footer & Parents Button
    a.text('원하는 게임을 골라 신나게 놀고 코인으로 캐릭터를 진화시켜요!',34,1178,16,'#fde047','left',850);
    a.rect(538,1146,146,60,'#38bdf8',18,'#0b132b',3.5);
    a.label('보호자',611,1176,20,'#ffffff','#0b132b');
  }

  profileView(){
    this.background();const a=this.art;
    a.home(true);a.label('내 캐릭터',360,66,34,'#ffffff','#0b132b');
    a.toy(350,530,2,{time:this.time,palette:this.profile.palette});
    a.rect(70,637,580,102,'#ffffff',26,'#0b132b',3.5);a.coin(120,687,1.2);a.text(this.profile.coins,365,689,49,'#0f172a');
  }
}
