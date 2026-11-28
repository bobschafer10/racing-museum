import {createClient} from '@supabase/supabase-js';
import {extract} from './extract.mjs';
const env=process.env;
for(const key of ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','OPENAI_API_KEY','NIE_MODEL','NIE_JOB_ID','NIE_MAX_PAGES']) if(!env[key]) throw Error('Missing '+key);
const job=Number(env.NIE_JOB_ID), limit=Number(env.NIE_MAX_PAGES);
if(!Number.isSafeInteger(job)||job<1||!Number.isSafeInteger(limit)||limit<1||limit>1000) throw Error('Invalid job or page limit');
const db=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
async function rpc(name,args){const {data,error}=await db.rpc(name,args);if(error)throw Error(error.message);return data;}
let stopping=false;
process.on('SIGTERM',()=>{stopping=true;});
process.on('SIGINT',()=>{stopping=true;});
for(let i=0;i<limit&&!stopping;i++){
 const page=await rpc('nie_claim_page',{p_job:job});
 if(!page)break;
 if(page.skipped)continue;
 try{
  if(page.ocr_text.length>100000)throw Error('Oversized OCR requires review');
  const {output,usage}=await extract(page,{apiKey:env.OPENAI_API_KEY,model:env.NIE_MODEL});
  console.log(JSON.stringify({page:page.id,usage}));
  await rpc('nie_finish_page',{p_page:page.id,p_attempt:page.attempts,p_output:output});
 }catch(e){
  await rpc('nie_fail_page',{p_page:page.id,p_attempt:page.attempts,p_error:String(e.message).slice(0,500)});
  console.error('Page failed',page.id);
  break;
 }
}
