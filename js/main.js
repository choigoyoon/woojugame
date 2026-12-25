import { ACTION, CONFIG, MODE, AGE_BANDS, AGE_PRESETS } from './config.js';
import { Profile, FutureSaveError } from './profile.js';
import { Arcade, FrameClock } from './arcade.js';
import { Input, actionAt } from './input.js';
import { Renderer } from './renderer.js';
import { BattleRenderer } from './battle-renderer.js';
import { PuzzleRenderer } from './puzzle-renderer.js';
import { Lobby, CARTRIDGES, APK_DOWNLOAD_URL } from './lobby.js';
import { Audio } from './audio.js';
import { SCENARIOS } from './scenarios.js';
import { AdventureRenderer } from './adventure-renderer.js';
import { FunRenderer } from './fun-renderer.js';
import { StarRunRenderer } from './star-run.js';
import { StarCodeDirector } from './star-code.js';
import { MOD_SPECS, getActiveMod } from './game-mods.js';
import { SURVIVOR_PERKS } from './fun-games.js';
import { StoryDirector, restorationStatus, CHAPTER_TABS } from './story.js';
import { ensureSprites } from './sprites.js';
import { Center } from './center.js';
import { Haptics } from './engine.js';
import { setupPWA } from './pwa.js';
import { Juice } from './juice.js';
import { materialStats } from './material.js';
import { FrameBudget, FramePacer } from './frame-budget.js';
import { ScreenTransition } from './screen-transition.js';
import { TouchGuide } from './touch-guide.js';
import { WordBurstDirector } from './word-burst.js';
import { CodexDirector } from './codex.js';
import { CHILD_SLOTS, getAcademyStatus, isPlayTimeExhausted, getAcademyQuickKey, recordCourseStep, addDailyPlayTime, exportBackupCode, importBackupCode } from './academy.js';
import { getCurriculumSummary } from './curriculum.js';
import { getActivePet, recordDailyEvent, getDailyStatus, claimDailyMission, claimDailyChest, getTotalMasteryStars, drawModeCompanion } from './progression.js';

const canvas=document.querySelector('#scene'),element=document.querySelector('#game'),viewport=document.querySelector('#viewport'),score=document.querySelector('#score');
ensureSprites();
const profile=new Profile();
if(profile.writeProtected)throw new FutureSaveError();
const arcade=new Arcade(profile),audio=new Audio(profile),haptics=new Haptics(profile);
const renderer=new Renderer(canvas,arcade.stairs),ctx=renderer.ctx;
const battleView=new BattleRenderer(ctx,arcade.battle,profile),puzzleView=new PuzzleRenderer(ctx,arcade.stairs,profile),lobby=new Lobby(ctx,profile,arcade);
const adventureView=new AdventureRenderer(ctx,arcade.runner,arcade.plaza,profile),funView=new FunRenderer(ctx,arcade,profile),starRunView=new StarRunRenderer(ctx,arcade,profile),story=new StoryDirector(ctx,arcade,profile),center=new Center(ctx,profile,arcade);
const juice=new Juice(canvas,profile);
const transition=new ScreenTransition(canvas);
const guide=new TouchGuide(ctx,profile);
const wordBurst=new WordBurstDirector(ctx,arcade,profile,audio);
const codex=new CodexDirector(ctx,profile,audio,Math.random,arcade);
const starCode=new StarCodeDirector(ctx,profile,audio,arcade);
const PLAY_MODES=['starcode','starrun','merge','breaker','shooter','survivor','battle','stairs','runner','plaza'];
const controls=new Map();
const timer=new FrameClock(performance.now()),frameBudget=new FrameBudget(),framePacer=new FramePacer();
let viewWidth=0,viewHeight=0,viewDpr=0,qualityPending=false;
let frames=0,frameId=null,pageAway=false,dragId=null,uiKey='',pendingChapter=null;
const readyMs=performance.now();

