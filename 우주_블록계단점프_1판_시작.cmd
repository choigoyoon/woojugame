@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "PLAYLOG_FILE=C:\Users\woojupapa\.gemini\antigravity\scratch\workspace\project-state\4-아동학습게임-playlogs.jsonl"
echo ======================================================================
echo  [4-아동학습게임] 우주 총괄 — 블록 계단 점프 1판 바로 시작 + 자동 기록기
echo  기록 저장 위치: %PLAYLOG_FILE%
echo  서버 준비 즉시 브라우저가 자동으로 열리며, 아래 Mobile 주소를 같은 와이파이
echo  휴대폰/태블릿 브라우저에 치면 기기에서도 똑같이 1판 기록이 저장됩니다!
echo  플레이가 끝나면 이 창을 닫으면 서버가 즉시 종료됩니다 (상시 백그라운드 없음).
echo ======================================================================
node scripts/serve.mjs --port 3000 --base /woojugame/ --playlog "%PLAYLOG_FILE%" --open "?play=stairs&who=%%EC%%9A%%B0%%EC%%A3%%BC"
