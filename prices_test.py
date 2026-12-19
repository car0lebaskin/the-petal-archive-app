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
 tap('Necklace','Snake','Oval')
 shot('exit')
 tap('Exit')
 assert not p.locator('.draft').count()
 tap('Necklace','Snake','Oval','Plain','STG','MOP','Blue','Done','Exit','Resume sale · 1 item','Cash','95','Exit','Resume sale · 1 item','Add-on','Pendant','Round','Exit','Resume sale · 1 item')
 assert p.locator('.piece').count()==1
 assert p.get_by_role('button',name='Save sale · RM 95').is_disabled()
 tap('F','Chinese','30s','Save sale · RM 95','Prices')
 shot('guide')
 p.locator('.guideRow').first.tap()
 shot('guideEdit')
 p.get_by_label('Price (RM)').fill('-1')
 tap('Save price')
 assert p.locator('.guideForm [role=alert]').is_visible()
 p.get_by_label('Price (RM)').fill('98.50')
 tap('Save price','Add section')
 p.get_by_label('Section name').fill('New pieces')
 tap('Save section','Edit section New pieces')
 p.get_by_label('Section name').fill('Specials')
 tap('Save section','Add price to Specials')
 p.get_by_label('Item name').fill('Heart charm')
 p.get_by_label('Price (RM)').fill('46')
 p.get_by_label('Product type').select_option('Charm')
 p.get_by_label('Suggest at checkout').select_option('addon')
 tap('Save price')
 p.reload()
 tap('Prices')
 p.get_by_label('Search prices').fill('heart')
 assert p.locator('.guideRow').count()==1
 assert 'RM 46' in p.locator('.guideRow').inner_text()
 p.get_by_label('Search prices').fill('')
 for w in [320,360,390,430,1024]:
  p.set_viewport_size({'width':w,'height':760})
  tap('Add price','Cancel')
 p.set_viewport_size({'width':360,'height':760})
 tap('Insights')
 assert 'RM 95' in p.locator('.hero').inner_text()
 tap('Sale','Necklace','Snake','Oval','Plain','STG','MOP','Blue','Done','M','Indian','20s','98.50','Add-on','Charm','Oval','Alphabet','STG','P','A','Done','46')
 assert p.locator('.linked .quick button').first.inner_text()=='30'
 assert p.locator('.quick button').evaluate_all('buttons=>buttons.every(b=>b.scrollWidth<=b.clientWidth && b.offsetHeight<=48)')
 assert p.get_by_role('button',name='Save sale · RM 144.50').count()==1
 print('Guide passed')
