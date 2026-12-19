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
 def button(name):return p.get_by_role('button',name=name,exact=True).first
 def hold(name,drag=False):
  el=button(name)
  el.scroll_into_view_if_needed()
  p.wait_for_timeout(280)
  box=el.bounding_box()
  x=box['x']+box['width']/2;y=box['y']+box['height']/2
  event('touchStart',x,y)
  if drag:
   event('touchMove',x+19,y)
  p.wait_for_timeout(730)
  event('touchEnd')
  p.wait_for_timeout(150)
 tap('Chain','Other')
 p.get_by_label('Enter chain').fill('kiss')
 tap('Use')
 assert p.locator('.rail strong').first.inner_text()=='Kiss'
 tap('Back')
 assert button('Kiss').get_attribute('aria-pressed')=='true'
 assert not button('kiss').count()
 tap('Exit','Bangle','Other')
 p.get_by_label('Enter bangle style').fill('Kiss')
 tap('Use')
 assert p.locator('.rail strong').first.inner_text()=='Kiss'
 tap('Exit')
 p.reload()
 tap('Bangle','Kiss')
 assert p.locator('.rail strong').first.inner_text()=='Kiss'
 tap('Exit','Necklace','Snake','Round','Plain','STG')
 hold('White')
 shot('choiceShake')
 assert p.locator('.editingChoices').count()==1
 assert not p.locator('dialog[open]').count()
 assert button('Delete White').evaluate("e=>getComputedStyle(e).animationName")=='choiceJiggle'
 tap('Delete White')
 shot('choiceConfirm')
 tap('Cancel','Done editing')
 assert button('White').count()==1
 hold('White')
 tap('Delete White','Yes, delete','Done editing')
 assert not button('White').count()
 tap('MOP','White')
 assert button('White').get_attribute('aria-pressed')=='true'
 hold('White')
 tap('Delete White','Yes, delete','Done editing')
 assert not button('White').count()
 assert 'White' not in p.locator('.rail').inner_text()
 tap('Other')
 p.get_by_label('Enter flower colour').fill('Lilac')
 tap('Use','Done','F','Malay','30s','Cash','95','Save sale · RM 95')
 p.locator('.repeat').first.wait_for()
 p.reload()
 tap('Necklace','Snake','Round','Plain','STG')
 assert not button('White').count()
 tap('Edit choices','Restore White','Done editing','White')
 assert not button('White').count()
 hold('Lilac')
 tap('Delete Lilac','Yes, delete','Done editing','Blue','Done','Add-on','Necklace','Snake','Round','Plain','STG','White')
 assert not button('Lilac').count()
 assert not button('White').count()
 tap('Edit choices','Restore White','Done editing')
 assert button('White').count()==1
 tap('Cancel item','The Petal Archive','Insights')
 p.locator('.receipt summary').first.tap()
 assert 'Lilac' in p.locator('.receipt').inner_text()
 tap('The Petal Archive','Necklace')
 hold('Cable',True)
 assert not p.locator('.editingChoices').count()
 for width in (320,360,390,430,1024):
  p.set_viewport_size({'width':width,'height':760})
  tap('Edit choices','Delete Cable','Cancel','Done editing')
 p.emulate_media(reduced_motion='reduce')
 tap('Edit choices')
 assert button('Delete Cable').evaluate("e=>getComputedStyle(e).animationName")=='none'
 tap('Delete Cable','Cancel','Done editing')
 print('Choice edit passed')
