import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hasBookAndTable,isMapEligible,pendingIssues} from '../lib/catalog-rules.ts';

const read=name=>JSON.parse(readFileSync(new URL(`../data/${name}`,import.meta.url)));
const catalog=read('catalog.json');
const materialUrls=new Set(read('materials.json').map(m=>m.url));
const book={url:'https://drive.google.com/book'},table={url:'https://drive.google.com/table'};
const urls=new Set([book.url,table.url]);
const base={id:'x',book,tables:[table],addressReviewStatus:'Conferido',lat:-22.9,lng:-43.1};

test('map requires book, table and validated exact coordinates together',()=>{
  assert.equal(isMapEligible(base,urls),true);
  assert.equal(isMapEligible({...base,book:null},urls),false);
  assert.equal(isMapEligible({...base,tables:[]},urls),false);
  assert.equal(isMapEligible({...base,addressReviewStatus:'Precisa de apoio'},urls),false);
  assert.equal(isMapEligible({...base,lat:null},urls),false);
  assert.equal(isMapEligible({...base,lng:undefined},urls),false);
  assert.equal(isMapEligible({...base,lat:Number.NaN},urls),false);
  assert.equal(isMapEligible(base,new Set([book.url])),false,'table link must exist in the materials inventory');
  assert.deepEqual(pendingIssues(base,urls),[]);
  assert.deepEqual(pendingIssues({...base,book:null,lat:null},urls),['Book pendente','Coordenadas ou endereço a confirmar']);
});

test('current catalog: everyone stays listed and the map only holds eligible projects',()=>{
  const ids=catalog.map(p=>p.id);
  assert.equal(new Set(ids).size,ids.length,'catalog ids must be unique');
  const complete=catalog.filter(p=>hasBookAndTable(p,materialUrls));
  const onMap=catalog.filter(p=>isMapEligible(p,materialUrls));
  assert.ok(onMap.length>0&&onMap.length<=complete.length&&complete.length<=catalog.length);
  for(const p of onMap){
    assert.equal(p.addressReviewStatus,'Conferido',p.id);
    assert.ok(Number.isFinite(p.lat)&&Number.isFinite(p.lng),p.id);
    // Faixa ampla (Leste Metropolitano do RJ) só para pegar latitude/longitude trocadas
    // ou sinal invertido; não limita novos bairros nem municípios vizinhos.
    assert.ok(p.lat>-23.4&&p.lat<-22.4&&p.lng>-43.8&&p.lng<-42.3,`${p.id}: coordinates look swapped or outside RJ`);
  }
  for(const p of catalog.filter(p=>!isMapEligible(p,materialUrls)))assert.ok(pendingIssues(p,materialUrls).length>0,p.id);
  // Referência desta versão (23/11/2026): 116 no catálogo e 83 no mapa. Não é
  // uma trava: a rotina diária pode incluir novos empreendimentos.
  console.log(`catálogo: ${catalog.length} · book+tabela: ${complete.length} · mapa: ${onMap.length}`);
});

import {buildCatalogPayload,OFFER_FIELDS,PRIVATE_PROJECT_FIELDS} from '../lib/catalog-rules.ts';
test('a partial table update preserves the last complete audit date',()=>{
  const raw={catalog:[],attributes:{},materials:[],offers:{},audit:{checkedAt:'2026-11-23',status:'partial',lastTablesUpdatedAt:'2026-12-01',lastBooksUpdatedAt:'2026-12-17'}};
  const partial=buildCatalogPayload(raw);
  assert.equal(partial.checkedAt,'2026-11-23');
  assert.equal(partial.partialUpdateAt,'2026-12-17');
  assert.equal(buildCatalogPayload({...raw,audit:{...raw.audit,status:'complete'}}).partialUpdateAt,null);
  assert.equal(buildCatalogPayload({...raw,audit:{checkedAt:'2026-11-23'}}).partialUpdateAt,null);
});
test('internal payload keeps every project, the map rule and the commercial values, without audit evidence',()=>{
  const raw={catalog,attributes:read('attributes.json'),materials:read('materials.json'),offers:read('unit-offers.json'),audit:read('materials-audit.json')};
  const payload=buildCatalogPayload(raw);
  assert.equal(payload.projects.length,catalog.length);
  assert.deepEqual(new Set(payload.mapIds),new Set(catalog.filter(p=>isMapEligible(p,materialUrls)).map(p=>p.id)));
  for(const p of payload.projects)for(const key of PRIVATE_PROJECT_FIELDS)assert.ok(!(key in p),`${p.id}.${key}`);
  for(const [id,table] of Object.entries(raw.offers)){
    assert.equal(payload.offers[id].offers.length,table.offers.length,id);
    table.offers.forEach((offer,i)=>{for(const key of OFFER_FIELDS)assert.deepEqual(payload.offers[id].offers[i][key],offer[key],`${id}/${offer.unit}/${key}`)});
  }
  for(const p of catalog){const out=payload.projects.find(x=>x.id===p.id);for(const key of ['price','lat','lng','tables','book','address'])assert.deepEqual(out[key],p[key],`${p.id}.${key}`);const attr=raw.attributes[p.id]||{};assert.deepEqual(out.delivery,attr.delivery??p.delivery,`${p.id}.delivery`)}
});

test('withdrawn, unlisted and mismatched tables cannot feed prices, filters or shared messages',()=>{
  const tableUrl='https://drive.google.com/current-table';
  const project={id:'current',name:'Current',book:null,tables:[{url:tableUrl}],price:null};
  const table={tableUrl,tableDate:'Dezembro 2026',offers:[{unit:'101',typology:'2 quartos',price:500000}]};
  const baseRaw={catalog:[project],attributes:{current:{}},materials:[{url:tableUrl}],offers:{current:table},audit:{}};
  const accepted=buildCatalogPayload(baseRaw);
  assert.equal(accepted.offers.current.offers.length,1);
  assert.deepEqual(accepted.projects[0].typologies,['2 quartos']);
  assert.deepEqual(buildCatalogPayload({...baseRaw,materials:[]}).offers,{});
  assert.deepEqual(buildCatalogPayload({...baseRaw,catalog:[{...project,tables:[]}]}).offers,{});
  assert.deepEqual(buildCatalogPayload({...baseRaw,offers:{current:{...table,tableUrl:'https://drive.google.com/old-table'}}}).offers,{});
});

