const prefix='ugc-view-position-v1:';
export function readPosition(storage,module){try{const v=JSON.parse(storage.getItem(prefix+module)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{return {}}}
export function rememberPosition(storage,module,patch){try{const state={...readPosition(storage,module),...patch};storage.setItem(prefix+module,JSON.stringify(state));return true}catch{return false}}
export function restoreSelect(select,value){if(typeof value==='string'&&Array.from(select.options).some(o=>o.value===value))select.value=value}
export function safeScroll(value,max){return typeof value==='number'&&Number.isFinite(value)?Math.min(Math.max(0,value),Math.max(0,max)):0}
