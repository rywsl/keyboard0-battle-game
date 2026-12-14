import {build} from 'esbuild';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {takes} from './score.mjs';

const here=new URL('./',import.meta.url);
const files={};
for(const bank of ['A','B','C']){
  files[bank]={};
  for(const key of ['swing','cut','lift','finish','guard','armor','charge','pulse','arc']){
    files[bank][key]=await readFile(new URL('clips/'+bank+'-'+key+'.wav',here),'base64');
  }
}
const built=await build({
  entryPoints:[fileURLToPath(new URL('lab.js',here))],bundle:true,write:false,minify:true,
  format:'iife',target:'es2022',define:{BANKS:JSON.stringify(files),TAKES:JSON.stringify(takes)}
});
const html=await readFile(new URL('index.html',here),'utf8');
const dist=new URL('../../dist/',here);
await mkdir(dist,{recursive:true});
await writeFile(new URL('sfx.html',dist),html.replace('/* bundle */',()=>built.outputFiles[0].text));
console.log('Standalone audition: dist/sfx.html');
