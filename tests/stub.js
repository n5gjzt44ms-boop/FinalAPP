(function(){
const U={id:'admin1',email:'b.prudhomme18@compagnons-du-devoir.fr'}
const DB={
 profils:[
  {id:'admin1',prenom:'Benoit',nom:'Prudhomme',role:'admin',superviseur:true,email:U.email,ville_sedentaire:'Lyon',telephone:'06',profil_complet:true,module_gacheur:null},
  {id:'a1',prenom:'Enzo',nom:'Mercier',role:'aspirant',module_inscrit:2,email:'e@x.fr',metier:'mecanicien',modules_valides:[3]},
  {id:'a2',prenom:'Paul',nom:'Fabre',role:'aspirant',module_inscrit:2,email:'p@x.fr',metier:'mecanicien'},
  {id:'a3',prenom:'Gabin',nom:'Lucet',role:'aspirant',module_inscrit:1,email:'g@x.fr',metier:'mecanicien'},
  {id:'a4',prenom:'Noah',nom:'Sauvage',role:'aspirant',module_inscrit:null,email:'n@x.fr'},
 ],
 quiz:[
  {id:'qH',titre:'Examen 1 - Maintenance',module_id:2,mode_examen:true,actif:true,date_debut:'2026-10-26T19:00:00Z',date_fin:'2026-10-26T21:00:00Z',niveau:1},
  {id:'qM',titre:'Moteur',module_id:1,mode_examen:true,actif:true,date_debut:'2026-10-26T19:00:00Z',date_fin:'2026-10-26T21:00:00Z',niveau:1},
  {id:'xH',titre:'Exercice filtration',module_id:2,mode_examen:false,actif:true,niveau:2},
 ],
 tentatives:[
  {id:'t1',aspirant_id:'a1',quiz_id:'qH',score:16,valide:true,note_admin:16,notes_libres:{},completed_at:'2026-10-26T20:30:00Z',reponses:{q1:1,q2:[0,2],q3:'Pompe <b>volumétrique</b>',zzorph:[1,3]}},
  {id:'t2',aspirant_id:'a1',quiz_id:'xH',score:12,valide:false,note_admin:null,notes_libres:null,completed_at:'2026-10-20T10:00:00Z',reponses:{}},
  {id:'t3',aspirant_id:'a3',quiz_id:'qM',score:0,valide:false,note_admin:null,notes_libres:{},completed_at:'2026-10-26T20:40:00Z',reponses:{}},
 ],
 questions:[{id:'q1',quiz_id:'qH',ordre:1,enonce:'Pression ?',type_question:'qcm',options:['1 bar','2 bar','3 bar'],bonne_reponse:1,points:2},{id:'q2',quiz_id:'qH',ordre:2,enonce:'Fluides ?',type_question:'multi',options:['Huile','Air','Eau','Sable','Gaz'],bonnes_reponses:[0,2,4],points:3},{id:'q3',quiz_id:'qH',ordre:3,enonce:'Type de pompe ?',type_question:'libre',options:[],points:5},{id:'q4',quiz_id:'qH',ordre:4,enonce:'Oubliée ?',type_question:'qcm',options:['a','b'],bonne_reponse:0,points:2}],
 carnet_bord:[{aspirant_id:'a1',module_id:2,valide_at:'2026-10-26T21:00:00Z'}],
 rattrapages:[],annonces:[],messages:[],ressources:[{id:'r1',titre:'Cours Mercier filtration',module_id:2,type:'pdf',storage_path:'x.pdf'}],
 periodes_inscription:[],inscriptions:[],mini_stages:[],dossiers:[],brouillons:[],historique_tentatives:[]
}
window.__DB=DB
function Q(t){this.t=t;this.f=[];this.one=false;this.headc=false}
const P=Q.prototype
// Tables du Flux : ecritures reelles en memoire, comme la vraie base
const PERSISTE=['publications','publications_jaime','publications_commentaires']
let _no=0
;['order','limit','range','gte','lte','or','not','ilike','upsert','update','delete','insert','neq','contains'].forEach(m=>P[m]=function(){
  if(m==='ilike'){const [col,pat]=arguments;const re=new RegExp('^'+pat.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/%/g,'.*').replace(/_/g,'.')+'$','i');this.f.push(r=>re.test(String(r[col]||'')))}
  if(m==='or'&&/ilike/.test(arguments[0])){const s=(arguments[0].match(/%([^%]+)%/)||[])[1]||'';this.f.push(r=>((r.prenom||'')+' '+(r.nom||'')).toLowerCase().includes(s.toLowerCase()))}
  return this})
const _ins=P.insert,_del=P.delete
P.insert=function(v){
  if(PERSISTE.indexOf(this.t)<0) return _ins.apply(this,arguments)
  this.neuf=[].concat(v).map(x=>Object.assign({id:'n'+(++_no),created_at:new Date().toISOString()},x));return this}
P.delete=function(){if(PERSISTE.indexOf(this.t)>=0)this.sup=true;return _del.apply(this,arguments)}
P.lt=function(k,v){this.f.push(r=>r[k]<v);return this}
P.order=function(k,o){if(PERSISTE.indexOf(this.t)>=0)this.tri=[k,o&&o.ascending===false?-1:1];return this}
P.limit=function(n){if(PERSISTE.indexOf(this.t)>=0)this.max=n;return this}
P.select=function(a,o){if(o&&o.head)this.headc=true;return this}
P.eq=function(k,v){this.f.push(r=>r[k]===v);return this}
P.in=function(k,v){this.f.push(r=>v.indexOf(r[k])>=0);return this}
P.is=function(k,v){this.f.push(r=>r[k]===v||(v===null&&r[k]===undefined));return this}
P.single=function(){this.one=true;return this};P.maybeSingle=P.single
P.then=function(res,rej){
  if(PERSISTE.indexOf(this.t)>=0){
    if(window.__fluxPanne) return Promise.resolve({data:null,error:{message:'panne'}}).then(res,rej)
    const T=DB[this.t]=DB[this.t]||[]
    let l
    if(this.neuf){T.push(...this.neuf);l=this.neuf}
    else{l=T.filter(r=>this.f.every(f=>f(r)));if(this.sup)DB[this.t]=T.filter(r=>l.indexOf(r)<0)
      if(this.tri)l=l.slice().sort((a,b)=>(a[this.tri[0]]<b[this.tri[0]]?-1:1)*this.tri[1]);if(this.max)l=l.slice(0,this.max)}
    return Promise.resolve({data:this.one?l[0]||null:l,error:null}).then(res,rej)}
  // Vue questions_eleve : les questions sans les bonnes reponses
  const base=this.t==='questions_eleve'?DB.questions.map(q=>{const o=Object.assign({},q);delete o.bonne_reponse;delete o.bonnes_reponses;delete o.reponse_type;delete o.reponse_medias;return o}):(DB[this.t]||[])
  let rows=base.filter(r=>this.f.every(f=>f(r)))
  if(this.t==='tentatives') rows=rows.map(r=>Object.assign({},r,{quiz:DB.quiz.find(q=>q.id===r.quiz_id)||null}))
  const out=this.one?{data:rows[0]||null,error:null}:{data:rows,error:null,count:rows.length}
  return Promise.resolve(out).then(res,rej)}
const db={from:t=>new Q(t),
 // corrige_quiz : bonnes reponses d'un quiz (les droits sont verifies par la vraie base)
 rpc:(nom,args)=>Promise.resolve(nom==='corrige_quiz'?{data:DB.questions.filter(q=>q.quiz_id===(args||{}).p_quiz).map(q=>({id:q.id,bonne_reponse:q.bonne_reponse,bonnes_reponses:q.bonnes_reponses,reponse_type:q.reponse_type,reponse_medias:q.reponse_medias})),error:null}:{data:null,error:null}),
 auth:{getSession:async()=>({data:{session:{user:U}}}),getUser:async()=>({data:{user:U}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({})},
 storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:'about:blank'}}),upload:async()=>({}),remove:async()=>({})})}}
window.supabase={createClient:()=>db}
})()
