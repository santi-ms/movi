// Static layout of generated transparent sources. No animation/runtime dependency.
import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
const root=import.meta.dirname;
const sharp=createRequire(resolve(process.env.MOVI_ASSET_MODULES,'package.json'))('sharp');
const layers=[
  {id:'01-road',z:0,pivot:[768,900]},
  {id:'02-buildings',z:1,pivot:[1120,540]},
  {id:'03-tree',z:2,pivot:[175,745],matrix:[.86,0,0,.77,0,13]},
  {id:'04-lamp',z:3,pivot:[1458,815]},
  {id:'05-shadows',z:4,pivot:[1000,830]},
  {id:'06-woman-body',z:5,pivot:[350,852]},
  {id:'07-waving-arm',z:6,pivot:[530,380],matrix:[.8,0,0,.617,90,90]},
  {id:'10-wheel-front',z:7,pivot:[1258,785],group:'car',matrix:[.53,0,0,.53,643,398]},
  {id:'11-wheel-rear',z:8,pivot:[1462,750],group:'car',matrix:[.75,0,0,.75,387,185]},
  {id:'09-car-body',z:9,pivot:[1060,835],group:'car',matrix:[.7,0,0,.7,448,214]},
  {id:'08-driver',z:10,pivot:[1170,530],group:'car',matrix:[.32,0,0,.32,813,309],clip:'M1010 395 L1245 398 L1233 544 L1045 535 Z'},
];
let all='';const audit=[];
for(const layer of layers){
  const png=await readFile(resolve(root,'sources',layer.id+'.png'));
  const meta=await sharp(png).metadata();const stats=await sharp(png).stats();
  if(meta.width!==1536||meta.height!==1024||!meta.hasAlpha||stats.channels[3].min!==0)throw Error('Capa sin lienzo/alpha esperado: '+layer.id);
  const matrix=layer.matrix??[1,0,0,1,0,0];
  const clip=layer.clip?`clip-path="url(#clip-${layer.id})"`:'';
  const inner=(layer.clip?`<defs><clipPath id="clip-${layer.id}"><path d="${layer.clip}"/></clipPath></defs>`:'')+
    `<g ${clip}><image width="1536" height="1024" transform="matrix(${matrix.join(' ')})" href="data:image/png;base64,${png.toString('base64')}"/></g>`;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1024" viewBox="0 0 1536 1024">${inner}</svg>`;
  await writeFile(resolve(root,layer.id+'.svg'),svg+'\n');all+=inner;
  audit.push({id:layer.id,z:layer.z,pivot:layer.pivot,group:layer.group??null,matrix,alphaMin:stats.channels[3].min,alphaMax:stats.channels[3].max,width:1536,height:1024});
}
await writeFile(resolve(root,'layout.json'),JSON.stringify({canvas:[1536,1024],layers:audit},null,2)+'\n');
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1024" viewBox="0 0 1536 1024">${all}</svg>`;
await writeFile(resolve(root,'preview.svg'),svg+'\n');
// Render only the static composition for QA; source pixels remain untouched.
for(const [name,color] of [['light','#FFFFFF'],['dark','#0E0F13']])await sharp(Buffer.from(svg)).flatten({background:color}).png().toFile(resolve(root,`preview-${name}.png`));
console.log(`${layers.length} capas transparentes alineadas, originales preservados; preview estático claro/oscuro.`);
