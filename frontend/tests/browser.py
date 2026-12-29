"""Run against the built frontend with API configured and AI disabled."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out = Path(os.getenv('SHOTS','test-results'))
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None, args=['--no-sandbox'])
    for w,h in [(1360,850),(390,844),(320,700)]:
        p = browser.new_page(viewport={'width':w,'height':h})
        p.set_default_timeout(4000)
        bad, sends = [], []
        p.on('pageerror', lambda e:bad.append(str(e)))
        p.on('request',lambda r:sends.append(r.url) if r.method=='POST' else None)
        def shot(name):
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),name
            p.screenshot(path=str(out/f'{w}-{name}.png'))
        def click(text):
            p.get_by_role('button',name=text,exact=True).first.click()
        p.goto(os.getenv('APP_URL','http://localhost:5173'))
        p.get_by_label('Client request').wait_for()
        shot('empty')
        click('Review request →')
        expect(p.get_by_role('status')).to_contain_text('Enter')
        shot('error')
        click('Try an example')
        click('Review request →')
        shot('filled')
        p.get_by_label('Project title').fill('Kiln Studio · Website')
        field=p.get_by_label('Agreed work wording').first
        field.fill('Create the studio website')
        shot('editing')
        p.locator('.quote').first.click()
        expect(p.locator('mark')).to_contain_text('website')
        click('← Return to brief')
        click('Questions')
        click('Add reply')
        p.get_by_label('Exact client reply').fill('Email only')
        click('Preview change')
        click('Accept reply')
        click('Checks')
        expect(p.get_by_label('Acceptance check').last).to_have_value('Verify the approved reply: Email only')
        click('Undo')
        click('Export')
        expect(p.locator('pre')).to_contain_text('Create the studio website')
        expect(p.locator('pre')).not_to_contain_text('Email only')
        assert not sends
        p.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject()}})")
        click('Copy brief')
        assert 'Kiln Studio' in p.locator('#copy').input_value()
        click('Done')
        if w<801:click('Original')
        p.get_by_text('Optional AI review').click()
        p.get_by_label('Send this original',exact=False).check()
        with p.expect_response('**/api/v1/analyze') as info:click('Get second review')
        assert info.value.status==503
        expect(p.get_by_role('status')).to_contain_text('unavailable')
        assert len(sends)==1 and not bad,bad
        if w<801:click('Brief')
        expect(p.locator('pre')).to_contain_text('Kiln Studio')
        print(w,'OK')
        p.close()
    browser.close()

# Synthetic provider response exercises only the browser merge boundary.
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
    p=browser.new_page()
    p.set_default_timeout(5000)
    p.goto(os.getenv('APP_URL','http://localhost:5173'))
    pending=[]
    p.route('**/api/v1/analyze',lambda route: pending.append(route))
    def click(text):
        p.get_by_role('button',name=text,exact=True).first.click()
    def submit():
        p.get_by_label('Client request').fill('Create a lookbook. No checkout. Add filters if approved.')
        p.get_by_label('Client request').press('Control+Enter')
        p.get_by_text('Optional AI review').click()
        p.get_by_label('Send this original',exact=False).check()
        click('Get second review')
        for _ in range(50):
            if pending:break
            p.wait_for_timeout(25)
        return pending.pop()
    route=submit()
    p.get_by_label('Agreed work wording').fill('Deliver lookbook')
    route.fulfill(json=dict(operationId=route.request.post_data_json['operationId'],schemaVersion=1,
        sourceId='s1',sourceRevision=1,findings=[dict(id='f1',quote='lookbook',status='unclear')],
        questions=[dict(findingIds=['f1'],text='Which format?')],partial=False))
    expect(p.get_by_role('status')).to_contain_text('complete')
    click('Export')
    expect(p.locator('pre')).to_contain_text('Deliver lookbook')
    p.on('dialog',lambda d:d.accept())
    click('New brief')
    route=submit()
    click('New brief')
    route.fulfill(status=503)
    expect(p.get_by_label('Client request')).to_have_value('')
    click('Try an example')
    click('Start manually')
    p.locator('.paper').evaluate("""el=>{const range=document.createRange();range.setStart(el.firstChild,0);range.setEnd(el.firstChild,24);getSelection().removeAllRanges();getSelection().addRange(range)}""")
    click('+ Work')
    expect(p.locator('.quote')).to_have_count(1)
    print('Merge, reset and manual evidence OK')
    browser.close()
