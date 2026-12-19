// Local edition shares only Control Center records and export timestamps.
// Keep editor drafts, media, sync flags and preferences apart from account storage.
(() => {
  const raw = window.localStorage;
  const shared = new Set(['ugc-studio-v1','ugc-last-backup-export-v1']);
  const prefix = 'ugc-device:';
  const key = k => shared.has(k) ? k : prefix + k;
  const keys = () => Object.keys(raw).filter(k=>shared.has(k)||k.startsWith(prefix)).map(k=>k.replace(/^ugc-device:/,''));
  const storage = {
    getItem:k=>raw.getItem(key(k)), setItem:(k,v)=>raw.setItem(key(k),v),
    removeItem:k=>raw.removeItem(key(k)),key:i=>keys()[i]??null,
    get length(){return keys().length}
  };
  Object.defineProperty(window,'localStorage',{value:storage,configurable:true});
  const db = indexedDB.open.bind(indexedDB);
  indexedDB.open = (name,...args)=>db(name==='ugc-device:workspace-v1'?name:prefix+name,...args);
  const read = window.fetch.bind(window);
  window.fetch = async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input,location.href);
    const method = options?.method || input?.method || 'GET';
    if (['blob:','data:'].includes(url.protocol)) return read(input,options);
    if (url.origin !== location.origin || !['GET','HEAD'].includes(method) || /^\/(v1|api)(\/|$)/i.test(url.pathname))
      throw Error('Esta operación requiere la cuenta privada.');
    return read(input,{...options,credentials:'omit',redirect:'error'});
  };
})();
