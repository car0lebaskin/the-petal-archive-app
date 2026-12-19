import os,http.server,threading,functools
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory="dist"))
threading.Thread(target=server.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 import hashlib,json
 backend={'digest':'','log':[],'days':{},'rev':0,'active':None,'events':[]}
 def serve(route):
  q=route.request.post_data_json
  if 'market_changes' in q:
   if hashlib.sha256(q['access_code'].encode()).hexdigest()!=backend['digest']:return route.fulfill(status=403,json={})
   if backend.get('market_error'):return route.fulfill(status=503,json={})
   markets=backend.setdefault('markets',{})
   for item in q['market_changes']:
    assert set(item)=={'eventName','location','organiser'}
    markets[tuple(item[k].lower() for k in ('eventName','location','organiser'))]=item
   return route.fulfill(json={'markets':list(markets.values())})
  if 'price_changes' in q:
   if hashlib.sha256(q['access_code'].encode()).hexdigest()!=backend['digest']:return route.fulfill(status=403,json={})
   prices=backend.setdefault('prices',{})
   for row in q['price_changes']:prices[row['id']]=row
   return route.fulfill(json={'prices':list(prices.values())})
  if 'setup_code' in q:
   ok=not backend['digest'] and q['setup_code']=='a'*32
   if ok:backend['digest']=q['family_hash']
   return route.fulfill(json=ok)
  if hashlib.sha256(q['access_code'].encode()).hexdigest()!=backend['digest']:return route.fulfill(status=403,json={})
  if q['changes'] and 'dayAction' in q['changes'][0]:
   if backend.get('fail'):
    return route.fulfill(status=backend.pop('fail'),json={'error':'Request failed'})
   action=q['changes'][0]
   latest={s['id']:s for s in backend['log'] if s['date']==action['date']}
   snapshot={k:('void' if s.get('voided') else s.get('version','sold')) for k,s in latest.items() if not s.get('deleted')}
   if action['dayAction']=='close' and action['snapshot']!=snapshot:return route.fulfill(status=409,json={})
   if action.get('expectedRev',backend['rev'])!=backend['rev']:return route.fulfill(status=409,json={})
   backend['rev']+=1
   backend['events'].append(dict(action=action['dayAction'],date=action['date'],rev=backend['rev']))
   if action['dayAction']=='start':
    assert backend['days'][action['previous']]==action['closedAt']
    backend['active']=action['date']
   elif action['dayAction']=='close':
    backend['active']=backend['active'] or action['date']
   if action['dayAction']=='close':backend['days'][action['date']]='2026-12-14T06:00:00Z'
   elif action['dayAction']=='reopen':backend['days'].pop(action['date'])
  else:
   backend['log'].extend(q['changes'])
   if backend['log'] and not backend['active']:backend['active']=backend['log'][0]['date']
  route.fulfill(json={'records':backend['log'][q['since_rev']:],'cursor':len(backend['log']),'more':False,'days':backend['days'],'dayRev':backend['rev'],'activeDay':backend['active'],'dayEvents':backend['events']})
 def phone():
  ctx=b.new_context(viewport={'width':360,'height':760},has_touch=True,is_mobile=True,service_workers='allow')
  ctx.route('**/api/family',serve)
  p=ctx.new_page();p.set_default_timeout(4200)
  p.on('pageerror',lambda e:print(e))
  p.goto('http://127.0.0.1:'+str(server.server_port)+'/')
  p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
  return p
 def tap(p,*names):
  for n in names:p.get_by_role('button',name=n,exact=True).first.tap()
 def join(p,code):
  tap(p,'Insights','Connect family sync')
  p.get_by_placeholder('Paste the code').fill(code)
  tap(p,'Connect and sync')
  p.get_by_role('button',name='Family synced').wait_for()
 # The single-family backend is simulated. All receipts and device IDs are synthetic.
 one=phone()
 one.set_viewport_size(dict(width=320,height=720))
 join(one,'a'*32)
 tap(one,'Family synced')
 one.get_by_text('Connect another phone').tap()
 code=one.locator('code').inner_text()
 tap(one,'Close','Sale')
 two=phone()
 join(two,code)
 tap(two,'Sale')
 def ring(p):
  tap(p,'Ring','Signet','Round','Plain','STG','P','Blue')
 def wake(p):
  p.evaluate("window.dispatchEvent(new Event('online'))")
 def synced(p):
  p.get_by_role('button',name='Family synced',exact=True).wait_for(state='attached')
 def total(p,n):
  p.locator('.hero .amount').filter(has_text=str(n)).wait_for()
 ring(one)
 one.wait_for_timeout(200)
 one.screenshot(path='/tmp/new-entry.png')
 assert one.evaluate('document.documentElement.scrollWidth<=innerWidth')
 tap(one,'Add another item')
 assert one.get_by_role('heading',name='Add item').is_visible()
 ring(one)
 tap(one,'Done')
 one.locator('.checkoutCustomer summary').tap()
 tap(one,'F','Cash')
 for i in (1,2):one.get_by_label('Price '+str(i),exact=True).fill('89')
 tap(one,'Save sale · RM 178')
 synced(one)
 assert len(backend['log'])==1 and len(backend['log'][0]['items'])==2
 one.screenshot(path='/tmp/quick-edit.png')
 tap(one,'Edit last sale','Cancel edit','Edit last sale')
 one.get_by_label('Price 2',exact=True).fill('105')
 tap(one,'Card','Save changes · RM 194')
 total(one,194)
 synced(one)
 assert len(backend['log'])==2 and backend['log'][0]['id']==backend['log'][1]['id']
 assert backend['log'][1]['payment']=='Card'
 wake(two)
 total(two,194)
 assert not two.get_by_role('button',name='Edit last sale').count()
 def single(p,amount):
  ring(p)
  tap(p,'Done','Cash')
  p.get_by_label('Price 1',exact=True).fill(str(amount))
  tap(p,'Save sale · RM '+str(amount))
 single(one,89)
 synced(one)
 wake(two)
 total(two,283)
 dialogs=[]
 def handle(d):
  dialogs.append(d.message)
  if len(dialogs)==1:d.dismiss()
  else:d.accept()
 two.on('dialog',handle)
 single(two,89)
 assert len(dialogs)==1 and 'Possible duplicate' in dialogs[0]
 assert len(backend['log'])==3
 tap(two,'Save sale · RM 89')
 synced(two)
 assert len(dialogs)==2 and backend['log'][-1]['separateSales']==[backend['log'][-2]['id']]
 wake(one)
 total(one,372)
 assert not one.locator('.duplicateWarning').count()
 # Offline entries must be flagged once both arrive. Reload during the outage.
 for p in (one,two):
  p.context.set_offline(True)
  single(p,95)
  p.get_by_text('1 pending',exact=False).first.wait_for(state='attached')
  assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
 assert len(backend['log'])==4
 one.context.set_offline(False)
 wake(one)
 synced(one)
 assert len(backend['log'])==5
 two.reload()
 two.context.set_offline(False)
 wake(two)
 synced(two)
 wake(one)
 for p in (one,two):
  total(p,562)
  p.get_by_text('Review both sales',exact=True).tap()
  assert p.locator('.receiptCheck').count()==2
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 two.screenshot(path='/tmp/dupe.png')
 assert 'Other phone' in one.locator('.duplicateWarning .wide').inner_text()
 assert 'This phone' in two.locator('.duplicateWarning .wide').inner_text()
 two.locator('.duplicateWarning .wide').tap()
 total(two,467)
 synced(two)
 wake(one)
 total(one,467)
 assert not one.locator('.duplicateWarning').count()
 assert len(backend['log'])==7 and backend['log'][-1]['voided']
 assert backend['log'][-1]['id']==backend['log'][-2]['id']
 print('Quick entry, edit, confirmation, offline duplicate and safe void passed')
 one.context.close()
 two.context.close()
 # Simulate an installed version 1 on a third phone with a stale copy, an
 # already synced sale, an unsent correction and an unsent new receipt.
 import uuid
 t=b.new_context(service_workers='block')
 t.route('**/api/family',serve)
 p=t.new_page()
 p.set_default_timeout(8000)
 p.goto('http://127.0.0.1:'+str(server.server_port)+'/manifest.json')
 old={s['id']:s for s in backend['log'] if not s.get('voided')}
 lines=list(old.values())
 lines[1]={**lines[1],'payment':'Grab / QR','version':'2000000000000-'+str(uuid.uuid4())}
 lines.append({**lines[0],'id':str(uuid.uuid4()),'payment':'Cash'})
 before=len(backend['log'])
 p.evaluate('''async ([sales,code])=>{
   localStorage.setItem('tpa-family-v1',code.replaceAll('-',''))
   const db=await new Promise(resolve=>{
      let q=indexedDB.open('petal-counter',1)
      q.onupgradeneeded=()=>q.result.createObjectStore("sales",{keyPath:"id"})
      q.onsuccess=()=>resolve(q.result)
   })
   const tx=db.transaction('sales','readwrite')
   sales.forEach(row=>tx.objectStore('sales').put(row))
   await new Promise(resolve=>tx.oncomplete=resolve)
   db.close()
 }''',[lines,code])
 p.goto('http://127.0.0.1:'+str(server.server_port)+'/')
 synced(p)
 assert len(backend['log'])==before+2
 assert {s['id'] for s in backend['log'][before:]}=={lines[1]['id'],lines[-1]['id']}
 p.reload()
 synced(p)
 assert len(backend['log'])==before+2
 p.evaluate('''()=>{window.logs=[]; const old=IDBObjectStore.prototype.getAll;IDBObjectStore.prototype.getAll=function(...args){logs.push(this.name);return old.apply(this,args)}}''')
 for _ in range(3):
  with p.expect_response(lambda res:res.url.endswith('/api/family') and 'since_rev' in res.request.post_data) as event:
   wake(p)
  assert event.value.request.post_data_json['since_rev']==len(backend['log'])
  p.wait_for_timeout(100)
 assert p.evaluate('logs')==[]
 print('Migration, cursor persistence and idle sync checks passed')
