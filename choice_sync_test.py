"""Exercise shared visibility in independent phone profiles with a synthetic family."""
import functools, http.server, os, threading
from playwright.sync_api import sync_playwright

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0),
    functools.partial(http.server.SimpleHTTPRequestHandler, directory="dist"))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = "http://127.0.0.1:" + str(server.server_port) + "/"
code = "a" * 32
shared = {}
rev = 0
requests = []
errors = []
failed = False

def serve(route):
    global rev
    q = route.request.post_data_json
    if q['access_code'] != code:
        return route.fulfill(status=403, json={})
    if 'market_changes' in q:
        return route.fulfill(json={'markets': []})
    if 'price_changes' in q:
        return route.fulfill(json={'prices': []})
    assert q['changes'] == []
    state = dict(records=[],cursor=0,more=False,days={},dayRev=0,activeDay=None)
    if 'choice_changes' in q:
        if failed:
            return route.fulfill(status=502,json={})
        requests.append(q)
        for row in q['choice_changes']:
            k = (row['field'],row['name'].lower().strip())
            if k not in shared or shared[k]['version'] < row['version']:
                shared[k] = row
                rev += 1
        if q['choice_rev'] != rev or q['choice_changes']:
            state['choices'] = list(shared.values())
        state['choiceRev'] = rev
    route.fulfill(json=state)

def btn(p,name):
    return p.get_by_role('button',name=name,exact=True)

def tap(p,*names):
    for name in names:
        btn(p,name).tap()
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")

def wake(p):
    p.evaluate("window.dispatchEvent(new Event('online'))")

def synced(p):
    p.wait_for_function("() => JSON.parse(localStorage.getItem('tpa-product-choices-v2'))?.pending.length===0")

