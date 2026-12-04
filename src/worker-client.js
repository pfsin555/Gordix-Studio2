export function createPathWorker(){
 if(typeof globalThis.__GORDIX_WORKER_SOURCE__==='string'){
  const url=URL.createObjectURL(new Blob([globalThis.__GORDIX_WORKER_SOURCE__],{type:'text/javascript'}));
  let worker;try{worker=new Worker(url);}catch(error){URL.revokeObjectURL(url);throw error;}
  const terminate=worker.terminate.bind(worker);worker.terminate=()=>{terminate();URL.revokeObjectURL(url);};return worker;
 }
 return new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
}
