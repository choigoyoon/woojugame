import { CONFIG } from './config.js';
import { Art } from './art.js';
import { train, wagon, lockToy, cargoToy, picoToy, cocoToy, trainParts } from './harbor-art.js';
import { drawSpriteFit, drawBg, ensureSprites, spritesReady } from './sprites.js';

export class BattleRenderer {
  constructor(ctx,battle,profile) {
    this.art=new Art(ctx);this.game=battle;this.profile=profile;this.time=0;this.glow=0;this.displaySquad=battle.state.squad;
    this.particles=Array.from({length:CONFIG.battle.particles},()=>({life:0}));this.cursor=0;
    this.rings=Array.from({length:10},()=>({life:0}));this.ringCursor=0;
    this.popups=Array.from({length:8},()=>({life:0}));this.popupCursor=0;
    this.impacts=Array.from({length:CONFIG.battle.impactCount},()=>({life:0}));this.impactCursor=0;
    this.debris=Array.from({length:CONFIG.battle.debrisCount},()=>({life:0}));this.debrisCursor=0;
    this.loot=Array.from({length:CONFIG.battle.lootCount},()=>({life:0}));this.lootCursor=0;
    this.kick=0;this.powerIntro=0;this.chain=0;this.chainMs=0;this.totalImpacts=0;this.totalBreaks=0;
    this.drawList=[];this.drawEntries=Array.from({length:CONFIG.battle.maxEntities+2},()=>({object:null,kind:null}));
    this.links=Array.from({length:12},()=>({life:0}));this.linkCursor=0;
    const motion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
    this.reduced=Boolean(motion?.matches);
    motion?.addEventListener?.('change',event=>{this.reduced=event.matches;});
    this.offerFocus=0;this.resultCursorActive=false;this.completeRow=2;this.completeCol=0;this.completeCursorActive=false;this._lastPhase='combat';
    this.troopSprites=[];this.prepareTroops();
    this.squadX=battle.state.x;this.squadLean=0;
  }
  resetResultCursor() {
    this.offerFocus=0;this.resultCursorActive=false;this.completeRow=2;this.completeCol=0;this.completeCursorActive=false;
  }
  syncPhaseCursor() {
    const ph=this.game.state.phase;
    if(this._lastPhase!==ph){this._lastPhase=ph;this.resetResultCursor();}
    return ph;
  }
  drawFocusRing(x,y,w,h,r=22) {
    const a=this.art;
    a.c.strokeStyle='#fde047';
    a.rect(x-4,y-4,w+8,h+8,'#fde04718',r+3,'#fde047',4.8);
    a.c.strokeStyle='#38bdf8';
    a.rect(x+2,y+2,w-4,h-4,'#00000000',Math.max(8,r-2),'#38bdf8',2.4);
  }
  handleResultInput(action='',recordId='') {
    const ph=this.syncPhaseCursor();
    if(ph==='combat')return{type:'ignore',accepted:false};
    const ready=this.game.state.resultMs>=CONFIG.campaign.resultGuardMs;
    const isKey=typeof recordId==='string'&&recordId.startsWith('key:');
    const isActKey=recordId==='key:Space'||recordId==='key:Enter';
    if(ph==='result'){
      if(action==='weapon-0'||action==='weapon-1'){
        if(!ready)return{type:'guard',accepted:false};
        this.resetResultCursor();
        return{type:'committed',accepted:this.game.choose(Number(action.slice(7)))};
      }
      if(isKey){
        if(action==='digit-1'||action==='digit-2'){
          if(!ready)return{type:'guard',accepted:false};
          this.resetResultCursor();
          return{type:'committed',accepted:this.game.choose(Number(action.slice(6))-1)};
        }
        if(isActKey){
          if(!ready)return{type:'guard',accepted:false};
          const idx=this.offerFocus===1?1:0;
          this.resetResultCursor();
          return{type:'committed',accepted:this.game.choose(idx)};
        }
        if(action==='left'||action==='up'){
          this.resultCursorActive=true;this.offerFocus=0;
          return{type:'focus',focus:0};
        }
        if(action==='right'||action==='down'){
          this.resultCursorActive=true;this.offerFocus=1;
          return{type:'focus',focus:1};
        }
      }
      return{type:'ignore',accepted:false};
    }
    if(ph==='complete'){
      const wKeys=Object.keys(CONFIG.campaign.weapons);
      if(action==='replay'){if(!ready)return{type:'guard',accepted:false};this.resetResultCursor();return{type:'committed',accepted:this.game.replay()};}
      if(action.startsWith('loadout-')){if(!ready)return{type:'guard',accepted:false};return{type:'committed',accepted:this.game.selectLoadout(action.slice(8))};}
      if(action.startsWith('route-')){if(!ready)return{type:'guard',accepted:false};return{type:'committed',accepted:this.game.selectRoute(Number(action.slice(6)))};}
      if(isKey){
        if(/^digit-[1-4]$/.test(action)){
          if(!ready)return{type:'guard',accepted:false};
          const idx=Number(action.slice(6))-1;
          this.completeRow=0;this.completeCol=idx;
          const ok=this.game.selectLoadout(wKeys[idx]);
          return{type:ok?'committed':'locked',accepted:ok};
        }
        if(isActKey){
          if(!ready)return{type:'guard',accepted:false};
          if(this.completeRow===0){
            const ok=this.game.selectLoadout(wKeys[this.completeCol]);
            return{type:ok?'committed':'locked',accepted:ok};
          }
          if(this.completeRow===1){
            const ok=this.game.selectRoute(this.completeCol);
            this.completeRow=2;
            return{type:'committed',accepted:ok};
          }
          this.resetResultCursor();
          return{type:'committed',accepted:this.game.replay()};
        }
        if(action==='up'){
          this.completeCursorActive=true;
          if(this.completeRow===2){this.completeRow=1;this.completeCol=this.game.progress.harbor.route??0;}
          else if(this.completeRow===1){this.completeRow=0;this.completeCol=Math.max(0,wKeys.indexOf(this.game.state.weapon));}
          return{type:'focus',row:this.completeRow,col:this.completeCol};
        }
        if(action==='down'){
          this.completeCursorActive=true;
          if(this.completeRow===0){this.completeRow=1;this.completeCol=this.game.progress.harbor.route??0;}
          else if(this.completeRow===1){this.completeRow=2;this.completeCol=0;}
          return{type:'focus',row:this.completeRow,col:this.completeCol};
        }
        if(action==='left'||action==='right'){
          this.completeCursorActive=true;
          if(this.completeRow===0){
            this.completeCol=Math.max(0,Math.min(wKeys.length-1,this.completeCol+(action==='right'?1:-1)));
            if(ready&&this.game.progress.unlocked[wKeys[this.completeCol]])this.game.selectLoadout(wKeys[this.completeCol]);
            return{type:'focus',row:0,col:this.completeCol};
          }
          const rt=action==='left'?0:1;
          this.completeRow=1;this.completeCol=rt;
          if(ready)this.game.selectRoute(rt);
          return{type:'focus',row:1,col:rt};
        }
      }
    }
    return{type:'ignore',accepted:false};
  }
  prepareTroops() {
    if(typeof OffscreenCanvas!=='function'&&typeof document==='undefined'){this.troopSprites=[];return;}
    const density=Math.max(1,Math.ceil((this.art.c.canvas?.width??720)/720*.53*12/(12+CONFIG.battle.playerZ)));
    const palette=this.profile.palette;
    if(palette===this.spritePalette&&density===this.spriteDensity&&this.reduced===this.spriteReduced)return;
    this.spritePalette=palette;this.spriteDensity=density;this.spriteReduced=this.reduced;
    // Keep one readable captain silhouette. Repeating 24 crowns/wings hides the squad's motion.
    const recruitPalette={...palette,parts:{...palette.parts,head:'pilot',back:'none'}};
    // Draw the same procedural avatar once per gait pose. No downloaded sprites.
    // Match the largest projected soldier's pixel footprint, including high-DPR tablets.
    // A fixed 16-frame cache replaces hundreds of limb paths on every large-squad frame.
    this.troopSprites=Array.from({length:CONFIG.battle.spriteFrames},(_,i)=>{
      const surface=typeof OffscreenCanvas==='function'?new OffscreenCanvas(208*density,224*density):document.createElement('canvas');
      surface.width=208*density;surface.height=224*density;
      const context=surface.getContext('2d');context.setTransform(density,0,0,density,0,0);
      const tArt=new Art(context);
      tArt.ellipse(104,211,34,9,(palette.helmet??'#39cbd6')+'66');
      tArt.toy(104,210,1,{time:i/CONFIG.battle.spriteFrames*Math.PI*2*CONFIG.motion.avatarStrideMs,run:true,back:true,palette:recruitPalette});
      return surface;
    });
  }
  project(x,z,height=0) { const scale=12/(12+Math.max(-3,z));return {x:360+x*260*scale,y:300+770*scale-height*scale,s:scale}; }
  update(ms) {
    this.time+=ms;this.glow=Math.max(0,this.glow-ms);
    this.kick=Math.max(0,this.kick-ms);this.powerIntro=Math.max(0,this.powerIntro-ms);this.chainMs=Math.max(0,this.chainMs-ms);
    this.displaySquad+=(this.game.state.squad-this.displaySquad)*(1-Math.exp(-ms/140));
    const target=this.game.state.x,lag=target-this.squadX;
    this.squadX+=lag*(1-Math.exp(-ms/CONFIG.motion.squadFollowMs));
    const lean=this.reduced?0:Math.max(-CONFIG.motion.squadMaxLean,Math.min(CONFIG.motion.squadMaxLean,lag*.65));
    this.squadLean+=(lean-this.squadLean)*(1-Math.exp(-ms/CONFIG.motion.squadLeanMs));
    for(const p of this.particles){if(p.life<=0)continue;p.life=Math.max(0,p.life-ms);p.x+=p.vx*ms/1000;p.y+=p.vy*ms/1000;p.vy+=480*ms/1000;p.angle+=p.spin*ms/1000;}
    for(const r of this.rings)r.life=Math.max(0,r.life-ms);
    for(const p of this.popups){p.life=Math.max(0,p.life-ms);p.y-=ms*.045;}
    for(const p of this.impacts)p.life=Math.max(0,p.life-ms);
    for(const p of this.loot)p.life=Math.max(0,p.life-ms);
    for(const link of this.links)link.life=Math.max(0,link.life-ms);
    for(const p of this.debris){if(p.life<=0)continue;p.life=Math.max(0,p.life-ms);p.x+=p.vx*ms/1000;p.y+=p.vy*ms/1000;p.vy+=800*ms/1000;p.angle+=p.spin*ms/1000;}
  }
  handle(event) {
    if(!event)return;
    if(event.type==='arc-link')Object.assign(this.links[this.linkCursor++%this.links.length],{from:this.project(event.x,event.z,65),to:this.project(event.toX,event.toZ,65),life:140});
    const point=this.project(event.x??this.game.state.x,event.z??CONFIG.battle.playerZ,event.kind==='boss'?170:event.kind==='barrel'?90:65);
    if(event.type==='gate-win')this.glow=900;
    if(['power-up','supply-pickup','shield-block'].includes(event.type)){this.glow=900;this.powerIntro=1100;this.kick=130;}
    if(event.type==='hit'){
      this.totalImpacts+=1;
      // Merge rapid volleys per target so numbers stay crisp, and stagger sequence index so boss numbers never pile on one pixel!
      let p=this.impacts.find(p=>p.id===event.id&&p.life>(event.kind==='boss'?180:230));
      if(p){p.damage+=event.damage;p.x=point.x;p.y=point.y;}
      else{const seq=this.impactCursor++;p=this.impacts[seq%this.impacts.length];Object.assign(p,{id:event.id,seq,x:point.x,y:point.y,damage:event.damage,life:360,boss:event.kind==='boss',chain:event.chain});}
      // Every hit chips off cel-shaded armor shard debris (with Visor / Solar part color perks!)
      if(!this.reduced){
        const eq=this.profile?.equipped??{};
        const chip=this.debris[this.debrisCursor++%this.debris.length],ang=Math.random()*Math.PI*2;
        const perkShard=eq.head==='visor'?'#e879f9':eq.body==='solar'?'#ffbe0b':null;
        Object.assign(chip,{x:point.x,y:point.y,vx:Math.cos(ang)*145,vy:-120-Math.random()*110,size:11+Math.random()*8,angle:ang,spin:(Math.random()-.5)*11,life:520,color:perkShard??(event.kind==='enemy'?'#ff2a6d':event.kind==='boss'?'#ffbe0b':'#00f5d4')});
      }
    }
    if(['explode','armor-break','boss-slam'].includes(event.type)){
      this.totalBreaks+=1;this.kick=event.boss?240:event.type==='explode'?120:55;
      const colors=event.kind==='enemy'?['#ff2a6d','#7209b7','#ffbe0b']:event.kind==='crate'?['#00f5d4','#3b82f6','#ffffff']:['#ff2a6d','#ffbe0b','#00f5d4'];
      const count=this.reduced?3:event.boss?24:event.type==='armor-break'?5:12;
      for(let i=0;i<count;i++){
        const angle=Math.PI*2*i/count,speed=(event.boss?250:140)+Math.random()*180,p=this.debris[this.debrisCursor++%this.debris.length];
        Object.assign(p,{x:point.x,y:point.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-180,size:(event.boss?24:12)+Math.random()*18,angle,spin:(Math.random()-.5)*9,life:900,color:colors[i%3]});
      }
    }
    if(event.type==='explode'){
      if(event.combo>1){this.chain=event.combo;this.chainMs=1200;}

    }
    const count=event.type==='explode'?(event.boss?100:35):['gate-win','power-up','supply-pickup','shield-block'].includes(event.type)?50:event.type==='hit'?3:event.type==='bump'?15:0;
    for(let i=0;i<(this.reduced?Math.min(count,5):count);i++){
      const p=this.particles[this.cursor++%this.particles.length],angle=Math.random()*Math.PI*2,speed=90+Math.random()*(event.boss?420:230);
      Object.assign(p,{x:point.x,y:point.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-110,size:4+Math.random()*10,angle,spin:(Math.random()-.5)*12,life:CONFIG.battle.particleMs,
        color:(event.type==='gate-win'?['#73ffee','#fff6ad','#9facff']:['#ffcf62','#ff965d','#fff4bf','#9ce6ff'])[i%4]});
    }
    if(['explode','gate-win','power-up','boss-slam','supply-pickup','shield-block'].includes(event.type)){
      Object.assign(this.rings[this.ringCursor++%this.rings.length],{x:point.x,y:point.y,life:500,boss:event.boss});
      if(event.coins)Object.assign(this.popups[this.popupCursor++%this.popups.length],{x:point.x,y:point.y-60,life:950,text:'+'+event.coins});
    }
  }
  ocean() {
    this.art.cached('ocean',[0,0,720,1280],()=>this.paintOcean(),this.game.round?.theme+':'+spritesReady()+':'+Math.floor(this.time/50));
  }
  paintOcean() {
    ensureSprites();
    const a=this.art,c=a.c;
    const theme=this.game.campaign?this.game.round.theme:0;
    const hasPaintedSky=drawBg(c,theme===2?'bgSpace':'bgLobby',0,-38,720,560);
    if(!hasPaintedSky){
      c.fillStyle=a.gradient(0,0,0,650,[['#348fd2','#a3ebf1','#d4faf2'],['#6455a1','#ffbba7','#ffdfb0'],['#152e67','#5061b3','#c29fe1']][theme]);c.fillRect(0,0,720,1280);
      a.ellipse(596,267,48,48,'#fff4ba');a.ellipse(596,267,64,64,'#fff9d224');
      for(let i=0;i<5;i++){
        const x=(i*197+(this.reduced?0:this.time/1000*5))%920-100,y=210+i%3*45;
        a.rect(x,y,134,25,'#f1ffff98',16);a.rect(x+23,y-16,47,30,'#fff9',15);a.rect(x+62,y-8,47,24,'#fff9',13);
      }
    }else{
      c.fillStyle=['#0ea5e916','#fb71852c','#1e1b4b3e'][theme]??'#0ea5e916';
      c.fillRect(0,0,720,420);
      c.fillStyle=a.gradient(0,305,0,395,['#00000000',['#54c9e2','#8da8cb','#486fb0'][theme]??'#54c9e2']);
      c.fillRect(0,305,720,90);
    }
    c.fillStyle=a.gradient(0,365,0,1280,[['#54c9e2','#198fb6','#0f4c75'],['#8da8cb','#4d7db0','#1e3a6e'],['#486fb0','#284d8b','#112244']][theme]);c.fillRect(0,365,720,915);
    for(let i=0;i<30;i++){
      const phase=(i*91+this.time*.015)%910,y=375+phase,x=(i*157+Math.sin(this.time/1100+i)*18)%800-40;
      a.line([[x,y],[x+24+phase*.05,y]],i%3?'#b1f5eb32':'#d5ffff69',2+phase*.001);
    }
    a.poly([[0,378],[58,342],[117,366],[167,383]],'#3ea5ab');a.poly([[567,382],[633,348],[720,372],[720,398]],'#58b7bc');
    a.poly([[0,398],[84,373],[148,398]],'#7ed8c5');
    const parts=trainParts(this.profile?.data);
    if(!hasPaintedSky){
      a.rect(70,290,22,62,'#0b132b',4);
      a.rect(72,292,18,58,'#ffffff',2);a.rect(72,306,18,11,'#ff2a6d',1);a.rect(72,328,18,11,'#ff2a6d',1);
      a.ellipse(81,289,8,4,'#ffbe0b');
    }
    if(parts.beacon){
      const lx=hasPaintedSky?198:81,ly=hasPaintedSky?214:290;
      a.poly([[lx,ly],[lx+165,ly-34+Math.sin(this.time/700)*15],[lx+165,ly+26+Math.sin(this.time/700)*15]],'#fff6b544');
    }
    // Harbor Escort Speedboats & Floating Signal Buoys skimming across the ocean beside the bridge!
    for(const [side,by,spd]of[[-1,540,22],[1,660,18],[-1,820,26]]){
      const bx=side<0?48+Math.sin(this.time/900+by)*18:672+Math.cos(this.time/850+by)*18;
      const sy=390+((by+this.time*spd*.015)%680);
      a.ellipse(bx,sy+6,22,7,'#ffffff55');
      a.poly([[bx-16,sy],[bx+16,sy],[bx+11,sy+9],[bx-11,sy+9]],side<0?'#ff2a6d':'#ffbe0b','#0b132b',2);
      a.ellipse(bx,sy-3,6,3,'#00f5d4');
    }
  }
  deck() {
    const a=this.art,c=a.c;const distance=this.game.state.distance;
    const corner=(x,z)=>{const p=this.project(x,z);return[p.x,p.y];};
    a.poly([corner(-1.18,72),corner(1.18,72),corner(1.18,-3),corner(-1.18,-3)],'#a7b8ca','#0b132b',4);
    for(let i=0;i<29;i++){
      const z=(i*2.7+80-distance%2.7)%80-3,p=this.project(0,z);if(z>70)continue;
      const left=this.project(-1.16,z),right=this.project(1.16,z);
      a.line([[left.x,left.y+2*p.s],[right.x,right.y+2*p.s]],'#213a5238',Math.max(1,3*p.s));
      a.line([[left.x,left.y],[right.x,right.y]],'#eaf8ef99',Math.max(1,2*p.s));
      const next=this.project(0,z+.7);a.poly([[p.x-3*p.s,p.y],[p.x+3*p.s,p.y],[next.x+3*next.s,next.y],[next.x-3*next.s,next.y]],'#f6f0c1');
    }
    for(const railX of [-.38,.38]){
      const r0=this.project(railX,-2),r1=this.project(railX,70);
      a.line([[r0.x,r0.y],[r1.x,r1.y]],'#56748e88',4);
    }
    for(const side of [-1,1]){
      a.poly([corner(side*1.07,72),corner(side*1.18,72),corner(side*1.18,-3),corner(side*1.07,-3)],'#ffbe0b','#0b132b',2.5);
      const rail=[];
      for(let z=-3;z<=72;z+=2){const p=this.project(side*1.24,z,53);rail.push([p.x,p.y]);}
      a.line(rail,'#0b132b',11);a.line(rail,'#ff2a6d',6);
      for(let i=0;i<22;i++){
        const z=i*3.5-distance%3.5-2,p=this.project(side*1.24,z),top=this.project(side*1.24,z,53);
        a.line([[p.x,p.y],[top.x,top.y]],'#0b132b',7*p.s);
        a.line([[p.x,p.y],[top.x,top.y]],'#ff2a6d',4*p.s);
      }
      const cable=[];
      for(let z=-2;z<74;z+=1){
        const height=300+650*Math.abs(Math.cos((z+distance-10)/36*Math.PI));const p=this.project(side*1.25,z,height);cable.push([p.x,p.y]);
        if(z%3===0){const floor=this.project(side*1.25,z,50);a.line([[p.x,p.y],[floor.x,floor.y]],'#fff3b08f',Math.max(1,p.s*2));}
      }
      a.line(cable,'#0b132b',6);a.line(cable,'#ff2a6d',3);
    }
    // Keep bridge towers in the mid/far distance (z >= 14) so near crossbeams never cover the top HUD as a giant pink wall!
    const towers=[10-distance%36,46-distance%36,82-distance%36].filter(z=>z>=14&&z<75).sort((x,y)=>y-x);
    for(const z of towers){
      const l=this.project(-1.29,z),r=this.project(1.29,z),s=l.s,h=950*s,w=25*s;
      for(const p of[l,r]){
        a.rect(p.x-w*.65,p.y-h,w,h,'#e11d48',4*s,'#0b132b');
        a.rect(p.x-w,p.y-10*s,w*1.7,21*s,'#0b132b',2);
      }
      a.rect(l.x-w*.65,l.y-h,r.x-l.x+w,h*.08,'#ff2a6d',3,'#0b132b');
      a.rect(l.x,l.y-h+65*s,r.x-l.x,15*s,'#ffbe0b',2,'#0b132b');
    }
    // High-Speed Perspective Bridge Warp Streaks skimming toward the camera!
    if(!this.reduced){
      const fever=this.game.state.powerMs>0;
      c.save();c.globalAlpha=fever?.52:.3;
      for(let i=0;i<(fever?14:10);i++){
        const side=i%2?1:-1,laneX=side*(1.34+(i%3)*.16);
        const z=((48-(distance*(fever?2.6:1.9)+i*7.3)%50)+50)%50-2;
        const p0=this.project(laneX,z,24+(i%3)*26),p1=this.project(laneX,z+(fever?4.6:3.1),24+(i%3)*26);
        a.line([[p0.x,p0.y],[p1.x,p1.y]],fever?'#00f5d4':'#ffffff',Math.max(1.5,3.8*p0.s));
      }
      c.restore();
    }
    c.globalAlpha=1;
  }
  gate(gate) {
    const a=this.art,c=a.c;
    for(let i=0;i<2;i++){
      const p=this.project(i===0?-.55:.55,gate.z),s=p.s,w=261*s,h=213*s,x=p.x-w/2,y=p.y-h;
      const blue=i===gate.blueSide,bright=blue?'#00f5d4':'#ff2a6d',base=blue?'#0284c7':'#e11d48';
      a.ellipse(p.x,p.y+5*s,w*.56,16*s,'#17346328');
      a.rect(x,y,w,h,blue?'#00f5d432':'#ff2a6d31',10*s,'#0b132b');
      a.rect(x-8*s,y,16*s,h,base,5*s,'#0b132b');a.rect(x+w-8*s,y,16*s,h,base,5*s,'#0b132b');
      a.rect(x-12*s,y-6*s,w+24*s,42*s,base,9*s,'#0b132b');
      a.rect(x+9*s,y+44*s,w-18*s,82*s,'#0b132bf0',12*s,bright);
      a.label(gate.options[i].text,p.x,y+85*s,Math.max(18,49*s),'#fff8e7','#0b132b');
      c.save();c.globalAlpha=.85;
      a.poly([[p.x-22*s,p.y-56*s],[p.x,p.y-34*s],[p.x+22*s,p.y-56*s],[p.x+22*s,p.y-43*s],[p.x,p.y-21*s],[p.x-22*s,p.y-43*s]],bright,'#0b132b',2*s);c.restore();
    }
  }
  supply(entity) {
    const a=this.art,c=a.c,p=this.project(entity.x,entity.z),s=p.s;
    const shield=entity.rewardKind==='shield',crew=entity.rewardKind==='crew',color=shield?'#00f5d4':crew?'#ffbe0b':CONFIG.campaign.weapons[entity.weapon].color;
    c.save();c.translate(p.x,p.y);c.scale(s,s);
    a.ellipse(0,5,120,22,'#103e5544');
    a.rect(-115,-236,230,228,'#0b132b',28);
    a.rect(-109,-230,218,216,'#1e3a8a',24,color);
    a.rect(-98,-214,196,172,a.gradient(-98,-214,98,-42,['#0b132b','#1d4ed8']),18,color);
    if(crew){for(const dx of[-38,0,38])a.toy(dx,-75,.38,{time:this.time,run:!this.reduced,back:true,palette:this.profile.palette});a.label('+5',0,-166,38,'#fff3b5','#0b132b');}
    else if(shield){a.poly([[0,-195],[49,-177],[40,-118],[0,-91],[-40,-118],[-49,-177]],'#00f5d4','#0b132b',5);a.star(0,-151,25,'#ffffff');a.label('+2',0,-69,29,'#ddfff4','#0b132b');}
    else{c.save();c.scale(.65,.65);this.weaponIcon(entity.weapon,0,-130);c.restore();}
    a.rect(-111,-282,222,44,'#0b132b',14,color);a.label(crew?'지원병':shield?'실드':CONFIG.campaign.weapons[entity.weapon].name,0,-260,30,'#fff6d3','#0b132b');
    a.line([[-17,20],[0,35],[17,20]],color,7);c.restore();
  }
  crane(entity) {
    // Giant 2D Cel-Shaded Deep-Sea Squid Kraken Boss (대왕오징어 크라켄 보스) — Spearhead Triangular Squid Fins, Torpedo Mantle + Collar, Hooked Kraken Beak, 8 Pointed Arms & 2 Diamond-Clubbed Feeding Tentacles!
    const a=this.art,c=a.c,p=this.project(0,entity.z),s=p.s,m=this.game.harbor.state,round=this.game.state.round??0;
    const warning=this.game.state.attack?.phase==='warning',lift=warning?20+Math.sin(this.time/80)*6:0;
    const impact=(entity.hitMs??0)/CONFIG.battle.hitMs,dent=this.reduced?0:Math.sin(impact*Math.PI)*.14;
    const ratio=Math.max(0,Math.min(1,entity.hp/Math.max(1,entity.maxHp)));
    const stage=ratio<.34?3:ratio<.67?2:ratio<.92?1:0;
    const palettes=[
      ['#e11d48','#fb7185','#fda4af','#ffbe0b'], // 1-1 Crimson Giant Squid Kraken
      ['#7c3aed','#a855f7','#d8b4fe','#00f5d4'], // 1-2 Abyssal Violet Squid Kraken
      ['#ea580c','#fb923c','#fed7aa','#ffbe0b'], // 1-3 Magma Emperor Squid Kraken
    ];
    const [hull,hullLight,suckerCol,coreCol]=palettes[round]??palettes[0];
    const t=this.reduced?0:this.time;
    c.save();c.translate(p.x,p.y);
    if(!this.reduced&&impact>0)c.rotate(Math.sin(impact*10)*impact*.05);
    c.scale(s*(1+dent),s*(1-dent*.72));
    a.ellipse(0,8,265,38,'#06112455');

    // Helper to draw a seamless, single-polygon tapered Squid Arm or Diamond-Clubbed Feeding Tentacle (촉완) — ZERO lumpy sausage joints or closed nib lines!
    const drawSquidLimb=(pts,wStart,wEnd,col,cupSide=1,hasClub=false,recoil=false)=>{
      const mainCol=recoil?'#be123c':col;
      const leftPts=[],rightPts=[];
      for(let i=0;i<pts.length;i++){
        const pPrev=pts[Math.max(0,i-1)],pNext=pts[Math.min(pts.length-1,i+1)];
        const dx=pNext[0]-pPrev[0],dy=pNext[1]-pPrev[1],len=Math.hypot(dx,dy)||1;
        const nx=-dy/len,ny=dx/len;
        const hw=.5*(wStart+(wEnd-wStart)*(i/(pts.length-1)));
        leftPts.push([pts[i][0]+nx*hw,pts[i][1]+ny*hw]);
        rightPts.push([pts[i][0]-nx*hw,pts[i][1]-ny*hw]);
      }
      const tip=pts[pts.length-1],prev=pts[pts.length-2];
      const dx=tip[0]-prev[0],dy=tip[1]-prev[1],len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len,nx=-uy,ny=ux;
      if(hasClub){
        // Continuous Tapered Shaft flaring seamlessly into a Diamond Squid Tentacular Club (마름모 촉완 클럽)
        const clubLeft=[tip[0]-ux*8+nx*32,tip[1]-uy*8+ny*32];
        const clubTip=[tip[0]+ux*42,tip[1]+uy*42];
        const clubRight=[tip[0]-ux*8-nx*32,tip[1]-uy*8-ny*32];
        a.poly([...leftPts,clubLeft,clubTip,clubRight,...rightPts.reverse()],mainCol,'#0b132b',5.5);
        a.poly([
          [tip[0]-ux*14,tip[1]-uy*14],
          [tip[0]-ux*6+nx*18,tip[1]-uy*6+ny*18],
          [tip[0]+ux*26,tip[1]+uy*26],
          [tip[0]-ux*6-nx*18,tip[1]-uy*6-ny*18]
        ],hullLight);
      }else{
        // Continuous Tapered Squid Arm tapering smoothly to a single sharp whip point
        const sharpTip=[tip[0]+ux*26,tip[1]+uy*26];
        a.poly([...leftPts,sharpTip,...rightPts.reverse()],mainCol,'#0b132b',5.5);
      }
      // Suction cups along the inner edge of the squid arm
      for(let i=1;i<pts.length-1;i++){
        const [x,y]=pts[i];
        const w=wStart+(wEnd-wStart)*(i/(pts.length-1));
        const r=Math.max(5.5,w*.32);
        const cx=x+cupSide*(w*.48),cy=y+r*.2;
        a.ellipse(cx,cy,r+2.8,r*.85+2.8,'#0b132b');
        a.ellipse(cx,cy,r,r*.85,suckerCol);
        a.ellipse(cx+cupSide,cy,r*.42,r*.36,hull);
      }
      if(hasClub){
        for(const [ox,oy,cr]of[[-9,-4,7],[9,-4,7],[0,13,8]]){
          a.ellipse(tip[0]+ox,tip[1]+oy,cr+2.5,cr+2.5,'#0b132b');
          a.ellipse(tip[0]+ox,tip[1]+oy,cr,cr,suckerCol);
          a.ellipse(tip[0]+ox,tip[1]+oy,cr*.45,cr*.45,hull);
        }
      }
    };

    // 1. Six Writhing Background/Side Squid Arms (pointed whip tips)
    for(const side of[-1,1]){
      const w1=Math.sin(t/180+side)*14,w2=Math.cos(t/220+side*2)*16;
      // Upper squid arm
      drawSquidLimb([
        [side*88,-335-lift],
        [side*172,-378+w1*.5-lift],
        [side*238,-422+w1-lift],
        [side*278,-475+w2-lift]
      ],30,13,hull,side,false,false);
      // Mid squid arm
      drawSquidLimb([
        [side*106,-292-lift],
        [side*196,-308-w2*.5-lift],
        [side*264,-342-w2-lift],
        [side*304,-385+w1-lift]
      ],32,13,hullLight,side,false,false);
      // Lower-side squid arm
      drawSquidLimb([
        [side*112,-256-lift],
        [side*202,-248+w1*.4-lift],
        [side*268,-268+w2*.6-lift]
      ],28,12,hull,side,false,false);
    }

    // 2. Two Extra-Long Front Feeding Tentacles with Flared Diamond Tentacular Clubs (대왕오징어 촉완 2개!)
    for(const side of[-1,1]){
      const broken=m.locksBroken>=(side<0?1:2);
      const jitter=!this.reduced&&(broken||stage>=2)?Math.sin(t/50+side)*8:Math.sin(t/240+side)*5;
      drawSquidLimb([
        [side*104,-242-lift],
        [side*188+jitter,-202-lift],
        [side*226+jitter,-142-lift*.5],
        [side*202+jitter,-82]
      ],36,18,hull,-side,true,broken);
    }

    // 3. 2D Hand-Illustrated Giant Kraken Boss ('kraken' sprite) with Boss Aura, Hit Flash & Crown HP Pill (Procedural Fallback preserved)
    const auraCol=['#f43f5e44','#a855f752','#fb923c52'][round]??'#f43f5e44';
    a.ellipse(0,-372-lift,168+Math.sin(t/180)*8,192,auraCol);
    const drewKrakenSprite=drawSpriteFit(c,'kraken',0,-374-lift,404);
    if(!drewKrakenSprite){
      const finFlap=Math.sin(t/165)*7;
      a.poly([[0,-578-lift],[194,-462+finFlap-lift],[126,-398+finFlap*.5-lift],[0,-422-lift],[-126,-398+finFlap*.5-lift],[-194,-462+finFlap-lift]],hullLight,'#0b132b',6);
      a.poly([[0,-568-lift],[78,-496-lift],[118,-396-lift],[98,-318-lift],[-98,-318-lift],[-118,-396-lift],[-78,-496-lift]],hull,'#0b132b',6);
      a.poly([[-118,-312-lift],[118,-312-lift],[132,-256-lift],[88,-226-lift],[-88,-226-lift],[-132,-256-lift]],hull,'#0b132b',6);
      for(const side of[-1,1]){
        const ex=side*62,ey=-274-lift,eyeColor=m.weakMs?'#00f5d4':warning||impact>.35?'#ffbe0b':coreCol;
        a.ellipse(ex,ey,34,29,'#0b132b');a.ellipse(ex,ey,23,19,eyeColor);a.ellipse(ex-side*3,ey,7.5,16,'#0b132b');
      }
      a.poly([[-46,-558-lift],[-58,-598-lift],[-18,-576-lift],[0,-610-lift],[18,-576-lift],[58,-598-lift],[46,-558-lift]],'#ffbe0b','#0b132b',4.5);
    }else if(round>0){
      // Subtle round-specific Abyssal Violet / Magma Gold energy crest ring around the Kraken Boss
      c.save();c.strokeStyle=coreCol;c.lineWidth=4.5;c.globalAlpha=.68;
      c.beginPath();c.ellipse(0,-374-lift,146,174,0,0,Math.PI*2);c.stroke();c.restore();
    }
    if(m.weakMs>0){
      c.save();c.strokeStyle='#00f5d4';c.lineWidth=6;c.globalAlpha=.8;
      c.beginPath();c.arc(0,-372-lift,142+Math.sin(t/70)*8,0,Math.PI*2);c.stroke();c.restore();
    }
    if(impact>.15){
      a.star((Math.sin(t)*45),-350-lift,34*impact,'#fff3b0');
      a.star(-(Math.cos(t)*38),-410-lift,22*impact,'#ffffff');
    }

    // Boss HP Pill mounted cleanly above the Kraken's Golden Crown (-596) so the 2D art stays 100% unobstructed!
    a.rect(-66,-610-lift,132,40,'#0b132b',20,coreCol);
    a.label(Math.ceil(entity.hp),0,-590-lift,26,'#ffffff','#0b132b');

    // 6. Captured Starlight Express Train & Coiling Squid Arms wrapping the train!
    const trainY=-52+Math.sin(t/350)*5;
    if(round===0)train(a,0,trainY,.82,{time:t,held:m.locksBroken<2});
    else wagon(a,0,trainY,1.6,t,round===2);
    if(m.locksBroken<2){
      for(const side of[-1,1]){
        if(side>0||m.locksBroken===0){
          drawSquidLimb([
            [side*72,-226-lift],
            [side*104,-172],
            [side*88,trainY-78],
            [side*54,trainY-32]
          ],22,10,hullLight,side,false,false);
        }
      }
    }
    c.restore();
  }
  barrel(entity) {
    const a=this.art,c=a.c,p=this.project(entity.x,entity.z),boss=entity.kind==='boss';
    const bossStyle=this.game.campaign?this.game.round.theme:2;
    const bossColors=[['#1e3a8a','#00f5d4','#0b132b'],['#4c1d95','#ff2a6d','#0b132b'],['#1f2d50','#ffbe0b','#0b132b']][bossStyle];
    const s=p.s,w=(boss?430:184)*s,h=(boss?340:192)*s,x=p.x-w/2,y=p.y-h;
    const impact=entity.hitMs/CONFIG.battle.hitMs;
    const dent=this.reduced?0:Math.sin(impact*Math.PI)*.15;
    c.save();c.translate(p.x,p.y);c.rotate(this.reduced?0:Math.sin(impact*9)*impact*.045);c.scale(1+dent,1-dent*.7);c.translate(-p.x,-p.y);
    a.ellipse(p.x,p.y+8*s,w*.61,19*s,'#14304748');
    a.rect(x-4*s,y+6*s,w+8*s,h-4*s,'#0b132b',24*s);
    a.rect(x,y+10*s,w,h-10*s,a.gradient(x,y,x+w,y,boss?bossColors:['#1e293b','#334155','#0f172a']),20*s,boss?bossColors[1]:'#4cc9f0');
    for(const dy of [h*.26,h*.79]){
      a.rect(x-5*s,y+dy,w+10*s,14*s,boss?'#ff2a6d':'#00f5d4',4*s,'#0b132b');
    }
    if(entity.explosive){
      a.rect(x+9*s,y+h*.64,w-18*s,20*s,'#ffbe0b',4*s,'#0b132b');
    }
    a.rect(x+w*.12,y+h*.36,w*.76,h*.32,'#0b132b',10*s,boss?bossColors[1]:'#ffbe0b');
    a.label(Math.ceil(entity.hp),p.x,y+h*.52,Math.max(18,(boss?78:62)*s)*(1+impact*.13),'#fff1c4','#0b132b');
    a.rect(x+w*.1,y+h*.87,w*.8,8*s,'#0b132b',4*s);a.rect(x+w*.1,y+h*.87,w*.8*Math.max(0,entity.hp/entity.maxHp),8*s,'#ffbe0b',4*s);
    c.restore();
  }
  crate(entity) {
    const a=this.art,c=a.c,p=this.project(entity.x,entity.z),s=p.s;
    const impact=(entity.hitMs??0)/CONFIG.battle.hitMs,dent=this.reduced?0:Math.sin(impact*Math.PI)*.18;
    const ratio=Math.max(0,Math.min(1,entity.hp/Math.max(1,entity.maxHp)));
    const bob=this.reduced?0:Math.sin(this.time/140)*5*s;
    a.ellipse(p.x,p.y+5*s,93*s,21*s,'#00f5d43b');
    c.save();c.translate(p.x,p.y-bob);
    if(!this.reduced&&impact>0)c.rotate(Math.sin(impact*10)*.07);
    c.scale(s*(1+dent),s*(1-dent*.75));
    a.rect(-84,-164,168,158,'#0b132b',24);
    a.rect(-78,-158,156,146,impact>.25?'#00f5d4':'#0284c7',20,'#4cc9f0');
    a.rect(-65,-140,131,116,'#0b132b',14,ratio<.5?'#ffbe0b':'#00f5d4');
    if(ratio<.7)a.line([[-58,-126],[-18,-92],[-42,-54]],'#ffbe0b',5);
    if(ratio<.4)a.line([[56,-118],[14,-82],[44,-44]],'#00f5d4',5);
    a.poly([[10,-132],[-35,-72],[-5,-72],[-19,-31],[40,-94],[9,-94]],'#ffbe0b','#0b132b',3.5);
    a.label(Math.ceil(entity.hp),0,-82,34,'#ffffff','#0b132b');
    a.rect(-78,-16,157*ratio,11,'#ffbe0b',4);
    c.restore();
  }
  enemy(entity) {
    // 2D Hand-Illustrated Raiders ('viper' / 'slime' / 'bat' sprites) with Recoil Squash, Hit Sparks & Procedural Fallback
    ensureSprites();
    const a=this.art,c=a.c,p=this.project(entity.x,entity.z),s=p.s;
    const impact=(entity.hitMs??0)/CONFIG.battle.hitMs;
    const ratio=Math.max(0,Math.min(1,entity.hp/Math.max(1,entity.maxHp)));
    const damaged=ratio<.55;
    const bounce=Math.sin(this.time/95+entity.id)*3.5*s-(this.reduced?0:Math.sin(impact*Math.PI)*20*s);
    const walk=this.reduced?0:Math.sin(this.time/80+entity.id)*10;
    const monKey=['viper','slime','bat'][(entity.id+(this.game.state.round??0))%3];
    c.save();c.translate(p.x,p.y+bounce);c.scale(s*(1+impact*.18),s*(1-impact*.14));
    a.ellipse(0,4,46,13,'#08182e55');
    if(!drawSpriteFit(c,monKey,0,-52,108,walk*.012)){
      for(const side of[-1,1]){
        const liftA=side>0?walk:-walk,liftB=side>0?-walk:walk;
        a.line([[side*22,-26],[side*46,-38+liftA],[side*52,-4+liftA*.5]],'#0b132b',11);
        a.line([[side*22,-26],[side*46,-38+liftA],[side*52,-4+liftA*.5]],'#4a356b',6);
        a.line([[side*18,-18],[side*38,-22+liftB],[side*42,4+liftB*.5]],'#0b132b',10);
        a.line([[side*18,-18],[side*38,-22+liftB],[side*42,4+liftB*.5]],'#ff2a6d',5);
      }
      a.ellipse(0,-42,43,37,'#0b132b');
      a.ellipse(0,-42,38,32,'#281e3d');
      a.rect(-28,-54,56,20,'#0b132b',10,'#ff2a6d');
    }
    if(impact>.15){
      a.star(0,-52,24*impact,'#fff3b0');
      a.star(0,-52,12*impact,'#ffffff');
    }
    // HP Bar
    a.rect(-34,-116,68,12,'#0b132b',6);
    a.rect(-31,-113,62*ratio,6,damaged?'#ff2a6d':'#ffbe0b',3);
    c.restore();
  }
  squad() {
    const a=this.art,c=a.c,s=this.game.state;
    this.prepareTroops();
    const count=Math.max(1,Math.min(CONFIG.battle.maxVisibleSquad,Math.round(this.displaySquad)));
    for(let i=count-1;i>=0;i--){
      const row=Math.floor(i/5),col=i%5,columns=Math.min(5,count-row*5);
      // The lead soldier stays on the input/collision position. Only rear rows lag visually.
      const follow=this.reduced?s.x:s.x+(this.squadX-s.x)*Math.min(1,row*.3);
      const p=this.project(follow+(col-(columns-1)/2)*.14,CONFIG.battle.playerZ+row*.82);
      const bob=this.reduced?0:Math.abs(Math.sin(this.time/100+i*.8))*3-s.recoilMs/65*3;
      if(this.glow>0){c.save();c.globalAlpha=this.glow/900*.45;a.ellipse(p.x,p.y,30*p.s,10*p.s,'#ffe893');c.restore();}
      const scale=.53*p.s;
      const phase=this.reduced?0:Math.floor((this.time+i*51)/(Math.PI*2*CONFIG.motion.avatarStrideMs)*CONFIG.battle.spriteFrames)%CONFIG.battle.spriteFrames;
      c.save();c.translate(p.x,p.y);c.rotate(this.reduced?0:this.squadLean);c.translate(-p.x,-p.y);
      if(i===Math.floor(Math.min(5,count)/2)){
        const eq=this.profile?.equipped??{};
        if(eq.body==='armor'||eq.body==='solar'){
          c.save();c.strokeStyle=eq.body==='solar'?'#ffbe0b':'#00f5d4';c.lineWidth=3*p.s;
          c.beginPath();c.ellipse(p.x,p.y-4*p.s,36*p.s,13*p.s,0,0,Math.PI*2);c.stroke();c.restore();
        }
        a.toy(p.x,p.y-bob,scale*1.1,{time:this.time,run:true,back:true,turn:this.squadLean*3,jump:s.recoilMs/65*.28,palette:this.profile.palette});
      }
      else c.drawImage(this.troopSprites[phase],p.x-104*scale,p.y-bob-210*scale,208*scale,224*scale);
      if(this.glow>0)a.star(p.x+39*scale,p.y-bob-156*scale,10*scale,'#fff4a5');
      const eq=this.profile?.equipped??{};
      const powered=s.powerMs>0,weaponId=s.weapon??'pulse',wColor=powered?'#00f5d4':eq.head==='visor'?'#e879f9':CONFIG.campaign.weapons[weaponId]?.color??'#ffbe0b';
      if(i<Math.min(5,count)){
        const gx=p.x+16*p.s,gy=p.y-42*p.s+s.recoilMs/65*3;
        a.ellipse(gx,gy,8*p.s,8*p.s,'#0b132b');
        a.ellipse(gx,gy,5.5*p.s,5.5*p.s,wColor);
        if(s.recoilMs>34){
          a.star(gx,gy-12*p.s,(powered?20:14)*p.s,powered?'#00f5d4':'#ffbe0b');
          a.star(gx,gy-12*p.s,8*p.s,'#ffffff');
        }
      }
      c.restore();
    }
    const center=this.project(s.x,CONFIG.battle.playerZ);
    if(this.game.harbor?.state.shields){a.ellipse(center.x,center.y-45,105,100,'#00f5d422','#00f5d4');a.rect(center.x+58,center.y+23,62,34,'#0b132b',15,'#00f5d4');a.label('◆ '+this.game.harbor.state.shields,center.x+89,center.y+41,21,'#00f5d4','#0b132b');}
    a.rect(center.x-44,center.y+20,88,39,'#0b132bf0',18,'#00f5d4');a.label(s.squad,center.x,center.y+40,s.squad>999?21:28,'#ffffff','#0b132b');
  }
  effects() {
    const a=this.art,c=a.c;
    for(const link of this.links){if(link.life<=0)continue;c.save();c.globalAlpha=link.life/140;const f=link.from,t=link.to;const path=[[f.x,f.y],[(f.x+t.x)/2-10,(f.y+t.y)/2-12],[(f.x+t.x)/2+10,(f.y+t.y)/2+12],[t.x,t.y]];a.line(path,'#77caff',8);a.line(path,'#e6ffff',3);c.restore();}
    for(const ring of this.rings){if(ring.life<=0)continue;const t=1-ring.life/500;c.save();c.globalAlpha=(1-t)*.7;c.strokeStyle='#fff4ab';c.lineWidth=7*(1-t)+1;c.beginPath();c.ellipse(ring.x,ring.y,(15+t*(ring.boss?240:100)),(10+t*60),0,0,Math.PI*2);c.stroke();c.restore();}
    for(const p of this.particles){if(p.life<=0)continue;c.save();c.globalAlpha=Math.min(1,p.life/240);c.translate(p.x,p.y);c.rotate(p.angle);a.rect(-p.size/2,-p.size/2,p.size,p.size,p.color,1);a.rect(-p.size/2,-p.size/2,p.size,2,'#fff7',1);c.restore();}
    for(const p of this.debris){
      if(p.life<=0)continue;
      c.save();c.globalAlpha=Math.min(1,p.life/260);
      c.translate(p.x,p.y);c.rotate(this.reduced?0:p.angle);
      const r=p.size*.55;
      a.poly([[0,-r],[r*.85,0],[0,r],[-r*.85,0]],p.color,'#0b132b',2.5);
      c.restore();
    }
    for(const p of this.impacts){
      if(p.life<=0)continue;const t=1-p.life/360,size=(p.boss?30:26)*(1+Math.sin(Math.min(1,t*4)*Math.PI)*.32);
      c.save();c.globalAlpha=Math.min(1,p.life/100);
      const eq=this.profile?.equipped??{},sparkCol=p.chain?'#00f5d4':eq.head==='visor'?'#e879f9':'#ffbe0b';
      if(t<.45){c.save();c.translate(p.x,p.y);c.rotate(t*2);for(let i=0;i<4;i++){c.rotate(Math.PI/2);a.poly([[5,0],[25+12*t,-6],[18,2],[32+12*t,6]],sparkCol);}c.restore();}
      const seq=p.seq??p.id,side=seq%2?1:-1,tier=Math.floor(seq/2)%2;
      const labelX=p.x+(p.boss?side*(156+tier*28):side*48);
      const labelY=p.y-(p.boss?88+tier*42:31)-t*46;
      a.label('−'+Math.ceil(p.damage),labelX,labelY,size,sparkCol,'#0b132b');c.restore();
    }
    for(const p of this.popups){if(p.life<=0)continue;c.save();c.globalAlpha=Math.min(1,p.life/250);a.label(p.text,p.x,p.y,37,'#ffbe0b','#0b132b');c.restore();}
  }
  danger() {
    const attack=this.game.state.attack;if(!attack)return;
    const a=this.art,c=a.c,left=attack.lane===2?-.35:attack.lane===0?-1.04:.04,right=attack.lane===2?.35:attack.lane===0?-.04:1.04;
    const corner=(x,z)=>{const p=this.project(x,z);return[p.x,p.y];};
    const warning=attack.phase==='warning';
    // Cap warning lane at z=7.2 so it stays on the bridge deck in front of the boss and never covers the captured train!
    a.poly([corner(left,7.2),corner(right,7.2),corner(right,-1),corner(left,-1)],warning?'#ff2a6d44':'#ffbe0b88','#ffbe0b',3);
    for(let z=0;z<7;z+=1.8){const l=this.project(left,z),r=this.project(right,z+.5);a.line([[l.x,l.y],[r.x,r.y]],warning?'#ffe9a776':'#fff1bd',4);}
    const p=this.project(attack.lane===2?0:attack.lane===0?-.55:.55,4,12);
    a.ellipse(p.x,p.y+12,68*p.s,20*p.s,warning?'#ff3b3066':'#fff0ad88');
    if(warning){
      a.rect(p.x-31,p.y-80,62,62,'#4c0519eb',15,'#ffd59b');a.text('!',p.x,p.y-48,47,'#ffefae');
      for(const direction of attack.lane===2?[-1,1]:[attack.lane===0?1:-1])a.line([[p.x,p.y+4],[p.x+direction*100,p.y+4],[p.x+direction*82,p.y-10]],'#fff3bd',7);
      a.rect(p.x-30,p.y-10,60*(attack.remainingMs/this.game.rules.bossWarningMs),5,'#ffe693',2);
      a.rect(p.x-78,p.y-116,156,28,'#3a1728f0',10,'#ffd59b');
      a.text('촉수 강타! 옆 선로로!',p.x,p.y-102,13.5,'#fff2bd');
    }else{
      c.save();c.globalAlpha=attack.remainingMs/CONFIG.battle.bossSlamMs;
      const t=1-c.globalAlpha;const front=this.project(attack.lane===2?0:attack.lane===0?-.55:.55,2.2),fs=front.s;
      // Giant Crimson Squid Tentacular Club (대왕오징어 마름모 촉완) slamming down onto the bridge deck!
      a.ellipse(front.x,front.y,60+t*170,22+t*65,'#ff2a6d88');
      a.line([[front.x+16*fs,front.y-165*fs],[front.x-4*fs,front.y-75*fs]],'#0b132b',42*fs);
      a.line([[front.x+16*fs,front.y-165*fs],[front.x-4*fs,front.y-75*fs]],'#e11d48',26*fs);
      a.poly([
        [front.x-4*fs,front.y-92*fs],
        [front.x+44*fs,front.y-42*fs],
        [front.x+4*fs,front.y+14*fs],
        [front.x-44*fs,front.y-42*fs]
      ],'#e11d48','#0b132b',6*fs);
      a.poly([
        [front.x-4*fs,front.y-76*fs],
        [front.x+26*fs,front.y-42*fs],
        [front.x+4*fs,front.y-2*fs],
        [front.x-26*fs,front.y-42*fs]
      ],'#fb7185');
      for(const [cx,cy,cr]of[[-10,-52,9],[12,-46,9],[0,-24,10]]){
        a.ellipse(front.x+cx*fs,front.y+cy*fs,(cr+3)*fs,(cr+3)*fs,'#0b132b');
        a.ellipse(front.x+cx*fs,front.y+cy*fs,cr*fs,cr*fs,'#fda4af');
      }
      c.restore();
    }
  }
  lootEffects() {
    const a=this.art,c=a.c;
    for(const p of this.loot){if(p.life<=0)continue;const t=1-p.life/p.duration,e=t*t;
      const x=p.x+(566-p.x)*e+Math.sin(t*Math.PI)*p.offset,y=p.y+(55-p.y)*e-Math.sin(t*Math.PI)*100;
      c.save();c.globalAlpha=Math.min(1,p.life/80);a.coin(x,y,(.45+Math.sin(t*Math.PI)*.17));c.restore();
    }
  }
  hud(canHome) {
    // Last War: Survival / Mob Control Minimalist Diegetic HUD (Zero giant dark-navy boxes blocking the top 400px of the screen!)
    const a=this.art,c=a.c,s=this.game.state;
    a.home(canHome);
    // Compact Floating Coin Pill in Top-Right
    a.rect(532,26,164,58,'#0b132b',29);
    a.rect(535,29,158,52,'#1e293b',26,'#ffbe0b');
    a.coin(566,55,.58);
    a.counter(this.profile.coins,634,56,92,26,'#ffbe0b');
    // Clean Floating Top-Center Stage & Boss Progress Bar
    const boss=this.game.entities.find(entity=>entity.kind==='boss');
    const title=boss?(this.game.harbor?['1-1 대왕 크라켄 보스','1-2 심해 크라켄 보스','1-3 제왕 크라켄 보스'][s.round]:'보스전')
      :(this.game.campaign?'하늘 항구 '+(s.round+1)+'/3 · '+this.game.round.title:'웨이브 '+s.wave);
    a.rect(134,24,372,34,'#0b132be6',17,'#38bdf866');
    a.label(title,320,41,21,'#ffffff','#0b132b');
    a.rect(158,64,324,18,'#0b132b',9);
    a.rect(162,67,316*(boss?boss.hp/boss.maxHp:Math.min(1,s.waveMs/this.game.rules.bossAtMs)),12,boss?'#ff2a6d':'#00f5d4',6);
    if(boss&&this.game.harbor){
      const locksBroken=this.game.harbor.state.locksBroken??2;
      for(const [idx,lx]of[[0,136],[1,504]]){
        const intact=locksBroken<=idx;
        a.ellipse(lx,73,14,14,'#0b132b');
        a.ellipse(lx,73,11,11,intact?'#fbbf24':'#00f5d4');
        a.text(intact?'×':'✓',lx,74,13,'#0b132b');
      }
    }
    if(this.game.harbor){
      const hm=this.game.harbor.state;
      const needBoltHint=boss&&(hm.locksBroken??0)<2&&boss.hp<=Math.max(30,boss.maxHp*.35);
      const sigText=needBoltHint?'★ 양쪽 주황색 연결 볼트를 먼저 사격하세요!':(hm.signalMs>0?hm.signal:'');
      if(sigText){
        c.save();
        c.globalAlpha=needBoltHint?1:Math.min(1,hm.signalMs/260);
        a.rect(116,162,488,38,'#0b132be8',19,needBoltHint?'#ff9f1c':'#00f5d4',2.8);
        a.counter(sigText,360,181,456,16.5,needBoltHint?'#fde047':'#ffffff');
        c.restore();
      }
    }
    if(s.bannerMs>0){
      c.save();c.globalAlpha=Math.min(1,s.bannerMs/260);
      const clear=s.banner==='CLEAR!'||s.banner==='클리어!';
      a.label(s.banner,360,210,clear?56:48,clear?'#ffbe0b':s.gateResult?.change>=0?'#00f5d4':'#ff2a6d','#0b132b');
      if(clear)a.label('+'+CONFIG.battle.bossCoins+' 코인!',360,262,28,'#fff4ac','#0b132b');
      c.restore();
    }
    if(this.chainMs>0&&this.chain>1){
      c.save();c.globalAlpha=Math.min(1,this.chainMs/220);
      a.label('★ 연쇄 ×'+this.chain,360,1048,26,'#ffbe0b','#0b132b');
      c.restore();
    }
    // Single Compact Weapon Fever Pill at the bottom edge (leaves the bridge 100% open!)
    const powered=s.powerMs>0,charge=powered?s.powerMs/CONFIG.battle.powerMs:s.charge/CONFIG.battle.chargeKills;
    a.rect(220,1206,280,48,'#0b132be6',24,powered?'#00f5d4':'#ffbe0b');
    a.label(powered?'★ 스타 피버 발동!':(CONFIG.campaign.weapons[s.weapon]?.name??'스타포')+' · 피버 '+s.charge+'/'+CONFIG.battle.chargeKills,360,1223,16,powered?'#00f5d4':'#ffffff','#0b132b');
    a.rect(254,1239,212,6,'#1e293b',3);a.rect(254,1239,212*charge,6,powered?'#00f5d4':'#ffbe0b',3);
  }
  weaponIcon(id,x,y,rank=1) {
    const a=this.art,c=a.c,color=CONFIG.campaign.weapons[id].color;
    c.save();c.translate(x,y);a.ellipse(0,55,75,16,'#071f414d');
    a.rect(-42,-35,84,72,'#0b132b',16);
    a.rect(-38,-31,76,64,'#1e3a8a',13,color);
    const lanes=id==='spread'?[-35,0,35]:[0];
    for(const lane of lanes){
      a.rect(lane-11,-82,22,74,'#0b132b',8);
      a.rect(lane-8,-79,16,68,color,6);
      const t=(this.time/5+lane+100)%68;a.line([[lane,-89-t],[lane,-105-t]],color,id==='pierce'?9:5);
    }
    if(id==='arc')a.line([[-55,-107],[-17,-92],[-27,-127],[21,-113],[39,-143]],'#00f5d4',5);
    for(let i=0;i<rank;i++)a.star(-10+i*23,10,11,'#ffbe0b');c.restore();
  }
  result(canHome) {
    ensureSprites();
    this.syncPhaseCursor();
    const a=this.art,c=a.c,s=this.game.state,complete=s.phase==='complete';
    if(!drawBg(c,'bgSpace',0,0,720,1280)){
      c.fillStyle=a.gradient(0,0,720,1280,['#112c51','#352e6e','#142744']);c.fillRect(0,0,720,1280);
    }else{
      a.rect(0,0,720,1280,'#0f172a88');
    }
    for(let i=0;i<25;i++)a.star((i*173+30)%720,(i*227+this.time*.015)%1280,3+i%4,'#d6d4ff44');
    a.home(canHome);a.label('하늘 항구',390,52,31,'#fff1be','#0b132b');
    a.line([[155,189],[565,189]],'#0b132b',11);
    a.line([[155,189],[565,189]],'#4cc9f0',6);
    for(let i=0;i<3;i++){
      const x=155+i*205,done=i<this.game.progress.cleared;
      a.ellipse(x,189,36,36,'#0b132b');
      a.ellipse(x,189,31,31,done?'#ffbe0b':'#1e3a8a');
      if(done){a.star(x,189,21,'#0b132b');a.star(x,189,17,'#ffffff');}
      else a.label(i+1,x,189,25,'#96b8de','#0b132b');
      a.label('1-'+(i+1),x,244,18,done?'#ffbe0b':'#9cb9da','#0b132b');
    }
    a.label(complete?'하늘 항구 탈환 완료!':'1-'+(s.round+1)+' 별빛특급 파츠 탈환!',360,330,43,'#fff2c2','#0b132b');
    a.label(this.game.harbor?CONFIG.harbor.recovered[s.round]:complete?'항구 배지를 획득했어':this.game.round.title,360,385,25,'#00f5d4','#0b132b');
    a.ellipse(360,582,170,38,'#0b132b');
    a.ellipse(360,578,160,32,'#3b82f6');
    a.ellipse(360,574,136,24,'#00f5d4');
    if(this.game.harbor){
      const parts=trainParts(this.profile.data);
      train(a,complete?445:372,552,.78,{time:this.time,cars:s.round,beacon:parts.beacon,coach:parts.coach,reactor:parts.reactor,complete:parts.complete});
      cocoToy(a,178,562,.62,this.time);
      picoToy(a,568,560,.58,this.time);
    }
    else if(complete){a.poly([[360,430],[435,469],[422,548],[360,587],[298,548],[285,469]],'#ffbe0b','#0b132b',5);a.star(360,507,42,'#ffffff');}
    else a.toy(350,568,.92,{time:this.time,palette:this.profile.palette});
    a.rect(67,620,586,120,'#0b132b',28);
    a.rect(70,623,580,114,'#162d54',26,'#00f5d4');
    a.coin(126,670,.9);a.label('+'+s.roundCoins,242,671,38,'#ffbe0b','#0b132b');
    a.text('최다 부대',492,651,18,'#b4cfec');a.label(s.roundMaxSquad,492,688,34,'#00f5d4','#0b132b');
    a.text(s.firstReward?'첫 클리어 보너스 +'+s.firstReward+' 포함':'보관 완료',275,712,16,'#a8d9d1');
    const ready=s.resultMs>=CONFIG.campaign.resultGuardMs;
    if(this.game.harbor){const m=this.game.harbor.state;['연쇄 4','상자 2','공격 회피'].forEach((label,i)=>{const x=153+i*207,done=!!(m.medals&(1<<i));a.star(x-58,763,14,'#0b132b');a.star(x-58,763,11,done?'#ffbe0b':'#65758e');a.label(label,x,764,17,done?'#fff0bf':'#a4b5cc','#0b132b');});}
    if(complete){
      for(const [i,id]of Object.keys(CONFIG.campaign.weapons).entries()){
        const x=36+i*166,unlocked=this.game.progress.unlocked[id],chosen=s.weapon===id,color=CONFIG.campaign.weapons[id].color;
        a.rect(x-2,798,154,79,'#0b132b',20);
        a.rect(x,800,150,75,chosen?'#1e3a8a':'#162d54',18,chosen?color:'#475569');
        a.label(unlocked?CONFIG.campaign.weapons[id].name:'잠김',x+75,837,24,unlocked?color:'#cbd5e1','#0b132b');
      }
      a.label('다음에는 어떤 길로 갈까?',360,913,23,'#c3dfed','#0b132b');
      CONFIG.harbor.routes.forEach((name,i)=>{const x=60+i*310,chosen=this.game.progress.harbor.route===i;
        a.rect(x-2,941,294,78,'#0b132b',22);
        a.rect(x,943,290,74,chosen?'#1e3a8a':'#162d54',20,chosen?'#00f5d4':'#475569');a.label(name,x+145,981,26,chosen?'#00f5d4':'#cbd5e1','#0b132b');});
      c.save();c.globalAlpha=ready?1:.5;a.rect(103,1056,514,116,'#0b132b',31);a.rect(105,1047,510,112,'#00f5d4',29,'#0b132b');a.counter('다시 출동',360,1103,440,35,'#0b132b');c.restore();
      if(this.completeCursorActive){
        if(this.completeRow===0)this.drawFocusRing(36+this.completeCol*166,800,150,75,18);
        else if(this.completeRow===1)this.drawFocusRing(60+this.completeCol*310,943,290,74,20);
        else this.drawFocusRing(105,1047,510,112,29);
      }
      const record=this.game.progress.harbor.records[this.game.progress.harbor.route*3+s.round];
      a.text(record?'이 길의 최고 기록  '+(record.bestMs/1000).toFixed(1)+'초':'처음 가는 길 · 적 배치가 달라져',360,1210,20,'#b4c8e0');return;
    }
    a.label(this.game.harbor?(s.round===0?'별 도장 짐칸을 쫓아가자!':'선로 끝, 마지막 칸을 구하자!'):'다음 출동의 무기를 골라!',360,805,21,'#d5e7fa','#0b132b');
    this.game.offers.forEach((offer,i)=>{
      const x=36+i*342,w=306,color=CONFIG.campaign.weapons[offer.id].color;
      c.save();c.globalAlpha=ready?1:.55;a.rect(x-3,822,w+6,344,'#0b132b',27);a.rect(x,824,w,332,'#162d54',25,color);
      this.weaponIcon(offer.id,x+w/2,1000,offer.rank);
      a.label(CONFIG.campaign.weapons[offer.id].name+(offer.rank===2?' +':''),x+w/2,1060,31,color,'#0b132b');
      a.text(offer.rank===2?'위력이 더 강해져':offer.id==='spread'?'넓게 쏘기':offer.id==='pierce'?'뒤까지 뚫기':'옆 적에게 번개',x+w/2,1106,21,'#e2f0ff');
      if(this.resultCursorActive&&this.offerFocus===i)this.drawFocusRing(x,824,w,332,25);
      c.restore();
    });
    a.text('잠깐 쉬어도 선택 화면부터 다시 시작해',360,1220,18,'#a9bfd9');
  }
  render(canHome) {
    if(this.game.campaign&&this.game.state.phase!=='combat'){this.result(canHome);return;}
    const a=this.art,c=a.c;
    this.ocean();c.save();
    if(!this.reduced&&this.kick>0){const scale=1+Math.min(1,this.kick/180)*.018;c.translate(360,760);c.scale(scale,scale);c.translate(-360,-760);}
    if(!this.reduced&&this.game.state.shakeMs>0){const amp=Math.min(7,this.game.state.shakeMs/40);c.translate(Math.sin(this.time*.11)*amp,Math.cos(this.time*.13)*amp*.6);}
    this.deck();
    const objects=this.drawList;objects.length=0;let entryIndex=0;for(const object of this.game.gates){const entry=this.drawEntries[entryIndex++];entry.object=object;entry.kind='gate';objects.push(entry);}for(const object of this.game.entities){const entry=this.drawEntries[entryIndex++];entry.object=object;entry.kind=object.kind;objects.push(entry);}objects.sort((a,b)=>b.object.z-a.object.z);
    for(const {object,kind} of objects){if(kind==='gate')this.gate(object);else if(kind==='enemy')this.enemy(object);else if(kind==='crate')this.crate(object);else if(kind==='supply')this.supply(object);else if(kind==='lock'){const p=this.project(object.x,object.z,48);lockToy(a,p.x,p.y,p.s,this.time,object.hitMs/CONFIG.battle.hitMs,object.hp,object.maxHp);}else if(kind==='boss'&&this.game.harbor)this.crane(object);else if(object.cargo){const p=this.project(object.x,object.z);cargoToy(a,p.x,p.y,p.s,object);}else this.barrel(object);}
    for(const bullet of this.game.bullets){
      const p=this.project(bullet.x,bullet.z,56),tail=this.project(bullet.x,bullet.z-(bullet.powered?2.1:1.45),56);
      const wColor=bullet.powered?'#00f5d4':CONFIG.campaign.weapons[bullet.weapon]?.color??'#ffbe0b';
      a.line([[tail.x,tail.y],[p.x,p.y]],bullet.powered?'#00f5d466':'#ffbe0b66',Math.max(8,26*p.s));
      a.line([[tail.x,tail.y],[p.x,p.y]],wColor,Math.max(4,(bullet.weapon==='pierce'?18:13)*p.s));
      a.line([[tail.x,tail.y],[p.x,p.y]],'#ffffff',Math.max(2,6*p.s));
      a.ellipse(p.x,p.y,8*p.s,11*p.s,wColor);
      a.ellipse(p.x,p.y,4.5*p.s,6.5*p.s,'#ffffff');
    }
    this.danger();this.squad();this.effects();
    if(this.game.harbor&&this.game.state.clearingMs){const t=1-this.game.state.clearingMs/CONFIG.battle.waveBreakMs;train(a,360+Math.sin(t*Math.PI)*80,620+Math.sin(t*Math.PI)*95,.8,{time:this.time,cars:this.game.state.round});}c.restore();this.hud(canHome);this.lootEffects();
  }
}
