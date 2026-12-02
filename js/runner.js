import { CONFIG, ageRules } from './config.js';
import { Pool, InputBuffer, copy } from './engine.js';
import { Adventure } from './adventure.js';
import { SENTENCES } from './sentences.js';
import { recordCogStat } from './fun-games.js';

export class Runner extends Adventure {
  constructor(profile) {
    super('runner',profile);this.items=new Pool(CONFIG.runner.itemLimit);this.buffer=new InputBuffer(1);this.briefMs=2600;
    this.state={paused:true,elapsedMs:0,coins:0,distance:0,y:0,vy:0,held:false,holdMs:0,coyoteMs:0,
      sentence:this.progress.cleared%SENTENCES.length,slot:0,goldMs:0,completed:0,misses:0,
      spawnMs:620,obstacleMs:3100,invulnerableMs:0,squashMs:0,shakeMs:0,messageMs:0,message:'',serial:0,round:this.progress.cleared};
    this.restore({items:{pool:this.items,validate:i=>i&&['word','obstacle','coin'].includes(i.kind)&&Number.isFinite(i.x)&&i.x>=-400&&i.x<=1100&&Number.isFinite(i.y)&&i.y>=0&&i.y<=1000&&Number.isInteger(i.slot)&&i.slot>=0&&i.slot<=2&&Number.isInteger(i.sentence)&&i.sentence>=0&&i.sentence<SENTENCES.length&&typeof i.dead==='boolean'&&Number.isFinite(i.bounce)}});
  }
  validState(s){return Number.isInteger(s.sentence)&&s.sentence>=0&&s.sentence<SENTENCES.length&&Number.isInteger(s.slot)&&s.slot>=0&&s.slot<=3&&s.y>=0&&s.y<500&&Math.abs(s.vy)<1500&&s.goldMs>=0&&s.goldMs<=CONFIG.runner.goldMs&&(s.slot===3)===(s.goldMs>0)&&s.spawnMs>=0&&s.spawnMs<=CONFIG.runner.spawnMs+800&&s.obstacleMs>=0&&s.obstacleMs<=4700&&s.round>=0&&s.round<=100000&&Number.isInteger(s.round);}
  get sentence(){return SENTENCES[this.state.sentence];}
  press(){if(this.state.paused)return;this.state.held=true;this.buffer.push('jump',this.state.elapsedMs);}
  release(){this.state.held=false;if(this.state.vy>CONFIG.runner.cutVelocity)this.state.vy=CONFIG.runner.cutVelocity;this.buffer?.clear();}
  releaseJump(){this.state.held=false;if(this.state.vy>CONFIG.runner.cutVelocity)this.state.vy=CONFIG.runner.cutVelocity;}
  spawn(kind,values={}){return this.items.acquire({kind,x:850,y:kind==='word'?590:kind==='coin'?785:845,slot:this.state.slot%3,sentence:this.state.sentence,dead:false,bounce:0,...values});}
  hitWord(item){
    const s=this.state;if(item.dead||s.goldMs)return;
    item.dead=true;const expected=this.sentence[s.slot],word=SENTENCES[item.sentence][item.slot];
    if(word!==expected){recordCogStat(this.profile,'plan',false);s.misses++;this.briefMs=1800;s.message=`코코: "${expected}" 브릭!`;s.messageMs=850;s.spawnMs=Math.min(s.spawnMs,750);this.emit({type:'word-miss',x:item.x,y:item.y,word});return;}
    recordCogStat(this.profile,'plan',true);
    s.slot++;this.reward(CONFIG.runner.wordCoins);this.emit({type:'word',word,x:item.x,y:item.y});
    for(const other of this.items.active)if(other.kind==='word')other.dead=true;
    s.spawnMs=950;
    if(s.slot===3){s.goldMs=CONFIG.runner.goldMs;s.completed++;this.progress.cleared++;this.reward(CONFIG.runner.sentenceCoins,{sentences:1});s.message='★ 황금 질주!';s.messageMs=1800;this.emit({type:'sentence',speech:this.sentence.slice(0,3).join(' ')});}
    else{s.message=`★ ${s.slot}단 부스터 합체!`;s.messageMs=750;}
  }
  tick(ms){
    const s=this.state,c=CONFIG.runner,age=ageRules(this.profile),dt=ms/1000;
    s.squashMs=Math.max(0,s.squashMs-ms);s.shakeMs=Math.max(0,s.shakeMs-ms);s.invulnerableMs=Math.max(0,s.invulnerableMs-ms);s.messageMs=Math.max(0,s.messageMs-ms);
    this.briefMs=Math.max(0,(this.briefMs??0)-ms);
    if(s.y<=0)s.coyoteMs=c.coyoteMs*age.coyoteScale;else s.coyoteMs=Math.max(0,s.coyoteMs-ms);
    if(s.coyoteMs>0&&this.buffer.take(s.elapsedMs)){
      s.vy=c.jumpVelocity;s.coyoteMs=0;s.y=Math.max(.01,s.y);s.holdMs=0;this.emit({type:'jump',noteIndex:s.slot});
      if(!s.held)s.vy=Math.max(c.cutVelocity,540);
    }
    const oldY=s.y;
    if(s.y>0){s.holdMs+=ms;const g=s.held&&s.vy>0&&s.holdMs<c.holdMs?c.heldGravity:c.gravity;s.y+=s.vy*dt-.5*g*dt*dt;s.vy-=g*dt;
      if(s.y<=0){s.y=0;s.vy=0;s.squashMs=200;this.emit({type:'land'});}}
    const speed=Math.min(c.maxSpeed,c.speed+s.round*6)*age.speedScale*(s.goldMs>0?1.38:1+s.slot*.06);s.distance+=speed*dt;
    s.spawnMs-=ms;s.obstacleMs-=ms;
    if(s.spawnMs<=0){
      if(s.goldMs){for(let i=0;i<3;i++)this.spawn('coin',{x:820+i*64,y:750-Math.sin(i/2*Math.PI)*85});s.spawnMs=720;}
      else{
        // Dual-Capsule Working-Memory & Inhibitory Selection: spawn target + distinct decoy in neutral matching pods!
        let decoyIdx=(s.sentence+1+(s.serial%7))%SENTENCES.length;
        while(SENTENCES[decoyIdx][s.slot]===SENTENCES[s.sentence][s.slot])decoyIdx=(decoyIdx+1)%SENTENCES.length;
        const targetFirst=(s.serial+s.round)%2===0;
        if(this.items.active.length<=c.itemLimit-3){
          this.spawn('word',{x:805,slot:s.slot,sentence:targetFirst?s.sentence:decoyIdx});
          this.spawn('word',{x:1090,slot:s.slot,sentence:targetFirst?decoyIdx:s.sentence});
        }else{
          this.spawn('word',{x:850,slot:s.slot,sentence:s.sentence});
        }
        s.serial++;s.spawnMs=c.spawnMs+780;
      }
    }
    if(s.obstacleMs<=0){
      this.spawn('obstacle');
      if(!s.goldMs&&this.items.active.length<=c.itemLimit-4){
        for(const [dx,y]of[[-55,735],[0,678],[55,735]])this.spawn('coin',{x:850+dx,y});
      }
      s.obstacleMs=Math.max(1950,3400-s.round*70);
    }
    let bestWord=null,bestWordDist=Infinity;
    for(const item of this.items.active){
      item.x-=speed*dt;item.bounce=Math.max(0,item.bounce-ms);
      if(item.kind==='word'){
        const half=(c.playerWidth/2+80)*CONFIG.engine.collectScale*(age.id==='7-8'?1.12:1);
        const before=c.groundY-oldY-c.playerHeight,head=c.groundY-s.y-c.playerHeight,bottom=item.y+58;
        const dist=Math.abs(item.x-c.playerX);
        if(!item.dead&&s.vy>0&&item.x>=c.playerX-72&&dist<half&&before>=bottom&&head<=bottom&&dist<bestWordDist){
          bestWord=item;bestWordDist=dist;
        }
      }else if(item.kind==='coin'){
        if(Math.abs(item.x-c.playerX)<52*CONFIG.engine.collectScale&&Math.abs(item.y-(c.groundY-s.y-70))<95*CONFIG.engine.collectScale){item.dead=true;this.reward(1);this.emit({type:'pickup',x:item.x,y:item.y});}
      }else if(s.vy<0&&s.y>=32&&s.y<=98&&Math.abs(item.x-c.playerX)<(c.playerWidth/2+34)*CONFIG.engine.collectScale){
        // Real platformer stomp-and-bounce: landing on top of an enemy mech crushes it and bounces the player high!
        item.dead=true;s.vy=c.jumpVelocity*.88;s.coyoteMs=0;s.squashMs=180;
        this.reward(2);s.message='★ 메카 밟기 점프! +2';s.messageMs=700;
        this.emit({type:'smash',stomp:true,x:item.x,y:item.y});
      }else if(Math.abs(item.x-c.playerX)<(c.playerWidth/2+28)*CONFIG.engine.hurtScale&&s.y<55*CONFIG.engine.hurtScale){
        if(s.goldMs){item.dead=true;this.reward(3);this.emit({type:'smash',x:item.x,y:item.y});}
        else if(!s.invulnerableMs){s.invulnerableMs=1000;s.shakeMs=180;s.message='다시 폴짝!';s.messageMs=650;this.emit({type:'bump'});}
      }
    }
    if(bestWord)this.hitWord(bestWord);
    this.items.prune(i=>!i.dead&&i.x>-180);
    if(s.goldMs>0){s.goldMs=Math.max(0,s.goldMs-ms);if(!s.goldMs){s.sentence=(s.sentence+1)%SENTENCES.length;s.slot=0;s.round++;s.spawnMs=750;this.briefMs=age.id==='7-8'?3600:2500;this.dirty=true;}}
  }
  checkpoint(){return{...super.checkpoint(),items:copy(this.items.active)};}
  snapshot(){return{...copy(this.state),words:[...this.sentence],items:copy(this.items.active),buffered:this.buffer.pool.active.length,recovered:this.recovered};}
}
