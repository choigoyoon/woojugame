import { Art, accessibleBadgeFill } from './art.js';
import { drawSpriteFit, drawStoryPanel, ensureSprites } from './sprites.js';
import { trainParts } from './harbor-art.js';
import { readFunRecords } from './fun-games.js';
import { MOD_SPECS, readStarCode, countActiveMods } from './game-mods.js';

export const PROLOGUE_PANELS = Object.freeze([
  {
    sheet: 'storyPrologue',
    idx: 0,
    speaker: '역장 코코',
    portrait: 'buddy_coco',
    badgeCol: '#10b981',
    title: '서장 1 · 별빛이 흐르던 하늘 항구',
    line1: '구름 위 하늘 항구에는 밤마다 은하수 철도를 달리는',
    line2: '별빛특급의 따뜻한 기적 소리가 울려 퍼졌어요.',
    sub: '수습 파일럿 우주와 코코가 가장 사랑하던 반짝이는 고향이었죠.',
  },
  {
    sheet: 'storyPrologue',
    idx: 1,
    speaker: '별요정 피코',
    portrait: 'buddy_pico',
    badgeCol: '#0ea5e9',
    title: '서장 2 · 유성 폭풍과 멈춰버린 8구역',
    line1: '어느 날 어둠의 유성 폭풍이 쏟아지며 여덟 정거장의 별불이 꺼지고,',
    line2: '항구를 지키던 다정한 수호자들마저 겁에 질려 고립되고 말았어요!',
    sub: '아기 태양 솔라부터 크라켄, UFO 함장님까지 모두 도움을 기다리고 있어요.',
  },
  {
    sheet: 'storyPrologue',
    idx: 2,
    speaker: '특공대 우주',
    portrait: 'hero',
    badgeCol: '#f43f5e',
    title: '서장 3 · 손바닥 위의 마지막 별씨앗',
    line1: '어둠 속에 주저앉은 피코의 희미한 별빛을 두 손으로 감싸며,',
    line2: '우주는 떨리는 목소리로 따뜻하게 약속했어요.',
    sub: '“울지 마, 피코. 여덟 구역의 이웃들을 우리가 하나씩 꼭 도와주자!”',
  },
  {
    sheet: 'storyPrologue',
    idx: 3,
    speaker: '특공대 우주',
    portrait: 'pilot_jump',
    badgeCol: '#f59e0b',
    title: '서장 4 · 출동! 은하계 재건 수호대',
    line1: '사연 있는 여덟 구역의 이웃들에게 다시 따뜻한 아침을 선물하기 위해!',
    line2: '우주와 피코, 코코의 8편의 옴니버스 재건 동화가 시작됩니다!',
    sub: '상단 탭에서 1화~8화 이야기를 골라 보거나 원하는 구역으로 출동하세요!',
  },
]);

export const EPILOGUE_PANELS = Object.freeze([
  {
    sheet: 'storyEpilogue',
    idx: 0,
    speaker: '특공대 우주',
    portrait: 'hero',
    badgeCol: '#0284c7',
    title: '종장 1 · 여덟 번째 별불이 켜지던 순간',
    line1: '시계탑 요정 기어와 함께 마지막 스타 코어를 중앙 원자로에 맞추자,',
    line2: '시린 어둠을 녹이는 황금빛 오로라가 온 항구로 퍼져 나갔어요.',
    sub: '멈춰 있던 하늘 항구의 시계바늘이 다시 힘차게 뛰기 시작했답니다.',
  },
  {
    sheet: 'storyEpilogue',
    idx: 1,
    speaker: '역장 코코',
    portrait: 'buddy_coco',
    badgeCol: '#10b981',
    title: '종장 2 · 다시 미소 짓는 은하의 이웃들',
    line1: '겁먹었던 크라켄도, 고장 났던 제논 함장님도, 꽃밭 골렘과 슬라임도,',
    line2: '모두 원래의 다정한 미소를 되찾고 손을 흔들어 인사했어요.',
    sub: '누구 하나 나쁜 악당이 아니라, 따뜻한 손길을 기다리던 이웃이었던 거예요.',
  },
  {
    sheet: 'storyEpilogue',
    idx: 2,
    speaker: '별요정 피코',
    portrait: 'buddy_pico',
    badgeCol: '#8b5cf6',
    title: '종장 3 · 밤하늘을 수놓은 여덟 개의 등불',
    line1: '뿌우우—! 힘찬 기적과 함께 별빛특급이 은하수 철길로 날아오르자,',
    line2: '솔라·프리즘·루나·블루가 밝힌 여덟 정거장이 반딧불이처럼 화답했어요.',
    sub: '우주가 맺은 여덟 번의 우정이 모여 은하 전체의 새벽이 되었습니다.',
  },
  {
    sheet: 'storyEpilogue',
    idx: 3,
    speaker: '태양 기사 우주',
    portrait: 'pilot_gold',
    badgeCol: '#f59e0b',
    title: '종장 4 · 언제나 네 곁에서 반짝일게',
    line1: '별똥별이 내리는 새벽 열차 위에서 우주는 친구들을 꼭 안았어요.',
    line2: '“함께해 줘서 고마워! 네가 이어 준 이 은하는 영원히 따뜻할 거야!”',
    sub: '★ 은하계 재건 수호대 전 구역 대단원 완결 · 모든 이웃에게 평화가 찾아왔습니다 ★',
  },
]);

