import {readFile,access} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../dist/',import.meta.url));
const port=Number(process.env.PORT||5187);
if(!Number.isInteger(port)||port<1||port>65535)throw Error('PORT must be between 1 and 65535');
try{await access(resolve(root,'index.html'));}
catch{console.error('Build missing. Run npm run build first.');process.exit(1);}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript',
  '.css':'text/css','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.txt':'text/plain; charset=utf-8','.md':'text/plain; charset=utf-8'};
const server=createServer(async(req,res)=>{
  if(!['GET','HEAD'].includes(req.method)){
    res.writeHead(405,{'Allow':'GET, HEAD'});res.end();return;
  }
  try{
    const url=new URL(req.url,'http://localhost');
    const relative=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
    const file=resolve(root,relative);
    if(!file.startsWith(resolve(root)+sep))throw Error('Outside build directory');
    const data=await readFile(file);
    res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream',
      'Content-Length':data.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(req.method==='HEAD'?undefined:data);
  }catch{res.writeHead(404);res.end();}
});
server.on('error',error=>{
  console.error(error.code==='EADDRINUSE'?'Port '+port+' is in use. Set PORT to another local port.':error.message);
  process.exitCode=1;
});
server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
