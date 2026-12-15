// Set GAME_URL and pass --release to verify a deployed build against output/site.
import {banks} from '../src/sound-bank.js';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';

const base=process.env.GAME_URL||'http://127.0.0.1:5187/';
const release=process.argv.includes('--release');
const root=new URL(release?'../output/site/':'../dist/',import.meta.url);
const paths=new Map();
if(release){
  const page=await fetch(base);
  assert.equal(page.status,200);
  assert.equal(page.headers.get('cache-control'),'no-cache');
  const etag=page.headers.get('etag');
  assert.ok(etag);
  const html=await page.text();
  assert.equal(html,await readFile(new URL('index.html',root),'utf8'));
  assert.equal((await fetch(base,{headers:{'If-None-Match':etag}})).status,304);
  const collect=text=>{
    for(const [url,name] of text.matchAll(/static\/[0-9a-f]{24}\/([\w./-]+)/g)){
      if(paths.has(name))assert.equal(paths.get(name),url,name);
      paths.set(name,url);
      if(name.endsWith('.webp'))paths.set(name.replace(/\.webp$/,'.mp4'),url.replace(/\.webp$/,'.mp4'));
    }
  };
  collect(html);
  assert.ok(paths.has('game.js'));
  collect(await readFile(new URL(paths.get('game.js'),root),'utf8'));
}
function checkCache(path,response){
  if(!release||!/\.(js|css|png|mp4|webp|bank|wav)$/.test(path))return;
  assert.ok(paths.has(path),'missing versioned path: '+path);
  assert.equal(response.headers.get('cache-control'),'public, max-age=31536000, immutable',path);
}
const files=['index.html','game.js','style.css','sky.png','LICENSE.txt','three-license.txt','THIRD_PARTY.md','LICENSES/Kokoro-Apache-2.0.txt'];
files.push('score/pixabay.json',...banks.map(id=>'score/'+id+'.bank'));
for(const name of await readdir(new URL('../assets/opening/',import.meta.url)))files.push('opening/'+name);
for(const path of files){
  const url=new URL(paths.get(path)??path,base);
  const response=await fetch(url);
  assert.equal(response.status,200,path);
  checkCache(path,response);
  if(path==='sky.png')assert.equal(response.headers.get('content-type'),'image/png');
  if(path.endsWith('.webp'))assert.equal(response.headers.get('content-type'),'image/webp');
  if(path.endsWith('.mp4')){
    assert.equal(response.headers.get('content-type'),'video/mp4');
    assert.equal(response.headers.get('accept-ranges'),'bytes');
    const partial=await fetch(url,{headers:{Range:'bytes=4-7'}});
    assert.equal(partial.status,206);
    checkCache(path,partial);
    assert.equal(partial.headers.get('content-range'),'bytes 4-7/'+response.headers.get('content-length'));
    assert.equal(await partial.text(),'ftyp');
    const size=Number(response.headers.get('content-length'));
    assert.equal((await fetch(url,{headers:{Range:'bytes='+size+'-'}})).status,416);
  }
  const actual=Buffer.from(await response.arrayBuffer());
  if(path.endsWith('.bank'))assert.deepEqual(actual,await readFile(new URL('../assets/'+path,import.meta.url)));
  if(path==='LICENSE.txt')assert.deepEqual(actual,await readFile(new URL('../LICENSE',import.meta.url)));
  const expected=await readFile(new URL(paths.get(path)??path,root));
  assert.ok(actual.equals(expected),path+' differs');
  if(!response.headers.has('content-encoding'))assert.equal(response.headers.get('content-length'),String(expected.length));
}
const clips=await readdir(new URL('../assets/voice/',import.meta.url));
for(const file of clips.map(f=>'voice/'+f)){
  const response=await fetch(new URL(paths.get(file)??file,base),{method:'HEAD'});
  assert.equal(response.status,200,file);
  checkCache(file,response);
  assert.equal(response.headers.get('content-type'),'audio/wav');
}
assert.equal((await fetch(new URL('missing-file',base))).status,404);
assert.equal((await fetch(base,{method:'POST'})).status,405);
console.log(JSON.stringify({files:files.length,voiceHeaders:clips.length,scoreBanks:banks.length,missing:404,unsupportedMethod:405}));