export const SECTOR_EPISODES = Object.freeze({
  merge: [
    {
      sheet: 'storyEp12', idx: 0, focus: [0, 0, 1.0],
      speaker: '역장 코코', portrait: 'buddy_coco', badgeCol: '#ec4899',
      title: '제1화 1막 · 차갑게 식은 중력로',
      line1: '1구역 인공태양 중력로에 도착한 우주와 코코는 깜짝 놀랐어요.',
      line2: '정거장을 데워 주던 아기 태양령 ‘솔라’가 찬 운석 틈에 웅크리고 있었거든요.',
      sub: '제1구역 주인공 · 추위를 타는 아기 태양령 ‘솔라’와의 만남',
    },
    {
      sheet: 'storyEp12', idx: 0, focus: [-28, 12, 1.12],
      speaker: '아기 태양 솔라', portrait: 'planet_6', badgeCol: '#f59e0b',
      title: '제1화 2막 · 훌쩍이는 작은 불씨',
      line1: '“콜록콜록… 유성 폭풍의 찬바람에 내 행성 친구들이 다 흩어졌어…”',
      line2: '“혼자 남으니까 불꽃이 자꾸 작아져서 모두를 따뜻하게 해 줄 수가 없어.”',
      sub: '부서진 아기 별조각들이 차갑게 식어 중력로 바닥을 떠돌고 있었어요.',
    },
    {
      sheet: 'storyEp12', idx: 1, focus: [18, 10, 1.1],
      speaker: '특공대 우주', portrait: 'hero', badgeCol: '#f43f5e',
      title: '제1화 3막 · 별조각 합체 온기 충전!',
      line1: '우주는 장갑 낀 두 손으로 작은 별사탕과 초승달 조각들을 모았어요.',
      line2: '같은 별끼리 팡팡 합쳐지자 푸른 지구와 고리토성의 포근한 중력이 깨어났죠!',
      sub: '행성들이 커질수록 중력로 전체에 황금빛 온기가 차오르기 시작했어요.',
    },
    {
      sheet: 'storyEp12', idx: 1, focus: [0, 0, 1.0],
      speaker: '아기 태양 솔라', portrait: 'planet_6', badgeCol: '#f59e0b',
      title: '제1화 4막 · 활짝 피어난 황금 태양',
      line1: '“와아, 간지럽고 따뜻해! 내 주변에 다시 행성 친구들이 모여들었어!”',
      line2: '환하게 웃음을 되찾은 솔라 덕분에 1구역 중력로에 봄날 같은 빛이 돌아왔답니다.',
      sub: '★ 제1구역 목표: 고리토성 합체, 합체 6회, 또는 250점 달성 시 태양로 복구!',
    },
  ],
  breaker: [
    {
      sheet: 'storyEp12', idx: 2, focus: [0, 0, 1.0],
      speaker: '별요정 피코', portrait: 'buddy_pico', badgeCol: '#0ea5e9',
      title: '제2화 1막 · 꽁꽁 얼어붙은 철길 터널',
      line1: '2구역 운석 방벽에 가 보니, 은하수 철길이 보랏빛 얼음 결정에 막혀 있었어요.',
      line2: '투명한 수정 벽 너머에서 누군가 작은 손으로 유리를 콩콩 두드리고 있었죠!',
      sub: '제2구역 주인공 · 얼음벽 너머에 갇힌 꼬마 수정 요정 ‘프리즘’',
    },
    {
      sheet: 'storyEp12', idx: 2, focus: [-36, 4, 1.13],
      speaker: '수정 요정 프리즘', portrait: 'xp_gem', badgeCol: '#3b82f6',
      title: '제2화 2막 · 무지개 터널지기의 눈물',
      line1: '“흑흑… 저는 철길 터널의 프리즘 등불을 닦던 요정 프리즘이에요.”',
      line2: '“갑자기 떨어진 운석 냉기에 입구가 얼어붙어 밖으로 나갈 수가 없어요!”',
      sub: '단단한 운석 결정 벽은 일반 장비로는 꿈쩍도 하지 않았어요.',
    },
    {
      sheet: 'storyEp12', idx: 3, focus: [12, 8, 1.1],
      speaker: '특공대 우주', portrait: 'pilot_jump', badgeCol: '#f43f5e',
      title: '제2화 3막 · ×3 멀티 스타볼 대반격!',
      line1: '“조금만 비켜 서 있어, 프리즘! 별빛 반사 패들로 길을 열어 줄게!”',
      line2: '우주가 튕겨 낸 스타 오브가 셋으로 불어나며 얼음 결정들을 연쇄 파쇄했어요!',
      sub: '스파크 결정이 터질 때마다 차가운 방벽이 영롱한 무지갯빛 가루로 변했답니다.',
    },
    {
      sheet: 'storyEp12', idx: 3, focus: [0, 0, 1.0],
      speaker: '수정 요정 프리즘', portrait: 'xp_gem', badgeCol: '#0284c7',
      title: '제2화 4막 · 무지개 철길 개통 완료!',
      line1: '쨍그랑—! 마지막 얼음벽이 무지개 별빛으로 흩어지며 터널이 활짝 열렸어요!',
      line2: '품으로 뛰어든 프리즘은 고마움의 표시로 철길 전체에 오색 등불을 켜 주었답니다.',
      sub: '★ 제2구역 목표: 1단계 돌파(2웨이브) 또는 250점 달성 시 무지개 터널 복구!',
    },
  ],
  shooter: [
    {
      sheet: 'storyEp34', idx: 0, focus: [0, 0, 1.0],
      speaker: '특공대 우주', portrait: 'jet', badgeCol: '#8b5cf6',
      title: '제3화 1막 · 성운 항로의 수상한 비행접시',
      line1: '제트기를 몰고 3구역 보랏빛 성운 항로에 진입한 우주와 피코!',
      line2: '전방에서 검은 연기를 내뿜는 붉은 UFO 모선이 지그재그로 돌진해 왔어요.',
      sub: '제3구역 주인공 · 왕관 쓴 덜렁이 외계 여행자 ‘제논 함장’',
    },
    {
      sheet: 'storyEp34', idx: 0, focus: [-24, -22, 1.13],
      speaker: '외계 함장 제논', portrait: 'ufo_boss', badgeCol: '#ef4444',
      title: '제3화 2막 · 침략자가 아니라 조난자?!',
      line1: '“치지직— 살려 달라! 하늘 항구 구경 오다가 유성에 왼쪽 날개를 맞았다!”',
      line2: '“조종간이 꽉 끼어서 자동 방어포까지 마구 발사된다! 다 비켜라아!!”',
      sub: '무서운 적군인 줄 알았던 모선 함장님은 사실 겁에 질린 여행자였어요!',
    },
    {
      sheet: 'storyEp34', idx: 1, focus: [-18, 12, 1.1],
      speaker: '별요정 피코', portrait: 'buddy_pico', badgeCol: '#0ea5e9',
      title: '제3화 3막 · 과열 코어 정밀 진압 작전',
      line1: '“우주야, 본체는 다치지 않게 과열된 폭주 장갑만 정밀 사격해서 식혀 주자!”',
      line2: '우주는 날렵한 곡예비행으로 탄막을 가르며 모선의 폭주 엔진을 진정시켰어요!',
      sub: '제트기 날개 위에서 우주가 건넨 만능 스패너로 찌그러진 날개까지 뚝딱 수리했죠.',
    },
    {
      sheet: 'storyEp34', idx: 1, focus: [0, 0, 1.0],
      speaker: '외계 함장 제논', portrait: 'ufo_boss', badgeCol: '#10b981',
      title: '제3화 4막 · 든든한 성운 순찰대 친구',
      line1: '“크하하! 고맙다 지구인 파일럿! 이 은혜는 제논 함장님이 잊지 않으마!”',
      line2: '수리된 UFO로 성운 등불을 밝혀 준 제논 함장님은 최고의 우주 친구가 되었답니다.',
      sub: '★ 제3구역 목표: 폭주 UFO 모선 진압(보스전 클리어) 시 성운 항로 완전 복구!',
    },
  ],
  survivor: [
    {
      sheet: 'storyEp34', idx: 2, focus: [0, 0, 1.0],
      speaker: '별요정 피코', portrait: 'buddy_pico', badgeCol: '#10b981',
      title: '제4화 1막 · 소란스러워진 별꽃 생태 초원',
      line1: '향기로운 꽃들이 피어나던 4구역 별꽃 초원이 온통 아수라장이 되어 있었어요.',
      line2: '보랏빛 아기 슬라임들이 울상이 되어 사방으로 통통 튀어 도망치고 있었죠.',
      sub: '제4구역 주인공 · 꽃을 사랑하는 상냥한 바위 정원사 ‘수호골렘 모스’',
    },
    {
      sheet: 'storyEp34', idx: 2, focus: [-28, -12, 1.13],
      speaker: '수호골렘 모스', portrait: 'golem', badgeCol: '#d97706',
      title: '제4화 2막 · 이마에 박힌 어둠 운석 파편',
      line1: '“우우웅… 아기 슬라임들아 도망쳐… 내 몸이 내 마음대로 멈추질 않아…!”',
      line2: '초원을 돌보던 골렘 모스의 이마에 보랏빛 어둠 운석 조각이 박혀 있었던 거예요!',
      sub: '꽃 한 송이 밟을까 봐 조심하던 착한 골렘이 운석 파편 때문에 괴로워하고 있었어요.',
    },
    {
      sheet: 'storyEp34', idx: 3, focus: [20, 14, 1.1],
      speaker: '태양 기사 우주', portrait: 'pilot_gold', badgeCol: '#f59e0b',
      title: '제4화 3막 · 회전 차크람 정화의 빛!',
      line1: '“내가 아픈 파편만 떼어 줄게, 모스! 별꽃 정원은 우리가 지킨다!”',
      line2: '우주 주변을 맴도는 황금 별빛 차크람과 번개가 어둠의 기운만 깨끗이 씻어 냈어요!',
      sub: '따뜻한 정화의 빛이 퍼지자 흥분했던 아기 슬라임들도 하나둘 걸음을 멈추었답니다.',
    },
    {
      sheet: 'storyEp34', idx: 3, focus: [0, 0, 1.0],
      speaker: '수호골렘 모스', portrait: 'golem', badgeCol: '#059669',
      title: '제4화 4막 · 들꽃 화관과 평화로운 낮잠',
      line1: '어둠 파편이 사라지자 모스는 커다란 손으로 아기 슬라임들을 포근히 안아 올렸어요.',
      line2: '우주가 엮어 준 노란 들꽃 화관을 쓴 모스의 얼굴에 인자한 미소가 번졌답니다.',
      sub: '★ 제4구역 목표: 수호골렘 모스 정화, Lv.3 달성, 또는 300점 기록 시 초원 복구!',
    },
  ],
  battle: [
    {
      sheet: 'storyEp56', idx: 0, focus: [0, 0, 1.0],
      speaker: '역장 코코', portrait: 'buddy_coco', badgeCol: '#f97316',
      title: '제5화 1막 · 하늘대교를 감싼 거대한 그림자',
      line1: '파도가 거세게 치는 5구역 하늘대교 한가운데, 별빛특급 기관차가 멈춰 있었어요.',
      line2: '그리고 그 위를 대왕 오징어 ‘크라켄’이 열 개의 다리로 꽁꽁 감싸고 있었죠!',
      sub: '제5구역 주인공 · 사실은 천둥과 불덩이가 무서운 ‘겁쟁이 수호자 크라켄’',
    },
    {
      sheet: 'storyEp56', idx: 0, focus: [-24, -18, 1.13],
      speaker: '수호자 크라켄', portrait: 'kraken', badgeCol: '#e11d48',
      title: '제5화 2막 · 눈물 글썽이는 바다의 파수꾼',
      line1: '가까이 다가간 우주는 크라켄의 커다란 눈에 눈물이 맺힌 걸 발견했어요.',
      line2: '“훌쩍… 하늘에서 불덩이가 떨어져서… 소중한 기차가 다칠까 봐 안고 있었단 말이야!”',
      sub: '기차를 빼앗으려던 게 아니라, 겁을 먹은 채로도 기차를 지켜주려 했던 거예요!',
    },
    {
      sheet: 'storyEp56', idx: 1, focus: [14, 14, 1.1],
      speaker: '특공대 우주', portrait: 'hero', badgeCol: '#0284c7',
      title: '제5화 3막 · 특공대 출동! 위험물 제거 작전',
      line1: '“기차를 지켜 줘서 정말 고마워 크라켄! 이제 위험한 통들은 우리 부대가 치울게!”',
      line2: '우주 특공대는 다리 위 위험 연료통을 부수고 다리에 엉킨 잠금쇠를 부드럽게 풀어 주었어요.',
      sub: '동료 대원들이 합류할수록 든든한 보호막이 하늘대교를 안전하게 지켰답니다.',
    },
    {
      sheet: 'storyEp56', idx: 1, focus: [0, 0, 1.0],
      speaker: '수호자 크라켄', portrait: 'kraken', badgeCol: '#10b981',
      title: '제5화 4막 · 햇살 바다 위의 기적 소리',
      line1: '아침 햇살이 비추자 안심한 크라켄은 반달눈으로 활짝 웃으며,',
      line2: '별빛특급 기관차를 철길 위로 조심조심 올려 주고 힘찬 물보라 인사를 건넸답니다!',
      sub: '★ 제5구역 목표: 다리 배틀 라운드 클리어 시 별빛특급 기관차 구출 완료!',
    },
  ],
  stairs: [
    {
      sheet: 'storyEp56', idx: 2, focus: [0, 0, 1.0],
      speaker: '특공대 우주', portrait: 'pilot_jump', badgeCol: '#0ea5e9',
      title: '제6화 1막 · 암흑에 잠긴 구름 등대 첨탑',
      line1: '짙은 밤안개가 내려앉은 6구역 구름 등대 아래, 하얀 부엉이 한 마리가 서성였어요.',
      line2: '항구의 밤길을 비추던 높은 등대 꼭대기의 등불이 완전히 꺼져 있었거든요.',
      sub: '제6구역 주인공 · 날개를 삐끗한 책임감 강한 ‘등대지기 부엉이 루나’',
    },
    {
      sheet: 'storyEp56', idx: 2, focus: [-36, 22, 1.13],
      speaker: '등대지기 루나', portrait: 'buddy_pico', badgeCol: '#6366f1',
      title: '제6화 2막 · 끊어진 승강기와 공중 징검다리',
      line1: '“부엉… 유성 바람을 막다가 날개를 삐었는데 등대 승강기마저 멈춰 버렸어요.”',
      line2: '“지금 구름 바다 너머에서 별배들이 등불을 찾지 못해 헤매고 있을 텐데…!”',
      sub: '첨탑 꼭대기까지 가는 길은 공중에 둥실 떠 있는 아찔한 블록 계단뿐이었어요.',
    },
    {
      sheet: 'storyEp56', idx: 3, focus: [18, 6, 1.1],
      speaker: '특공대 우주', portrait: 'pilot_jump', badgeCol: '#f59e0b',
      title: '제6화 3막 · 리듬을 타며 구름 끝까지 폴짝!',
      line1: '“제 두 다리에 맡겨 주세요, 루나 님! 불씨 횃불은 제가 꼭대기까지 올릴게요!”',
      line2: '우주가 방향을 바꾸며 한 계단씩 딛고 오를 때마다 구름 블록들이 황금빛으로 깨어났어요!',
      sub: '위험한 정지 신호도 침착하게 멈춰 넘기며 구름 위 성층권까지 단숨에 도약했죠.',
    },
    {
      sheet: 'storyEp56', idx: 3, focus: [0, 0, 1.0],
      speaker: '등대지기 루나', portrait: 'buddy_pico', badgeCol: '#0284c7',
      title: '제6화 4막 · 안개를 가르는 황금 등대불',
      line1: '화르륵—! 정상에 오른 우주가 불씨를 옮기자 거대한 황금 등불이 밤하늘을 밝혔어요!',
      line2: '안개가 걷힌 바다 위로 무사히 길을 찾은 별배들이 고마움의 돛을 흔들었답니다.',
      sub: '★ 제6구역 목표: 25계단 등반 또는 50계단 퍼즐 해결 시 구름 등대 완전 점등!',
    },
  ],
  runner: [
    {
      sheet: 'storyEp78', idx: 0, focus: [0, 0, 1.0],
      speaker: '역장 코코', portrait: 'buddy_coco', badgeCol: '#22c55e',
      title: '제7화 1막 · 외곽 선로의 외로운 기적 소리',
      line1: '“큰일이야 우주야! 유성 충격파에 연결고리가 풀린 파란 꼬마 객차 ‘블루’가—”',
      line2: '“은하수 외곽 선로를 따라 어두운 우주 끝으로 혼자 미끄러져 가고 있어!”',
      sub: '제7구역 주인공 · 어둠을 무서워하는 막내 열차 칸 ‘꼬마 객차 블루’',
    },
    {
      sheet: 'storyEp78', idx: 0, focus: [-28, -18, 1.13],
      speaker: '꼬마 객차 블루', portrait: 'train', badgeCol: '#0284c7',
      title: '제7화 2막 · 멈추지 않는 내리막 철길',
      line1: '“뿌우우… 코코 역장님, 기관차 형아! 앞이 너무 깜깜하고 무서워요!”',
      line2: '혼자 남겨진 꼬마 객차 블루는 브레이크도 듣지 않아 점점 더 빠르게 멀어졌어요.',
      sub: '선로 곳곳에는 고장 난 경비 메카들까지 길을 가로막고 있었죠.',
    },
    {
      sheet: 'storyEp78', idx: 1, focus: [18, -12, 1.1],
      speaker: '태양 기사 우주', portrait: 'pilot_gold', badgeCol: '#f59e0b',
      title: '제7화 3막 · 3단 부스터 합체! 황금 날개 질주',
      line1: '우주는 초록 블록을 박차고 점프하며 하늘에 뜬 세 개의 에너지 브릭을 모았어요!',
      line2: '순간 눈부신 태양 기사의 날개가 펼쳐지며 빛의 속도로 블루의 옆을 따라잡았죠!',
      sub: '“잡았다 블루! 겁내지 마, 내가 네 옆에서 끝까지 함께 달려 줄게!”',
    },
    {
      sheet: 'storyEp78', idx: 1, focus: [0, 0, 1.0],
      speaker: '역장 코코', portrait: 'buddy_coco', badgeCol: '#16a34a',
      title: '제7화 4막 · 다시 이어진 별빛특급의 손길',
      line1: '찰칵—! 든든한 도킹 소리와 함께 블루가 노을빛 간이역 플랫폼에 무사히 멈춰 섰어요.',
      line2: '코코 역장님의 품에 돌아온 블루는 그제야 안도의 하얀 증기를 내뿜으며 웃었답니다!',
      sub: '★ 제7구역 목표: 3단 에너지 완성(황금 질주 1회) 달성 시 꼬마 객차 도킹 완료!',
    },
  ],
  plaza: [
    {
      sheet: 'storyEp78', idx: 2, focus: [0, 0, 1.0],
      speaker: '시계탑 요정 기어', portrait: 'star_coin', badgeCol: '#a855f7',
      title: '제8화 1막 · 하얀 서리가 내린 심장 광장',
      line1: '드디어 마지막 8구역, 하늘 항구의 중심인 시계탑 심장 광장에 도착했어요.',
      line2: '얼어붙은 분수대 앞에서 작은 황금 태엽 요정 ‘기어’가 애타게 손짓하고 있었죠.',
      sub: '제8구역 주인공 · 하늘 항구 시계탑을 지키는 ‘황금 태엽 요정 기어’',
    },
    {
      sheet: 'storyEp78', idx: 2, focus: [-30, 20, 1.13],
      speaker: '시계탑 요정 기어', portrait: 'star_coin', badgeCol: '#eab308',
      title: '제8화 2막 · 흩어진 스타 코어와 과열 증기',
      line1: '“째깍째깍… 시계탑 원자로에서 빠져나온 스타 코어들이 광장에 흩어졌어요!”',
      line2: '“고장 난 계기판과 과열 증기 통을 피해서 정확한 부품만 모아 와야 해요!”',
      sub: '시계탑 바늘이 멈추면서 온 항구의 가로등도 차갑게 얼어붙어 가고 있었어요.',
    },
    {
      sheet: 'storyEp78', idx: 3, focus: [0, 16, 1.1],
      speaker: '특공대 우주', portrait: 'hero', badgeCol: '#0284c7',
      title: '제8화 3막 · 가방 가득 모은 희망의 별빛!',
      line1: '우주와 피코는 광장을 누비며 푸른 에너지 셀과 시동 키를 하나씩 정확히 주워 담았어요.',
      line2: '가방이 별빛으로 가득 차오르자 중앙 원자로 도크가 따뜻한 공명을 시작했죠!',
      sub: '코코와 기어 요정도 두 손을 모으고 원자로 재점화의 순간을 기다렸답니다.',
    },
    {
      sheet: 'storyEp78', idx: 3, focus: [0, 0, 1.0],
      speaker: '역장 코코', portrait: 'buddy_coco', badgeCol: '#f43f5e',
      title: '제8화 4막 · 다시 뛰기 시작한 하늘 항구의 심장',
      line1: '우주가 마지막 황금 스타 코어를 받침대에 올리자 분홍빛 오로라가 하늘로 솟구쳤어요!',
      line2: '땡— 땡—! 시계탑 종소리와 함께 하늘 항구의 모든 가로등이 일제히 불을 밝혔답니다!',
      sub: '★ 제8구역 목표: 광장 도킹 심부름 완수 시 하늘 항구 심장 코어 완전 재점화!',
    },
  ],
});

