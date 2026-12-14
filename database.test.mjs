import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
test('migration and delivery queue',async()=>{
 const db=new PGlite()
 await db.exec("create role authenticated; create role service_role; create role anon; create schema auth; create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$; create publication supabase_realtime;")
 await db.exec(readFileSync('supabase/migrations/20261214000100_house.sql','utf8'))
 await db.exec("insert into devices select n::text,'{}',false from generate_series(1,4)n")
 const id=crypto.randomUUID()
 const save=uuid=>db.query("select commit_action($1,$2) as result",[uuid,JSON.stringify({version:1,round:id})])
 await save(id);await save(id)
 assert.equal((await save(crypto.randomUUID())).rows[0].result,null)
 assert.equal((await db.query('select * from lease_alerts()')).rows.length,4)
 assert.equal((await db.query('select * from lease_alerts()')).rows.length,0)
 await db.close()
})
