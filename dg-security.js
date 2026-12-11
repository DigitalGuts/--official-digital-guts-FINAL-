/* Customer verification */
(() => {
  const API="https://dry-leaf-094d.digitalguts15.workers.dev";
  let loader;
  const load=()=>loader||(loader=new Promise((resolve,reject)=>{
    if(window.turnstile){resolve(window.turnstile);return;}
    const script=document.createElement("script");
    script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async=true;script.defer=true;
    script.onload=()=>window.turnstile?resolve(window.turnstile):reject(new Error("Security verification unavailable."));
    script.onerror=()=>reject(new Error("Security verification unavailable."));
    document.head.appendChild(script);
  }).catch(e=>{loader=null;throw e;}));
  const config=async()=>{
    const r=await fetch(API+"/store-mode",{cache:"no-store"});
    if(!r.ok)throw new Error("Store verification unavailable. Please try again.");
    return r.json();
  };
  async function token(container,action,sitekey){
    if(!sitekey)sitekey=(await config()).turnstileSiteKey;
    if(!sitekey)throw new Error("Security verification is temporarily unavailable. Please try again.");
    const turnstile=await load();
    return new Promise((resolve,reject)=>{
      let widget,done=false;
      const timer=setTimeout(()=>finish(new Error("Security verification timed out. Please try again.")),120000);
      function finish(error,value){
        if(done)return;done=true;clearTimeout(timer);
        if(widget!==undefined)try{turnstile.remove(widget);}catch{}
        if(error)reject(error);else resolve(value);
      }
      try{
        widget=turnstile.render(container,{sitekey,action,theme:"dark",size:"flexible",appearance:"interaction-only",execution:"execute",callback:value=>finish(null,value),"error-callback":()=>finish(new Error("Security verification failed. Please try again.")),"expired-callback":()=>finish(new Error("Security verification expired. Please try again.")),"timeout-callback":()=>finish(new Error("Security verification timed out. Please try again."))});
        turnstile.execute(widget);
      }catch(e){finish(new Error("Security verification could not start. Please try again."));}
    });
  }
  window.DG_SECURITY={config,token};
})();
