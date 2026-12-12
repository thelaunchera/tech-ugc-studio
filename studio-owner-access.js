// Account controls are independent of local drafts. Only the server can grant a session.
export function mountOwnerAccess({session,host,canLogout=()=>true,onLogout=()=>{},onLogin=()=>{}}){
 const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
 const button=make('button','Iniciar sesión');button.type='button';
 const dialog=make('dialog');dialog.className='owner-access';
 const form=make('form');const title=make('h2','Tu espacio privado');
 const help=make('p','Accede con un código enviado a tu correo.');
 const emailLabel=make('label','Correo electrónico');
 const email=make('input');email.type='email';email.autocomplete='email';email.required=true;email.maxLength=254;
 emailLabel.append(email);
 const otpLabel=make('label','Código de 6 dígitos');otpLabel.hidden=true;
 const otp=make('input');otp.type='text';otp.inputMode='numeric';otp.autocomplete='one-time-code';otp.pattern='[0-9]{6}';otp.maxLength=6;otp.disabled=true;
 otpLabel.append(otp);
 const status=make('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const actions=make('div');actions.className='owner-access-actions';
 const submit=make('button','Enviar código');submit.type='submit';
 const resend=make('button','Volver a enviar');resend.type='button';resend.hidden=true;
 const close=make('button','Cancelar');close.type='button';
 actions.append(submit,resend,close);form.append(title,help,emailLabel,otpLabel,status,actions);dialog.append(form);document.body.append(dialog);host.append(button);
 let signedIn=false,sending=false,step='send',reservedEmail='',nextSend=0;
 const message=t=>{status.textContent=t};
 const display=()=>{button.textContent=signedIn?'Cerrar sesión':'Iniciar sesión'};
 const busy=v=>{sending=v;submit.disabled=v;resend.disabled=v;close.disabled=v;button.disabled=v};
 const reset=()=>{step='send';reservedEmail='';email.disabled=false;submit.disabled=false;email.value='';email.readOnly=false;otp.value='';otp.disabled=true;otp.required=false;otpLabel.hidden=true;resend.hidden=true;submit.textContent='Enviar código';message('')};
 const showCode=()=>{step='verify';email.readOnly=true;otp.disabled=false;otp.required=true;otpLabel.hidden=false;resend.hidden=false;submit.textContent='Entrar al Studio';otp.focus()};
 async function send(){
  if(Date.now()<nextSend){message('Puedes solicitar otro código después de un minuto.');return;}
  const address=email.value.trim();
  busy(true);message('');
  try{
   await session.sendCode(address);reservedEmail=address;nextSend=Date.now()+60000;showCode();
   message('Si tu correo está autorizado, recibirás un código. Revisa también Spam.');
  }catch{message('No pudimos solicitar el código. Inténtalo de nuevo.');}
  finally{busy(false)}
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(sending||email.disabled)return;
  if(step==='send'){await send();return;}
  busy(true);message('');
  try{
   await session.verifyCode(reservedEmail,otp.value);
   signedIn=true;display();dialog.close();reset();onLogin();
  }catch(err){message(err.code==='INVALID_CODE'?'El código no es válido o ha vencido.':'No pudimos iniciar sesión. Inténtalo de nuevo.');}
  finally{otp.value='';busy(false)}
 });
 resend.addEventListener('click',()=>{if(!sending)void send()});
 close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('cancel',e=>{if(sending)e.preventDefault()});
 dialog.addEventListener('close',reset);
 button.addEventListener('click',async()=>{
  if(sending)return;
  if(!signedIn){
   reset();dialog.showModal();busy(true);
   message('Comprobando el acceso privado…');
   try{
    const state=await session.accessStatus();
    if(state.authenticated){signedIn=true;display();dialog.close();onLogin();return;}
    if(!state.otpAvailable)throw Error('Unavailable');
    message('');email.focus();
   }catch{
    message('El acceso privado aún no está disponible. Tus borradores siguen guardados en este dispositivo. Cierra esta ventana para volver a intentarlo.');
    email.disabled=true;
   }finally{
    busy(false);
    if(email.disabled)submit.disabled=true;
   }
   return;
  }
  if(!canLogout())return;
  if(!confirm('¿Cerrar sesión? Los borradores guardados en este dispositivo se conservarán.'))return;
  busy(true);
  try{await session.logout();signedIn=false;display();onLogout();}
  catch{alert('No pudimos cerrar la sesión. Inténtalo de nuevo.');}
  finally{busy(false)}
 });
 button.disabled=true;
 void session.restore().then(value=>{signedIn=value;display();}).catch(()=>{}).finally(()=>{button.disabled=false});
 return {markSignedOut(){signedIn=false;display()}};
}
