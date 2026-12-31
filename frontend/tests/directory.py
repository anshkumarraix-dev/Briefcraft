"""Browser contract test. Intercepted Supabase responses only, no hosted data."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,time,json
from datetime import datetime, timezone
from uuid import uuid4
out=Path('validation/cloud')
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'))
 for width in (1366,390):
  calls=[];errors=[];clients=[];versions=[]
  page=browser.new_page(viewport={'width':width,'height':880})
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('dialog',lambda d:d.accept())
  page.set_default_timeout(6000)
  def request(route):
   req=route.request
   url=req.url;method=req.method
   headers={'Access-Control-Allow-Origin':'http://localhost:5173','Access-Control-Allow-Methods':'POST, GET, PATCH, DELETE, OPTIONS','Access-Control-Allow-Headers':req.headers.get('access-control-request-headers','*')}
   if method=='OPTIONS':return route.fulfill(status=204,headers=headers)
   calls.append((url.split('?')[0].split('/')[-1],method))
   data=req.post_data_json if req.post_data else {}
   if '/auth/v1/signup' in url:
    result={'access_token':'synthetic','token_type':'bearer','expires_in':3600,'expires_at':int(time.time())+3600,'refresh_token':'fixture','user':{'id':str(uuid4()),'is_anonymous':True}}
   else:
    entries=clients if 'br_clients' in url else versions
    if method=='POST':
     result=dict(**data,id=str(uuid4()),created_at=datetime.now(timezone.utc).isoformat());entries.append(result)
    elif method=='PATCH':
     entries[0].update(data);result=entries[0]
    elif method=='DELETE':result=entries.pop()
    else:result=entries[0] if 'vnd.pgrst.object' in req.headers.get('accept','') else entries
   route.fulfill(json=result,headers=headers)
  page.route('https://fixture.supabase.co/**',request)
  page.goto('http://localhost:5173')
  page.get_by_role('button',name='Got it',exact=True).click()
  def click(s):page.get_by_role('button',name=s,exact=True).click()
  def shot(s):
   assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
   page.screenshot(path=out/f'{width}-{s}.png')
  click('Video production')
  click('Clients');shot('consent');assert not calls
  click('Connect private workspace')
  page.get_by_label('Client name or alias').fill('Studio 15')
  click('Add client')
  page.get_by_text('Client saved.',exact=True).wait_for()
  assert clients and not versions
  click('Edit details');page.get_by_label('Client name or alias').fill('Studio 16');click('Update client')
  page.get_by_role('dialog').get_by_role('checkbox').check();click('Save version')
  page.get_by_text('Version saved.',exact=False).wait_for()
  assert len(versions)==1 and 'launch video' in versions[0]['snapshot']['source']
  shot('saved');click('Close clients')
  page.reload();click('Clients');click('Connect private workspace')
  page.get_by_role('button',name='Studio 16',exact=False).click()
  page.get_by_role('dialog').get_by_role('button',name='Video production',exact=False).click()
  page.get_by_role('heading',name='Video production',exact=True).wait_for()
  assert sum(k=='signup' for k,_ in calls)==1
  click('Clients');page.get_by_role('button',name='Studio 16',exact=False).click()
  click('Delete version');page.get_by_text('Version deleted.').wait_for()
  click('Delete client');page.get_by_text('Client and versions deleted.').wait_for()
  assert not clients and not versions and not errors,errors
  print('PASS intercepted directory workflow',width,calls)
  page.close()
 browser.close()
