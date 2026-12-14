import {createClient} from 'npm:@supabase/supabase-js@2'
import push from 'npm:web-push@3.6.7'
import {change,total} from '../_shared/model.ts'
const env=(key:string)=>Deno.env.get(key)!
const db=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'))
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info'}
const reply=(data:unknown)=>Response.json(data,{headers})
const current=async()=> (await db.from('house').select('state').single().throwOnError()).data!.state
async function notify(sub:any,body:string,tag:string){
 await push.sendNotification(sub,JSON.stringify({tag,body}),{TTL:900,timeout:10000,vapidDetails:{
 subject:env('VAPID_SUBJECT'),publicKey:env('VAPID_PUBLIC_KEY'),privateKey:env('VAPID_PRIVATE_KEY')}})
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers})
 let stage='authorize'
 try{
 const token=req.headers.get('Authorization')?.replace(/^Bearer /,'')
 if(!token)return reply({error:'Sign in'})
 if(token===env('CRON_SECRET')){
 stage='lease_alerts'
 const {data}=await db.rpc('lease_alerts').throwOnError()
 const state=await current()
 await Promise.all(data.map(async({tag,sub,vi}:any)=>{
 if(state.round!==tag)return
 try{
 await notify(sub,vi?'Đủ đồ để giặt! '+total(state)+' món. Mở để gom đồ.':'Laundry ready! '+total(state)+' items. Tap to collect.',tag)
 await db.from('deliveries').delete().match({tag,endpoint:sub.endpoint}).throwOnError()
 }catch(e){
 if([404,410].includes((e as any).statusCode))await db.from('devices').delete().eq('endpoint',sub.endpoint)
 else console.error('Delivery failed', (e as any).statusCode)
 }
 }))
 return reply({ok:true})
 }
 const {data:{user}}=await db.auth.getUser(token)
 if(!user)return reply({error:'Pair this phone first'})
 const {data:phone}=await db.from('family_phones').select('member').eq('uid',user.id).maybeSingle().throwOnError()
 const who=phone?.member
 if(![0,1,2,3].includes(who))return reply({error:'Family access required'})
 const a=await req.json()
 if(a.kind==='subscribe'){
 stage='subscribe'
 const {sub,vi}=a
 const u=new URL(sub.endpoint)
 if(u.protocol!=='https:'||u.port||u.username||u.password||!['web.push.apple.com','fcm.googleapis.com'].includes(u.hostname))return reply({error:'Use Safari on iPhone or Chrome on Android'})
 await notify(sub,vi?'Thông báo đã bật':'Alerts enabled','test')
 await db.from('devices').upsert({endpoint:sub.endpoint,sub,vi,uid:user.id}).throwOnError()
 return reply({ok:true})
 }
 for(let attempt=0;attempt<5;attempt++){
 const state=await current()
 if(state.history.some((h:any)=>h.id===a.id))return reply(state)
 let next
 try{next=change(state,a,who)}catch{return reply({error:'Review the latest counts and retry.'})}
 stage='commit_action'
 const {data}=await db.rpc('commit_action',{req:a.id,next_state:next}).throwOnError()
 if(data)return reply(data)
 }
 return reply({error:'Busy, try again'})
 }catch(e){
 const err=e as {code?:string,statusCode?:number}
 console.error('Washday request failed',{stage,code:err.code,status:err.statusCode})
 return reply({error:'Chưa thể xác nhận thay đổi. Hãy tải lại và kiểm tra số món.'})
 }
})