export const CHAPTER_TABS = Object.freeze([
  { id: 'prologue', short: '★ 서장', name: '오프닝 · 별빛의 약속', color: '#f59e0b' },
  { id: 'merge', short: '1화 솔라', name: '1화 · 아기 태양 솔라', color: '#ec4899', mode: 'merge' },
  { id: 'breaker', short: '2화 프리즘', name: '2화 · 수정 요정 프리즘', color: '#0284c7', mode: 'breaker' },
  { id: 'shooter', short: '3화 제논', name: '3화 · UFO 함장 제논', color: '#8b5cf6', mode: 'shooter' },
  { id: 'survivor', short: '4화 모스', name: '4화 · 꽃밭 골렘 모스', color: '#10b981', mode: 'survivor' },
  { id: 'battle', short: '5화 크라켄', name: '5화 · 겁쟁이 크라켄', color: '#f97316', mode: 'battle' },
  { id: 'stairs', short: '6화 루나', name: '6화 · 등대지기 루나', color: '#0ea5e9', mode: 'stairs' },
  { id: 'runner', short: '7화 블루', name: '7화 · 꼬마 객차 블루', color: '#22c55e', mode: 'runner' },
  { id: 'plaza', short: '8화 기어', name: '8화 · 시계탑 요정 기어', color: '#a855f7', mode: 'plaza' },
  { id: 'epilogue', short: '★ 종장', name: '엔딩 · 은하수의 새벽', color: '#f43f5e' },
]);

