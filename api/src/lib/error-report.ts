import {createHash} from 'node:crypto';

/**
 * Limpia el texto de un error antes de guardarlo: la app puede incluir sin querer un correo, un teléfono, un token o
 * el query de una URL en el mensaje. Se reemplazan por marcas y se recorta. No es una garantía absoluta: por eso el
 * reporte tampoco lleva usuario, cuenta ni identificador del dispositivo.
 */
export function scrubText(input:string,max:number):string{
 return input
  .replace(/eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g,'[token]')
  .replace(/Bearer\s+[\w.~+/=-]{8,}/gi,'Bearer [token]')
  .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,'[correo]')
  .replace(/(https?:\/\/[^\s?#)'"]+)\?[^\s)'"]*/g,'$1?[query]')
  .replace(/\+?\d[\d\s().-]{7,}\d/g,'[número]')
  .replace(/\b[0-9a-f]{32,}\b/gi,'[código]')
  .slice(0,max);
}

/** Agrupa el mismo error: tipo + mensaje sin números + primeras líneas de la pila. */
export function errorFingerprint(kind:string,message:string,stack:string|null):string{
 const head=message.replace(/\d+/g,'#').slice(0,160);
 const frames=(stack??'').split('\n').slice(0,3).map(l=>l.replace(/\d+/g,'#').trim()).join('|').slice(0,300);
 return createHash('sha256').update(kind+'\n'+head+'\n'+frames).digest('hex').slice(0,32);
}
