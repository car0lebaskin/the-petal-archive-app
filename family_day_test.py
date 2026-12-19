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
 tap(first,'Ring','Signet','Round','Plain','STG','P','Blue','Done','F','Malay','30s','Cash','89','Save sale · RM 89')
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
 first.context.close(); second.context.close()
 # Market directory works before either device has made a sale.
 backend={'digest':'','log':[],'days':{},'rev':0,'active':'2026-12-17','events':[]}
 owner=phone()
 join(owner,'a'*32)
 tap(owner,'Family synced')
 owner.get_by_text('Connect another phone').tap()
 code=owner.locator('code').inner_text()
 tap(owner,'Close','Set place','The Campus')
 owner.get_by_label('Bazaar',exact=True).fill('Winter  Market')
 owner.get_by_label('Organiser',exact=True).fill('Market Team')
 tap(owner,'Save details')
 owner.wait_for_function("JSON.parse(localStorage.getItem('tpa-markets-pending-v1')).length===0")
 assert not backend['log'] and len(backend['markets'])==1
 member=phone()
 join(member,code)
 member.locator('.markets.invite .marketRow').filter(has_text='Winter Market').wait_for()
 member.screenshot(path='/tmp/market-invite.png')
 member.locator('.marketRow').first.tap()
 expected={'eventName':'Winter Market','location':'The Campus','organiser':'Market Team'}
 def market(page):
  row=page.evaluate("JSON.parse(localStorage.getItem('tpa-session'))")
  return {k:row[k] for k in expected}
 assert market(member)==expected
 member.on("dialog",lambda d:d.accept())
 for device in (owner,member):
  tap(device,'Ring','Signet','Round','Plain','STG','P','Blue','Done','F','Malay','30s','Cash','89','Save sale · RM 89')
  device.wait_for_timeout(550)
 assert len(backend['log'])==2
 for r in backend['log']:
  assert all(r[k]==v for k,v in expected.items()) and r['date']==backend['active']
 member.reload()
 member.locator('.hero .amount').filter(has_text='178').wait_for()
 member.locator('header .place').tap()
 assert member.get_by_label('Bazaar',exact=True).input_value()=='Winter Market'
 assert member.get_by_label('Organiser',exact=True).input_value()=='Market Team'
 assert member.get_by_label('Sale date',exact=True).is_disabled()
 assert member.locator('.marketRow').count()==1
 for width in [320,360,430]:
  member.set_viewport_size({'width':width,'height':760})
  assert member.evaluate('document.documentElement.scrollWidth<=innerWidth')
  if width==360:member.screenshot(path='/tmp/market-picker.png')
 backend['market_error']=True
 member.get_by_label('Bazaar',exact=True).select_option(label='+ New bazaar')
 member.get_by_label('Bazaar',exact=True).fill('Spring Fair')
 tap(member,'BSC','Save details')
 member.get_by_text('Market saved on this phone',exact=False).wait_for()
 assert market(member)['eventName']=='Spring Fair'
 backend['market_error']=False
 member.get_by_text('Market saved on this phone',exact=False).tap()
 member.wait_for_function("JSON.parse(localStorage.getItem('tpa-markets-pending-v1')).length===0")
 assert len(backend['markets'])==2
 owner.locator('header .place').tap()
 owner.locator('.marketRow').filter(has_text='Spring Fair').wait_for()
 owner.get_by_label('Bazaar',exact=True).select_option(label='Spring Fair')
 owner.get_by_label('Organiser',exact=True).select_option(label='Market Team')
 tap(owner,'BSC','Save details')
 assert market(owner)==market(member)
 assert len(backend['log'])==2
 # Existing receipts alone must still supply all three saved fields.
 backend['markets']={}
 backend['market_error']=True
 third=phone()
 join(third,code)
 third.locator('.markets.invite .marketRow').filter(has_text='Winter Market').tap()
 assert market(third)==expected
 print('shared market tests passed')
