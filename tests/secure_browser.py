"""Synthetic local authenticated UI and server-persistence smoke test."""
import os, secrets, subprocess, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory(prefix="ajjun-ui-") as tmp:
    pwd="Test-"+secrets.token_hex(18)
    env={**os.environ,"CRM_DB":tmp+"/test.sqlite","CRM_PORT":"8794","CRM_NEW_PASSWORD":pwd}
    for name,role in [("browseradmin","admin"),("browserviewer","viewer")]:
        subprocess.run(["node","--experimental-strip-types","server/user.mjs",name,role],env=env,check=True,capture_output=True)
    env.pop("CRM_NEW_PASSWORD")
    server=subprocess.Popen(["node","--experimental-strip-types","server/start.mjs"],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        url="http://127.0.0.1:8794/"
        for _ in range(90):
            try: urllib.request.urlopen(url,timeout=1).close();break
            except OSError: time.sleep(.5)
        with sync_playwright() as p:
            b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox"])
            page=b.new_page(viewport={"width":1440,"height":900}); errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            def login(name):
                page.goto(url)
                page.get_by_role("heading",name="Sign in to Ajjun Tex").wait_for()
                page.get_by_label("Username",exact=True).fill(name)
                page.get_by_label("Password",exact=True).fill(pwd)
                page.get_by_role("button",name="Sign in",exact=True).click()
                page.get_by_role("heading",name="Overview",exact=True).wait_for()
            login("browseradmin")
            page.get_by_role("link",name=__import__("re").compile("Lead pipeline")).click()
            page.get_by_role("link",name="New lead").click()
            page.get_by_label("Company *").fill("Synthetic QA Opportunity")
            page.get_by_label("Potential value (₹)").fill("25000")
            page.get_by_role("button",name="Save lead").click()
            page.get_by_role("row").filter(has_text="Synthetic QA Opportunity").get_by_role("link",name="View").click()
            page.get_by_label("Call / meeting / note").fill("Synthetic demo follow-up")
            page.get_by_role("button",name="Log follow-up").click()
            page.get_by_text("Synthetic demo follow-up",exact=True).wait_for()
            page.get_by_label("Change stage").select_option("Won")
            page.get_by_role("button",name="Convert to client").wait_for()
            page.get_by_role("button",name="Convert to client").click()
            page.get_by_role("link",name="View linked client").wait_for()
            page.reload()
            page.get_by_role("link",name="View linked client").click()
            page.get_by_role("heading",name="Synthetic QA Opportunity",exact=True).wait_for()
            page.get_by_text("Synthetic demo follow-up",exact=True).wait_for()
            page.get_by_role("button",name=__import__("re").compile("^Leads")).click()
            page.get_by_role("link",name="Synthetic QA Opportunity",exact=True).wait_for()
            assert page.evaluate("localStorage.getItem('ajjun-tex-crm-v1')") is None
            page.get_by_role("link",name="Audit trail",exact=True).click()
            page.get_by_text("convertLead",exact=True).wait_for()
            page.get_by_role("button",name="Sign out").click()
            page.get_by_role("heading",name="Sign in to Ajjun Tex").wait_for()
            login("browserviewer")
            page.get_by_role("link",name=__import__("re").compile("Lead pipeline")).click()
            page.get_by_text("Synthetic QA Opportunity",exact=True).first.wait_for()
            assert not page.get_by_role("link",name="New lead").is_visible()
            assert not page.get_by_role("link",name="Audit trail").is_visible()
            page.get_by_role("link",name="Clients",exact=True).click()
            page.get_by_role("link",name="Synthetic QA Opportunity",exact=True).click()
            page.get_by_role("heading",name="Synthetic QA Opportunity",exact=True).wait_for()
            assert not page.get_by_role("link",name="New order",exact=True).is_visible()
            assert not page.get_by_role("link",name="Edit profile",exact=True).is_visible()
            assert not errors,errors
            print("PASS: real sign-in, lead create/follow-up/won conversion, server persistence, audit view, logout, viewer access and no browser-local business data.")
            b.close()
    finally:
        server.terminate();server.wait(timeout=15)
