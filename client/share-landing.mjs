// Same-origin, fixed destination; crawlers receive the original HTML metadata.
const a=document.getElementById('catalogShareTarget');
if(a){const u=new URL(a.href);if(u.origin===location.origin&&u.pathname==='/'&&!u.search&&/^#(?:product|cat|article)=/.test(u.hash))location.replace(u.href);}