export const SECTOR_STORY = Object.freeze({
  starcode: {
    epLabel: '★ 스페셜 · 코딩 공방',
    goalText: '목표: 명령·루프·함수 블록으로 별열쇠 해금!',
    clearText: '★ 코딩 공방 알고리즘 설계 성공!',
    zone: '스페셜 · 우주의 코딩 공방',
    beats: [
      ['buddy_coco', '역장 코코', '#10b981', '코딩 공방 · 설계 (1/4)', '명령 블록을 차례로 꽂아 별열쇠 봉인을 풀고 목표 별까지 안내하자!'],
      ['buddy_pico', '별요정 피코', '#0ea5e9', '코딩 공방 · 조립 (2/4)', '좋은 조합이야! 반복되는 걸음은 루프 블록으로 묶으면 칸을 아낄 수 있어!'],
      ['pilot_jump', '특공대 우주', '#f59e0b', '코딩 공방 · 가동 (3/4)', '코드 엔진 점화! 내 발걸음이 설계도대로 정확히 움직이는지 지켜봐!'],
      ['pilot_gold', '태양 기사 우주', '#10b981', '코딩 공방 · 완성 ★ (4/4)', '야호 설계 성공!! 이제 [내 게임 재설계] 탭에서 오락실 규칙도 직접 바꿔 보자!'],
    ],
    remixBeats: [
      ['buddy_coco', '역장 코코', '#ec4899', '게임 재설계 · 배치 (1/4)', '위 배치도에 타일을 찍고 아래 이벤트 블록을 탭해 나만의 게임 법칙을 만들어 봐!'],
      ['buddy_pico', '별요정 피코', '#0ea5e9', '게임 재설계 · 조립 (2/4)', '멋진 규칙 조합이야! [▶ 내 설계 출동!]을 누르면 지금 만든 법칙으로 실행돼!'],
      ['pilot_jump', '특공대 우주', '#f59e0b', '게임 재설계 · 가동 (3/4)', '내 커스텀 설계 완성! [★ 코드 공유]로 친구에게 UJP1 리믹스 도전장도 보내 봐!'],
      ['pilot_gold', '태양 기사 우주', '#10b981', '게임 재설계 · 완성 ★ (4/4)', '야호 5종 오락실 재설계 성공!! 이제 코딩 퍼즐 월드도 직접 정복해 보자!'],
    ],
    friendRemixBeats: [
      ['buddy_coco', '역장 코코', '#0284c7', '친구 리믹스 · 열람 (1/4)', '친구가 보낸 UJP1 설계도야! [▶ 친구 설계 도전!]으로 즐기거나 [↺ 원래대로]로 복원해 봐!'],
      ['buddy_pico', '별요정 피코', '#059669', '친구 리믹스 · 개조 (2/4)', '친구 맵과 법칙을 내 취향대로 개조해 복수전을 보내려면 왼쪽 [🔒 패스 해금]을 눌러 봐!'],
      ['pilot_jump', '특공대 우주', '#f59e0b', '친구 리믹스 · 출격 (3/4)', '친구가 조립한 비밀 법칙을 눈에 익혔어! 지금 바로 도전해 최고 점수를 경신하자!'],
      ['pilot_gold', '태양 기사 우주', '#10b981', '친구 리믹스 · 완주 ★ (4/4)', '멋진 대결이었어! 나만의 커스텀 리믹스로 친구에게 복수전 도전장도 보내 보자!'],
    ],
    friendPuzzleBeats: [
      ['buddy_coco', '역장 코코', '#0284c7', '친구 도전장 · 분석 (1/4)', '친구가 보낸 UJP1 코딩 도전장이야! 열쇠 동선과 슬롯 칸수를 살펴 풀어 보자!'],
      ['buddy_pico', '별요정 피코', '#0ea5e9', '친구 도전장 · 조립 (2/4)', '좋은 조합이야! 반복되는 걸음은 루프나 마법함수로 묶으면 슬롯을 아낄 수 있어!'],
      ['pilot_jump', '특공대 우주', '#f59e0b', '친구 도전장 · 가동 (3/4)', '코드 엔진 점화! 친구가 설계한 지형과 함정을 정확히 돌파하는지 지켜봐!'],
      ['pilot_gold', '태양 기사 우주', '#10b981', '친구 도전장 · 격파 ★ (4/4)', '야호 친구 UJP1 도전장 격파 성공!! 이제 나만의 복수전 코딩 문제도 출제해 볼까?'],
    ],
    authorPuzzleBeats: [
      ['buddy_coco', '역장 코코', '#ec4899', '퍼즐 출제 · 지형 설계 (1/4)', '맵 칸을 탭해 지형·상자·열쇠를 배치한 뒤 [▶ 출제 인증 도전!]으로 해법을 증명해 봐!'],
      ['buddy_pico', '별요정 피코', '#0ea5e9', '퍼즐 출제 · 해법 조립 (2/4)', '멋진 자작 맵이야! 이제 명령·루프·마법함수 블록을 꽂아 직접 풀리는지 시험해 보자!'],
      ['pilot_jump', '특공대 우주', '#f59e0b', '퍼즐 출제 · 검증 가동 (3/4)', '출제 인증 엔진 점화! 내가 설계한 퍼즐에 진짜 해법이 있는지 끝까지 지켜봐!'],
      ['pilot_gold', '태양 기사 우주', '#10b981', '퍼즐 출제 · 인증 완료 ★ (4/4)', '야호 출제 인증 완료!! 상단 [★ 출제 코드]를 눌러 가족·친구에게 UJP1 도전장을 보내 보자!'],
    ],
  },
  prism: {
    epLabel: '★ 2층 신작 · 광학 미로',
    goalText: '목표: 거울·분광기로 모든 별 과녁 점등!',
    clearText: '★ 프리즘 광학 회로 점등 완료!',
    zone: '2층 신작 · 프리즘 레이저 미로',
    beats: [
      ['xp_gem', '수정 요정 프리즘', '#06b6d4', '광학 미로 · 관측 (1/4)', '어두운 별 과녁에 빛을 보내 줘! 과녁에서 거꾸로 길을 따라가 보면 쉬워요!'],
      ['buddy_pico', '별요정 피코', '#0ea5e9', '광학 미로 · 굴절 (2/4)', '거울을 한 번 더 탭하면 반사 방향이 바뀌어! 빛이 꺾이는 각도를 살펴봐!'],
      ['xp_gem', '수정 요정 프리즘', '#a855f7', '광학 미로 · 분광 (3/4)', '우와 빛줄기가 연결되고 있어요! 분광기와 색 필터를 지나 과녁까지 이어 줘요!'],
      ['pilot_gold', '태양 기사 우주', '#10b981', '광학 미로 · 점등 ★ (4/4)', '영롱한 광학 회로 완성! 모든 별 과녁이 찬란한 무지갯빛으로 깨어났어!'],
    ],
    friendBeats: [
      ['xp_gem', '수정 요정 프리즘', '#0284c7', '친구 도전장 · 관측 (1/4)', '친구가 보낸 UJP1 광학 도전장이에요! 별 과녁에서 빛길을 거꾸로 추적해 봐요!'],
      ['buddy_pico', '별요정 피코', '#0ea5e9', '친구 도전장 · 굴절 (2/4)', '거울을 한 번 더 탭하면 반사 각도가 바뀌어요! 친구가 숨긴 관문 동선을 찾아봐!'],
      ['xp_gem', '수정 요정 프리즘', '#a855f7', '친구 도전장 · 분광 (3/4)', '우와 빛줄기가 이어지고 있어요! 남은 과녁과 관문 링까지 반사각을 맞춰 봐요!'],
      ['pilot_gold', '태양 기사 우주', '#10b981', '친구 도전장 · 점등 ★ (4/4)', '찬란한 광학 회로 완성! 친구 도전장 격파 기념으로 나만의 복수전 미로도 만들어 보자!'],
    ],
    authorBeats: [
      ['xp_gem', '수정 요정 프리즘', '#ec4899', '광학 출제 · 미로 설계 (1/4)', '격자를 탭해 암석·관문·목표 별을 놓은 뒤 [↺ 도전모드]를 눌러 빛길 해법을 증명해 봐요!'],
      ['buddy_pico', '별요정 피코', '#0ea5e9', '광학 출제 · 거울 배치 (2/4)', '이제 출제자 검증 시간! 거울과 분광기를 놓아 내가 만든 광학 미로를 직접 뚫어 봐요!'],
      ['xp_gem', '수정 요정 프리즘', '#a855f7', '광학 출제 · 경로 검증 (3/4)', '빛줄기가 이어지고 있어요! 관문 링과 목표 별까지 반사각이 맞는지 끝까지 확인해 봐요!'],
      ['pilot_gold', '태양 기사 우주', '#10b981', '광학 출제 · 인증 완료 ★ (4/4)', '광학 출제 인증 성공!! [★ 출제코드]를 눌러 가족·친구에게 나만의 UJP1 미로를 보내 봐요!'],
    ],
  },
  orbit: {
    epLabel: '★ 2층 신작 · 궤도 슬링샷',
    goalText: '목표: 중력 스윙바이로 별 정거장 도킹!',
    clearText: '★ 중력 스윙바이 도킹 대성공!',
    zone: '2층 신작 · 중력 궤도 슬링샷',
    beats: [
      ['planet_6', '아기 태양 솔라', '#f59e0b', '궤도 항법 · 조준 (1/4)', '행성 옆을 스치면 중력이 탐사선을 둥글게 당겨 줘요! 곡선 항로를 그려 봐요!'],
      ['ufo_boss', '외계 함장 제논', '#38bdf8', '궤도 항법 · 탄도 (2/4)', '방금 남긴 점선 궤적을 봐라! 각도나 추력을 조금만 조절하면 목표에 닿겠군!'],
      ['buddy_coco', '역장 코코', '#ec4899', '궤도 항법 · 스윙바이 (3/4)', '중력 스윙바이 감을 잡았어! 푸른 행성은 당기고 붉은 펄서는 밀어낸단다!'],
      ['jet', '특공대 우주', '#10b981', '궤도 항법 · 도킹 ★ (4/4)', '중력 스윙바이 도킹 대성공! 은하수 너머 별 정거장 항로가 활짝 열렸어!'],
    ],
    friendBeats: [
      ['planet_6', '아기 태양 솔라', '#0284c7', '친구 도전장 · 조준 (1/4)', '친구가 보낸 UJP1 궤도 도전장이에요! 행성 중력장을 스쳐 관문과 정거장을 이어 봐요!'],
      ['ufo_boss', '외계 함장 제논', '#38bdf8', '친구 도전장 · 탄도 (2/4)', '방금 남긴 점선 궤적을 봐라! 각도나 추력을 미세 조정하면 친구의 항로가 뚫린다!'],
      ['buddy_coco', '역장 코코', '#ec4899', '친구 도전장 · 스윙바이 (3/4)', '관문 통과 감을 잡았어! 푸른 인력과 붉은 반중력 균형을 끝까지 지켜봐!'],
      ['jet', '특공대 우주', '#10b981', '친구 도전장 · 도킹 ★ (4/4)', '중력 스윙바이 도킹 성공! 친구 도전장을 깼으니 나만의 복수전 항로도 설계해 보자!'],
    ],
    authorBeats: [
      ['planet_6', '아기 태양 솔라', '#ec4899', '항로 출제 · 우주 설계 (1/4)', '우주 공간을 탭해 행성·관문·정거장을 배치하고 [▶ 탐사선 발사!]로 궤도 해법을 증명해 봐요!'],
      ['ufo_boss', '외계 함장 제논', '#38bdf8', '항로 출제 · 탄도 검증 (2/4)', '출제자 시험 비행 시작! 점선 궤적을 보며 내가 놓은 중력장을 통과하는 각도를 찾아봐!'],
      ['buddy_coco', '역장 코코', '#a855f7', '항로 출제 · 스윙바이 검증 (3/4)', '관문 링 통과! 푸른 인력과 붉은 반중력 균형을 스쳐 정거장 도킹까지 이어 보자!'],
      ['jet', '특공대 우주', '#10b981', '항로 출제 · 인증 완료 ★ (4/4)', '항로 출제 인증 대성공!! 상단 [★ 출제코드]로 가족·친구에게 UJP1 중력 도전장을 보내 봐!'],
    ],
  },
  starrun: {
    epLabel: '★ 스페셜 · 별빛 런',
    goalText: '목표: 별조각 5개를 모아 별자리 점등!',
    clearText: '★ 밤하늘 별자리 점등 대성공!',
    zone: '스페셜 · 우주의 별빛 런',
    beats: [
      ['pilot_run', '특공대 우주', '#f59e0b', '별빛 런 · 출격 (1/4)', '별똥별 바람에 흩어진 별자리 조각 5개를 찾아 은하수를 달리자!'],
      ['buddy_pico', '별요정 피코', '#0ea5e9', '별빛 런 · 질주 (2/4)', '높은 별젤리는 2단 점프, 낮은 레이저 관문은 슬라이드로 쏙 통과해!'],
      ['buddy_coco', '역장 코코', '#ec4899', '별빛 런 · 집결 (3/4)', '별조각이 거의 다 모였어! 다섯 개를 채우면 별바다 하늘이 열릴 거야!'],
      ['pilot_gold', '태양 기사 우주', '#10b981', '별빛 런 · 보너스 타임 ★ (4/4)', '야호 별자리 완성!! 황금 날개를 펴고 별바다 보너스 하늘을 날아오르자!'],
    ],
  },
  merge: {
    epLabel: '★ 1화 · 솔라',
    goalText: '목표: 고리토성 합체 또는 250점',
    clearText: '★ 1구역 솔라 복구 완료!',
    zone: '1화 · 아기 태양 솔라',
    beats: [
      ['buddy_coco', '역장 코코', '#ec4899', '1화 · 제1막 만남 (1/4)', '중력로 한가운데 아기 태양 ‘솔라’가 찬바람에 웅크리고 있어!'],
      ['planet_6', '아기 태양 솔라', '#f59e0b', '1화 · 제2막 사연 (2/4)', '콜록콜록… 행성 친구들이 흩어져서 내 불꽃이 자꾸 식어가요…'],
      ['hero', '특공대 우주', '#f43f5e', '1화 · 제3막 활약 (3/4)', '걱정 마 솔라! 별조각들을 합쳐 따뜻한 행성 온기를 모아 줄게!'],
      ['planet_6', '아기 태양 솔라', '#10b981', '1화 · 제4막 완결 ★ (4/4)', '와아 포근해! 고마워 우주야, 1구역 인공 태양로 다시 가동할게!'],
    ],
  },
  breaker: {
    epLabel: '★ 2화 · 프리즘',
    goalText: '목표: 1단계 돌파 또는 250점',
    clearText: '★ 2구역 프리즘 구출 완료!',
    zone: '2화 · 수정 요정 프리즘',
    beats: [
      ['buddy_pico', '별요정 피코', '#0ea5e9', '2화 · 제1막 만남 (1/4)', '보랏빛 운석 얼음벽 너머에 꼬마 수정 요정 ‘프리즘’이 갇혀 있어!'],
      ['xp_gem', '수정 요정 프리즘', '#3b82f6', '2화 · 제2막 사연 (2/4)', '흑흑… 차가운 운석 결정이 터널 입구를 막아 나갈 수가 없어요!'],
      ['pilot_jump', '특공대 우주', '#f43f5e', '2화 · 제3막 활약 (3/4)', '별빛 패들 풀파워! 멀티 스타볼로 얼음벽을 무지개 가루로 깨뜨리자!'],
      ['xp_gem', '수정 요정 프리즘', '#10b981', '2화 · 제4막 완결 ★ (4/4)', '야호 터널이 열렸어요! 은하수 철길을 무지갯빛으로 비춰 줄게요!'],
    ],
  },
  shooter: {
    epLabel: '★ 3화 · 제논',
    goalText: '목표: 제논 UFO 진압 (보스전)',
    clearText: '★ 3구역 제논 함장 구출 완료!',
    zone: '3화 · UFO 함장 제논',
    beats: [
      ['jet', '특공대 우주', '#8b5cf6', '3화 · 제1막 만남 (1/4)', '성운 항로 진입! 전방에 연기 나는 거대 UFO 신호가 잡혔어!'],
      ['ufo_boss', '외계 함장 제논', '#ef4444', '3화 · 제2막 위기 (2/4)', '치지직— 유성에 날개를 맞아 조종간이 먹통이다! 다 비켜라, 충돌한다!!'],
      ['buddy_pico', '별요정 피코', '#0ea5e9', '3화 · 제3막 활약 (3/4)', '침략자가 아니라 조난당한 여행자야! 과열된 폭주 코어만 식혀 주자!'],
      ['ufo_boss', '외계 함장 제논', '#10b981', '3화 · 제4막 완결 ★ (4/4)', '휴우 살았다 친구들! 답례로 성운 항로의 통신 등불은 내가 다 켜 두마!'],
    ],
  },
  survivor: {
    epLabel: '★ 4화 · 모스',
    goalText: '목표: 수호골렘 모스 정화 / Lv.3',
    clearText: '★ 4구역 모스 정화 완료!',
    zone: '4화 · 꽃밭 골렘 모스',
    beats: [
      ['buddy_pico', '별요정 피코', '#10b981', '4화 · 제1막 만남 (1/4)', '별꽃 초원이 소란스러워! 겁먹은 아기 슬라임들이 마구 뛰어다니고 있어!'],
      ['golem', '수호골렘 모스', '#d97706', '4화 · 제2막 사연 (2/4)', '우우웅… 이마에 박힌 어둠 운석 때문에 몸이 멈추질 않아… 꽃들이 다쳐!'],
      ['pilot_gold', '태양 기사 우주', '#f59e0b', '4화 · 제3막 각성 (3/4)', '모스는 상냥한 정원사야! 별빛 차크람으로 어둠 파편만 정화해 줄게!'],
      ['golem', '수호골렘 모스', '#059669', '4화 · 제4막 완결 ★ (4/4)', '머리가 맑아졌어… 고마워! 아기 슬라임들과 별꽃 정원을 평화롭게 지킬게!'],
    ],
  },
  battle: {
    epLabel: '★ 5화 · 크라켄',
    zone: '5화 · 겁쟁이 크라켄',
    beats: [
      ['buddy_coco', '역장 코코', '#f97316', '5화 · 제1막 만남 (1/4)', '하늘대교 한가운데 대왕 크라켄이 별빛특급 기관차를 꽉 감싸고 있어!'],
      ['kraken', '수호자 크라켄', '#e11d48', '5화 · 제2막 사연 (2/4)', '훌쩍… 하늘에서 무서운 불덩이가 떨어져서… 기차를 숨겨 주려던 거란 말이야!'],
      ['hero', '특공대 우주', '#0284c7', '5화 · 제3막 활약 (3/4)', '기차를 지켜 줘서 고마워 크라켄! 양쪽 잠금 볼트만 안전히 풀어 줄게!'],
      ['kraken', '수호자 크라켄', '#10b981', '5화 · 제4막 완결 ★ (4/4)', '불덩이를 막아 줘서 안심했어! 자, 기관차를 철길 위로 올려 줄게!'],
    ],
  },
  stairs: {
    epLabel: '★ 6화 · 루나',
    zone: '6화 · 등대지기 루나',
    beats: [
      ['pilot_jump', '특공대 우주', '#0ea5e9', '6화 · 제1막 만남 (1/4)', '구름 등대 불이 꺼져서 밤하늘 별배들이 짙은 안개 속에 길을 잃었대!'],
      ['buddy_pico', '등대지기 루나', '#6366f1', '6화 · 제2막 사연 (2/4)', '부엉… 승강기가 멈추고 날개까지 삐어 꼭대기에 불씨를 올릴 수가 없어요!'],
      ['pilot_jump', '특공대 우주', '#f59e0b', '6화 · 제3막 도약 (3/4)', '제가 대신 뛰어오를게요 루나 님! 발걸음마다 구름 계단에 불이 켜져요!'],
      ['buddy_pico', '등대지기 루나', '#10b981', '6화 · 제4막 완결 ★ (4/4)', '황금 등불 점등 완료! 안개 너머 별배들이 무사히 뱃고동을 울려요!'],
    ],
  },
  runner: {
    epLabel: '★ 7화 · 블루',
    zone: '7화 · 꼬마 객차 블루',
    beats: [
      ['buddy_coco', '역장 코코', '#22c55e', '7화 · 제1막 만남 (1/4)', '연결고리가 풀린 파란 꼬마 객차 ‘블루’가 외곽 선로로 혼자 굴러가고 있어!'],
      ['train', '꼬마 객차 블루', '#0284c7', '7화 · 제2막 위기 (2/4)', '뿌우우… 역장님 무서워요! 브레이크가 안 잡혀서 어두운 우주로 멀어져요!'],
      ['pilot_run', '특공대 우주', '#f43f5e', '7화 · 제3막 추격 (3/4)', '조금만 기다려 블루! 3단 부스터 에너지를 모아 지금 바로 옆으로 날아갈게!'],
      ['pilot_gold', '태양 기사 우주', '#f59e0b', '7화 · 제4막 완결 ★ (4/4)', '연결기 도킹 성공! 이제 혼자가 아니야 블루, 역장님께 함께 돌아가자!'],
    ],
  },
  plaza: {
    epLabel: '★ 8화 · 기어',
    zone: '8화 · 시계탑 요정 기어',
    beats: [
      ['star_coin', '시계탑 요정 기어', '#a855f7', '8화 · 제1막 만남 (1/4)', '째깍… 심장 광장 시계탑이 얼어붙었어! 흩어진 스타 코어와 셀을 모아 줘!'],
      ['buddy_pico', '별요정 피코', '#0ea5e9', '8화 · 제2막 수거 (2/4)', '좋았어, 첫 코어 확보! 과열 증기 통에 닿지 않게 조심조심 모으자!'],
      ['hero', '특공대 우주', '#0284c7', '8화 · 제3막 집결 (3/4)', '필요한 스타 코어를 가방 가득 다 모았어! 중앙 원자로 도크로 달려가자!'],
      ['buddy_coco', '역장 코코', '#f43f5e', '8화 · 제4막 완결 ★ (4/4)', '두근두근… 들려?! 황금 오로라와 함께 하늘 항구의 심장이 다시 뛰기 시작했어!!'],
    ],
  },
});

