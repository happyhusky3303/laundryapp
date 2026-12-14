export const people=['Grandma','Mom','Dad','Me']
export const floors=[2,3,3,4]
export type Action={kind:string,floor:number,n:number,id:string,round:string}
export function initial(demo=false){
 return {counts:demo?[3,7,6]:[0,0,0],limit:20,round:'',owner:-1,done:[] as number[],version:0,
 history:[] as {who:number,floor:number,n:number,id:string,kind:string}[]}
}
export type State=ReturnType<typeof initial>
export const total=(s:State)=>s.counts.reduce((a,b)=>a+b,0)
export function change(prev:State,a:Action,who:number){
 const s=structuredClone(prev)
 const {kind,id,floor,n}=a,i=floor-2
 function check(ok:boolean){if(!ok)throw Error('Basket changed. Check the latest counts and try again.')}
 check(Number.isInteger(who)&&who>=0&&who<4&&[2,3,4].includes(floor)&&Number.isInteger(n)&&typeof id==='string'&&id.length===36)
 if(kind==='add'){
  check([1,5,-1].includes(n)&&s.counts[i]+n>=0)
  s.counts[i]+=n
 }else if(kind==='undo'){
  const latest=s.history.find(h=>h.floor===floor&&['pickup','add','undo'].includes(h.kind))
  check(latest?.who===who&&latest.kind==='add'&&latest.id===a.round&&n===-latest.n&&s.counts[i]+n>=0)
  s.counts[i]+=n
 }else if(kind==='limit'){
  check(who===3&&n>=1&&n<=500)
  s.limit=n
 }else{
  check(!!s.round&&a.round===s.round)
  if(kind==='claim'){check(s.owner===-1);s.owner=who}
  else{
   check(s.owner===who)
   if(kind==='release')s.owner=-1
   else if(kind==='pickup'){
    check(!s.done.includes(floor)&&n>=0&&n<=s.counts[i])
    s.counts[i]-=n;s.done.push(floor)
   }else if(kind==='finish'){
    check(s.done.length===3);s.owner=-1;s.round=''
   }else check(false)
  }
 }
 if(s.owner===-1&&total(s)<s.limit)s.round=''
 if(!s.round){s.done=[];if(total(s)>=s.limit)s.round=id}
 s.history=[{who,floor,n,id,kind},...s.history].slice(0,12)
 s.version++
 return s
}
