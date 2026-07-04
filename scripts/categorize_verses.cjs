const fs=require('fs');
const path=require('path');
const BIBLIA=path.join(__dirname,'../attached_assets/biblia2es_rvr_1778273603358.json');
const CATS=path.join(__dirname,'../artifacts/versiculos/src/data/bible_categories.json');
const PUB=path.join(__dirname,'../artifacts/versiculos/public/bible_categories.json');
const BOOKS={gn:'Génesis',ex:'Éxodo',lv:'Levítico',nm:'Números',dt:'Deuteronomio',js:'Josué',jud:'Jueces',rt:'Rut','1sm':'1 Samuel','2sm':'2 Samuel','1kgs':'1 Reyes','2kgs':'2 Reyes','1ch':'1 Crónicas','2ch':'2 Crónicas',ezr:'Esdras',ne:'Nehemías',et:'Ester',job:'Job',ps:'Salmos',prv:'Proverbios',ec:'Eclesiastés',so:'Cantares',is:'Isaías',jr:'Jeremías',lm:'Lamentaciones',ez:'Ezequiel',dn:'Daniel',ho:'Oseas',jl:'Joel',am:'Amós',ob:'Abdías',jn:'Jonás',mi:'Miqueas',na:'Nahúm',hk:'Habacuc',zp:'Sofonías',hg:'Hageo',zc:'Zacarías',ml:'Malaquías',mt:'Mateo',mk:'Marcos',lk:'Lucas',jo:'Juan',act:'Hechos',rm:'Romanos','1co':'1 Corintios','2co':'2 Corintios',gl:'Gálatas',eph:'Efesios',ph:'Filipenses',cl:'Colosenses','1ts':'1 Tesalonicenses','2ts':'2 Tesalonicenses','1tm':'1 Timoteo','2tm':'2 Timoteo',tt:'Tito',phm:'Filemón',hb:'Hebreos',jm:'Santiago','1pe':'1 Pedro','2pe':'2 Pedro','1jo':'1 Juan','2jo':'2 Juan','3jo':'3 Juan',jd:'Judas',re:'Apocalipsis'};
const STOP=new Set('que de la el en y a los las un una su se no por con para lo le les al del como mas pero o si ya es son fue ser esta estan asi sus me mi tu te yo el ella ellos nosotros vosotros esto eso este esta estos estas porque sino tambien mas oh pues entonces cuando donde sobre hasta desde entre sin muy todo toda todos todas dios senor jehova habia diciendo casa contra mano manos delante tierra moises fueron pueblo hizo jerusalem david ciudad cual cuales juda dijo vino hijo hijos alli hombres despues estaba estaban ahora sera seran dicho dias lugar medio palabra palabras cada hermanos fuego luego anos otra otro conforme cosas parte habian campo sacerdote sacerdotes principes gentes ojos tres hablo puerta egipto israel ciudades vez tiempo grande gran dijeron dice haras haber hace mismo misma sido tenia hacia salio subio bien mal solo aun quien quienes cuanto tanto nombre nombres reino rey reyes hombre mujer mujeres tribu tribus familia familias oro plata bronce ano hecho hecha hechos hare hara pais paises region regiones lado lados frontera fronteras territorio siervo siervos criados criado dio dieron llego llegaron salieron entraron entro salido vuelto volvio tomo tomaron puso pusieron aqui aquel padre respondio padres antes siete causa aaron camino empero junto saul jacob monte desierto hermano cabeza envio fuera muchos asimismo varon salomon segun vinieron eran varones acontecio manera diez hicieron hacer mando cosa jose manana faraon cinco debajo gente ellas aquella hubo veinte cuatro beth habeis conmigo alrededor'.split(' '));
function norm(s){return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
function words(s){return norm(s).replace(/[^a-zñ\s]/g,' ').split(/\s+/).filter(w=>w.length>3&&!STOP.has(w));}

const strip=s=>s.replace(/^\uFEFF/,'');
const biblia=JSON.parse(strip(fs.readFileSync(BIBLIA,'utf8')));
const data=JSON.parse(strip(fs.readFileSync(CATS,'utf8')));

const todos=[];
for(const b of biblia){
  const nombre=BOOKS[b.abbrev]||b.abbrev;
  b.chapters.forEach((cap,ci)=>{
    cap.forEach((texto,vi)=>{
      todos.push({ref:`${nombre} ${ci+1}:${vi+1}`,texto});
    });
  });
}

const catalogadas=new Set();
for(const cat of data.categorias){
  for(const linea of data.versiculos[cat]||[]){
    const ref=linea.split(' - ')[0];
    catalogadas.add(ref);
  }
}

const kwPorCat={};
for(const cat of data.categorias){
  const freq={};
  for(const linea of data.versiculos[cat]||[]){
    const txt=linea.split(' - ').slice(1).join(' - ');
    for(const w of words(txt)) freq[w]=(freq[w]||0)+1;
  }
  kwPorCat[cat]=new Set(Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,20).map(e=>e[0]));
}

const pendientes=[];
for(const v of todos){
  if(catalogadas.has(v.ref)) continue;
  const vw=words(v.texto);
  if(!vw.length) continue;
  let mejor=null,mejorScore=0;
  for(const cat of data.categorias){
    const kws=kwPorCat[cat];
    let score=0;
    for(const w of vw) if(kws.has(w)) score++;
    if(score>mejorScore){mejorScore=score;mejor=cat;}
  }
  if(mejor&&mejorScore>=2){
    data.versiculos[mejor].push(`${v.ref} - ${v.texto}`);
  } else {
    pendientes.push({ref:v.ref,texto:v.texto,vw});
  }
}

const freqGlobal={};
for(const p of pendientes) for(const w of new Set(p.vw)) freqGlobal[w]=(freqGlobal[w]||0)+1;
const temas=Object.entries(freqGlobal).sort((a,b)=>b[1]-a[1]).slice(0,40).map(e=>e[0]);
const nuevasCats={};
for(const tema of temas){
  const nombre=tema.charAt(0).toUpperCase()+tema.slice(1);
  if(data.categorias.includes(nombre)) continue;
  nuevasCats[nombre]=tema;
}
let nuevas=0;
for(const nombre of Object.keys(nuevasCats)){
  data.categorias.push(nombre);
  data.versiculos[nombre]=[];
  nuevas++;
}
data.categorias.push('Miscelánea');
data.versiculos['Miscelánea']=[];
for(const p of pendientes){
  const vwSet=new Set(p.vw);
  const cat=Object.entries(nuevasCats).find(([n,t])=>vwSet.has(t));
  const destino=cat?cat[0]:'Miscelánea';
  data.versiculos[destino].push(`${p.ref} - ${p.texto}`);
}

data.total=Object.values(data.versiculos).reduce((s,a)=>s+a.length,0);

fs.writeFileSync(CATS,JSON.stringify(data));
if(fs.existsSync(path.dirname(PUB))) fs.writeFileSync(PUB,JSON.stringify(data));
console.log(`categorias:${data.categorias.length} total:${data.total} nuevas:${nuevas}`);
