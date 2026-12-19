(async()=>{
 const status=document.getElementById('inventory');
 try{
  const keys=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(Boolean);
  const records=JSON.parse(localStorage.getItem('ugc-studio-v1')||'{}');
  const count=Object.values(records).reduce((n,v)=>n+(Array.isArray(v)?v.length:0),0);
  const copies=keys.filter(k=>/^(ugc-device:)?ugc-before-sync-/.test(k)).length;
  const draft=Boolean(localStorage.getItem('ugc-portfolio-draft-v1'));
  status.textContent=count+' registros actuales · '+copies+' copias anteriores. '+(draft?'Se detectó un borrador del portafolio local. ':'');
  if(!indexedDB.databases){status.append('Este navegador no permite enumerar bibliotecas.');return}
  const names={'ugc-portfolio-media':'fotos y videos','ugc-video-lab-local-v1':'video','ugc-carousel-photos-v1':'carruseles','ugc-ai-voice-local-v1':'voz'};
  const found=(await indexedDB.databases()).filter(d=>Object.hasOwn(names,d.name)).map(d=>names[d.name]);
  status.append(found.length?' Bibliotecas anteriores detectadas: '+found.join(', ')+'. Su presencia no confirma que contengan archivos.':' No se detectaron bibliotecas anteriores aquí.');
 }catch{status.append(' No se pudo completar la revisión. Conserva los datos del navegador.')}
})();
