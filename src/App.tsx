import { useEffect, useMemo, useState } from 'react'
import * as XLSX from 'xlsx'
import { getDocument } from 'pdfjs-dist'
import { supabase } from './lib/supabase'
import './App.css'

type Profile = { id: string; display_name: string; username: string | null; role: 'vecino' | 'moderador' | 'admin' }
type Post = { id: string; title: string; body: string; category: string; image_url: string | null; created_at: string }
type EventItem = { id: string; title: string; description: string; location: string; starts_at: string | null }

const logo = '/community-logo.svg'
function TerritoryOperationsPanel() {
  const [rows,setRows]=useState<any[]>([])
  const [loading,setLoading]=useState(true)
  useEffect(()=>{let active=true;supabase.from('operation_attendances').select('full_name,dni,procedure,gender,operation_id,locality').then(({data,error})=>{if(active){setRows(error?[]:data||[]);setLoading(false)}});return()=>{active=false}},[])
  const unique=new Map<string,any>(); rows.forEach((r:any,i:number)=>{const key=String(r.dni||'').replace(/\\D/g,'')||'sin-dni-'+i;if(!unique.has(key))unique.set(key,r)})
  const people=[...unique.values()]
  const genders=[{key:'female',label:'Mujeres',color:'#0b9fc4'},{key:'male',label:'Hombres',color:'#5279bd'},{key:'non_binary',label:'No binario',color:'#28a47c'},{key:'not_specified',label:'No informado',color:'#a3afb8'}]
  const total=people.length
  const normalizeGender=(value:any)=>{const g=String(value??'').trim().toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9]/g,'');if(['f','fem','femenino','femenina','mujer','mujeres','female','woman'].includes(g)||g.includes('mujer')||g.includes('femenin'))return 'female';if(['m','masc','masculino','masculina','varon','hombre','hombres','male','man'].includes(g)||g.includes('hombre')||g.includes('masculin'))return 'male';if(['nobinario','nonbinary','nb','trans','transgenero','transexual','travesti','identidadtrans'].includes(g)||g.includes('nobin')||g.includes('trans')||g.includes('travesti'))return 'non_binary';return 'not_specified'};const counts=genders.map(g=>({...g,count:people.filter((r:any)=>normalizeGender(r.gender)===g.key).length}))
  const procedures=Object.entries(rows.reduce((a:any,r:any)=>{const k=r.procedure||'Sin especificar';a[k]=(a[k]||0)+1;return a},{})).sort((a:any,b:any)=>Number(b[1])-Number(a[1]))
  const localities=Object.entries(people.reduce((a:any,r:any)=>{const k=String(r.locality||'No informada').trim()||'No informada';a[k]=(a[k]||0)+1;return a},{})).sort((a:any,b:any)=>Number(b[1])-Number(a[1]))
  const BarList=({items,denominator,colors}:any)=><div className="territory-chart-list">{items.map((item:any,index:number)=>{const pct=denominator?item.count/denominator*100:0;return <div className="territory-chart-item" key={item.label}><div className="territory-chart-label"><span>{item.label}</span><strong>{item.count.toLocaleString('es-AR')} <small>({pct.toFixed(1)}%)</small></strong></div><div className="territory-chart-track"><div className="territory-chart-fill" style={{width:pct+'%',background:item.color||colors?.[index%colors.length]||'#079fc4'}}/></div></div>})}</div>
  return <div className="territory-ops"><section className="territory-dashboard-card"><header className="territory-dashboard-heading"><div><span className="eyebrow">INFORMACIÓN TERRITORIAL</span><h3>Información de operativos</h3><p>Resumen acumulado de las personas y atenciones registradas en todos los operativos.</p></div><span className="territory-live-tag">Datos cargados</span></header>{loading?<p>Cargando información…</p>:<><div className="territory-kpi-grid"><div className="territory-kpi"><span>Asistencias registradas</span><strong>{rows.length.toLocaleString('es-AR')}</strong><small>Total de atenciones</small></div><div className="territory-kpi"><span>Vecinos participantes</span><strong>{total.toLocaleString('es-AR')}</strong><small>Personas únicas por DNI</small></div><div className="territory-kpi"><span>Operativos realizados</span><strong>{new Set(rows.map((r:any)=>r.operation_id)).size.toLocaleString('es-AR')}</strong><small>Con asistentes cargados</small></div></div><div className="territory-charts-grid"><section className="territory-chart-card territory-chart-wide"><div className="territory-chart-heading"><div><span>GESTIÓN Y ATENCIÓN</span><h4>Trámites realizados</h4><p>Distribución sobre el total de asistencias.</p></div><span className="territory-chart-total">{rows.length}</span></div>{procedures.length?<BarList items={procedures.map(([label,count]:any)=>({label,count:Number(count)}))} denominator={rows.length}/>:<p className="territory-empty">Todavía no hay trámites registrados.</p>}</section><section className="territory-chart-card"><div className="territory-chart-heading"><div><span>PERFIL DE PARTICIPACIÓN</span><h4>Distribución por género</h4><p>Sobre personas únicas; solo datos explícitos de la planilla.</p></div></div><BarList items={counts.map(g=>({label:g.label,count:g.count,color:g.color}))} denominator={total}/><p className="territory-chart-note">El sistema no deduce el género por el nombre. Los datos ausentes quedan como «No informado».</p></section><section className="territory-chart-card"><div className="territory-chart-heading"><div><span>ALCANCE TERRITORIAL</span><h4>Localidad de procedencia</h4><p>Personas únicas por DNI, agrupadas por localidad.</p></div></div>{localities.length?<BarList items={localities.map(([label,count]:any)=>({label,count:Number(count)}))} denominator={total}/>:<p className="territory-empty">Todavía no hay localidades registradas.</p>}</section></div></>}</section></div>
}

