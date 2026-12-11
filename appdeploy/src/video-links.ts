// Whitelisted external video sources only. A private Drive link will not play publicly.
// No input is used as an arbitrary iframe URL.
export function videoSource(value:string):{embed:string;watch:string;provider:string}|null{
  try{
    const u=new URL(value.trim());
    if(u.protocol!=='https:'||u.username||u.password||u.hash)return null;
    const host=u.hostname.toLowerCase();
    const path=u.pathname;
    if(host==='youtu.be'||host==='www.youtu.be'){
      const id=path.match(/^\/([A-Za-z0-9_-]{11})\/?$/)?.[1];
      if(id)return {embed:'https://www.youtube-nocookie.com/embed/'+id,watch:'https://youtu.be/'+id,provider:'YouTube'};
    }
    if(['youtube.com','www.youtube.com','m.youtube.com'].includes(host)){
      const id=path==='/watch'?u.searchParams.get('v'):path.match(/^\/(?:shorts|embed)\/([A-Za-z0-9_-]{11})\/?$/)?.[1];
      if(id&&/^[A-Za-z0-9_-]{11}$/.test(id))
        return {embed:'https://www.youtube-nocookie.com/embed/'+id,watch:'https://www.youtube.com/watch?v='+id,provider:'YouTube'};
    }
    if(['vimeo.com','www.vimeo.com','player.vimeo.com'].includes(host)){
      const id=path.match(/^\/(?:video\/)?([0-9]{6,12})\/?$/)?.[1];
      if(id)return {embed:'https://player.vimeo.com/video/'+id,watch:'https://vimeo.com/'+id,provider:'Vimeo'};
    }
    if(host==='drive.google.com'){
      const id=path.match(/^\/file\/d\/([A-Za-z0-9_-]{10,})\/(?:view|preview)?\/?$/)?.[1];
      if(id)return {embed:'https://drive.google.com/file/d/'+id+'/preview',watch:'https://drive.google.com/file/d/'+id+'/view',provider:'Google Drive'};
    }
  }catch{}
  return null;
}
