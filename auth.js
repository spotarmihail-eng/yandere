(()=>{
const $=id=>document.getElementById(id);
let mode='login',busy=false;
function setMode(m){
  mode=m;$('ap2').hidden=m!=='reg';$('ago').textContent=m==='reg'?'Создать аккаунт':'Войти';
  $('tl').classList.toggle('on',m==='login');$('tr').classList.toggle('on',m==='reg');
  $('ap').autocomplete=m==='reg'?'new-password':'current-password';$('aerr').textContent='';
}
$('tl').onclick=()=>setMode('login');$('tr').onclick=()=>setMode('reg');
app.accounts().then(r=>{
  $('au').value=r.last||'';
  $('achips').replaceChildren(...r.names.map(n=>{const b=document.createElement('button');b.type='button';b.textContent=n;b.onclick=()=>{setMode('login');$('au').value=n;$('ap').focus()};return b}));
  if(!r.names.length)setMode('reg');
  (r.last?$('ap'):$('au')).focus();
});
function boot(){
  const a=document.createElement('script');a.src='themes.js';
  a.onload=()=>{const b=document.createElement('script');b.src='app.js';document.body.append(b)};
  document.body.append(a);
}
$('af').onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  const u=$('au').value.trim(),p=$('ap').value;
  if(mode==='reg'&&p!==$('ap2').value){$('aerr').textContent='Пароли не совпадают';return}
  busy=true;$('ago').disabled=true;
  const r=await (mode==='reg'?app.register(u,p):app.login(u,p));
  busy=false;$('ago').disabled=false;
  if(!r.ok){$('aerr').textContent=r.error;return}
  if(r.first)for(const k of ['cfg','marks','hist'])if(localStorage[k]!=null&&localStorage['u:'+r.user+':'+k]==null)localStorage['u:'+r.user+':'+k]=localStorage[k];
  window.USER=r.user;window.NAME=r.name;window.PART=r.part;
  $('auth').remove();document.body.classList.remove('locked');boot();
};
})();
