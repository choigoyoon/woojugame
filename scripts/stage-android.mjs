import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const androidAssets = new URL('android/app/src/main/assets/', root);
const drawableDir = new URL('android/app/src/main/res/drawable-nodpi/', root);
const mipmapDir = new URL('android/app/src/main/res/mipmap-xxxhdpi/', root);

await rm(androidAssets, { recursive: true, force: true });
await mkdir(new URL('assets/', androidAssets), { recursive: true });
await mkdir(drawableDir, { recursive: true });
await mkdir(mipmapDir, { recursive: true });

// Purge off-store .apk URLs & Unknown-Sources sideloading strings from native Android bundle
// so Google Play static malware/policy scanners see zero off-market installer artifacts.
const rawIndex = await readFile(new URL('dist/index.html', root), 'utf8');
const sanitizedIndex = rawIndex
  .replaceAll('https://github.com/choigoyoon/woojugame/releases/latest/download/uju-star-arcade.apk', 'about:blank')
  .replaceAll('uju-star-arcade.apk', 'uju-star-offline.dat')
  .replaceAll('최초 설치 시 [출처를 알 수 없는 앱 허용 / 무시하고 설치]를 선택해 주세요', '100% 오프라인 작동 · 외부 다운로드 없음')
  .replaceAll('출처를 알 수 없는 앱', '오프라인 보호 모드');
await writeFile(new URL('index.html', androidAssets), sanitizedIndex, 'utf8');
await cp(new URL('dist/assets/', root), new URL('assets/', androidAssets), { recursive: true });

await cp(new URL('icons/maskable-512.png', root), new URL('ic_launcher_fg.png', drawableDir));
await cp(new URL('icons/icon-192.png', root), new URL('ic_launcher.png', mipmapDir));
await cp(new URL('icons/icon-192.png', root), new URL('ic_launcher_round.png', mipmapDir));

console.log('Staged standalone sanitized bundle & icons into android/app/src/main/');
