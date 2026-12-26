// Firebase web config is public, not an administrator credential.
import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {getAuth,setPersistence,browserSessionPersistence,browserLocalPersistence,onAuthStateChanged,GoogleAuthProvider,reload,updatePassword,signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendPasswordResetEmail,signOut} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {getFirestore,doc,getDocFromServer,onSnapshot,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
const firebaseConfig={apiKey:"AIzaSyDpeHzOpa5Lkr0d5YnBZ-scOpgLeQPMOUc",authDomain:"system-aeust.firebaseapp.com",projectId:"system-aeust",storageBucket:"system-aeust.firebasestorage.app",messagingSenderId:"609156718096",appId:"1:609156718096:web:986559b1fcec0cf2223495"};
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app),C=window.GradCore;
const head=uid=>doc(db,'users',uid,'graduationSync','head'),chunk=(uid,i)=>doc(db,'users',uid,'graduationSync','chunk-'+i);
const setAuthPersistence=remember=>setPersistence(auth,remember?browserLocalPersistence:browserSessionPersistence);
function validateHead(h){if(!h||h.schema!==1||!Number.isInteger(h.count)||h.count<1||h.count>18||!/^[a-f0-9]{64}$/.test(h.hash))throw Error('雲端資料格式錯誤，已停止同步');return h}
const backend={
 supportsRemember:true,
 async start(cb){onAuthStateChanged(auth,cb)},
 async google(remember=false){await setAuthPersistence(remember);const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await signInWithPopup(auth,p)},
 async login(e,p,remember=false){await setAuthPersistence(remember);await signInWithEmailAndPassword(auth,e,p)},async register(e,p,remember=false){await setAuthPersistence(remember);await createUserWithEmailAndPassword(auth,e,p)},async reset(e){await sendPasswordResetEmail(auth,e)},async logout(){await signOut(auth)},
 async linkPassword(uid,email,password){const current=auth.currentUser;if(!current||current.uid!==uid)throw Error('登入帳號已變更，請重新登入後再設定。');await reload(current);if(auth.currentUser!==current||current.email!==email)throw Error('登入帳號資料已變更，請重新確認後再設定。');if(!current.email||!current.emailVerified)throw Error('電子郵件尚未驗證，無法設定密碼登入。');if(current.providerData.some(p=>p.providerId==='password'))throw Error('此帳號已設定電子郵件密碼。');await updatePassword(current,password);return current},
 watch(uid,cb,error){return onSnapshot(head(uid),{includeMetadataChanges:true},s=>{if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites)cb(s.exists()?s.data().hash:null)},error)},
 async read(uid){for(let a=0;a<3;a++){const first=await getDocFromServer(head(uid));if(!first.exists())return{hash:null,data:{}};const h=validateHead(first.data()),docs=await Promise.all(Array.from({length:h.count},(_,i)=>getDocFromServer(chunk(uid,i)))),last=await getDocFromServer(head(uid));if(!last.exists()||last.data().hash!==h.hash||docs.some(d=>!d.exists()||d.data().hash!==h.hash))continue;return{hash:h.hash,data:await C.decode(h,docs.map(d=>d.data().payload))}}throw Error('雲端資料正在更新，請稍後重試')},
 async write(uid,data,expected){const enc=await C.encode(data);await runTransaction(db,async tx=>{const ref=head(uid),old=await tx.get(ref),h=old.exists()?validateHead(old.data()):null;if((h?.hash??null)!==expected){const e=Error('雲端版本已更新');e.code='sync/conflict';throw e}for(let i=0;i<enc.chunks.length;i++)tx.set(chunk(uid,i),{hash:enc.hash,payload:enc.chunks[i]});for(let i=enc.chunks.length;i<(h?.count||0);i++)tx.delete(chunk(uid,i));tx.set(ref,{schema:1,hash:enc.hash,count:enc.chunks.length,updatedAt:serverTimestamp()})});return enc.hash}
};
window.GraduationCloud.install(backend);
