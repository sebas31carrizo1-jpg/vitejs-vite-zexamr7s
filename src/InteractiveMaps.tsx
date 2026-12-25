import { useEffect, useState } from 'react'
import { CircleMarker, MapContainer, TileLayer, useMapEvents, Popup } from 'react-leaflet'
import { supabase } from './lib/supabase'
import 'leaflet/dist/leaflet.css'

type MapKind = 'operativos' | 'vecinos' | 'casa_por_casa'
type Point = { id:string; map_type:MapKind; title:string; address:string|null; latitude:number; longitude:number; details:string|null; contact_name:string|null; contact_phone:string|null; status:string; created_at:string }
const MAPS: {type:MapKind;title:string;description:string;icon:string;fields:string[]}[] = [
 {type:'operativos',title:'Operativos',description:'Ubicaciones de jornadas, fechas, servicios y observaciones.',icon:'🤝',fields:['Nombre del operativo','Dirección o referencia','Fecha y descripción']},
 {type:'vecinos',title:'Vecinos',description:'Domicilios de vecinos que retiran o reciben bolsas de mercadería.',icon:'🏠',fields:['Referencia del vecino','Domicilio','Seguimiento de entrega']},
 {type:'casa_por_casa',title:'Casa por casa',description:'Recorridos, domicilios visitados y relevamiento de información barrial.',icon:'🚶',fields:['Nombre o referencia','Domicilio visitado','Información relevada']}
]
function ClickToChoose({onChoose}:{onChoose:(lat:number,lng:number)=>void}) {
 useMapEvents({click(e){onChoose(e.latlng.lat,e.latlng.lng)}})
 return null
}
export default function InteractiveMaps(){
 const [active,setActive]=useState<MapKind|null>(null)
 const [points,setPoints]=useState<Point[]>([])
 const [loading,setLoading]=useState(true)
 const [title,setTitle]=useState('')
 const [address,setAddress]=useState('')
 const [details,setDetails]=useState('')
 const [contact,setContact]=useState('')
 const [phone,setPhone]=useState('')
 const [lat,setLat]=useState<number|null>(null)
 const [lng,setLng]=useState<number|null>(null)
 const [saving,setSaving]=useState(false)
 const [notice,setNotice]=useState('')
 const load=async()=>{
  setLoading(true)
  const {data,error}=await supabase.from('territorial_map_points').select('*').order('created_at',{ascending:false})
  if(error)setNotice('No se pudieron cargar los puntos: '+error.message)
  else setPoints((data||[]) as Point[])
  setLoading(false)
 }
 useEffect(()=>{void load()},[])
 const selected=MAPS.find(m=>m.type===active)
 const visible=points.filter(p=>p.map_type===active)
 const save=async(e:React.FormEvent)=>{
  e.preventDefault()
  if(!active||lat===null||lng===null){setNotice('Marcá primero la ubicación tocando el mapa.');return}
  setSaving(true);setNotice('')
  const {data,error}=await supabase.from('territorial_map_points').insert({map_type:active,title,address:address||null,latitude:lat,longitude:lng,details:details||null,contact_name:contact||null,contact_phone:phone||null}).select('*').single()
  if(error)setNotice('No se pudo guardar: '+error.message)
  else {setPoints(v=>[data as Point,...v]);setTitle('');setAddress('');setDetails('');setContact('');setPhone('');setLat(null);setLng(null);setNotice('Punto guardado correctamente.')}
  setSaving(false)
 }
 return <div className="interactive-maps">
  {!active?<><div className="maps-intro"><span className="eyebrow">MAPA TERRITORIAL</span><h3>Elegí qué querés mapear</h3><p>Cada sección tiene su propio mapa y guarda sus puntos por separado.</p></div><div className="maps-cards">{MAPS.map(m=><button className="maps-card" key={m.type} onClick={()=>{setActive(m.type);setNotice('')}}><span className="maps-card-icon">{m.icon}</span><h3>{m.title}</h3><p>{m.description}</p><strong>{points.filter(p=>p.map_type===m.type).length} puntos registrados →</strong></button>)}</div></>:<><button className="maps-back" onClick={()=>{setActive(null);setNotice('')}}>← Volver a los tres mapas</button><div className="maps-detail-head"><span>{selected?.icon}</span><div><span className="eyebrow">MAPA TERRITORIAL</span><h3>{selected?.title}</h3><p>{selected?.description}</p></div></div><div className="maps-map-wrap"><MapContainer center={[-34.77,-58.58]} zoom={12} scrollWheelZoom style={{height:'100%',width:'100%'}}><TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/><ClickToChoose onChoose={(a,b)=>{setLat(a);setLng(b)}}/>{visible.map(p=><CircleMarker key={p.id} center={[p.latitude,p.longitude]} radius={9} pathOptions={{color:'#087fae',fillColor:'#12a6c8',fillOpacity:.85}}><Popup><b>{p.title}</b><br/>{p.address}<br/>{p.details}</Popup></CircleMarker>)}{lat!==null&&lng!==null&&<CircleMarker center={[lat,lng]} radius={10} pathOptions={{color:'#d97706',fillColor:'#fbbf24',fillOpacity:.9}}><Popup>Nuevo punto seleccionado</Popup></CircleMarker>}</MapContainer></div><p className="maps-hint">Tocá el mapa para marcar una ubicación. Después completá los datos y guardá.</p><form className="maps-point-form" onSubmit={save}><label>{selected?.fields[0]}<input required value={title} onChange={e=>setTitle(e.target.value)} placeholder="Escribí un nombre o referencia"/></label><label>{selected?.fields[1]}<input value={address} onChange={e=>setAddress(e.target.value)} placeholder="Calle, altura, barrio o referencia"/></label>{active!=='operativos'&&<label>Persona / referencia de contacto<input value={contact} onChange={e=>setContact(e.target.value)} placeholder="Nombre o referencia (opcional)"/></label>}{active==='vecinos'&&<label>Teléfono de contacto (opcional)<input value={phone} onChange={e=>setPhone(e.target.value)} /></label>}<label>{selected?.fields[2]}<textarea value={details} onChange={e=>setDetails(e.target.value)} rows={3} placeholder="Detalle, fecha, necesidades u observaciones"/></label><div className="maps-coordinates">{lat===null?'Ubicación pendiente: tocá el mapa':`Ubicación seleccionada: ${lat.toFixed(5)}, ${lng?.toFixed(5)}`}</div><button className="primary-btn" disabled={saving}>{saving?'Guardando…':'Guardar punto en el mapa'}</button>{notice&&<p className="maps-notice">{notice}</p>}</form><section className="maps-records"><h4>Puntos registrados ({visible.length})</h4>{loading?'Cargando…':visible.length?visible.map(p=><article key={p.id}><b>{p.title}</b><span>{p.address||'Sin dirección'}</span>{p.details&&<p>{p.details}</p>}</article>):<p>Todavía no hay puntos cargados en este mapa.</p>}</section></>}
 </div>
}
