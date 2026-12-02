export const SCENARIOS = Object.freeze([
  { id: 'teacher', speech: '삐코가 등대 다리 설계도를 펼쳤어! 어떻게 조립할까?', situation: 'teacher', choices: ['listen', 'comic'], answer: 'listen', labels: ['설계도 보고 브릭 맞추기', '엉뚱한 블록 어지럽히기'] },
  { id: 'bell', speech: '구름 등대 경보 벨이 울렸어! 어디로 갈까?', situation: 'bell', choices: ['desk', 'run'], answer: 'desk', labels: ['등대 신호 레버 당기기', '위험한 난간 끝으로 뛰기'] },
  { id: 'rain', speech: '등대 다리에 비구름 폭풍이 몰아쳐! 무엇을 켤까?', situation: 'rain', choices: ['umbrella', 'fan'], answer: 'umbrella', labels: ['방수 돔 우산 펼치기', '비구름 프로펠러 틀기'] },
  { id: 'friend', speech: '코코가 구름 발판에서 미끄러졌어! 어떻게 할까?', situation: 'friend', choices: ['help', 'leave'], answer: 'help', labels: ['구명 링으로 코코 잡아주기', '혼자 먼저 건너가기'] },
  { id: 'pattern', speech: '등대 신호등이 민트·황금·민트 순서야! 다음 불빛은?', situation: 'pattern', choices: ['pat_gold', 'pat_pink'], answer: 'pat_gold', labels: ['규칙대로 황금 신호 켜기', '규칙 깨고 분홍 신호 켜기'] },
  { id: 'balance', speech: '화물 저울 왼쪽이 무거워 기울었어! 수평을 맞추려면?', situation: 'balance', choices: ['bal_right', 'bal_left'], answer: 'bal_right', labels: ['오른쪽 접시에 평형추 놓기', '기운 왼쪽에 짐 더 얹기'] },
  { id: 'circuit', speech: '등대 서치라이트 전선 가운데가 끊겼어! 불을 켜려면?', situation: 'circuit', choices: ['cir_link', 'cir_cut'], answer: 'cir_link', labels: ['전도 브릭으로 전선 잇기', '남은 전선마저 빼버리기'] },
  { id: 'wind', speech: '풍향계 깃발이 오른쪽으로 날려! 돌풍을 피할 통로는?', situation: 'wind', choices: ['wnd_shield', 'wnd_open'], answer: 'wnd_shield', labels: ['방풍벽 뒤 안전 다리로 이동', '강풍 부는 절벽 끝으로 이동'] },
]);