export function restorationStatus(arcade, profile) {
  const tp = trainParts(profile.data);
  const rec = readFunRecords(profile);
  const done = {
    merge: Math.max(arcade?.merge?.best ?? 0, rec.merge.best) >= 250 || Math.max(arcade?.merge?.maxTier ?? 0, arcade?.merge?.state?.maxTier ?? 0, rec.merge.maxTier) >= 4 || Math.max(arcade?.merge?.maxMerges ?? 0, arcade?.merge?.state?.merges ?? 0, rec.merge.maxMerges) >= 6,
    breaker: Math.max(arcade?.breaker?.best ?? 0, rec.breaker.best) >= 250 || Math.max(arcade?.breaker?.maxWave ?? 1, arcade?.breaker?.state?.wave ?? 1, rec.breaker.maxWave) >= 2,
    shooter: Math.max(arcade?.shooter?.best ?? 0, rec.shooter.best) >= 1000 || Math.max(arcade?.shooter?.maxWave ?? 1, arcade?.shooter?.state?.wave ?? 1, rec.shooter.maxWave) >= 2,
    survivor: Math.max(arcade?.survivor?.best ?? 0, rec.survivor.best) >= 300 || Math.max(arcade?.survivor?.eliteKills ?? 0, arcade?.survivor?.state?.eliteKills ?? 0, rec.survivor.eliteKills) >= 1 || Math.max(arcade?.survivor?.maxLevel ?? 1, arcade?.survivor?.state?.level ?? 1, rec.survivor.maxLevel) >= 3,
    battle: tp.loco,
    stairs: tp.beacon || Math.max(arcade?.stairs?.state?.best ?? 0, arcade?.stairs?.state?.step ?? 0, rec.stairs.bestStep) >= 25,
    runner: tp.coach,
    plaza: tp.reactor,
  };
  const count = Object.values(done).filter(Boolean).length;
  return { done, count, total: 8, complete: count >= 8 };
}

