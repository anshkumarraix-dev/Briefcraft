"""Local plan and privacy flows. Set CHROMIUM and optional AXE, RESULTS."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('RESULTS','validation/pactlume'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"))
 for width in [1440,390,320]:
  errors=[];requests=[]
  p=b.new_page(viewport={"width":width,"height":950},permissions=["clipboard-write","clipboard-read"])
  p.on('pageerror',lambda x:errors.append(str(x)))
  p.on('request',lambda r:requests.append(r.url) if r.method=='POST' else None)
  p.on('dialog',lambda d:d.accept())
  p.set_default_timeout(4000)
  p.goto("http://localhost:5173")
  def click(n):p.get_by_role('button',name=n,exact=True).click()
  def field(n):return p.get_by_label(n,exact=True)
  def shot(n):
   p.evaluate("document.fonts.ready");p.evaluate("window.scrollTo(0,0)");p.wait_for_timeout(450)
   assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"),(width,n)
   p.screenshot(path=out/f"{width}-{n}.png",full_page=True,animations='disabled')
  click('Got it');p.mouse.click(1,1);shot('intake')
  field("Client request").fill("Create a booking website for Ashwood Studio. Add a contact form. No payments. Integrate Stripe. Budget ₹15,000.")
  click("Create brief")
  p.locator(".point").first.locator(".tracePoint").click()
  if width<760:p.locator('.switch button').last.click()
  shot('xray')
  assert "payment" in p.locator('.queue').first.inner_text().lower()
  click('Compare plans')
  for k,v in [('Selling rate / hour','1000'),('Budget cap','15000'),('Hours / week','12'),('Internal cost / hour','500'),('Fixed expenses','3000'),('Target margin %','40'),('Effort 1','8'),('Effort 2','16'),('Deliverable 1','Booking request form'),('Deliverable 2','Live slot confirmation')]:field(k).fill(v)
  field('Dependency 2').select_option('1')
  field("Include item 1").uncheck()
  assert "needs" in p.locator('.scenario').inner_text()
  field("Include item 1").check();field("Include item 2").uncheck()
  t=p.locator('.scenario').inner_text()
  assert all(x in t for x in ['37.5%','24,000','8,000','over budget','remaining']),t
  shot('plans')
  if os.getenv('AXE'):
   p.add_script_tag(path=os.environ['AXE'])
   print('axe plans',width,p.evaluate('async()=> (await axe.run()).violations.map(x=>[x.id,x.nodes.map(n=>n.target)])'))
  p.locator('.scenario summary').first.click()
  click('Copy option')
  text=p.evaluate('navigator.clipboard.readText()')
  assert "24000" in text and "margin" not in text and "3000" not in text
  field("Project stage").select_option("Completed");field("Actual hours").fill("28")
  click("Projects")
  p.get_by_role("dialog").get_by_role("checkbox").check()
  click("Save version here")
  p.get_by_text("Insights · saved versions").click()
  assert "4.00 h variance" in p.get_by_role("dialog").inner_text()
  click("Close");click("Client preview")
  assert "3000" not in p.locator(".proof").first.inner_text()
  assert not errors and not requests,(errors,requests)
  print("PASS plan, variance, privacy",width)
  p.close()
 b.close()
