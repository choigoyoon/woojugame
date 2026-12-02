import { cp, mkdir, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const androidAssets = new URL('android/app/src/main/assets/', root);
const drawableDir = new URL('android/app/src/main/res/drawable-nodpi/', root);
const mipmapDir = new URL('android/app/src/main/res/mipmap-xxxhdpi/', root);

await rm(androidAssets, { recursive: true, force: true });
await mkdir(new URL('assets/', androidAssets), { recursive: true });
await mkdir(drawableDir, { recursive: true });
await mkdir(mipmapDir, { recursive: true });

await cp(new URL('dist/index.html', root), new URL('index.html', androidAssets));
await cp(new URL('privacy.html', root), new URL('privacy.html', androidAssets));
await cp(new URL('dist/assets/', root), new URL('assets/', androidAssets), { recursive: true });

await cp(new URL('icons/maskable-512.png', root), new URL('ic_launcher_fg.png', drawableDir));
await cp(new URL('icons/icon-512.png', root), new URL('ic_launcher.png', mipmapDir));
await cp(new URL('icons/icon-512.png', root), new URL('ic_launcher_round.png', mipmapDir));

console.log('Staged standalone bundle & icons into android/app/src/main/');
