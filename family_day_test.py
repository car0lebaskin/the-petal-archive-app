import os,http.server,threading,functools
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory="dist"))
threading.Thread(target=server.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 import hashlib,json
 backend={'digest':'','log':[],'days':{},'rev':0}
 def serve(route):
  q=route.request.post_data_json
  if 'setup_code' in q:
   ok=not backend['digest'] and q['setup_code']=='a'*32
   if ok:backend['digest']=q['family_hash']
   return route.fulfill(json=ok)
  if hashlib.sha256(q['access_code'].encode()).hexdigest()!=backend['digest']:return route.fulfill(status=403,json={})
  if q['changes'] and 'dayAction' in q['changes'][0]:
   action=q['changes'][0];backend['rev']+=1
   if action['dayAction']=='close':backend['days'][action['date']]='2026-12-14T06:00:00Z'
   else:backend['days'].pop(action['date'])
  else:
   backend['log'].extend(q['changes'])
  route.fulfill(json={'records':backend['log'][q['since_rev']:],'cursor':len(backend['log']),'more':False,'days':backend['days'],'dayRev':backend['rev']})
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
 tap(first,'Ring','Signet','Round','Plain','STG','P','Blue','Next','Continue','Payment','Cash','89','Save sale · RM 89')
 join(first,'a'*32)
 first.wait_for_timeout(400)
 assert len(backend['log'])==1
 tap(first,'Family synced')
 first.get_by_text('Connect another phone').tap()
 family=first.locator('code').inner_text()
 tap(first,'Close')
 second=phone()
 join(second,family)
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
 tap(first,'Close day','Close day')
 first.get_by_text('Start next day').wait_for()
 second.reload()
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
 print('two-device test passed')
