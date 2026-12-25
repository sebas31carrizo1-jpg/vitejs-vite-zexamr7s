import { useEffect, useMemo, useState } from 'react'
import { CircleMarker, MapContainer, TileLayer, Popup, useMap } from 'react-leaflet'
import { supabase } from './lib/supabase'
import 'leaflet/dist/leaflet.css'

type Operation={id:string;title:string;operation_date:string;address:string|null;locality:string|null}
type Person={id:string;full_name:string;address:string|null;locality:string|null;phone:string|null;procedure:string|null}
type Located={lat:number;lng:number;people:Person[];address:string}
const dateLabel=(v:string)=>{const [y,m,d]=(v||'').slice(0,10).split('-');return y&&m&&d?d+'/'+m+'/'+y.slice(-2):'Sin fecha'}
const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms))
async function geocode(address:string,locality:string):Promise<{lat:number;lng:number}|null>{
 const q=[address,locality,'La Matanza','Buenos Aires','Argentina'].filter(Boolean).join(', ')
 // Nominatim con límites geográficos de La Matanza para evitar coincidencias de otras ciudades.
 try{
  const url='https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=ar&viewbox=-58.75,-34.62,-58.42,-34.98&bounded=1&q='+encodeURIComponent(q)
  const res=await fetch(url,{headers:{Accept:'application/json'}})
  if(res.ok){const data=await res.json();const hit=(data||[]).find((d:any)=>{const a=d.address||{};const region=[a.city,a.town,a.village,a.suburb,a.municipality,a.county,a.state].join(' ').toLowerCase();return region.includes('matanza')||region.includes('castillo')||region.includes('buenos aires')})||(data||[])[0];if(hit)return {lat:Number(hit.lat),lng:Number(hit.lon)}}
 }catch{}
 // Respaldo Photon, limitado al área aproximada de La Matanza.
 try{
  const url='https://photon.komoot.io/api/?limit=5&lat=-34.77&lon=-58.58&q='+encodeURIComponent(q)
  const res=await fetch(url,{headers:{Accept:'application/json'}})
  if(res.ok){const data=await res.json();const hit=(data.features||[]).find((f:any)=>{const p=f.properties||{};const region=[p.city,p.district,p.locality,p.county,p.state].join(' ').toLowerCase();return region.includes('matanza')||region.includes('castillo')||region.includes('buenos aires')})||(data.features||[])[0];if(hit?.geometry?.coordinates){const [lng,lat]=hit.geometry.coordinates;return {lat:Number(lat),lng:Number(lng)}}}
 }catch{}
 return null
}
function Fit({items}:{items:Located[]}){const map=useMap();useEffect(()=>{if(items.length)map.fitBounds(items.map(p=>[p.lat,p.lng] as [number,number]),{padding:[25,25],maxZoom:16})},[items,map]);return null}
export default function InteractiveMaps(){
 const [operations,setOperations]=useState<Operation[]>([])
 const [counts,setCounts]=useState<Record<string,number>>({})
 const [loading,setLoading]=useState(true)
 const [selected,setSelected]=useState<Operation|null>(null)
 const [people,setPeople]=useState<Person[]>([])
 const [located,setLocated]=useState<Located[]>([])
 const [mapping,setMapping]=useState(false)
 const [notice,setNotice]=useState('')
 useEffect(()=>{let live=true;(async()=>{setLoading(true);const {data,error}=await supabase.from('community_operations').select('id,title,operation_date,address,locality').order('operation_date',{ascending:false});if(!live)return;if(error)setNotice('No se pudieron cargar los operativos: '+error.message);const ops=(data||[]) as Operation[];setOperations(ops);if(ops.length){const ids=ops.map(o=>o.id);const {data:att}=await supabase.from('operation_attendances').select('operation_id').in('operation_id',ids);if(live){const c:Record<string,number>={};(att||[]).forEach((r:any)=>c[r.operation_id]=(c[r.operation_id]||0)+1);setCounts(c)}}setLoading(false)})();return()=>{live=false}},[])
 const groups=useMemo(()=>{const out:Located[]=[];const index=new Map<string,number>();for(const p of located){const key=(p.address+'|'+p.lat.toFixed(5)+'|'+p.lng.toFixed(5)).toLowerCase();const i=index.get(key);if(i===undefined){index.set(key,out.length);out.push({lat:p.lat,lng:p.lng,address:p.address,people:p.people})}else out[i].people.push(...p.people)}return out},[located])
 const open=async(op:Operation)=>{setSelected(op);setPeople([]);setLocated([]);setNotice('');setMapping(true);const {data,error}=await supabase.from('operation_attendances').select('id,full_name,address,locality,phone,procedure').eq('operation_id',op.id).order('full_name',{ascending:true});if(error){setNotice('Error al leer asistentes: '+error.message);setMapping(false);return}const rows=(data||[]) as Person[];setPeople(rows);const cache=new Map<string,{lat:number;lng:number}|null>();const points:Located[]=[];let failed=0;for(const p of rows){const a=(p.address||'').trim(),l=(p.locality||op.locality||'').trim();if(!a){failed++;continue}const key=(a+'|'+l).toLowerCase();let c=cache.get(key);if(c===undefined){c=await geocode(a,l);cache.set(key,c);await wait(1100)}if(c){points.push({lat:c.lat,lng:c.lng,address:a,people:[p]});setLocated([...points])}else failed++}setLocated(points);setMapping(false);setNotice(failed?points.length+' domicilios ubicados; '+failed+' sin coincidencia o sin dirección.':points.length+' domicilios ubicados.')}
 return <div className="interactive-maps">
  <div className="maps-intro"><span className="eyebrow">MAPA TERRITORIAL</span><h3>Operativos por fecha</h3><p>Elegí un operativo para ver automáticamente las direcciones de sus asistentes en el mapa.</p></div>
  {!selected?<section className="maps-operation-list"><h4>Listado de operativos</h4>{loading?'Cargando…':operations.length?operations.map(op=><button key={op.id} className="maps-operation-item" onClick={()=>void open(op)}><span>{dateLabel(op.operation_date)}</span><b>{op.title}</b><small>{counts[op.id]||0} personas registradas · {op.locality||op.address||'Ubicación sin informar'}</small></button>):<p>No hay operativos cargados todavía.</p>}</section>:<><button className="maps-back" onClick={()=>{setSelected(null);setPeople([]);setLocated([]);setNotice('')}}>← Volver al listado de operativos</button><div className="maps-detail-head"><span>🤝</span><div><span className="eyebrow">OPERATIVO · {dateLabel(selected.operation_date)}</span><h3>{selected.title}</h3><p>{people.length} personas registradas · {groups.length} direcciones ubicadas</p></div></div><div className="maps-operation-map"><div className="maps-map-wrap"><MapContainer center={[-34.77,-58.58]} zoom={12} scrollWheelZoom style={{height:'100%',width:'100%'}}><TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>{groups.map((g,i)=><CircleMarker key={i} center={[g.lat,g.lng]} radius={9} pathOptions={{color:'#075b83',fillColor:'#079fc4',fillOpacity:.9}}><Popup><b>{g.people.length} persona(s)</b><br/>{g.address}<hr/>{g.people.map(p=><div key={p.id}>{p.full_name}<br/><small>Tel.: {p.phone||'No informado'} · Trámite: {p.procedure||'No informado'}</small></div>)}</Popup></CircleMarker>)}<Fit items={groups}/></MapContainer></div>{mapping&&<p className="maps-hint">Geolocalizando domicilios… {located.length} ubicados hasta ahora.</p>}{notice&&<p className="maps-notice">{notice}</p>}<section className="maps-people-list"><h4>Listado de asistentes ({people.length})</h4>{people.map(p=><div key={p.id}><b>{p.full_name||'Sin nombre'}</b><span>{p.address||'Sin dirección'}{p.locality?', '+p.locality:''}</span><span>Teléfono: {p.phone||'No informado'}</span><span>Trámite: {p.procedure||'No informado'}</span></div>)}</section></div></>}
 </div>
}
