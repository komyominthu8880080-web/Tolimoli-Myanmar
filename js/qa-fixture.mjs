// Behaves like the existing order detail solely for an isolated mock.
// This marker cannot authenticate against any API: this branch serves no APIs.
const cod = Object.freeze({id:'QA-DEMO-01',customer:'စမ်းသပ်သူ',phone:'09000000000',address:'စမ်းသပ်လမ်း အမှတ် ၁၂၃',
  township:'စမ်းသပ်မြို့',payment:'COD',total:71000,status:'Pending'});
const prepaid = Object.freeze({...cod,id:'QA-DEMO-02',payment:'KBZPay',deliveryService:'ကားဂိတ်ချ Deli',busGate:'စမ်းသပ်ကားဂိတ်'});
const select = document.querySelector('#fixtureOrder');
const modal = document.querySelector('#adminOrderDetailModal');
const label = document.querySelector('#displayOrder');
const payment = document.querySelector('#displayPayment');
function selectOrder() {
  const order = select.value === 'prepaid' ? prepaid : cod;
  window.currentActiveOrderForDetail = order;
  modal.classList.add('active');
  label.textContent = 'စမ်းသပ်အော်ဒါ: ' + order.id;
  payment.textContent = order.payment === 'COD' ? 'COD: 71,000 MMK' : 'PREPAID · DO NOT COLLECT';
}
window.getAdminToken = () => 'qa-fixture-marker-no-api';
select.addEventListener('change',selectOrder);
document.querySelector('#closeDetail').addEventListener('click',() => {
  const open = modal.classList.toggle('active');
  label.textContent = open ? 'စမ်းသပ်အော်ဒါ: ' + window.currentActiveOrderForDetail.id : 'အော်ဒါအသေးစိတ် ပိတ်ထားပါသည်';
});
selectOrder();
