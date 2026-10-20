import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const names=['API','API-OPERACION','API-ROUTES','API-MATRIZ','OPERACION','ENTORNOS','TAREAS','ESTADO','REGISTRO','BUZON','PRIVACIDAD-DATOS','APPLE-REVIEW','TIENDA-FICHA','MIGRACIONES','DESPLIEGUE-RECUPERACION'];
const files=[...names.map(n=>'docs/'+n+'.md'),...readdirSync(resolve(root,'docs/legales')).filter(n=>n.endsWith('.md')).map(n=>'docs/legales/'+n)];
const broken=[];let count=0;
for(const file of files){const full=resolve(root,file),text=readFileSync(full,'utf8');
 for(const match of text.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)){
  let target=match[1].trim().replace(/^<|>$/g,'');if(/^[A-Za-z][A-Za-z0-9+.-]*:/.test(target)||target.startsWith('#'))continue;
  target=decodeURIComponent(target.split('#')[0]);if(!target)continue;count++;
  if(!existsSync(resolve(dirname(full),target)))broken.push(file+': '+target);
 }
 if(text.includes('\uFFFD'))broken.push(file+': invalid replacement character');
 if(file.includes('/legales/')&&(!text.includes('[PENDIENTE')||!text.toLowerCase().includes('borrador')))broken.push(file+': legal draft markers missing');
}
if(broken.length)throw Error(broken.join('\n'));console.log(`${files.length} documentos y ${count} destinos locales comprobados; marcadores legales preservados. No verifica URLs remotas ni anclas históricas.`);
