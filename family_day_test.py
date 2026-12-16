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
  ctx=b.new_context(viewport={'width':360,'height':760},has_touch=True,is_mobile=True,service_workers='block')
  ctx.route('**/api/family',serve)
  p=ctx.new_page();p.set_default_timeout(4200)
  p.on('pageerror',lambda e:print(e))
  p.goto('http://127.0.0.1:'+str(server.server_port)+'/')
  return p
 def tap(p,*names):
  for n in names:p.get_by_role('button',name=n,exact=True).first.tap()
 def join(p,code):
  tap(p,'Insights','Connect family sync')
  p.get_by_placeholder('Paste the code').fill(code)
  tap(p,'Connect and sync')
  p.get_by_role('button',name='Family synced').wait_for()
 first=phone()
 tap(first,'Ring','Signet','Round','Plain','STG','P','Blue','Done','Payment','Cash','89','Save sale · RM 89')
 join(first,'a'*32)
 first.wait_for_timeout(400)
 assert len(backend['log'])==1
 tap(first,'Family synced')
 first.get_by_text('Connect another phone').tap()
 family=first.locator('code').inner_text()
 tap(first,'Close')
 second=phone()
 second.evaluate("""() => {
  localStorage.setItem('tpa-trading', JSON.stringify('2020-01-01'))
  localStorage.setItem('tpa-session', JSON.stringify({location:'Other place',eventName:'Other bazaar'}))
 }""")
 second.reload()
 join(second,family)
 tap(second,'Sale')
 second.locator('.hero .amount').filter(has_text='89').wait_for()
 tap(second,'Open insights')
 second.locator('button[aria-pressed=true]').filter(has_text='Day').first.wait_for()
 second.get_by_text('RM 89',exact=True).first.wait_for()
 second.locator('.ledger details summary').filter(has_text='Ring').last.tap()
 second.on('dialog',lambda d:d.accept())
 tap(second,'Edit sale','Card')
 second.get_by_label('Price 1',exact=True).fill('100')
 tap(second,'Save changes · RM 100')
 second.wait_for_timeout(500)
 assert backend['log'][-1]['items'][0]['cents']==10000
 first.reload();first.get_by_text('RM 100',exact=True).first.wait_for()
 first.on('dialog',lambda d:d.accept())
 tap(first,'Close day')
 first.context.set_offline(True)
 tap(first,'Close day')
 first.get_by_text('This phone is offline',exact=False).wait_for()
 first.context.set_offline(False)
 for status,reason in [(502,"family sync server"),(409,"Sales or day status changed")]:
  backend['fail']=status
  tap(first,'Close day')
  first.get_by_text(reason,exact=False).wait_for()
  assert not backend['days'] and len(backend['log'])==2
 tap(first,'Close day')
 first.get_by_text('Start next day').wait_for()
 tap(second,'Sale')
 second.evaluate("window.dispatchEvent(new Event('online'))")
 second.locator('.dayNotice').filter(has_text='Day closed').wait_for()
 second.get_by_text('Start next day').wait_for()
 tap(second,'Reopen day')
 second.get_by_text('New sale').wait_for()
 tap(second,'Manage sales')
 second.locator('.ledger details summary').filter(has_text='Ring').last.tap()
 tap(second,'Delete sale')
 second.wait_for_timeout(250)
 assert len(backend['log'])==3 and backend['log'][-1]['voided']
 first.reload();tap(first,'Insights')
 first.get_by_text('No completed sales').wait_for()
 first.wait_for_timeout(250)
 assert len(backend['log'])==3
 tap(second,'Sale','Close day','Close day')
 second.get_by_text('Start next day').wait_for()
 tap(second,'Start next day')
 second.get_by_text('New sale').wait_for()
 first.evaluate("window.dispatchEvent(new Event('online'))")
 first.locator('.dayNotice').filter(has_text='New trading day').wait_for()
 assert first.evaluate("JSON.parse(localStorage.getItem('tpa-trading'))")==backend['active']
 assert len(backend['log'])==3
 print('two-device test passed')
