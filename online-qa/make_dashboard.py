from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory

base=Path(sys.argv[1]).resolve()
out=Path('online-qa')
with TemporaryDirectory() as d:
    subprocess.run([sys.executable,str(base/'m810-pilot/pilot_page.py'),str(base/'stage-m810'),d],check=True)
    page=(Path(d)/'dashboard.html').read_text()
page,css=re.subn(r'<style>(.*?)</style>','<link rel="stylesheet" href="/online-qa/style.css">',page,count=1,flags=re.S)
assert css==1
raw=(Path(d)/'dashboard.html') if False else None
# Keep the same real invoice markup and isolate just the read-only controls.
prefix,script=page.split('<script>',1)
_,suffix=script.split('</script>',1)
fn=script[script.index('    function openOrderDetailModal('):script.index('function show(id)')]
assert 'orders.find' in fn and 'invOrderId' in fn
prefix=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>','',prefix,count=1)
prefix=prefix.replace('OFFLINE QA','ONLINE TEST QA').replace('Tolimoli M810 Admin QA','Tolimoli M810 Online QA')
prefix=prefix.replace('<div class="choices">','''<form id="testLogin" novalidate>
<label>Test email<input id="email" type="email" autocomplete="off" maxlength="254" required></label>
<label>Test password<input id="password" type="password" autocomplete="off" maxlength="128" required></label>
<button id="signIn" type="submit">Test Login</button>
</form>
<button type="button" id="signOut" hidden>Test Logout</button>
<div class="choices">''')
(out/'index.html').write_text(prefix+'<script defer src="/online-qa/app.js"></script>'+suffix)
(out/'app.js').write_text((out/'client.source').read_text().replace('__REAL_OPEN_ORDER__',fn))
