import {createCipheriv,createDecipheriv,createHash,randomBytes,randomUUID} from 'node:crypto';
import {db} from '../db.js';
import {env} from '../env.js';
import {ApiError} from '../lib/errors.js';
export interface PrivateStorage {put(key:string,data:Buffer,mime:string,owner:string):Promise<void>;get(key:string):Promise<{data:Buffer;mime:string}|null>;remove(key:string):Promise<void>}

/**
 * Clave de los documentos: sale de SECRET_KEY con un contexto propio, igual que los tokens de Mercado Pago (lib/seal.ts).
 * No hay una variable más que cargar ni guardar. Cambiar SECRET_KEY hace ilegibles los documentos ya subidos, como pasa con
 * los tokens de Mercado Pago y los códigos de verificación: no se rota sin un plan.
 */
export const documentKeyFrom=(secret:string)=>createHash('sha256').update('movi:private-documents:'+secret).digest();
const documentKey=()=>documentKeyFrom(env.secretKey);

/** Cifrado AES-256-GCM de un documento. `aad` (el id del objeto) queda autenticado: un archivo no puede reemplazar a otro. */
export function sealDocument(data:Buffer,aad:string,key:Buffer):string{
 if(key.length!==32)throw new Error('La clave de documentos debe tener 32 bytes');
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(aad));
 const body=Buffer.concat([cipher.update(data),cipher.final()]);
 return Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64');
}
export function openDocument(sealed:string,aad:string,key:Buffer):Buffer{
 const raw=Buffer.from(sealed,'base64');
 if(raw.length<29)throw new Error('Documento cifrado inválido');
 const decipher=createDecipheriv('aes-256-gcm',key,raw.subarray(0,12));decipher.setAAD(Buffer.from(aad));decipher.setAuthTag(raw.subarray(12,28));
 return Buffer.concat([decipher.update(raw.subarray(28)),decipher.final()]);
}

/** Tabla private_objects, siempre cifrada. Se borra con la cuenta del conductor (cascada en la base). */
export const neonPrivateStorage:PrivateStorage={
 async put(key,data,mime,owner){await db()`insert into private_objects(key,owner_id,mime,size_bytes,sealed) values(${key},${owner},${mime},${data.length},${sealDocument(data,key,documentKey())})`;},
 async get(key){
  const [row]=await db()`select mime,sealed from private_objects where key=${key}`;if(!row)return null;
  try{return {data:openDocument(row.sealed as string,key,documentKey()),mime:row.mime as string};}
  catch{throw new ApiError(500,'document_corrupt','No pudimos abrir el documento: está dañado o fue alterado.');}
 },
 async remove(key){await db()`delete from private_objects where key=${key}`;},
};

/** El demo no guarda documentos de nadie: es un entorno de revisión con cuentas autorizadas y datos sintéticos. */
export function privateStorage():PrivateStorage{
 if(env.mode==='demo')throw new ApiError(503,'document_storage_unconfigured','Los documentos no están habilitados en este entorno.');
 return neonPrivateStorage;
}
export function inspectDocument(mime:string,base64:string){
 if(base64.length>7*1024*1024||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64))throw new ApiError(400,'invalid_document','Documento inválido.');
 const data=Buffer.from(base64,'base64');
 if(!data.length||data.length>5*1024*1024)throw new ApiError(413,'document_too_large','Máximo 5 MB.');
 const valid=mime==='application/pdf'?data.subarray(0,5).toString()==='%PDF-':mime==='image/png'?data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):mime==='image/jpeg'?data[0]===255&&data[1]===216&&data[2]===255:false;
 if(!valid)throw new ApiError(400,'invalid_document','El formato no coincide con el contenido.');
 return {data,key:randomUUID(),digest:createHash('sha256').update(data).digest('hex')};
}