export class StoryDirector {
  constructor(ctx, arcade, profile, audio = null) {
    this.art = new Art(ctx);
    this.arcade = arcade;
    this.profile = profile;
    this.audio = audio;
    this.time = 0;
    this.chapter = 'prologue';
    this.page = 0;
    this.pageMs = 0;
    this.cursorActive = false;
    this.focusRow = 3;
    this.focusCol = 1;
    this.tabCol = 0;
    this.bubble = null;
    this.queue = [];
    this.flags = {};
    ensureSprites();
  }

  open(chapter = 'prologue', keepCursor = false) {
    const valid = CHAPTER_TABS.some(t => t.id === chapter);
    this.chapter = valid ? chapter : 'prologue';
    this.page = 0;
    this.pageMs = 0;
    const chIdx = Math.max(0, CHAPTER_TABS.findIndex(t => t.id === this.chapter));
    this.tabCol = chIdx % 5;
    if (!keepCursor) {
      this.cursorActive = false;
      this.focusRow = 3;
      this.focusCol = 1;
    }
  }

  speakCurrentScene() {
    const panel = this.panels[this.page] ?? this.panels[0];
    if (!panel) return false;
    const subClean = (panel.sub ?? '').replace(/★/g, '').trim();
    const text = `${panel.title}. ${panel.speaker}. ${panel.line1} ${panel.line2} ${subClean}`;
    return Boolean(this.audio?.speak(text, 'friend'));
  }

  focusRect() {
    if (this.focusRow === 0 || this.focusRow === 1) {
      const col = Math.max(0, Math.min(4, this.focusCol));
      return [28 + col * 134.5, 88 + this.focusRow * 48, 126, 42, 15];
    }
    if (this.focusRow === 2) return [592, 790, 68, 46, 15];
    if (this.focusRow === 3) return this.focusCol === 0 ? [36, 1084, 196, 92, 26] : [248, 1084, 436, 92, 26];
    return null;
  }

  handleKeyInput(action = '', recordId = '') {
    if (typeof recordId !== 'string' || !recordId.startsWith('key:')) return null;
    const isActKey = recordId === 'key:Space' || recordId === 'key:Enter';
    if (action === 'digit-0' || action === 'story-tts') {
      this.cursorActive = true;
      this.speakCurrentScene();
      return { type: 'tts' };
    }
    if (/^digit-[1-9]$/.test(action)) {
      const idx = Number(action.slice(6));
      const tab = CHAPTER_TABS[idx];
      if (tab) {
        this.cursorActive = true;
        this.focusRow = Math.floor(idx / 5);
        this.focusCol = idx % 5;
        this.open(tab.id, true);
        return { type: 'focus', row: this.focusRow, col: this.focusCol };
      }
    }
    if (isActKey) {
      this.cursorActive = true;
      if (this.focusRow === 2) {
        this.speakCurrentScene();
        return { type: 'tts' };
      }
      if (this.focusRow === 0 || this.focusRow === 1) {
        const tab = CHAPTER_TABS[this.focusRow * 5 + Math.max(0, Math.min(4, this.focusCol))];
        if (tab) this.open(tab.id, true);
        return { type: 'focus', row: this.focusRow, col: this.focusCol };
      }
      return { type: 'act', action: this.focusCol === 0 ? 'story-prev' : 'story-next' };
    }
    if (action === 'up' || action === 'down') {
      this.cursorActive = true;
      const chIdx = Math.max(0, CHAPTER_TABS.findIndex(t => t.id === this.chapter));
      this.focusRow = action === 'up' ? (this.focusRow + 3) % 4 : (this.focusRow + 1) % 4;
      if (this.focusRow === 0 || this.focusRow === 1) {
        this.focusCol = Math.floor(chIdx / 5) === this.focusRow ? (chIdx % 5) : Math.max(0, Math.min(4, this.tabCol));
        this.tabCol = this.focusCol;
      } else if (this.focusRow === 2) {
        this.focusCol = 0;
      } else {
        this.focusCol = 1;
      }
      return { type: 'focus', row: this.focusRow, col: this.focusCol };
    }
    if (action === 'left' || action === 'right' || action === 'turn') {
      this.cursorActive = true;
      const dir = action === 'right' ? 1 : -1;
      if (this.focusRow === 0 || this.focusRow === 1) {
        this.focusCol = (this.focusCol + dir + 5) % 5;
        this.tabCol = this.focusCol;
        const tab = CHAPTER_TABS[this.focusRow * 5 + this.focusCol];
        if (tab) this.open(tab.id, true);
        return { type: 'focus', row: this.focusRow, col: this.focusCol };
      }
      if (this.focusRow === 2) {
        return { type: 'act', action: dir > 0 ? 'story-next' : 'story-prev' };
      }
      this.focusCol = dir > 0 ? 1 : 0;
      return { type: 'focus', row: 3, col: this.focusCol };
    }
    return null;
  }

  get panels() {
    if (this.chapter === 'prologue') return PROLOGUE_PANELS;
    if (this.chapter === 'epilogue') return EPILOGUE_PANELS;
    return SECTOR_EPISODES[this.chapter] ?? PROLOGUE_PANELS;
  }

  act(action) {
    if (action === 'story-tts') {
      this.speakCurrentScene();
      return { type: 'select' };
    }
    if (action === 'story-tab-prologue') {
      this.open('prologue');
      return { type: 'select' };
    }
    if (action === 'story-tab-epilogue') {
      this.open('epilogue');
      return { type: 'select' };
    }
    if (action?.startsWith('story-ch-')) {
      if (action === 'story-ch-prev') {
        const idx = CHAPTER_TABS.findIndex(t => t.id === this.chapter);
        if (idx > 0) {
          this.open(CHAPTER_TABS[idx - 1].id);
          return { type: 'select' };
        }
        return null;
      }
      if (action === 'story-ch-next') {
        const idx = CHAPTER_TABS.findIndex(t => t.id === this.chapter);
        if (idx >= 0 && idx < CHAPTER_TABS.length - 1) {
          this.open(CHAPTER_TABS[idx + 1].id);
          return { type: 'select' };
        }
        return null;
      }
      const ch = action.slice(9);
      this.open(ch);
      return { type: 'select' };
    }
    if (action === 'story-prev') {
      if (this.page > 0) {
        this.page -= 1;
        this.pageMs = 0;
        return { type: 'select' };
      }
      const idx = CHAPTER_TABS.findIndex(t => t.id === this.chapter);
      if (idx > 0) {
        this.open(CHAPTER_TABS[idx - 1].id);
        this.page = this.panels.length - 1;
        return { type: 'select' };
      }
      return null;
    }
    if (action === 'story-next') {
      if (this.page < this.panels.length - 1) {
        this.page += 1;
        this.pageMs = 0;
        return { type: 'select' };
      }
      if (SECTOR_EPISODES[this.chapter]) {
        return { type: 'launch-mode', mode: this.chapter };
      }
      return { type: 'close-story' };
    }
    return null;
  }

  isSelfAuthorClearCheck(mode) {
    if (mode === 'starcode') {
      const sc = this.arcade?.studios?.starCode;
      return Boolean(sc && sc.tab !== 'studio' && sc.customMode && !sc.authorEditing && !readStarCode(this.profile).customPuzzle?.imported);
    }
    if (mode === 'prism') {
      const pr = this.arcade?.studios?.prismMaze;
      return Boolean(pr?.labMode && !pr.labEditing && !readStarCode(this.profile).customPrism?.imported);
    }
    if (mode === 'orbit') {
      const ob = this.arcade?.studios?.orbitSling;
      return Boolean(ob?.labMode && !ob.labEditing && !readStarCode(this.profile).customOrbit?.imported);
    }
    return false;
  }

