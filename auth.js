(async()=>{
  const r=await app.start();
  window.USER=r.user;window.NAME=r.name;window.PART=r.part;
  if(r.user==='default')for(const k of ['cfg','marks','hist'])if(localStorage[k]!=null&&localStorage['u:default:'+k]==null)localStorage['u:default:'+k]=localStorage[k];
  const a=document.createElement('script');a.src='themes.js';
  a.onload=()=>{const b=document.createElement('script');b.src='app.js';document.body.append(b)};
  document.body.append(a);
})();