function button(id,action,label,x,y,w,h){
  const node=document.createElement('button');node.id=id;node.type='button';node.dataset.action=action;node.className='ui-control';node.setAttribute('aria-label',label);
  Object.assign(node.style,{left:x/720*100+'%',top:y/1280*100+'%',width:w/720*100+'%',height:h/1280*100+'%'});
  element.append(node);controls.set(id,node);return node;
}
button('battle-field','steer','부대를 좌우로 드래그 이동',0,108,720,1172);
button('weapon-0','weapon-0','왼쪽 무기로 다음 라운드',36,824,306,332);
button('weapon-1','weapon-1','오른쪽 무기로 다음 라운드',378,824,306,332);
button('replay','replay','하늘 항구 다시 출동',105,1047,510,112);
Object.keys(CONFIG.campaign.weapons).forEach((id,i)=>button('loadout-'+id,'loadout-'+id,CONFIG.campaign.weapons[id].name+' 다시 장착',36+i*166,800,150,75));
CONFIG.harbor.routes.forEach((name,i)=>button('route-'+i,'route-'+i,name+' 선택',60+i*310,943,290,74));
for(const card of CARTRIDGES){const b=button('mode-'+card.id,card.id,card.title+(card.locked?' · 준비 중':''),card.x,card.y,card.w??312,card.h??212);if(card.locked)b.setAttribute('aria-disabled','true');if(!card.wide&&!card.special)button('story-open-'+card.id,'story-open-'+card.id,card.title+' 전용 스토리 보기',card.x+10,card.y+9,130,30).style.zIndex=2;}
button('avatar','profile','내 아바타와 파츠 상점',37,113,646,112);
button('story-open','story','은하계 재건 동화 극장 열기',246,18,198,36);
button('codex-open','codex','별빛 아카데미와 지식 도감 열기',246,60,198,38);
for(const [i,tid]of ['academy','review','korean','math','science'].entries())button('codex-tab-'+tid,'codex-tab-'+tid,['코스·진단','오답 노트','국어 도감','수리 도감','과학 도감'][i],30+i*134,234,126,56);
CHILD_SLOTS.forEach((slot,i)=>button('slot-'+slot.id,'slot-'+slot.id,slot.name+' 프로필 전환',52+i*212,348,192,82));
button('academy-placement','academy-placement','6문항 맞춤 레벨 진단 평가 시작',424,486,240,96);
for(let i=0;i<4;i++)button('codex-card-'+i,'codex-card-'+i,'도감 개념 카드 '+(i+1)+' 음성 듣기',36,310+i*180,648,166);
button('codex-prev','codex-prev','도감 이전 페이지',48,1040,164,62);
button('codex-next','codex-next','도감 다음 페이지',508,1040,164,62);
button('codex-practice','codex-practice','오답 복습 또는 새 개념 퀴즈 도전',76,1122,568,92);
button('codex-quiz-close','codex-quiz-close','도감 목록으로 돌아가기',220,908,280,48).style.zIndex=6;
CHAPTER_TABS.forEach((tab,i)=>button('story-ch-'+tab.id,'story-ch-'+tab.id,tab.name+' 보기',28+(i%5)*134.5,88+Math.floor(i/5)*48,126,42));
button('story-prev','story-prev','이전 스토리 장면',36,1084,196,92);
button('story-next','story-next','다음 스토리 장면 또는 출동',248,1084,436,92);
button('harbor-train','train','구한 별빛특급 경적',388,124,148,90).style.zIndex=2;
button('coins','profile','코인 보관함',459,18,224,38);
button('apk-qr-open','apk-qr-open','안드로이드 APK 설치 QR 코드 열기',459,60,224,38);
button('qr-top-close','qr-close','QR 설치 안내 닫기',584,228,52,52).style.zIndex=6;
button('qr-download','qr-download','이 기기에서 APK 바로 내려받기 및 링크 복사',88,872,544,80).style.zIndex=6;
button('qr-close','qr-close','오락실 로비로 돌아가기',190,968,340,68).style.zIndex=6;
button('turn','turn','방향 전환',0,1280*.78,360,1280*.22);
button('climb','climb','오르기',360,1280*.78,360,1280*.22);
button('choice-0','choice-0','왼쪽 그림',36,885,306,329);
button('choice-1','choice-1','오른쪽 그림',378,885,306,329);
button('speech','speech','상황 다시 듣기',584,196,59,58);
button('home','home','오락실로 돌아가기',24,22,80,78).style.zIndex=5;
button('parents','parents','보호자 센터',538,1146,146,60);
button('runner-jump','jump','점프, 길게 누르면 높이',66,1043,588,180);
button('star-slide','star-slide','슬라이드, 꾹 눌러 납작 숙이기',24,1034,324,208);
button('star-jump','star-jump','점프 및 공중 2단 점프',372,1034,324,208);
button('code-tab-puzzle','code-tab-puzzle','코딩 퍼즐 월드 탭',34,98,318,52);
button('code-tab-studio','code-tab-studio','내 게임 재설계 리믹스 탭',368,98,318,52);
for(let i=0;i<5;i++)button('mod-game-'+i,'mod-game-'+i,'재설계 대상 게임 선택 '+(i+1),30+i*134,162,126,56);
button('mod-preset-a','mod-preset-a','추천 프리셋 A 불러오기',362,240,106,34);
button('mod-preset-b','mod-preset-b','추천 프리셋 B 불러오기',474,240,106,34);
button('mod-clear-grid','mod-clear-grid','설계 맵 비우기',586,240,90,34);
button('mod-canvas','mod-canvas','게임 스테이지 타일 배치 캔버스',46,284,628,248);
for(let i=0;i<6;i++)button('mod-brush-'+i,'mod-brush-'+i,'타일 브러시 '+(i+1),44+i*106,544,98,72);
for(let i=0;i<3;i++)button('mod-rule-'+i,'mod-rule-'+i,'이벤트 코딩 블록 '+(i+1),44,686+i*112,632,98);
button('mod-reset','mod-reset','공식 규칙으로 원래대로 복원',34,1110,196,110);
button('mod-play','mod-play','우주가 설계한 게임 지금 플레이',246,1110,440,110);
for(let i=0;i<4;i++)button('puz-ch-'+i,'puz-ch-'+i,'코딩 챕터 '+(i+1),34+i*166,162,154,46);
for(let i=0;i<4;i++)button('puz-st-'+i,'puz-st-'+i,'코딩 스테이지 '+(i+1),34+i*166,216,154,48);
for(let i=0;i<7;i++)button('puz-cmd-'+i,'puz-cmd-'+i,'명령 블록 '+(i+1),28+i*96,678,88,98);
for(let i=0;i<4;i++)button('puz-slot-'+i,'puz-slot-'+i,'메인 슬롯 '+(i+1),40+i*106,836,96,164);
button('puz-fn-toggle','puz-fn-toggle','마법함수 조립 모드 전환',480,790,212,44);
for(let i=0;i<3;i++)button('puz-fn-'+i,'puz-fn-'+i,'마법함수 슬롯 '+(i+1),490+i*66,842,60,156);
button('puz-undo','puz-undo','한 칸 삭제',34,1030,146,92);
button('puz-clear','puz-clear','전체 비우기',192,1030,146,92);
button('puz-run','puz-run','출발 코드 실행 또는 다음 퍼즐',350,1030,336,92);
button('puz-hint','puz-hint','생각 단서 열기 또는 닫기',544,1147,132,62);
button('plaza-field','move','광장 이동 조이스틱',0,310,720,970);
button('fun-field','fun-act','게임 조작 영역',0,112,720,1168);
button('fun-home','home','오락실 목록으로 돌아가기',132,742,456,66).style.zIndex=3;
button('plaza-start','plaza-start','출동 또는 다음 심부름',127,1046,466,130);
button('mission-speech','mission-speech','목표 다시 듣기',604,164,62,52);
for(const [i,slot]of ['head','body','back','pet'].entries())button('tab-'+slot,'tab-'+slot,['머리','몸통','등','수호펫'][i],36+i*166,450,150,62);
for(let i=0;i<4;i++)button('part-'+i,'part-'+i,'파츠 '+(i+1),36+i%2*342,540+Math.floor(i/2)*263,306,238);
button('buy','buy','선택한 파츠 구매 또는 장착',80,1114,560,94);
for(let i=0;i<12;i++){const id=i<9?'digit-'+(i+1):['erase','digit-0','confirm'][i-9];button(id,id,i<9?String(i+1):['지우기','0','확인'][i-9],99+i%3*180,648+Math.floor(i/3)*116,162,99);}
button('cancel','cancel','입력 취소',180,1150,360,75);
button('bgm','bgm','배경음 켜기 또는 끄기',36,698,208,72);
button('sfx','sfx','효과음 켜기 또는 끄기',256,698,208,72);
button('haptics','haptics','진동 켜기 또는 끄기',476,698,208,72);
for(const [i,sid]of ['all','korean','math','science'].entries())button('subj-'+sid,'subj-'+sid,['전체 통합','국어 문해','수리 사고','과학 탐구'][i]+' 출제 모드',36+i*166,782,150,78);
button('limit-cycle','limit-cycle','일일 이용시간 가드 시간 변경',36,872,412,82);
button('limit-extend','limit-extend','오늘 이용시간 15분 연장',460,872,224,82);
button('backup-export','backup-export','세이브 백업 코드 발급',36,966,316,78);
button('backup-import','backup-import','세이브 백업 코드 복원',368,966,316,78);
button('quick-bgm','quick-bgm','로비 배경음 빠른 전환',34,1216,206,44);
button('quick-sfx','quick-sfx','로비 효과음 빠른 전환',250,1216,206,44);
button('daily-open','daily-open','오늘의 탐험 미션과 보물상자 열기',466,1216,218,44);
button('daily-banner','daily-open','오늘의 탐험 미션 배너 열기',34,1146,490,60);
button('daily-close','daily-close','미션 보드 닫기',590,232,52,52).style.zIndex=6;
button('daily-back','daily-close','오락실로 돌아가기',160,992,400,68).style.zIndex=6;
for(let i=0;i<3;i++)button('daily-claim-'+i,'daily-claim-'+i,'미션 '+(i+1)+' 보상 받기',446,346+i*150,188,88).style.zIndex=6;
button('daily-chest','daily-chest','3종 올클리어 황금 보물상자 열기',432,826,202,92).style.zIndex=6;
button('guard-codex','guard-codex','별빛 아카데미와 지식 도감 열기',104,714,512,82).style.zIndex=6;
button('guard-parents','guard-parents','보호자 센터에서 시간 연장하기',104,812,512,82).style.zIndex=6;
button('guard-close','guard-close','오락실 로비로 돌아가기',200,912,320,68).style.zIndex=6;
button('change-pin','change-pin','보호자 PIN 변경',80,1058,560,74);
AGE_BANDS.forEach((band,i)=>button('age-'+band,'age-'+band,AGE_PRESETS[band].label+' '+AGE_PRESETS[band].badge+' 맞춤 밸런스',52+i*210,540,196,98));
button('resume-run','resume-run','중단한 작전 이어하기',34,1146,430,60);
button('resume-dismiss','resume-dismiss','이어하기 배너 닫기',472,1146,52,60);
for(let i=0;i<3;i++)button('perk-'+i,'perk-'+i,'스킬 선택 '+(i+1),84,412+i*162,552,142).style.zIndex=4;
for(let i=0;i<3;i++)button('burst-'+i,'burst-'+i,'낱말 찬스 선택 '+(i+1),76,532+i*102,568,88).style.zIndex=6;
button('burst-tts','burst-tts','낱말 찬스 문제 다시 듣기',582,278,56,52).style.zIndex=6;

