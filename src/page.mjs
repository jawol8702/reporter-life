import { initial, remaining, currentPlayer } from './play.mjs'
import { explain, solve, pledge, singlePage, spotlight, currentIndices } from './round.mjs'
export function safeText(x) {
  return String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
function inkIcon(key) {
  const paths={
    sound:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
    mute:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 5 2q-2 1-2 3 M12 17v.3',
    book:'M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-4-2-10 1v14',
    undo:'M9 5 3 11l6 6 M4 11h10q7 0 7 8',
    reset:'M4 10a8.5 8.5 0 1 1 1 7 M4 4v6h6',
    seal:'M5 16v-3q5-1 4-5c-3-8 9-8 6 0q-1 4 4 5v3z M4 20h16',
    close:'M6 6l12 12m0-12L6 18',down:'M6 9l6 6 6-6',
    share:'M12 15V3m-5 5 5-5 5 5 M4 12v9h16v-9',
    users:'M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M1 20q1-11 14 0 M16 4q7 4 0 8 M17 15q5 1 5 5'
  }
  return `<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`
}
function inkBtn(act,text,cls='',disabled=false) {
  return `<button type="button" class="${cls}" data-act="${safeText(act)}"${disabled?' disabled':''}>${text}</button>`
}
function archiveLink(b,item) {
  const path=item?'e/'+encodeURIComponent(item.slug):'q/'+encodeURIComponent(b.slug)
  return `<a href="https://www.genrank.com/ko-kr/${path}" rel="noopener noreferrer" target="_blank">${safeText(item?item.name:b.question)} ↗</a>`
}
export function panorama(){
  let seed=213
  function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
  let hills='',trees=''
  for(let j=0;j<5;j++){
    let ridge='',noise=0
    for(let i=0;i<=400;i++){
      noise=noise*.78+rnd()*7-3.5
      let x=i*3,y=113+j*27+24*Math.sin(x/62+j*3)+14*Math.sin(x/28+j*2)+noise+30*Math.cos(x/158+j)
      ridge+=`L${x} ${Math.round(y)}`
      if(j===3&&rnd()>.48)trees+=`<use href="#pine" transform="translate(${x} ${Math.round(y+4)}) scale(${(.12+rnd()*.55).toFixed(2)})"/>`
    }
    hills+=`<path fill="${['#9da791','#718e7f','#52766b','#35594f','#183c35'][j]}" d="M0 280${ridge}V280Z"/>`
    if(j===3)hills+=trees
  }
  return `<svg class="scene" aria-hidden="true" viewBox="0 0 1200 270" preserveAspectRatio="xMidYMid slice">
  <defs><path fill="#35594f" id="pine" d="M0 0v-32l-4 11h2l-6 9h4l-6 9h9v3h2v-3h9l-6-9h3l-5-9h2L0-32Z"/>
  <linearGradient id="haze"><stop stop-color="#102e2a"/><stop offset=".44" stop-color="#102e2a" stop-opacity=".85"/><stop offset=".79" stop-color="#102e2a" stop-opacity=".04"/><stop offset="1" stop-color="#102e2a" stop-opacity=".4"/></linearGradient>
  <linearGradient id="fall" x2="0" y2="1"><stop stop-color="#102e2a"/><stop offset=".26" stop-color="#102e2a" stop-opacity=".22"/><stop offset=".67" stop-color="#102e2a" stop-opacity="0"/><stop offset="1" stop-color="#102e2a"/></linearGradient></defs>
  <rect width="1200" height="270" fill="#a6ae94"/><circle cx="936" cy="95" r="57" fill="#ff8051"/>${hills}
  <path fill="#1a362f" d="M786 93q9-3 17 3 3-9 16-11-13 6-15 15-9-6-18-7m43-32q6-1 11 3 3-6 12-6-9 2-11 9-6-5-12-6M753 73q5-1 8 2 4-5 10-4-5 1-9 7-5-4-9-5"/>
  <rect width="1200" height="270" fill="url(#haze)"/><rect width="1200" height="270" fill="url(#fall)"/></svg>`
}
function puzzleCard(p,state,focus,aliases,labels) {
  const off=state.removed.includes(p.letter), fixed=state.sealed||state.removed.length===4
  const names=[...new Set(p.items.map(x=>aliases.get(x.id)??x.id))]
  return inkBtn(p.letter,`<span class="edge"><strong>${p.letter}</strong><small>${state.sealed?safeText(p.service):names.length+'개'}</small></span>
    <span class="words">${names.map(id=>`<span${id===focus?' class="point"':''}>${safeText(labels.get(id))}</span>`).join(' ')}</span>
    <span class="foot">${off?'제외됨':fixed?'보존':inkIcon('close')+'제외'}</span>`, `sheet${off?' off':''}${names.includes(focus)?' marked':''}`, off||fixed)
}
function grouping(b,merge){
  const mode=merge===true?3:Number(merge)||0
  const labels=new Map(b.pages.flatMap(p=>p.items.map(x=>[x.id,x.name])))
  const aliases=new Map()
  for(const [x,y] of Object.entries(b.aliases??{})){
    const names=[labels.get(x),labels.get(y)].join(' ')
    const bit=names.includes('김대중')?2:names.includes('김구')?1:0
    if(mode===3||(mode&bit)){
      aliases.set(x,y)
      for(const id of [x,y])labels.set(id,labels.get(id).replace(/[①②]/g,'').trim())
    }
  }
  const title=['원본 기준','김구만 묶기','김대중만 묶기','두 쌍 모두 묶기'][mode]
  return {mode,title,aliases,labels}
}
// 원본 주소(slug)를 이름의 기준으로 삼아 주간 기록을 비교한다.
function readWeek(board,services) {
  const x={...board,pages:board.pages.map(p=>({...p,items:p.items.map(a=>({...a,id:a.slug??a.id}))}))}
  const pair=services.map(s=>x.pages.find(p=>p.service===s)?.letter)
  const tally=solve(x), service=l=>x.pages.find(p=>p.letter===l).service
  const pairs=tally.pairs.map(k=>[...k].map(service).sort().join(' + ')).sort()
  return {
    week:board.week, total:tally.total, minPages:tally.minPages,
    best:`${pairs.slice(0,2).join(' / ')}${pairs.length>2?` 외 ${pairs.length-2}쌍`:''} (${tally.best}개)`,
    names:new Map(x.pages.flatMap(p=>p.items).map(a=>[a.id,a.name])),
    missing:pair.every(Boolean)?explain(x,pair).missing:null
  }
}
function weekNotes(boards,index,picked,trial) {
  const b=boards[index], week=i=>boards[i].week
  const others=currentIndices(boards).filter(i=>boards[i].slug===b.slug&&week(i)!==b.week).sort((x,y)=>week(x).localeCompare(week(y)))
  const near=[['이전 측정',others.filter(i=>week(i)<b.week).at(-1)],['다음 측정',others.find(i=>week(i)>b.week)]].filter(([,i])=>i!==undefined)
  if(!near.length)return ''
  const servicesOf=pair=>[...pair].map(l=>b.pages.find(p=>p.letter===l).service)
  const services=servicesOf(picked)
  const now=readWeek(b,services)
  const list=names=>names.length?names.map(safeText).join(', '):'없음'
  const shift=(x,y)=>x===y?`${safeText(x)} 그대로`:`${safeText(x)} → ${safeText(y)}`
  const only=(x,y)=>[...x.names].filter(([slug])=>!y.names.has(slug)).map(([,name])=>name)
  const cards=near.map(([label,i])=>{
    const other=readWeek(boards[i],services)
    const alternate=trial&&trial!==picked&&readWeek(boards[i],servicesOf(trial))
    const count=x=>x.missing?(x.total-x.missing.length)+'/'+x.total:'비교 불가'
    // 이전·다음 어느 쪽이든 변화는 오래된 주 → 최근 주 순서로 읽는다.
    const [from,to]=other.week<now.week?[other,now]:[now,other]
    return `<div class="week"><h4>${label} · ${safeText(other.week)}</h4>
    ${alternate?`<p><b>봉인 ${picked} · ${count(other)}　교체 ${trial} · ${count(alternate)}</b><br>교체 시 놓치는 이름 · ${alternate.missing?list(alternate.missing.map(slug=>alternate.names.get(slug))):'비교 불가'}</p>`:''}
    <p>${other.missing?`내 두 기록을 그대로 남기면 ${other.total}개 중 <b>${other.missing.length}개를 놓칩니다.</b> 이번 판에서는 ${now.total}개 중 ${now.missing.length}개를 놓쳤습니다.${other.missing.length?`<br>그 주에 놓치는 이름 · ${list(other.missing.map(slug=>other.names.get(slug)))}`:''}`:'그 주에는 내가 고른 두 AI의 기록이 모두 있지 않아 비교할 수 없습니다.'}</p>
    <dl><dt>변화 방향</dt><dd>${safeText(from.week)} → ${safeText(to.week)}</dd>
    <dt>빠진 이름</dt><dd>${list(only(from,to))}</dd>
    <dt>새로 나온 이름</dt><dd>${list(only(to,from))}</dd>
    <dt>최적 기록</dt><dd>${shift(from.best,to.best)}</dd>
    <dt>모두 남길 최소 장수</dt><dd>${shift(from.minPages+'장',to.minPages+'장')}</dd></dl>
    <p>${archiveLink(boards[i])}</p>${inkBtn('board-'+i,`${label} ${safeText(other.week)} 판 열기 →`,'accent')}</div>`
  }).join('')
  return `<details class="weeks"><summary>다른 주에도 이 두 장이 통할까요?</summary>
    <p>봉인 ${picked} · <b>${services.map(safeText).join(' + ')}</b>${trial&&trial!==picked?`<br>교체 ${trial} · <b>${servicesOf(trial).map(safeText).join(' + ')}</b>`:''}<br>원본 기준 · 같은 질문의 이름을 원본 주소별로 비교합니다.</p><div class="week-grid">${cards}</div></details>`
}
export function page(boards,index,state=initial(),merge=false,trial='',focus='',audio=false,status='',web=false,keep='',prediction='') {
  const b=boards[index],data=b.pages.flatMap(p=>p.items)
  const {mode,title,aliases,labels}=grouping(b,merge)
  const picked=remaining(state), pair=trial||picked, tally=solve(b,aliases), result=explain(b,pair,aliases)
  const sealed=state.sealed, left=picked.length, win=result.kept.length===tally.best
  const ids=Object.keys(result.sources), gone=result.missing
  const display=id=>safeText(labels.get(id))
  const candidate=!sealed&&!keep&&(b.aliases||b.revision?.startsWith('api-'))&&spotlight(b)
  const subject=candidate&&safeText(candidate.name)
  const provenance=b.method==='공개 기록'?'보관판':'API '+safeText(b.method)+(b.serviceCount===8?' · 8곳 중 6곳':'')
  const promise=keep&&pledge(b,pair,keep,aliases)
  const mission=promise?`<div class="mission"><b>${archiveLink(b,data.find(x=>x.id===keep))} · ${promise.kept?'지키는 중':'놓친 이름'}</b>
    ${sealed?`<p>${prediction!==''?'내 예상 '+safeText(prediction)+'개 · 원본에서 실제 '+pledge(b,pair,keep).cost+'개 차이<br>':''}${title}에서 이 이름을 지키면 최대 ${promise.best}개. 전체 최고와 ${promise.cost}개 차이입니다.</p>
    ${promise.kept&&result.kept.length===promise.best?'<strong>약속을 지키는 조합 중 가장 많이 남겼어요.</strong>':
      inkBtn('pair-'+promise.example,promise.example+'로 바꿔 보기','line')+
      '<p>얻는 이름 · '+(promise.gain.map(display).join(', ')||'없음')+'<br>잃는 이름 · '+(promise.loss.map(display).join(', ')||'없음')+'</p>'}
    ${inkBtn('balance','한 장과 두 장 비교하기','accent')}`:
    `<p>이 이름을 남기면서 최대한 많이 지켜 보세요.</p>`}</div>`:''
  const playing=`<div class="row"><span id="turn">${state.duo?currentPlayer(state)+'번 차례':'남은 기록'}</span><b>${left}장 <small>/ 목표 2장</small><span class="mobile-kept"> · ${result.kept.length}개</span></b></div>
    <div class="ticks">${[...'ABCDEF'].map(x=>`<i class="${picked.includes(x)?'in':''}">${x}</i>`).join('')}</div>
    <div class="controls">${inkBtn('undo',inkIcon('undo')+'취소','undo',left===6)}${inkBtn('seal',left===2?inkIcon('seal')+'이 두 장으로 확정':(left-2)+'장 더 빼세요','primary',left!==2)}</div>`
  let summary=''
  if(sealed){
    const swaps=Object.keys(tally.scores).filter(x=>[...x].filter(a=>pair.includes(a)).length===1).sort((a,b)=>tally.scores[b]-tally.scores[a])
    const differences=k=>{
      const changed=explain(b,k,aliases)
      const plus=changed.kept.filter(x=>gone.includes(x)), minus=changed.missing.filter(x=>!gone.includes(x))
      return inkBtn('pair-'+k,`<b>${k} · ${tally.scores[k]}개</b><span>${plus.length?'얻음 '+plus.map(display).join(', '):''} ${minus.length?'잃음 '+minus.map(display).join(', '):''}${plus.length+minus.length?'':'변화 없음'}</span>`,'swap')
    }
    summary=`<section class="analysis"><div class="row"><h2>${trial?'교체 미리보기':'봉인한 기록'} · ${pair}</h2>${trial?inkBtn('original',picked+' 복귀','line'):''}</div>

    <div class="experiment">${b.aliases?`<p>${title} · 같은 이름에 직함이 붙은 두 쌍을 각각 한 명으로 본다면?</p>
    ${Object.entries(b.aliases).map(([x,y])=>[y,x].map(id=>archiveLink(b,data.find(a=>a.id===id))).join(' + ')).join('　')}
    <h3>${pair} 두 장으로 네 가지 기준 비교</h3>
    <div class="group-options">${[0,1,2,3].map(n=>{
      const option=grouping(b,n), t=solve(b,option.aliases)
      return `<button type="button" data-act="group-${n}" class="${mode===n?'accent':'line'}" aria-pressed="${mode===n}"><b>${option.title}</b> ${pair} ${t.scores[pair]}/${t.total}개<br>최적 ${t.pairs.join(', ')} · ${t.best}/${t.total}개</button>`
    }).join('')}</div>`:''}
    <label for="reason-note">한 줄 근거 · ${b.aliases?'어떤 표기를 왜 묶거나 구분했나요?':'왜 이 두 기록을 남겼나요?'}</label>
    <textarea id="reason-note" rows="2" maxlength="300" required autocomplete="off" placeholder="원본을 읽고 판단 근거를 적으세요."></textarea>
    <p>개인정보는 적지 마세요. 근거는 서버로 전송되지 않으며 판을 바꾸면 지워집니다.</p>
    ${inkBtn('save-note','내 기록 저장','primary')}${inkBtn('print-card','판단 카드 인쇄','line')}</div>
    <p class="result-brief"><b>${pair} · ${result.kept.length}/${tally.total}개</b>　${gone.length?'사라진 이름과 등장 기록':'모든 이름을 남겼습니다.'}</p>
    ${gone.map(id=>`<span class="reason">${archiveLink(b,data.find(x=>x.id===id))} → ${result.sources[id].join('·')}</span>`).join('')}
    <h3>한 장만 바꾼다면?</h3>${!win&&tally.scores[swaps[0]]<=result.kept.length?'<p>한 장으로 늘릴 수 없어요. 두 장 모두 바꿔 보세요.</p>':''}
    ${swaps.slice(0,2).map(differences).join('')}
    <details><summary>나머지 교체와 15가지 조합</summary>${swaps.slice(2).map(differences).join('')}<div class="pairs">${Object.entries(tally.scores).sort().map(([k,n])=>inkBtn('pair-'+k,k+' · '+n,k===pair?'accent':'line')).join('')}</div></details>${weekNotes(boards,index,picked,trial)}</section>`
  }
  return `<header><div class="bar"><div class="brand"><i>記</i>마지막 두 장</div><nav>
  ${inkBtn('duo',inkIcon('users')+(state.duo?'둘이 하는 중':'둘이 하기'),state.duo?'on':'',sealed)}
  ${inkBtn('class',inkIcon('book')+'활동지')}
  ${inkBtn('sound',inkIcon(audio?'sound':'mute')+`<span class="sr">${audio?'소리 끄기':'소리 켜기'}</span>`)}
  ${inkBtn('help',inkIcon('help')+'<span class="sr">도움말</span>')}</nav></div></header>
  <main><div class="banner">${panorama()}<div class="intro">${inkBtn('library',`제 ${index+1}장　${safeText(b.title??b.categoryName)} ${inkIcon('down')}`,'select')}
  <h1>${sealed?(trial?`교체 미리보기 · ${pair}`:promise&&!promise.kept?'약속한 이름이 빠졌습니다':win?'최선의 두 장을 찾았습니다':'다른 조합이 있습니다'):keep?display(keep)+' 지키기':candidate?'두 장에 누구를 남길까?':'AI 답변 두 장 퍼즐'}</h1>
  <p>${sealed?(trial?`현재 ${pair} 두 장으로 ${tally.total}개 중 ${result.kept.length}개를 남깁니다. 원래 봉인한 ${picked}는 그대로입니다.`:promise&&!promise.kept?`${picked[0]}·${picked[1]} 대신 ${promise.example[0]}·${promise.example[1]} 두 장을 남겨 보세요. ‘${promise.example}로 바꿔 보기’를 누르면 ${display(keep)} 지키기에 도전할 수 있어요.`:`${picked[0]}·${picked[1]} 두 장을 봉인했습니다. ${b.aliases?'네 가지 기준을 비교하고 어떤 이름을 묶을지 근거를 한 줄로 적어 보세요.':'이 두 장을 남긴 이유를 한 줄로 적어 보세요.'}`):`여섯 AI 답변에서 네 장을 빼고, 두 장에 가장 많은 이름을 남겨 보세요.</p><p class="lesson"><b>중·고교 국어·사회 수업 5분</b> · 선택 2분 → 짝과 비교 1분 → 놓친 이름 토론 2분`}</p>
  <p class="origin">${archiveLink(b)}　<span>${safeText(b.week)} · ${provenance}</span></p></div></div>
  ${status?`<p class="feed" role="status">${safeText(status)}</p>`:''}
  ${candidate?`<div class="invitation">${inkBtn('challenge',subject+' 지키기 →','accent')}<span>한 사람을 꼭 지키면, 남길 수 있는 이름이 몇 개 줄어들까요?</span></div>`:''}
  <div class="desk"><section class="papers"><div class="row"><h2>여섯 AI의 기록</h2>${!sealed&&!candidate?inkBtn('pick',keep?'약속 바꾸기':'지킬 이름 선택','line'):''}${inkBtn('reset',inkIcon('reset')+(sealed?'다시 풀기':'처음부터'),'quiet')}</div>
  <div class="cards">${b.pages.map(p=>puzzleCard(p,trial?{...state,removed:[...'ABCDEF'].filter(x=>!trial.includes(x)).join('')}:state,focus,aliases,labels)).join('')}</div>
  <div class="source"><b>출처: GenRank.com</b>　${safeText(b.week)} 측정 · ${provenance}<br>${archiveLink(b)}
  ${inkBtn('sources','항목별 근거 ↗','quiet')}${web?`<p><a href="/q/${b.slug}/">같은 질문의 기록</a>　<a href="/c/${b.category}/">분야별 기록</a>${sealed?`　<a href="/review/${b.week}/${b.slug}/${b.revision}/">원본 해설</a>`:''}</p>`:''}</div></section>
  <aside><div class="row"><h2>${sealed?pair+' '+(win?'· 최적 조합':'· 비교 결과'):'뺀 기록 '+state.removed.length+' / 4장'}</h2><span class="goal">${promise&&!sealed?'약속 도전':'목표 '+tally.best+'개'}</span></div>
  ${sealed&&trial?'<p class="trial">교체 미리보기 · 봉인 '+picked+' 유지</p>':''}${sealed?`<div id="score"><b>${result.kept.length}</b>/${tally.total}</div>`:`<div class="count">현재 <b>${result.kept.length}개</b> 보존</div>`}
  ${mission}
  <div class="ledger">${ids.map((x,i)=>inkBtn('name-'+i,display(x),`${gone.includes(x)?'lost ':''}${x===focus||x===(aliases.get(keep)??keep)?'chosen':''}`)).join('')}</div>
  <p class="hint">${focus&&result.sources[focus]?`${display(focus)} · 기록 ${result.sources[focus].join(', ')}에 등장<br>측정 주 ${safeText(b.week)} · 원본 ${[...new Map(data.filter(x=>(aliases.get(x.id)??x.id)===focus).map(x=>[x.slug??x.id,x])).values()].map(x=>archiveLink(b,x)).join(' · ')}`:gone.length?`사라진 이름 ${gone.length}개 · 눌러서 기록 찾기`:'이름을 누르면 해당 기록이 보입니다.'}</p>
  ${sealed?`<div class="verdict"><b>최적 조합　${tally.pairs.join(', ')}</b><p>${tally.best===tally.total?'두 장으로 모두 남길 수 있습니다.':'모두 남기려면 최소 '+tally.minPages+'장이 필요합니다.'}</p>
  ${b.aliases?`<p>${mode===3?'동일인 가정 · 두 쌍을 각각 하나로 셉니다.':mode?title+' · 나머지 표기는 따로 셉니다.':'김구와 김대중의 ①·②를 각각 묶으면?'}</p>${inkBtn('merge',merge?'원본 기준으로 복귀':'같은 이름 묶어 보기','accent')}`:''}
  ${inkBtn('notes',b.aliases?'네 가지 기준 비교 · 내 근거 남기기':'내 근거 남기기','line')}
  ${boards.some(x=>x.slug===b.slug&&x.week!==b.week)?inkBtn('weeks','다른 주에도 이 두 장이 통할까?','line'):''}
  ${inkBtn('compare','한 장 바꿔 보기 ↓','line')}</div>
  ${boards[index+1]?.aliases?`<div class="mission"><p>일주일 뒤에는 정약용이 등장합니다. 한 사람을 꼭 지키면 몇 개를 놓칠까요?</p>${inkBtn('challenge','다음 도전 · 정약용 지키기 →','accent')}</div>`:''}
  <div class="controls">${inkBtn('share',inkIcon('share')+'공유','undo')}${inkBtn('next',index+1===boards.length?'첫 판으로':boards[index+1]?.aliases?'다음 판 자유롭게':'다음 판 →',boards[index+1]?.aliases?'line':'primary')}</div>`:playing}</aside>
  ${summary}</div>
  <footer><span>출처: GenRank.com · ${provenance}</span>${inkBtn('share',inkIcon('share')+'이 판 공유','quiet')}</footer></main>`
}
