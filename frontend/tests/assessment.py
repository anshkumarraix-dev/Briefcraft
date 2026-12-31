"""Offline integration check. Run with local front-end built with PUBLIC_API=http://localhost:8000.
No live provider or database is used. Run in full project only."""
from pathlib import Path
import os,sys,threading
from unittest.mock import patch
import httpx,uvicorn
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"backend"))
import main as api
real=httpx.AsyncClient
out=Path(os.environ.get("RESULTS","validation/assessment"));out.mkdir(exist_ok=True,parents=True)
scenario=403
def provider(req):
 if scenario==0:raise httpx.ReadTimeout('unavailable')
 return httpx.Response(scenario,text="private diagnostic")
def client(**kwargs):return real(transport=httpx.MockTransport(provider),**kwargs)
api.LIMIT=5;api.MODEL="gemini-fixture"
server=uvicorn.Server(uvicorn.Config(api.app,port=8000,host="127.0.0.1",log_level="error"))
with patch.object(api,"reserve",return_value=True),patch.object(httpx,"AsyncClient",side_effect=client),sync_playwright() as pw:
 t=threading.Thread(target=server.run,daemon=True);t.start()
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'))
 try:
  for scenario in (-1,403,429,0,500):
   api.KEY="" if scenario<0 else "fixture"
   api.calls.clear()
   w=390 if scenario==429 else 1366
   p=b.new_page(viewport={"width":w,"height":870})
   p.set_default_timeout(4500)
   observed=[]
   p.on("response",lambda r:observed.append(r.status) if r.url.endswith("/analyze") and r.request.method=="POST" else None)
   p.goto("http://localhost:5173")
   def click(s):p.get_by_role("button",name=s,exact=True).click()
   click("Got it")
   p.get_by_label("Client request").fill("Create a booking website. Add a contact form. Make it modern. Budget ₹15000.")
   click("Create brief")
   p.get_by_text("Basic assessment · extended review unavailable",exact=True).wait_for()
   assert observed==[503 if scenario<0 else 429 if scenario==429 else 502],observed
   assert "contact form" in p.locator(".evidence").inner_text()
   assert not any(z in p.locator("body").inner_text() for z in ["Gemini","Google","Supabase","private diagnostic"])
   p.locator('.point button[aria-label^="Edit"]').first.click()
   assert p.locator("dialog[open] textarea").first.is_editable()
   click("Cancel")
   print("PASS",scenario,observed,"editable fallback")
   p.close()
 finally:
  server.should_exit=True;t.join(3);b.close()
