"""Run against the built site on localhost:5173."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path("validation/photos")
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"))
    for width in (1366,390,320):
        page=browser.new_page(viewport=dict(width=width,height=860),has_touch=width<500)
        page.set_default_timeout(5000)
        page.goto('http://localhost:5173')
        page.get_by_role('button',name='Got it',exact=True).click()
        page.on('dialog',lambda dialog:dialog.accept())
        def click(name):
            page.get_by_role('button',name=name,exact=True).click()
        for i,name in enumerate(['Olive & Co.','Restaurant','Workshop','Catalogue']):
            click('Browse visual examples')
            click('Preview '+name)
            page.get_by_text('Try '+name).wait_for()
            page.evaluate('async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images,i=>i.decode()));await Promise.allSettled(document.getAnimations().map(a=>a.finished))}')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && Array.from(document.images).filter(i=>i.src.endsWith(".webp")).length===5 && Array.from(document.images).every(i=>i.naturalWidth>0 && (i.src.endsWith(".webp")||i.src.endsWith("beacon.svg")))')
            if i==0 or width==1366:page.screenshot(path=out/f'{width}-{i}.png',full_page=True)
            click('Try '+name)
            page.get_by_role('heading',name=name,exact=True).wait_for()
            click('Client preview')
            assert page.locator('main img').count()==0
            click('New brief')
        page.get_by_label('Client request').fill('Create a logo.')
        page.get_by_text('Live outline',exact=False).wait_for()
        assert page.locator('main img').count()==0
        print('PASS',width)
        page.close()
    browser.close()
