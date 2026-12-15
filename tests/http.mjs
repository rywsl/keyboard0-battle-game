// Run against a built, running game. Override GAME_URL for another local port.
import {banks} from '../src/sound-bank.js';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';

const base=process.env.GAME_URL||'http://127.0.0.1:5187/';
const files=['index.html','game.js','style.css','sky.png','LICENSE.txt','three-license.txt','THIRD_PARTY.md','LICENSES/Kokoro-Apache-2.0.txt'];
files.push('score/pixabay.json',...banks.map(id=>'score/'+id+'.bank'));
for(const name of await readdir(new URL('../assets/opening/',import.meta.url)))files.push('opening/'+name);
for(const path of files){
  const response=await fetch(new URL(path,base));
  assert.equal(response.status,200,path);
  if(path==='sky.png')assert.equal(response.headers.get('content-type'),'image/png');
  if(path.endsWith('.webp'))assert.equal(response.headers.get('content-type'),'image/webp');
  if(path.endsWith('.mp4')){
    assert.equal(response.headers.get('content-type'),'video/mp4');
    assert.equal(response.headers.get('accept-ranges'),'bytes');
    const partial=await fetch(new URL(path,base),{headers:{Range:'bytes=4-7'}});
    assert.equal(partial.status,206);
    assert.equal(partial.headers.get('content-range'),'bytes 4-7/'+response.headers.get('content-length'));
    assert.equal(await partial.text(),'ftyp');
    const size=Number(response.headers.get('content-length'));
    assert.equal((await fetch(new URL(path,base),{headers:{Range:'bytes='+size+'-'}})).status,416);
  }
  const actual=Buffer.from(await response.arrayBuffer());
  if(path.endsWith('.bank'))assert.deepEqual(actual,await readFile(new URL('../assets/'+path,import.meta.url)));
  if(path==='LICENSE.txt')assert.deepEqual(actual,await readFile(new URL('../LICENSE',import.meta.url)));
  const expected=await readFile(new URL('../dist/'+path,import.meta.url));
  assert.ok(actual.equals(expected),path+' differs');
  assert.equal(response.headers.get('content-length'),String(expected.length));
}
const clips=await readdir(new URL('../dist/voice/',import.meta.url));
for(const file of clips.map(f=>'voice/'+f)){
  const response=await fetch(new URL(file,base),{method:'HEAD'});
  assert.equal(response.status,200,file);
  assert.equal(response.headers.get('content-type'),'audio/wav');
}
assert.equal((await fetch(new URL('missing-file',base))).status,404);
assert.equal((await fetch(base,{method:'POST'})).status,405);
console.log(JSON.stringify({files:files.length,voiceHeaders:clips.length,scoreBanks:banks.length,missing:404,unsupportedMethod:405}));