  resolveBeat(mode, index) {
    const info = SECTOR_STORY[mode];
    if (!info) return null;
    if (mode === 'starcode') {
      const sc = this.arcade?.studios?.starCode;
      if (sc?.tab === 'studio') {
        if (sc.isTrialReadOnlyRemix?.() && info.friendRemixBeats?.[index]) return info.friendRemixBeats[index];
        if (info.remixBeats?.[index]) return info.remixBeats[index];
      }
      if (sc?.customMode) {
        return readStarCode(this.profile).customPuzzle?.imported
          ? (info.friendPuzzleBeats?.[index] ?? info.beats?.[index] ?? null)
          : (info.authorPuzzleBeats?.[index] ?? null);
      }
    } else if (mode === 'prism') {
      const pr = this.arcade?.studios?.prismMaze;
      if (pr?.labMode) {
        return readStarCode(this.profile).customPrism?.imported
          ? (info.friendBeats?.[index] ?? info.beats?.[index] ?? null)
          : (info.authorBeats?.[index] ?? null);
      }
    } else if (mode === 'orbit') {
      const ob = this.arcade?.studios?.orbitSling;
      if (ob?.labMode) {
        return readStarCode(this.profile).customOrbit?.imported
          ? (info.friendBeats?.[index] ?? info.beats?.[index] ?? null)
          : (info.authorBeats?.[index] ?? null);
      }
    }
    return info.beats?.[index] ?? null;
  }

  onEnterMode(mode) {
    const clearCheck = this.isSelfAuthorClearCheck(mode);
    const startIdx = clearCheck ? 1 : 0;
    this.flags = clearCheck ? { b0: true, b1: true } : { b0: true };
    this.queue.length = 0;
    const beat0 = this.resolveBeat(mode, startIdx);
    if (!beat0) {
      this.bubble = null;
      return;
    }
    const [portrait, speaker, color, stageTag, text] = beat0;
    this.say(portrait, speaker, color, stageTag, text, 3400, true);
  }

  say(portrait, speaker, color, zone, text, duration = 3400, immediate = false) {
    const item = { portrait, speaker, color, zone, text, life: duration, duration };
    if (immediate || !this.bubble || this.bubble.life <= 0) {
      this.bubble = item;
    } else if (this.queue.length < 4) {
      this.queue.push(item);
    }
  }

  triggerBeat(mode, index, urgent = false) {
    const key = 'b' + index;
    if (this.flags[key]) return;
    const beat = this.resolveBeat(mode, index);
    if (!beat) return;
    this.flags[key] = true;
    const [portrait, speaker, color, stageTag, text] = beat;
    // Urgent boss/climax cut-ins fast-forward after 1.1s; final 4/4 victory cut-in always displays immediately!
    const fastSwap = index === 3 || (urgent && this.bubble && (this.bubble.duration - this.bubble.life > 1100));
    if (fastSwap) this.queue.length = 0;
    this.say(portrait, speaker, color, stageTag, text, index === 3 ? 4000 : 3500, fastSwap);
  }

  update(ms, guideBlocked = false) {
    this.time += ms;
    this.pageMs += ms;
    if (!guideBlocked) {
      if (this.bubble && this.bubble.life > 0) {
        this.bubble.life = Math.max(0, this.bubble.life - ms);
        if (this.bubble.life <= 0 && this.queue.length > 0) {
          this.bubble = this.queue.shift();
        }
      } else if (this.queue.length > 0) {
        this.bubble = this.queue.shift();
      }
    }

    const m = this.arcade.mode;
    if (!SECTOR_STORY[m]) return;

    // 4-Stage (기·승·전·결) Live Omnibus Narrative Progression per Sector (Strict Causal Boss Order!)
    if (m === 'merge') {
      const g = this.arcade.merge;
      const s = g.state;
      const maxOrb = g.orbs.reduce((mx, o) => Math.max(mx, o.tier), s.maxTier ?? 0);
      if (s.merges >= 1 || g.orbs.length >= 3) this.triggerBeat('merge', 1);
      if (maxOrb >= 3 || s.merges >= 4 || s.score >= 120) this.triggerBeat('merge', 2, true);
      if (maxOrb >= 4 || s.merges >= 6 || s.score >= 250) this.triggerBeat('merge', 3, true);
    } else if (m === 'breaker') {
      const g = this.arcade.breaker;
      const s = g.state;
      const broken = g.bricks.filter(b => b.hp <= 0).length;
      if (broken >= 3 || s.score >= 60) this.triggerBeat('breaker', 1);
      if (g.balls.length >= 2 || s.wideMs > 0 || s.fireMs > 0 || broken >= 12 || s.score >= 150) this.triggerBeat('breaker', 2, true);
      if (s.wave >= 2 || s.score >= 250) this.triggerBeat('breaker', 3, true);
    } else if (m === 'shooter') {
      const g = this.arcade.shooter;
      const s = g.state;
      const boss = g.enemies.find(e => e.kind === 'boss');
      const hasBoss = Boolean(boss);
      if (hasBoss && s.wave < 2) this.triggerBeat('shooter', 1, true);
      if (boss && boss.hp < boss.maxHp * 0.72 && s.wave < 2) this.triggerBeat('shooter', 2);
      if (s.wave >= 2) this.triggerBeat('shooter', 3, true);
    } else if (m === 'survivor') {
      const g = this.arcade.survivor;
      const s = g.state;
      const hasElite = g.mobs.some(e => e.elite);
      const eliteDone = (s.eliteKills ?? 0) >= 1;
      if (hasElite || eliteDone || s.kills >= 6) this.triggerBeat('survivor', 1, hasElite);
      if ((hasElite && s.level >= 2) || s.kills >= 12 || eliteDone) this.triggerBeat('survivor', 2, true);
      if (eliteDone || s.level >= 3 || s.score >= 300) this.triggerBeat('survivor', 3, true);
    } else if (m === 'battle') {
      const g = this.arcade.battle;
      const s = g.state;
      const hasBoss = Boolean(s.boss) || (g.entities?.some?.(e => e.kind === 'boss' || e.kind === 'lock') ?? false);
      if (s.waveMs >= 5000 || s.squad >= 7 || hasBoss) this.triggerBeat('battle', 1, hasBoss);
      if (hasBoss) this.triggerBeat('battle', 2, true);
      if (s.phase === 'result' || s.phase === 'complete') this.triggerBeat('battle', 3, true);
    } else if (m === 'stairs') {
      const s = this.arcade.stairs.state;
      if (s.step >= 6) this.triggerBeat('stairs', 1);
      if (s.step >= 14 || s.mode === 'auto-climb') this.triggerBeat('stairs', 2, true);
      if (s.step >= 25 || s.puzzle?.solved) this.triggerBeat('stairs', 3, true);
    } else if (m === 'runner') {
      const s = this.arcade.runner.state;
      if (s.slot >= 1 || s.distance >= 750) this.triggerBeat('runner', 1);
      if (s.slot >= 2 || s.distance >= 1550) this.triggerBeat('runner', 2, true);
      if (s.goldMs > 0 || s.completed >= 1) this.triggerBeat('runner', 3, true);
    } else if (m === 'plaza') {
      const g = this.arcade.plaza;
      const s = g.state;
      if ((s.collectedA + s.collectedB) >= 1) this.triggerBeat('plaza', 1);
      if (g.ready && s.phase === 'active') this.triggerBeat('plaza', 2, true);
      if (s.phase === 'success') this.triggerBeat('plaza', 3, true);
    } else if (m === 'starrun') {
      const s = this.arcade.starrun.state;
      if (s.shards >= 1 || s.jellies >= 10) this.triggerBeat('starrun', 1);
      if (s.shards >= 3) this.triggerBeat('starrun', 2, true);
      if (s.bonusMs > 0 || s.constellations >= 1) this.triggerBeat('starrun', 3, true);
    } else if (m === 'starcode') {
      const sc = this.arcade.studios?.starCode;
      if (sc) {
        if (sc.tab === 'studio') {
          if (sc.isTrialReadOnlyRemix?.()) {
            if (sc.isStudioPassUpsellActive?.()) this.triggerBeat('starcode', 1, true);
          } else {
            const scData = readStarCode(this.profile);
            const mod = scData.mods[sc.targetGame];
            const spec = MOD_SPECS[sc.targetGame];
            const edited = Boolean(mod && spec && (mod.rules.some(v => v > 0) || mod.grid.some((v, i) => v !== spec.presetA[i])));
            if (edited) this.triggerBeat('starcode', 1);
            if (mod?.enabled && !mod?.imported) this.triggerBeat('starcode', 2, true);
            if (countActiveMods(this.profile) >= 2) this.triggerBeat('starcode', 3, true);
          }
        } else if (!(sc.customMode && sc.authorEditing)) {
          if (sc.program.length >= 1) this.triggerBeat('starcode', 1);
          if (sc.world?.status === 'running' || sc.attempts >= 1) this.triggerBeat('starcode', 2, true);
          if (sc.world?.status === 'won') this.triggerBeat('starcode', 3, true);
        }
      }
    } else if (m === 'prism') {
      const pr = this.arcade.studios?.prismMaze;
      if (pr && !(pr.labMode && pr.labEditing)) {
        const cc = this.isSelfAuthorClearCheck('prism');
        if (pr.placed.size >= 1 || pr.moves >= 1) this.triggerBeat('prism', 1);
        if ((cc && (pr.placed.size >= 1 || pr.moves >= 1)) || (pr.trace?.litGates?.size ?? 0) >= 1 || (pr.trace?.litTargets?.size ?? 0) >= 1 || pr.placed.size >= 2 || pr.moves >= 2) this.triggerBeat('prism', 2, true);
        if (pr.wonLatch) this.triggerBeat('prism', 3, true);
      }
    } else if (m === 'orbit') {
      const ob = this.arcade.studios?.orbitSling;
      if (ob && !(ob.labMode && ob.labEditing)) {
        const cc = this.isSelfAuthorClearCheck('orbit');
        if (ob.shots >= 1 || Boolean(ob.flight)) this.triggerBeat('orbit', 1);
        if ((cc && (ob.shots >= 1 || Boolean(ob.flight))) || ob.shots >= 2 || (ob.flight?.sim?.hitBeacons?.size ?? 0) >= 1) this.triggerBeat('orbit', 2, true);
        if (ob.wonLatch) this.triggerBeat('orbit', 3, true);
      }
    }
  }

