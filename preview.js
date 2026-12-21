'use strict';
const dialog=document.querySelector('dialog');
const close=dialog.querySelector('.dialog-close');
const samples={
cart:['ခြင်းတောင်း','ခြင်းတောင်း popup နမူနာပါ။ အပေါ်က × ကို နှိပ်ပြီး ပိတ်ကြည့်ပါ။'],
wishlist:['စိတ်ကြိုက်စာရင်း','စိတ်ကြိုက်စာရင်း popup နမူနာပါ။ အပေါ်က × ကို နှိပ်ပြီး ပိတ်ကြည့်ပါ။'],
menu:['မီနူး','မီနူး popup နမူနာပါ။ အပေါ်က × ကို နှိပ်ပြီး ပိတ်ကြည့်ပါ။']
};
let opener=null;
document.querySelectorAll('[data-look]').forEach(button=>button.addEventListener('click',()=>{
  opener=button;
  const newLook=button.dataset.look==='new';
  close.classList.toggle('modal-close',newLook);
  const sample=samples[document.querySelector('[name=demo]:checked').value];
  document.getElementById('demo-title').textContent=sample[0];
  document.getElementById('demo-description').textContent=sample[1];
  document.getElementById('demo-look').textContent=newLook?'NEW DESIGN':'BEFORE';
  dialog.showModal();
  close.focus();
}));
dialog.addEventListener('close',()=>opener?.focus());
close.addEventListener('click',()=>dialog.close());
