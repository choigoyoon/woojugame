import { Art } from './art.js';
import { CONFIG, AGE_BANDS, AGE_PRESETS, ageRules } from './config.js';
import { PARTS, paletteFor } from './catalog.js';
import { CHILD_SLOTS, getAcademyStatus, getFamilySummary, cycleDailyLimit, grantExtraPlayTime } from './academy.js';
import { SUBJECT_META, getCurriculumSummary, setSubjectFilter } from './curriculum.js';
import { GUARDIAN_PETS, readProgression, buyOrEquipPet, getActivePet, drawCompanionPet } from './progression.js';
import { getStudioSummary, getPassStatus, grantFullPass, PASS_SKU } from './game-mods.js';
import { drawBg } from './sprites.js';
import { readFunRecords } from './fun-games.js';
import { readPlaytestLogs } from './game.js';
import { appUpdater } from './pwa.js';

const PERKS = Object.freeze({
  pilot: '★ 기본 파일럿 헬멧 · 밸런스 기동',
  visor: '★ 레이저 조준 바이저 · 타격 스파크 강화',
  cat: '★ 냥이 리듬 센서 · 점프 스타 오라',
  crown: '★ 전설의 스타 왕관 · 황금 홀로그램 광휘',
  coral: '★ 코랄 대장 아머 · 경량 기동 슈트',
  mint: '★ 민트 터보 슈트 · 초고속 잔상 부스트',
  armor: '★ 강철 나이트 갑옷 · 에너지 실드 링',
  solar: '★ 전설의 솔라 코어 · 태양광 황금 파동',
  none: '★ 기본 등판 팩 · 경쾌한 도약',
  cape: '★ 히어로 망토 · 공중 활공 웨이브',
  jet: '★ 트윈 터보 제트팩 · 상시 화염 부스터',
  wings: '★ 전설의 발키리 날개 · 황금 깃털 오라',
});

