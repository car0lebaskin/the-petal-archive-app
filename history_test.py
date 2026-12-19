import os, http.server, threading, functools, csv, uuid
from datetime import date, timedelta
from playwright.sync_api import sync_playwright

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0),
    functools.partial(http.server.SimpleHTTPRequestHandler, directory="dist"))
threading.Thread(target=server.serve_forever, daemon=True).start()

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"), args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width":360,"height":780},has_touch=True,is_mobile=True,
                        timezone_id="America/Los_Angeles", accept_downloads=True)
    p = ctx.new_page()
    errors = []
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.set_default_timeout(5000)
    p.goto("http://127.0.0.1:"+str(server.server_port)+"/")
    p.evaluate("navigator.serviceWorker.ready.then(()=>true)")
    active = date.fromisoformat(p.evaluate("new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kuala_Lumpur'})"))
    yesterday, empty, older = [str(active-timedelta(days=n)) for n in (1,3,7)]
    active = str(active)
    rows = []
    def add(d,amount,payment,category,hr,**extra):
        rows.append(dict(id=str(uuid.uuid4()),date=d,time=active+f'T0{hr}:05:00Z',
                         payment=payment,location='The Campus' if hr%2 else 'BSC',
                         eventName='City Market',organiser='Team',items=[dict(
                         lineId=str(uuid.uuid4()),category=category,cents=amount,extras=[])],**extra))
    add(active,8900,'Cash','Ring',5)
    add(yesterday,9500,'Card','Necklace',1)
    add(yesterday,10500,'Grab / QR','Pendant',2)
    add(yesterday,500,'Cash','Charm',3,voided=True)
    add(yesterday,99900,'Card','Pendant',4,voided=True,deleted=True)
    add(older,4900,'Cash','Bangle',0)
    state = dict(days={d:d+'T12:00:00Z' for d in (yesterday,empty,older)},dayRev=5,activeDay=active)
    p.evaluate("""async ([rows,state])=>{
      localStorage.setItem('tpa-days',JSON.stringify(state))
      localStorage.setItem('tpa-trading',JSON.stringify(state.activeDay))
      const db=await new Promise(resolve=>{const q=indexedDB.open('petal-counter'); q.onsuccess=()=>resolve(q.result)})
      const tx=db.transaction('sales','readwrite')
      rows.forEach(r=>tx.objectStore('sales').put(r))
      await new Promise(resolve=>tx.oncomplete=resolve)
      db.close()
    }""",[rows,state])
    ctx.set_offline(True)
    p.reload()
    def tap(*names):
        for name in names:
            p.get_by_role('button',name=name,exact=True).first.tap()
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),name
    def total(value):
        p.locator('.hero .amount').filter(has_text=str(value)).wait_for()
    total(89)
    tap('Insights','Day','Yesterday')
    picker = p.get_by_label('Sales date',exact=True)
    assert picker.input_value()==yesterday
    total(200)
    assert 'Closed' in p.locator('.hero').inner_text()
    assert not p.locator('.paymentLink').count()
    assert p.locator('.receipt').count()==3
    assert 'RM 95' in p.locator('.reportPayments').inner_text()
    assert 'RM 105' in p.locator('.reportPayments').inner_text()
    assert 'RM 0' in p.locator('.reportPayments').inner_text()
    assert 'RM 49' in picker.inner_text()
    sort = p.get_by_label('Sort sales')
    def sequence():
        return p.locator('.saleNumber').all_inner_texts()
    assert sequence()==['#3','#2','#1']
    for mode, nums in [('oldest','123'),('type','312'),('payment','132'),('low','312'),('high','213'),('latest','321')]:
        sort.select_option(mode)
        assert sequence()==['#'+n for n in nums],(mode, sequence())
    sort.select_option('oldest')
    for w in [320,360,390,430,960]:
        p.set_viewport_size({'width':w,'height':800})
        p.wait_for_timeout(180)
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
    p.set_viewport_size({'width':360,'height':780})
    p.locator('.receipt summary').filter(has_text='Necklace').tap()
    assert not p.get_by_role('button',name='Edit sale',exact=True).count()
    with p.expect_download() as event:tap('Export CSV')
    with event.value.path().open(encoding='utf-8-sig') as f:
        data = list(csv.DictReader(f))
    assert [r['Sale number'] for r in data]==['1','2','3']
    assert len(data)==3 and all(r['Date']==yesterday for r in data)
    assert len([r for r in data if r['Status']=='Void'])==1
    tap('Breakdown')
    assert p.locator('.charts').count()==1 and not p.locator('.receipt').count()
    tap('Sales list')
    p.locator('.receiptFilters summary').tap()
    p.get_by_placeholder('Sale #, piece, place or payment').fill('#2')
    assert sequence()==['#2']
    p.get_by_placeholder('Sale #, piece, place or payment').fill('Necklace')
    assert p.locator('.receipt').count()==1
    tap('Previous trading day')
    assert picker.input_value()==empty
    p.get_by_text('No sales recorded for this date.').wait_for()
    tap('Previous trading day')
    total(49)
    assert p.locator('.receipt').count()==1
    tap('Next trading day')
    assert picker.input_value()==empty
    picker.select_option(yesterday)
    total(200)
    tap('Active day')
    total(89)
    tap('Yesterday','Sale')
    total(89)
    assert p.evaluate("JSON.parse(localStorage.getItem('tpa-days'))")==state
    assert p.evaluate("JSON.parse(localStorage.getItem('tpa-trading'))")==active
    tap('Manage sales')
    assert picker.input_value()==active
    tap('Yesterday')
    total(200)
    assert sort.input_value()=='oldest'
    tap('Active day')
    assert sequence()==['#1']
    # Historical receipts can be viewed before the first full edit.
    p.locator('.receipt summary').first.tap()
    tap('Edit sale')
    save = p.get_by_role('button',name='Save changes · RM 89',exact=True)
    assert save.is_disabled()
    tap('F','Malay','30s')
    assert save.is_enabled()
    tap('Save changes · RM 89')
    p.get_by_text('Sale updated · RM 89').wait_for()
    assert not errors,errors
    print("Daily history, offline navigation, receipts, export and locked dates passed")
