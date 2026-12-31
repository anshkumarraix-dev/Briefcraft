"""Use a test build with PUBLIC_SUPABASE_URL=https://fixture.supabase.co and a synthetic publishable key."""
from playwright.sync_api import sync_playwright
from uuid import uuid4
import os,time
from pathlib import Path
out=Path(os.getenv("RESULTS","validation/rooms"));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'))
 for w in [1440,390,320]:
  p=b.new_page(viewport={'width':w,'height':880})
  p.set_default_timeout(5000);p.on("dialog",lambda d:d.accept())
  reviews=[];ticket=str(uuid4());errors=[]
  p.on("pageerror",lambda e:errors.append(str(e)))
  def handler(route):
   r=route.request
   headers={'Access-Control-Allow-Origin':'http://localhost:5173','Access-Control-Allow-Methods':'POST, GET, OPTIONS','Access-Control-Allow-Headers':r.headers.get('access-control-request-headers','*')}
   if r.method=='OPTIONS':return route.fulfill(status=204,headers=headers)
   name=r.url.split('/')[-1];payload=r.post_data_json
   if name=='signup':res={'access_token':'synthetic','token_type':'bearer','expires_in':3600,'expires_at':int(time.time())+3600,'refresh_token':'fixture','user':{'id':str(uuid4()),'is_anonymous':True}}
   elif name=='pact_publish':
    assert list(payload)==['body'] and 'PRIVATE_MARKER' not in payload['body']
    reviews.append(dict(id=str(uuid4()),document=payload['body'],expires_at="2027-01-05T10:00:00Z"))
    res=ticket
   elif name=='pact_view':res=reviews if payload['code']==ticket else []
   elif name=='pact_respond':
    assert payload['code']==ticket
    reviews[0].update(note=payload['commentary'],decision=payload['answer']);res=True
   elif name=='pact_reviews':res=reviews
   elif name=='pact_revoke':reviews.clear();res=True
   else:raise ValueError(name)
   route.fulfill(json=res,headers=headers)
  p.route('https://fixture.supabase.co/**',handler)
  def click(n):p.get_by_role('button',name=n,exact=True).click()
  p.goto("http://localhost:5173");click("Got it")
  p.get_by_label('Client request').fill("Create a gallery. Internal: PRIVATE_MARKER.")
  click('Create brief');click('Client preview')
  assert not reviews
  p.get_by_text("Share for client review").click();click("Create review link")
  link=p.get_by_label('Review link').input_value();assert link.endswith(ticket)
  p.goto('about:blank');p.goto(link)
  p.get_by_text('Your decision',exact=False).first.wait_for()
  assert ticket not in p.url and "PRIVATE_MARKER" not in p.locator('body').inner_text()
  p.locator('select').select_option('Revise');assert p.get_by_role('button',name="Send response").is_disabled()
  p.locator('textarea').fill('Please revise the date')
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.screenshot(path=out/f'{w}-room.png',full_page=True)
  click('Send response');p.get_by_text('Response recorded',exact=False).wait_for()
  p.goto("http://localhost:5173");click("Projects");p.get_by_text("Responses",exact=True).click();click("Refresh responses")
  p.get_by_text('Please revise the date',exact=False).wait_for();click("Revoke and delete")
  p.get_by_text('No online reviews yet.',exact=False).wait_for()
  assert not reviews and not errors,errors
  print("PASS publish, view, request revision, refresh and delete (mock)",w)
  p.close()
 b.close()
