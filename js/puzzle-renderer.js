import { Art } from './art.js';
import { CONFIG } from './config.js';
import { SCENARIOS } from './scenarios.js';
import { picoToy, cocoToy } from './harbor-art.js';
import { drawBg, ensureSprites } from './sprites.js';

export class PuzzleRenderer {
  constructor(ctx,game,profile){this.art=new Art(ctx);this.game=game;this.profile=profile;this.time=0;this.focusIdx=0;this.cursorActive=false;this._lastPuzzle=null;}
  update(ms){this.time+=ms;}
  resetCursor(){this.focusIdx=0;this.cursorActive=false;}
  syncPuzzleState(){
    const p=this.game.state.puzzle;
    if(this._lastPuzzle!==p){this._lastPuzzle=p;this.focusIdx=0;this.cursorActive=false;}
    return p;
  }
  handleInput(action='',recordId=''){
    const p=this.syncPuzzleState();
    if(!p||p.solved)return{type:'ignore'};
    if(action==='speech')return{type:'speech'};
    if(action==='choice-0'||action==='choice-1'){
      this.resetCursor();
      return{type:'choose',index:Number(action.slice(7))};
    }
    if(typeof recordId==='string'&&recordId.startsWith('key:')){
      if(action==='down')return{type:'speech'};
      if((p.openMs??450)<380)return{type:'guard'};
      if(action==='digit-1'||action==='digit-2'){
        this.resetCursor();
        return{type:'choose',index:Number(action.slice(6))-1};
      }
      if(recordId==='key:Space'||recordId==='key:Enter'){
        const idx=this.focusIdx===1?1:0;
        this.resetCursor();
        return{type:'choose',index:idx};
      }
      if(action==='left'||action==='turn'){
        this.cursorActive=true;this.focusIdx=0;
        return{type:'focus',focus:0};
      }
      if(action==='right'){
        this.cursorActive=true;this.focusIdx=1;
        return{type:'focus',focus:1};
      }
      if(action==='up'||action==='climb'){
        this.cursorActive=true;
        return{type:'focus',focus:this.focusIdx};
      }
    }
    return{type:'ignore'};
  }
  drawFocusRing(x,y,w,h,r=29){
    const a=this.art;
    a.c.strokeStyle='#fde047';
    a.rect(x-4,y-4,w+8,h+8,'#fde04718',r+3,'#fde047',5);
    a.c.strokeStyle='#38bdf8';
    a.rect(x+2,y+2,w-4,h-4,'#00000000',Math.max(8,r-2),'#38bdf8',2.4);
  }
  cloud(x,y){const a=this.art;a.rect(x-60,y-2,120,30,'#0b132b',16);a.ellipse(x-24,y-5,33,27,'#0b132b');a.ellipse(x+20,y-1,38,31,'#0b132b');a.rect(x-58,y,116,26,'#a5c5e3',15);a.ellipse(x-24,y-5,30,24,'#c8e3f2');a.ellipse(x+20,y-1,35,28,'#ddf0f8');}
  person(x,y,scale=1,run=false){this.art.toy(x,y,scale,{time:this.time,run,palette:this.profile.palette});}
  picture(id,x,y,scale=1){
    const a=this.art,c=a.c;c.save();c.translate(x,y);c.scale(scale,scale);
    if(id==='teacher'){
      // Pico presenting the glowing Cloud Lighthouse Star Bridge Blueprint
      a.rect(-114,-114,208,116,'#0b132b',14);
      a.rect(-108,-108,196,104,'#1e3a8a',11,'#00f5d4');
      for(let i=0;i<3;i++)a.rect(-76+i*54,-58,44,22,'#00f5d4',6,'#0b132b');
      a.line([[-82,-76],[42,-76]],'#bff8ff',4);a.star(62,-74,15,'#ffbe0b');
      picoToy(a,72,92,.78,this.time);
      a.line([[38,18],[4,-42]],'#ffbe0b',6);
      a.rect(-108,64,118,18,'#ff9f1c',6,'#0b132b');
      a.rect(-82,42,66,20,'#00f5d4',6,'#0b132b');
    }else if(id==='bell'){
      // Cloud Lighthouse Golden Alarm Bell & Control Console
      a.rect(-20,-114,40,22,'#c69555',6,'#0b132b');a.ellipse(0,-9,22,16,'#ff2a6d');
      a.poly([[-60,-22],[-42,-77],[-23,-98],[23,-98],[43,-77],[60,-22]],'#ffbe0b','#0b132b',4);
      a.rect(-68,-27,136,20,'#ffe66d',10,'#0b132b');
      a.line([[-88,-88],[-104,-102]],'#fff2bf',6);a.line([[88,-88],[104,-102]],'#fff2bf',6);
      a.line([[-93,-49],[-114,-49]],'#ff2a6d',6);a.line([[93,-49],[114,-49]],'#ff2a6d',6);
      a.rect(-74,44,148,22,'#1e3a8a',8,'#0b132b');
      a.rect(-56,66,12,42,'#0b132b',2);a.rect(44,66,12,42,'#0b132b',2);
      a.rect(-34,16,68,24,'#ffbe0b',7,'#0b132b');
    }else if(id==='rain'){
      this.cloud(0,-83);for(let i=0;i<12;i++){const px=(i*47)%172-84,py=-29+(i*41+this.time*.05)%127;a.line([[px,py],[px-7,py+14]],'#65c2f2',5);}
      a.rect(-78,88,156,22,'#475569',8,'#0b132b');
      a.ellipse(0,113,84,13,'#8fd5e795');
    }else if(id==='friend'){
      // Coco slipping on a cloud bridge plank with a star cargo box
      a.rect(-96,76,192,22,'#4c1d95',8,'#0b132b');
      c.save();c.translate(-12,56);c.rotate(-.55);cocoToy(a,0,10,.76,this.time);c.restore();
      a.star(-52,-62,15,'#ffbe0b');a.ellipse(58,-12,6,10,'#00f5d4');a.ellipse(74,2,6,10,'#00f5d4');
    }else if(id==='listen'||id==='comic'){
      if(id==='listen'){
        // Following the blueprint to snap bridge modules together
        a.rect(-43,-126,86,52,'#1e3a8a',8,'#0b132b');
        a.rect(-27,-106,54,18,'#00f5d4',6,'#0b132b');
        a.star(0,-115,10,'#ffbe0b');
        this.person(0,104,.92);
        a.rect(-91,51,182,18,'#1e3a8a',8,'#0b132b');
        a.rect(-42,26,84,22,'#00f5d4',7,'#0b132b');
      }else{
        // Tossing mismatched blocks around in disorder
        this.person(0,104,.92);
        a.rect(-91,51,182,18,'#4c1d95',8,'#0b132b');
        c.save();c.translate(-44,-14);c.rotate(-.38);a.rect(-28,-14,56,24,'#ff2a6d',7,'#0b132b');c.restore();
        c.save();c.translate(46,-6);c.rotate(.44);a.rect(-28,-14,56,24,'#a855f7',7,'#0b132b');c.restore();
        a.star(-33,-42,12,'#ff2a6d');a.star(36,-38,12,'#a855f7');
      }
    }else if(id==='desk'){
      // Pulling the Cloud Lighthouse Beacon Switch Console
      this.person(-8,84,.88);
      a.rect(-96,24,192,24,'#1e3a8a',8,'#0b132b');
      a.rect(-84,48,12,66,'#0b132b',3);a.rect(72,48,12,66,'#0b132b',3);
      a.rect(-38,0,76,22,'#ffbe0b',7,'#0b132b');
      a.line([[18,-2],[34,-34]],'#0b132b',10);a.line([[18,-2],[34,-34]],'#ffbe0b',6);a.ellipse(34,-36,11,11,'#ff2a6d');
      a.star(0,-88,18,'#ffbe0b');
    }else if(id==='run'||id==='leave'){
      this.person(26,111,1,true);a.line([[-110,6],[-65,6]],'#9ba9d1',6);a.line([[-117,37],[-75,37]],'#9ba9d1',5);
      if(id==='leave'){
        c.save();c.translate(-68,78);c.rotate(-.45);cocoToy(a,0,0,.46,this.time);c.restore();
      }else{
        // Hazard rail barrier at the misty edge
        a.rect(58,-96,52,104,'#d95c68',6,'#ffd875');
        for(let i=0;i<3;i++)a.rect(64,-82+i*30,40,14,'#ffd875',3);
      }
    }else if(id==='umbrella'){
      this.person(0,113,.8);
      a.line([[14,-70],[14,36],[6,48],[-3,42]],'#0b132b',10);
      a.line([[14,-70],[14,36],[6,48],[-3,42]],'#ffbe0b',5);
      a.poly([[-103,-60],[-80,-95],[-42,-118],[0,-126],[44,-118],[81,-95],[104,-60]],'#00b4d8','#0b132b',4.5);
      a.poly([[0,-126],[-38,-60],[37,-60]],'#90e0ef','#0b132b',3);
      a.ellipse(0,-130,10,6,'#0b132b');a.ellipse(0,-130,7,4,'#ffbe0b');
      for(let i=0;i<5;i++)a.line([[-114+i*57,-146],[-119+i*57,-133]],'#38bdf8',4);
    }else if(id==='fan'){
      a.rect(-11,17,22,87,'#0b132b',7);a.rect(-8,20,16,81,'#38bdf8',5);
      a.ellipse(0,108,52,15,'#0b132b');a.ellipse(0,108,46,11,'#1e3a8a');
      a.ellipse(0,-38,74,74,'#0b132b');a.ellipse(0,-38,68,68,'#e0f2fe');
      for(let i=0;i<3;i++){const angle=this.time/350+i*Math.PI*2/3;c.save();c.translate(0,-38);c.rotate(angle);a.ellipse(0,-30,16,32,'#0b132b');a.ellipse(0,-30,12,28,'#00f5d4');c.restore();}
      a.ellipse(0,-38,16,16,'#0b132b');a.ellipse(0,-38,11,11,'#ffbe0b');
    }else if(id==='help'){
      // Helping Coco up with a glowing Star Lifebuoy Ring (no old yellow LEGO claw!)
      cocoToy(a,-44,92,.62,this.time);
      this.person(52,105,.82);
      a.line([[-18,38],[22,18]],'#0b132b',11);
      a.line([[-18,38],[22,18]],'#00f5d4',6);
      a.ellipse(-18,38,18,18,'#0b132b');
      a.ellipse(-18,38,14,14,'#ffbe0b');
      a.ellipse(-18,38,6,6,'#0b132b');
      a.star(7,-104,18,'#0b132b');a.star(7,-104,14,'#ffbe0b');
    }else if(id==='pattern'||id==='pat_gold'||id==='pat_pink'){
      // 4-Lamp Cloud Lighthouse Signal Pattern Console (mint · gold · mint · ? / gold / pink)
      a.rect(-128,-38,256,88,'#0b132b',18);
      a.rect(-122,-32,244,76,'#1e3a8a',15,'#38bdf8');
      const cols=id==='pattern'?['#00f5d4','#ffbe0b','#00f5d4',null]:id==='pat_gold'?['#00f5d4','#ffbe0b','#00f5d4','#ffbe0b']:['#00f5d4','#ffbe0b','#00f5d4','#ff2a6d'];
      cols.forEach((col,idx)=>{
        const lx=-90+idx*60;
        a.ellipse(lx,6,23,23,'#0b132b');
        a.ellipse(lx,6,18,18,col??'#0f172a');
        if(col){a.ellipse(lx-5,0,5,5,'#ffffffaa');}
        else{a.text('?',lx,7,22,'#fde047');}
      });
      if(id==='pat_gold')a.ellipse(90,6,24,24,'#fde04733');
      a.rect(-54,50,108,22,'#334155',8,'#0b132b');
    }else if(id==='balance'||id==='bal_right'||id==='bal_left'){
      // Harbor Cargo Seesaw Balance Scale Reasoning (crates sit flush on top of beam!)
      a.poly([[-34,92],[0,34],[34,92]],'#1e3a8a','#0b132b',4);
      a.ellipse(0,36,9,9,'#38bdf8','#0b132b',3);
      const tilt=id==='bal_right'?0:id==='bal_left'?-.28:-.18;
      c.save();c.translate(0,34);c.rotate(tilt);
      a.rect(-122,-7,244,14,'#ffbe0b',7,'#0b132b');
      a.rect(-118,-15,64,8,'#38bdf8',4,'#0b132b');
      a.rect(54,-15,64,8,'#38bdf8',4,'#0b132b');
      // Base boxes sitting cleanly atop left & right trays: 2 on left, 1 on right
      a.rect(-114,-43,28,28,'#fb923c',6,'#0b132b');a.rect(-84,-43,28,28,'#fb923c',6,'#0b132b');
      a.rect(56,-43,28,28,'#fb923c',6,'#0b132b');
      if(id==='bal_right'){a.rect(86,-43,28,28,'#00f5d4',6,'#0b132b');}
      if(id==='bal_left'){a.rect(-99,-71,28,28,'#fb923c',6,'#0b132b');}
      c.restore();
    }else if(id==='circuit'||id==='cir_link'||id==='cir_cut'){
      // Lighthouse Searchlight Power Cable Circuit
      a.rect(-124,-64,248,136,'#1e293b',18,'#0b132b',4);
      a.rect(-106,-22,42,54,'#ffbe0b',8,'#0b132b');a.text('+',-85,5,24,'#0b132b');
      a.line([[-64,5],[-24,5]],'#00f5d4',9);
      if(id==='cir_link'){
        a.rect(-26,-11,52,32,'#00f5d4',8,'#0b132b');
        a.line([[26,5],[62,5]],'#00f5d4',9);
        a.ellipse(86,5,26,26,'#fde047','#0b132b',4);
      }else if(id==='cir_cut'){
        a.line([[38,18],[62,5]],'#64748b',8);
        c.save();c.translate(-6,-42);c.rotate(-.4);a.rect(-22,-10,44,20,'#38bdf8',6,'#0b132b');c.restore();
        a.ellipse(86,5,26,26,'#334155','#0b132b',4);
      }else{
        a.line([[24,5],[62,5]],'#00f5d4',9);
        a.text('?',0,6,28,'#fde047');
        a.ellipse(86,5,26,26,'#475569','#0b132b',4);
      }
    }else if(id==='wind'||id==='wnd_shield'||id==='wnd_open'){
      // Harbor Windsock & Windbreak Shelter Reasoning
      a.rect(-116,76,232,20,'#475569',8,'#0b132b');
      for(let i=0;i<4;i++){const wy=-68+i*34;a.line([[-112,wy],[id==='wnd_shield'?-22:88,wy]],'#7dd3fc',4.5);}
      if(id==='wind'){
        a.rect(-74,-96,12,172,'#e2e8f0',5,'#0b132b');
        a.poly([[-62,-90],[36,-72],[36,-48],[-62,-56]],'#fb923c','#0b132b',3.5);
        a.poly([[-24,-83],[4,-78],[4,-51],[-24,-53]],'#fffbeb');
      }else if(id==='wnd_shield'){
        a.rect(-24,-58,28,134,'#1d4ed8',8,'#0b132b');
        a.rect(-19,-48,18,114,'#38bdf8',5);
        this.person(52,72,.82);
      }else{
        this.person(24,72,.82,true);
      }
    }
    c.restore();
  }
  render(canHome){
    ensureSprites();
    const a=this.art,c=a.c,p=this.syncPuzzleState();if(!p)return;
    const scenario=SCENARIOS.find(s=>s.id===p.id)??SCENARIOS[0];
    if(!drawBg(c,'bgSpace',0,0,720,1280)){
      c.fillStyle=a.gradient(0,0,0,1280,['#261b50','#6b3461','#dc624f']);c.fillRect(0,0,720,1280);
    }else{
      c.fillStyle=a.gradient(0,0,0,1280,['#1e1b4b88','#31104278','#0f172aa8']);
      c.fillRect(0,0,720,1280);
    }
    for(let i=0;i<18;i++){const x=(i*137+12)%720,y=540+(i*97+this.time*.025)%680;a.star(x,y,3+i%4,'#fde04755');}
    a.home(canHome);a.label('구름 등대 스타 브릿지',320,56,27,'#ffebaf','#0b132b');
    a.rect(532,26,164,58,'#0b132b',29);a.rect(535,29,158,52,'#1e293b',26,'#ffbe0b');
    a.coin(566,55,.58);a.counter(this.profile.coins,634,56,92,26,'#ffe9ac');
    a.rect(40,108,640,52,'#0f172aeb',18,'#38bdf8',2.4);
    a.counter(scenario.speech,360,134,608,18.5,'#fef08a');
    a.rect(46,185,628,351,'#0b132b99',32);a.rect(46,173,628,351,a.gradient(0,173,0,524,['#fffbeb','#dbeafe']),32,'#fde047',3.5);
    this.picture(p.id,360,353,1.07);
    a.rect(584,196,59,58,'#0369a1',18,'#141026',2.6);a.poly([[598,220],[607,220],[617,210],[617,241],[607,232],[598,232]],'#ffffff');a.line([[625,215],[631,225],[625,235]],'#ffffff',3);
    a.rect(74,194,46,46,'#1e1b4b',16,'#141026',2.4);a.text('?',97,217,29,'#fde047');
    const elapsed=p.solved?CONFIG.puzzle.celebrationMs-p.celebrationMs:0;
    const island=(x)=>{
      a.ellipse(x,812,92,16,'#090d1f66');
      a.poly([[x-114,716],[x,758],[x+114,716],[x+92,782],[x,816],[x-90,780]],'#312e81','#0b132b',4);
      a.poly([[x-114,716],[x,676],[x+114,716],[x,758]],'#bae6fd','#0b132b',4);
      a.poly([[x-84,716],[x,688],[x+84,716],[x,744]],'#e0f2fe');
    };
    island(123);island(596);
    picoToy(a,68,706,.48,this.time);
    cocoToy(a,648,708,.48,this.time);
    const bridgeShake=p.wrongMs>0?Math.sin(this.time*.09)*9:0;
    for(let i=0;i<3;i++){
      const built=p.solved&&elapsed>i*170;
      const x=262+i*70+bridgeShake,y=711+(built?Math.max(0,1-(elapsed-i*170)/240)*85:105);
      c.save();c.globalAlpha=built?1:.28;
      a.rect(x-30,y-14,60,28,built?'#00f5d4':'#6b21a8',8,'#0b132b');
      c.restore();
    }
    if(p.wrongMs>0){
      a.rect(115,596,490,40,'#0b132bf0',14,'#ff2a6d');
      a.text('앗, 다리 판자가 흔들려! 옆 브릭 카드로 다시 조립하자!',360,616,17.5,'#ffe6ec');
    }
    const travel=p.solved?Math.max(0,Math.min(1,(elapsed-570)/950)):0;
    this.person(123+travel*443,709-Math.sin(travel*Math.PI)*18,.72,travel>0&&travel<1);
    const lid=p.solved&&elapsed>1100;
    a.rect(556,660,84,52,'#ffbe0b',10,'#0b132b');
    a.rect(590,671,14,28,'#0b132b',3);a.star(597,681,7,'#00f5d4');
    c.save();c.translate(558,662);if(lid)c.rotate(-.7);a.rect(-2,-18,84,22,'#ffe66d',8,'#0b132b');c.restore();
    if(p.solved){
      a.label('+'+CONFIG.puzzle.chestCoins,360,592,56,'#fde047','#0b132b');
      a.rect(110,632,500,36,'#132e4ee8',14,'#ffe79999');
      a.text('★ 등대 황금 신호등 획득! 로비 기차에 장착됨!',360,650,18,'#fff4bd');
      for(let i=0;i<22;i++){const angle=i*2.399+this.time/500,r=25+(elapsed%1000)/6;a.star(360+Math.cos(angle)*r,618+Math.sin(angle)*r*.7,5+i%4,'#ffedb5');}
    }
    for(let i=0;i<2;i++){
      const x=36+i*342,shake=p.wrongIndex===i&&p.wrongMs>0?Math.sin(this.time*.07)*7:0;
      const choiceId=p.choices[i],label=scenario.labels[scenario.choices.indexOf(choiceId)]??'';
      c.save();c.translate(shake,0);
      const selected=p.solved&&choiceId===scenario.answer;
      if(p.solved&&!selected)c.globalAlpha=.4;
      a.rect(x,899,306,329,'#241a43',29);a.rect(x,885,306,329,a.gradient(0,885,0,1214,['#fff1d9','#c2e5e0']),29,selected?'#a0ffca':'#e2c8fb');
      this.picture(choiceId,x+153,1022,.92);
      a.rect(x+18,1148,270,44,'#0f172af2',14,selected?'#8effd8':'#9ec5e655');
      a.text(label,x+153,1170,17.5,'#fff7df');
      if(p.wrongIndex===i&&p.wrongMs>0){a.ellipse(x+255,929,22,22,'#be123c','#0b132b',2.5);a.text('!',x+255,929,29,'#ffffff');}
      else {a.star(x+262,924,12,selected?'#42bd99':'#8299bb');}
      if(!p.solved&&this.cursorActive&&this.focusIdx===i)this.drawFocusRing(x,885,306,329,29);
      c.restore();
    }
  }
}
