import os,http.server,threading,functools
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory="dist"))
threading.Thread(target=server.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 ctx=b.new_context(viewport={'width':360,'height':760},has_touch=True,is_mobile=True)
 p=ctx.new_page();p.set_default_timeout(2400)
 p.on('pageerror',lambda e: print(e))
 p.goto('http://127.0.0.1:'+str(server.server_port)+'/')
 p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
 p.wait_for_timeout(300);p.screenshot(path='/tmp/home.png')
 ctx.set_offline(True);p.reload()
 def tap(*names):
  for n in names:
   p.get_by_role('button',name=n,exact=True).first.tap()
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),n
 def shot(s):
  p.wait_for_timeout(400);p.screenshot(path='/tmp/'+s+'.png')
 assert p.get_by_role("button",name="Bazaar",exact=True).count()==0
 tap('Set place','The Campus')
 p.get_by_label('Bazaar',exact=True).fill("Petal Fair")
 tap('Save details','Ring','Signet','Round','Plain','STG','P','Blue','Done')
 p.locator('.checkoutCustomer summary').tap()
 tap('Japanese','Cash','89','Save sale · RM 89')
 p.locator('.repeat').first.tap()
 shot('undo')
 tap('Undo repeat')
 assert not p.locator('.draft').count()
 p.locator('.repeat').first.tap()
 p.locator('.checkoutCustomer summary').tap()
 tap('Korean','Add item')
 p.locator('.repeat').first.tap()
 tap('Undo repeat','Resume sale · 1 item')
 p.locator('.checkoutCustomer summary').tap()
 assert p.get_by_role('button',name='Korean').get_attribute('aria-pressed')=='true'
 tap('White','New')
 p.get_by_label('Enter background').fill('Thai')
 tap('Use','Cash','Save sale · RM 89')
 p.locator('.repeat').first.tap()
 p.locator('.checkoutCustomer summary').tap()
 tap('Thai','Undo repeat')
 assert not p.locator('.draft').count()
 tap('Insights')
 p.get_by_label('Customer breakdown').select_option('race')
 assert 'Thai' in p.locator('article').filter(has_text='Customers').inner_text()
 p.evaluate("""async()=>{
 const db=await new Promise(resolve=>{let q=indexedDB.open('petal-counter');q.onsuccess=()=>resolve(q.result)})
 const tx=db.transaction('sales','readwrite'),store=tx.objectStore('sales');
 const sale=await new Promise(resolve=>{const q=store.getAll();q.onsuccess=()=>resolve(q.result[0])})
 for(const [i,price] of [10000,15000,90000,21000].entries()){
  store.put({...sale,id:crypto.randomUUID(),items:[{...sale.items[0],cents:price}],eventName:i===3?'Another Fair':i===0?'petal  fair ':'Petal Fair',date:'2024-01-0'+(i+1),voided:i===2})
 }
 await new Promise(resolve=>tx.oncomplete=resolve)
 }""")
 p.reload()
 tap('Insights')
 card=p.locator('.comparison')
 def view(name):
  card.evaluate("el=>el.scrollIntoView({block:'start'})");shot(name);print(card.inner_text())
 view("daily")
 assert 'RM 428 across 3 days' in card.inner_text() and '+50%' in card.inner_text()
 tap('Compare bazaars')
 assert 'RM 428' in card.locator('.compareRow').first.inner_text()
 p.get_by_label('Comparison metric').select_option('daily')
 view('across')
 bars=card.locator('.compareBar i').evaluate_all('els=>els.map(e=>e.getBoundingClientRect().width)')
 assert abs(bars[1]/bars[0]-(428/3)/210)<.01
 assert 'Another Fair' in card.locator('.compareRow').first.inner_text()
 card.locator('.compareRow').first.tap()
 assert card.locator('.compareRow').count()==1
 for w in (320,360,412,900):
  p.set_viewport_size({'width':w,'height':780})
  tap('Compare bazaars','Daily sales')
 tap('Session')
 assert card.locator('.compareRow').count()==3
 tap('All sales')
 p.get_by_text('Filters',exact=True).tap()
 p.get_by_label('From',exact=True).fill('2024-01-02')
 assert 'RM 328 across 2 days' in card.inner_text()
 print('Passed')
 p.get_by_role('button',name='Reset',exact=True).tap()
 p.locator('.filters select').last.select_option(value="petal fair")
 assert 'RM 428 across 3 days' in card.inner_text()
 for metric in ['units','basket','orders','extra']:
  p.get_by_label('Comparison metric').select_option(metric)
  assert 'NaN' not in card.inner_text()
