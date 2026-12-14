import test from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
import {initial,change,total} from './supabase/functions/_shared/model.ts'
test('shared round',()=>{
 let s=initial()
 const act=(kind,floor,n,who=3)=>s=change(s,{kind,floor,n,id:crypto.randomUUID(),round:s.round},who)
 act('add',2,5,0);act('add',3,5,1)
 for(let i=0;i<4;i++)act('add',3,1,2)
 act('add',4,5);assert.equal(s.round,'')
 act('add',4,1);let round=s.round;assert.ok(round)
 act('claim',3,0,2);assert.throws(()=>act('claim',4,0))
 act('add',4,1);assert.equal(s.round,round)
 act('pickup',4,6,2);act('pickup',3,9,2);act('pickup',2,5,2)
 act('finish',3,0,2);assert.equal(total(s),1);assert.equal(s.round,'')
 assert.throws(()=>act('add',2,-1));assert.throws(()=>act('limit',2,1,0))
})
test('phone demo',async()=>{
 const browser=await chromium.launch(process.platform==='win32'?{channel:'msedge'}:{})
 try{
 const p=await browser.newPage({viewport:{width:375,height:812}})
 p.setDefaultTimeout(30000)
 const server=await (await import('vite')).createServer({server:{host:'127.0.0.1',port:5188}})
 await server.listen()
 browser.on('disconnected',()=>server.close())
 await p.goto(server.resolvedUrls.local[0])
 await p.waitForSelector('.bulk')
 await p.screenshot({path:'test-results/mobile.png'})
 await p.click('.bulk');await p.reload()
 await p.click('.round .primary')
 for(let i=0;i<3;i++)await p.locator('form button').first().click()
 await p.click('.round .primary')
 assert.equal(await p.innerText('.hero strong'),'0')
 await p.click('footer button:last-child');await p.selectOption('select','1')
 await p.click('[aria-label="+1"]')
 await p.click('footer button:last-child');await p.selectOption('select','2')
 assert.equal(await p.innerText('.row strong'),'1')
 }finally{await browser.close()}
})
