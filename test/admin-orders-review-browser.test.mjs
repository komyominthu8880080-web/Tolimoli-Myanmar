import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {QA_ORIGIN,QA_PATH} from '../public/admin-orders-review-assets/fixture.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage'],...(process.env.TLM_CHROME_BIN?{executablePath:process.env.TLM_CHROME_BIN}:{})});
const assets=['app.mjs','fixture.mjs','existing-history-ui.mjs','existing-admin-order-ui.mjs','style.css'];
try{for(const width of [390,1440])await test('actual synthetic owner controls at width '+width,async()=>{
 const page=await browser.newPage({viewport:{width,height:850}}),outside=[],api=[],errors=[],printed=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 try{
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.pathname.startsWith('/api/')){api.push(u.href);return route.abort();}
   if(u.origin!==QA_ORIGIN){outside.push(u.href);return route.abort();}
   const file=u.pathname===QA_PATH?'admin-orders-review-test.html':u.pathname.startsWith('/admin-orders-review-assets/')&&assets.includes(u.pathname.split('/').at(-1))?u.pathname.slice(1):null;
   if(!file)return route.abort();
   return route.fulfill({status:200,contentType:file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript',body:await readFile(new URL('../public/'+file,import.meta.url))});
  });
  await page.goto(QA_ORIGIN+QA_PATH);
  const row=id=>page.locator('#adminOrdersContainer tbody tr').filter({hasText:id});
  await row('QA-NEW-PENDING').waitFor();
  await row('QA-NEW-PENDING').getByRole('button',{name:'ဝယ်သူအချက်အလက် ပြင်မည်'}).click();
  await page.locator('#orderEditModal').waitFor({state:'visible'});assert.equal(await page.locator('#editOrderItemSection').isHidden(),true);
  assert.match(await page.locator('#editOrderContactContext').textContent(),/မပြောင်းပါ/);
  await page.locator('#editOrderCustName').fill('TEST Contact Revised');
  await page.locator('[data-tlm-action="owner-save-edit"]').click();
  await page.locator('#adminOrderDetailModal').waitFor({state:'visible'});
  assert.equal(await page.locator('#invCustName').textContent(),'TEST Contact Revised');assert.match(await page.locator('#invGrandTotal').textContent(),/12000/);
  await page.locator('#tlmOrderVoucherButton').click();await page.locator('#tlmRecordedOrderPreview').waitFor();
  assert.match(await page.locator('#tlmRecordedOrderPreview').textContent(),/ငွေလက်ခံပြေစာ/);
  await page.locator('#tlmRecordedOrderPreview').getByRole('button',{name:'Print / PDF'}).click();await page.locator('#demoEvents').getByText(/PRINT SUPPRESSED/).waitFor();
  await page.locator('#dtlOrderStatusSelect').selectOption({label:'ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး'});await page.locator('#btnSaveDetailVoucher').click();
  await page.locator('#statusChangeNotice').getByText(/ပို့ဆောင်ရေးသို့ လွှဲပြောင်းပြီး/).waitFor();await page.locator('[data-close="adminOrderDetailModal"]').click();
  await row('QA-ARCHIVE-COMPLETE').getByRole('button',{name:'အသေးစိတ် / ပြန်စစ်'}).click();const historic=page.locator('[data-history-detail]');await historic.waitFor();assert.match(await historic.textContent(),/QA-ARCHIVE-VOUCHER-01/);assert.equal(await historic.locator('input').count(),0);
  await historic.getByRole('button',{name:'မူလဘောင်ချာ မှတ်တမ်း Print / PDF'}).click();await page.waitForFunction(()=>document.getElementById('demoEvents').textContent.match(/PRINT SUPPRESSED/g)?.length===2);
  await historic.getByRole('button',{name:'ပိတ်မည်',exact:true}).click();
  await row('QA-ARCHIVE-INCOMPLETE').getByRole('button',{name:'အသေးစိတ် / ပြန်စစ်'}).click();await historic.waitFor();assert.equal(await historic.getByRole('button',{name:'မူလဘောင်ချာ မှတ်တမ်း Print / PDF'}).count(),0);
  assert.match(await historic.textContent(),/အထောက်အထား မပြည့်စုံ/);
  await historic.getByRole('button',{name:'ပိတ်မည်',exact:true}).click();
  await page.locator('#resetDemo').click();await row('QA-NEW-PENDING').getByText('TEST Customer A').waitFor();
  assert.deepEqual(outside,[]);assert.deepEqual(api,[]);assert.deepEqual(errors,[]);
 }finally{await page.close();}
});}finally{await browser.close();}
