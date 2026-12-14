// QA-only wallet debit planner; commit together with the order using CAS.
export function planWalletDebit(member, identity, debit) {
 if (!identity || typeof identity.uid !== 'string' || !identity.uid || !member || member.ownerUid !== identity.uid || member.disabled === true) throw new Error('Member ownership required');
 if (!Number.isSafeInteger(debit) || debit < 0 || !Number.isSafeInteger(member.wallet) || member.wallet < debit) throw new Error('Invalid or insufficient wallet balance');
 return {...member,wallet:member.wallet-debit};
}
