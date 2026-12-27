// Send fixed categories only. No full URL, query or visitor ID.
let reportAction=()=>{}
const preview=document.body?.dataset.preview==='true'
const invite=/^#join-([0-9a-f]{32})$/.exec(location.hash||'')?.[1]
const shared=!!invite||location.hash==='#shared'
const presence=document.querySelector('#presence')
const note=document.querySelector('#presence-note')
if(note&&!preview&&(navigator.doNotTrack==='1'||navigator.globalPrivacyControl))note.textContent='Counting off · browser privacy setting'
let refreshLive=()=>{}
if (!preview && navigator.doNotTrack !== '1' && !navigator.globalPrivacyControl && !navigator.webdriver) {
  function count(first) {
    let source = 'Direct or unknown'
    if (/^https?:/.test(document.referrer||'')) {
      const host = new URL(document.referrer).hostname.toLowerCase()
      source = /^(www\.)?opennut\.(org|ai)$/.test(host) || host === location.hostname ? 'Internal'
        : /(^|\.)github\.com$/.test(host) ? 'GitHub'
        : /(^|\.)(google|bing|duckduckgo|yahoo|baidu)\./.test(host) ? 'Search'
        : /(^|\.)(x|linkedin|instagram|facebook|reddit|t|twitter)\.(com|co)$/.test(host) ? 'Social'
        : 'Other website'
    }
    send([location.pathname,shared?'Shared link':source,first])
  }
  function send(payload) {
    return fetch('/api/count', {method:'POST', credentials:'omit', referrerPolicy:'origin',
      keepalive:true, headers:{'X-OpenNut-Consent':'aggregate-v2'}, body:JSON.stringify(payload)}).catch(() => null)
  }
  const toggle = document.querySelector('#consent')
  const choice=toggle.closest('p')
  const decline=document.querySelector('#decline')
  const label=document.querySelector('#consent-info')
  const key = 'opennut-counts-v5'
  reportAction=name=>{
    if(name&&sessionStorage.getItem(key)==='yes')send(['action',name])
  }
  document.addEventListener('click',event=>{
    if(!event.isTrusted)return
    const a=event.target.closest('a[href]')
    if(!a)return
    const url=new URL(a.href)
    if(url.hostname==='github.com')return reportAction('Visit GitHub')
    if(url.origin!==location.origin)return
    if(url.pathname.startsWith('/data/')&&/\.(csv|json|html)$/.test(url.pathname))return reportAction('Download data')
    reportAction({'/pilot/':'Open pilot','/share/':'Open community','/roles/':'Open roles','/uae/':'Open UAE brief','/dashboard/':'Open dashboard'}[url.pathname])
  },true)
  let sent = false
  const onlineKey='opennut-presence-v1',pulseKey=onlineKey+'-slot'
  const sharing=()=>sessionStorage.getItem(onlineKey)==='yes'||(!sessionStorage.getItem(onlineKey)&&sessionStorage.getItem(key)==='yes')
  function describe(){
    if(!presence)return
    presence.hidden=false
    presence.textContent=sharing()?'Hide me':'Show me online'
    presence.setAttribute('aria-pressed',String(sharing()))
    note.textContent=sharing()?'Connecting…':'You’re hidden'
  }
  async function pulse(){
    if(!sharing()||document.visibilityState!=='visible'||document.prerendering)return
    const slot=String(Math.floor(Date.now()/15000))
    if(sessionStorage.getItem(pulseKey)===slot){
      if(note&&note.textContent==='Connecting…')note.textContent='Sharing online status'
      return
    }
    sessionStorage.setItem(pulseKey,slot)
    const response=await send(['online'])
    if(!sharing()||sessionStorage.getItem(pulseKey)!==slot)return
    if(!response?.ok){
      if(note)note.textContent='Signal failed · retrying'
      return
    }
    if(note)note.textContent='You’re included'
    refreshLive()
  }
  function refresh(first=false) {
    const allowed = sessionStorage.getItem(key) === 'yes'
    toggle.textContent = allowed ? 'Stop sharing counts' : 'Allow counts'
    if(decline){
      const undecided=!sessionStorage.getItem(key)
      choice.classList.toggle('consent-banner',undecided)
      decline.hidden=label.hidden=!undecided
    }
    if (allowed && !sent && !document.prerendering) {
      sent = true
      count(first===true)
    }
  }
  try {
    // Preserve the previous choice for presence only. Never extend consent to new actions.
    if(!sessionStorage.getItem(key)){
      const prior=sessionStorage.getItem('opennut-counts-v4')
      if(prior==='no')sessionStorage.setItem(key,'no')
      if(prior==='yes'&&!sessionStorage.getItem(onlineKey))sessionStorage.setItem(onlineKey,'yes')
    }
    const timer=document.querySelector('#timer')
    if(timer){
      const elapsed=key+'-seconds'
      let last=0
      const measure=()=>{
        const allowed=sessionStorage.getItem(key)==='yes'
        const now=performance.now()
        const seconds=allowed&&last?Math.min(60,Math.floor((now-last)/1000)):0
        last=allowed&&document.visibilityState==='visible'?now:0
        timer.hidden=!allowed
        if(!allowed){sessionStorage.removeItem(elapsed);return}
        const total=Number(sessionStorage.getItem(elapsed)||0)+seconds
        sessionStorage.setItem(elapsed,String(total))
        timer.textContent='Visible in this tab · '+Math.floor(total/60)+'m '+total%60+'s'
        if(seconds)send(['duration',seconds])
      }
      setInterval(measure,30000)
      document.addEventListener('visibilitychange',measure)
      window.addEventListener('pagehide',()=>{measure();last=0})
      window.addEventListener('pageshow',measure)
      toggle.addEventListener('click',()=>queueMicrotask(measure))
      measure()
    }
    refresh()
    pulse()
    describe()
    setInterval(pulse,2500)
    presence?.addEventListener('click',()=>{
      const enable=!sharing()
      sessionStorage.setItem(onlineKey,enable?'yes':'no')
      if(enable&&!sessionStorage.getItem(key)){
        sessionStorage.setItem(key,'no')
        refresh()
      }
      describe()
      pulse()
    })
    document.addEventListener('visibilitychange',pulse)
    toggle.closest('p').hidden = false
    decline?.addEventListener('click',()=>{sessionStorage.setItem(key,'no');sessionStorage.setItem(onlineKey,'no');describe();refresh()})
    toggle.addEventListener('click', () => {
      if (sessionStorage.getItem(key) === 'yes') { sessionStorage.setItem(key,'no'); sessionStorage.setItem(onlineKey,'no') }
      else {sessionStorage.setItem(key,'yes');sessionStorage.setItem(onlineKey,'yes')}
      describe()
      refresh(true)
      pulse()
    })
    document.addEventListener('prerenderingchange',refresh)
    window.addEventListener('pageshow',refresh)
  } catch { if(note)note.textContent='Counting off · storage unavailable' }
}

