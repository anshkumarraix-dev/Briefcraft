from playwright.sync_api import sync_playwright
from pathlib import Path
import os
out=Path('validation')
out.mkdir(exist_ok=True)
cases=[
('quote','Design a logo. Deliver 3 posters. Budget $349.95. Deadline: 4 April. No animations.'),
('cancel','Create a booking form. Send a confirmation email. Actually, cancel the confirmation email.'),
('price','Design a logo. Our budget is ₹15,000, but we can stretch to ₹18,000 if printing is included.'),
('private','Create a menu. Budget ₹30,000 (internal only: our cost is ₹8,000). No online payments.'),
('date','Build a landing page. Deadline: 8 March. Deadline: 15 March.'),
('hindi','Mujhe ek website chahiye. Payment gateway nahi chahiye. Budget ₹30,000.'),
('new','Create a portfolio. Include a gallery. No online payments.'),
('single','Create a shop for ₹40,000 or ₹55,000 including delivery.'),
('repeat','We need a logo and 4 posters. Launch by 1 June. Please do not include printing.'),
('reply','Add a contact form. Visitors should get confirmation. Internal: our margin is 42%.')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
 for width in [1366,390]:
  page=b.new_page(viewport={'width':width,'height':830},has_touch=width==390)
  page.set_default_timeout(4000)
  page.on('dialog',lambda dialog:dialog.accept())
  page.on('pageerror',lambda e:print('PAGE ERROR',e))
  page.on('request',lambda r:print('POST',r.url) if r.method=='POST' else None)
  def fixture(route):
   req=route.request.post_data_json
   route.fulfill(headers={"Access-Control-Allow-Origin":"http://localhost:5173"},json=dict(schemaVersion=1,comparedDraft=True,operationId=req["operationId"],sourceId="s1",sourceRevision=1,partial=False,findings=[],questions=[]))
  page.route("**/api/v1/analyze",fixture)
  page.goto('http://localhost:5173')
  page.get_by_role('button',name='Got it',exact=True).click()
  def click(t):page.get_by_role('button',name=t,exact=True).click()
  def snap(n):
   page.evaluate('async()=>{await document.fonts.ready; await Promise.allSettled(document.getAnimations().map(a=>a.finished))}')
   page.screenshot(path=out/f'{width}-{n}.png',full_page=True)
   if page.evaluate('document.documentElement.scrollWidth>innerWidth'):print('overflow',width,n)
  snap('first')
  for name,v in cases:
   if width==390 and name not in ['quote','date','reply']:continue
   page.get_by_label('Client request').fill(v)
   if name=='quote':snap('typing')
   click('Create brief')
   page.locator("dialog[open]").wait_for(state="hidden")
   if name in ['price','date','reply','private','quote']:snap(name)
   click('Client preview')
   print(name,page.locator('main pre').inner_text(),flush=True)
   if name in ['private','cancel','quote','price']:page.pdf(path=out/f'{width}-{name}.pdf')
   if name=='quote':
    assert 'Draft' in page.locator('main pre').inner_text()
    page.get_by_label('I checked the scope',exact=False).check()
    assert 'Reviewed by preparer' in page.locator('main pre').inner_text()
    snap('confirmed')
   if name=='date':
    click('ScopeLab');snap('options')
    page.get_by_label('Decision recorded by reviewer').fill('Launch on 15 March')
    click('Apply decision');click('Client preview')
    print('AFTER',page.locator('main pre').inner_text(),flush=True)
    with page.expect_download() as dl:click('Save privately')
    file=out/f'{width}-private.json'
    dl.value.save_as(file)
    click('New brief');page.locator('input[type=file]').set_input_files(file.resolve())
    click('Client preview');print('REOPEN',page.locator('main pre').inner_text())
    click('ScopeLab');page.get_by_label('Follow-up message').fill('Add a gallery.')
    snap('followup');click('Apply follow-up');click('Client preview');print('AFTER FOLLOWUP',page.locator('main pre').inner_text(),flush=True)
    proof=page.locator('main pre').inner_text()
    assert '15 March' in proof and '8 March' not in proof and 'gallery' in proof
   if name=='reply':
    click('ScopeLab')
    page.get_by_label('Decision recorded by reviewer').fill('No confirmation needed. Remove it.')
    page.get_by_label('Outcome').select_option('Remove')
    click('Apply decision');click('Client preview');print('REMOVAL',page.locator('main pre').inner_text())
   click('New brief')
  page.close()
 b.close()
