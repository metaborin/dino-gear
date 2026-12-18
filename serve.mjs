import {createServer} from 'node:http';
import {createReadStream, statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname,resolve,sep} from 'node:path';
const root=fileURLToPath(new URL('./docs/',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4',
  '.webm':'video/webm','.mp3':'audio/mpeg'};
const port=Number(process.env.PORT||5173);
const server=createServer((req,res)=>{
  try {
    let url=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if (url==='/') {res.writeHead(302,{Location:'/dino-gear/'});res.end();return;}
    if (!url.startsWith('/dino-gear/')) throw Error();
    url=url.slice('/dino-gear/'.length)||'index.html';
    const path=resolve(root,url);
    if (!path.startsWith(resolve(root)+sep) || !mime[extname(path)]) throw Error();
    const {size}=statSync(path);
    const headers={'Content-Type':mime[extname(path)],'Accept-Ranges':'bytes','Cache-Control':'no-cache'};
    const part=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    const start=part?Number(part[1]):0, end=part?.[2]?Math.min(size-1,+part[2]):size-1;
    if (start>end) {res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return;}
    headers['Content-Length']=end-start+1;
    if (part) headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
    res.writeHead(part?206:200,headers);
    if (req.method==='HEAD') res.end();
    else createReadStream(path,{start,end}).pipe(res);
  } catch {res.writeHead(404);res.end();}
});
server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/dino-gear/'));
