import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeMyanmarMobile,validMyanmarMobile,myanmarMobileKind,checkoutPhonePair,installCheckoutPhoneValidation} from '../client/myanmar-phone.mjs';
import {captureCheckoutContact} from '../client/existing-checkout-ui.mjs';
const valid=['095500000','0930000000','09420000000','09700000000','09100000000'];
test('Myanmar modern 11 digit and prefix-specific legacy formats; no assumption of live SIM',()=>{
 for(const n of valid){assert.equal(normalizeMyanmarMobile(n),n);assert.equal(validMyanmarMobile(n),true);}
 for(const n of ['','09','09550000','097680000','094210000','0976800000','0942100000','0942000000','097000000000','09000000000','0191234567','+66912345678','+9509700000000','09700abc000','09700000000/09200000002','09700000000\n09200000002','+95','09.700000000',null,123])assert.equal(normalizeMyanmarMobile(n),null,JSON.stringify(n));
});
test('international prefix, spacing and Myanmar digits normalize consistently; no duplicate in two syntaxes',()=>{
 for(const n of ['+95 9 700 000 000','0095-9-700-000-000','၀၉၇၀၀၀၀၀၀၀၀','၀၉ ၇၀၀-၀၀၀-၀၀၀'])assert.equal(normalizeMyanmarMobile(n),'09700000000',n);
 assert.deepEqual(checkoutPhonePair('09700000000',''),{ok:true,phone:'09700000000',phone2:'',primaryValid:true,secondaryValid:true});
 assert.equal(checkoutPhonePair('09700000000','+95 9700000000').reason,'duplicate_phone');
 assert.equal(checkoutPhonePair('09700000000','0970000').reason,'secondary_phone_invalid');
 assert.equal(checkoutPhonePair('097','').reason,'primary_phone_invalid');
});
function fixture(){
 const fields={};for(const id of ['custPhone','custPhone2','tlmErrPhone','tlmErrPhone2','custName','custAddress','custSpecialNote']){
  const e={id,value:'',style:{},listeners:{},attrs:{},addEventListener(k,fn){this.listeners[k]=fn},setAttribute(k,v){this.attrs[k]=v},focus(){this.focused=true}};fields[id]=e;
 }
 return {fields,doc:{getElementById:id=>fields[id]}};
}
test('checkout feedback on input/blur, independent invalid fields, focus on submit, normalized capture',()=>{
 const {doc,fields:f}=fixture();const ui=installCheckoutPhoneValidation(doc);assert.equal(f.tlmErrPhone.hidden,true);assert.equal(f.tlmErrPhone2.hidden,true);
 f.custPhone.value='097';f.custPhone.listeners.input();assert.equal(f.custPhone.attrs['aria-invalid'],'true');assert.equal(f.tlmErrPhone.hidden,false);
 ui.sync({force:true,focus:true});assert.equal(f.custPhone.focused,true);
 f.custPhone.value='၀၉ ၇၀၀-၀၀၀-၀၀၀';f.custPhone.listeners.blur();assert.equal(f.custPhone.value,'09700000000');assert.equal(f.custPhone.attrs['aria-invalid'],'false');
 f.custPhone2.value='+95 9 700 000 000';f.custPhone2.listeners.input();assert.equal(f.custPhone2.attrs['aria-invalid'],'true');assert.equal(ui.sync().reason,'duplicate_phone');
 f.custPhone2.value='+95 9 200 000 002';f.custPhone2.listeners.blur();assert.equal(f.custPhone2.value,'09200000002');assert.equal(f.custPhone2.attrs['aria-invalid'],'false');
 f.custName.value='TEST';f.custAddress.value='TEST';assert.deepEqual(captureCheckoutContact(doc).contact,{customer:'TEST',phone:'09700000000',address:'TEST',specialNote:'',phone2:'09200000002'});
 f.custPhone2.value='';f.custPhone2.listeners.input();assert.equal(f.tlmErrPhone2.hidden,true);assert.equal(captureCheckoutContact(doc).contact.phone2,undefined);
});

test('modern 0976/09421 inputs remain invalid at 9 or 10 digits; strict 11 and explicit old exceptions only',()=>{
 for(const prefix of ['09768','09421']) {
  for(const length of [9,10])assert.equal(normalizeMyanmarMobile(prefix+'0'.repeat(length-prefix.length)),null);
  const full=prefix+'0'.repeat(11-prefix.length);assert.equal(myanmarMobileKind(full),'modern');
 }
 assert.equal(myanmarMobileKind('095500000'),'legacy');assert.equal(myanmarMobileKind('0930000000'),'legacy');
 assert.equal(checkoutPhonePair('097680000','094210000').reason,'primary_phone_invalid');
 assert.equal(checkoutPhonePair('09768000000','094210000').reason,'secondary_phone_invalid');
 const {doc,fields:f}=fixture(),ui=installCheckoutPhoneValidation(doc);
 f.custPhone.value='097680000';f.custPhone2.value='094210000';ui.sync({force:true});
 assert.equal(f.custPhone.attrs['aria-invalid'],'true');assert.equal(f.custPhone2.attrs['aria-invalid'],'true');
 assert.match(f.tlmErrPhone.textContent,/၁၁ လုံး/);
 f.custPhone.value='09768000000';f.custPhone2.value='09421000000';ui.sync({force:true});
 assert.equal(f.custPhone.attrs['aria-invalid'],'false');assert.equal(f.custPhone2.attrs['aria-invalid'],'false');
 assert.match(f.tlmErrPhone.textContent,/၁၁ လုံး/);
});
