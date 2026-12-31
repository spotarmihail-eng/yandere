// Делает компактный список рекламных доменов: node tools/mkads.js вход.txt adblock.txt
const fs=require('fs');
const safe=new Set(['google.com','youtube.com','discord.com','discordapp.com','gstatic.com','googleapis.com','openai.com','chatgpt.com','cloudflare.com','github.com','twitch.tv','telegram.org','yandex.ru','vk.com','microsoft.com','apple.com','googlevideo.com','ytimg.com','ggpht.com']);
const ds=new Set();
for(let l of fs.readFileSync(process.argv[2],'utf8').split('\n')){
  l=l.split('#')[0].trim();if(!l)continue;
  const d=l.split(/\s+/).pop().toLowerCase().replace(/\.$/,'');
  if(/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)&&!safe.has(d))ds.add(d);
}
const keep=new Set(ds);
for(const d of ds){const p=d.split('.');for(let i=1;i<p.length-1;i++)if(ds.has(p.slice(i).join('.'))){keep.delete(d);break}}
if(keep.size<5000)process.exit(1);
fs.writeFileSync(process.argv[3],[...keep].sort().join('\n')+'\n');
console.log(ds.size,'->',keep.size);