  // Render Live Non-Blocking Character/Guardian 4-Stage Speech Bubble during Gameplay!
  renderBubble(guideBlocked = false) {
    if (guideBlocked) return;
    const b = this.bubble;
    const m = this.arcade.mode;
    if (!b || b.life <= 0 || !SECTOR_STORY[m]) return;
    const st = this.arcade.stairs?.state;
    const stMode = st?.mode;
    const stVerdict = m === 'stairs' && st?.step === 0 && Boolean(this.arcade.stairs?.lastCompletedRound && !this.arcade.stairs.lastCompletedRound.reaction && !this.arcade.stairs.lastCompletedRound.retried);
    if (this.arcade[m]?.state?.over || (m === 'stairs' && (['puzzle', 'brake-warning', 'brake-hold', 'auto-climb'].includes(stMode) || (st?.collapseBannerMs ?? 0) > 0 || stVerdict))) return;
    const a = this.art, c = a.c;
    const enter = Math.min(1, (b.duration - b.life) / 220);
    const exit = Math.min(1, b.life / 260);
    const k = Math.min(enter, exit);
    const bottomDock = m === 'breaker' || m === 'starcode' || m === 'prism' || m === 'orbit';
    const yOff = (1 - k) * (bottomDock ? 16 : -24);

    c.save();
    c.globalAlpha = k * 0.96;
    c.translate(0, yOff);

    // Per-mode pixel-verified safe zones so speech bubbles NEVER overlap HUD counters, lives, bosses, trains, or buttons!
    const compactBattleResult = m === 'battle' && this.arcade.battle?.state?.phase !== 'combat';
    const bx = compactBattleResult ? 114 : m === 'merge' ? 194 : 28;
    const bw = compactBattleResult ? 578 : m === 'merge' ? 498 : (m === 'plaza' ? 562 : 664);
    const bh = m === 'starcode' ? 52 : (compactBattleResult || m === 'plaza' || m === 'breaker' || m === 'prism' || m === 'orbit' || m === 'runner') ? 56 : 60;
    const by = compactBattleResult ? 84
      : m === 'starcode' ? 1224
      : (m === 'prism' || m === 'orbit') ? 1204
      : m === 'breaker' ? 1134
      : m === 'stairs' ? 218
      : m === 'survivor' ? 128
      : m === 'runner' ? 104
      : 92;

    a.rect(bx + 3, by + 4, bw, bh, '#14102666', 18);
    a.rect(bx, by, bw, bh, '#fffdf9f5', 18, '#141026', 3);
    const pBox = bh - 10;
    a.rect(bx + 5, by + 5, pBox, pBox, b.color + '26', 13);
    drawSpriteFit(c, b.portrait, bx + 5 + pBox / 2, by + bh / 2, pBox - 2);

    // Speaker Badge & 4-Act Stage Progress Pill
    const textX = bx + pBox + 13;
    const textMaxW = bw - pBox - 22;
    a.rect(textX, by + 6, 134, 20, accessibleBadgeFill(b.color), 10, '#141026', 2);
    a.label(b.speaker, textX + 67, by + 16, 11.5, '#ffffff', '#141026');
    a.counter(b.zone, textX + 141, by + 16, Math.max(70, textMaxW - 144), 11.5, '#475569', 'left');

    // Crisp Omnibus Dialogue Line
    a.counter(b.text, textX + 2, by + bh - 16, textMaxW - 4, 15, '#141026', 'left');
    c.restore();
  }

  // Render Full-Screen 10-Chapter 2D Hand-Illustrated Omnibus Cutscene Theater!
  renderTheater() {
    const a = this.art, c = a.c;
    const status = restorationStatus(this.arcade, this.profile);
    const panel = this.panels[this.page] ?? this.panels[0];

    // Atmospheric Storybook Backdrop
    c.fillStyle = a.gradient(0, 0, 0, 1280, this.chapter === 'epilogue'
      ? ['#1e1b4b', '#312e81', '#701a75']
      : ['#0f172a', '#1e1b4b', '#312e81']);
    c.fillRect(0, 0, 720, 1280);
    for (let i = 0; i < 24; i++) {
      const sx = (i * 179 + 31) % 720, sy = (i * 137 + 47) % 1280;
      c.globalAlpha = 0.24 + Math.sin(this.time / 500 + i) * 0.16;
      a.star(sx, sy, 3 + (i % 3), '#fde047');
    }
    c.globalAlpha = 1;

    // Top Header
    a.home(true);
    a.label('은하계 재건 동화 극장', 292, 50, 25.5, '#fde047', '#141026');
    a.rect(492, 28, 198, 44, '#141026cc', 22, '#fbbf24', 2.8);
    a.label(`★ 은하 재건 ${status.count}/8`, 591, 50, 16, '#ffffff', '#141026');

    // 2-Row × 5-Column Omnibus Episode Selector (10 Chapters: 서장 + 1화~8화 + 종장)
    CHAPTER_TABS.forEach((tab, i) => {
      const col = i % 5, row = Math.floor(i / 5);
      const tx = 28 + col * 134.5, ty = 88 + row * 48, tw = 126, th = 42;
      const active = this.chapter === tab.id;
      const cleared = tab.mode ? status.done[tab.mode] : false;
      const fill = active ? accessibleBadgeFill(tab.color) : (cleared ? '#064e3b' : '#1e293b');
      const stroke = active ? '#fde047' : '#141026';
      a.rect(tx, ty, tw, th, fill, 15, stroke, active ? 3.2 : 2.4);
      const labelTxt = cleared && !active ? `★ ${tab.short}` : tab.short;
      a.label(labelTxt, tx + tw / 2, ty + 21, 13.5, '#ffffff', '#141026');
    });

    // Grand Storybook Comic Panel Frame (x: 36, y: 192, w: 648, h: 572)
    a.rect(40, 198, 648, 572, '#14102688', 32);
    a.rect(36, 192, 648, 572, '#fffdf9', 32, '#fbbf24', 4.5);

    c.save();
    c.beginPath();
    c.roundRect(48, 204, 624, 548, 24);
    c.clip();
    const [fx, fy, baseZoom] = panel.focus ?? [0, 0, 1.0];
    const zoom = baseZoom + Math.min(0.045, (this.pageMs / 5000) * 0.045);
    c.translate(360 + fx, 478 + fy);
    c.scale(zoom, zoom);
    if (!drawStoryPanel(c, panel.sheet, panel.idx, -312, -274, 624, 548)) {
      a.rect(-312, -274, 624, 548, '#312e81');
      drawSpriteFit(c, panel.portrait, 0, 0, 210);
    }
    c.restore();

    // Crisp Inner Ink Frame + Act Title Ribbon at Top of Panel
    a.rect(48, 204, 624, 548, '#00000000', 24, '#141026', 3.5);
    a.rect(118, 216, 484, 40, '#141026de', 20, '#fbbf24', 2.5);
    a.label(panel.title, 360, 236, 17, '#fde047', '#141026');

    // 4-Act Page Indicator Dots at Bottom of Panel
    for (let i = 0; i < 4; i++) {
      const dx = 315 + i * 30, dy = 730;
      a.ellipse(dx, dy, i === this.page ? 10 : 6, i === this.page ? 10 : 6, i === this.page ? '#fbbf24' : '#ffffffbb', '#141026', 2.5);
    }

    // Storybook Dialogue Card (x: 36, y: 778, w: 648, h: 282)
    a.rect(40, 784, 648, 282, '#14102677', 28);
    a.rect(36, 778, 648, 282, '#fffdf9', 28, '#141026', 4);
    a.rect(54, 800, 138, 152, panel.badgeCol + '22', 22, '#141026', 2.5);
    drawSpriteFit(c, panel.portrait, 123, 876 + Math.sin(this.time / 280) * 3, 130);

    // Speaker Name Pill + Act Step Tag + UDL TTS Read-Aloud Button (#story-tts)
    a.rect(208, 798, 184, 34, accessibleBadgeFill(panel.badgeCol), 17, '#141026', 2.8);
    a.label(panel.speaker, 300, 815, 15.5, '#ffffff', '#141026');
    a.text(`${this.page + 1} / 4 장면`, 578, 815, 14, '#475569', 'right', 850);
    a.rect(592, 790, 68, 46, '#0369a1', 15, '#fde047', 2.6);
    a.label('♪', 626, 813, 24, '#ffffff', '#141026');

    // Warm Storybook Dialogue Lines
    a.counter(panel.line1, 210, 864, 452, 19.5, '#141026', 'left');
    a.counter(panel.line2, 210, 902, 452, 19.5, '#141026', 'left');

    a.rect(54, 972, 612, 68, '#fef3c7', 18, '#f59e0b', 2.5);
    a.counter(panel.sub, 360, 1006, 580, 16, '#92400e', 'center');

    // Bottom Navigation Buttons (y: 1084..1176)
    const canPrev = this.page > 0 || CHAPTER_TABS.findIndex(t => t.id === this.chapter) > 0;
    a.rect(36, 1084, 196, 92, canPrev ? '#334155' : '#1e293b', 26, '#141026', 3.5);
    a.label('◀ 이전 장면', 134, 1130, 21, canPrev ? '#ffffff' : '#cbd5e1', '#141026');

    const isLast = this.page >= this.panels.length - 1;
    const isSector = Boolean(SECTOR_EPISODES[this.chapter]);
    const nextLabel = !isLast
      ? '다음 장면 ▶'
      : isSector
        ? '★ 이 구역 지금 출동하기!'
        : (this.chapter === 'prologue' ? '★ 재건 작전 출동!' : '★ 오락실로 돌아가기');
    const nextCol = !isLast ? '#fbbf24' : (isSector ? '#047857' : '#be123c');
    a.rect(248, 1084, 436, 92, nextCol, 26, '#141026', 4);
    if (!isLast) a.counter(nextLabel, 466, 1130, 396, 25, '#141026');
    else a.label(nextLabel, 466, 1130, 25, '#ffffff', '#141026');
    if (this.cursorActive) {
      const rect = this.focusRect();
      if (rect) {
        const [rx, ry, rw, rh, rr] = rect;
        c.strokeStyle = '#fde047';
        a.rect(rx - 5, ry - 5, rw + 10, rh + 10, 'transparent', rr + 5, '#fde047', 4.5);
        c.strokeStyle = '#38bdf8';
        a.rect(rx - 9, ry - 9, rw + 18, rh + 18, 'transparent', rr + 8, '#38bdf8', 2.2);
      }
    }
  }
}
