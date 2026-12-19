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
 for category in ('Ring','Earring','Bangle','Bracelet','Charm','Necklace','Pendant','Chain','Coaster'):
  tap(category)
  styles=[s for s in p.locator('.rail small').all_text_contents() if 'style' in s.lower()]
  assert styles==([category+' style'] if category in ('Ring','Earring','Bangle') else []),category
  if category=='Bangle':
   assert p.locator('.group h3').first.inner_text()=='Bangle style'
   tap('Open link')
   assert p.locator('.rail [aria-current]').inner_text().startswith('Shape')
  tap('Exit')
 tap('Set place','The Campus','Save details','Necklace','Snake','Oval','Plain','STG','P','Blue')
 assert 'Add-ons' not in p.locator('.rail').inner_text()
 tap('Done')
 tap('F','Malay','30s','Cash','95','Add-on')
 shot('types')
 assert len(p.locator('dialog[open] .grid button').all_text_contents())==9
 tap('Pendant','Cancel item')
 tap('Add-on','Bangle','Curb','Round','Plain','STG','P','Blue','Done')
 assert p.locator('.linked .priceMatch').inner_text()=='115'
 p.get_by_role('button',name='Remove',exact=True).last.tap()
 assert p.locator('.piece').count()==1
 tap('Add separate item','Charm')
 assert 'Add-on' not in p.locator('.editor').inner_text()
 fields=p.locator('.rail small').all_text_contents()
 assert fields[0]=='Shape' and 'Style' not in fields
 tap('Exit','Resume sale · 1 item','Add-on','Charm')
 assert fields==p.locator('.rail small').all_text_contents()
 tap('Cancel item','Add-on')
 tap('Pendant','Round','Plain','STU','MOP','Yellow','Done','75')
 shot('priced')
 p.reload()
 tap('Resume sale · 2 items','Save sale · RM 170')
 p.get_by_text('Saved on this phone · RM 170').wait_for()
 tap('Manage sales')
 p.locator('.receipt summary').first.tap()
 p.locator('.receipt').first.evaluate("e=>e.scrollIntoView({block:'start'})")
 shot('bill')
 assert 'RM 75' in p.locator('.receipt').inner_text()
 with p.expect_download() as dl:tap('Export CSV')
 import csv
 data=list(csv.DictReader(dl.value.path().read_text(encoding='utf-8-sig').splitlines()))
 assert len(data)==2 and sum(float(r['Final price RM']) for r in data)==170
 assert data[1]['Linked line ID']==data[0]['Line ID'] and data[1]['Attached to']=='Necklace'
 assert [data[1][key] for key in ['Shape','Series','Metal','Base','Flower']]==['Round','Plain','STU','MOP','Yellow']
 tap('Insights')
 p.locator('.upsell').evaluate("e=>e.scrollIntoView({block:'start'})")
 shot('up')
 print(p.locator('.upsell').inner_text())
 assert 'RM 75' in p.locator('.upsell').inner_text() and 'Necklace → Pendant' in p.locator('.upsell').inner_text()
 for w in (320,354,390,430,1024):
  p.set_viewport_size({'width':w,'height':800})
  p.get_by_label('Product breakdown').select_option('Add-ons')
  p.get_by_label('Customer breakdown').select_option('Gender')
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 p.set_viewport_size({'width':360,'height':760})
 tap('Sale','Manage sales')
 p.locator('.receipt summary').first.tap()
 tap('Edit sale','Copy')
 assert p.locator('.piece').count()==3
 assert p.locator('.linked').count()==1
 assert p.locator('.linked .extraFlag,.linked [aria-label="Copy"]').count()==0
 assert p.locator('.extraFlag').count()==2
 p.locator('.relink summary').tap()
 p.locator('.relink select').select_option(index=1)
 assert p.locator('.parentLabel').last.inner_text().startswith('Add-on for 2.')
 p.locator('.relink summary').tap()
 p.locator('.relink select').select_option(index=0)
 p.on('dialog',lambda d:d.accept())
 p.get_by_role('button',name='Remove',exact=True).last.tap()
 assert p.locator('.piece').count()==2
 tap('Add-on','Charm','Round','Alphabet','STG','P','A','Done','30','Save changes · RM 200')
 p.get_by_text('Sale updated · RM 200').wait_for()
 assert 'RM 105' in p.locator('.upsell').inner_text()
 print('Passed')
