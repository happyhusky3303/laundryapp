import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
test('migration and delivery queue',async()=>{
 const db=new PGlite()
 await db.exec("create role authenticated; create role service_role; create role anon; create schema auth; create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$; create publication supabase_realtime;")
 await db.exec(readFileSync('supabase/migrations/20261214000100_house.sql','utf8'))

 await db.exec("create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$; grant usage on schema auth to authenticated;")
 await db.exec(readFileSync('supabase/migrations/20261214000200_pair.sql','utf8'))
 await db.exec(readFileSync('supabase/migrations/20261215000100_round_queue.sql','utf8'))
 let previous=''
 for(let i=0;i<4;i++){
 const uid=crypto.randomUUID()
 const code=(await db.query('select issue_phone($1) as code',[i])).rows[0].code
 await db.query('insert into auth.users values($1)',[uid])
 await db.exec("set test.uid='"+uid+"'; set role authenticated")
 const visible=async()=> (await db.query('select * from house')).rows.length
 const pair=async c=>(await db.query('select pair_phone($1) as slot',[c])).rows[0].slot
 assert.equal(await visible(),0)
 assert.equal(await pair(previous),null)
 assert.equal(await pair(code),i)
 assert.equal(await visible(),1)
 previous=code
 await db.exec('reset role')
 await db.query("insert into devices values($1,'{}',false,$2)",[String(i),uid])
 }
 const id=crypto.randomUUID()
 const save=uuid=>db.query("select commit_action($1,$2) as result",[uuid,JSON.stringify({version:1,round:id})])
 await save(id);await save(id)
 assert.equal((await save(crypto.randomUUID())).rows[0].result,null)
 assert.equal((await db.query('select * from lease_alerts()')).rows.length,4)
 assert.equal((await db.query('select * from lease_alerts()')).rows.length,0)
 await db.query("select commit_action($1,$2)",[crypto.randomUUID(),JSON.stringify({version:2,round:''})])
 assert.equal((await db.query('select * from deliveries')).rows.length,0)
 await db.exec('select issue_phone(0)')
 assert.equal((await db.query('select * from devices')).rows.length,3)
 await db.close()
})