const backupModal=document.createElement('div');backupModal.id='backup-modal';backupModal.hidden=true;
backupModal.innerHTML='<div class="backup-card" role="dialog" aria-modal="true" aria-labelledby="backup-title"><h2 id="backup-title">세이브 백업 코드</h2><p id="backup-desc"></p><textarea id="backup-textarea" spellcheck="false" aria-label="세이브 백업 코드 입력창"></textarea><div class="backup-actions"><button id="backup-action-btn" type="button">확인</button><button id="backup-close-btn" type="button">닫기</button></div></div>';
element.append(backupModal);
const backupTitle=backupModal.querySelector('#backup-title'),backupDesc=backupModal.querySelector('#backup-desc'),backupText=backupModal.querySelector('#backup-textarea'),backupActBtn=backupModal.querySelector('#backup-action-btn'),backupCloseBtn=backupModal.querySelector('#backup-close-btn');
let backupKind='export';
for(const ev of ['pointerdown','pointermove','pointerup','click'])backupModal.addEventListener(ev,e=>e.stopPropagation());
function closeBackupModal(){backupModal.hidden=true;}
function openBackupModal(kind){
  backupKind=kind;backupDesc.style.color='#334155';backupModal.hidden=false;
  if(kind==='export'){
    const code=exportBackupCode(profile);
    backupTitle.textContent='★ 세이브 백업 코드 발급';
    backupDesc.textContent='아래 코드를 복사해 새 기기의 [백업 코드 입력·복원]에 붙여넣으면 코인·파츠·도감 기록이 그대로 복구돼요!';
    backupText.readOnly=true;backupText.value=code;backupActBtn.textContent='코드 복사하기';
    navigator.clipboard?.writeText?.(code).catch(()=>{});
  }else{
    backupTitle.textContent='★ 세이브 백업 코드 복원';
    backupDesc.textContent='발급받은 UJU1 백업 코드를 붙여넣고 [복원하기]를 눌러 주세요.';
    backupText.readOnly=false;backupText.value='';backupActBtn.textContent='이 코드로 복원하기';
  }
}
backupCloseBtn.addEventListener('click',()=>{closeBackupModal();audio.play({type:'select'});});
backupActBtn.addEventListener('click',()=>{
  if(backupKind==='export'){
    backupText.focus();backupText.select();
    navigator.clipboard?.writeText?.(backupText.value).catch(()=>{});
    backupDesc.style.color='#059669';backupDesc.textContent='✓ 백업 코드가 복사되었어요! 안전한 메모장에 보관해 주세요.';
    audio.play({type:'reward'});
  }else{
    const res=importBackupCode(profile,arcade,backupText.value);
    if(!res.ok){backupDesc.style.color='#dc2626';backupDesc.textContent='⚠ '+res.message;audio.play({type:'locked'});return;}
    center.message=res.message;closeBackupModal();event({type:'mission-win',x:360,y:540});uiKey='';syncUI();render();
  }
});


document.documentElement.style.setProperty('--safe-min',CONFIG.view.safeMinPx+'px');
document.documentElement.style.setProperty('--controls-height',CONFIG.view.controlFraction*100+'%');

