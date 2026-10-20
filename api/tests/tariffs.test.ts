import test from 'node:test';
import assert from 'node:assert/strict';
import {priceFor} from '../src/lib/pricing.js';
test('tariff properties: initial prices unchanged, monotonic, nonnegative and round to ARS50',()=>{
 for(const [id,base,km,min,floor,fee] of [['moto',900,520,60,2000,150],['auto',1800,950,120,3500,250],['remis',2200,1100,140,4200,250],['xl',2800,1400,170,5500,300]] as const){
  const t={id,name:id,tagline:'',seats:4,base_fare:base,per_km:km,per_min:min,min_fare:floor,booking_fee:fee};let before=0;
  for(let i=0;i<=1500;i++){const v=priceFor(t,i*100,i*6);assert.ok(v>=before&&v>=0);assert.equal(v%50,0);assert.equal(v,Math.round((Math.max(floor,base+km*i/10+min*i/10)+fee)/50)*50);before=v;}
 }
});
