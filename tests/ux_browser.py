"""Local static-build UX checks: search, task queue, lead board filters and responsive controls."""
import os, re, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright
port=4189
server=subprocess.Popen(["npm","run","preview","--","--host","127.0.0.1","--port",str(port),"--strictPort"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    url=f"http://127.0.0.1:{port}/"
    for _ in range(60):
        try: urllib.request.urlopen(url,timeout=1).close();break
        except OSError: time.sleep(.5)
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox"])
        page=b.new_page(viewport={"width":1280,"height":800})
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(url);page.get_by_role("heading",name="Overview",exact=True).wait_for()
        page.get_by_role("heading",name=re.compile("Needs attention")).wait_for()
        page.get_by_role("row").filter(has_text="Sample Export House").get_by_role("link",name="Open",exact=True).click()
        page.get_by_role("heading",name="Sample Export House").wait_for()
        page.keyboard.press("Control+k")
        page.get_by_label("Search workspace").fill("INV-001")
        page.get_by_role("button",name=re.compile("INV-001")).click()
        page.get_by_role("heading",name="INV-001",exact=True).wait_for()
        page.get_by_role("button",name="Search all records").click()
        page.get_by_label("Search workspace").fill("impossible-search")
        page.get_by_text(re.compile("No records match")).wait_for()
        page.keyboard.press("Escape")
        assert not page.get_by_role("dialog",name="Search all records").is_visible()
        page.get_by_role("link",name=re.compile("Lead pipeline")).click()
        page.get_by_role("button",name="Board",exact=True).click()
        page.get_by_role("link",name=re.compile("Sample Export House")).wait_for()
        page.get_by_label("Filter records").select_option("Follow-ups due")
        assert page.get_by_role("link",name=re.compile("Sample Export House")).is_visible()
        assert not page.get_by_role("link",name=re.compile("Sample Knitwear Buyer")).is_visible()
        page.get_by_role("button",name="List",exact=True).click()
        assert page.get_by_role("row").filter(has_text="Sample Export House").count()==1
        page.get_by_role("button",name="Reset filters").click()
        assert page.get_by_role("row").filter(has_text="Sample Knitwear Buyer").count()==1
        page.get_by_role("link",name="Clients",exact=True).click()
        page.get_by_role("link",name="Sample Loom Works",exact=True).click()
        page.get_by_role("heading",name="Sample Loom Works",exact=True).wait_for()
        assert page.locator(".route-stage h1").evaluate("el=>getComputedStyle(el).animationName") == "heading-in"
        page.get_by_role("button",name=re.compile("^Invoices")).click()
        assert page.get_by_role("link",name="INV-001").is_visible()
        page.get_by_role("button",name=re.compile("^Orders")).click()
        assert page.get_by_role("link",name="SO-001").is_visible()
        assert not page.get_by_role("link",name="SO-002").is_visible()
        page.get_by_role("button",name=re.compile("^Activity")).click()
        page.get_by_label("Search activity").fill("INV-001")
        assert page.get_by_role("link",name="INV-001").is_visible()
        assert not page.get_by_role("link",name="SO-001").is_visible()
        page.get_by_role("link",name="New order").click()
        assert page.get_by_label("Client *").input_value()=="c1"
        page.go_back()
        page.get_by_role("heading",name="Sample Loom Works",exact=True).wait_for()
        page.emulate_media(reduced_motion="reduce")
        assert page.locator(".route-stage h1").evaluate("el=>getComputedStyle(el).animationName") == "none"
        page.emulate_media(reduced_motion="no-preference")
        for width in [390,768,1280,1600]:
            page.set_viewport_size({"width":width,"height":844})
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"),width
        page.set_viewport_size({"width":390,"height":844})
        page.get_by_role("button",name="Open navigation").click()
        page.get_by_role("link",name="Clients",exact=True).click()
        page.get_by_role("row").filter(has_text="Sample Loom Works").get_by_role("link",name="Edit").click()
        page.get_by_role("heading",name="Edit client").wait_for()
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        assert not errors,errors
        print("PASS: task queue, keyboard search and Escape, board/list filter continuity, client profile, linked records, searchable activity, prefilled order, reduced motion, four responsive widths, mobile edit action, no page errors.")
        b.close()
finally:
    server.terminate();server.wait(timeout=15)
