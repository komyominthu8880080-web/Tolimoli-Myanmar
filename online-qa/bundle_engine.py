"""Generate the online QA native engine from the reviewed Admin checkout."""
from pathlib import Path
import subprocess
import sys
base = Path(sys.argv[1]).resolve()
dst = Path(sys.argv[2])
staged = subprocess.check_output([sys.executable, str(base/'stage-m810/test/bundle-m810-preview.py')], text=True).strip()
assert staged.startswith("(function(expectedOrigin,ticket)") and staged.endswith("})")
out = """(function(expectedOrigin,ticket){
'use strict';
if(window!==window.top || window.origin!==expectedOrigin ||
   !['/online-qa/','/online-qa/index.html'].includes(window.location.pathname) ||
   typeof window.refreshSelectedQaOrder!=='function') return false;
const pending={ticket,state:'waiting'};
window.__tlmPrintQa=pending;
Promise.resolve().then(()=>window.refreshSelectedQaOrder()).then(ok=>{
    if(window.__tlmPrintQa!==pending)return;
    if(!ok){pending.state='online-read-failed';return;}
    ENGINE(expectedOrigin,ticket);
}).catch(()=>{if(window.__tlmPrintQa===pending)pending.state='online-read-failed';});
return true;
})
""".replace("ENGINE",staged)
dst.parent.mkdir(parents=True,exist_ok=True)
dst.write_text(out)
