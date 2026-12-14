import {strikeClips} from '../src/strike-clips.js';
import {build} from 'esbuild';
import {mkdir,copyFile,cp} from 'node:fs/promises';

await mkdir('dist',{recursive:true});
await build({entryPoints:['src/main.js'],outfile:'dist/game.js',bundle:true,format:'iife',minify:true,target:'es2022',legalComments:'eof',
  banner:{js:'/*! Crystal Line | GPL-2.0-only | https://github.com/rywsl/keyboard0-battle-game */'}});
await copyFile('src/index.html','dist/index.html');
await copyFile('src/style.css','dist/style.css');
await copyFile('assets/sky.png','dist/sky.png');
await cp('assets/opening','dist/opening',{recursive:true});
await copyFile('LICENSE','dist/LICENSE.txt');
await copyFile('node_modules/three/LICENSE','dist/three-license.txt');
await copyFile('THIRD_PARTY.md','dist/THIRD_PARTY.md');
await cp('LICENSES','dist/LICENSES',{recursive:true});
await mkdir('dist/sfx',{recursive:true});
for(const id of strikeClips)await copyFile('tools/sfx/clips/'+id+'.wav','dist/sfx/'+id+'.wav');
await cp('assets/voice','dist/voice',{recursive:true});
console.log('Built dist/index.html');
if(process.argv.includes('--serve'))await import('./serve.mjs');
