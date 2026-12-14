import {build} from 'esbuild';
import {writeFile} from 'node:fs/promises';
await build({entryPoints:['tests/render-fixture.js'],outfile:'dist/render-fixture.js',bundle:true,format:'iife',target:'es2022'});
await writeFile('dist/render-fixture.html','<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"><title>Crystal Line render studies</title><style>body{margin:0;background:#101923}canvas{display:block;width:100vw;height:100vh}</style></head><body><canvas></canvas><script src="render-fixture.js"></script></body></html>');
console.log('Render fixture built at /render-fixture.html');
