import os,http.server,threading,functools
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory="dist"))
threading.Thread(target=server.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 import hashlib,json
 backend={'digest':'','log':[]}
 def serve(route):
  q=route.request.post_data_json
  if 'market_changes' in q:return route.fulfill(json={'markets':[]})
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
  backend['log'].extend(q['changes'])
  route.fulfill(json={'records':backend['log'][q['since_rev']:],'cursor':len(backend['log']),'more':False})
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
 join(second,family)
 second.get_by_text('RM 89',exact=True).first.wait_for()
 second.locator('.ledger details summary').filter(has_text='Ring').last.tap()
 second.on('dialog',lambda d:d.accept())
 tap(second,'Void sale')
 second.wait_for_timeout(250)
 assert len(backend['log'])==2 and backend['log'][-1]['voided']
 first.reload();tap(first,'Insights')
 first.get_by_text('No completed sales').wait_for()
 first.wait_for_timeout(250)
 assert len(backend['log'])==2
 print('two-device test passed')

 tap(first,'Prices')
 first.get_by_text('Family prices synced').wait_for()
 first.context.set_offline(True)
 first.wait_for_timeout(200)
 first.locator('.guideRow').first.tap()
 first.get_by_label('Price (RM)').fill('107.50')
 tap(first,'Save price')
 first.get_by_text('Saved on this phone · Sync pending').wait_for()
 first.context.set_offline(False)
 first.get_by_text('Family prices synced').wait_for()
 tap(second,'Prices')
 second.get_by_text('RM 107.50',exact=True).first.wait_for()
 print('price sync passed')

 # A void must target the receipt just saved on this phone, including offline.
 def wake(page):
  page.evaluate("window.dispatchEvent(new Event('online'))")
 def synced(page):
  page.get_by_role('button',name='Family synced',exact=True).wait_for(state='attached')
 tap(first,'Sale','Necklace','Snake','Oval','Plain','STG','MOP','Blue','Done')
 assert first.locator('.quick button').first.inner_text()=='107.50'
 tap(first,'M','Chinese','20s','Cash','107.50','Save sale · RM 107.50')
 synced(first)
 original=backend['log'][-1]
 assert original['payment']=='Cash'
 wake(second)
 tap(second,'Sale','Manage sales')
 second.locator('.paymentLink').filter(has_text='Cash').wait_for()
 assert second.locator('.sheet tbody tr').count()==0
 second.locator('.sheetWrap summary').tap()
 second.locator('.sheet tbody tr').first.wait_for()
 assert 'Cash' in second.locator('.sheet tbody').inner_text()
 second.locator('.sheetWrap summary').tap()
 second.locator('.sheet tbody tr').first.wait_for(state='detached')
 second.locator('.paymentLink').tap()
 tap(second,'Cancel payment change')
 assert not second.locator('.receipt[open]').count()
 second.locator('.paymentLink').tap()
 tap(second,'Grab / QR')
 second.locator('.paymentLink').filter(has_text='Grab / QR').wait_for()
 synced(second)
 corrected=backend['log'][-1]
 assert corrected['payment']=='Grab / QR'
 assert {k:v for k,v in corrected.items() if k not in ('payment','version')}=={k:v for k,v in original.items() if k not in ('payment','version')}
 assert 'RM 107.50' in second.locator('.reportPayments > div').filter(has_text='Grab / QR').inner_text()
 wake(first)
 first.get_by_role('button',name='Undo last sale').wait_for(state='detached')
 tap(first,'Manage sales')
 first.locator('.paymentLink').filter(has_text='Grab / QR').wait_for()
 tap(first,'Sale','Necklace','Paperclip','Oval','Plain','STG','MOP','Blue','Done')
 assert first.locator('.quick button').first.inner_text()=='105'
 tap(first,'F','Japanese','30s','Card','105','Save sale · RM 105')
 synced(first)
 target=backend['log'][-1]
 first.context.set_offline(True)
 first.once('dialog',lambda d:d.dismiss())
 tap(first,'Undo last sale')
 assert first.locator('.hero .amount').inner_text().endswith('212.50')
 first.once('dialog',lambda d:d.accept())
 tap(first,'Undo last sale')
 first.get_by_text('Sale voided · RM 105',exact=True).wait_for()
 assert not first.get_by_role('button',name='Undo last sale').count()
 assert first.locator('.hero .amount').inner_text().endswith('107.50')
 first.context.set_offline(False)
 wake(first)
 synced(first)
 assert backend['log'][-1]['id']==target['id'] and backend['log'][-1]['voided']
 wake(second)
 second.locator('.receiptAmount b').filter(has_text='Void').nth(1).wait_for()
 assert second.locator('.paymentLink').count()==1
 assert second.locator('.hero .amount').inner_text().endswith('107.50')
 print('Quick payment correction, deferred sheet, smart prices and offline undo passed')
