import {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {createClient} from '@supabase/supabase-js'
import {WashingMachine,Bell,Settings,Plus,Minus,X,Shirt,Footprints,Layers,History,Check} from 'lucide-react'
import {change,initial,total,floors,type State} from './supabase/functions/_shared/model.ts'
import '@fontsource-variable/nunito'
import './style.css'

const env=import.meta.env
const db=env.VITE_SUPABASE_URL?createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_KEY):null
const demo=!db&&(env.DEV||env.VITE_DEMO==='true')
const read=():State=>JSON.parse(localStorage.basket||'null')||initial(true)
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(console.error)
function App(){
 const [s,set]=useState<State>(demo?read():initial()),[me,person]=useState(demo?Number(localStorage.person??3):-1)
 const [vi,lang]=useState(localStorage.preferredLanguage!=='en'),[panel,open]=useState(''),[msg,say]=useState(''),[busy,lock]=useState(false),[online,status]=useState(navigator.onLine)
 const [checking,check]=useState(!!db)
 useEffect(()=>{
 if(!db)return
 const client=db
 run(async()=>{
 const {data}=await client.auth.getSession()
 if(data.session){
 const phone=await client.from('family_phones').select('member').maybeSingle().throwOnError()
 person(phone.data?.member??-1)
 }
 }).finally(()=>check(false))
 },[])
 const t=(en:string,vn:string)=>vi?vn:en
 const names=vi?['Bà','Mẹ','Bố','Ân']:['Grandma','Mom','Dad','Ân']
 const labels=[names[0],names[1]+' & '+names[2],names[3]]
 const floor=t('Floor','Tầng'),item=t('items','món'),home=floors[me],left=s.limit-total(s)
 useEffect(()=>{
 document.documentElement.lang=vi?'vi':'en';localStorage.preferredLanguage=vi?'vi':'en'
 },[vi])
 useEffect(()=>{
 const refresh=async()=>{
 status(navigator.onLine)
 if(!db){if(demo)set(read());return}
 if(me<0)return
 const {data,error}=await db.from('house').select('state').single()
 if(error){status(false);if(error.code==='PGRST116')person(-1);return}
 set(old=>data.state.version>=old.version?data.state:old)
 }
 const auth=db?.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')person(-1)})
 const ch=me>=0?db?.channel('family').on('postgres_changes',{event:'UPDATE',schema:'public',table:'house'},refresh).subscribe():null
 if(me>=0)refresh()
 const timer=me>=0&&db?setInterval(refresh,30000):undefined
 for(const ev of ['storage','online','offline','focus'])window.addEventListener(ev,refresh)
 return ()=>{clearInterval(timer);auth?.data.subscription.unsubscribe();if(ch&&db)db.removeChannel(ch)
 for(const ev of ['storage','online','offline','focus'])window.removeEventListener(ev,refresh)}
 },[me])
 async function run(fn:()=>Promise<void>){
 lock(true);say('')
 try{await fn()}catch(e){say(String(e instanceof Error?e.message:e))}finally{lock(false)}
 }
 async function invoke(body:unknown){
 const {data,error}=await db!.functions.invoke('laundry',{body:body as object})
 if(error||data?.error||!data){
 const reason=String(data?.error||'')
 if(/Pair|access|Sign in/.test(reason))throw Error(t('Check your phone pairing.','Vui lòng kiểm tra kết nối điện thoại với gia đình.'))
 if(/Safari/.test(reason))throw Error(t(reason,'Dùng Safari trên iPhone hoặc Chrome trên Android.'))
 if((body as {kind:string}).kind==='subscribe')throw Error(t('Could not enable alerts. Try again.','Không thể bật thông báo. Vui lòng thử lại.'))
 throw Error(t('Could not confirm the update. Refresh and check the count before retrying.','Chưa thể xác nhận thay đổi. Hãy tải lại và kiểm tra số món trước khi thử lại.'))
 }
 return data
 }
 function act(kind:string,f=home,n=0){
 const a={kind,floor:f,n,id:crypto.randomUUID(),round:kind==='undo'?last!.id:s.round}
 run(async()=>{
 let next:State
 if(db)next=await invoke(a)
 else{next=change(read(),a,me);localStorage.basket=JSON.stringify(next)}
 set(old=>next.version>=old.version?next:old);open('')
 })
 }
 const toggle=<button onClick={()=>lang(!vi)}>{vi?'English':'Tiếng Việt'}</button>
 const disabled=busy||!online
 if(!demo&&!db)return <main>Configure Supabase before deployment.</main>
 if(checking)return <main>Washday…</main>
 if(me<0)return <main><header><WashingMachine/><strong>Washday</strong>{toggle}</header>
 <h2>{t('Connect this phone','Kết nối điện thoại')}</h2>
 <p>{t('Enter your one-time family code. This phone will remember your basket.','Nhập mã gia đình một lần. Điện thoại sẽ ghi nhớ giỏ của bạn.')}</p>
 <form onSubmit={e=>{
 e.preventDefault()
 const code=String(new FormData(e.currentTarget).get('code')).replace(/[ -]/g,'')
 run(async()=>{
 const client=db!
 if(!(await client.auth.getSession()).data.session){
 const {error}=await client.auth.signInAnonymously()
 if(error)throw error
 }
 const {data,error}=await client.rpc('pair_phone',{code})
 if(error)throw error
 if(data===null)throw Error(t('Code invalid, expired or already used.','Mã sai, hết hạn hoặc đã sử dụng.'))
 person(data)
 })
 }}>
 <input required autoComplete="off" autoCapitalize="none" name="code" pattern="[0-9a-fA-F]{12}" placeholder={t('12-character code','Mã 12 ký tự')}/>
 <button disabled={busy} className="primary">{t('Connect','Kết nối')}</button></form><p role="status">{msg}</p></main>
 const actions:Record<string,string>={claim:t('Volunteered','Nhận gom đồ'),release:t('Released','Nhường lượt'),limit:t('Load size','Mức giặt'),finish:t('Finished','Hoàn thành'),pickup:t('Collected','Đã gom')}
 const last=s.history.find(h=>h.floor===home&&['pickup','add','undo'].includes(h.kind))
 actions.undo=t('Undone','Đã hoàn tác')
 const titles:Record<string,string>={alerts:t('Notifications','Thông báo'),settings:t('Settings','Cài đặt'),history:t('Recent activity','Gần đây')}
 const notice=<p role="status">{msg}</p>
 return <main>
 <header><WashingMachine size={32} color="#255ae6"/><strong>Washday</strong>
 {([['alerts',Bell],['settings',Settings]] as const).map(([key,Icon])=><button key={key} aria-label={titles[key]} onClick={()=>{say('');open(key)}}><Icon/></button>)}</header>
 {!online&&<p>{t('Disconnected. Reconnect to edit.','Mất kết nối. Hãy kết nối lại.')}</p>}
 <section className="hero">
 <b>{t('Family laundry','Đồ giặt cả nhà')}</b>
 <div aria-live="polite"><strong>{total(s)}</strong> / {s.limit} {item}</div>
 <progress value={Math.min(total(s),s.limit)} max={s.limit}/>
 <b>{left>0?t(left+' more for a full load','Còn thiếu '+left+' món'):t('Ready to wash!','Đủ đồ để giặt!')}</b>
 <img src="/basket.svg" alt=""/></section>
 {s.round&&<section className="round">
 {s.owner<0?<button disabled={disabled} className="primary" onClick={()=>act('claim')}>{t("I'll collect",'Để tôi gom đồ')}</button>:<b>{names[s.owner]} {t('is collecting','đang gom đồ')}</b>}
 {s.owner===me&&<>
 {[4,3,2].map(f=><form key={s.round+f} onSubmit={e=>{e.preventDefault();act('pickup',f,Number(new FormData(e.currentTarget).get('qty')))}}>{floor} {f}
 {s.done.includes(f)?<Check/>:<><input aria-label={floor+' '+f} required name="qty" type="number" min="0" max={s.counts[f-2]} defaultValue={s.counts[f-2]}/><button disabled={disabled}>{t('Picked up','Đã gom')}</button></>}</form>)}
 {s.done.length===3&&<button className="primary" disabled={disabled} onClick={()=>act('finish')}>{t('Finish','Hoàn tất')}</button>}
 <button disabled={disabled} onClick={()=>act('release')}>{t('Let someone else collect','Nhường người khác')}</button></>}
 </section>}
 <h2>{t('Your basket','Giỏ của bạn')}</h2>
 {[home,...[4,3,2].filter(f=>f!==home)].map((f,index)=>{
 const count=s.counts[f-2],Icon=[Footprints,Layers,Shirt][f-2]
 return <div key={f}>{index===1&&<h2>{t('Other floors','Các tầng khác')}</h2>}
 <section className={'row f'+f}><span><Icon size={28}/></span><div><b>{floor} {f}</b><small>{labels[f-2]}{f===home?' · '+t('You','Bạn'):''}</small></div>
 {index===0?<><button aria-label="-1" disabled={disabled||!count} onClick={()=>act('add',f,-1)}><Minus/></button><strong>{count}</strong><button aria-label="+1" className="primary" disabled={disabled} onClick={()=>act('add',f,1)}><Plus/></button>
 <button className="bulk" disabled={disabled} onClick={()=>act('add',f,5)}>+5 {item}</button>
 {last?.who===me&&last.kind==='add'&&<button disabled={disabled} onClick={()=>act('undo',home,-last.n)}>{t('Undo','Hoàn tác')} {last.n>0?'+':''}{last.n}</button>}</>:<b>{count} {item}</b>}</section></div>
 })}
 <footer><button onClick={()=>open('history')}><History size={18}/>{titles.history}</button>{demo&&<button onClick={()=>open('settings')}>{t('Local demo','Bản thử')}</button>}</footer>
 {!panel&&busy&&<div className="feedback" role="status">{t('Saving…','Đang lưu…')}</div>}
 {!panel&&msg&&<div className="feedback" role="alert">{msg}<button onClick={()=>location.reload()}>{t('Refresh','Tải lại')}</button><button aria-label={t('Dismiss','Đóng')} onClick={()=>say('')}><X/></button></div>}
 {panel&&<dialog ref={d=>{if(d&&!d.open)d.showModal()}} onCancel={()=>open('')}>
 <header><strong>{titles[panel]}</strong><button aria-label="Close" onClick={()=>open('')}><X/></button></header>
 {panel==='settings'&&<>{toggle}
 {demo?<><p>{t('Demo on this browser only. Switch family member','Bản thử trên máy này. Chọn thành viên')}</p>
 <select value={me} onChange={e=>{localStorage.person=e.target.value;person(+e.target.value);open('')}}>{names.map((name,i)=><option key={i} value={i}>{name} · {floor} {floors[i]}</option>)}</select></>:<p>{t('Connected','Đã kết nối')} · {names[me]}</p>}
 {me===3&&<form onSubmit={e=>{e.preventDefault();act('limit',home,Number(new FormData(e.currentTarget).get('limit')))}}>{actions.limit}<input required type="number" min="1" max="500" name="limit" defaultValue={s.limit}/><button disabled={disabled}>{t('Save','Lưu')}</button></form>}</>}
 {panel==='history'&&(s.history.length?s.history.map(h=><p key={h.id}>{names[h.who]} · {floor} {h.floor} · {actions[h.kind]} {['add','pickup','limit'].includes(h.kind)?(h.kind==='add'&&h.n>0?'+':'')+h.n:''}</p>):<p>{t('No changes yet','Chưa có thay đổi')}</p>)}
 {panel==='alerts'&&(demo?<p>{t('Phone alerts require the shared deployment. This demo stores data on this device only.','Bản thử chỉ lưu trên máy này. Cần kết nối máy chủ để nhận thông báo.')}</p>:<>
 <p>{t('On iPhone, open from the Home Screen. If blocked, allow notifications in phone settings.','Trên iPhone, mở từ màn hình chính và cho phép thông báo trong cài đặt.')}</p>
 <button className="primary" disabled={busy} onClick={()=>run(async()=>{
 if(!('Notification'in window)||await Notification.requestPermission()!=='granted')throw Error(t('Notifications unavailable','Không thể bật thông báo'))
 const reg=await navigator.serviceWorker.ready
 const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:env.VITE_VAPID_PUBLIC_KEY})
 await invoke({kind:'subscribe',sub,vi});say(t('Test queued','Đã yêu cầu gửi thử'))
 })}>{t('Enable and test','Bật và gửi thử')}</button></>)}
 {msg&&notice}</dialog>}
 </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