// Reading public numbers is independent of sharing counts.
const panel = document.querySelector('#audience')
if (panel) {
  const status = document.querySelector('#live-status')
  const live = document.querySelector('dl[data-live]')
  let busy=false
  const invalidate=()=>{
    panel.removeAttribute('data-online')
    for(const id of ['period','localtime'])document.getElementById(id).textContent=''
    for(const field of document.querySelectorAll('[data-count],[data-public]'))field.textContent='—'
    if(live)live.hidden=true
    if(status)status.textContent='Live counts unavailable. See the saved report below.'
  }
  async function update(){
    if(busy||document.visibilityState!=='visible')return
    busy=true
    try {
      const response=await fetch('/api/live',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)})
      if(!response.ok)throw Error()
      const data=await response.json()
      const stamp=new Date(data.asOf).toISOString().slice(0,19).replace('T',' ')
      for(const field of document.querySelectorAll('[data-count]')){
        const value=field.dataset.count.split('.').reduce((obj,k)=>obj[k],data)
        if(!Number.isSafeInteger(value)||value<0)throw Error()
        field.textContent=value.toLocaleString('en')
      }
      for(const field of document.querySelectorAll('[data-public]')){
        const value=data.activity?.[field.dataset.public]
        field.textContent=Number.isSafeInteger(value)?value.toLocaleString('en'):'—'
      }
      if(document.querySelector('#progress'))queueMicrotask(()=>drawProgress(data))
      const period=document.querySelector('#period')
      if(period&&Number.isSafeInteger(data.week))period.textContent=data.week+' visits since Monday · '+data.month+' this month (UTC)'+(data.partialPeriods?' · Preview, archive gaps possible':'')
      document.querySelector('#localtime').textContent='Updated '+new Date(data.asOf).toLocaleString(undefined,{timeZoneName:'short'})+' · Your local time'
      panel.classList.toggle('large-online',data.activeTabs>=100)
      panel.dataset.online='true'
      if(live)live.hidden=false
      if(status)status.textContent='Updated '+stamp+' UTC · Refreshes every 5 seconds'
    }catch{invalidate()}finally{busy=false}
  }
  refreshLive=update
  update()
  setInterval(update,5000)
  document.addEventListener('visibilitychange',update)
  const menus=[...document.querySelectorAll('.reach details')]
  const closeOthers=except=>{for(const menu of menus)if(menu!==except)menu.open=false}
  for(const menu of menus){
    menu.addEventListener('toggle',()=>{if(menu.open)closeOthers(menu)})
    menu.addEventListener('focusout',e=>{if(e.relatedTarget&&!menu.contains(e.relatedTarget))menu.open=false})
  }
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return
    const opened=menus.find(menu=>menu.open)
    if(opened){opened.open=false;opened.querySelector('summary').focus()}
  })
  document.addEventListener('click',event=>{
    closeOthers(event.target.closest('.reach details'))
    if(event.target.closest('.flyout a'))closeOthers()
  })
  if(window.matchMedia('(hover:hover)').matches){
    let hovering=false,delay
    panel.addEventListener('mouseenter',()=>{
      if(!menus.some(m=>m.open))delay=setTimeout(()=>{hovering=true;panel.open=true},180)
    })
    panel.querySelector('summary').addEventListener('click',event=>{
      clearTimeout(delay)
      if(hovering&&panel.open)event.preventDefault()
      hovering=false
    })
    panel.addEventListener('mouseleave',()=>{clearTimeout(delay);if(hovering&&!panel.contains(document.activeElement))panel.open=false;hovering=false})
  }
}
document.querySelector('.launch video')?.addEventListener('playing',()=>reportAction('Play film'),{once:true})
const position=document.querySelector('select[name=position]')
if(position){
  const role=new URLSearchParams(location.search).get('role')
  if([...position.options].some(o=>o.value===role))position.value=role
  const invitation=/^#farm-([a-f0-9]{32})$/.exec(location.hash)
  if(invitation){
    const box=document.querySelector('#farm-attribution')
    const credit=box.querySelector('[name=farmCredit]')
    const ref=box.querySelector('[name=farmRef]')
    function update(){
      box.hidden=!['farm-partner','uae-farm'].includes(position.value)
      if(box.hidden)credit.checked=false
      ref.disabled=box.hidden||!credit.checked
      ref.value=ref.disabled?'':invitation[1]
    }
    position.addEventListener('change',update)
    credit.addEventListener('change',update)
    update()
    document.querySelector('#apply').scrollIntoView()
  }
}
const shareUrl='https://opennut.org/#shared'
for(const id of ['#copy','#quick-copy']){
  const copy=document.querySelector(id)
  if(copy&&navigator.clipboard){
    copy.hidden=false
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(shareUrl);copy.textContent='Copied';reportAction('Copy project link')}
      catch{copy.textContent='Copy manually'}
      setTimeout(()=>{copy.textContent='Copy link'},2500)
    }
  }
}
const nativeShare=document.querySelector('#native-share')
if(nativeShare&&navigator.share){
  nativeShare.hidden=false
  nativeShare.onclick=async()=>{
    try{await navigator.share({title:'OpenNut',url:shareUrl})}
    catch(e){if(e.name!=='AbortError')nativeShare.textContent='Use the link above'}
  }
}
if(invite)for(const a of document.querySelectorAll('a[href="/share/"]'))a.hash='join-'+invite