function App() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [internalAccess, setInternalAccess] = useState<any>(null)
  const [gestionModule, setGestionModule] = useState<string | null>(null)
  const [merchandiseDate, setMerchandiseDate] = useState(new Date().toISOString().slice(0,10))
  const [merchandiseCategory, setMerchandiseCategory] = useState('')
  const [merchandiseDescription, setMerchandiseDescription] = useState('')
  const [merchandiseQuantity, setMerchandiseQuantity] = useState('1')
  const [merchandiseRows, setMerchandiseRows] = useState<any[]>([])
  const [merchandiseBusy, setMerchandiseBusy] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteFirstName, setInviteFirstName] = useState('')
  const [inviteLastName, setInviteLastName] = useState('')
  const [invitePassword, setInvitePassword] = useState('')
  const [inviteRole, setInviteRole] = useState('operador')
  const [invitePerms, setInvitePerms] = useState<Record<string, boolean>>({ publicaciones: false, actividades: false, propuestas: false, usuarios: false, metricas: false })
  const [invites, setInvites] = useState<any[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [events, setEvents] = useState<EventItem[]>([])
  const [page, setPage] = useState<'inicio' | 'comunidad' | 'propuestas' | 'actividades' | 'perfil' | 'admin' | 'gestion' | 'padron' | 'informe'>('inicio')
  const [authMode, setAuthMode] = useState<'login' | 'register' | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [surname, setSurname] = useState('')
  const [address, setAddress] = useState('')
  const [locality, setLocality] = useState('')
  const [phone, setPhone] = useState('')
  const [loginArea, setLoginArea] = useState<'admin' | 'companion' | null>(null)
  const [username, setUsername] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [comments, setComments] = useState<Record<string, string>>({})
  const [proposalTitle, setProposalTitle] = useState('')
  const [proposalBody, setProposalBody] = useState('')
  const [report, setReport] = useState({ first_name:'', last_name:'', email:'', phone:'', message:'' })
  const [pendingComments, setPendingComments] = useState<any[]>([])
  const [pendingProposals, setPendingProposals] = useState<any[]>([])
  const [metrics, setMetrics] = useState({ visits: 0, unique: 0, today: 0, users: 0, comments: 0, proposals: 0 })
  const [operationStats, setOperationStats] = useState({ operations: 0, attendances: 0, unique_people: 0 })
  const [operations, setOperations] = useState<any[]>([])
  const [selectedOperation, setSelectedOperation] = useState<any>(null)
  const [operationTitle, setOperationTitle] = useState('')
  const [operationDate, setOperationDate] = useState(new Date().toISOString().slice(0,10))
  const [operationAddress, setOperationAddress] = useState('')
  const [operationLocality, setOperationLocality] = useState('')
  const [operationCircuit, setOperationCircuit] = useState('')
  const [operationNotes, setOperationNotes] = useState('')
  const [operationRows, setOperationRows] = useState<any[]>([])
  const [operationBusy, setOperationBusy] = useState(false)
  const [operationImportInfo, setOperationImportInfo] = useState('')

  const isAdmin = profile?.role === 'admin'
  const isInternal = !!internalAccess?.active || isAdmin

  const loadInternal = async (uid: string) => { const { data } = await supabase.from('internal_memberships').select('*').eq('user_id',uid).maybeSingle(); setInternalAccess(data) }
  const loadInvites = async () => { const { data } = await supabase.from('internal_invites').select('*').order('created_at',{ascending:false}); setInvites(data || []) }
  const loadMerchandise = async () => { const { data, error } = await supabase.from('merchandise_entries').select('*').order('entry_date',{ascending:false}).order('created_at',{ascending:false}); if (!error) setMerchandiseRows(data || []) }
  useEffect(() => { if (gestionModule === 'mercaderia' && isInternal) loadMerchandise() }, [gestionModule, isInternal])
  const saveMerchandise = async (e: React.FormEvent) => { e.preventDefault(); if (!profile) return; setMerchandiseBusy(true); const { error } = await supabase.from('merchandise_entries').insert({ entry_date:merchandiseDate, category:merchandiseCategory.trim(), description:merchandiseDescription.trim(), quantity:Number(merchandiseQuantity), created_by:profile.id }); setNotice(error ? 'No se pudo guardar el ingreso: '+error.message : 'Ingreso de mercadería guardado.'); if (!error) { setMerchandiseCategory(''); setMerchandiseDescription(''); setMerchandiseQuantity('1'); await loadMerchandise() } setMerchandiseBusy(false) }
  const addInvite = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setNotice(''); const { data, error } = await supabase.functions.invoke('create-internal-user', { body: { email: inviteEmail.trim().toLowerCase(), password: invitePassword, first_name: inviteFirstName.trim(), last_name: inviteLastName.trim(), role: inviteRole, permissions: invitePerms } }); setNotice(error ? (data?.error || error.message) : (data?.error || 'Usuario interno creado y habilitado. Ya puede ingresar sin confirmar el correo.')); if (!error && data?.ok) { setInviteEmail(''); setInviteFirstName(''); setInviteLastName(''); setInvitePassword(''); setInviteRole('operador'); loadInvites() } setBusy(false) }
  const loadOperations = async () => { const { data } = await supabase.from('community_operations').select('*').order('operation_date',{ascending:false}); setOperations(data || []) }
  useEffect(() => { if (gestionModule === 'operativos' && isInternal) loadOperations() }, [gestionModule, isInternal])
  const createOperation = async (e: React.FormEvent) => { e.preventDefault(); if (!profile) return; setOperationBusy(true); const { data, error } = await supabase.from('community_operations').insert({ title:operationTitle.trim(), operation_date:operationDate, address:operationAddress.trim(), locality:operationLocality.trim(), circuit:operationCircuit.trim(), notes:operationNotes.trim(), created_by:profile.id }).select().single(); if (error) setNotice('No se pudo crear el operativo: '+error.message); else { setNotice('Operativo creado. Ya podés cargar la planilla de asistentes.'); setOperationTitle(''); setOperationAddress(''); setOperationLocality(''); setOperationCircuit(''); setOperationNotes(''); await loadOperations(); setSelectedOperation(data) } setOperationBusy(false) }
  const loadOperationRows = async (op:any) => { setSelectedOperation(op); const { data, error } = await supabase.from('operation_attendances').select('*').eq('operation_id',op.id).order('created_at',{ascending:false}); if (!error) setOperationRows(data || []) }
  const importOperationFile = async (file:File) => {
    if (!selectedOperation) return
    setOperationBusy(true); setOperationImportInfo('Leyendo planilla…')
    try {
      let raw:Record<string,any>[]=[]
      const norm=(v:any)=>String(v??'').trim().toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9]/g,'')
      if(file.name.toLowerCase().endsWith('.pdf')){
        const pdf=await getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise
        for(let pageNo=1;pageNo<=pdf.numPages;pageNo++){
          const page=await pdf.getPage(pageNo); const content=await page.getTextContent()
          const items=(content.items as any[]).filter(x=>typeof x.str==='string'&&x.str.trim()).map(x=>({text:x.str.trim(),x:x.transform[4],y:x.transform[5]}))
          const headerY=items.filter(x=>['OPERATIVO','CIRCUITO','NOMBRE COMPLETO','DNI','DIRECCION','LOCALIDAD','TRAMITE','TELEFONO'].some(h=>norm(x.text).includes(norm(h)))).sort((a,b)=>b.y-a.y)[0]?.y
          const headerItems=items.filter(x=>headerY!==undefined&&Math.abs(x.y-headerY)<18)
          const headerDefs=[['OPERATIVO'],['CIRCUITO'],['NOMBRE COMPLETO'],['DNI'],['DIRECCION'],['LOCALIDAD'],['TRAMITE'],['KIRCHNERISMO'],['ATENEO'],['TELEFONO']]
          const centers=headerDefs.map(hs=>{const hit=headerItems.filter(z=>hs.some(h=>norm(z.text).includes(norm(h))));return hit.length?hit.reduce((n,z)=>n+z.x,0)/hit.length:NaN})
          if(centers.some(Number.isNaN)) throw new Error('No pudimos reconocer los encabezados del PDF. Probá con el PDF original exportado desde la planilla.')
          const bounds=centers.map((x,i)=>i===0?-Infinity:(centers[i-1]+x)/2); bounds.push(Infinity)
          const dataItems=items.filter(z=>headerY!==undefined&&z.y<headerY-8)
          const ys=[...new Set(dataItems.map(z=>Math.round(z.y/4)*4))].sort((a,b)=>b-a)
          const lineMap=ys.map(y=>({y,cols:Array.from({length:centers.length},()=>[] as string[])}))
          for(const z of dataItems){const line=lineMap.reduce((best,l)=>Math.abs(l.y-z.y)<Math.abs(best.y-z.y)?l:best);let col=centers.findIndex((_,i)=>z.x>=bounds[i]&&z.x<bounds[i+1]);if(col>=0)line.cols[col].push(z.text)}
          const records:Record<string,string>[]=[]; let current:any=null
          for(const line of lineMap){const vals=line.cols.map(v=>v.join(' ').trim());if(vals.some(Boolean)){if(vals[2]||vals[3]){if(current)records.push(current);current={operativo:vals[0],circuito:vals[1],nombrecompleto:vals[2],dni:vals[3],direccion:vals[4],localidad:vals[5],tramite:vals[6],identificacion:vals[7],ateneo:vals[8],telefono:vals[9]}}else if(current){for(let j=0;j<vals.length;j++)if(vals[j])current[['operativo','circuito','nombrecompleto','dni','direccion','localidad','tramite','identificacion','ateneo','telefono'][j]]+=' '+vals[j]}}}
          if(current)records.push(current); raw.push(...records)
        }
      }else{
        const wb=XLSX.read(await file.arrayBuffer(),{type:'array'}); raw=XLSX.utils.sheet_to_json<Record<string,any>>(wb.Sheets[wb.SheetNames[0]],{defval:''})
      }
      const pick=(r:any,keys:string[])=>{const k=Object.keys(r).find(x=>keys.includes(norm(x)));return k?r[k]:''}
      const rows=raw.map(r=>({operation_id:selectedOperation.id,full_name:String(pick(r,['nombrecompleto','nombreyapellido','nombre','apellido'])).trim(),dni:String(pick(r,['dni','documento','numerodedocumento'])).replace(/\\D/g,''),address:String(pick(r,['direccion','domicilio','calleynumero'])).trim(),locality:String(pick(r,['localidad','barrio'])).trim(),procedure:String(pick(r,['tramite','tipodetramite','gestion','prestacion'])).trim(),phone:String(pick(r,['telefono','celular','contacto'])).trim(),gender:(()=>{const g=norm(pick(r,['genero','sexo','identidaddegenero']));return (['f','fem','femenino','femenina','mujer','mujeres','female','woman'].includes(g)||g.includes('mujer')||g.includes('femenin'))?'female':(['m','masc','masculino','masculina','varon','hombre','hombres','male','man'].includes(g)||g.includes('hombre')||g.includes('masculin'))?'male':(['nobinario','nonbinary','nb','trans','transgenero','transexual','travesti','identidadtrans'].includes(g)||g.includes('nobin')||g.includes('trans')||g.includes('travesti'))?'non_binary':'not_specified'})()})).filter(r=>r.full_name||r.dni||r.procedure)
      if(!rows.length) throw new Error('No encontramos registros en el archivo. Si el PDF es una imagen escaneada, necesitará OCR.')
      const {data:existing,error:existingError}=await supabase.from('operation_attendances').select('id').eq('operation_id',selectedOperation.id);if(existingError)throw existingError;if((existing||[]).length){if(!window.confirm('Este operativo ya tiene '+existing.length+' asistencias. ¿Querés reemplazarlas por los datos del archivo nuevo? Esto evita duplicados y corrige la clasificación de género.')){setOperationBusy(false);setOperationImportInfo('No se modificaron los registros existentes.');return}const {error:deleteError}=await supabase.from('operation_attendances').delete().eq('operation_id',selectedOperation.id);if(deleteError)throw deleteError}const {error}=await supabase.from('operation_attendances').insert(rows); if(error) throw error
      setOperationImportInfo('Se importaron '+rows.length+' asistencias desde '+file.name+'. Revisá el detalle antes de dar por finalizada la carga.')
      await loadOperationRows(selectedOperation); await loadOperationStats()
    } catch(err:any){setOperationImportInfo('No se pudo importar: '+(err?.message||'revisá el archivo y sus columnas.'))}
    setOperationBusy(false)
  }
  const finishOperation = async (op:any) => { const {error}=await supabase.from('community_operations').update({status:'completed'}).eq('id',op.id); if(error) setNotice(error.message); else {setNotice('Operativo marcado como realizado.'); await loadOperations(); await loadOperationStats()} }
  const loadOperationStats = async () => { const { data, error } = await supabase.rpc('get_public_operational_stats'); if (!error && data) setOperationStats({ operations:Number(data.operations || 0), attendances:Number(data.attendances || 0), unique_people:Number(data.unique_people || 0) }) }

  const loadPublic = async () => {
    const [{ data: p }, { data: e }] = await Promise.all([
      supabase.from('posts').select('id,title,body,category,image_url,created_at').eq('status','published').order('created_at',{ascending:false}),
      supabase.from('events').select('id,title,description,location,starts_at').eq('status','published').order('starts_at',{ascending:true}),
    ])
    setPosts(p?.length ? p : [])
    setEvents(e || [])
  }

  const loadAdmin = async () => {
    if (!isAdmin) return
    const [{ data: visits }, { count: users }, { count: commentsCount }, { count: proposalsCount }, { data: c }, { data: p }] = await Promise.all([
      supabase.from('visits').select('visitor_id,created_at'),
      supabase.from('profiles').select('*',{count:'exact',head:true}),
      supabase.from('comments').select('*',{count:'exact',head:true}).eq('status','pending'),
      supabase.from('proposals').select('*',{count:'exact',head:true}).eq('status','pending'),
      supabase.from('comments').select('id,content,created_at,profiles(display_name),posts(title)').eq('status','pending').order('created_at',{ascending:false}).limit(8),
      supabase.from('proposals').select('id,title,description,created_at,profiles(display_name)').eq('status','pending').order('created_at',{ascending:false}).limit(8),
    ])
    const rows = visits || []
    const today = new Date().toDateString()
    setMetrics({ visits: rows.length, unique: new Set(rows.map(v => v.visitor_id)).size, today: rows.filter(v => new Date(v.created_at).toDateString() === today).length, users: users || 0, comments: commentsCount || 0, proposals: proposalsCount || 0 })
    setPendingComments(c || [])
    setPendingProposals(p || [])
  }

  useEffect(() => {
    loadPublic()
    loadOperationStats()
    const visitorKey = 'co-visitor'
    let visitor = localStorage.getItem(visitorKey)
    if (!visitor) { visitor = crypto.randomUUID(); localStorage.setItem(visitorKey, visitor) }
    supabase.from('visits').insert({ visitor_id: visitor, page_path: window.location.pathname }).then(() => {})
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session?.user) {
        const { data: p } = await supabase.from('profiles').select('id,display_name,username,role').eq('id',data.session.user.id).maybeSingle()
        setProfile(p as Profile | null)
        await loadInternal(data.session.user.id)
      }
    })
    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        const { data: p } = await supabase.from('profiles').select('id,display_name,username,role').eq('id',session.user.id).maybeSingle()
        setProfile(p as Profile | null)
        await loadInternal(session.user.id)
      } else { setProfile(null); setInternalAccess(null) }
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => { if (isAdmin) { loadAdmin(); loadInvites() } }, [profile?.role])

  const openAuth = (mode: 'login' | 'register') => { setNotice(''); setLoginArea(null); setAuthMode(mode) }
  const submitAuth = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setNotice('')
    if (authMode === 'register') {
      const { error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: `${name.trim()} ${surname.trim()}`.trim(), username: username.trim(), address: address.trim(), locality: locality.trim(), phone: phone.trim() }, emailRedirectTo: 'https://comunidad-organizada-eemc0wog7-sebas-carrizo.vercel.app' } })
      setNotice(error ? error.message : '¡Listo! Te enviamos un correo para confirmar tu cuenta. Después vas a poder ingresar.')
    } else {
      const { data: signed, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) setNotice('No pudimos iniciar sesión. Revisá el correo y la contraseña.')
      else { const { data: p } = await supabase.from('profiles').select('id,display_name,username,role').eq('id',signed.user.id).maybeSingle(); const { data: m } = await supabase.from('internal_memberships').select('active').eq('user_id',signed.user.id).maybeSingle(); const allowed = loginArea === 'admin' ? p?.role === 'admin' : !!m?.active || p?.role === 'admin'; if (!allowed) { await supabase.auth.signOut(); setNotice(loginArea === 'admin' ? 'Esta cuenta no tiene permisos de administración.' : 'Esta cuenta todavía no tiene autorización de compañero/a.'); } else { setProfile(p as Profile | null); await loadInternal(signed.user.id); setPage(loginArea === 'admin' ? 'admin' : 'gestion'); setAuthMode(null); } }
    }
    setBusy(false)
  }

  const resendConfirmation = async () => {
    if (!email.trim()) { setNotice('Primero escribí tu correo electrónico.'); return }
    setBusy(true); setNotice('')
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: 'https://comunidad-organizada-eemc0wog7-sebas-carrizo.vercel.app' }
    })
    setNotice(error ? 'No pudimos reenviar el correo. Esperá un minuto y revisá que la dirección esté bien escrita.' : 'Solicitamos un nuevo correo de confirmación. Revisá Recibidos, Spam y Promociones.')
    setBusy(false)
  }

  const submitComment = async (postId: string) => {
    if (!profile) return openAuth('login')
    const content = (comments[postId] || '').trim()
    if (!content) return
    const { error } = await supabase.from('comments').insert({ post_id: postId, author_id: profile.id, content })
    setNotice(error ? error.message : 'Tu comentario quedó enviado y será visible después de la moderación.')
    setComments(v => ({ ...v, [postId]: '' }))
  }

  const submitProposal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return openAuth('login')
    const { error } = await supabase.from('proposals').insert({ author_id: profile.id, title: proposalTitle, description: proposalBody })
    setNotice(error ? error.message : '¡Gracias! Tu propuesta fue enviada para revisión.')
    if (!error) { setProposalTitle(''); setProposalBody('') }
  }

  const moderate = async (table: 'comments' | 'proposals', id: string, status: string) => {
    const { error } = await supabase.from(table).update({ status }).eq('id',id)
    if (error) setNotice(error.message)
    else { setNotice('Actualización guardada.'); loadAdmin() }
  }

  const initials = useMemo(() => (profile?.display_name || 'CO').split(' ').map(s => s[0]).join('').slice(0,2).toUpperCase(), [profile])

  return <div className="site-shell">
    <header className="topbar">
      <a className="brand" href="#" onClick={e => { e.preventDefault(); setPage('inicio') }}><img src={logo} /><span><small>Centro Cultural</small><strong>COMUNIDAD<br/>ORGANIZADA</strong></span></a>
      <nav className="desktop-nav">
        <button onClick={() => setPage('inicio')}>Inicio</button><button onClick={() => setPage('comunidad')}>Comunidad</button><button onClick={() => setPage('actividades')}>Actividades</button><button onClick={() => setPage('propuestas')}>Propuestas</button>
      </nav>
      <div className="top-actions">{profile ? <><button className="avatar" onClick={() => setPage('perfil')}>{initials}</button>{isAdmin && <button className="admin-shortcut" onClick={() => setPage('admin')}>Administración</button>}{isInternal && <button className="admin-shortcut" onClick={() => setPage('gestion')}>Gestión interna</button>}<button className="outline-btn" onClick={async () => { await supabase.auth.signOut(); setPage('inicio') }}>Salir</button></> : <><button className="text-btn" onClick={() => openAuth('login')}>Ingresar</button><button className="primary-btn small" onClick={() => openAuth('register')}>Sumarme</button></>}</div>
    </header>

    <main>
      {page === 'inicio' && <>
        <section className="home-layout">
          <aside className="home-sidebar">
            <div className="operative-stats">
              <span className="eyebrow">PRESENCIA EN EL BARRIO</span>
              <div className="operative-stat"><strong>{operationStats.operations.toLocaleString('es-AR')}</strong><span>Operativos realizados en nuestro barrio</span></div>
              <div className="operative-stat"><strong>{operationStats.unique_people.toLocaleString('es-AR')}</strong><span>Vecinos participaron del operativo</span></div>
            </div>
            <button className="collaborate-btn" onClick={() => openAuth('register')}>＋ <span>Quiero colaborar</span></button>
          </aside>
          <article className="featured-news">
            <div className="featured-news-image"><span>NOTICIA DESTACADA</span><b>COMUNIDAD<br/>ORGANIZADA</b></div>
            <div className="featured-news-copy">
              <span className="eyebrow">{posts[0]?.category || 'ACTUALIDAD · TERRITORIO'}</span>
              <h1>{posts[0]?.title || 'Una comunidad organizada construye futuro'}</h1>
              <p>{posts[0]?.body || 'Conocé las novedades, los operativos y las iniciativas que estamos impulsando junto a los vecinos del barrio.'}</p>
              <button className="primary-btn" onClick={() => setPage('comunidad')}>Leer noticia ↗</button>
            </div>
          </article>
        </section>
        <section className="instagram-feature">
          <div className="instagram-heading"><div><span className="eyebrow">SEGUINOS Y COMPARTÍ</span><h2>Comunidad Organizada en Instagram</h2><p>Conocé nuestras actividades, operativos y todo lo que hacemos en el barrio.</p></div><a className="primary-btn" href="https://www.instagram.com/c_organizada_/" target="_blank" rel="noreferrer">Ver Instagram ↗</a></div>
          <div className="instagram-embed-wrap"><iframe title="Instagram de Comunidad Organizada" src="https://www.instagram.com/c_organizada_/embed" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" /></div>
          <div className="instagram-fallback"><span>@c_organizada_</span><a href="https://www.instagram.com/c_organizada_/" target="_blank" rel="noreferrer">Abrir perfil y ver todas las publicaciones ↗</a></div>
        </section>
        <section className="quick-links home-quick-links">
          <button onClick={() => setPage('informe')}><span>⚑</span><b>Informar un problema en el barrio</b><small>Contanos qué está pasando</small></button>
          <button onClick={() => setPage('comunidad')}><span>⌂</span><b>Nuestro Barrio</b><small>Información y novedades</small></button>
          <button onClick={() => setPage('actividades')}><span>▦</span><b>Actividades</b><small>Encuentros y talleres</small></button>
          <button onClick={() => setPage('padron')}><span>◎</span><b>Padrón Electoral</b><small>Consultá información electoral</small></button>
        </section>
        <section className="instagram-section"><div className="instagram-heading"><div><span className="eyebrow">SEGUINOS EN REDES</span><h2>La comunidad también está en Instagram</h2><p>Compartimos actividades, operativos, encuentros y todo lo que hacemos en el barrio.</p></div><a className="primary-btn" href="https://www.instagram.com/c_organizada_/" target="_blank" rel="noreferrer">Ver Instagram ↗</a></div><a className="instagram-profile" href="https://www.instagram.com/c_organizada_/" target="_blank" rel="noreferrer"><div className="instagram-mark">◎</div><div><b>@c_organizada_</b><small>Centro Cultural · Comunidad Organizada</small></div><span>Seguir perfil ↗</span></a><div className="instagram-feed-note">Próximamente: publicaciones destacadas y fotos de nuestras actividades.</div></section>
        <section className="section-block"><div className="section-heading"><div><span className="eyebrow">LO QUE NOS UNE</span><h2>Más novedades de la comunidad</h2></div><button className="link-btn" onClick={() => setPage('comunidad')}>Ver todas ↗</button></div><div className="post-grid">{posts.slice(1).map(p => <article className="post-card" key={p.id}><div className="post-art"><span>{p.category}</span><b>CO</b></div><div className="post-content"><h3>{p.title}</h3><p>{p.body}</p><button className="link-btn" onClick={() => setPage('comunidad')}>Leer más ↗</button></div></article>)}</div></section>
      </>}
      {page === 'comunidad' && <section className="section-block page-block"><span className="eyebrow">EL ESPACIO DE TODOS</span><h1 className="page-title">Comunidad</h1><p className="page-lead">Noticias, ideas y conversaciones para construir en conjunto.</p><div className="post-grid">{posts.length ? posts.map(p => <article className="post-card" key={p.id}><div className="post-art"><span>{p.category}</span><b>CO</b></div><div className="post-content"><h3>{p.title}</h3><p>{p.body}</p><div className="comment-box"><input placeholder={profile ? 'Escribí un comentario…' : 'Ingresá para comentar'} value={comments[p.id] || ''} onChange={e => setComments(v => ({...v,[p.id]:e.target.value}))}/><button onClick={() => submitComment(p.id)}>Enviar</button></div></div></article>) : <div className="empty-state">Todavía no hay publicaciones. ¡Pronto vas a encontrar novedades!</div>}</div></section>}
      {page === 'padron' && <section className="section-block page-block"><span className="eyebrow">CONSULTA CIUDADANA</span><h1 className="page-title">Padrón Electoral</h1><p className="page-lead">Accedé a la consulta oficial del padrón electoral.</p><a className="primary-btn" href="https://www.padron.gob.ar/" target="_blank" rel="noreferrer">Consultar padrón oficial ↗</a></section>}
      {page === 'informe' && <section className="section-block page-block"><span className="eyebrow">ESTAMOS PARA AYUDARTE</span><h1 className="page-title">Informanos el problema</h1><p className="page-lead">Contanos qué sucede en tu barrio. Queremos escucharte, ayudarte y brindarte la información que necesitás.</p><form className="form-card report-form" onSubmit={async e => { e.preventDefault(); setBusy(true); const { error } = await supabase.from('community_reports').insert({ first_name:report.first_name.trim(),last_name:report.last_name.trim(),email:report.email.trim(),phone:report.phone.trim(),message:report.message.trim() }); setNotice(error ? 'No pudimos enviar el informe. Revisá los datos e intentá nuevamente.' : '¡Gracias! Recibimos tu informe y vamos a contactarte si hace falta.'); if (!error) setReport({first_name:'',last_name:'',email:'',phone:'',message:''}); setBusy(false) }}><label>Nombre<input required value={report.first_name} onChange={e=>setReport(v=>({...v,first_name:e.target.value}))} placeholder="Tu nombre"/></label><label>Apellido<input required value={report.last_name} onChange={e=>setReport(v=>({...v,last_name:e.target.value}))} placeholder="Tu apellido"/></label><label>Correo electrónico<input required type="email" value={report.email} onChange={e=>setReport(v=>({...v,email:e.target.value}))} placeholder="tu@email.com"/></label><label>Teléfono<input required type="tel" value={report.phone} onChange={e=>setReport(v=>({...v,phone:e.target.value}))} placeholder="Tu teléfono de contacto"/></label><label>Mensaje<textarea required rows={6} value={report.message} onChange={e=>setReport(v=>({...v,message:e.target.value}))} placeholder="Contanos qué problema hay o qué información necesitás…"/></label><button disabled={busy} className="primary-btn">{busy ? 'Enviando…' : 'Enviar informe ↗'}</button>{notice && <p className="notice">{notice}</p>}</form></section>}
      {page === 'actividades' && <section className="section-block page-block"><span className="eyebrow">AGENDA COMUNITARIA</span><h1 className="page-title">Actividades</h1><p className="page-lead">Encuentros, talleres y propuestas para compartir.</p><div className="event-list">{events.length ? events.map(e => <article className="event-card" key={e.id}><div className="event-date">✳</div><div><h3>{e.title}</h3><p>{e.description}</p><small>⌖ {e.location} {e.starts_at ? ' · '+new Date(e.starts_at).toLocaleString('es-AR') : ''}</small></div></article>) : <div className="empty-state">Estamos preparando la agenda de actividades. Volvé pronto.</div>}</div></section>}
      {page === 'propuestas' && <section className="section-block page-block"><span className="eyebrow">TU VOZ CUENTA</span><h1 className="page-title">Propuestas para el barrio</h1><p className="page-lead">Las mejores ideas nacen cuando las pensamos entre todos.</p><form className="form-card" onSubmit={submitProposal}><h3>Compartí tu propuesta</h3><label>Título<input required value={proposalTitle} onChange={e => setProposalTitle(e.target.value)} placeholder="¿Qué te gustaría impulsar?"/></label><label>Contanos un poco más<textarea required rows={5} value={proposalBody} onChange={e => setProposalBody(e.target.value)} placeholder="Describí tu idea…"/></label><button className="primary-btn">Enviar propuesta ↗</button>{notice && <p className="notice">{notice}</p>}</form></section>}
      {page === 'perfil' && <section className="section-block page-block"><span className="eyebrow">TU ESPACIO</span><h1 className="page-title">Hola, {profile?.display_name || 'vecino/a'}</h1><p className="page-lead">Gracias por ser parte de Comunidad Organizada.</p><div className="profile-card"><div className="profile-avatar">{initials}</div><div><h3>{profile?.display_name}</h3><p>@{profile?.username || 'comunidad'}</p><small>Miembro desde {profile ? 'tu registro' : ''}</small></div></div><button className="primary-btn" onClick={() => setPage('propuestas')}>Presentar una propuesta ↗</button></section>}
      {page === 'gestion' && isInternal && <section className="workbench">
        <div className="workbench-top"><div><span className="eyebrow">CENTRO CULTURAL · ORGANIZACIÓN TERRITORIAL</span><h1>Panel de gestión</h1><p>Herramientas para organizar, registrar y hacer seguimiento del trabajo en el territorio.</p></div><div className="workbench-user"><div className="workbench-avatar">{initials}</div><div><b>{profile?.display_name || 'Equipo de trabajo'}</b><small>{internalAccess?.role === 'territorial' ? 'Responsable territorial' : internalAccess?.role === 'operador' ? 'Operador' : 'Administrador general'}</small></div></div></div>
        {gestionModule ? <div className="module-workspace"><button className="back-dashboard" onClick={() => setGestionModule(null)}>← Volver al panel</button><div className="module-hero"><span className="module-symbol">{({mercaderia:'📦',afiliados:'🗂️',operativos:'🤝',territorio:'📍',elecciones:'🗳️',mapas:'🗺️'} as Record<string,string>)[gestionModule]}</span><div><span className="eyebrow">MÓDULO DE GESTIÓN</span><h2>{({mercaderia:'Ingreso de mercadería',afiliados:'Afiliados al PJ',operativos:'Operativos',territorio:'Información territorial',elecciones:'Elecciones',mapas:'Mapas interactivos'} as Record<string,string>)[gestionModule]}</h2><p>{({mercaderia:'Registro de ingresos, cantidades, categorías y mes de recepción.',afiliados:'Cruce de padrones Excel para identificar afiliados y personas pendientes de verificación.',operativos:'Alta de operativos y carga posterior de planillas de asistentes para vincular datos.',territorio:'Circuitos, instituciones, referencias y seguimiento del trabajo territorial.',elecciones:'Organización de colegios, fiscales generales y fiscales de mesa con mapa interactivo.',mapas:'Acceso a mapas de My Maps, afiliados e instituciones territoriales.'} as Record<string,string>)[gestionModule]}</p></div></div>{gestionModule === 'mercaderia' ? <><form className="merchandise-form" onSubmit={saveMerchandise}><div className="merchandise-form-heading"><div><span className="eyebrow">NUEVO REGISTRO</span><h3>Cargar ingreso</h3><p>Las cantidades se registran siempre en unidades.</p></div><span className="unit-pill">UNIDADES</span></div><div className="merchandise-fields"><label>Fecha de ingreso<input type="date" required value={merchandiseDate} onChange={e=>setMerchandiseDate(e.target.value)}/></label><label>Categoría<input required list="merchandise-categories" value={merchandiseCategory} onChange={e=>setMerchandiseCategory(e.target.value)} placeholder="Ej.: Arroz, aceite…"/><datalist id="merchandise-categories">{[...new Set(merchandiseRows.map(r=>r.category))].map(x=><option key={x} value={x}/>)}</datalist></label><label className="merchandise-description">Descripción de lo que ingresó<input value={merchandiseDescription} onChange={e=>setMerchandiseDescription(e.target.value)} placeholder="Ej.: Aceite de girasol de 900 ml"/></label><label>Cantidad de unidades<input required min="1" step="1" type="number" value={merchandiseQuantity} onChange={e=>setMerchandiseQuantity(e.target.value)}/></label></div><button className="primary-btn" disabled={merchandiseBusy}>{merchandiseBusy?'Guardando…':'Guardar ingreso'}</button></form><div className="merchandise-monthly"><div className="merchandise-section-head"><div><span className="eyebrow">EVOLUCIÓN DE INGRESOS</span><h3>Comparación mensual</h3><p>Compara cada categoría con el mes anterior.</p></div></div>{(() => { const month=merchandiseDate.slice(0,7); const d=new Date(merchandiseDate+'T12:00:00'); d.setMonth(d.getMonth()-1); const previous=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); const sum=(m:string,c:string)=>merchandiseRows.filter(r=>r.entry_date.slice(0,7)===m&&r.category.toLowerCase()===c.toLowerCase()).reduce((n,r)=>n+Number(r.quantity),0); const cats=[...new Set(merchandiseRows.filter(r=>[month,previous].includes(r.entry_date.slice(0,7))).map(r=>r.category))]; return cats.length ? <div className="merchandise-comparison">{cats.map(cat=>{const now=sum(month,cat),prev=sum(previous,cat),diff=now-prev;return <div className="comparison-row" key={cat}><b>{cat}</b><span>Mes anterior: {prev} u.</span><strong>Este mes: {now} u.</strong><em className={diff>0?'up':diff<0?'down':'same'}>{diff>0?'+':''}{diff} u. {diff>0?'más':diff<0?'menos':'igual'}</em></div>})}</div> : <div className="merchandise-empty">Todavía no hay datos suficientes para comparar estos meses. Guardá los primeros ingresos y acá aparecerán las diferencias.</div> })()}</div><div className="merchandise-history"><div className="merchandise-section-head"><div><span className="eyebrow">REGISTRO HISTÓRICO</span><h3>Ingresos guardados</h3><p>Cada carga queda guardada como una tarjeta.</p></div><span className="unit-pill">{merchandiseRows.length} registros</span></div>{merchandiseRows.length ? <div className="merchandise-cards">{merchandiseRows.map(r=><article className="merchandise-entry" key={r.id}><div className="entry-date">{new Date(r.entry_date+'T12:00:00').toLocaleDateString('es-AR',{day:'2-digit',month:'short',year:'numeric'})}</div><div className="entry-main"><b>{r.category}</b><span>{r.description || 'Ingreso registrado'}</span></div><strong>{r.quantity} <small>unidades</small></strong></article>)}</div> : <div className="merchandise-empty">Todavía no se registraron ingresos. Cargá el primero usando el formulario de arriba.</div>}</div></> : gestionModule === 'operativos' ? <div className="operations-module">
  <div className="operations-intro"><div><span className="eyebrow">AGENDA Y REGISTRO TERRITORIAL</span><h3>Operativos</h3><p>Programá jornadas, registrá dónde se realizan e importá las planillas de atención para obtener estadísticas automáticas.</p></div><div className="operation-kpis"><div><b>{operations.length}</b><small>Jornadas cargadas</small></div><div><b>{operations.filter(o=>o.status==='completed').length}</b><small>Realizados</small></div><div><b>{operations.reduce((n,o)=>n+Number(o.attendance_count||0),0)}</b><small>Asistencias</small></div></div></div>
  <form className="operation-form" onSubmit={createOperation}><div className="operation-section-title"><span className="eyebrow">NUEVA JORNADA</span><h3>Programar un operativo</h3></div><div className="operation-fields"><label>Nombre del operativo<input required value={operationTitle} onChange={e=>setOperationTitle(e.target.value)} placeholder="Ej. Asesoramiento y documentación"/></label><label>Fecha<input required type="date" value={operationDate} onChange={e=>setOperationDate(e.target.value)}/></label><label>Dirección<input required value={operationAddress} onChange={e=>setOperationAddress(e.target.value)} placeholder="Calle y altura"/></label><label>Localidad<input value={operationLocality} onChange={e=>setOperationLocality(e.target.value)} placeholder="Ej. Rafael Castillo"/></label><label>Circuito<input value={operationCircuit} onChange={e=>setOperationCircuit(e.target.value)} placeholder="Número o nombre"/></label><label className="operation-notes">Observaciones<textarea value={operationNotes} onChange={e=>setOperationNotes(e.target.value)} placeholder="Institución, horario, responsables y detalles"/></label></div><button className="primary-btn" disabled={operationBusy}>{operationBusy?'Guardando…':'Guardar operativo'}</button></form>
  <div className="operations-list"><div className="operation-section-title"><span className="eyebrow">AGENDA</span><h3>Operativos programados y realizados</h3></div>{operations.length?operations.map(op=><article className="operation-card" key={op.id}><div className="operation-date">{new Date(op.operation_date+'T12:00:00').toLocaleDateString('es-AR',{day:'2-digit',month:'short',year:'numeric'})}</div><div className="operation-card-main"><h4>{op.title}</h4><p>📍 {[op.address,op.locality,op.circuit&&'Circuito '+op.circuit].filter(Boolean).join(' · ')||'Ubicación pendiente'}</p><small>{op.status==='completed'?'Realizado':'Programado'} · {op.notes||'Sin observaciones'}</small></div><div className="operation-actions"><button onClick={()=>loadOperationRows(op)}>Ver / cargar asistentes</button><button onClick={async()=>{const title=window.prompt('Nombre del operativo',op.title);if(title===null)return;const date=window.prompt('Fecha (AAAA-MM-DD)',op.operation_date);if(date===null)return;const address=window.prompt('Dirección',op.address||'');if(address===null)return;const locality=window.prompt('Localidad',op.locality||'');if(locality===null)return;const circuit=window.prompt('Circuito',op.circuit||'');if(circuit===null)return;const notes=window.prompt('Observaciones',op.notes||'');if(notes===null)return;const {error}=await supabase.from('community_operations').update({title,operation_date:date,address,locality,circuit,notes}).eq('id',op.id);if(error){setOperationImportInfo('No se pudo editar: '+error.message)}else{await loadOperations();setOperationImportInfo('Operativo actualizado correctamente.')}}}>Editar</button><button className="danger-action" onClick={async()=>{if(!window.confirm('¿Eliminar este operativo y todas sus asistencias? Esta acción no se puede deshacer.'))return;const {error:attendanceError}=await supabase.from('operation_attendances').delete().eq('operation_id',op.id);if(attendanceError){setOperationImportInfo('No se pudieron eliminar las asistencias: '+attendanceError.message);return}const {error}=await supabase.from('community_operations').delete().eq('id',op.id);if(error){setOperationImportInfo('No se pudo eliminar el operativo: '+error.message);return}if(selectedOperation?.id===op.id){setSelectedOperation(null);setOperationRows([])}await loadOperations();await loadOperationStats();setOperationImportInfo('Operativo eliminado.')}}>Eliminar</button>{op.status!=='completed'&&<button onClick={()=>finishOperation(op)}>Marcar realizado</button>}</div></article>):<div className="merchandise-empty">Todavía no hay operativos. Creá el primero desde el formulario.</div>}</div>
  {selectedOperation&&<div className="operation-import"><div className="operation-section-title"><span className="eyebrow">ASISTENCIA Y TRÁMITES</span><h3>{selectedOperation.title}</h3><p>Subí el Excel que te entregan al finalizar. Se leen automáticamente los encabezados de nombre, DNI, dirección, localidad, teléfono y tipo de trámite.</p></div><label className="operation-upload">📄 Seleccionar PDF, Excel o CSV<input type="file" accept=".pdf,.xlsx,.xls,.csv" onChange={e=>e.target.files?.[0]&&importOperationFile(e.target.files[0])}/></label>{operationImportInfo&&<p className="operation-import-info">{operationImportInfo}</p>}<div className="operation-kpis"><div><b>{operationRows.length}</b><small>Asistencias cargadas</small></div><div><b>{new Set(operationRows.map(r=>String(r.dni||'').replace(/\\D/g,'')).filter(Boolean)).size}</b><small>Personas únicas (por DNI)</small></div><div><b>{new Set(operationRows.map(r=>r.procedure).filter(Boolean)).size}</b><small>Tipos de trámite</small></div></div><div className="procedure-summary"><h4>Atenciones por tipo de trámite</h4>{Object.entries(operationRows.reduce((acc:any,r:any)=>{const k=r.procedure||'Sin especificar';acc[k]=(acc[k]||0)+1;return acc},{})).map(([k,v])=><div className="procedure-row" key={k}><span>{k}</span><b>{v as number}</b></div>)}</div><div className="operation-attendance-table"><h4>Detalle de asistentes</h4>{operationRows.slice(0,100).map(r=><div key={r.id} className="attendance-row"><b>{r.full_name||'Sin nombre'}</b><span>DNI: {r.dni||'—'}</span><span>{r.procedure||'Trámite sin especificar'}</span><span>{r.locality||'—'}</span><button onClick={async()=>{const full_name=window.prompt('Nombre y apellido',r.full_name||'');if(full_name===null)return;const dni=window.prompt('DNI',r.dni||'');if(dni===null)return;const procedure=window.prompt('Tipo de trámite',r.procedure||'');if(procedure===null)return;const locality=window.prompt('Localidad',r.locality||'');if(locality===null)return;const current=r.gender==='female'?'Mujer':r.gender==='male'?'Hombre':r.gender==='non_binary'?'No binario':'No informado';const choice=window.prompt('Género (Mujer / Hombre / No binario / No informado)',current);if(choice===null)return;const g=choice.trim().toLowerCase();const gender=['mujer','femenino','f'].includes(g)?'female':['hombre','masculino','m'].includes(g)?'male':['no binario','nobinario','nb'].includes(g)?'non_binary':'not_specified';const {error}=await supabase.from('operation_attendances').update({full_name,dni,procedure,locality,gender}).eq('id',r.id);if(error){setOperationImportInfo('No se pudo editar: '+error.message);return}await loadOperationRows(selectedOperation);await loadOperationStats();setOperationImportInfo('Asistencia actualizada.') }}>Editar</button><button className="danger-action" onClick={async()=>{if(!window.confirm('¿Eliminar esta asistencia?'))return;const {error}=await supabase.from('operation_attendances').delete().eq('id',r.id);if(error){setOperationImportInfo('No se pudo eliminar: '+error.message);return}await loadOperationRows(selectedOperation);await loadOperationStats()}}>Eliminar</button></div>)}</div></div>}
</div> : gestionModule === 'territorio' ? <TerritoryOperationsPanel /> : <div className="module-next"><span className="eyebrow">PRÓXIMA CONFIGURACIÓN</span><h3>Vamos a construir este módulo juntos</h3><p>La estructura está preparada. En la siguiente etapa definimos los campos, archivos, filtros, permisos y reportes antes de habilitar la carga de información real.</p><div className="module-checklist">{({afiliados:['Importar los dos Excel','Normalizar DNI y datos personales','Cruzar afiliación y asistencia a operativos'],operativos:['Crear operativo, fecha y ubicación','Cargar Excel de asistentes','Actualizar la grilla de afiliados'],territorio:['Mapa del circuito','Instituciones y puntos de referencia','Registro del trabajo territorial'],elecciones:['Colegios y mesas asignados','Fiscales generales y de mesa','Mapa interactivo y estado de cobertura'],mapas:['Mapa My Maps / KML','Mapa de afiliados georreferenciados','Mapa de instituciones']} as Record<string,string[]>)[gestionModule].map(x=><div key={x}><span>✓</span>{x}</div>)}</div></div>}</div> : <><div className="workbench-summary"><div><small>MÓDULOS DE TRABAJO</small><strong>6</strong><span>Áreas disponibles para organizar</span></div><div><small>ACCESO ACTUAL</small><strong>{internalAccess?.role === 'territorial' ? 'Territorial' : internalAccess?.role === 'operador' ? 'Operador' : 'Admin'}</strong><span>Permisos asignados por administración</span></div><div><small>ESTADO</small><strong>Preparado</strong><span>Configuración progresiva</span></div></div><div className="workbench-section-title"><div><span className="eyebrow">HERRAMIENTAS</span><h2>¿Qué necesitás gestionar?</h2></div><span className="module-count">6 módulos</span></div><div className="workbench-grid">
          <button className="workbench-card" onClick={()=>setGestionModule('mercaderia')}><span className="workbench-card-icon cyan">📦</span><span className="workbench-card-meta">RECURSOS · INVENTARIO</span><h3>Ingreso de mercadería</h3><p>Registrar qué ingresó, en qué cantidad y durante qué mes.</p><span className="workbench-open">Abrir módulo ↗</span></button>
          <button className="workbench-card" onClick={()=>setGestionModule('afiliados')}><span className="workbench-card-icon green">🗂️</span><span className="workbench-card-meta">PADRÓN · DATOS</span><h3>Afiliados al PJ</h3><p>Cruzar dos archivos Excel y consultar quién está afiliado y quién no.</p><span className="workbench-open">Abrir módulo ↗</span></button>
          <button className="workbench-card" onClick={()=>setGestionModule('operativos')}><span className="workbench-card-icon yellow">🤝</span><span className="workbench-card-meta">TERRITORIO · ACTIVIDAD</span><h3>Operativos</h3><p>Crear operativos, cargar asistentes y vincularlos con el padrón.</p><span className="workbench-open">Abrir módulo ↗</span></button>
          <button className="workbench-card" onClick={()=>setGestionModule('territorio')}><span className="workbench-card-icon blue">📍</span><span className="workbench-card-meta">CIRCUITOS · INSTITUCIONES</span><h3>Información territorial</h3><p>Consultar circuitos, instituciones y trabajo territorial.</p><span className="workbench-open">Abrir módulo ↗</span></button>
          <button className="workbench-card" onClick={()=>setGestionModule('elecciones')}><span className="workbench-card-icon coral">🗳️</span><span className="workbench-card-meta">COLEGIOS · FISCALES</span><h3>Elecciones</h3><p>Organizar colegios, fiscales generales y fiscales de mesa en un mapa.</p><span className="workbench-open">Abrir módulo ↗</span></button>
          <button className="workbench-card" onClick={()=>setGestionModule('mapas')}><span className="workbench-card-icon violet">🗺️</span><span className="workbench-card-meta">CARTOGRAFÍA · UBICACIONES</span><h3>Mapas</h3><p>My Maps, afiliados georreferenciados e instituciones.</p><span className="workbench-open">Abrir módulo ↗</span></button>
        </div></>}
      </section>}
      {page === 'admin' && isAdmin && <section className="section-block page-block"><span className="eyebrow">CENTRO DE CONTROL</span><h1 className="page-title">Panel administrativo</h1><p className="page-lead">Actividad y participación de la comunidad.</p><div className="metric-grid"><div className="metric"><small>Visitas totales</small><strong>{metrics.visits.toLocaleString('es-AR')}</strong></div><div className="metric"><small>Visitantes únicos estimados</small><strong>{metrics.unique.toLocaleString('es-AR')}</strong></div><div className="metric"><small>Visitas hoy</small><strong>{metrics.today.toLocaleString('es-AR')}</strong></div><div className="metric"><small>Usuarios registrados</small><strong>{metrics.users.toLocaleString('es-AR')}</strong></div><div className="metric warning"><small>Comentarios pendientes</small><strong>{metrics.comments}</strong></div><div className="metric warning"><small>Propuestas pendientes</small><strong>{metrics.proposals}</strong></div></div><div className="internal-admin"><div className="moderation-card"><h3>Crear usuario interno</h3><p className="muted">Creá la cuenta directamente. El usuario podrá ingresar inmediatamente con el correo y la contraseña que le asignes, sin confirmación por email.</p><form className="internal-invite-form" onSubmit={addInvite}><label>Nombre<input required value={inviteFirstName} onChange={e => setInviteFirstName(e.target.value)} placeholder="Nombre"/></label><label>Apellido<input required value={inviteLastName} onChange={e => setInviteLastName(e.target.value)} placeholder="Apellido"/></label><label>Correo electrónico<input required type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="persona@correo.com"/></label><label>Contraseña provisoria<input required minLength={8} type="password" value={invitePassword} onChange={e => setInvitePassword(e.target.value)} placeholder="Mínimo 8 caracteres"/></label><label>Rol interno<select value={inviteRole} onChange={e => setInviteRole(e.target.value)}><option value="operador">Operador</option><option value="territorial">Responsable territorial</option></select></label><div className="permission-list"><b>Permisos</b>{Object.entries({publicaciones:'Gestionar publicaciones',actividades:'Gestionar actividades',propuestas:'Revisar propuestas',usuarios:'Gestionar usuarios',metricas:'Ver métricas'}).map(([k,v]) => <label className="permission-check" key={k}><input type="checkbox" checked={!!invitePerms[k]} onChange={e => setInvitePerms(p => ({...p,[k]:e.target.checked}))}/>{v}</label>)}</div><button disabled={busy} className="primary-btn">{busy ? "Creando usuario…" : "Crear usuario interno"}</button></form><h3 className="invite-heading">Cuentas autorizadas</h3>{invites.map(i => <div className="invite-row" key={i.id}><div><b>{i.email}</b><small>{i.role} · {i.status}</small></div>{i.status === 'pending' && <button className="reject" onClick={async () => { await supabase.from('internal_invites').update({status:'revoked'}).eq('id',i.id); loadInvites() }}>Revocar</button>}</div>)}</div></div><div className="moderation-grid"><div className="moderation-card"><h3>Comentarios por moderar</h3>{pendingComments.length ? pendingComments.map(c => <div className="moderation-item" key={c.id}><b>{c.profiles?.display_name || 'Vecino/a'}</b><p>{c.content}</p><small>{c.posts?.title}</small><div><button onClick={() => moderate('comments',c.id,'approved')}>Aprobar</button><button className="reject" onClick={() => moderate('comments',c.id,'rejected')}>Rechazar</button></div></div>) : <p className="muted">No hay comentarios pendientes.</p>}</div><div className="moderation-card"><h3>Propuestas por revisar</h3>{pendingProposals.length ? pendingProposals.map(p => <div className="moderation-item" key={p.id}><b>{p.title}</b><p>{p.description}</p><small>{p.profiles?.display_name || 'Vecino/a'}</small><div><button onClick={() => moderate('proposals',p.id,'approved')}>Aprobar</button><button className="reject" onClick={() => moderate('proposals',p.id,'rejected')}>Rechazar</button></div></div>) : <p className="muted">No hay propuestas pendientes.</p>}</div></div></section>}
    </main>
    <footer><div className="footer-brand"><img src={logo}/><div><b>Centro Cultural<br/>Comunidad Organizada</b><small>Cultura · Territorio · Participación</small></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Comunidad Organizada</span><span>Un espacio para encontrarnos y construir.</span><span className="visit-counter">◉ Portal comunitario</span></div></footer>

    {authMode && <div className="modal-backdrop" onClick={() => setAuthMode(null)}><form className="auth-modal" onSubmit={submitAuth} onClick={e => e.stopPropagation()}><button type="button" className="modal-close" onClick={() => setAuthMode(null)}>×</button><img src={logo}/><span className="eyebrow">CENTRO CULTURAL</span><h2>{authMode === 'register' ? 'Sumate a la comunidad' : loginArea === 'admin' ? 'Acceso administrador' : loginArea === 'companion' ? 'Acceso compañero/a' : 'Ingresar'}</h2><p>{authMode === 'register' ? 'Completá tus datos para sumarte a Comunidad Organizada.' : 'Ingresá con tu correo y contraseña autorizados.'}</p>{authMode === 'register' && <><label>Nombre<input required value={name} onChange={e => setName(e.target.value)} placeholder="Tu nombre"/></label><label>Apellido<input required value={surname} onChange={e => setSurname(e.target.value)} placeholder="Tu apellido"/></label><label>Dirección<input required value={address} onChange={e => setAddress(e.target.value)} placeholder="Calle y altura"/></label><label>Localidad<input required value={locality} onChange={e => setLocality(e.target.value)} placeholder="Tu localidad"/></label><label>Correo electrónico<input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@email.com"/></label><label>Teléfono<input required type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Tu teléfono"/></label><label>Nombre de usuario<input required minLength={3} value={username} onChange={e => setUsername(e.target.value)} placeholder="Nombre de usuario"/></label></>}{authMode === 'login' && !loginArea && <div className="login-area-choices"><button type="button" className="primary-btn full" onClick={() => {setLoginArea('admin');setNotice('')}}>Administrador</button><button type="button" className="outline-btn full" onClick={() => {setLoginArea('companion');setNotice('')}}>Compañero/a</button></div>}{(authMode === 'login' && loginArea) && <><label>Correo electrónico<input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@email.com"/></label><label>Contraseña<input required type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Tu contraseña"/></label><button type="button" className="link-btn" onClick={() => {setLoginArea(null);setNotice('')}}>← Volver a elegir acceso</button><button disabled={busy} className="primary-btn full">{busy ? 'Un momento…' : 'Ingresar'}</button></>}{authMode === 'register' && <><label>Contraseña<input required minLength={8} type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Creá una contraseña"/></label><button disabled={busy} className="primary-btn full">{busy ? 'Un momento…' : 'Sumarme'}</button></>}{notice && <p className="notice">{notice}</p>}{authMode === 'login' && loginArea === 'admin' && <button type="button" className="link-btn" disabled={busy} onClick={resendConfirmation}>Reenviar correo de confirmación</button>}<p className="switch-auth">{authMode === 'register' ? '¿Ya tenés cuenta?' : '¿Todavía no tenés cuenta?'} <button type="button" onClick={() => {setNotice('');setLoginArea(null);setAuthMode(authMode === 'register' ? 'login' : 'register')}}>{authMode === 'register' ? 'Ingresá' : 'Registrate'}</button></p></form></div>}
    {notice && !authMode && <div className="toast" onClick={() => setNotice('')}>{notice} <b>×</b></div>}
    <nav className="mobile-nav"><button onClick={() => setPage('inicio')}>⌂<small>Inicio</small></button><button onClick={() => setPage('comunidad')}>♡<small>Comunidad</small></button><button onClick={() => setPage('actividades')}>▦<small>Agenda</small></button><button onClick={() => setPage('informe')}>⚑<small>Informar</small></button>{profile ? <button onClick={() => setPage(isAdmin ? 'admin' : 'perfil')}>◎<small>Mi espacio</small></button> : <button onClick={() => openAuth('login')}>↗<small>Ingresar</small></button>}</nav>
  </div>
}
export default App
