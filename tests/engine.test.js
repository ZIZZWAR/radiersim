import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as e from '../src/engine.js';
import {PRESETS,IDS,uniformLoads,symmetricLoads,loadResultants} from '../src/loading.js';
import {CELLS} from '../src/geometry.js';
import {validate,modelWarnings} from '../src/validation.js';
const p=e.DEFAULTS,A=PRESETS['Modèle A'].loads;
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${a} ≠ ${b}`);
const scaled=(loads,k)=>Object.fromEntries(Object.entries(loads).map(([id,v])=>[id,v*k]));

test('unités et forces : 300 m², q=30 kPa donne 9 000 kN',()=>{
 close(Object.values(CELLS).reduce((s,c)=>s+c.area,0),300);
 const r=loadResultants(uniformLoads(30),true);close(r.total,9000);close(r.Mx,0);close(r.My,0);
 for(const q of Object.values(r.pressures))close(q,30);
});
test('moments indépendants et signes des scénarios historiques',()=>{
 for(const [name,total,Mx,My] of [['Modèle A',9000,0,0],['Modèle B',9000,0,-10000],['Modèle C',9680,-20250,-33100]]){
  const r=loadResultants(PRESETS[name].loads);close(r.total,total);close(r.Mx,Mx);close(r.My,My);close(r.total*(r.xR-7.5),My);close(-r.total*(r.yR-10),Mx);
 }
 const r=e.rigidResponse(PRESETS['Modèle C'].loads,p);assert.ok(r.thetaY<0&&r.thetaX>0);close(r.Kry*r.thetaY,r.My);close(-r.Krx*r.thetaX,r.Mx);close(r.Kz*r.s0/1000,r.total);
});
test('Steinbrenner : valeur tabulée carrée M=1 N=0,2 et limite Boussinesq',()=>{
 // Bowles, Foundation Analysis and Design: I1≈0.009, I2≈0.041.
 close(e.steinbrennerCorner(1,1,.2,1,0.5),.75*.009,0.0004);
 close(e.steinbrennerCorner(1,1,.2,1,0),.009+.041,0.001);
 // Independent half-space corner integral for a rectangle.
 const b=3,l=7,E=10000,nu=.3;
 const expected=(1-nu**2)/(Math.PI*E)*(b*Math.asinh(l/b)+l*Math.asinh(b/l));
 close(e.steinbrennerCorner(b,l,1e9,E,nu),expected,1e-8);
});
test('H nul et H tendant vers zéro ne donnent aucun tassement résiduel',()=>{
 assert.equal(e.steinbrennerCorner(2,5,0,10000,.35),0);
 assert.ok(Math.abs(e.steinbrennerCorner(2,5,1e-7,10000,.35))<1e-10);
});
test('superposition de Newmark équivalente à un rectangle uniforme entier',()=>{
 const loads=uniformLoads(45);
 for(const [x,y] of [[0,0],[7.5,10],[4,6],[15,20],[5,13.75]])close(e.calculateFlexibleSettlement(loads,x,y,p),1000*e.rectSettlement(0,15,0,20,x,y,45,p));
});
test('symétrie de l’influence et du chargement',()=>{
 close(e.steinbrennerCorner(3,7,20,10000,.35),e.steinbrennerCorner(7,3,20,10000,.35));
 close(e.calculateFlexibleSettlement(A,2,3,p),e.calculateFlexibleSettlement(A,13,17,p));
 const loads=symmetricLoads(A,'A1',111);for(const id of ['A1','C1','A3','C3'])assert.equal(loads[id],111);
 const r=loadResultants(loads);close(r.Mx,0);close(r.My,0);
});
test('doublement Es : tassements souples et rigides divisés par deux ; impédances doublées',()=>{
 const p2={...p,Es:20};
 close(e.calculateFlexibleSettlement(A,7.5,10,p2),e.calculateFlexibleSettlement(A,7.5,10,p)/2);
 close(e.getRigidSettlement(A,7.5,10,p2),e.getRigidSettlement(A,7.5,10,p)/2);
 close(e.staticImpedances(p2).Kz,2*e.staticImpedances(p).Kz);
});
test('ν et H interviennent ; absence explicite de correction H pour Gazetas',()=>{
 const s=e.calculateFlexibleSettlement(A,7.5,10,p);
 assert.notEqual(e.calculateFlexibleSettlement(A,7.5,10,{...p,nu:.2}),s);
 const small=e.calculateFlexibleSettlement(A,7.5,10,{...p,H:5});const large=e.calculateFlexibleSettlement(A,7.5,10,{...p,H:40});assert.ok(small<s&&s<large);
 assert.deepEqual(e.staticImpedances({...p,H:5}),e.staticImpedances(p));
});
test('Gazetas : substitution numérique indépendante, impédances finies et positives',()=>{
 // Analytic spot check, independent numeric substitution for actual 15×20 geometry.
 const G=10000/2.7;close(e.staticImpedances(p).Kz,2*G*10/.65*(.73+1.54*Math.pow(.75,.75)));
 const k=e.staticImpedances(p);for(const v of Object.values(k))assert.ok(Number.isFinite(v)&&v>0);
});
test('chargement linéaire pour souple, épaisseurs intermédiaires et rigide',()=>{
 for(const d of [0,.4,.6,.8,Infinity])close(e.calculateRealSettlement(scaled(A,2),5,8,d,p),2*e.calculateRealSettlement(A,5,8,d,p));
});
test('limites souple et rigide exactes ; interpolation dans l’enveloppe et rigidité en d³',()=>{
 const sf=e.calculateFlexibleSettlement(A,5,8,p),sr=e.getRigidSettlement(A,5,8,p);
 close(e.calculateRealSettlement(A,5,8,0,p),sf);close(e.calculateRealSettlement(A,5,8,Infinity,p),sr);
 for(const d of [.4,.6,.8,2]){const s=e.calculateRealSettlement(A,5,8,d,p);assert.ok(s>=Math.min(sf,sr)&&s<=Math.max(sf,sr));}
 close(e.getKrs(.8,p),8*e.getKrs(.4,p));assert.ok(e.getAttenuationFactor(.8,p)<e.getAttenuationFactor(.4,p));
});
test('charge nulle, coins et limites d’interface : pas de NaN ni validation EC2 fictive',()=>{
 const loads=uniformLoads(0);for(const d of [0,.6,Infinity])close(e.calculateRealSettlement(loads,0,0,d,p),0);
 for(const d of [0,.6,Infinity])for(const r of e.computeInterfaceShearRows(A,d,p)){for(const k of ['Ved','V_rdc','ratio','dsCurv','beta'])assert.ok(Number.isFinite(r[k]));assert.equal(r.applicable,d===.6);}
});
test('validations et avertissements de domaine',()=>{
 assert.deepEqual(validate(p,A,.6),[]);
 for(const key of ['Es','H','alpha'])assert.ok(validate({...p,[key]:0},A,.6).length);
 assert.ok(validate({...p,nu:.5},A,.6).length);assert.ok(validate(p,{...A,A1:-1},.6).length);assert.ok(validate(p,{...A,A1:NaN},.6).length);assert.ok(validate(p,A,11).length);
 assert.ok(modelWarnings(p,PRESETS['Modèle C'].loads,'S5').some(w=>w.includes('hors noyau')));
 assert.ok(modelWarnings(p,A,'S5').some(w=>w.includes('spécifique')));
});
test('catalogue versionné : 114 identifiants uniques, paramètres sourcés, jamais de fausse valeur RPS',()=>{
 const c=JSON.parse(readFileSync(new URL('../data/soils.json',import.meta.url)));assert.equal(new Set(c.soils.map(s=>s.id)).size,114);
 for(const site of ['S1','S2','S3','S4','S5']){assert.ok(c.soils.some(s=>s.id.startsWith('ma-')&&s.potentialRpsClasses.includes(site)),`Aucun sol marocain pour ${site}`);}
 for(const s of c.soils){assert.ok(s.potentialRpsClasses.length);for(const a of Object.values(s.parameters)){assert.equal(a.typical,null);if(a.min!==null){assert.ok(c.references[a.source]);assert.ok(a.min<=a.max);}}}
});
test('régression originale conservée et correction Steinbrenner quantifiée',()=>{
 const source=readFileSync(new URL('../original/methode_manual_v2_rupture.html',import.meta.url),'utf8').replace(/\r\n/g,'\n').split('<script>')[1].split('</script>')[0];
 const math=source.slice(0,source.indexOf('    /* =========================================================================\n       3.'));
 const ctx={};vm.runInNewContext(math+'\nresult={flex:calculateFlexibleSettlement("Modèle A",7.5,10),rigid:getRigidSettlement("Modèle A",7.5,10),real:calculateRealSettlement("Modèle A",7.5,10,.6)};',ctx,{timeout:1000});
 close(ctx.result.rigid,27.07);assert.ok(ctx.result.flex>e.calculateFlexibleSettlement(A,7.5,10,p));
});
