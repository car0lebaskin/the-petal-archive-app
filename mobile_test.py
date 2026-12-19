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
 c=ctx.new_cdp_session(p)
 def event(kind,x=0,y=0):
  c.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":[] if kind=="touchEnd" else [{"x":x,"y":y}]})
 def swipe(dx,dy=0,hold=False):
  x=180-dx/2;y=340-dy/2
  event('touchStart',x,y)
  for n in range(1,9):
   event('touchMove',x+dx*n/8,y+dy*n/8)
   p.wait_for_timeout(18)
  if hold:
   p.wait_for_timeout(250)
   print('edge',p.evaluate('document.body.dataset.edge'))
   assert p.evaluate('document.body.dataset.edge')=='bottom'
   shot('hold')
  event('touchEnd');p.wait_for_timeout(400)
  assert not p.evaluate("document.body.dataset.edge")
 for w in [320,360,390,430]:
  p.set_viewport_size({'width':w,'height':760})
  p.locator('header .place').tap();tap('New place')
  place='The Starling Damansara Utama Atrium '+str(w)
  p.get_by_placeholder('Place name').fill(place)
  use=p.get_by_role('button',name='Use',exact=True)
  assert use.evaluate('(b)=>b.scrollWidth<=b.clientWidth && b.getBoundingClientRect().right<=innerWidth')
  if w==320:shot('location')
  tap('Use','Save details')
  assert p.locator('.place').inner_text()==place
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 p.locator('header .place').tap();tap('The Campus','Save details')
 swipe(-165)
 assert p.get_by_role('heading',name='Insights',exact=True).is_visible()
 swipe(-165)
 assert p.get_by_text('Price guide',exact=True).is_visible()
 p.evaluate('scrollTo(0,document.body.scrollHeight)');p.wait_for_timeout(400)
 swipe(0,-160,True)
 swipe(165)
 swipe(165)
 tap('Necklace')
 swipe(-165)
 assert p.locator('.rail [aria-current]').inner_text().startswith('Shape')
 swipe(165)
 assert p.locator('.rail [aria-current]').inner_text().startswith('Chain')
 tap('Snake','Round','Plain','STG','P','Blue','Done')
 assert p.locator('.checkoutCustomer[open]').count()==1
 shot('profile')
 swipe(-165)
 tap('Grab / QR','89')
 swipe(165)
 assert p.get_by_role('heading',name='Checkout').is_visible()
 assert p.locator('.checkoutCustomer[open]').count()==1
 save=p.get_by_role('button',name='Save sale · RM 89')
 assert save.is_disabled()
 p.locator('.checkoutCustomer summary').tap()
 tap('Choose gender to save','F')
 assert save.is_disabled()
 tap('Malay')
 assert save.is_disabled()
 tap('30s')
 assert save.is_enabled()
 assert p.locator('.checkoutCustomer[open]').count()==0
 for label in ('F','Malay','30s'):
  p.locator('.checkoutCustomer summary').tap()
  tap(label)
  assert save.is_disabled()
  tap(label)
  assert save.is_enabled()
 tap('Save sale · RM 89')
 p.locator('.repeat').first.tap()
 tap('Cash')
 assert save.is_disabled()
 assert not p.locator('.checkoutCustomer [aria-pressed=true]').count()
 tap('M','Chinese','40s')
 assert save.is_enabled()
 print('OK')
