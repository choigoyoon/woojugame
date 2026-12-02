import { Art } from './art.js';
import { CONFIG, AGE_BANDS, AGE_PRESETS, ageRules } from './config.js';
import { PARTS, paletteFor } from './catalog.js';
import { getAcademyStatus, cycleDailyLimit, grantExtraPlayTime } from './academy.js';
import { SUBJECT_META, getCurriculumSummary, setSubjectFilter } from './curriculum.js';
import { GUARDIAN_PETS, readProgression, buyOrEquipPet, getActivePet, drawCompanionPet } from './progression.js';
import { drawBg } from './sprites.js';
import { readFunRecords } from './fun-games.js';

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
  constructor(ctx,profile,arcade=null){this.art=new Art(ctx);this.profile=profile;this.arcade=arcade;this.time=0;this.mode='profile';this.stage='shop';this.slot='head';this.selected='pilot';this.digits='';this.message='';this.pending=false;this.sessionUntil=0;this.generation=0;this.secret='';}
  get parts(){return this.slot==='pet'?GUARDIAN_PETS:PARTS.filter(p=>p.slot===this.slot);}
  get part(){return this.slot==='pet'?(GUARDIAN_PETS.find(p=>p.id===this.selected)??GUARDIAN_PETS[0]):(PARTS.find(p=>p.id===this.selected)??PARTS[0]);}
  open(mode){this.close();this.mode=mode;this.stage=mode==='parents'?'gate':'shop';if(mode!=='parents'&&this.slot==='pet')this.slot='head';this.selected=this.slot==='pet'?getActivePet(this.profile):this.profile.data.equipped[this.slot];if(mode==='parents')this.challenge();}
  close(){this.generation++;this.pending=false;this.digits='';this.secret='';this.sessionUntil=0;}
  challenge(){this.a=12+Math.floor(Math.random()*18);this.b=2+Math.floor(Math.random()*8);this.digits='';this.message='';}
  update(ms){this.time+=ms;if(['dashboard','pin-new','pin-confirm'].includes(this.stage)&&Date.now()>this.sessionUntil){this.stage='gate';this.challenge();}}
  get keypad(){return ['gate','pin-buy','pin-new','pin-confirm'].includes(this.stage);}
  async action(action){
    if(this.pending)return null;
    if(this.keypad){
      if(action.startsWith('digit-')){if(this.digits.length<(this.stage==='gate'?3:4))this.digits+=action.slice(6);return null;}
      if(action==='erase'){this.digits=this.digits.slice(0,-1);return null;}
      if(action==='cancel'){this.digits='';this.secret='';this.stage=this.stage==='pin-buy'?'shop':'gate';if(this.stage==='gate')this.challenge();return null;}
      if(action!=='confirm')return null;
      if(this.stage==='gate'){
        if(Number(this.digits)===this.a*this.b){this.stage='dashboard';this.sessionUntil=Date.now()+CONFIG.parent.sessionMs;this.message='';}
        else{this.challenge();this.message='다시 확인해 주세요';}this.digits='';return {type:'select'};
      }
      if(this.digits.length!==4){this.message='숫자 4자리를 입력해 주세요';return null;}
      if(this.stage==='pin-new'){this.secret=this.digits;this.digits='';this.stage='pin-confirm';this.message='';return null;}
      const token=this.generation;this.pending=true;const pin=this.digits;this.digits='';
      if(this.stage==='pin-confirm'){
        if(pin!==this.secret){this.stage='pin-new';this.message='두 번호가 달라요. 다시 입력해 주세요';this.secret='';this.pending=false;return null;}
        const saved=await this.profile.setPin(pin);if(token!==this.generation)return null;
        this.pending=false;this.secret='';this.stage=saved?'dashboard':'gate';this.message=saved?(this.profile.status==='memory'?'이번 실행에만 암호가 적용됐어요':'새 암호를 저장했어요'):'이 브라우저에서는 암호 저장을 사용할 수 없어요';return{type:saved?'reward':'locked'};
      }
      const valid=await this.profile.verifyPin(pin);if(token!==this.generation)return null;
      this.pending=false;
      if(!valid){this.message=Date.now()<this.profile.data.parent.lockedUntil?'30초 뒤에 다시 시도해 주세요':'암호를 다시 확인해 주세요';return{type:'locked'};}
      const outcome=this.profile.buy(this.selected,true);this.stage='shop';this.message=outcome==='bought'?'전설 파츠 획득!':outcome==='coins'?'코인이 조금 더 필요해':'장착했어!';return{type:outcome==='bought'?'reward':'select'};
    }
    if(this.stage==='shop'){
      if(action.startsWith('tab-')){this.slot=action.slice(4);this.selected=this.slot==='pet'?getActivePet(this.profile):this.profile.data.equipped[this.slot];this.message='';}
      if(action.startsWith('part-')){this.selected=this.parts[Number(action.slice(5))]?.id??this.selected;this.message='';}
      if(action==='buy'){
        if(this.slot==='pet'){
          const res=buyOrEquipPet(this.profile,this.selected);
          this.message=res==='coins'?'코인이 조금 더 필요해':res==='bought'?'새 수호펫 동료 합류!':'수호펫 동행 설정 완료!';
          return{type:res==='bought'?'reward':res==='coins'?'locked':'select'};
        }
        const result=this.profile.buy(this.selected);
        if(result==='pin'){this.stage='pin-buy';this.digits='';this.message='';return null;}
        this.message=result==='coins'?'코인이 조금 더 필요해':result==='bought'?'새 파츠 획득!':'장착했어!';return{type:result==='bought'?'reward':result==='coins'?'locked':'select'};
      }
    }else if(this.stage==='dashboard'){
      if(Date.now()>this.sessionUntil){this.stage='gate';this.challenge();return null;}
      if(action==='change-pin'){this.stage='pin-new';this.digits='';this.message='';}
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
    a.rect(356,294,320,36,isPetSlot?'#059669':p.legendary?'#f59e0b':'#0284c7',14,'#141026',2.8);
    a.text(isPetSlot?'★ 수호펫 동료 · 8구역 동행 & 도우미 버프':p.legendary?'★ 전설 코스튬 · 황금 오라 발동':'★ 특공대 파츠 · 인게임 스킨 즉시 반영',516,312,14.5,'#ffffff');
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
      a.text(owned?'✓ 보유 중':part.price+' 코인',x+212,y+112,22,owned?'#059669':'#d97706','center',900);
      a.counter(((isPetSlot?part.perk:PERKS[part.id])??'').replace(/^[^\s]+\s/,''),x+212,y+152,158,13.5,'#475569');
      a.text(equippedNow?(isPetSlot?'★ 현재 동행 중':'★ 현재 장착 중'):part.legendary?'전설 파츠 (보호자 암호)':'탭하여 미리보기',x+153,y+210,15,equippedNow?'#db2777':'#64748b','center',900);
    });
    const owned=isPetSlot?prog.ownedPets.includes(p.id):this.profile.data.owned.includes(p.id);
    a.rect(80,1114,560,94,this.profile.coins>=p.price||owned?'#fbbf24':'#94a3b8',27,'#141026',4);
    a.label(owned?(isPetSlot?'수호펫 동행하기':'장착하기'):p.price+' 코인으로 데려오기',360,1161,30,'#ffffff','#141026');
    if(this.message)a.label(this.message,360,1079,23,'#fde047','#141026');
  }
  renderKeypad(){
    this.background(this.stage==='pin-buy'?'전설 파츠 해금':'보호자 확인');const a=this.art,gate=this.stage==='gate';
    a.lock(360,230,1.5);
    a.text(gate?'보호자가 계산해 주세요':this.stage==='pin-new'?'새 암호 4자리':this.stage==='pin-confirm'?'같은 암호를 한 번 더':'보호자 암호를 입력해 주세요',360,328,29,'#dcecff');
    a.text(gate?this.a+' × '+this.b+' = ?':(this.stage==='pin-buy'&&!this.profile.data.parent.hash?'초기 암호 0808 (보호자 센터에서 변경 가능)':'숫자 4자리'),360,400,gate?45:21,'#ffe1a0');
    a.rect(120,460,480,94,'#0b1935',23,'#a5c6ee66');a.text(gate?(this.digits||'—'):('●'.repeat(this.digits.length)||'○ ○ ○ ○'),360,509,40,'#c1fff0');
    if(this.message)a.text(this.message,360,593,21,'#ffcdb0');
    for(let i=0;i<12;i++){const x=99+i%3*180,y=648+Math.floor(i/3)*116,label=i<9?String(i+1):['지우기','0','확인'][i-9];a.rect(x,y+7,162,99,'#071a35',24);a.rect(x,y,162,99,i===11?'#8fe1cb':'#33517a',24,'#a6d4ee55');a.text(this.pending?'…':label,x+81,y+49,i===9||i===11?23:35,i===11?'#23465a':'#e9f4ff');}
    a.text('취소',360,1188,25,'#bdc9e5');
  }
  dashboard(){
    this.background('보호자 센터');const a=this.art,s=this.profile.data.stats,rec=readFunRecords(this.profile),cog=rec.cog,cur=getCurriculumSummary(this.profile),ac=getAcademyStatus(this.profile);
    const fmtPct=st=>st.total?`${Math.round(st.wins/st.total*100)}%`:'—';
    a.counter(`[${ac.slotInfo.name}] 누적 ${Math.floor(s.playMs/60000)}분 · ★ 도감 ${cur.totalMastered}/270 · 오답 ${cur.wrongCount}개 (극복 ${cur.reviewClears}회)`,360,118,648,17,'#fde047');
    a.counter(`정답률 — 국어 ${fmtPct(cur.bySubject.korean)} · 수리 ${fmtPct(cur.bySubject.math)} · 과학 ${fmtPct(cur.bySubject.science)} · 연속 완주 ${ac.streak}일`,360,144,648,14.5,'#bae6fd');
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
    cards.forEach(([label,win,total,color],i)=>{const x=36+i%2*342,y=166+Math.floor(i/2)*162;a.rect(x,y,306,152,'#213958',22,color+'88');a.text(label,x+153,y+28,19.5,'#dce9f4');a.counter(total===null?win+'회':total?Math.round(win/total*100)+'%':'—',x+153,y+78,260,38,color);a.text(total===null?'공명·문맥 완성 누적':'성공 '+win+' / 시도 '+total,x+153,y+125,15,'#adc7d9');});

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

    // Parent PIN Change Button (#change-pin at x=80, y=1058, w=560, h=74)
    a.rect(80,1058,560,74,'#b8c8f3',24);a.text('보호자 암호 변경',360,1095,24,'#243756');
    a.counter(this.message||(this.profile.data.parent.hash?'이 기기에만 저장 · 결제 기능 없음':'초기 암호 0808 · 변경해서 사용해 주세요'),360,1164,648,17.5,'#b6cbe5');
  }
}
