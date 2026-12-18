// The private workspace is never initialized until the server confirms its session.
export function mountStudioEntry({session,initialize}){
 const entry=document.querySelector('#studio-entry'),form=entry.querySelector('form');
 const email=entry.querySelector('#owner-email'),otp=entry.querySelector('#owner-code');
 const codeLabel=entry.querySelector('#owner-code-label'),submit=entry.querySelector('button[type=submit]');
 const resend=entry.querySelector('#owner-resend'),back=entry.querySelector('#owner-back');
 const status=entry.querySelector('[role=status]');
 const retry=document.createElement('button');retry.type='button';retry.textContent='Reintentar sesión';retry.hidden=true;form.append(retry);
 const bounded=(promise,ms=12000)=>{let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Session timeout')),ms)})]).finally(()=>clearTimeout(timer))};
 const workspace=[document.querySelector('body > header'),document.querySelector('body > main')];
 let initialized=false,unlocked=false,busy=false,step='send',address='',nextSend=0,initializedLocal=false;
 let recoveryPanel=null,recoveryKey=null,recoveryButton=null,recoveryToggle=null;
 if(typeof session.enterRecovery==='function'){recoveryToggle=document.createElement('button');recoveryToggle.type='button';recoveryToggle.textContent='Acceso local de emergencia';recoveryPanel=document.createElement('div');recoveryPanel.hidden=true;const note=document.createElement('p');note.textContent='Usa tu clave privada de recuperación. Solo permite herramientas y datos locales; no sincroniza ni publica.';recoveryKey=document.createElement('input');recoveryKey.type='password';recoveryKey.autocomplete='off';recoveryKey.maxLength=64;recoveryKey.setAttribute('aria-label','Clave privada de recuperación');recoveryButton=document.createElement('button');recoveryButton.type='button';recoveryButton.textContent='Entrar en modo local';recoveryPanel.append(note,recoveryKey,recoveryButton);form.append(recoveryToggle,recoveryPanel);recoveryToggle.onclick=()=>{recoveryPanel.hidden=!recoveryPanel.hidden;if(!recoveryPanel.hidden)recoveryKey.focus()};recoveryButton.onclick=async()=>{if(busy)return;setBusy(true);message('Validando acceso local…');try{await bounded(session.enterRecovery(recoveryKey.value.trim()));recoveryKey.value='';if(!await bounded(session.recoveryStatus()))throw Error();reset();unlock()}catch{message('Acceso local no disponible o clave incorrecta. Tus datos siguen protegidos.')}finally{recoveryKey.value='';setBusy(false)}}}
 const message=t=>{status.textContent=t};
 const setBusy=v=>{busy=v;submit.disabled=v;resend.disabled=v;back.disabled=v;retry.disabled=v;if(recoveryButton)recoveryButton.disabled=v;if(recoveryToggle)recoveryToggle.disabled=v;};
 const conceal=()=>{unlocked=false;document.body.classList.add('studio-locked');for(const node of workspace){node.hidden=true;node.inert=true}entry.hidden=false;};
 const reset=()=>{step='send';address='';email.readOnly=false;otp.value='';otp.disabled=true;otp.required=false;codeLabel.hidden=true;resend.hidden=true;back.hidden=true;submit.textContent='Enviar código';};
 const lock=()=>{conceal();reset();message('Inicia sesión para entrar en tu espacio privado.');};
 const unlock=()=>{
  if(initialized&&initializedLocal!==!!session.recoveryOnly){location.reload();return false;}
  if(!initialized){try{initialize(session,lock);initialized=true;initializedLocal=!!session.recoveryOnly;}catch{conceal();retry.hidden=false;message('Tu sesión está activa, pero el Studio no pudo cargar. Reintenta sin pedir otro código.');return false;}}
  unlocked=true;entry.hidden=true;for(const node of workspace){node.hidden=false;node.inert=false}document.body.classList.remove('studio-locked');message('');window.dispatchEvent(new Event('studio-session-restored'));
 };
 async function restore(){
  if(busy)return;
  setBusy(true);retry.hidden=true;message('Comprobando tu sesión…');
  try{
   if(typeof session.recoveryStatus==='function'&&await bounded(session.recoveryStatus(),5000).catch(()=>false)){unlock();return;}
   const state=await bounded(session.accessStatus());
   if(state.authenticated){unlock();return;}
   if(unlocked||initialized)lock();
   message(state.otpAvailable?'':'Introduce tu correo para intentar acceder.');
  }catch{
   if(unlocked)lock();
   retry.hidden=false;message('No pudimos comprobar tu sesión. Reintenta sin solicitar otro código.');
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
   const state=await bounded(session.accessStatus()).catch(()=>null);
   if(state?.authenticated){unlock();return;}
   await bounded(session.sendCode(value));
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
   await bounded(session.verifyCode(address,otp.value));
   // Verify the actual HttpOnly cookie was accepted before exposing the workspace.
   if(!await bounded(session.restore()))throw Error('Session unavailable');
   reset();unlock();
  }catch(err){message(err.code==='INVALID_CODE'?'El código no es válido o ha vencido.':'No pudimos iniciar sesión. Inténtalo de nuevo.');}
  finally{otp.value='';setBusy(false);}
 });
 resend.addEventListener('click',()=>{if(!busy)void send()});
 back.addEventListener('click',()=>{if(!busy){reset();message('');email.focus()}});
 window.addEventListener('pageshow',event=>{if(event.persisted&&!busy){conceal();void restore()}});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&unlocked&&!busy){conceal();void restore()}});
 retry.addEventListener('click',()=>{if(!busy)void restore()});
 conceal();reset();void restore();
 return {lock};
}
