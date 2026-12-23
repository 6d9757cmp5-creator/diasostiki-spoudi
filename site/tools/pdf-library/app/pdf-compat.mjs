// PDF.js 6 uses Map/WeakMap getOrInsert(Computed), which many current browsers do not have yet (the viewer then
// fails with "getOrInsertComputed is not a function"). Same behaviour, added only where missing.
for(const C of [Map,WeakMap]){
 if(!C.prototype.getOrInsert)Object.defineProperty(C.prototype,'getOrInsert',{value(key,value){if(!this.has(key))this.set(key,value);return this.get(key)},writable:true,configurable:true});
 if(!C.prototype.getOrInsertComputed)Object.defineProperty(C.prototype,'getOrInsertComputed',{value(key,fn){if(!this.has(key))this.set(key,fn(key));return this.get(key)},writable:true,configurable:true});
}

// PDF.js also uses these methods in its dedicated worker, a separate JS realm.
function provide(target,key,value){
 if(typeof target[key]!=='function')Object.defineProperty(target,key,{value,writable:true,configurable:true});
}
provide(Uint8Array.prototype,'toHex',function(){
 return Array.from(this,b=>b.toString(16).padStart(2,'0')).join('');
});
provide(Uint8Array,'fromBase64',text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0)));
provide(Uint8Array.prototype,'toBase64',function(){
 let data='';
 for(let i=0;i<this.length;i+=8192)data+=String.fromCharCode(...this.subarray(i,i+8192));
 return btoa(data);
});
