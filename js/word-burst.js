import { Art } from './art.js';
import { CONFIG, MODE, ageRules } from './config.js';
import { PLAY_MODES } from './arcade.js';
import { recordLiteracyStat } from './fun-games.js';
import { getActivePet, recordDailyEvent } from './progression.js';
import { drawSpriteFit, ensureSprites } from './sprites.js';

// 72 Curated Korean Vocabulary & Reading Comprehension Questions (24 per age band × 3 bands)
// Categories: '반댓말·유의어' | '바른 맞춤법' | '알맞은 낱말' | '문맥·속담'
// Answer is always choices[0] in raw data; choices are shuffled dynamically when dealt!
export const WORD_BANK = Object.freeze({
  '7-8': Object.freeze([
    // 1. 반댓말·유의어 (6)
    { cat: '반댓말·유의어', q: '‘출발’과 뜻이 반대인 낱말은 무엇일까요?', choices: ['도착', '시작', '달리기'], tip: '떠나는 ‘출발’의 반댓말은 목적지에 닿는 ‘도착’이에요!' },
    { cat: '반댓말·유의어', q: '‘어둡다’와 뜻이 반대인 낱말은 무엇일까요?', choices: ['밝다', '검다', '조용하다'], tip: '빛이 없는 ‘어둡다’의 반댓말은 환한 ‘밝다’예요!' },
    { cat: '반댓말·유의어', q: '‘가볍다’와 뜻이 반대인 낱말은 무엇일까요?', choices: ['무겁다', '빠르다', '작다'], tip: '무게가 적은 ‘가볍다’의 반댓말은 ‘무겁다’예요!' },
    { cat: '반댓말·유의어', q: '‘열다’와 뜻이 반대인 낱말은 무엇일까요?', choices: ['닫다', '밀다', '놓다'], tip: '문을 ‘열다’의 반대 행동은 문을 ‘닫다’예요!' },
    { cat: '반댓말·유의어', q: '‘기쁘다’와 뜻이 비슷한 낱말은 무엇일까요?', choices: ['즐겁다', '슬프다', '외롭다'], tip: '마음이 흐뭇하고 좋은 ‘기쁘다’와 ‘즐겁다’는 비슷한 말이에요!' },
    { cat: '반댓말·유의어', q: '‘씩씩하다’와 뜻이 비슷한 낱말은 무엇일까요?', choices: ['용감하다', '부끄럽다', '느리다'], tip: '겁내지 않고 힘찬 모습을 ‘용감하다’라고 해요!' },
    // 2. 바른 맞춤법 (6)
    { cat: '바른 맞춤법', q: '구름 등대에 불을 [ ? ] 밤하늘이 환해졌어요.', choices: ['켜서', '키서', '케서'], tip: '불이나 전기를 작동할 때는 ‘켜다 → 켜서’가 맞아요!' },
    { cat: '바른 맞춤법', q: '숨겨진 황금 열쇠를 마침내 [ ? ]!', choices: ['찾았다', '찻았다', '차잤다'], tip: '기본형 ‘찾다’의 받침 ㅈ을 살려 ‘찾았다’로 써요!' },
    { cat: '바른 맞춤법', q: '동료들과 맛있는 간식을 사이좋게 [ ? ] 먹어요.', choices: ['나누어', '나눠어', '나누워'], tip: '‘나누다’는 ‘나누어’ 또는 줄여서 ‘나눠’로 써요!' },
    { cat: '바른 맞춤법', q: '내일 별빛 정거장에서 꼭 다시 [ ? ]!', choices: ['만나자', '만낳자', '맞나자'], tip: '서로 마주 대하는 일은 ‘만나다 → 만나자’로 써요!' },
    { cat: '바른 맞춤법', q: '친구와의 소중한 약속을 끝까지 [ ? ].', choices: ['지켰다', '지켯다', '직혔다'], tip: '‘지키다 + 었다’가 줄어들어 ‘지켰다’가 돼요!' },
    { cat: '바른 맞춤법', q: '아침 [ ? ] 일어나 출동 준비를 마쳤어요.', choices: ['일찍', '일직', '일찍히'], tip: '예정보다 이르게는 된소리 ‘일찍’이 바른 표기예요!' },
    // 3. 알맞은 낱말 (6)
    { cat: '알맞은 낱말', q: '‘여러 사람이 힘을 합쳐 서로 도움’을 뜻하는 말은?', choices: ['협동', '구경', '고집'], tip: '마음과 힘을 하나로 합치는 것을 ‘협동’이라고 해요!' },
    { cat: '알맞은 낱말', q: '‘위험하지 않고 편안한 상태’를 뜻하는 낱말은?', choices: ['안전', '걱정', '소란'], tip: '다치거나 위험하지 않은 상태를 ‘안전’이라고 해요!' },
    { cat: '알맞은 낱말', q: '‘앞으로 일어날 일을 미리 준비함’을 뜻하는 말은?', choices: ['대비', '후회', '포기'], tip: '미리 채비하여 기다리는 것을 ‘대비’라고 해요!' },
    { cat: '알맞은 낱말', q: '‘모두가 차례와 규칙을 잘 지키는 상태’는?', choices: ['질서', '장난', '변명'], tip: '차례를 잘 지키는 바른 상태를 ‘질서’라고 해요!' },
    { cat: '알맞은 낱말', q: '‘어려움을 두려워하지 않는 씩씩한 마음’은?', choices: ['용기', '욕심', '심술'], tip: '씩씩하고 굳센 마음을 ‘용기’라고 해요!' },
    { cat: '알맞은 낱말', q: '‘남의 입장을 따뜻하게 생각해 주는 마음’은?', choices: ['배려', '자랑', '투정'], tip: '상대방을 도와주고 보살피는 마음은 ‘배려’예요!' },
    // 4. 문맥·속담 (6)
    { cat: '문맥·속담', q: '먹구름이 걷혔다. [ ? ] 하늘에 무지개가 떴다.', choices: ['그래서', '그러나', '오히려'], tip: '앞의 일 때문에 뒤의 결과가 이어질 때는 ‘그래서’를 써요!' },
    { cat: '문맥·속담', q: '밖은 추웠지만, 난로 곁은 [ ? ] 따뜻했다.', choices: ['포근하고', '차갑고', '시끄럽고'], tip: '따뜻하고 부드러운 느낌을 나타내는 ‘포근하고’가 어울려요!' },
    { cat: '문맥·속담', q: '작은 별빛도 모이면 밤하늘을 [ ? ] 비춘다.', choices: ['환하게', '어둡게', '좁게'], tip: '빛이 모여 밝아지는 모습이므로 ‘환하게’가 알맞아요!' },
    { cat: '문맥·속담', q: '급할수록 서두르지 말고 [ ? ] 살펴보아야 한다.', choices: ['차근차근', '허둥지둥', '마구'], tip: '서두르지 않고 순서대로 꼼꼼히 하는 모습은 ‘차근차근’이에요!' },
    { cat: '문맥·속담', q: '속담: 가는 말이 고와야 [ ? ] 말이 곱다.', choices: ['오는', '뛰는', '자라는'], tip: '내가 예쁘게 말해야 상대방도 좋게 말한다는 속담이에요!' },
    { cat: '문맥·속담', q: '속담: 천 리 길도 [ ? ]부터 시작된다.', choices: ['한 걸음', '백 걸음', '지름길'], tip: '아무리 큰 일도 작은 첫걸음부터 시작된다는 뜻이에요!' },
  ]),
  '9-10': Object.freeze([
    // 1. 반댓말·유의어 (6)
    { cat: '반댓말·유의어', q: '‘복잡하다’와 뜻이 반대인 낱말은 무엇일까요?', choices: ['단순하다', '어지럽다', '비슷하다'], tip: '얽혀서 까다로운 ‘복잡하다’의 반댓말은 ‘단순하다’예요!' },
    { cat: '반댓말·유의어', q: '‘넉넉하다’와 뜻이 반대인 낱말은 무엇일까요?', choices: ['부족하다', '풍부하다', '가득하다'], tip: '모자람이 없는 ‘넉넉하다’의 반댓말은 ‘부족하다’예요!' },
    { cat: '반댓말·유의어', q: '‘서투르다’와 뜻이 반대인 낱말은 무엇일까요?', choices: ['능숙하다', '조급하다', '느리다'], tip: '익숙하지 않은 ‘서투르다’의 반댓말은 솜씨가 좋은 ‘능숙하다’예요!' },
    { cat: '반댓말·유의어', q: '‘칭찬’과 뜻이 반대인 낱말은 무엇일까요?', choices: ['꾸중', '자랑', '인사'], tip: '잘한 일을 기리는 ‘칭찬’의 반댓말은 잘못을 나무라는 ‘꾸중’이에요!' },
    { cat: '반댓말·유의어', q: '‘단단하다’와 뜻이 비슷한 한자어는 무엇일까요?', choices: ['견고하다', '말랑하다', '투명하다'], tip: '쉽게 부서지지 않고 튼튼한 것을 ‘견고하다’라고 해요!' },
    { cat: '반댓말·유의어', q: '‘도와주다’와 뜻이 비슷한 낱말은 무엇일까요?', choices: ['협력하다', '경쟁하다', '방해하다'], tip: '힘을 합하여 서로 돕는 것을 ‘협력하다’라고 해요!' },
    // 2. 바른 맞춤법 (6)
    { cat: '바른 맞춤법', q: '어려운 수수께끼의 정답을 단번에 [ ? ]!', choices: ['맞혔다', '맞췄다', '마쳤다'], tip: '문제의 정답이 틀리지 않게 할 때는 ‘맞히다 → 맞혔다’를 써요!' },
    { cat: '바른 맞춤법', q: '쉬고 나니 다친 발목이 어제보다 많이 [ ? ].', choices: ['나았다', '낳았다', '나왔다'], tip: '병이나 상처가 좋아질 때는 ㅅ 불규칙 ‘낫다 → 나았다’가 맞아요!' },
    { cat: '바른 맞춤법', q: '무거운 화물 상자를 작업대 위에 [ ? ] 될까요?', choices: ['놓아도', '노아도', '놔아도'], tip: '‘놓다’의 ㅎ 받침을 살려 ‘놓아도’(또는 ‘놔도’)로 써요!' },
    { cat: '바른 맞춤법', q: '오늘이 몇 월 [ ? ]인지 달력을 확인해 보자.', choices: ['며칠', '몇일', '몃일'], tip: '날짜를 물을 때는 언제나 소리 나는 대로 ‘며칠’만 맞아요!' },
    { cat: '바른 맞춤법', q: '고장 난 기차 엔진을 말끔하게 [ ? ]!', choices: ['고쳤다', '고쳣다', '곧쳤다'], tip: '‘고치다 + 었다’가 줄어든 ‘고쳤다’가 바른 표기예요!' },
    { cat: '바른 맞춤법', q: '[ ? ] 오늘은 바람이 유난히 시원하게 분다.', choices: ['웬일인지', '왠일인지', '웬일인쥐'], tip: '‘왠지(왜인지)’를 빼고 명사 앞에서는 모두 ‘웬(웬일인지)’을 써요!' },
    // 3. 알맞은 낱말 (6)
    { cat: '알맞은 낱말', q: '‘사물의 모양이나 변화를 자세히 살펴 알아냄’은?', choices: ['관찰', '상상', '오해'], tip: '주의 깊게 살펴보는 일을 ‘관찰’이라고 해요!' },
    { cat: '알맞은 낱말', q: '‘잘못된 점을 찾아내어 바르게 고침’을 뜻하는 말은?', choices: ['수정', '복사', '생략'], tip: '틀린 부분을 바로잡아 고치는 것을 ‘수정’이라고 해요!' },
    { cat: '알맞은 낱말', q: '‘여럿 가운데서 필요한 것을 골라 뽑음’은?', choices: ['선택', '방치', '거절'], tip: '여럿 중 알맞은 것을 고르는 일은 ‘선택’이에요!' },
    { cat: '알맞은 낱말', q: '‘어떤 일을 이루려고 온 힘을 다하여 애씀’은?', choices: ['노력', '요행', '변덕'], tip: '목표를 향해 꾸준히 힘을 쏟는 것을 ‘노력’이라고 해요!' },
    { cat: '알맞은 낱말', q: '‘가야 할 길이나 방법을 이끌어 알려 줌’은?', choices: ['안내', '추격', '지연'], tip: '방향이나 내용을 친절히 알려 주는 일은 ‘안내’예요!' },
    { cat: '알맞은 낱말', q: '‘서로 의견을 나누며 더 좋은 방법을 찾는 일’은?', choices: ['토의', '다툼', '침묵'], tip: '문제를 해결하기 위해 의견을 모으는 과정을 ‘토의’라고 해요!' },
    // 4. 문맥·속담 (6)
    { cat: '문맥·속담', q: '연료가 부족했다. [ ? ] 대원들은 끝까지 포기하지 않았다.', choices: ['하지만', '왜냐하면', '따라서'], tip: '앞 내용과 반대되는 내용이 이어질 때는 ‘하지만’을 써요!' },
    { cat: '문맥·속담', q: '설계도를 꼼꼼히 읽었다. [ ? ] 한 번에 조립에 성공했다.', choices: ['덕분에', '반면에', '하물며'], tip: '좋은 결과의 원인이 되었을 때는 ‘덕분에’가 자연스러워요!' },
    { cat: '문맥·속담', q: '속담: 백지장도 [ ? ] 낫다.', choices: ['맞들면', '찢으면', '접으면'], tip: '가벼운 일도 둘이 힘을 합치면 훨씬 쉽다는 뜻이에요!' },
    { cat: '문맥·속담', q: '속담: 티끌 모아 [ ? ].', choices: ['태산', '구름', '바다'], tip: '아무리 작은 것도 꾸준히 모으면 큰 산처럼 된다는 속담이에요!' },
    { cat: '문맥·속담', q: '속담: 소 잃고 [ ? ] 고친다.', choices: ['외양간', '대문', '울타리'], tip: '일이 이미 잘못된 뒤에야 뒤늦게 수습함을 비유한 속담이에요!' },
    { cat: '문맥·속담', q: '안개가 짙어 앞이 잘 보이지 [ ? ] 속도를 줄였다.', choices: ['않았기 때문에', '않았더라도', '않았지만'], tip: '속도를 줄인 이유가 앞 문장이므로 ‘않았기 때문에’가 맞아요!' },
  ]),
  '11': Object.freeze([
    // 1. 반댓말·유의어 (6)
    { cat: '반댓말·유의어', q: '‘우연(偶然)’과 뜻이 반대인 낱말은 무엇일까요?', choices: ['필연', '당연', '자연'], tip: '뜻밖에 일어난 ‘우연’의 반댓말은 반드시 그렇게 되는 ‘필연’이에요!' },
    { cat: '반댓말·유의어', q: '‘구체적’과 뜻이 반대인 낱말은 무엇일까요?', choices: ['추상적', '사실적', '부분적'], tip: '형태가 뚜렷한 ‘구체적’의 반댓말은 개념적인 ‘추상적’이에요!' },
    { cat: '반댓말·유의어', q: '‘절약(節約)’과 뜻이 반대인 낱말은 무엇일까요?', choices: ['낭비', '저축', '보관'], tip: '아껴 쓰는 ‘절약’의 반댓말은 헛되이 헤프게 쓰는 ‘낭비’예요!' },
    { cat: '반댓말·유의어', q: '‘겸손하다’와 뜻이 반대인 낱말은 무엇일까요?', choices: ['거만하다', '성실하다', '침착하다'], tip: '자신을 낮추는 ‘겸손하다’의 반댓말은 잘난 체하는 ‘거만하다’예요!' },
    { cat: '반댓말·유의어', q: '‘망설이다’와 뜻이 비슷한 낱말은 무엇일까요?', choices: ['주저하다', '결심하다', '재촉하다'], tip: '선뜻 결정하지 못하고 머뭇거리는 것을 ‘주저하다’라고 해요!' },
    { cat: '반댓말·유의어', q: '‘사소하다’와 뜻이 비슷한 낱말은 무엇일까요?', choices: ['대수롭지 않다', '중대하다', '뚜렷하다'], tip: '작고 중요하지 않다는 뜻으로 ‘대수롭지 않다’와 통하는 말이에요!' },
    // 2. 바른 맞춤법 (6)
    { cat: '바른 맞춤법', q: '거센 돌풍에 날아가던 화물이 난간에 [ ? ].', choices: ['부딪혔다', '부딛혔다', '부딪쳤다'], tip: '‘부딪히다(받침 ㅈ + 히)’가 줄어든 ‘부딪혔다’가 바른 표기예요!' },
    { cat: '바른 맞춤법', q: '구름이 걷히자 별빛 항로가 [ ? ] 모습을 드러냈다.', choices: ['금세', '금새', '금세에'], tip: '‘지금 바로(금시에)’가 줄어든 말은 ‘금세’로 적어요!' },
    { cat: '바른 맞춤법', q: '동료의 따뜻한 격려가 임무 완수에 큰 [ ? ] 되었다.', choices: ['보탬이', '보템이', '보탬히'], tip: '‘보태다’의 명사형은 ‘보탬(보탬이)’이 바른 맞춤법이에요!' },
    { cat: '바른 맞춤법', q: '봉투에 안내문을 넣고 풀로 단단히 [ ? ] 전달했다.', choices: ['붙여서', '부쳐서', '붇여서'], tip: '떨어지지 않게 맞닿게 할 때는 ‘붙이다 → 붙여서’를 써요!' },
    { cat: '바른 맞춤법', q: '아무리 익숙한 길이라도 안전 점검을 [ ? ] 안 된다.', choices: ['소홀히 하면', '소홀이 하면', '소흘히 하면'], tip: '‘하다’가 붙는 어근 뒤에는 ‘-히(소홀히)’로 적는 것이 맞아요!' },
    { cat: '바른 맞춤법', q: '늦지 않도록 약속 시각보다 [ ? ] 정거장에 도착했다.', choices: ['일찌감치', '일찍암치', '일찌깜치'], tip: '조금 여유 있게 일찍을 뜻하는 부사는 ‘일찌감치’예요!' },
    // 3. 알맞은 낱말 (6)
    { cat: '알맞은 낱말', q: '‘어려운 고비나 장애를 이겨 내고 넘어섬’을 뜻하는 말은?', choices: ['극복', '회피', '체념'], tip: '힘든 조건을 이겨 내는 것을 ‘극복(克服)’이라고 해요!' },
    { cat: '알맞은 낱말', q: '‘모자라는 부분을 보태어 완전하게 채움’을 뜻하는 말은?', choices: ['보완', '축소', '삭제'], tip: '부족한 점을 메워 더 나아지게 하는 일은 ‘보완’이에요!' },
    { cat: '알맞은 낱말', q: '‘앞으로 일어날 일을 미리 헤아려 짐작함’을 뜻하는 말은?', choices: ['예측', '회상', '묵인'], tip: '데이터나 단서로 앞날을 미리 헤아리는 것은 ‘예측’이에요!' },
    { cat: '알맞은 낱말', q: '‘서로 모순되거나 어긋남 없이 잘 어울림’은?', choices: ['조화', '대립', '갈등'], tip: '여럿이 고르게 잘 어울리는 상태를 ‘조화’라고 해요!' },
    { cat: '알맞은 낱말', q: '‘알려진 단서를 바탕으로 미루어 생각하여 알아냄’은?', choices: ['추리', '맹신', '모방'], tip: '단서와 근거로 숨은 사실을 알아내는 과정은 ‘추리’예요!' },
    { cat: '알맞은 낱말', q: '‘어떤 원인이 되어 결과를 이끌어 냄’을 뜻하는 한자어는?', choices: ['초래', '예방', '보류'], tip: '어떤 결과를 불러일으키는 것을 ‘초래(招來)’라고 해요!' },
    // 4. 문맥·속담 (6)
    { cat: '문맥·속담', q: '우회 항로는 거리가 멀다. [ ? ] 암초가 없어 안전하다.', choices: ['반면에', '그러므로', '더구나'], tip: '서로 대조되는 장단점을 나란히 비교할 때는 ‘반면에’를 써요!' },
    { cat: '문맥·속담', q: '사전 점검 없이 무리하게 출항하면 [ ? ] 위험에 빠질 수 있다.', choices: ['자칫', '비로소', '마침내'], tip: '조금만 잘못되면 위험한 결과가 생길까 걱정될 때 ‘자칫’을 써요!' },
    { cat: '문맥·속담', q: '속담: 돌다리도 [ ? ] 보고 건너라.', choices: ['두드려', '바라만', '뛰어서'], tip: '튼튼해 보이는 일이라도 한 번 더 확인하고 조심하라는 뜻이에요!' },
    { cat: '문맥·속담', q: '속담: 우물 안 [ ? ].', choices: ['개구리', '물고기', '거북이'], tip: '넓은 세상을 모르고 좁은 생각에만 갇힌 경우를 비유한 말이에요!' },
    { cat: '문맥·속담', q: '속담: 발 없는 말이 [ ? ] 간다.', choices: ['천 리', '백 리', '산 너머'], tip: '말은 순식간에 멀리까지 퍼지므로 말을 신중히 하라는 뜻이에요!' },
    { cat: '문맥·속담', q: '단서를 종합해 볼 때, 이 불빛은 잡음이 [ ? ] 구조 신호다.', choices: ['아니라', '아니어도', '아니면서'], tip: '앞을 부정하고 뒤가 맞음을 강조하는 호응 표현은 ‘~이 아니라’예요!' },
  ]),
});

