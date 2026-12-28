type Checkpoint = { at:string; elapsedMs:number; step:string; details?:unknown }
type RequestInfoRecord = { id:number; url:string; state:string; status?:number; bytes?:number; ms?:number; error?:string }
type DiagnosticState = { start:number; current:string; asset:string; last:string; checkpoints:Checkpoint[]; requests:RequestInfoRecord[]; mounts:number; clones:number; modelLoads:number; maxDelayMs:number }
const key='khoj-loading-diagnostics-v1'
export const diagnostic:DiagnosticState = {start:performance.now(),current:'Starting',asset:'',last:'',checkpoints:[],requests:[],mounts:0,clones:0,modelLoads:0,maxDelayMs:0}
let flushTimer:number|undefined
function persist(){try{localStorage.setItem(key,JSON.stringify({savedAt:new Date().toISOString(),url:location.href,...diagnostic}))}catch(e){console.warn('[KHOJ] Unable to persist diagnostics',e)}}
const diagnosticsEnabled=()=>{const p=new URLSearchParams(location.search);return p.get('diagnostics')==='1'||p.get('minimal-character')==='1'}
export function checkpoint(step:string, details?:unknown){
 if(!diagnosticsEnabled())return
 diagnostic.current=step;diagnostic.last=step
 const entry={at:new Date().toISOString(),elapsedMs:Math.round(performance.now()-diagnostic.start),step,details};diagnostic.checkpoints.push(entry)
 if(diagnostic.checkpoints.length>500)diagnostic.checkpoints.shift()
 console.info('[KHOJ]',entry);window.dispatchEvent(new Event('khoj-diagnostic'))
 if(flushTimer===undefined)flushTimer=window.setTimeout(()=>{flushTimer=undefined;persist()},400)
}
export function priorDiagnostics():string{try{return localStorage.getItem(key)||'No previous checkpoints saved.'}catch{return 'Browser storage unavailable.'}}
export function installRequestDiagnostics(){
 const params=new URLSearchParams(location.search)
 if(params.get('diagnostics')!=='1'&&params.get('minimal-character')!=='1')return
 const original=window.fetch.bind(window);let id=0
 window.fetch=async (...args:Parameters<typeof fetch>)=>{
  const input=args[0];const url=typeof input==='string'?input:input instanceof URL?input.href:input.url
  if(!url.includes('/assets/quaternius/'))return original(...args)
  const started=performance.now(),record:RequestInfoRecord={id:++id,url,state:'pending'};diagnostic.requests.push(record);diagnostic.asset=url.split('/').pop()||url;checkpoint('Request started',{url,id:record.id});window.setTimeout(()=>{if(record.state==='pending'||record.state==='response received')checkpoint('Request still pending after 30 seconds',{url,state:record.state})},30000)
  try{
   const response=await original(...args);record.status=response.status;record.ms=Math.round(performance.now()-started);record.state=response.ok?'response received':'failed';checkpoint('Response received',{url,status:response.status,contentLength:response.headers.get('content-length'),durationMs:record.ms})
   if(!response.ok){record.error=`HTTP ${response.status}`;checkpoint('Request failed',{url,status:response.status})}
   // Three FileLoader may consume a stream rather than arrayBuffer(); manager completion below records that distinction.
   const read=response.arrayBuffer.bind(response);response.arrayBuffer=async()=>{const data=await read();record.bytes=data.byteLength;record.state='buffer loaded';checkpoint('ArrayBuffer loaded',{url,bytes:data.byteLength,durationMs:Math.round(performance.now()-started)});return data}
   return response
  }catch(error){record.state='failed';record.error=String(error);checkpoint('Request failed',{url,error:String(error)});throw error}
 }
 window.addEventListener('error',e=>checkpoint('Uncaught error',{message:e.message,filename:e.filename,line:e.lineno}))
 window.addEventListener('unhandledrejection',e=>checkpoint('Unhandled promise rejection',{reason:String(e.reason)}))
 window.addEventListener('pagehide',persist)
}