export class Center {
  constructor(ctx,profile,arcade=null){this.art=new Art(ctx);this.profile=profile;this.arcade=arcade;this.time=0;this.mode='profile';this.stage='shop';this.slot='head';this.selected='pilot';this.digits='';this.message='';this.pending=false;this.sessionUntil=0;this.generation=0;this.secret='';this.passReturn=null;this.dashRow=0;this.dashCol=0;this.dashCursorActive=false;this.shopZone='parts';this.shopCursorActive=false;this.keyRow=0;this.keyCol=0;this.keyCursorActive=false;}
  get parts(){return this.slot==='pet'?GUARDIAN_PETS:PARTS.filter(p=>p.slot===this.slot);}
  get part(){return this.slot==='pet'?(GUARDIAN_PETS.find(p=>p.id===this.selected)??GUARDIAN_PETS[0]):(PARTS.find(p=>p.id===this.selected)??PARTS[0]);}
  resetKeyCursor(){this.keyRow=0;this.keyCol=0;this.keyCursorActive=false;}
  open(mode,passReturn=null){this.close();this.passReturn=mode==='parents'?passReturn:null;this.mode=mode;this.stage=mode==='parents'?'gate':'shop';this.dashRow=0;this.dashCol=0;this.dashCursorActive=false;this.shopZone='parts';this.shopCursorActive=false;this.resetKeyCursor();if(mode!=='parents'&&this.slot==='pet')this.slot='head';this.selected=this.slot==='pet'?getActivePet(this.profile):this.profile.data.equipped[this.slot];if(mode==='parents')this.challenge();}
  enterDashboard(){this.stage='dashboard';this.sessionUntil=Date.now()+CONFIG.parent.sessionMs;this.message='';if(this.passReturn&&getPassStatus(this.profile).restricted){this.dashRow=Math.max(0,this.dashboardRows().length-1);this.dashCol=0;this.dashCursorActive=true;}}
  focusedKeypadAction(){
    if(this.keyRow>=4)return 'cancel';
    const idx=Math.max(0,Math.min(3,this.keyRow))*3+Math.max(0,Math.min(2,this.keyCol));
    return idx<9?'digit-'+(idx+1):['erase','digit-0','confirm'][idx-9];
  }
  keypadRect(){
    if(this.keyRow>=4)return[180,1150,360,75,22];
    const r=Math.max(0,Math.min(3,this.keyRow)),col=Math.max(0,Math.min(2,this.keyCol));
    return[99+col*180,648+r*116,162,99,24];
  }
  shopRect(){
    if(this.shopZone==='tabs'){
      const tIdx=Math.max(0,['head','body','back','pet'].indexOf(this.slot));
      return[36+tIdx*166,450,150,62,20];
    }
    if(this.shopZone==='buy')return[80,1114,560,94,27];
    const cur=Math.max(0,this.parts.findIndex(item=>item.id===this.selected));
    return[36+(cur%2)*342,540+Math.floor(cur/2)*263,306,238,24];
  }
  drawCursorBox(rect){
    if(!rect)return;
    const [rx,ry,rw,rh,rr]=rect,a=this.art;
    a.c.strokeStyle='#fde047';
    a.rect(rx-4,ry-4,rw+8,rh+8,'#fde04718',rr+3,'#fde047',4.6);
    a.c.strokeStyle='#38bdf8';
    a.rect(rx+2,ry+2,rw-4,rh-4,'#00000000',Math.max(8,rr-2),'#38bdf8',2.4);
  }
  dashboardRows(){
    const rows=[
      ['age-7-8','age-9-10','age-11'],
      ['bgm','sfx','haptics'],
      ['subj-all','subj-korean','subj-math','subj-science'],
      ['limit-cycle','limit-extend'],
      ['backup-export','backup-import'],
      ['change-pin','privacy-open','app-update-check'],
    ];
    if(getPassStatus(this.profile).restricted)rows.push(['pass-unlock']);
    return rows;
  }
  focusedDashboardAction(){
    const rows=this.dashboardRows();
    const r=rows[Math.max(0,Math.min(rows.length-1,this.dashRow))]??rows[0];
    return r[Math.max(0,Math.min(r.length-1,this.dashCol))]??r[0];
  }
  dashboardRect(act){
    const ageIdx=AGE_BANDS.findIndex(b=>'age-'+b===act);
    if(ageIdx>=0)return[52+ageIdx*210,540,196,98,18];
    const togIdx=['bgm','sfx','haptics'].indexOf(act);
    if(togIdx>=0)return[36+togIdx*220,698,208,72,20];
    const subIdx=['subj-all','subj-korean','subj-math','subj-science'].indexOf(act);
    if(subIdx>=0)return[36+subIdx*166,782,150,78,18];
    if(act==='limit-cycle')return[36,872,412,82,20];
    if(act==='limit-extend')return[460,872,224,82,20];
    if(act==='backup-export')return[36,966,316,78,20];
    if(act==='backup-import')return[368,966,316,78,20];
    if(act==='change-pin')return[36,1058,208,74,22];
    if(act==='privacy-open')return[256,1058,208,74,22];
    if(act==='app-update-check')return[476,1058,208,74,22];
    if(act==='pass-unlock')return[36,1144,648,72,22];
    return null;
  }
  close(){this.generation++;this.pending=false;this.digits='';this.secret='';this.sessionUntil=0;}
  challenge(){this.a=12+Math.floor(Math.random()*18);this.b=2+Math.floor(Math.random()*8);this.digits='';this.message='';}
  update(ms){this.time+=ms;if(['dashboard','privacy','pin-new','pin-confirm'].includes(this.stage)&&Date.now()>this.sessionUntil){this.generation++;this.pending=false;this.digits='';this.secret='';this.stage='gate';this.challenge();}}
  get keypad(){return ['gate','pin-gate','pin-buy','pin-new','pin-confirm'].includes(this.stage);}
  async action(rawAction,inputId=''){
    if(this.pending)return null;
    let action=rawAction??'';
    if(this.keypad){
      if(['left','right','up','down'].includes(action)){
        if(inputId==='key:Space'||inputId==='key:Enter'){
          action=this.keyCursorActive?this.focusedKeypadAction():'confirm';
        }else{
          this.keyCursorActive=true;
          if(action==='up')this.keyRow=Math.max(0,this.keyRow-1);
          else if(action==='down')this.keyRow=Math.min(4,this.keyRow+1);
          else if(action==='left'&&this.keyRow<4)this.keyCol=Math.max(0,this.keyCol-1);
          else if(action==='right'&&this.keyRow<4)this.keyCol=Math.min(2,this.keyCol+1);
          return{type:'select'};
        }
      }
      if(action.startsWith('digit-')){if(this.digits.length<(this.stage==='gate'?3:4))this.digits+=action.slice(6);return null;}
      if(action==='erase'){this.digits=this.digits.slice(0,-1);return null;}
      if(action==='cancel'){this.digits='';this.secret='';this.resetKeyCursor();if(this.stage==='gate'){const ret=this.passReturn;this.passReturn=null;return{type:'exit-parents',passReturn:ret};}this.stage=this.stage==='pin-buy'?'shop':(['pin-new','pin-confirm'].includes(this.stage)&&Date.now()<=this.sessionUntil?'dashboard':'gate');if(this.stage==='gate')this.challenge();return null;}
      if(action!=='confirm')return null;
      if(this.stage==='gate'){
        if(this.digits.length===0){
          this.message='계산한 숫자를 입력해 주세요';
          if(inputId==='key:Space'||inputId==='key:Enter')this.keyCursorActive=true;
          return {type:'select'};
        }
        if(Number(this.digits)===this.a*this.b){
          this.resetKeyCursor();
          if(this.profile.data.parent.hash){this.stage='pin-gate';this.message='';}
          else{this.enterDashboard();}
        }else{this.challenge();this.message='다시 확인해 주세요';}
        this.digits='';return {type:'select'};
      }
      if(this.digits.length!==4){this.message='숫자 4자리를 입력해 주세요';return null;}
      if(this.stage==='pin-new'){this.secret=this.digits;this.digits='';this.stage='pin-confirm';this.resetKeyCursor();this.message='';return null;}
      const token=this.generation;this.pending=true;const pin=this.digits;this.digits='';
      if(this.stage==='pin-confirm'){
        if(pin!==this.secret){this.stage='pin-new';this.resetKeyCursor();this.message='두 번호가 달라요. 다시 입력해 주세요';this.secret='';this.pending=false;return null;}
        const saved=await this.profile.setPin(pin);if(token!==this.generation)return null;
        this.pending=false;this.secret='';this.resetKeyCursor();this.stage=saved?'dashboard':'gate';if(saved)this.sessionUntil=Date.now()+CONFIG.parent.sessionMs;this.message=saved?(this.profile.status==='memory'?'이번 실행에만 암호가 적용됐어요':'새 암호를 저장했어요'):'이 브라우저에서는 암호 저장을 사용할 수 없어요';return{type:saved?'reward':'locked'};
      }
      const valid=await this.profile.verifyPin(pin);if(token!==this.generation)return null;
      this.pending=false;
      if(!valid){this.message=Date.now()<this.profile.data.parent.lockedUntil?'30초 뒤에 다시 시도해 주세요':'암호를 다시 확인해 주세요';return{type:'locked'};}
      this.resetKeyCursor();
      if(this.stage==='pin-gate'){this.enterDashboard();return{type:'select'};}
      const outcome=this.profile.buy(this.selected,true);this.stage='shop';this.message=outcome==='bought'?'전설 파츠 획득!':outcome==='coins'?'코인이 조금 더 필요해':'장착했어!';return{type:outcome==='bought'?'reward':'select'};
    }
    if(this.stage==='shop'){
      const slots=['head','body','back','pet'];
      if(/^digit-[1-4]$/.test(action)){
        this.shopZone='parts';
        action='tab-'+slots[Number(action.slice(6))-1];
      }else if(['left','right','up','down'].includes(action)){
        const isActKey=inputId==='key:Space'||inputId==='key:Enter';
        if(isActKey){
          if(this.shopZone==='tabs'){
            this.shopCursorActive=true;
            this.shopZone='parts';
            return{type:'select'};
          }
          action='buy';
        }else{
          this.shopCursorActive=true;
          this.message='';
          if(this.shopZone==='tabs'){
            const curTab=Math.max(0,slots.indexOf(this.slot));
            if(action==='left'||action==='right'){
              this.slot=slots[Math.max(0,Math.min(slots.length-1,curTab+(action==='right'?1:-1)))];
              this.selected=this.slot==='pet'?getActivePet(this.profile):this.profile.data.equipped[this.slot];
            }else if(action==='down'){
              this.shopZone='parts';
            }
            return{type:'select'};
          }
          if(this.shopZone==='buy'){
            if(action==='up')this.shopZone='parts';
            return{type:'select'};
          }
          const list=this.parts;
          const cur=Math.max(0,list.findIndex(item=>item.id===this.selected));
          const col=cur%2,row=Math.floor(cur/2);
          if(action==='up'&&row===0){this.shopZone='tabs';return{type:'select'};}
          if(action==='down'&&row>=1){this.shopZone='buy';return{type:'select'};}
          const nextCol=action==='left'?Math.max(0,col-1):action==='right'?Math.min(1,col+1):col;
          const nextRow=action==='up'?Math.max(0,row-1):action==='down'?Math.min(1,row+1):row;
          const nextIdx=Math.min(list.length-1,nextRow*2+nextCol);
          this.selected=list[nextIdx]?.id??this.selected;
          return{type:'select'};
        }
      }
      if(action.startsWith('tab-')){this.slot=action.slice(4);this.selected=this.slot==='pet'?getActivePet(this.profile):this.profile.data.equipped[this.slot];this.message='';return{type:'select'};}
      if(action.startsWith('part-')){this.selected=this.parts[Number(action.slice(5))]?.id??this.selected;this.message='';return{type:'select'};}
      if(action==='buy'){
        if(this.slot==='pet'){
          const res=buyOrEquipPet(this.profile,this.selected);
          this.message=res==='coins'?'코인이 조금 더 필요해':res==='bought'?'새 수호펫 동료 합류!':'수호펫 동행 설정 완료!';
          return{type:res==='bought'?'reward':res==='coins'?'locked':'select'};
        }
        const result=this.profile.buy(this.selected);
        if(result==='pin'){this.stage='pin-buy';this.digits='';this.message='';this.resetKeyCursor();return null;}
        this.message=result==='coins'?'코인이 조금 더 필요해':result==='bought'?'새 파츠 획득!':'장착했어!';return{type:result==='bought'?'reward':result==='coins'?'locked':'select'};
      }
    }else if(this.stage==='privacy'){
      if(action==='cancel'||action==='privacy-close'||action==='left'||(action==='up'&&(inputId==='key:Space'||inputId==='key:Enter'))){this.stage='dashboard';return{type:'select'};}
    }else if(this.stage==='dashboard'){
      if(Date.now()>this.sessionUntil){this.stage='gate';this.challenge();return null;}
      if(['left','right','up','down'].includes(action)){
        const rows=this.dashboardRows();
        this.dashRow=Math.max(0,Math.min(rows.length-1,this.dashRow));
        this.dashCol=Math.max(0,Math.min(rows[this.dashRow].length-1,this.dashCol));
        if(action==='up'&&(inputId==='key:Space'||inputId==='key:Enter')){
          this.dashCursorActive=true;
          action=this.focusedDashboardAction();
        }else{
          this.dashCursorActive=true;
          if(action==='up')this.dashRow=Math.max(0,this.dashRow-1);
          else if(action==='down')this.dashRow=Math.min(rows.length-1,this.dashRow+1);
          this.dashCol=Math.min(this.dashCol,rows[this.dashRow].length-1);
          if(action==='left')this.dashCol=Math.max(0,this.dashCol-1);
          else if(action==='right')this.dashCol=Math.min(rows[this.dashRow].length-1,this.dashCol+1);
          this.message='';
          return{type:'select'};
        }
      }
      if(action==='change-pin'){this.stage='pin-new';this.digits='';this.message='';this.resetKeyCursor();}
      if(action==='app-update-check'){
        this.message='최신 업데이트를 확인하고 있어요…';
        const res=await appUpdater.checkAndAct({autoApply:true,beforeReload:()=>this.profile.save()});
        this.message=res.message;
        return{type:res.status==='update-ready'||res.status==='applying'?'reward':'select'};
      }
      if(action==='privacy-open'){this.stage='privacy';this.message='';return{type:'select'};}
      if(['haptics','sound','bgm','sfx'].includes(action)){this.profile.setting(action);return{type:'select'};}
      if(action.startsWith('age-')){
        const band=action.slice(4);
        if(this.profile.setAgeBand(band)){
          const p=AGE_PRESETS[band];
          this.message=`${p.label} (${p.badge}) 맞춤 밸런스가 적용됐어요`;
          return{type:'select',ageChanged:true};
        }
      }
      if(action.startsWith('subj-')){
        const subj=action.slice(5);
        if(setSubjectFilter(this.profile,subj)){
          const meta=SUBJECT_META[subj]??SUBJECT_META.all;
          this.message=`출제 과목이 [${meta.name}] 모드로 설정됐어요`;
          return{type:'select'};
        }
      }
      if(action==='limit-cycle'){
        const nextMin=cycleDailyLimit(this.profile);
        this.message=nextMin===0?'일일 이용시간 가드가 [무제한]으로 해제되었어요':`일일 이용시간 가드가 [${nextMin}분]으로 설정되었어요`;
        return{type:'select'};
      }
      if(action==='limit-extend'){
        const extra=grantExtraPlayTime(this.profile,15);
        this.message=`오늘 이용시간이 +15분 연장되었어요 (오늘 총 +${extra}분 추가)`;
        return{type:'reward'};
      }
      if(action==='backup-export'){
        return{type:'select',backupModal:'export'};
      }
      if(action==='backup-import'){
        return{type:'select',backupModal:'import'};
      }
      if(action==='pass-unlock'){
        if(!getPassStatus(this.profile).restricted)return{type:'select'};
        if(typeof globalThis.__ujuNativeBilling?.purchasePass==='function'){
          globalThis.__ujuNativeBilling.purchasePass(PASS_SKU);
          this.message='Google Play 결제 창을 열고 있어요…';
          return{type:'select'};
        }
        grantFullPass(this.profile,'parent_pass');
        const ret=this.passReturn;this.passReturn=null;
        if(ret){this.close();this.stage='gate';return{type:'mission-win',passReturn:ret};}
        this.message='★ 올인원 스타 패스 개방 완료! 1~3호 대원 전 챕터·출제실이 열렸어요!';
        return{type:'mission-win'};
      }
    }
    return null;
  }
  background(title){
    const a=this.art,c=a.c;
    if(!drawBg(c,'bgSpace',0,0,720,1280)){
      c.fillStyle=a.gradient(0,0,720,1280,['#122944','#30275b','#101f3d']);c.fillRect(0,0,720,1280);
    }else{
      a.rect(0,0,720,1280,'#0f172a44');
    }
    a.home(true);a.label(title,390,65,33,'#fde047','#141026');
  }
  render(){
    if(this.keypad){this.renderKeypad();return;}
    if(this.stage==='privacy'){this.renderPrivacy();return;}
    if(this.stage==='dashboard'){this.dashboard();return;}
    this.background('별빛 특공대 커스텀 공방');const a=this.art,p=this.part,isPetSlot=this.slot==='pet',prog=readProgression(this.profile);
    const previewPet=isPetSlot?p.id:prog.activePet;
    a.ellipse(190,414,132,30,'#fffdf9','#141026',4);
    a.ellipse(190,412,104,20,p.legendary||p.id==='goldbot'?'#fde047':'#2dd4bf');
    if(p.legendary||p.id==='goldbot'){
      for(let i=0;i<8;i++){const ang=this.time/600+i*Math.PI/4;a.star(190+Math.cos(ang)*115,310+Math.sin(ang)*75,9,'#fde047');}
    }
    const previewEquip=isPetSlot?this.profile.equipped:{...this.profile.equipped,[this.slot]:p.id};
    a.toy(178,404,1.35,{time:this.time,run:false,gold:Boolean(p.legendary),glow:p.legendary?1:.4,palette:paletteFor(previewEquip)});
    if(previewPet&&previewPet!=='none')drawCompanionPet(a.c,previewPet,284,296,this.time,1.26);
    a.rect(356,152,324,78,'#141026dd',24,'#fbbf24',3.2);a.coin(398,191,.82);a.counter(this.profile.coins,442,193,210,32,'#fde047','left');
    a.label(p.name,516,268,32,'#ffffff','#141026');
    a.rect(356,294,320,36,isPetSlot?'#047857':p.legendary?'#b45309':'#0369a1',14,'#141026',2.8);
    a.text(isPetSlot?'★ 수호펫 동료 · 12구역 동행 & 도우미 버프':p.legendary?'★ 전설 코스튬 · 황금 오라 발동':'★ 특공대 파츠 · 인게임 스킨 즉시 반영',516,312,14.5,'#ffffff');
    a.rect(356,342,320,44,'#fffdf9',14,'#141026',3);
    a.counter((isPetSlot?p.perk:PERKS[p.id])??'모든 작전에 즉시 반영',516,364,296,15,'#0f172a');
    for(const [i,slot]of ['head','body','back','pet'].entries()){
      const tx=36+i*166,active=this.slot===slot;
      a.rect(tx,450,150,62,active?'#fbbf24':slot==='pet'?'#e0f2fe':'#fffdf9',20,active?'#141026':slot==='pet'?'#0284c7':'#141026',3.2);
      a.text(['헤드','슈트','윙팩','★ 수호펫'][i],tx+75,481,20,'#141026','center',900);
    }
    this.parts.forEach((part,i)=>{
      const x=36+i%2*342,y=540+Math.floor(i/2)*263,selected=part.id===this.selected;
      const owned=isPetSlot?prog.ownedPets.includes(part.id):this.profile.data.owned.includes(part.id);
      const equippedNow=isPetSlot?prog.activePet===part.id:this.profile.data.equipped[this.slot]===part.id;
      a.rect(x+3,y+6,306,238,'#14102655',24);
      a.rect(x,y,306,238,selected?'#fef9c3':'#fffdf9',24,selected?'#f59e0b':'#141026',selected?4.5:3.5);
      a.ellipse(x+86,y+178,44,10,'#bae6fd');
      if(isPetSlot&&part.id!=='none'){
        drawCompanionPet(a.c,part.id,x+86,y+122,this.time,1.28);
      }else{
        a.toy(x+86,y+176,.74,{time:this.time,run:selected,gold:Boolean(part.legendary)&&selected,palette:paletteFor(isPetSlot?this.profile.equipped:{...this.profile.equipped,[this.slot]:part.id})});
      }
      if(part.legendary||part.id==='goldbot'){a.star(x+268,y+34,15,'#f59e0b','#141026',2.5);}
      a.text(part.name,x+212,y+72,21,'#141026','center',900);
      a.text(owned?'✓ 보유 중':part.price+' 코인',x+212,y+112,22,owned?'#047857':'#b45309','center',900);
      a.counter(((isPetSlot?part.perk:PERKS[part.id])??'').replace(/^[^\s]+\s/,''),x+212,y+152,158,13.5,'#475569');
      a.text(equippedNow?(isPetSlot?'★ 현재 동행 중':'★ 현재 장착 중'):part.legendary?'전설 파츠 (보호자 암호)':'탭하여 미리보기',x+153,y+210,15,equippedNow?'#be185d':'#475569','center',900);
    });
    const owned=isPetSlot?prog.ownedPets.includes(p.id):this.profile.data.owned.includes(p.id);
    const canBuy=this.profile.coins>=p.price||owned;
    const buyTxt=owned?(isPetSlot?'수호펫 동행하기':'장착하기'):p.price+' 코인으로 데려오기';
    a.rect(80,1114,560,94,canBuy?'#fbbf24':'#475569',27,'#141026',4);
    if(canBuy)a.counter(buyTxt,360,1161,512,30,'#141026');
    else a.label(buyTxt,360,1161,30,'#ffffff','#141026');
    if(this.message)a.label(this.message,360,1079,23,'#fde047','#141026');
    if(this.shopCursorActive)this.drawCursorBox(this.shopRect());
  }
  renderKeypad(){
    this.background(this.stage==='pin-buy'?'전설 파츠 해금':'보호자 확인');const a=this.art,gate=this.stage==='gate';
    if(gate&&this.passReturn){
      a.rect(96,118,528,44,'#065f46f2',22,'#fde047',2.6);
      const dockTitle=this.passReturn.dockId==='lab-code'?'내 코딩 퍼즐 출제실':this.passReturn.dockId==='lab-prism'?'내 레이저 미로 실험실':this.passReturn.dockId==='lab-orbit'?'내 중력 궤도 우주실':'출제실';
      const retTxt=this.passReturn.childSlot?`완료 시 ${CHILD_SLOTS[this.passReturn.childSlot]?.name??'동생'} 프로필 자동 개방`:this.passReturn.remixGame?'완료 시 게임 재설계 자동 복귀':this.passReturn.mode==='lobby'?`완료 시 ${dockTitle} 즉시 개방`:'완료 시 출제실 자동 복귀';
      a.counter(`★ 올인원 스타 패스 해금 확인 · ${retTxt}`,360,140,492,14.5,'#fef08a');
    }
    a.lock(360,224,1.45);
    a.rect(84,292,552,150,'#0f172aeb',24,'#38bdf877',2.4);
    a.text(gate?'보호자가 계산해 주세요':this.stage==='pin-new'?'새 암호 4자리':this.stage==='pin-confirm'?'같은 암호를 한 번 더':'보호자 암호를 입력해 주세요',360,330,28,'#f1f5f9');
    a.text(gate?this.a+' × '+this.b+' = ?':'보호자 숫자 4자리',360,398,gate?44:21,'#fde047');
    a.rect(120,460,480,94,'#0b1935f2',23,'#a5c6ee88');a.text(gate?(this.digits||'—'):('●'.repeat(this.digits.length)||'○ ○ ○ ○'),360,509,40,'#c1fff0');
    if(this.message)a.label(this.message,360,593,21,'#fecdd3','#141026');
    for(let i=0;i<12;i++){const x=99+i%3*180,y=648+Math.floor(i/3)*116,label=i<9?String(i+1):['지우기','0','확인'][i-9];a.rect(x,y+7,162,99,'#071a35',24);a.rect(x,y,162,99,i===11?'#8fe1cb':'#33517a',24,'#a6d4ee55');a.text(this.pending?'…':label,x+81,y+49,i===9||i===11?23:35,i===11?'#23465a':'#e9f4ff');}
    a.rect(180,1150,360,75,'#1e293beb',22,'#94a3b8',2.4);
    a.label('취소',360,1188,25,'#f8fafc','#141026');
    if(this.keyCursorActive)this.drawCursorBox(this.keypadRect());
  }
  dashboard(){
    this.background('보호자 센터');const a=this.art,s=this.profile.data.stats,rec=readFunRecords(this.profile),cog=rec.cog,cur=getCurriculumSummary(this.profile),ac=getAcademyStatus(this.profile),st=getStudioSummary(this.profile),fam=getFamilySummary(this.profile);
    const fmtPct=v=>v.total?`${Math.round(v.wins/v.total*100)}%`:'—';
    const [f0,f1,f2]=fam.slots;
    a.rect(36,106,648,84,'#0f172aeb',20,'#38bdf888',2.2);
    a.counter(`[${ac.slotInfo.name}] 누적 ${Math.floor(s.playMs/60000)}분 · ★ 도감 ${cur.totalMastered}/270 · 오답 ${cur.wrongCount}개 (극복 ${cur.reviewClears}회)`,360,120,616,15.5,'#fde047');
    a.counter(`정답률 — 국어 ${fmtPct(cur.bySubject.korean)} · 수리 ${fmtPct(cur.bySubject.math)} · 과학 ${fmtPct(cur.bySubject.science)} · 연속 완주 ${ac.streak}일`,360,139,616,13.4,'#bae6fd');
    a.counter(`★ 사고력·창작 — 코딩 ${st.coding.cleared}/16 · 광학 ${st.prism.cleared}/12 · 중력 ${st.orbit.cleared}/8 (★${st.totalStars}/108) · 리믹스 ${st.remixedGames}/5 · 자작출제 ${st.verifiedCreations}/3`,360,158,616,13,'#86efac');
    a.counter(`★ 온 가족 대원 — 1호 ★${f0.masteryStars}/36·도감${f0.mastered} | 2호 ★${f1.masteryStars}/36·도감${f1.mastered} | 3호 ★${f2.masteryStars}/36·도감${f2.mastered} (합계 ★${fam.totalMasteryStars})`,360,177,616,12.8,'#fbcfe8');
    const inhibitW=s.brakeWins+cog.inhibitWins,inhibitT=s.brakes+cog.inhibitTotal;
    const patternW=s.gateWins+cog.patternWins,patternT=s.gates+cog.patternTotal;
    const memoryW=s.missionWins+cog.memoryWins,memoryT=s.missions+cog.memoryTotal;
    const planCount=s.sentences+cog.planWins;
    const cards=[
      ['순발 억제 제어',inhibitW,inhibitT,'#8ce5d0'],
      ['패턴·수량 추론',patternW,patternT,'#a9c5ff'],
      ['작업 기억 유지',memoryW,memoryT,'#d5b7fb'],
      ['전방 계획·조합',planCount,null,'#ffd997'],
    ];
    cards.forEach(([label,win,total,color],i)=>{const x=36+i%2*342,y=198+Math.floor(i/2)*146;a.rect(x,y,306,138,'#213958f2',22,color+'88');a.text(label,x+153,y+25,19.5,'#dce9f4');a.counter(total===null?win+'회':total?Math.round(win/total*100)+'%':'—',x+153,y+71,260,35,color);a.text(total===null?'공명·문맥 완성 누적':'성공 '+win+' / 시도 '+total,x+153,y+115,14.5,'#adc7d9');});

    // Age Preset Card (y=494, h=192)
    a.rect(36,494,648,192,'#1a2e4b',22,'#fbbf2488',2.5);
    a.text('맞춤 난이도 프리셋 (6축 밸런스 자동 적용)',360,520,18.5,'#fde047');
    AGE_BANDS.forEach((band,i)=>{
      const preset=AGE_PRESETS[band],active=this.profile.ageBand===band,x=52+i*210,y=540;
      a.rect(x,y,196,98,active?'#fef9c3':'#2b4568',18,active?'#fbbf24':'#94a3b855',active?4:2);
      a.text(preset.label,x+98,y+30,22,active?'#141026':'#f1f5f9','center',900);
      a.text(preset.badge,x+98,y+58,15.5,active?'#b45309':'#bae6fd','center',900);
      a.text(active?'★ 적용 중':'탭하여 선택',x+98,y+82,13,active?'#db2777':'#94a3b8','center',900);
    });
    a.counter(ageRules(this.profile).summary,360,664,612,15,'#c1fff0');

    // Audio / Haptics Toggles (y=698, h=72)
    const toggles=[
      ['bgm','배경음',this.profile.data.settings.bgm!==false,'#38bdf8'],
      ['sfx','효과음',this.profile.data.settings.sfx!==false,'#2dd4bf'],
      ['haptics','진동',Boolean(this.profile.data.settings.haptics),'#a7f3d0'],
    ];
    toggles.forEach(([,label,on,col],i)=>{
      const x=36+i*220;
      a.rect(x,698,208,72,on?'#274468':'#1e293b',20,on?col:'#475569',on?3:2);
      a.text(label,x+104,722,18,'#e2e8f0','center',900);
      a.text(on?'★ 켜짐':'꺼짐',x+104,750,18,on?col:'#94a3b8','center',900);
    });

    // Subject Focus Selector Row (#subj-* at y=782, h=78)
    const subjects=['all','korean','math','science'];
    subjects.forEach((sid,i)=>{
      const meta=SUBJECT_META[sid],active=cur.subjectFilter===sid,x=36+i*166;
      a.rect(x,782,150,78,active?'#fef9c3':'#1e293b',18,active?'#fbbf24':meta.color,active?3.8:2.2);
      a.text(meta.name,x+75,809,17,active?'#141026':'#f8fafc','center',900);
      const subTxt=sid==='all'?'3과목 골고루':`${cur.bySubject[sid].masteredBand}/30 마스터`;
      a.text(active?'★ 출제 중':subTxt,x+75,839,12.5,active?'#db2777':'#94a3b8','center',800);
    });

    // Daily Play-Time Guard & +15m Extension Row (y=872, h=82)
    const limitTxt=ac.dailyLimitMin===0?'무제한':`${ac.dailyLimitMin}분`;
    a.rect(36,872,412,82,ac.dailyLimitMin>0?'#1e3a8a':'#1e293b',20,ac.dailyLimitMin>0?'#38bdf8':'#64748b',2.6);
    a.text(`★ 일일 이용시간 가드: ${limitTxt}`,242,899,17.5,ac.dailyLimitMin>0?'#fde047':'#f8fafc','center',900);
    a.counter(`오늘 ${ac.todayPlayMin}분 이용${ac.extraTodayMin>0?` (+${ac.extraTodayMin}분 연장)`:''} · 탭하여 변경`,242,931,384,13,'#bae6fd');

    a.rect(460,872,224,82,'#065f46',20,'#2dd4bf',2.6);
    a.text('오늘 +15분 연장',572,899,17.5,'#ffffff','center',900);
    a.text('시간 가드 즉시 해제',572,931,12.5,'#a7f3d0','center',800);

    // Device-Transfer Backup Code Row (y=966, h=78)
    a.rect(36,966,316,78,'#312e81',20,'#fbbf24',2.6);
    a.text('★ 세이브 백업 코드 발급',194,993,17,'#fde047','center',900);
    a.text('기기 변경·초기화 대비 복사',194,1023,12.5,'#c7d2fe','center',800);

    a.rect(368,966,316,78,'#0f766e',20,'#5eead4',2.6);
    a.text('★ 백업 코드 입력·복원',526,993,17,'#ffffff','center',900);
    a.text('코인·도감·파츠 즉시 복구',526,1023,12.5,'#ccfbf1','center',800);

    // Parent PIN Change, Privacy Policy & In-App Update Check Row (y=1058, h=74 — Google Play Families Policy In-App Disclosure)
    a.rect(36,1058,208,74,'#b8c8f3',22,'#141026',2.2);
    a.counter('보호자 암호 변경',140,1095,184,18,'#141026');

    a.rect(256,1058,208,74,'#334155',22,'#94a3b8',2.4);
    a.counter('개인정보처리방침 · 고지',360,1095,184,16.5,'#f8fafc');

    const upReady=Boolean(appUpdater.ready);
    a.rect(476,1058,208,74,upReady?'#fbbf24':'#065f46',22,upReady?'#141026':'#2dd4bf',2.6);
    a.counter(upReady?'★ 새 업데이트 적용':'★ 업데이트 확인',580,1084,184,17,upReady?'#141026':'#ffffff');
    a.counter(upReady?`v${CONFIG.release.version} 저장·재시작`:`현재 v${CONFIG.release.version} (#${CONFIG.release.build})`,580,1111,184,12.5,upReady?'#78350f':'#a7f3d0');
    const pass=getPassStatus(this.profile);
    const lastLog=readPlaytestLogs(this.profile).at(-1);
    const reactTxt=lastLog?.reaction==='fun_again'?'★꿀잼·한판더':lastLog?.reaction==='too_fast_hard'?'⚡빨라·어려워':lastLog?.reaction==='boring_quit'?'🐢시시해·그만':lastLog?.retried?'↻즉시재도전':'판정대기';
    const playSummary=lastLog?`최근 실플레이 [${lastLog.who}] ${lastLog.gameTitle} ${lastLog.peakStep}층(${Math.max(1,Math.round(lastLog.durationMs/1000))}초) · ${reactTxt}`:'';
    if(pass.restricted){
      a.rect(36,1144,648,72,'#fbbf24',22,'#141026',3.6);
      a.counter('★ 올인원 스타 패스 전체 해금 (3인 가족 영구 개방)',360,1167,612,19.5,'#141026');
      a.counter(this.message||(playSummary?`${playSummary} · 전 챕터·출제실 개방`:'현재 기록 그대로 코딩·프리즘·궤도 전 챕터 + 5종 리믹스 + 3종 출제실 즉시 개방'),360,1197,612,13,'#78350f');
    }else{
      const pinNotice=this.profile.data.parent.hash?'이 기기에만 저장 · 광고·결제·외부전송 없음':'초기 암호 0808 · 변경해서 사용해 주세요';
      a.rect(36,1146,648,56,'#0f172aeb',20,'#38bdf866',2);
      if(!this.message&&playSummary){
        a.counter(playSummary,360,1164,616,14.5,'#fde047');
        a.counter(pinNotice,360,1186,616,13,'#e2e8f0');
      }else{
        a.counter(this.message||pinNotice,360,1174,616,17,'#e2e8f0');
      }
    }
    if(this.dashCursorActive){
      const rect=this.dashboardRect(this.focusedDashboardAction());
      if(rect){
        const [rx,ry,rw,rh,rr]=rect;
        a.rect(rx-4,ry-4,rw+8,rh+8,'#fde04718',rr+3,'#fde047',4.4);
        a.rect(rx+2,ry+2,rw-4,rh-4,'#00000000',Math.max(8,rr-2),'#38bdf8',2.2);
      }
    }
  }
  renderPrivacy(){
    this.background('개인정보처리방침 · 고지');const a=this.art;
    const pass=getPassStatus(this.profile);
    a.rect(36,118,648,996,'#fffdf9',28,'#38bdf8',3.5);
    a.rect(58,142,604,82,'#0f172a',20,'#fbbf24',2.8);
    a.counter('★ 100% 오프라인 작동 · 개인정보 수집·전송 0건',360,170,564,19,'#fde047');
    a.counter('패키지: io.github.choigoyoon.woojugame · 시행일: 2026-12-26',360,202,564,13.5,'#bae6fd');
    const items=[
      ['1. 수집·전송하는 개인정보 없음','이름·연락처·위치·사진·광고ID·쿠키 등 어떠한 정보도 수집하거나 외부 서버로 전송하지 않으며, Android 앱은 인터넷 권한(INTERNET) 자체를 요구하지 않습니다.'],
      ['2. 기기 내부 로컬 저장 (Local Storage)','대원 별칭·코인·12종 스테이지 기록·나만의 퍼즐 설계·보호자 암호 해시값은 오직 현재 기기 내부에만 저장되며, 앱 삭제 시 즉시 영구 소거됩니다.'],
      pass.restricted
        ? ['3. 아동 보호 정책 준수 (광고·추적·외부링크 0건)','Google Play 가족 정책 및 COPPA를 준수하며 광고·추적 SDK·채팅·아동 외부 링크가 없고, 전체 해금 패스는 오직 보호자 산술·암호 게이트 내부에서만 접근됩니다.']
        : ['3. 아동 보호 정책 준수 (광고·결제·외부링크 0건)','Google Play 가족 정책 및 COPPA를 준수하며 제3자 광고 SDK, 분석 추적기, 인앱 유료 결제, 채팅, 아동 노출 외부 웹 링크를 일절 포함하지 않습니다.'],
      ['4. 운영 주체·파기 및 오픈소스 고지','운영: choigoyoon · 계정 생성 없음(앱 삭제 시 영구 파기) / 오프라인 코드(UJU1·UJP1) 암호·개인정보 0건 / 오픈소스: 배달의민족 주아체(OFL 1.1), OGL & ZzFX(MIT)'],
    ];
    items.forEach(([head,body],idx)=>{
      const y=248+idx*198;
      a.rect(58,y,604,178,'#f8fafc',20,'#cbd5e1',2.4);
      a.counter(head,80,y+34,560,18,'#0369a1','left');
      const words=body.split(' '),lines=[];let cur='';
      for(const w of words){if((cur+' '+w).trim().length<=33)cur=(cur+' '+w).trim();else{lines.push(cur);cur=w;}}
      if(cur)lines.push(cur);
      lines.slice(0,4).forEach((ln,li)=>a.counter(ln,80,y+72+li*26,560,14.5,'#1e293b','left'));
    });
    a.rect(180,1150,360,75,'#0369a1',22,'#141026',3.2);
    a.label('보호자 센터로 돌아가기',360,1188,21,'#ffffff','#141026');
  }
}