const el=id=>document.getElementById(id)
const countryNames=()=>new Intl.DisplayNames('en',{type:'region',fallback:'none'})
if(document.querySelector('#enrol'))setupCommunity()
function setupCommunity(){
  el('enrol').hidden=false
  const storage='opennut-private-v2'
  let code='',address='',link='',busy=false
  const request=el('request'),verify=el('verify'),feedback=el('feedback')
  const show=step=>{
    el('returning').hidden=step!==request
    for(const node of [request,verify,el('branch')])node.hidden=node!==step
    feedback.textContent=''
  }
  const clear=()=>{
    try{localStorage.removeItem(storage)}catch{}
    code=address=link=''
    for(const id of ['secret','personal','branches'])el(id).replaceChildren()
    el('remember').checked=false
    verify.reset()
    request.reset()
    show(request)
  }
  const remember=()=>{
    try{
      if(el('remember').checked)localStorage.setItem(storage,JSON.stringify({code,until:Date.now()+365*86400000}))
      else localStorage.removeItem(storage)
    }catch{el('remember').checked=false;feedback.textContent='Storage unavailable. Keep your private code separately.'}
  }
  function display(data){
    show(el('branch'))
    code=data.code||code
    el('secret').textContent=code
    el('invitations').hidden=!data.invite
    if(!data.invite)return
    link='https://opennut.org/share/#join-'+data.invite
    el('personal').textContent=link
    if(data.inviteSent===false)feedback.textContent='Saved. Email delivery failed. Copy your invitation here.'
    if(data.inviteSent===true)feedback.textContent='Invitation link sent to your inbox.'
    const root=el('branches')
    root.replaceChildren()
    const nodes=[root]
    for(const [i,p] of data.parents.entries()){
      const box=document.createElement('details'),title=document.createElement('summary')
      title.textContent='○ Signup '+(i+1)
      box.open=p===0
      box.append(title)
      nodes[p].append(box)
      nodes.push(box)
    }
    for(const node of nodes.slice(1))if(node.children.length===1){const leaf=document.createElement('span');leaf.textContent=node.firstChild.textContent;node.replaceWith(leaf)}
    if(nodes.length===1)root.textContent='No connected invitations yet.'
  }
  async function call(body){
    if(busy)return
    busy=true
    feedback.textContent='Working…'
    try{
      const response=await fetch('/api/community',{method:'POST',credentials:'omit',referrerPolicy:'origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)})
      const data=await response.json()
      if(!response.ok)throw Error(data.error||'Please try again.')
      return data
    }catch(e){feedback.textContent=e.message}finally{busy=false}
  }
  show(request)
  el('restore').onsubmit=async event=>{
    event.preventDefault()
    const value=el('restore').elements.code.value
    const data=await call({action:'view',code:value})
    if(data){code=value;display(data);el('restore').reset()}
  }
  request.onsubmit=async event=>{
    event.preventDefault()
    address=request.elements.email.value
    if(!(await call({action:'request',email:address})))return
    show(verify)
    feedback.textContent='Check your inbox. Your code expires in 15 minutes.'
    verify.elements.pin.focus()
  }
  verify.onsubmit=async event=>{
    event.preventDefault()
    const data=Object.fromEntries(new FormData(verify))
    data.pin=data.pin.toLowerCase()
    const result=await call({...data,action:'verify',email:address,parent:data.tree?invite:undefined})
    if(result){display(result);request.reset();verify.reset();address=''}
  }
  el('restart').onclick=clear
  el('forget').onclick=clear
  el('remember').onchange=remember
  el('remove').onclick=async()=>{
    if(confirm('Remove your membership and disconnect your invitations?')&&(await call({action:'delete',code}))?.removed){
      clear();feedback.textContent='Membership deleted.'
    }
  }
  el('copy-invite').onclick=async()=>{
    try{await navigator.clipboard.writeText(link);feedback.textContent='Invitation copied.'}catch{feedback.textContent='Select the link to copy it.'}
  }
  if(!el('poll').hidden){
    const names=countryNames(),options=[]
    for(let a=65;a<=90;a++)for(let b=65;b<=90;b++){
      const id=String.fromCharCode(a,b),name=names.of(id)
      if(name&&id!=='ZZ')options.push(new Option(name,id))
    }
    el('poll').querySelector('[name=country]').append(...options.sort((a,b)=>a.text.localeCompare(b.text)))
  }
    try{
      const entry=JSON.parse(localStorage.getItem(storage))
      if(entry?.until>Date.now()){
        code=entry.code
        el('remember').checked=true
        call({action:'view',code}).then(data=>{if(data)display(data)})
      }else if(entry)clear()
    }catch{}
}

if(document.querySelector('#spread'))timeline()
async function timeline(){
  const slider=el('day'),series=el('series'),notice=el('coverage')
  let dates=[],web={}
  const names=countryNames()
  function start(){
    dates=Object.keys(web).sort()
    el('timeline').hidden=!dates.length
    notice.textContent=dates.length?'Published groups only · Cumulative through the selected day.':'Waiting for the first completed day.'
    if(!dates.length)return
    for(const option of series.options){
      const k=option.value
      option.hidden=!dates.some(d=>k==='seconds'?web[d].visibleSeconds:Object.keys(web[d].groups[k]||{}).length)
    }
    const first=[...series.options].find(o=>!o.hidden)
    if(!first){
      el('timeline').hidden=true
      notice.textContent='No visitor groups have reached the daily reporting threshold.'
      return
    }
    series.value=first.value
    slider.max=dates.length-1
    slider.value=slider.max
    render()
  }
  function render(){
    const end=Number(slider.value),key=series.value
    el('through').textContent=dates[end]
    slider.setAttribute('aria-valuetext',dates[end])
    const totals=new Map(),tree=new Map(),values=[]
    const add=(map,row)=>{for(const [k,n] of Object.entries(row||{}))map.set(k,(map.get(k)||0)+n)}
    for(const date of dates.slice(0,end+1)){
      const {groups,visibleSeconds}=web[date]
      const row=key==='seconds'?(visibleSeconds?{'Visible minutes':visibleSeconds/60}:{}):groups[key]
      add(totals,row)
      add(tree,groups.generation)
      values.push(row&&Object.keys(row).length?[...totals.values()].reduce((n,v)=>n+v,0):null)
    }
    const chart=el('chart'),list=el('ranking'),branches=el('generations')
    chart.replaceChildren();list.replaceChildren();branches.replaceChildren()
    const max=Math.max(1,...values)
    if(totals.size){
      const bars=document.createElement('div')
      bars.className='spark'
      values.forEach((n,i)=>{
        const bar=document.createElement('button')
        bar.title=dates[i]+' · '+(n===null?'Unavailable':Math.round(n).toLocaleString('en'))
        bar.setAttribute('aria-label',bar.title)
        bar.tabIndex=-1
        bar.style.height=(n?100*n/max:0)+'%'
        bar.onclick=()=>{slider.value=i;render()}
        bars.append(bar)
      })
      chart.append(bars)
      const fmt=n=>Math.round(n).toLocaleString('en')
      const sum=[...totals.values()].reduce((n,v)=>n+v,0)
      chart.append(dates[0]+' → '+dates[end]+' · '+fmt(sum)+' '+series.selectedOptions[0].text.toLowerCase())
      for(const [k,n] of [...totals].sort((a,b)=>b[1]-a[1])){
        const line=document.createElement('div'),meter=document.createElement('meter')
        meter.max=sum;meter.value=n
        const name=['country','region'].includes(key)&&/^[A-Z]{2}$/.test(k)?names.of(k):k
        line.append(name+' · '+fmt(n),meter)
        list.append(line)
      }
    }else chart.textContent='No reportable values for this selection.'
    el('tree-heading').hidden=!tree.size
    for(const [depth,n] of [...tree].sort()){
      const row=document.createElement('div')
      row.style.marginLeft=parseInt(depth)*1.2+'rem'
      row.textContent=(depth==='0'?'◉ Independent':'└─ ○ Level '+depth)+' · '+n.toLocaleString('en')
      branches.append(row)
    }
  }
  slider.oninput=series.onchange=render
  el('copy-data').onclick=async()=>{
    try{await navigator.clipboard.writeText('https://opennut.org/data/history.json');el('copy-data').textContent='Copied'}
    catch{el('copy-data').textContent='Copy the download link'}
  }
  try{
    const response=await fetch('/data/history.json',{credentials:'omit'})
    web=(await response.json()).web
    start()
  }catch{notice.textContent='Archive unavailable. Try again later.'}
}

// Combine the public archive with newer daily totals without replaying partial snapshots.
let growthData,metric='views',lastPlot='',selectedDate
function drawProgress(data){
  const region=el('progress')
  if(!growthData){
    growthData={saved:{},pending:[]}
    fetch('/data/history.json',{credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>r.json()).then(({web})=>{
      growthData.saved=web
      drawProgress()
    }).catch(()=>{el('readout').textContent='Archive unavailable. Showing recent totals.'})
    for(const button of region.querySelectorAll('[data-series]'))button.onclick=()=>{
      metric=button.dataset.series
      for(const tab of region.querySelectorAll('[data-series]'))tab.setAttribute('aria-pressed',String(tab===button))
      drawProgress()
    }
    el('interval').onchange=el('running').onchange=()=>drawProgress()
  }
  if(data)growthData.totals=data.totals
  if(data)growthData.pending=data.trend||[{...data.today,date:data.asOf.slice(0,10)}]
  const series=new Map(Object.entries(growthData.saved).map(([date,row])=>[date,row[metric==='seconds'?'visibleSeconds':metric]]))
  for(const row of growthData.pending)if(!series.has(row.date))series.set(row.date,row[metric])
  const running=el('running').checked
  let total=0
  const rows=[...series].sort(([a],[b])=>a.localeCompare(b)).map(([d,n])=>{
    if(!Number.isSafeInteger(n))return [d,null]
    total+=n
    return [d,running?total:n]
  })
  const period=Number(el('interval').value)
  const end=Date.parse(rows.at(-1)?.[0])
  const points=rows.filter(([date])=>!period||Date.parse(date)>end-period*86400000)
  const fingerprint=JSON.stringify([metric,running,period,points,points.length===1?growthData.totals:null])
  if(fingerprint===lastPlot)return
  lastPlot=fingerprint
  const chart=el('columns'),output=el('readout')
  region.hidden=false
  chart.replaceChildren()
  if(!points.some(([,n])=>n!==null)){
    chart.textContent='Waiting for enough observations to publish this measure.'
    output.textContent='No released values'
    return
  }
  const peak=Math.max(1,...points.map(([,n])=>n))
  const format=day=>new Date(day).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
  if(rows.length===1&&['views','visits'].includes(metric)){
    const entries=[['Page views',growthData.totals.views,'views'],['Estimated visits',growthData.totals.visits,'visits'],['Analytics opt-ins',growthData.totals.sessions,'sessions']]
    const highest=Math.max(1,...entries.map(row=>row[1]))
    for(const [label,value,key] of entries){
      const line=document.createElement('div'),fill=document.createElement('i'),number=document.createElement('b')
      line.className='action-row'
      number.textContent=value.toLocaleString('en')
      fill.style.width=100*value/highest+'%'
      if(key!==metric)fill.style.background='#9bb5a5'
      line.append(label,number,fill)
      chart.append(line)
    }
    output.textContent=format(points[0][0])+' · First reporting day, UTC'
    return
  }
  const describe=([date,n])=>format(date)+' · '+(n===null?'Withheld':n.toLocaleString('en')+' '+metric)+(running?' to date':'')
  const plot=document.createElement('div')
  plot.className='plot'
  const inspect=point=>{output.textContent=describe(point);selectedDate=point[0]}
  for(const [i,point] of points.entries()){
    const [date,n]=point
    const bar=document.createElement('button')
    bar.setAttribute('aria-label',describe(point))
    bar.title=describe(point)
    bar.style.setProperty('--height',n===null?'0%':100*n/peak+'%')
    bar.style.setProperty('--delay',Math.min(i*28,350)+'ms')
    bar.onclick=bar.onmouseenter=bar.onfocus=()=>inspect(point)
    if(n!==null&&points.length<=7)bar.textContent=n.toLocaleString('en')

    plot.append(bar)
  }
  const axis=document.createElement('div')
  axis.className='plot-head'
  for(const point of points.length===1?points:[points[0],points.at(-1)]){
    const label=document.createElement('span')
    label.textContent=format(point[0])
    axis.append(label)
  }
  chart.append(plot,axis)
  if(points.length===1)axis.append('One reporting day · UTC')
  inspect(points.find(([d])=>d===selectedDate)||points.at(-1))
}
