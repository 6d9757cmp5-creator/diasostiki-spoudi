import { client } from '../../appwrite-client.js';
import { Account } from '../../vendor/appwrite-29.1.0/account.js';
import { finishContactPhone, CONTACT_VERIFIER_KEY } from './contact-client.mjs';
const account=new Account(client);
const params=new URL(location.href).searchParams;
history.replaceState(null,'',location.pathname);
const status=document.getElementById('contactStatus');
async function finish(){
  if(params.has('error')){sessionStorage.removeItem(CONTACT_VERIFIER_KEY);throw Error('cancelled');}
  if(params.has('code')&&params.has('state'))return finishContactPhone(account,params.get('code'),params.get('state'));
  if(params.has('userId')&&params.has('secret')){
    const user=await account.get();
    if(user.$id!==params.get('userId'))throw Error('wrong_account');
    return account.updateEmailVerification({userId:user.$id,secret:params.get('secret')});
  }
  throw Error('invalid_callback');
}
finish().then(()=>location.replace('https://6d9757cmp5-creator.github.io/diasostiki-spoudi/index.html?login=success')).catch(()=>{status.textContent='Η επιβεβαίωση δεν ολοκληρώθηκε. Επέστρεψε στην εφαρμογή, στον ίδιο λογαριασμό, και δοκίμασε ξανά.';});
