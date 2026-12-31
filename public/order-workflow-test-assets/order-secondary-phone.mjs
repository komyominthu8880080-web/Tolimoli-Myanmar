// The installed topology trigger SQL recognizes the existing optional
// scalar deliveryNote, but not new arbitrary keys. Keep its exact schema
// and preserve historical records. Current checkout never accepts caller
// supplied deliveryNote, and contact edits cannot overwrite untagged notes.
// This reserved versioned representation carries only a validated number;
// UI and provider projections use the separate public property phone2.
const PREFIX='TLM-DELIVERY-PHONE2-V1:';
export const validSecondaryPhone=value=>typeof value==='string'&&/^09[0-9]{7,10}$/.test(value);
export const hasSecondaryPhoneTag=order=>typeof order?.deliveryNote==='string'&&order.deliveryNote.startsWith(PREFIX);
export function readSecondaryPhone(order){
 const note=order?.deliveryNote;
 if(!hasSecondaryPhoneTag(order))return '';
 const phone=note.slice(PREFIX.length);
 return validSecondaryPhone(phone)?phone:'';
}
export function setSecondaryPhone(order,value){
 if(value!==''&&(!validSecondaryPhone(value)||value===order.phone))throw Error('invalid_order_details');
 const note=order.deliveryNote;
 if(note!==undefined&&note!==''&&note!==null&&!readSecondaryPhone(order))throw Error('secondary_phone_note_conflict');
 if(value)order.deliveryNote=PREFIX+value;
 else if(readSecondaryPhone(order))delete order.deliveryNote;
 return order;
}
export function exposeSecondaryPhone(order){
 const phone2=readSecondaryPhone(order);
 if(!phone2)return order;
 const {deliveryNote:internal,...body}=order;
 return {...body,phone2};
}