function juiceEvent(e){
  if(!e)return;let x=e.x??360,y=e.y??650;
  if(arcade.mode==='stairs'){x=e.x??renderer.pose.x;y=renderer.screenY(e.y??renderer.pose.y)-110;}
  if(arcade.mode==='battle'){const p=battleView.project(e.x??arcade.battle.state.x,e.z??CONFIG.battle.playerZ,85);x=p.x;y=p.y;}
  if(arcade.mode==='runner'){x=e.x??CONFIG.runner.playerX;y=e.y??(790-arcade.runner.state.y);}
  if(arcade.mode==='plaza'){const p=adventureView.iso(e.x??arcade.plaza.state.x,e.z??arcade.plaza.state.z);x=p.x;y=p.y-45;}
  juice.impact(e,x,y);
}
function event(event){
  if(!event)return;
  if(['jump','merge','explode','armor-break','pickup','word'].includes(event.type))recordDailyEvent(profile,'actions',1);
  if(['mission-win','sentence','puzzle-win','round-clear','wave-clear'].includes(event.type)||(event.type==='explode'&&event.boss)){
    recordDailyEvent(profile,'clears',1);
    if(getActivePet(profile)==='goldbot')profile.credit(5);
  }
  audio.play(event);haptics.play(event);juiceEvent(event);
  if(arcade.mode==='stairs')renderer.handle(event);
  if(arcade.mode==='battle')battleView.handle(event);
  if(['runner','plaza'].includes(arcade.mode))adventureView.handle(event,arcade.mode);
}
function events(){
  if(arcade.mode==='stairs')for(const e of arcade.stairs.takeEvents())event(e);
  if(arcade.mode==='battle')for(const e of arcade.battle.takeEvents())event(e);
  if(['starrun','runner','plaza','merge','breaker','shooter','survivor'].includes(arcade.mode))for(const e of arcade[arcade.mode].takeEvents())event(e);
}
function speakPuzzle(){const p=arcade.stairs.state.puzzle;if(p&&!p.solved){const s=SCENARIOS.find(s=>s.id===p.id);audio.speak(s.speech,s.id);}}
function changed(){
  lobby.dailyOpen=false;lobby.timeGuardOpen=false;lobby.qrOpen=false;closeBackupModal();
  addDailyPlayTime(profile,0,true);
  transition.start();frameBudget.reset(performance.now());juice.reset(arcade.mode);audio.setMode(arcade.mode==='codex'?'story':arcade.mode);input.reset();dragId=null;adventureView.joystick=null;funView.joystick=null;center.close();wordBurst.onEnterMode(arcade.mode);
  const pet=getActivePet(profile);
  arcade.survivor.petMagnetScale=pet==='coco'?1.35:1;
  arcade.starrun.petMagnetScale=pet==='coco'?1.45:1;
  if(PLAY_MODES.includes(arcade.mode)){
    recordDailyEvent(profile,'enter_mode',arcade.mode);
    recordCourseStep(profile,'play',arcade.mode);
    if(['starrun','breaker','shooter','survivor','merge'].includes(arcade.mode)&&getActiveMod(profile,arcade.mode)&&arcade[arcade.mode].state.elapsedMs===0&&arcade[arcade.mode].state.score===0){
      arcade[arcade.mode].restart();
    }
    if(pet==='coco'&&arcade.mode==='starrun'&&arcade.starrun.state.elapsedMs===0&&arcade.starrun.state.score===0)arcade.starrun.state.shield=Math.max(arcade.starrun.state.shield,1);
    if(pet==='coco'&&arcade.mode==='shooter'&&arcade.shooter.state.wave===1&&arcade.shooter.state.score===0)arcade.shooter.state.shield=Math.max(arcade.shooter.state.shield,1);
    if(pet==='coco'&&arcade.mode==='breaker'&&arcade.breaker.state.wave===1&&arcade.breaker.state.score===0)arcade.breaker.state.wideMs=Math.max(arcade.breaker.state.wideMs,6000);
  }
  if(arcade.mode==='starcode')starCode.open();
  if(['profile','parents'].includes(arcade.mode))center.open(arcade.mode);if(arcade.mode==='stairs')renderer.syncPose();if(arcade.mode==='story'){story.open(pendingChapter??(restorationStatus(arcade,profile).complete?'epilogue':'prologue'));pendingChapter=null;}if(arcade.mode==='codex')codex.open();story.onEnterMode(arcade.mode);guide.onEnter(arcade.mode,arcade);audio.stopEffects();uiKey='';audio.play({type:'select'});events();if(arcade.mode==='stairs'&&arcade.stairs.state.mode===MODE.PUZZLE)speakPuzzle();if(arcade.mode==='plaza'&&arcade.plaza.state.phase==='briefing')audio.speak(arcade.plaza.speech);syncUI();render();
}
function advance(now){
  const delta=timer.tick(now);if(profile.writeProtected){arcade.setPaused(true);audio.pause();return;}if(arcade.paused)return;
  if(wordBurst.isOpen){
    transition.update(delta);juice.update(delta);wordBurst.update(delta);audio.setTempoScale(1);audio.update(delta,false);
    if(!wordBurst.isOpen){uiKey='';syncUI();}
    return;
  }
  if(arcade.mode==='battle')arcade.battle.setAxis(input.axis());
  if(arcade.mode==='breaker'&&!arcade.breaker.state.over)arcade.breaker.setAxis(input.axis());
  if(arcade.mode==='shooter'&&!arcade.shooter.state.over)arcade.shooter.setAxes(input.axis(),(input.isPressed('down')?1:0)-(input.isPressed('up')?1:0));
  if(arcade.mode==='merge'&&!arcade.merge.state.over&&input.axis())arcade.merge.aim(arcade.merge.state.aimX+input.axis()*delta*.68);
  if(arcade.mode==='survivor'&&!arcade.survivor.state.over&&dragId===null){const x=input.axis(),y=(input.isPressed('down')?1:0)-(input.isPressed('up')?1:0);if(x||y)arcade.interact();arcade.survivor.move(x,y);}
  if(arcade.mode==='plaza'&&dragId===null){const x=input.axis(),y=(input.isPressed('down')?1:0)-(input.isPressed('up')?1:0);if(x||y)arcade.interact();arcade.plaza.move(x+y,y-x);}
  transition.update(delta);juice.update(delta);arcade.advance(delta);story.update(delta);guide.update(delta,arcade);wordBurst.update(delta);events();
  if(wordBurst.isOpen){
    if(dragId!==null||input.active.size>0){dragId=null;adventureView.joystick=null;funView.joystick=null;arcade.runner.release();arcade.plaza.release();arcade.survivor.release();arcade.starrun.setSlide(false);arcade.starrun.releaseJump();input.reset();}
    uiKey='';syncUI();
  }
  const funOver=['starrun','merge','breaker','shooter','survivor'].includes(arcade.mode)&&arcade[arcade.mode].state.over;
  const survChoosing=arcade.mode==='survivor'&&Boolean(arcade.survivor.state.choices);
  if((funOver||survChoosing)&&(dragId!==null||input.active.size>0)){dragId=null;funView.joystick=null;arcade.survivor.release();arcade.starrun.setSlide(false);arcade.starrun.releaseJump();input.reset();}
  const funPlaying=['starrun','merge','breaker','shooter','survivor'].includes(arcade.mode)&&!funOver;
  const playing=arcade.mode==='starcode'||arcade.mode==='stairs'||arcade.mode==='runner'||arcade.mode==='battle'&&arcade.battle.state.phase==='combat'||arcade.mode==='plaza'&&arcade.plaza.state.phase==='active'||funPlaying;
  if(playing){
    addDailyPlayTime(profile,delta);
    if(isPlayTimeExhausted(profile)){
      addDailyPlayTime(profile,0,true);
      if(wordBurst.isOpen)wordBurst.close();
      if(arcade.home(false)){changed();lobby.timeGuardOpen=true;uiKey='';syncUI();render();}
      return;
    }
  }
  const tempoScale=!playing?1
    :arcade.mode==='starrun'?(arcade.starrun.state.bonusMs>0?1.22:arcade.starrun.state.blastMs>0?1.18:1.06)
    :arcade.mode==='runner'?(arcade.runner.state.goldMs>0?1.22:1.08+arcade.runner.state.slot*.04)
    :arcade.mode==='battle'?(arcade.battle.state.powerMs>0?1.18:arcade.battle.entities.some(e=>e.kind==='boss')?1.14:1.06)
    :arcade.mode==='stairs'?(arcade.stairs.state.mode===MODE.AUTO_CLIMB?1.22:1+Math.min(.16,arcade.stairs.state.combo*.008))
    :arcade.mode==='plaza'?(arcade.plaza.isBoosting?1.16:1.06)
    :arcade.mode==='shooter'?(arcade.shooter.enemies.some(e=>e.kind==='boss')?1.14:1+Math.min(.08,(arcade.shooter.state.wave-1)*.03))
    :arcade.mode==='survivor'?(1+Math.min(.15,(arcade.survivor.state.level-1)*.025))
    :arcade.mode==='breaker'?(1+Math.min(.14,arcade.breaker.state.combo*.015))
    :arcade.mode==='merge'?(1+Math.min(.12,arcade.merge.state.combo*.03)):1;
  audio.setTempoScale(tempoScale);
  audio.update(delta,playing);
  if(arcade.mode==='stairs'){
    const landing=renderer.update(delta,input);audio.play(landing);if(landing)juiceEvent(landing);juice.trail(delta,renderer.pose.x,renderer.screenY(renderer.pose.y)-renderer.pose.lift,1.3,!!renderer.jump);
    if(arcade.stairs.state.mode===MODE.PUZZLE)puzzleView.update(delta);
  }else if(arcade.mode==='battle'){battleView.update(delta);const p=battleView.project(arcade.battle.state.x,CONFIG.battle.playerZ);juice.trail(delta,p.x,p.y,.5,arcade.battle.state.powerMs>0);}
  else if(['runner','plaza'].includes(arcade.mode)){adventureView.update(delta);const s=arcade[arcade.mode].state,p=arcade.mode==='runner'?{x:CONFIG.runner.playerX-26,y:870-s.y}:adventureView.iso(s.x,s.z);juice.trail(delta,p.x,p.y,arcade.mode==='runner'?(s.goldMs?1.38:.86):.72,arcade.mode==='runner'?(s.y>0||s.goldMs>0):!!(s.vx||s.vz));}
  else if(arcade.mode==='starrun'){starRunView.update(delta);const s=arcade.starrun.state;juice.trail(delta,162,852-s.y,s.bonusMs>0||s.blastMs>0?1.35:.82,s.y>4||s.sliding||s.bonusMs>0);}
  else if(['merge','breaker','shooter','survivor'].includes(arcade.mode)){funView.update(delta);if(arcade.mode==='survivor'){const s=arcade.survivor.state;juice.trail(delta,s.x,s.y+16,.68,!!(s.vx||s.vz));}}
  else if(arcade.mode==='starcode')starCode.update(delta);
  else if(arcade.mode==='codex'){const prevQ=codex.isQuizOpen;codex.update(delta);if(prevQ!==codex.isQuizOpen){uiKey='';syncUI();}}
  else if(['profile','parents'].includes(arcade.mode))center.update(delta);else lobby.update(delta);
}
let windowBlurred=false;
const input=new Input(element,{
  press(record){
    if(windowBlurred&&!document.hidden&&!pageAway){windowBlurred=false;syncVisibility();}
    advance(performance.now());if(arcade.paused||profile.writeProtected)return;
    const action=record.action;
    if(action==='home'){
      if(wordBurst.isOpen){arcade.lastInputAt=-Infinity;wordBurst.close();}
      if(arcade.home(input.hasGameplayInput()))changed();
      return;
    }
    if(wordBurst.isOpen){
      if(action==='burst-tts'){wordBurst.speakCurrent();render();return;}
      const bIdx=action?.startsWith('burst-')?Number(action.slice(6)):action==='left'||action==='turn'?0:['up','jump','climb'].includes(action)?1:action==='right'?2:-1;
      if(bIdx>=0&&bIdx<=2){
        const res=wordBurst.choose(bIdx);
        if(res){event(res);events();uiKey='';syncUI();render();}
        return;
      }
      if(wordBurst.onOutsideTap(record.point)){uiKey='';syncUI();render();}
      return;
    }
    if(arcade.mode==='lobby'){
      if(lobby.timeGuardOpen){
        if(action==='guard-close'||action==='left'){lobby.timeGuardOpen=false;audio.play({type:'select'});uiKey='';syncUI();render();return;}
        if(action==='guard-codex'){lobby.timeGuardOpen=false;if(arcade.enter('codex'))changed();return;}
        if(action==='guard-parents'){lobby.timeGuardOpen=false;if(arcade.enter('parents'))changed();return;}
        return;
      }
      if(lobby.qrOpen){
        if(action==='qr-close'||action==='left'){lobby.qrOpen=false;audio.play({type:'select'});uiKey='';syncUI();render();return;}
        if(action==='qr-download'){
          navigator.clipboard?.writeText?.(APK_DOWNLOAD_URL).catch(()=>{});
          const dl=document.createElement('a');dl.href=APK_DOWNLOAD_URL;dl.download='uju-star-arcade.apk';dl.rel='noopener';document.body.append(dl);dl.click();dl.remove();
          lobby.qrNotice='✓ APK 내려받기 시작 & 링크가 복사되었어요!';lobby.qrNoticeMs=3200;
          audio.play({type:'reward'});uiKey='';syncUI();render();return;
        }
        return;
      }
      if(lobby.dailyOpen){
        if(action==='daily-close'||action==='left'){lobby.dailyOpen=false;audio.play({type:'select'});uiKey='';syncUI();render();return;}
        if(action?.startsWith('daily-claim-')){
          const idx=Number(action.slice(12)),won=claimDailyMission(profile,idx);
          if(won>0){lobby.dailyNotice=`★ 미션 보상 +${won} 코인 획득!`;lobby.dailyNoticeMs=2200;event({type:'power-up',coins:won,x:540,y:390+idx*150});}
          else audio.play({type:'locked'});
          uiKey='';syncUI();render();return;
        }
        if(action==='daily-chest'){
          const won=claimDailyChest(profile);
          if(won>0){lobby.dailyNotice=`★ 황금 보물상자 +${won} 코인 대박!`;lobby.dailyNoticeMs=2600;event({type:'mission-win',coins:won,x:360,y:870});}
          else audio.play({type:'locked'});
          uiKey='';syncUI();render();return;
        }
        return;
      }
      if(action==='daily-open'){lobby.dailyOpen=true;lobby.dailyNotice='';audio.play({type:'select'});uiKey='';syncUI();render();return;}
      if(action==='apk-qr-open'){lobby.qrOpen=true;lobby.qrNotice='';audio.play({type:'select'});uiKey='';syncUI();render();return;}
      lobby.tap(action);
      if(action==='train'){audio.play({type:'train'});return;}
      if(action==='quick-bgm'||action==='quick-sfx'){
        profile.setting(action==='quick-bgm'?'bgm':'sfx');
        audio.applySettings();audio.play({type:'select'});uiKey='';syncUI();render();return;
      }
      if((action==='resume-run'||PLAY_MODES.includes(action))&&getAcademyStatus(profile).timeLimitReached){
        lobby.timeGuardOpen=true;audio.play({type:'select'});uiKey='';syncUI();render();return;
      }
      if(action==='resume-run'){if(arcade.resumeRun())changed();return;}
      if(action==='resume-dismiss'){arcade.dismissActiveRun();audio.play({type:'select'});uiKey='';syncUI();render();return;}
      if(action?.startsWith('story-open-')){pendingChapter=action.slice(11);if(arcade.enter('story'))changed();return;}
      render(true);
      if(arcade.enter(action))changed();else audio.play({type:'locked'});
      return;
    }
    if(['profile','parents'].includes(arcade.mode)){
      if(!backupModal.hidden)return;
      const mapped=action==='up'&&center.keypad?'confirm':action;center.action(mapped??'').then(e=>{if(e?.ageChanged)arcade.applyAgeBand();if(e?.backupModal)openBackupModal(e.backupModal);if(e)event(e);audio.applySettings();uiKey='';syncUI();render();});return;
    }
    if(arcade.mode==='story'){
      const mapped=action==='left'||action==='turn'?'story-prev':['right','up','climb','jump'].includes(action)?'story-next':action;
      const res=story.act(mapped??'');
      if(res?.type==='launch-mode'){
        if(getAcademyStatus(profile).timeLimitReached){if(arcade.home(false)){changed();lobby.timeGuardOpen=true;uiKey='';syncUI();render();}}
        else if(arcade.home(false)&&arcade.enter(res.mode))changed();
      }
      else if(res?.type==='close-story'){if(arcade.home(false))changed();}
      else if(res){event(res);syncUI();render();}
      return;
    }
    if(arcade.mode==='starcode'){
      if(action==='mod-canvas'&&record.point)dragId=record.id;
      const res=starCode.act(action??'',record.point);
      if(res?.type==='launch-mod-game'){
        const target=res.mode;
        if(getAcademyStatus(profile).timeLimitReached){if(arcade.home(false)){changed();lobby.timeGuardOpen=true;uiKey='';syncUI();render();}}
        else if(arcade.home(false)){arcade[target].reset();if(arcade.enter(target))changed();}
        return;
      }
      if(res){guide.onAction('starcode');event(res);}
      uiKey='';syncUI();render();
      return;
    }
    if(arcade.mode==='codex'){
      let mapped=action;
      if(codex.isQuizOpen){
        if(action==='left'||action==='turn')mapped='burst-0';
        else if(['up','jump','climb'].includes(action))mapped='burst-1';
        else if(action==='right')mapped='burst-2';
      }else if(codex.tab!=='academy'){
        if(action==='left'||action==='turn')mapped='codex-prev';
        else if(action==='right')mapped='codex-next';
      }
      const res=codex.act(mapped??'');
      if(res?.type==='launch-mode'){
        if(getAcademyStatus(profile).timeLimitReached){if(arcade.home(false)){changed();lobby.timeGuardOpen=true;uiKey='';syncUI();render();}}
        else if(arcade.home(false)&&arcade.enter(res.mode))changed();
        return;
      }
      if(res?.ageChanged)arcade.applyAgeBand();
      if(res)event(res);
      uiKey='';syncUI();render();
      return;
    }
    if(arcade.mode==='starrun'){
      const g=arcade.starrun;
      if(g.state.over){
        if((g.state.overMs??0)<420)return;
        g.restart();story.onEnterMode('starrun');events();uiKey='';syncUI();render();return;
      }
      if(['star-jump','jump','up','climb','right'].includes(action)){
        record.gameplay=true;arcade.interact();guide.onAction('starrun');g.jump();events();render();
      }else if(['star-slide','down','turn','left'].includes(action)){
        record.gameplay=true;arcade.interact();guide.onAction('starrun');g.setSlide(true);events();render();
      }
      return;
    }
    if(['merge','breaker','shooter','survivor'].includes(arcade.mode)){
      const g=arcade[arcade.mode];
      if(g.state.over){
        if((g.state.overMs??0)<420)return;
        g.restart();story.onEnterMode(arcade.mode);events();syncUI();render();return;
      }
      record.gameplay=true;arcade.interact();guide.onAction(arcade.mode);
      if(arcade.mode==='merge'){
        if(record.point){dragId=record.id;g.aim(record.point.x);}
        else if(['up','down','climb','jump'].includes(action)){g.drop();events();}
      }else if(arcade.mode==='breaker'){
        if(record.point&&dragId===null){dragId=record.id;g.steer(record.point.x);}
      }else if(arcade.mode==='shooter'){
        if(record.point&&dragId===null){dragId=record.id;g.moveTo(record.point.x,record.point.y);}
      }else if(arcade.mode==='survivor'){
        if(g.state.choices){
          const idx=action?.startsWith('perk-')?Number(action.slice(5)):action==='left'?0:['up','jump','climb'].includes(action)?1:action==='right'?2:-1;
          if(idx>=0&&g.choosePerk(idx)){events();uiKey='';syncUI();render();}
          return;
        }
        if(record.point&&dragId===null){dragId=record.id;funView.joystick={x:record.point.x,y:record.point.y,knobX:record.point.x,knobY:record.point.y};}
      }
      return;
    }
    if(arcade.mode==='runner'){
      if(['jump','up','climb'].includes(action)){record.gameplay=true;arcade.interact();guide.onAction('runner');arcade.runner.press();}return;
    }
    if(arcade.mode==='plaza'){
      if(action==='mission-speech'){arcade.plaza.remind();events();return;}
      if(action==='plaza-start'||(['briefing','success'].includes(arcade.plaza.state.phase)&&['up','jump','climb'].includes(action))){if(arcade.plaza.state.phase!=='success'||arcade.plaza.state.resultMs>=CONFIG.plaza.resultMs){arcade.plaza.start();changed();}return;}
      if(arcade.plaza.state.phase==='active'&&(record.point||['left','right','up','down'].includes(action))){record.gameplay=true;arcade.interact();guide.onAction('plaza');if(record.point&&dragId===null){dragId=record.id;adventureView.joystick={x:record.point.x,y:record.point.y,knobX:record.point.x,knobY:record.point.y};}}return;
    }
    if(arcade.mode==='stairs'){
      if(arcade.stairs.state.mode===MODE.PUZZLE){
        if(action==='speech'){arcade.interact();speakPuzzle();return;}
        const keyInput=record.id.startsWith('key:');
        const index=action==='choice-0'||keyInput&&['left','turn'].includes(action)?0:action==='choice-1'||keyInput&&['right','up','climb'].includes(action)?1:null;
        if(index!==null){record.gameplay=true;arcade.interact();event(arcade.stairs.choose(index));}
      }else{
        const mapped=['turn','left'].includes(action)?ACTION.TURN:['climb','right','up'].includes(action)?ACTION.CLIMB:record.point?actionAt(record.point):null;
        if(mapped){record.action=mapped;record.gameplay=true;arcade.interact();guide.onAction('stairs');const e=arcade.stairs.act(mapped);renderer.handle(e,mapped,record.point);audio.play(e);haptics.play(e);juiceEvent(e);events();}
      }
    }else if(arcade.mode==='battle'){
      if(arcade.battle.state.phase!=='combat'){
        if(input.hasGameplayInput())return;
        const p=arcade.battle.state.phase;
        const accepted=(action==='weapon-0'||(p==='result'&&action==='left'))?arcade.battle.choose(0):(action==='weapon-1'||(p==='result'&&action==='right'))?arcade.battle.choose(1):(action==='replay'||(p==='complete'&&['up','jump','climb'].includes(action)))?arcade.battle.replay():action?.startsWith('loadout-')?arcade.battle.selectLoadout(action.slice(8)):action?.startsWith('route-')?arcade.battle.selectRoute(Number(action.slice(6))):false;
        if(accepted){arcade.interact();changed();}return;
      }
      if(['left','right'].includes(action)){record.gameplay=true;arcade.interact();guide.onAction('battle');}
      else if(record.point){record.gameplay=true;arcade.interact();guide.onAction('battle');if(dragId===null){dragId=record.id;arcade.battle.steer((record.point.x-360)/300);}}
    }
    syncUI();
  },
  move(record){
    if(arcade.mode==='starcode'&&record.id===dragId&&!arcade.paused){if(starCode.paintStudioCell(record.point,true)){audio.play({type:'pickup'});render();}return;}
    if(arcade.mode==='plaza'&&record.id===dragId&&!arcade.paused){advance(performance.now());arcade.interact();const j=adventureView.joystick;if(j){const dx=record.point.x-j.x,dy=record.point.y-j.y,len=Math.hypot(dx,dy),k=len>CONFIG.plaza.joystickRadius?CONFIG.plaza.joystickRadius/len:1;j.knobX=j.x+dx*k;j.knobY=j.y+dy*k;const x=dx*k/CONFIG.plaza.joystickRadius,y=dy*k/CONFIG.plaza.joystickRadius;arcade.plaza.move(x/44+y/33,y/33-x/44);const magnitude=Math.min(1,len/CONFIG.plaza.joystickRadius),v=arcade.plaza.state,n=Math.hypot(v.vx,v.vz);if(n)arcade.plaza.move(v.vx/n*magnitude,v.vz/n*magnitude);}}
    if(arcade.mode==='battle'&&record.id===dragId&&!arcade.paused){advance(performance.now());arcade.interact();arcade.battle.steer((record.point.x-360)/300);}
    if(arcade.mode==='merge'&&record.id===dragId&&!arcade.paused){advance(performance.now());if(!arcade.merge.state.over&&record.id===dragId){arcade.interact();arcade.merge.aim(record.point.x);}}
    if(arcade.mode==='breaker'&&record.id===dragId&&!arcade.paused){advance(performance.now());if(!arcade.breaker.state.over&&record.id===dragId){arcade.interact();arcade.breaker.steer(record.point.x);}}
    if(arcade.mode==='shooter'&&record.id===dragId&&!arcade.paused){advance(performance.now());if(!arcade.shooter.state.over&&record.id===dragId){arcade.interact();arcade.shooter.moveTo(record.point.x,record.point.y);}}
    if(arcade.mode==='survivor'&&record.id===dragId&&!arcade.paused){advance(performance.now());const j=funView.joystick;if(!arcade.survivor.state.over&&record.id===dragId&&j){arcade.interact();const dx=record.point.x-j.x,dy=record.point.y-j.y,len=Math.hypot(dx,dy),r=80,k=len>r?r/len:1;j.knobX=j.x+dx*k;j.knobY=j.y+dy*k;arcade.survivor.move(dx/r,dy/r);}}
  },
  release(record){
    if(arcade.mode==='starrun'){
      const stillSliding=[...input.active.values()].some(r=>['star-slide','down','turn','left'].includes(r.action));
      arcade.starrun.setSlide(stillSliding);
      if(['star-jump','jump','up','climb','right'].includes(record.action)){
        const stillJumping=[...input.active.values()].some(r=>['star-jump','jump','up','climb','right'].includes(r.action));
        if(!stillJumping)arcade.starrun.releaseJump();
      }
    }
    if(arcade.mode==='runner'&&record.gameplay)arcade.runner.releaseJump();
    if(arcade.mode==='merge'&&record.id===dragId&&!arcade.paused&&!arcade.merge.state.over){arcade.merge.drop(record.point?.x);events();}
    if(record.id===dragId){dragId=null;adventureView.joystick=null;funView.joystick=null;arcade.plaza.release();arcade.survivor.release();}
    if(record.gameplay)arcade.interact();
  }
},()=>{if(!arcade.paused)audio.unlock();});

