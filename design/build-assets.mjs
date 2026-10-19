// Fuentes vectoriales y composición de capturas reales. No modifica la app.
import { mkdir, writeFile, copyFile, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const bundle=process.env.MOVI_ASSET_MODULES;
if(!bundle) throw Error('Fijá MOVI_ASSET_MODULES al node_modules con sharp (ver ASSETS.md).');
const sharp=createRequire(resolve(bundle,'package.json'))('sharp');
const base=resolve(root,'design');
for(const folder of ['brand','splash','store','references']) await mkdir(resolve(base,folder),{recursive:true});
const ink='#0E0F13',yellow='#FFC915';
const svg=(w,h,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const route=(color)=>`<g fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round"><path d="M55 225 C90 225 110 210 110 170 V118 C110 22 240 22 240 118 V185 C240 275 370 275 370 185 V118 C370 22 500 22 500 118 V176" stroke-width="48"/><circle cx="500" cy="220" r="28" stroke-width="18"/></g>`;
const word=(color)=>`<g fill="none" stroke="${color}" stroke-width="72" stroke-linecap="round" stroke-linejoin="round"><path d="M70 280V170C70 65 220 65 220 170V280 M220 170C220 65 370 65 370 170V280"/><circle cx="540" cy="190" r="90"/><path d="M725 107L815 280L905 107 M1000 160V280"/></g><circle cx="1000" cy="65" r="37" fill="${color}"/>`;
async function asset(name,w,h,body){
 const source=svg(w,h,body);await writeFile(resolve(base,name+'.svg'),source);
 const rendered=sharp(Buffer.from(source));
 if(name==='brand/app-icon' || /^splash\/splash-(light|dark)$/.test(name)) rendered.removeAlpha();
 await rendered.png().toFile(resolve(base,name+'.png'));
}
for(const [name,color] of [['ink',ink],['white','#FFFFFF'],['yellow',yellow]]) await asset('brand/symbol-'+name,600,300,route(color));
for(const [name,color] of [['ink',ink],['white','#FFFFFF']]) await asset('brand/wordmark-'+name,1075,360,word(color));
await asset('brand/app-icon',1024,1024,`<rect width="1024" height="1024" fill="${yellow}"/><g transform="translate(105 300) scale(1.4)">${route(ink)}</g>`);
for(const [name,bg,color] of [['light','#FFFFFF',ink],['dark',ink,'#FFFFFF']]) {
 await asset('splash/splash-'+name,1290,2796,`<rect width="1290" height="2796" fill="${bg}"/><g transform="translate(285 1278) scale(.67)">${word(color)}</g>`);
 await asset('splash/splash-mark-'+name,1024,1024,`<g transform="translate(105 300) scale(1.4)">${route(color)}</g>`);
}
// Conservados como referencias: no se recomiendan para producción por el ruido del raster.
await copyFile(resolve(root,'output/branding-proposals/movi-tipografia-v1.png'),resolve(base,'references/wordmark-proposal.png'));
await copyFile(resolve(root,'output/branding-proposals/movi-simbolo-v1.png'),resolve(base,'references/symbol-proposal.png'));

const pages=[
 ['01-pedi-tu-viaje','Pedí tu viaje','Elegí origen y destino.','docs/evidence/pasajero/options-light.jpg'],
 ['02-segui-el-recorrido','Seguí el recorrido','Tu viaje, paso a paso.','docs/evidence/pasajero/trip-dark.jpg'],
 ['03-modo-conductor','También podés manejar','Dos modos en una app.','docs/evidence/conductor/ux-03/claro/claro-18-inicio-despues-del-viaje.jpg'],
 ['04-tu-actividad','Tu actividad, a mano','Revisá tus viajes e importes.','docs/evidence/conductor/ux-03/claro/claro-19-importes.jpg'],
];
const evidence=[];
const font=(weight)=>resolve(root,`mobile/node_modules/@expo-google-fonts/figtree/${weight}/Figtree_${weight}.ttf`);
async function textLayer(text,size,color,weight='700Bold') {
  return sharp({text:{text:`<span foreground="${color}">${text}</span>`,font:`Figtree ${size}`,fontfile:font(weight),rgba:true,dpi:72}}).png().toBuffer();
}
for(let i=0;i<pages.length;i++){
 const [name,title,subtitle,path]=pages[i];const dark=i===1;
 const bg=dark?ink:yellow,fg=dark?'#FFFFFF':ink;
 const source=resolve(root,path);const shot=await sharp(source).metadata();
 const screen=await sharp(source).resize({width:1000,height:1970,fit:'inside'}).png().toBuffer();
 const sm=await sharp(screen).metadata();
 const x=Math.round((1290-sm.width)/2),y=650;
 // Texto de composición promocional, no se inventan pantallas ni se retoca el contenido de la captura.
 const backdrop=svg(1290,2796,`<rect width="1290" height="2796" fill="${bg}"/><g transform="translate(90 80) scale(.24)">${word(fg)}</g><text x="90" y="360" fill="${fg}" font-family="sans-serif" font-weight="700" font-size="88">${title}</text><text x="90" y="455" fill="${fg}" font-family="sans-serif" font-size="43">${subtitle}</text><rect x="${x-18}" y="${y-18}" width="${sm.width+36}" height="${sm.height+36}" rx="50" fill="${fg}"/><text x="90" y="2720" fill="${fg}" font-family="sans-serif" font-size="30">BORRADOR · captura web · datos de demostración</text>`);
 // Texto con la fuente local explícita; SVG sans-serif cae a serif en algunos Windows.
 const blankBackdrop=backdrop.replace(/<text[\s\S]*?<\/text>/g,'');
 const heading=await textLayer(title,88,fg);
 const subtitleImage=await textLayer(subtitle,43,fg,'400Regular');
 const footer=await textLayer('BORRADOR · captura web · datos de demostración',30,fg,'400Regular');
 await sharp(Buffer.from(blankBackdrop)).composite([{input:screen,left:x,top:y},{input:heading,left:90,top:285},{input:subtitleImage,left:90,top:412},{input:footer,left:90,top:2680}]).removeAlpha().png().toFile(resolve(base,'store',name+'.png'));
 evidence.push({file:'store/'+name+'.png',source:path,sourceSize:[shot.width,shot.height],outputSize:[1290,2796],status:'draft-web-not-for-submission'});
}
await writeFile(resolve(base,'store/sources.json'),JSON.stringify(evidence,null,2)+'\n');
console.log('Marca, inicio y cuatro capturas promocionales borrador exportados en design/.');
