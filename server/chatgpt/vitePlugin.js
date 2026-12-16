import { generateVisualClue, validateVisualRequest } from './visualClue.js';
import { createGenerationJobs } from './generationJobs.js';
import { createConnection } from './connection.js';
import { CALLBACK, ConnectionError } from './protocol.js';
import { MAX_IMAGE_REQUEST_BYTES } from './wordImage.js';

const PREFIX='/api/chatgpt/';
export function isLocalRequest(req, port) {
  const origin=`http://${req.headers.host}`;
  return [`127.0.0.1:${port}`,`localhost:${port}`].includes(req.headers.host) && (!req.headers.origin || req.headers.origin===origin) && (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site']==='same-origin') && req.headers['x-language-trainer']==='1';
}
async function readBody(req, limit = 2*1024*1024) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new ConnectionError('invalid_request');
  let length=0; const chunks=[];
  for await (const chunk of req) { length+=chunk.length; if(length>limit) throw new ConnectionError('invalid_request',413); chunks.push(chunk); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new ConnectionError('invalid_request'); }
}
function reply(res, status, value) { if (res.destroyed || res.writableEnded) return; res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value)); }
export function chatgptLocalPlugin() {
  const connection=createConnection();
  const jobs=createGenerationJobs((prompt,model,profileId,signal,visualRequest) => visualRequest
    ? generateVisualClue(visualRequest,model,profileId,signal,{generateText:connection.generate})
    : connection.generate(prompt,model,profileId,signal));
  return { name:'language-trainer-chatgpt-local', apply:'serve', configureServer(server) {
    if (server.config.server.host !== '127.0.0.1' || !server.config.server.strictPort || server.config.server.https) throw Error('ChatGPT requires a loopback-only HTTP server with a fixed port.');
    const port=server.config.server.port || 5173;
    if(port!==5173) throw Error('Use port 5173 for the local ChatGPT connection.');
    server.middlewares.use(async (req,res,next)=>{
      const url=new URL(req.url,'http://127.0.0.1');
      if (url.pathname!==CALLBACK && !url.pathname.startsWith(PREFIX)) return next();
      if (url.pathname===CALLBACK) {
        if(req.method!=='GET'||req.headers.host!==`127.0.0.1:${port}`) return reply(res,403,{error:'invalid_request'});
        let success=false;try { await connection.complete(url.searchParams);success=true; } catch {}
        res.writeHead(success?200:400,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'"});
        return res.end(`<!doctype html><meta charset="utf-8"><title>Language Trainer</title><h1>${success?'Connected to ChatGPT':'ChatGPT connection not completed'}</h1><p>Return to Language Trainer and close this tab.</p>`);
      }
      if (!isLocalRequest(req,port)) return reply(res,403,{error:'invalid_request'});
      const action=url.pathname.slice(PREFIX.length);
      try {
        if(req.method==='GET' && action==='status') return reply(res,200,await connection.status());
        if(req.method==='GET' && action==='models') return reply(res,200,await connection.listModels());
        if(req.method!=='POST') return reply(res,405,{error:'invalid_request'});
        const body=await readBody(req, action==='extract-words' ? MAX_IMAGE_REQUEST_BYTES : undefined);
        if(action==='generation-start') return reply(res,200,jobs.start({...body,visualRequest:undefined}));
        if(action==='visual-generation-start') {
          const visualRequest = validateVisualRequest(body.request,body.id);
          return reply(res,200,jobs.start({id:body.id,model:body.model,profileId:body.profileId,visualRequest}));
        }
        if(action==='generation-status') return reply(res,200,jobs.status(body.id));
        if(action==='generation-cancel') return reply(res,200,jobs.cancel(body.id));
        if(action==='generation-ack') return reply(res,200,jobs.acknowledge(body.id));
        if(action==='connect') return reply(res,200,await connection.begin(`http://127.0.0.1:${port}`,body.profileId));
        if(action==='select') await connection.select(body.profileId);
        else if(action==='disconnect') await connection.disconnect();
        else if(action==='cancel') await connection.cancel();
        else if(action==='generate' || action==='ask-word') {
          const controller = new AbortController();
          const abort = () => controller.abort();
          res.once('close', abort);
          if (res.destroyed) abort();
          try {
            const result = action === 'ask-word'
              ? await connection.askWord(body.context, body.messages, body.profileId, controller.signal)
              : {text:await connection.generate(body.prompt,body.model,body.profileId,controller.signal)};
            return reply(res,200,result);
          }
          finally { res.removeListener('close', abort); }
        }
        else if(action==='extract-words') return reply(res,200,{text:await connection.extractWords(body.image,body.language,body.model,body.profileId)});
        else return reply(res,404,{error:'invalid_request'});
        return reply(res,200,await connection.status());
      } catch(error) { return reply(res,error instanceof ConnectionError?error.status:500,{error:error instanceof ConnectionError?error.code:'local_error'}); }
    });
  }};
}