def phone(old=None):
    ctx = b.new_context(viewport={'width':360,'height':760},has_touch=True,is_mobile=True,reduced_motion='reduce',service_workers='block')
    ctx.route('**/api/family',serve)
    p = ctx.new_page()
    p.set_default_timeout(6000)
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(url+"manifest.json")
    if old:
        p.evaluate("prefs=>localStorage.setItem('tpa-product-choices-v1',JSON.stringify(prefs))",old)
    p.goto(url)
    tap(p,'Insights','Connect family sync')
    p.get_by_placeholder('Paste the code').fill(code)
    tap(p,'Connect and sync')
    btn(p,'Family synced').wait_for()
    tap(p,'Sale','Necklace')
    return p

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"),args=['--no-sandbox'])
    one=phone({'chain':{'removed':['Cable']}})
    synced(one)
    two=phone()
    btn(two,'Cable').wait_for(state='hidden')
    tap(one,'Edit choices','Delete Snake')
    one.get_by_text('all connected phones',exact=False).last.wait_for()
    one.screenshot(path='/tmp/choices/confirm.png')
    tap(one,'Yes, delete')
    synced(one)
    # No manual reload. The open second phone updates on its normal polling interval.
    btn(two,'Snake').wait_for(state='hidden',timeout=14000)
    tap(two,'Edit choices','Restore Snake','Restore Cable')
    synced(two)
    wake(one)
    btn(one,'Delete Cable').wait_for()
    btn(one,'Delete Snake').wait_for()
    assert not shared['chain','snake']['hidden']
    # Drag in edit mode, then check sync without reloading the receiving phone.
    touch_sessions={p:p.context.new_cdp_session(p) for p in (one,two)}
    def drag(page,source,target,hold=False):
        c=touch_sessions[page]
        def touch(kind,box=None):
            pts=[] if not box else [dict(x=box['x']+box['width']/2, y=box['y']+box['height']/2)]
            c.send("Input.dispatchTouchEvent",dict(type=kind,touchPoints=pts))
        btn(page,source).evaluate("e=>e.scrollIntoView({block:'nearest'})")
        page.wait_for_timeout(280)
        touch('touchStart',btn(page,source).bounding_box())
        if hold:page.wait_for_timeout(680)
        touch('touchMove',btn(page,target).bounding_box())
        page.wait_for_timeout(100)
        assert page.locator('.dropChoice').count()==1
        touch('touchEnd')
        page.wait_for_timeout(200)
        assert not page.locator('dialog[open]').count()
    def first(page,value):
        page.wait_for_function("v=>document.querySelector('.choiceTile')?.dataset.choice===v",arg=value)
    drag(two,'Delete Snake','Delete Cable')
    first(two,'Snake')
    synced(two)
    wake(one)
    first(one,'Snake')
    tap(one,'Done editing')
    drag(one,'M-Paper','Delete Snake',True)
    first(one,'M-Paper')
    synced(one)
    wake(two)
    first(two,'M-Paper')
    two.context.set_offline(True)
    drag(two,'Delete Cable','Delete Snake')
    assert not two.evaluate("navigator.onLine")
    assert shared['order:chain','order']['order'][:3]==['M-Paper','Snake','Cable']
    tap(two,'Delete M-Paper','Yes, delete')
    two.get_by_text('Waiting to sync choices',exact=False).wait_for()
    assert ('chain','m-paper') not in shared
    two.goto('about:blank')
    two.context.set_offline(False)
    two.goto(url)
    synced(two)
    wake(one)
    btn(one,'Restore M-Paper').wait_for()
    first(one,'Cable')
    assert shared['order:chain','order']['order'][:3]==['M-Paper','Cable','Snake']
    tap(one,'Restore M-Paper')
    synced(one)
    three=phone({'chain':{'removed':['Snake','Cable','M-Paper']}})
    synced(three)
    for label in ('Snake','Cable','M-Paper'):
        btn(three,label).wait_for()
    first(three,'M-Paper')
    # A choice error must not stop the ordinary receipt sync path.
    failed=True
    tap(one,'Delete Cable','Yes, delete')
    one.locator('.family').filter(has_text='Choice sync pending').wait_for(state='attached')
    failed=False
    wake(one)
    synced(one)
    wake(three)
    btn(three,'Cable').wait_for(state='hidden')
    tap(three,'Exit','Ring','Edit choices','Delete Signet','Yes, delete')
    synced(three)
    wake(one)
    tap(one,'Done editing','Exit','Ring')
    btn(one,'Signet').wait_for(state='hidden')
    assert shared['style-Ring','signet']['hidden']
    # A removed built-in entered through Other must prompt on a paired phone.
    tap(one,'Exit','Necklace','Edit choices','Delete Kiss','Yes, delete','Done editing')
    synced(one)
    tap(three,'Done editing','Exit','Necklace')
    wake(three)
    btn(three,'Kiss').wait_for(state='hidden')
    tap(three,'Other')
    entry=three.get_by_label('Enter chain')
    entry.fill('  kiss  ')
    prompts=[]
    def restore(d):
        prompts.append(d.message)
        if len(prompts)==1:d.dismiss()
        else:d.accept()
    three.on('dialog',restore)
    tap(three,'Use')
    assert entry.is_visible() and shared['chain','kiss']['hidden']
    tap(three,'Use')
    assert len(prompts)==2 and 'Kiss' in prompts[0]
    assert three.locator('.rail strong').first.inner_text()=='Kiss'
    synced(three)
    wake(one)
    btn(one,'Kiss').wait_for()
    assert not shared['chain','kiss']['hidden']
    # New styles sync without saving a transaction and stay scoped to the category.
    tap(three,'Exit','Bangle','Other')
    three.get_by_label('Enter bangle style').fill('Kiss')
    tap(three,'Use')
    synced(three)
    wake(one)
    tap(one,'Exit','Bangle')
    btn(one,'Kiss').wait_for()
    assert shared['style-Bangle','kiss']['name']=='Kiss'
    tap(one,'Exit','Ring')
    assert not btn(one,'Kiss').count()
    assert not errors, errors
    assert all(q['changes']==[] for q in requests)
    print("Shared dragging, removals, restore, polling, legacy merge, offline recovery and retry passed.")
