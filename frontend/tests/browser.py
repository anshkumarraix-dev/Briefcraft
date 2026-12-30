"""Run against local frontend and API, with provider disabled."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('RESULTS','../../qa'))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
 errors=[]
 for width in [1366,390,320]:
  page=b.new_page(viewport={'width':width,'height':850},reduced_motion='reduce' if width==320 else 'no-preference')
  page.set_default_timeout(3000)
  page.on("pageerror",lambda e:errors.append(str(e)))
  requests=[]
  page.on('request',lambda r:requests.append(r.url) if r.method=='POST' else None)
  page.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw new Error('denied')}}})")
  page.goto('http://localhost:5173')
  page.on('dialog',lambda m:m.accept())
  def click(n):page.get_by_role('button',name=n,exact=True).click()
  def snap(n):
   page.screenshot(path=out/f'{width}-{n}.png',full_page=True)
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,n)
   if width==1366 and os.getenv("AXE"):
    if not page.evaluate('!!window.axe'):page.add_script_tag(path=os.environ['AXE'])
    violations=page.evaluate('async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(x=>x.target)])')
    print(n,violations)
    (out/f'axe-{n}.json').write_text(json.dumps(violations))
  snap('empty')
  click('Create brief');snap('error')
  click('Try Olive & Co.');snap('filled')
  click('Edit Keep it under ₹25,000');snap('edit');click('Cancel')
  click('Review options');snap('lab')
  page.get_by_label('Decision recorded by reviewer').fill('Collect the deposit in person only')
  click('Apply decision');click('Client preview');snap('preview')
  assert 'in person only' in page.locator('pre').inner_text()
  click('Undo');assert 'decisions pending' in page.locator('pre').inner_text()
  click('New brief')
  page.get_by_label('Client request').fill('Add a contact form. Visitors should get confirmation. Internal: PRIVATE_MARKER. Budget $499.99.')
  click('Create brief');click('Review options')
  page.get_by_label('Decision recorded by reviewer').fill('No confirmation needed. Remove it.')
  page.get_by_label('Outcome').select_option('Remove')
  click('Apply decision');click('Client preview')
  txt=page.locator('pre').inner_text()
  assert 'confirmation' not in txt.lower() and 'PRIVATE_MARKER' not in txt and '$499.99' in txt and 'contact form' in txt,txt
  page.pdf(path=out/f'{width}.pdf')
  click('Copy brief')
  assert page.get_by_label('Copy manually').input_value()==txt
  click('Questions');assert not requests
  click('Brief')
  if width<760:click('Request')
  if page.get_by_text('Optional Gemini questions').count():
   click('Optional Gemini questions')
   assert 'PRIVATE_MARKER' not in page.get_by_label('Outgoing text').input_value()
   page.get_by_role('checkbox').check()
   with page.expect_response('**/api/v1/analyze') as res:click('Send for questions')
   assert res.value.status==503,res.value.status
   page.get_by_text('Online review unavailable.',exact=False).wait_for()
  click('New brief')
  page.get_by_label('Client request').fill('Add login. No login. Add a gallery.')
  click('Create brief');click('Review options')
  page.get_by_label('Decision recorded by reviewer').fill('We are unsure. Please wait.')
  assert page.get_by_text('Apply decision',exact=True).is_disabled()
  page.get_by_label('Decision recorded by reviewer').fill('Include login')
  click('Apply decision')
  with page.expect_download() as dl:click('Save privately')
  target=out/f'{width}-project.json'
  dl.value.save_as(target)
  click('New brief')
  page.locator('input[type=file]').set_input_files(target.resolve())
  click('Client preview')
  proof=page.locator('pre').inner_text()
  assert 'No login' not in proof and 'Include login' in proof and 'gallery' in proof
  click('New brief')
  page.get_by_label('Client request').fill('Build a website. No online payments.')
  click('Create brief');click('Add work')
  page.get_by_label('Brief wording').fill('online payments')
  click('Save item')
  assert page.get_by_role('dialog').is_visible()
  click('Cancel')
  click('ScopeLab')
  page.get_by_text('Compare a new request').click()
  page.get_by_label('Follow-up message').fill('Add online payments.')
  page.get_by_text('Rebuild draft').click()
  click('Questions')
  assert 'payment' in page.locator('pre').inner_text().lower()
  print('PASS',width)
  page.close()
 b.close()
 assert not errors,errors
