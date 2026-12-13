const http=require('http'),fs=require('fs'),path=require('path'),Module=require('module');const root=process.argv[2];
process.env.AUTH_SECRET=process.env.AUTH_SECRET||'devsecret';process.env.VERCEL_ENV='development';
// محاكاة Vercel Blob على القرص للاختبار المحلي
const BS='/tmp/blobstore';fs.mkdirSync(BS,{recursive:true});const fp=p=>path.join(BS,encodeURIComponent(p));
const fake={put:async(p,data,o)=>{if(o&&o.allowOverwrite===false&&fs.existsSync(fp(p)))throw new Error('exists');fs.writeFileSync(fp(p),Buffer.isBuffer(data)?data:String(data));fs.writeFileSync(fp(p)+'.ct',o&&o.contentType||'');return {pathname:p}},
get:async(p)=>{if(!fs.existsSync(fp(p)))return null;const b=fs.readFileSync(fp(p));return {statusCode:200,stream:new Response(b).body,blob:{contentType:fs.readFileSync(fp(p)+'.ct','utf8'),size:b.length}}},
list:async({prefix})=>({blobs:fs.readdirSync(BS).filter(f=>!f.endsWith('.ct')).map(decodeURIComponent).filter(p=>p.startsWith(prefix)).map(p=>({pathname:p,uploadedAt:fs.statSync(fp(p)).mtime})),hasMore:false})};
const ol=Module._load;Module._load=function(r,...a){if(r==='@vercel/blob')return fake;return ol.call(this,r,...a)};
process.on('uncaughtException',e=>console.error('ERR',e.message));process.on('unhandledRejection',e=>console.error('REJ',String(e)));
http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://x');if(u.pathname.startsWith('/api/')){const f=require(path.join(root,u.pathname+'.js'));req.query=Object.fromEntries(u.searchParams);res.status=c=>{res.statusCode=c;return res};res.json=o=>{res.setHeader('content-type','application/json');res.end(JSON.stringify(o))};res.send=b=>res.end(b);
const sc=res.setHeader.bind(res);res.setHeader=(k,v)=>sc(k,k.toLowerCase()==='set-cookie'?String(v).replace('; Secure',''):v);return await f(req,res)}
let p=path.join(root,'public',u.pathname=='/'?'index.html':u.pathname);if(!fs.existsSync(p)){res.statusCode=404;return res.end()}res.setHeader('content-type',p.endsWith('.json')?'application/json':'text/html; charset=utf-8');fs.createReadStream(p).pipe(res)}catch(e){console.error(e);try{res.statusCode=500;res.end('{}')}catch(_){}}}).listen(8766)