export const BURST_REWARDS = Object.freeze({
  merge: { badge: '중력 정화 필살기', rewardText: '잔해 행성 3개 소멸 + 푸른지구 충전!' },
  breaker: { badge: '프리즘 멀티볼 필살기', rewardText: '관통 파이어볼 + 와이드 패들 + 볼 2개 추가!' },
  shooter: { badge: '전탄 유도 미사일 필살기', rewardText: '무기 강화 + 실드 충전 + 유도탄 8발 발사!' },
  survivor: { badge: '초신성 낙뢰 필살기', rewardText: '태양광 충격파 + 6연속 번개 + 체력·경험치!' },
  battle: { badge: '분대 증원 피버 필살기', rewardText: '지원군 +4명 합류 + 스타 피버 화력 폭주!' },
  stairs: { badge: '5계단 로켓 점프 찬스', rewardText: '5계단 무적 초고속 자동 상승 발동!' },
  runner: { badge: '도킹 부스터 합체 찬스', rewardText: '객차 부스터 1단 즉시 장착 (또는 황금 질주)!' },
  plaza: { badge: '스타 자석 레이더 찬스', rewardText: '목표 부품 1개 즉시 자석 수거 + 가속!' },
});

function wrapTwoLines(text, maxChars = 22) {
  const safe = text.replace(/\[\s*\?\s*\]/g, '[\u00A0?\u00A0]');
  if (safe.length <= maxChars) return [safe, ''];
  const mid = Math.min(safe.length - 1, maxChars);
  let split = safe.lastIndexOf(' ', mid);
  if (split < 8) {
    const bracket = safe.indexOf('[\u00A0?\u00A0]');
    split = bracket >= 8 && bracket <= mid ? bracket : mid;
  }
  return [safe.slice(0, split).trim(), safe.slice(split).trim()];
}

