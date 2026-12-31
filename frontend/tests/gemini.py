"""Synthetic review contract. No external calls or key required."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
out=Path(os.getenv("RESULTS","validation/gemini"))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM","/usr/bin/chromium"))
 for width in (1366,390):
  p=b.new_page(viewport=dict(width=width,height=850),reduced_motion="reduce")
  p.set_default_timeout(4000)
  sent=[]
  def intercept(route):
   body=route.request.post_data_json
   sent.append(body)
   route.fulfill(headers={"Access-Control-Allow-Origin":"http://localhost:5173"},json=dict(
    schemaVersion=1,comparedDraft=True,operationId=body["operationId"],sourceId="s1",sourceRevision=1,partial=False,
    findings=[dict(id="a",status="unclear",quote="gallery")],
    questions=[dict(findingIds=["a"],text="Who supplies the gallery photos?")]))
  p.route("**/api/v1/analyze",intercept)
  def click(n):p.get_by_role("button",name=n,exact=True).click()
  p.goto("http://localhost:5173")
  click("Got it")
  p.get_by_label("Client request").fill("Add a gallery. Design a logo. Internal: private marker.")
  assert not sent
  click("Create brief")
  p.get_by_text("Pactlume Intelligence · partial review",exact=False).wait_for()
  assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
  p.screenshot(path=out/f"{width}-review.png",full_page=True)
  click("Questions")
  item=p.get_by_role("checkbox",name="Suggested question",exact=False)
  item.wait_for()
  assert item.is_checked()
  assert len(sent)==1 and sent[0]["consent"] is True
  assert "gallery" in sent[0]["localDraft"]["text"]
  assert "marker" not in str(sent) and "logo" in str(sent)
  item.uncheck()
  assert "Who supplies" not in p.locator("main pre").inner_text()
  item.check()
  assert "Who supplies" in p.locator("main pre").inner_text()
  print("PASS simulated second pass",width)
  p.close()
 b.close()
