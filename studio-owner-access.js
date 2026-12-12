// The private workspace is never initialized until the server confirms its session.
export function mountStudioEntry({session,initialize}){
 const entry=document.querySelector('#studio-entry'),form=entry.querySelector('form');
 const email=entry.querySelector('#owner-email'),otp=entry.querySelector('#owner-code');
 const codeLabel=entry.querySelector('#owner-code-label'),submit=entry.querySelector('button[type=submit]');
 const resend=entry.querySelector('#owner-resend'),back=entry.querySelector('#owner-back');
 const status=entry.querySelector('[role=status]');
 const workspace=[document.querySelector('body > header'),document.querySelector('body > main')];
 let initialized=false,unlocked=false,busy=false,step='send',address='',nextSend=0;
 const message=t=>{status.textContent=t};
 const setBusy=v=>{busy=v;submit.disabled=v;resend.disabled=v;back.disabled=v;};
 const conceal=()=>{unlocked=false;document.body.classList.add('studio-locked');for(const node of workspace){node.hidden=true;node.inert=true}entry.hidden=false;};
 const reset=()=>{step='send';address='';email.readOnly=false;otp.value='';otp.disabled=true;otp.required=false;codeLabel.hidden=true;resend.hidden=true;back.hidden=true;submit.textContent='Enviar código';};
 const lock=()=>{conceal();reset();message('Inicia sesión para entrar en tu espacio privado.');};
 const unlock=()=>{
  if(!initialized){initialize(session,lock);initialized=true;}
  unlocked=true;entry.hidden=true;for(const node of workspace){node.hidden=false;node.inert=false}document.body.classList.remove('studio-locked');message('');
 };
 async function restore(){
  if(busy)return;
  setBusy(true);
  try{
   const state=await session.accessStatus();
   if(state.authenticated){unlock();return;}
   if(unlocked)lock();
   message(state.otpAvailable?'':'Introduce tu correo para intentar acceder.');
  }catch{
   if(unlocked)lock();
   message('No pudimos comprobar el acceso. Puedes introducir tu correo y volver a intentarlo.');
  }finally{setBusy(false);}
 }
 async function send(){
  if(busy)return;
  if(Date.now()<nextSend){message('Puedes solicitar otro código después de un minuto.');return;}
  const value=email.value.trim();
  if(!email.checkValidity()){email.reportValidity();return;}
  setBusy(true);message('Solicitando código…');
  try{
   // A previously unavailable status must never disable the email field permanently.
   // The server, not a local readiness flag, authorizes this explicit request.
   const state=await session.accessStatus().catch(()=>null);
   if(state?.authenticated){unlock();return;}
   await session.sendCode(value);
   address=value;nextSend=Date.now()+60000;step='verify';email.readOnly=true;
   otp.disabled=false;otp.required=true;codeLabel.hidden=false;resend.hidden=false;back.hidden=false;
   submit.textContent='Entrar al Studio';message('Si tu correo está autorizado, recibirás un código. Revisa también Spam.');otp.focus();
  }catch{message('No pudimos solicitar el código. Inténtalo de nuevo. Tu información está protegida.');}
  finally{setBusy(false);}
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;
  if(step==='send'){await send();return;}
  setBusy(true);message('Verificando código…');
  try{
   await session.verifyCode(address,otp.value);
   // Verify the actual HttpOnly cookie was accepted before exposing the workspace.
   if(!await session.restore())throw Error('Session unavailable');
   reset();unlock();
  }catch(err){message(err.code==='INVALID_CODE'?'El código no es válido o ha vencido.':'No pudimos iniciar sesión. Inténtalo de nuevo.');}
  finally{otp.value='';setBusy(false);}
 });
 resend.addEventListener('click',()=>{if(!busy)void send()});
 back.addEventListener('click',()=>{if(!busy){reset();message('');email.focus()}});
 window.addEventListener('pageshow',event=>{if(event.persisted){conceal();void restore()}});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&unlocked){conceal();void restore()}});
 conceal();reset();void restore();
 return {lock};
}