export class WordBurstDirector {
  constructor(ctx, arcade, profile, audio = null, random = Math.random) {
    this.art = new Art(ctx);
    this.arcade = arcade;
    this.profile = profile;
    this.audio = audio;
    this.random = random;
    this.card = null;
    this.cooldownMs = 15500;
    this.lastStepTrigger = 0;
    this.bossTriggeredWave = -1;
    this.deckCursor = { '7-8': 0, '9-10': 0, '11': 0 };
    this.deckOrder = { '7-8': [], '9-10': [], '11': [] };
    ensureSprites();
  }

  get isOpen() {
    return Boolean(this.card);
  }

  close() {
    this.card = null;
  }

  onEnterMode(mode) {
    this.card = null;
    this.cooldownMs = mode === 'stairs' ? 14000 : 15500;
    this.lastStepTrigger = mode === 'stairs' ? (this.arcade?.stairs?.state?.step ?? 0) : 0;
    this.bossTriggeredWave = -1;
  }

  nextQuestion() {
    const band = ageRules(this.profile).id;
    const pool = WORD_BANK[band] ?? WORD_BANK['9-10'];
    let order = this.deckOrder[band];
    if (!order || order.length !== pool.length || this.deckCursor[band] >= order.length) {
      order = Array.from({ length: pool.length }, (_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      this.deckOrder[band] = order;
      this.deckCursor[band] = 0;
    }
    const raw = pool[order[this.deckCursor[band]++]];
    const indexed = raw.choices.map((label, idx) => ({ label, correct: idx === 0 }));
    for (let i = indexed.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
    }
    return {
      band,
      cat: raw.cat,
      q: raw.q,
      tip: raw.tip,
      options: indexed.map(o => o.label),
      correctIndex: indexed.findIndex(o => o.correct),
    };
  }

  open(mode, reason = '필살기 찬스') {
    if (!PLAY_MODES.includes(mode) || this.card) return false;
    const q = this.nextQuestion();
    const spec = BURST_REWARDS[mode] ?? BURST_REWARDS.merge;
    const pet = getActivePet(this.profile);
    const limitMs = (q.band === '7-8' ? 15000 : 12000) + (pet === 'pico' ? 3000 : 0);
    this.card = {
      mode,
      reason,
      badge: spec.badge,
      rewardText: spec.rewardText,
      ...q,
      phase: 'ask', // 'ask' | 'hint' | 'win'
      wrongIndex: -1,
      interacted: false,
      outsideTaps: 0,
      timerMs: limitMs,
      maxTimerMs: limitMs,
      winMs: 0,
    };
    this.audio?.speak(q.q.replace('[ ? ]', '빈칸'), 'friend');
    return true;
  }

  onOutsideTap(point) {
    const c = this.card;
    if (!c || c.phase !== 'ask' || c.interacted || !point || point.y <= 960) return false;
    if (c.maxTimerMs - c.timerMs < 650) return false;
    c.outsideTaps += 1;
    if (c.outsideTaps >= 3) {
      this.card = null;
      this.cooldownMs = 18500;
      return true;
    }
    return false;
  }

  speakCurrent() {
    if (!this.card) return false;
    this.card.interacted = true;
    this.card.timerMs = Math.max(this.card.timerMs, 9000);
    return Boolean(this.audio?.speak(this.card.q.replace('[ ? ]', '빈칸'), 'friend'));
  }

  choose(index) {
    const c = this.card;
    if (!c || c.phase === 'win' || ![0, 1, 2].includes(index)) return null;
    c.interacted = true;
    if (index === c.correctIndex) {
      const firstTry = c.phase === 'ask';
      if (firstTry) recordLiteracyStat(this.profile, true);
      recordDailyEvent(this.profile, 'burst', 1);
      c.phase = 'win';
      c.winMs = 520;
      const pet = getActivePet(this.profile);
      const petBonus = pet === 'pico' ? 4 : pet === 'goldbot' ? 5 : 0;
      const bonusCoins = (firstTry ? 10 : 4) + petBonus;
      this.profile?.credit(bonusCoins);
      const fx = this.applyModeUltimate(c.mode, firstTry);
      return { type: 'power-up', coins: bonusCoins, firstTry, callout: [`★ 정답! ${c.badge}!`, '#fde047'], ...fx };
    }
    if (c.phase === 'ask') {
      recordLiteracyStat(this.profile, false);
      c.phase = 'hint';
      c.wrongIndex = index;
      c.timerMs = Math.max(c.timerMs, 10000);
      return { type: 'puzzle-miss' };
    }
    c.wrongIndex = index;
    return { type: 'puzzle-miss' };
  }

  applyModeUltimate(mode, fullPower = true) {
    const a = this.arcade;
    if (!a) return {};
    if (mode === 'merge') {
      const g = a.merge, s = g.state;
      let cleared = 0;
      for (let i = g.orbs.length - 1; i >= 0 && cleared < (fullPower ? 3 : 1); i--) {
        if (g.orbs[i].tier <= 2) {
          const o = g.orbs.splice(i, 1)[0];
          cleared += 1;
          g.pops.push({ x: o.x, y: o.y, r: o.r * 1.2, color: '#2dd4bf', text: '★정화!', life: 480 });
        }
      }
      if (fullPower) s.currentTier = Math.max(s.currentTier, 3);
      s.score += fullPower ? 220 : 80;
      g.best = s.best = Math.max(g.best, s.score);
      return { x: 360, y: 540 };
    }
    if (mode === 'breaker') {
      const g = a.breaker, s = g.state;
      s.fireMs = Math.max(s.fireMs, fullPower ? 6000 : 3200);
      s.wideMs = Math.max(s.wideMs, fullPower ? 7500 : 4000);
      g.spawnBall(s.paddleX, 1040, -250, -640);
      if (fullPower) g.spawnBall(s.paddleX, 1040, 250, -640);
      s.score += fullPower ? 200 : 80;
      g.best = s.best = Math.max(g.best, s.score);
      return { x: s.paddleX, y: 980 };
    }
    if (mode === 'shooter') {
      const g = a.shooter, s = g.state;
      if (fullPower) s.power = Math.min(3, s.power + 1);
      s.shield = Math.min(3, s.shield + 1);
      g.enemyBullets.length = 0;
      const count = fullPower ? 8 : 4;
      for (let i = 0; i < count && g.bullets.length < 88; i++) {
        const side = (i - (count - 1) * 0.5) * 65;
        g.bullets.push({ x: s.x + side * 0.4, y: s.y - 28, vx: side * 2.2, vy: -780, dmg: 26, homing: true });
      }
      s.score += fullPower ? 220 : 90;
      g.best = s.best = Math.max(g.best, s.score);
      return { x: s.x, y: s.y - 40 };
    }
    if (mode === 'survivor') {
      const g = a.survivor, s = g.state;
      s.hp = Math.min(s.maxHp, s.hp + 1);
      const radius = fullPower ? 260 : 180;
      g.novas.push({ x: s.x, y: s.y - 16, r: radius, life: 420, maxLife: 420 });
      const targets = g.mobs.slice(0, fullPower ? 6 : 3);
      for (const m of targets) {
        g.bolts.push({ x1: s.x, y1: s.y - 28, x2: m.x, y2: m.y, life: 260 });
        m.hp -= fullPower ? 65 : 35;
        m.hitMs = 140;
      }
      for (let j = g.mobs.length - 1; j >= 0; j--) {
        if (g.mobs[j].hp <= 0) g.killMob(j);
      }
      if (fullPower) g.gems.push({ x: s.x, y: s.y - 18, value: 3, kind: 'xp' });
      return { x: s.x, y: s.y - 24 };
    }
    if (mode === 'battle') {
      const b = a.battle, s = b.state;
      s.squad = Math.min(CONFIG.battle.maxSquad ?? 60, s.squad + (fullPower ? 4 : 2));
      s.powerMs = Math.max(s.powerMs ?? 0, fullPower ? 4500 : 2500);
      return { x: 360, y: 760 };
    }
    if (mode === 'stairs') {
      const st = a.stairs, s = st.state;
      if ([MODE.PLAYING, MODE.BRAKE_WARNING].includes(s.mode) && s.nextPuzzle - s.step > 6) {
        s.mode = MODE.AUTO_CLIMB;
        s.autoRemaining = fullPower ? 5 : 3;
        s.brakeRemainingMs = CONFIG.brake.autoStepMs;
      }
      return { x: 360, y: 680 };
    }
    if (mode === 'runner') {
      const r = a.runner, s = r.state;
      if (!s.goldMs) {
        if (s.slot < 2) {
          s.slot += 1;
          s.message = `★ 낱말 필살기! ${s.slot}단 합체!`;
          s.messageMs = 1100;
        } else {
          s.slot = 3;
          s.goldMs = CONFIG.runner.goldMs;
          s.completed += 1;
          r.progress.cleared += 1;
          s.message = '★ 낱말 필살기! 황금 질주!';
          s.messageMs = 1800;
        }
      }
      return { x: 240, y: 740 };
    }
    if (mode === 'plaza') {
      const pl = a.plaza, s = pl.state;
      if (s.phase === 'active') {
        for (const item of pl.items.active) {
          const needed = pl.mission.some((m, idx) => m.kind === item.kind && (idx === 0 ? s.collectedA : s.collectedB) < m.count);
          if (!item.collected && needed) {
            pl.collect(item);
            break;
          }
        }
        pl.sprintMs = 1000;
      }
      return { x: 360, y: 620 };
    }
    return {};
  }

  canTriggerInMode(mode) {
    const a = this.arcade;
    if (!a || !PLAY_MODES.includes(mode)) return false;
    if (['merge', 'breaker', 'shooter', 'survivor'].includes(mode)) {
      const g = a[mode];
      if (g.state.over) return false;
      if (mode === 'survivor' && g.state.choices) return false;
      return true;
    }
    if (mode === 'battle') return a.battle.state.phase === 'combat' && !a.battle.state.attack;
    if (mode === 'stairs') {
      const s = a.stairs.state;
      return [MODE.PLAYING, MODE.BRAKE_WARNING].includes(s.mode) && Math.abs(s.nextPuzzle - s.step) > 6;
    }
    if (mode === 'runner') return a.runner.state.goldMs <= 0 && a.runner.state.y <= 4;
    if (mode === 'plaza') return a.plaza.state.phase === 'active' && !a.plaza.ready;
    return false;
  }

  update(ms) {
    if (!Number.isFinite(ms) || ms <= 0 || this.arcade?.paused) return;
    const mode = this.arcade?.mode;
    if (!PLAY_MODES.includes(mode)) {
      this.card = null;
      return;
    }
    if (this.card) {
      if (this.card.mode !== mode) {
        this.card = null;
        return;
      }
      if (this.card.phase === 'win') {
        this.card.winMs -= ms;
        if (this.card.winMs <= 0) {
          this.card = null;
          this.cooldownMs = 17500;
        }
        return;
      }
      this.card.timerMs -= ms;
      if (this.card.timerMs <= 0) {
        // Unattended timeout closes cleanly without penalty or coin mutation
        this.card = null;
        this.cooldownMs = 18500;
      }
      return;
    }

    if (!this.canTriggerInMode(mode)) return;

    // 1. Signature Milestone Triggers: Stairs every 18 steps & Shooter/Battle Boss arrival!
    if (mode === 'stairs') {
      const step = this.arcade.stairs.state.step;
      if (step >= this.lastStepTrigger + 18) {
        this.lastStepTrigger = step;
        this.cooldownMs = 17500;
        this.open('stairs', `${step}층 돌파 찬스!`);
        return;
      }
    }
    if (mode === 'shooter') {
      const hasBoss = this.arcade.shooter.enemies.some(e => e.kind === 'boss');
      if (hasBoss && this.bossTriggeredWave !== this.arcade.shooter.state.wave) {
        this.bossTriggeredWave = this.arcade.shooter.state.wave;
        this.cooldownMs = 18000;
        this.open('shooter', '보스 조우 필살기 찬스!');
        return;
      }
    }
    if (mode === 'battle') {
      const hasBoss = this.arcade.battle.entities.some(e => e.kind === 'boss');
      const rKey = (this.arcade.battle.state.round ?? 0) + 100;
      if (hasBoss && this.bossTriggeredWave !== rKey && this.cooldownMs < 9000) {
        this.bossTriggeredWave = rKey;
        this.cooldownMs = 18500;
        this.open('battle', '크라켄 봉인 해독 찬스!');
        return;
      }
    }

    // 2. Periodic 15.5~17.5s Mid-Action Power-Chance Trigger across all 8 modes!
    this.cooldownMs -= ms;
    if (this.cooldownMs <= 0) {
      this.cooldownMs = 17500;
      this.open(mode, '필살기 낱말 찬스!');
    }
  }

  render() {
    const cCard = this.card;
    if (!cCard) return;
    const a = this.art, ctx = a.c;

    ctx.save();
    a.rect(0, 108, 720, 1172, '#0b132bcc');

    // Outer Starlight Mission Card (x: 48, y: 248, w: 624, h: 688)
    a.rect(52, 256, 624, 688, '#14102699', 34);
    a.rect(48, 248, 624, 688, '#fffdf9', 34, cCard.phase === 'win' ? '#10b981' : '#fbbf24', 4.5);

    // Top Header Ribbon
    const hdrCol = cCard.phase === 'win' ? '#059669' : cCard.phase === 'hint' ? '#0284c7' : '#1e1b4b';
    a.rect(68, 268, 584, 92, hdrCol, 24, '#141026', 3.2);
    drawSpriteFit(ctx, 'buddy_pico', 112, 314, 64);

    // Category Chip + Age Level Chip + Replay Audio Button
    a.rect(152, 280, 152, 28, '#f43f5e', 14, '#141026', 2);
    a.label(`★ ${cCard.cat}`, 228, 294, 13.5, '#ffffff', '#141026');
    a.rect(312, 280, 92, 28, '#fbbf24', 14, '#141026', 2);
    a.text(cCard.band === '11' ? '11세+' : `${cCard.band}세`, 358, 294, 13, '#141026', 'center', 900);

    // Speaker Replay Button (#burst-tts at x=582, y=278, w=56, h=52)
    a.rect(582, 278, 56, 52, '#0284c7', 16, '#fde047', 2.4);
    a.label('♪', 610, 304, 24, '#ffffff', '#141026');

    const titleLine =
      cCard.phase === 'win' ? `✓ 정답! ${cCard.badge} 발동!`
      : cCard.phase === 'hint' ? '정답 힌트가 켜졌어요! 반짝이는 정답을 눌러 보세요!'
      : `${cCard.reason} · 맞히면 ${cCard.badge}!`;
    a.counter(titleLine, 154, 334, 416, 16.5, '#fde047', 'left');

    // Question Display Panel (x: 68, y: 376, w: 584, h: 136)
    a.rect(68, 376, 584, 136, '#eff6ff', 24, '#0284c7', 3);
    const [line1, line2] = wrapTwoLines(cCard.q, 23);
    if (line2) {
      a.counter(line1, 360, 424, 544, 24, '#0f172a');
      a.counter(line2, 360, 468, 544, 24, '#0f172a');
    } else {
      a.counter(line1, 360, 444, 544, 25.5, '#0f172a');
    }

    // 3 Large Choice Buttons (#burst-0, #burst-1, #burst-2: x=76, y=532 + i*102, w=568, h=88)
    for (let i = 0; i < 3; i++) {
      const bx = 76, by = 532 + i * 102, bw = 568, bh = 88;
      const isCorrect = i === cCard.correctIndex;
      const isWrong = i === cCard.wrongIndex;
      const showHint = (cCard.phase === 'hint' || cCard.phase === 'win') && isCorrect;

      const fill =
        showHint ? '#dcfce7'
        : isWrong ? '#f1f5f9'
        : '#ffffff';
      const stroke =
        showHint ? '#10b981'
        : isWrong ? '#94a3b8'
        : '#1e293b';

      a.rect(bx + 3, by + 5, bw, bh, '#14102633', 22);
      a.rect(bx, by, bw, bh, fill, 22, stroke, showHint ? 4.5 : 3.2);

      const numFill = showHint ? '#10b981' : isWrong ? '#94a3b8' : '#3b82f6';
      a.ellipse(bx + 46, by + 44, 24, 24, numFill, '#141026', 2.6);
      a.label(showHint ? '✓' : String(i + 1), bx + 46, by + 45, 20, '#ffffff', '#141026');

      a.counter(cCard.options[i], bx + 92, by + 45, bw - 196, 25, isWrong ? '#94a3b8' : '#0f172a', 'left');
      if (showHint) {
        a.rect(bx + bw - 116, by + 24, 96, 40, '#10b981', 14, '#141026', 2.2);
        a.label('★ 정답!', bx + bw - 68, by + 44, 16, '#ffffff', '#141026');
      }
    }

    // Bottom Tip / Reward Preview Bar (y: 848..914)
    a.rect(68, 846, 584, 68, cCard.phase === 'hint' ? '#fef3c7' : '#0f172a', 20, cCard.phase === 'hint' ? '#f59e0b' : '#38bdf8', 2.5);
    const footerTxt = cCard.phase === 'hint' ? `★ 풀이: ${cCard.tip}` : `★ 보상: ${cCard.rewardText}`;
    a.counter(footerTxt, 360, 874, 548, 16, cCard.phase === 'hint' ? '#92400e' : '#7dd3fc');

    if (cCard.phase !== 'win') {
      const ratio = Math.max(0, Math.min(1, cCard.timerMs / cCard.maxTimerMs));
      a.rect(96, 900, 528, 7, '#1e293b', 3.5);
      a.rect(96, 900, Math.max(10, 528 * ratio), 7, cCard.phase === 'hint' ? '#10b981' : '#fbbf24', 3.5);
    }
    ctx.restore();
  }

  snapshot() {
    if (!this.card) return null;
    return {
      mode: this.card.mode,
      cat: this.card.cat,
      band: this.card.band,
      q: this.card.q,
      options: [...this.card.options],
      correctIndex: this.card.correctIndex,
      phase: this.card.phase,
      timerMs: Math.round(this.card.timerMs),
    };
  }
}
