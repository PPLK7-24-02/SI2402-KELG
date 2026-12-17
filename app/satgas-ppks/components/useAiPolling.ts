"use client";

import {useEffect,useState,useCallback} from "react";

// Recursive timeout prevents overlapping requests when the server is slow.
// Private endpoints use session cookies; never poll from hidden tabs.
export function useAiPolling<T>(url:string|null, interval=10_000) {
  const [state,setState]=useState<{url:string|null;data:T|null;error:string;loading:boolean}>({url:null,data:null,error:"",loading:true});
  const [version,setVersion]=useState(0);
  const refresh=useCallback(()=>setVersion(n=>n+1),[]);
  useEffect(()=>{
    if(!url)return;
    let disposed=false, timer:ReturnType<typeof setTimeout>|undefined;
    let controller:AbortController|undefined;
    async function tick(){
      if(disposed)return;
      if(document.visibilityState==="hidden"){
        timer=setTimeout(tick,interval);return;
      }
      controller=new AbortController();
      const timeout=setTimeout(()=>controller?.abort(),8000);
      try{
        const r=await fetch(url!,{cache:"no-store",signal:controller.signal});
        const json=await r.json();
        if(!r.ok||!json.success)throw new Error(r.status===401||r.status===403?"Sesi tidak tersedia. Silakan masuk kembali.":"Pembaruan belum berhasil.");
        if(!disposed)setState({url,data:json.data,error:"",loading:false});
      }catch(e){
        if(!disposed)setState(s=>({url,data:s.url===url?s.data:null,
          error:e instanceof Error&&e.name!=="AbortError"?e.message:"Pembaruan melewati batas waktu.",loading:false}));
      }finally{
        clearTimeout(timeout);
        if(!disposed)timer=setTimeout(tick,interval);
      }
    }
    void tick();
    return ()=>{disposed=true;if(timer)clearTimeout(timer);controller?.abort();};
  },[url,interval,version]);
  return {...(url&&state.url===url?state:{data:null,error:"",loading:!!url}),refresh};
}