function syncUI(){
  const puzzle=arcade.mode==='stairs'&&arcade.stairs.state.mode===MODE.PUZZLE;
  const phase=arcade.battle.state.phase;
  const funOver=['starrun','merge','breaker','shooter','survivor'].includes(arcade.mode)&&Boolean(arcade[arcade.mode].state.over);
  const survChoices=arcade.mode==='survivor'&&!funOver?arcade.survivor.state.choices:null;
  const rescued=profile.data.progress.battle.harbor?.rescued??0;
  const hasResume=Boolean(profile.data.activeRun);
  const burstOpen=wordBurst.isOpen;
  const codexQuiz=arcade.mode==='codex'&&codex.isQuizOpen;
  const burstSig=burstOpen?(wordBurst.card.phase+':'+wordBurst.card.options.join(',')):codexQuiz?(codex.quiz.phase+':'+codex.quiz.options.join(',')):'';
  const dailyOpen=arcade.mode==='lobby'&&lobby.dailyOpen;
  const guardOpen=arcade.mode==='lobby'&&lobby.timeGuardOpen;
  const qrOpen=arcade.mode==='lobby'&&lobby.qrOpen;
  const isNativeApk=location.hostname==='appassets.androidplatform.net';
  const curSubj=getCurriculumSummary(profile).subjectFilter;
  const acKey=getAcademyQuickKey(profile);
  const codeKey=arcade.mode==='starcode'?(starCode.tab+':'+starCode.targetGame+':'+starCode.stageIdx):'';
  const key=center.stage+':'+center.slot+':'+arcade.plaza.state.phase+':'+arcade.mode+':'+puzzle+':'+phase+':'+funOver+':'+rescued+':'+hasResume+':'+profile.ageBand+':'+story.chapter+':'+story.page+':'+codex.tab+':'+codex.page+':'+codexQuiz+':'+codeKey+':'+curSubj+':'+burstSig+':'+dailyOpen+':'+guardOpen+':'+qrOpen+':'+acKey+':'+getActivePet(profile)+':'+(survChoices?.join(',')??'')+':'+(arcade.stairs.state.puzzle?.choices.join(',')??'');
  if(key!==uiKey){
    if(arcade.mode==='battle'&&phase!=='combat'){input.reset();dragId=null;}
    uiKey=key;
    for(const [id,node]of controls){
      node.hidden=!(arcade.mode==='lobby'&&guardOpen&&['guard-codex','guard-parents','guard-close'].includes(id)
        ||arcade.mode==='lobby'&&!guardOpen&&qrOpen&&['qr-top-close','qr-download','qr-close'].includes(id)
        ||arcade.mode==='lobby'&&!guardOpen&&!qrOpen&&dailyOpen&&(id==='daily-close'||id==='daily-back'||id==='daily-chest'||id.startsWith('daily-claim-'))
        ||arcade.mode==='lobby'&&!guardOpen&&!qrOpen&&!dailyOpen&&(id.startsWith('mode-')||id.startsWith('story-open-')||['avatar','coins','parents','story-open','codex-open','quick-bgm','quick-sfx','daily-open'].includes(id)||(id==='apk-qr-open'&&!isNativeApk))
        ||arcade.mode==='lobby'&&!guardOpen&&!qrOpen&&!dailyOpen&&hasResume&&(id==='resume-run'||id==='resume-dismiss')
        ||arcade.mode==='lobby'&&!guardOpen&&!qrOpen&&!dailyOpen&&!hasResume&&id==='daily-banner'
        ||arcade.mode==='lobby'&&!guardOpen&&!qrOpen&&!dailyOpen&&id==='harbor-train'&&!!(rescued&1)
        ||arcade.mode!=='lobby'&&id==='home'
        ||(burstOpen||codexQuiz)&&(id==='burst-tts'||id.startsWith('burst-'))
        ||codexQuiz&&id==='codex-quiz-close'
        ||arcade.mode==='codex'&&!codexQuiz&&(id.startsWith('codex-tab-')||id==='codex-practice'||(codex.tab==='academy'&&(id.startsWith('slot-')||id==='academy-placement'))||(codex.tab!=='academy'&&(id.startsWith('codex-card-')||['codex-prev','codex-next'].includes(id))))
        ||!burstOpen&&arcade.mode==='story'&&(id.startsWith('story-ch-')||['story-prev','story-next'].includes(id))
        ||!burstOpen&&arcade.mode==='battle'&&phase==='combat'&&id==='battle-field'
        ||!burstOpen&&arcade.mode==='battle'&&phase==='result'&&id.startsWith('weapon-')
        ||!burstOpen&&arcade.mode==='battle'&&phase==='complete'&&(id==='replay'||id.startsWith('loadout-')||id.startsWith('route-'))
        ||!burstOpen&&arcade.mode==='stairs'&&!puzzle&&['turn','climb'].includes(id)
        ||!burstOpen&&puzzle&&['choice-0','choice-1','speech'].includes(id)
        ||!burstOpen&&arcade.mode==='runner'&&id==='runner-jump'
        ||!burstOpen&&arcade.mode==='starrun'&&((!funOver&&['star-slide','star-jump'].includes(id))||(funOver&&['fun-field','fun-home'].includes(id)))
        ||!burstOpen&&arcade.mode==='starcode'&&(id.startsWith('code-tab-')||(starCode.tab==='studio'&&(id.startsWith('mod-game-')||id.startsWith('mod-rule-')||['mod-preset-a','mod-preset-b','mod-clear-grid','mod-canvas','mod-reset','mod-play'].includes(id)||(id.startsWith('mod-brush-')&&Number(id.slice(10))<MOD_SPECS[starCode.targetGame].brushes.length)))||(starCode.tab==='puzzle'&&(id.startsWith('puz-ch-')||id.startsWith('puz-st-')||id.startsWith('puz-cmd-')||id.startsWith('puz-slot-')||id.startsWith('puz-fn-')||['puz-fn-toggle','puz-undo','puz-clear','puz-run','puz-hint'].includes(id))))
        ||!burstOpen&&arcade.mode==='plaza'&&(id==='mission-speech'||arcade.plaza.state.phase==='active'&&id==='plaza-field'||['briefing','success'].includes(arcade.plaza.state.phase)&&id==='plaza-start')
        ||!burstOpen&&['merge','breaker','shooter','survivor'].includes(arcade.mode)&&((id==='fun-field'&&!survChoices)||(funOver&&id==='fun-home')||(survChoices&&id.startsWith('perk-')))
        ||['profile','parents'].includes(arcade.mode)&&(center.stage==='shop'&&(id.startsWith('tab-')||id.startsWith('part-')||id==='buy')||center.keypad&&(id.startsWith('digit-')||['erase','confirm','cancel'].includes(id))||center.stage==='dashboard'&&(['bgm','sfx','haptics','limit-cycle','limit-extend','backup-export','backup-import','change-pin'].includes(id)||id.startsWith('age-')||id.startsWith('subj-'))));
    }
    if(burstOpen||codexQuiz){
      const opts=burstOpen?wordBurst.card.options:codex.quiz.options;
      opts.forEach((opt,i)=>controls.get('burst-'+i)?.setAttribute('aria-label',`${i+1}번 선택지: ${opt}`));
    }
    if(arcade.mode==='lobby'){
      controls.get('quick-bgm')?.setAttribute('aria-pressed',String(audio.bgmEnabled));
      controls.get('quick-sfx')?.setAttribute('aria-pressed',String(audio.sfxEnabled));
    }
    if(arcade.mode==='parents'&&center.stage==='dashboard'){
      controls.get('bgm')?.setAttribute('aria-pressed',String(audio.bgmEnabled));
      controls.get('sfx')?.setAttribute('aria-pressed',String(audio.sfxEnabled));
      controls.get('haptics')?.setAttribute('aria-pressed',String(Boolean(profile.data.settings.haptics)));
    }
    if(survChoices){
      survChoices.forEach((pid,i)=>{
        const info=SURVIVOR_PERKS.find(p=>p.id===pid);
        if(info)controls.get('perk-'+i)?.setAttribute('aria-label',`${info.name} · ${info.desc}`);
      });
    }
    if(arcade.mode==='parents'&&center.stage==='dashboard'){
      for(const band of AGE_BANDS)controls.get('age-'+band)?.setAttribute('aria-pressed',String(profile.ageBand===band));
      for(const sid of ['all','korean','math','science'])controls.get('subj-'+sid)?.setAttribute('aria-pressed',String(curSubj===sid));
    }
    if(arcade.mode==='lobby'&&hasResume){
      controls.get('resume-run')?.setAttribute('aria-label','중단한 작전 이어하기: '+lobby.describeActiveRun(profile.data.activeRun));
    }
    if(arcade.mode==='story'){
      const canPrev=story.page>0||CHAPTER_TABS.findIndex(t=>t.id===story.chapter)>0;
      controls.get('story-prev')?.setAttribute('aria-disabled',String(!canPrev));
    }
    if(arcade.mode==='profile'&&center.stage==='shop')center.parts.forEach((p,i)=>controls.get('part-'+i).setAttribute('aria-label',p.name+(p.legendary?' 전설':'')+' '+p.price+' 코인'));
    if(puzzle){const p=arcade.stairs.state.puzzle,s=SCENARIOS.find(s=>s.id===p.id);p.choices.forEach((choice,i)=>controls.get('choice-'+i).setAttribute('aria-label',s.labels[s.choices.indexOf(choice)]));}
    if(arcade.mode==='battle'&&phase==='result')arcade.battle.offers.forEach((o,i)=>controls.get('weapon-'+i).setAttribute('aria-label',CONFIG.campaign.weapons[o.id].name+(o.rank===2?' 강화':'')+' 선택, 다음 라운드'));
    canvas.setAttribute('aria-label',arcade.mode==='story'?'은하계 재건 동화 극장':arcade.mode==='starcode'?'우주의 코딩 공방과 게임 재설계 스튜디오':arcade.mode==='starrun'?'우주의 별빛 런 쿠키런 별자리 트랙':arcade.mode==='merge'?'행성 팡팡 머지 중력로':arcade.mode==='breaker'?'멀티볼 벽돌깨기 운석 방벽':arcade.mode==='shooter'?'은하 제트 슈팅 성운 항로':arcade.mode==='survivor'?'스타 서바이벌 별꽃 초원':arcade.mode==='battle'?'지원품을 고르고 별빛특급을 구하는 다리 전투':puzzle?'상황 그림과 구름 등대 다리':arcade.mode==='stairs'?'하늘 위 블록 계단과 캐릭터':arcade.mode==='runner'?'자동 달리기와 세 부스터 슬롯':arcade.mode==='plaza'?'쿼터뷰 광장과 스타 코어':arcade.mode==='parents'?'보호자 확인과 누적 지표':arcade.mode==='profile'?'아바타 파츠 상점':'우주 스타 10종 특급 오락실');
  }
  const enabled=['profile','parents','story','codex'].includes(arcade.mode)||wordBurst.isOpen||arcade.canHome(input.hasGameplayInput());
  const home=controls.get('home');if(home.getAttribute('aria-disabled')!==String(!enabled))home.setAttribute('aria-disabled',String(!enabled));
  for(const id of ['weapon-0','weapon-1','replay']){const node=controls.get(id),disabled=String(arcade.battle.state.resultMs<CONFIG.campaign.resultGuardMs);if(node.getAttribute('aria-disabled')!==disabled)node.setAttribute('aria-disabled',disabled);}
  if(arcade.mode==='battle'&&phase==='complete'){
    for(const id of Object.keys(CONFIG.campaign.weapons)){const node=controls.get('loadout-'+id),disabled=String(arcade.battle.state.resultMs<CONFIG.campaign.resultGuardMs||!arcade.battle.progress.unlocked[id]),pressed=String(arcade.battle.state.weapon===id);if(node.getAttribute('aria-disabled')!==disabled)node.setAttribute('aria-disabled',disabled);if(node.getAttribute('aria-pressed')!==pressed)node.setAttribute('aria-pressed',pressed);}
    for(let i=0;i<2;i++){const node=controls.get('route-'+i),pressed=String(arcade.battle.progress.harbor.route===i);if(node.getAttribute('aria-pressed')!==pressed)node.setAttribute('aria-pressed',pressed);}
  }
  const value='코인 '+profile.coins;if(score.value!==value)score.value=value;
}
function render(force=false){
  ctx.setTransform(canvas.width/720,0,0,canvas.height/1280,0,0);
  const canHome=arcade.canHome(input.hasGameplayInput());
  if(!force&&!arcade.paused&&juice.frozen())return;
  if(arcade.mode==='stairs'){
    if(arcade.stairs.state.mode===MODE.PUZZLE)puzzleView.render(canHome);else renderer.render(canHome);
  }else if(arcade.mode==='battle')battleView.render(canHome);
  else if(arcade.mode==='runner')adventureView.runnerView(canHome,input.isPressed('jump')||input.isPressed('up'));
  else if(arcade.mode==='plaza')adventureView.plazaView(canHome);
  else if(arcade.mode==='starcode')starCode.render();
  else if(arcade.mode==='starrun')starRunView.render(canHome);
  else if(arcade.mode==='merge')funView.renderMerge(canHome);
  else if(arcade.mode==='breaker')funView.renderBreaker(canHome);
  else if(arcade.mode==='shooter')funView.renderShooter(canHome);
  else if(arcade.mode==='survivor')funView.renderSurvivor(canHome);
  else if(arcade.mode==='story')story.renderTheater();
  else if(arcade.mode==='codex')codex.render();
  else if(['profile','parents'].includes(arcade.mode))center.render();else lobby.render();
  drawModeCompanion(ctx,arcade.mode,arcade,{renderer,battleView,adventureView},getActivePet(profile),arcade.clock);
  if(wordBurst.isOpen){
    if(wordBurst.card?.phase==='win'){wordBurst.render();juice.render();}
    else{juice.render();wordBurst.render();}
  }else{
    juice.render();
    story.renderBubble();
    guide.render(arcade);
  }
  transition.render(ctx);
  if(profile.writeProtected){lobby.art.rect(0,0,720,1280,'#10203df5');lobby.art.text('새 버전으로 다시 열어 주세요',360,574,32,'#fff0ba');lobby.art.text('저장된 기록은 안전하게 그대로 두었습니다',360,637,23,'#c0ddec');return;}
  if(arcade.paused){lobby.art.rect(0,0,720,1280,'#11234790');lobby.art.rect(300,570,120,120,'#14284ce6',28);lobby.art.rect(333,602,17,53,'#fff3cf',3);lobby.art.rect(372,602,17,53,'#fff3cf',3);}
}
function backingResize(){return renderer.resize(viewWidth,viewHeight,Math.max(1,Math.min(viewDpr,CONFIG.view.maxDpr)*frameBudget.scale));}
function frame(now){
  frameId=null;
  if(!framePacer.due(now)){if(!arcade.paused)frameId=requestAnimationFrame(frame);return;}
  const start=performance.now();
  // Resize before drawing: never clear the presented frame or release an owned touch.
  const resized=qualityPending&&backingResize();qualityPending=false;
  advance(now);syncUI();render(resized);frames+=1;
  if(frameBudget.sample(now,performance.now()-start))qualityPending=true;
  if(!arcade.paused)frameId=requestAnimationFrame(frame);
}
function resize(){
  transition.stop();
  const rect=element.getBoundingClientRect(),w=rect.width,h=rect.height,dpr=window.devicePixelRatio||1;
  if(Math.abs(w-viewWidth)<.5&&Math.abs(h-viewHeight)<.5&&dpr===viewDpr)return;
  viewWidth=w;viewHeight=h;viewDpr=dpr;
  backingResize();qualityPending=false;frameBudget.reset(performance.now());input.reset();dragId=null;adventureView.joystick=null;funView.joystick=null;arcade.runner.release();arcade.plaza.release();arcade.survivor.release();arcade.starrun.setSlide(false);arcade.starrun.releaseJump();render(true);
}
function syncVisibility(){
  const paused=document.hidden||pageAway||windowBlurred;if(paused===arcade.paused)return;
  advance(performance.now());arcade.setPaused(paused);input.reset();dragId=null;adventureView.joystick=null;funView.joystick=null;
  if(paused){closeBackupModal();addDailyPlayTime(profile,0,true);transition.stop();juice.stop();audio.pause();haptics.stop();if(['profile','parents'].includes(arcade.mode))center.open(arcade.mode);profile.save();if(frameId!==null)cancelAnimationFrame(frameId);frameId=null;render();}
  else{timer.reset(performance.now());framePacer.reset();frameBudget.reset(performance.now());audio.resume();events();if(arcade.mode==='stairs')speakPuzzle();if(frameId===null)frameId=requestAnimationFrame(frame);}
}
const ro=new ResizeObserver(resize);ro.observe(viewport);ro.observe(element);window.visualViewport?.addEventListener('resize',resize);window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',syncVisibility);
window.addEventListener('blur',()=>{windowBlurred=!document.hasFocus();syncVisibility();});
window.addEventListener('focus',()=>{windowBlurred=false;syncVisibility();});
window.addEventListener('pagehide',()=>{pageAway=true;syncVisibility();});window.addEventListener('pageshow',()=>{pageAway=false;windowBlurred=false;syncVisibility();});
syncUI();resize();frameId=requestAnimationFrame(frame);syncVisibility();
setupPWA(()=>{arcade.setPaused(true);profile.save();});
if(new URLSearchParams(location.search).has('debug'))Object.defineProperty(window,'__uju',{value:Object.freeze({snapshot:()=>({
  screen:arcade.mode,paused:arcade.paused,clock:arcade.clock,canHome:arcade.canHome(input.hasGameplayInput()),profile:profile.snapshot(),
  stairs:arcade.stairs.snapshot(),battle:arcade.battle.snapshot(),runner:arcade.runner.snapshot(),plaza:arcade.plaza.snapshot(),
  merge:arcade.merge.snapshot(),breaker:arcade.breaker.snapshot(),shooter:arcade.shooter.snapshot(),survivor:arcade.survivor.snapshot(),starrun:arcade.starrun.snapshot(),
  center:{stage:center.stage,slot:center.slot,selected:center.selected,question:center.stage==='gate'?[center.a,center.b]:null},guide:guide.snapshot(),wordBurst:wordBurst.snapshot(),codex:codex.snapshot(),starcode:starCode.snapshot(),academy:{...getAcademyStatus(profile),timeGuardOpen:lobby.timeGuardOpen,backupModalOpen:!backupModal.hidden},progression:{activePet:getActivePet(profile),dailyOpen:lobby.dailyOpen,daily:getDailyStatus(profile),mastery:getTotalMasteryStars(profile,arcade)},joystick:adventureView.joystick,visual:renderer.snapshot(),
  battleVisual:{particles:battleView.particles.filter(p=>p.life>0).length,visibleSquad:Math.min(CONFIG.battle.maxVisibleSquad,Math.round(battleView.displaySquad)),spriteFrames:battleView.troopSprites.length,
    impacts:battleView.impacts.filter(p=>p.life>0).length,debris:battleView.debris.filter(p=>p.life>0).length,loot:battleView.loot.filter(p=>p.life>0).length,
    totalImpacts:battleView.totalImpacts,totalBreaks:battleView.totalBreaks,reduced:battleView.reduced},
  audio:audio.diagnostics(),juice:juice.snapshot(),materials:materialStats(),performance:{...frameBudget.snapshot(),targetFps:CONFIG.performance.targetFps,backingWidth:canvas.width,backingHeight:canvas.height},frames,readyMs,activeInputs:input.active.size,dragId,audioState:audio.context?.state??'locked',voices:audio.voices.size,features:{...CONFIG.features}
})})});
