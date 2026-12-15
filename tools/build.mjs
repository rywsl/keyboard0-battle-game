import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {mkdir,copyFile,cp,readFile,readdir,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {gzipSync} from 'node:zlib';

const release=process.argv.includes('--release');
const out=release?'output/site':'dist';
const paths={};
const digest=data=>createHash('sha256').update(data).digest('hex').slice(0,24);

async function emit(name,data,version){
  const url=release?'static/'+(version??digest(data))+'/'+name:name;
  paths[name]=url;
  const file=out+'/'+url;
  await mkdir(dirname(file),{recursive:true});
  await writeFile(file,data);
  if(release&&/\.(css|js)$/.test(name))await writeFile(file+'.gz',gzipSync(data,{level:9}));
}

await emit('sky.webp',await readFile('assets/sky.webp'));
for(const dir of ['score','voice']){
  for(const file of (await readdir('assets/'+dir)).sort()){
    if(!file.endsWith(dir==='score'?'.bank':'.wav'))continue;
    const name=dir+'/'+file;
    await emit(name,await readFile('assets/'+name));
  }
}
const preview=(await readFile('assets/sky-preview.webp')).toString('base64');
const define={__SKY_PREVIEW__:JSON.stringify('data:image/webp;base64,'+preview)};
if(release)define.__GAME_ASSETS__=JSON.stringify(paths);
const {outputFiles}=await build({entryPoints:['src/main.js'],write:false,bundle:true,format:'iife',minify:true,target:'es2022',legalComments:'eof',
  define,
  banner:{js:'/*! Crystal Line | GPL-2.0-only | https://github.com/rywsl/keyboard0-battle-game */'}});
await emit('game.js',outputFiles[0].contents);
await emit('style.css',await readFile('src/style.css'));

// Keep the matching poster and native video on the same revision.
for(const file of await readdir('assets/opening')){
  if(!file.endsWith('.webp'))continue;
  const poster='opening/'+file,video=poster.replace(/\.webp$/,'.mp4');
  const still=await readFile('assets/'+poster),movie=await readFile('assets/'+video);
  const version=release?digest(digest(still)+digest(movie)):undefined;
  await emit(poster,still,version);
  await emit(video,movie,version);
}
await copyFile('LICENSE',out+'/LICENSE.txt');
await copyFile('node_modules/three/LICENSE',out+'/three-license.txt');
await copyFile('THIRD_PARTY.md',out+'/THIRD_PARTY.md');
await cp('LICENSES',out+'/LICENSES',{recursive:true});
await mkdir(out+'/score',{recursive:true});
await copyFile('tools/pixabay.json',out+'/score/pixabay.json');

const html=await readFile('src/index.html','utf8');
const page=html.replace(/\b(src|srcset|href)="([^"]+)"/g,(attr,key,name)=>
  paths[name]?key+'="'+paths[name]+'"':attr);
await writeFile(out+'/index.html',page);
if(release)await writeFile(out+'/index.html.gz',gzipSync(page,{level:9}));
console.log('Built '+out+'/index.html');
if(process.argv.includes('--serve'))await import('./serve.mjs');
