import test from 'node:test'
import assert from 'node:assert/strict'
import boards from '../data/boards.json' with {type:'json'}
import {page} from '../src/page.mjs'
import {pledge, singlePage, spotlight} from '../src/round.mjs'
test('수업 주인공은 이름을 하드코딩하지 않고 실제 등장 조합으로 정한다',()=>{
 const b=structuredClone(boards[1])
 for (const p of b.pages) for(const x of p.items) if(x.id==='다산-정약용') x.name='학자'
 const f=spotlight(b)
 assert.deepEqual([f.name,f.oneCost,f.twoCost,f.free,f.protectedPair],['학자',4,1,'CE','CD'])
 assert.equal(spotlight(boards[0]).twoCost,0)
 assert.deepEqual(spotlight({...b,pages:b.pages.toReversed()}),f)
 assert.match(page([b],0),/학자 지키기/)
 assert.doesNotMatch(page([b],0),/정약용 지키기/)
})
test('정약용 약속의 기회비용이 한 장 4, 두 장 1, 묶으면 0이 된다',()=>{
 const b=boards[1],id='다산-정약용'
 assert.deepEqual(singlePage(b,id),{best:9,protectedBest:5,cost:4})
 const r=pledge(b,'CE',id)
 assert.equal(r.cost,1)
 assert.equal(r.example,'CD')
 assert.deepEqual(r.gain,[id])
 assert.deepEqual(new Set(r.loss),new Set(['김구','김대중']))
 const linked=pledge(b,'CD',id,new Map(Object.entries(b.aliases)))
 assert.equal(linked.cost,0)
 assert.equal(linked.kept,true)
 assert.equal(pledge(b,'CE','없는이름'),null)
})
test('수업 첫 행동과 봉인 이후 주차 비교를 구분한다',()=>{
 const intro=page(boards,0)
 assert.match(intro,/수업 5분/)
 assert.doesNotMatch(intro,/최적 기록|Gemini|Claude/)
 const sealed=page(boards,0,{removed:'ACDF',sealed:true,duo:false})
 assert.match(sealed,/14개 중 <b>5개를 놓칩니다/)
 assert.match(sealed,/2장 → 3장/)
})
test('두 표기 쌍의 네 가지 가정을 각각 판정하고 한 줄 근거를 남긴다',()=>{
 const state={removed:'ABDF',sealed:true,duo:false}
 for (const [i,n] of ['13/14','12/13','12/13','11/12'].entries()){
   const html=page(boards,1,state,i)
   assert.match(html,new RegExp('data-act="group-'+i+'"[^>]*aria-pressed="true"'))
   assert.ok(html.includes('CE '+n))
   assert.match(html,/id="reason-note"/)
 }
})
test('다른 주 비교에서 봉인한 CE와 교체 중인 CD를 구분해 둘 다 검산한다',()=>{
 const state={removed:'ABDF',sealed:true,duo:false}
 const html=page(boards,1,state,false,'CD')
 assert.match(html,/<h1>[^<]*CD/)
 assert.match(html,/봉인 CE · 7\/10/)
 assert.match(html,/교체 CD · 5\/10/)
 assert.match(html,/2026-12-20/)
})
