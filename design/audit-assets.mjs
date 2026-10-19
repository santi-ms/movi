import { readdir,readFile,writeFile,stat } from 'node:fs/promises';
import { resolve,dirname,relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import {createRequire} from 'node:module';
const base=dirname(fileURLToPath(import.meta.url));
const sharp=createRequire(resolve(process.env.MOVI_ASSET_MODULES,'package.json'))('sharp');
async function walk(dir){let out=[];for(const e of await readdir(dir,{withFileTypes:true})) out.push(...e.isDirectory()?await walk(resolve(dir,e.name)):[resolve(dir,e.name)]);return out;}
const files=(await walk(base)).filter(p=>/\.(png|svg)$/.test(p)).sort();
const rows=[];
for(const file of files){const m=await sharp(file).metadata();const name=relative(base,file).replaceAll('\\','/');
 let use=name.startsWith('brand/')?'Marca (candidato de integración)':name.startsWith('splash/')?'Inicio, modo indicado por nombre':name.startsWith('store/')?'Tienda: BORRADOR WEB, no enviar':name.startsWith('references/')?'Referencia del concepto, no integrar':'Ilustración, texto accesible aparte';
 if(name.startsWith('layers/'))use=name.startsWith('layers/sources/')?'Fuente transparente, sin alinear; usar SVG final':name.startsWith('layers/preview')?'QA estática, no capa':'Capa SVG alineada; orden/pivote en LAYERS.md';
 rows.push(`| [${name}](${name}) | ${m.width}×${m.height} | ${Math.round((await stat(file)).size/1024)} KB | ${use} |`);
 if(name==='brand/app-icon.png'&&(m.width!==1024||m.height!==1024||m.hasAlpha)) throw Error('Ícono incorrecto');
 if(name.startsWith('store/')&&(m.width!==1290||m.height!==2796||m.hasAlpha)) throw Error('Captura incorrecta');
}
const lum=hex=>{const c=hex.match(/\w\w/g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
const report={files:files.length,contrast:{inkOnYellow:contrast('0E0F13','FFC915'),yellowOnWhite:contrast('FFC915','FFFFFF'),whiteOnInk:contrast('FFFFFF','0E0F13')},source:'WCAG relative luminance formula; asset colors only, not a UI audit'};
await writeFile(resolve(base,'audit.json'),JSON.stringify(report,null,2)+'\n');
const intro=await readFile(resolve(base,'USO.md'),'utf8');
await writeFile(resolve(base,'ASSETS.md'),intro+'\n\n## Catálogo generado\n\n| Archivo | Dimensiones | Peso | Uso / estado |\n| --- | --- | --- | --- |\n'+rows.join('\n')+'\n');
console.log(JSON.stringify(report));
