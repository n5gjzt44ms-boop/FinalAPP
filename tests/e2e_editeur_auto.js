// Editeur de quiz : enregistrement automatique (retour d'un gacheur, 07/12).
// Avant : cliquer sur « Ajouter une question » (ou monter, descendre, supprimer)
// redessinait l'editeur et effacait tout ce qui avait ete tape sans etre enregistre.
// Verifie :
// - le texte tape reste apres Ajouter (enonce, proposition, case cochee) ;
// - chaque modification part seule en base, sans cliquer sur Enregistrer ;
// - une question ajoutee mais vide n'est pas creee, elle l'est des qu'elle a un enonce ;
// - monter et supprimer une question sont enregistres ;
// - Fermer enregistre ce qui etait encore en attente ;
// - quiz avec des copies : prevenir une seule fois ; refuse = enregistrement en pause.
const {chromium}=require('playwright');const fs=require('fs')
;(async()=>{
 const path=require('path')
 const STUB=path.join(__dirname,'stub.js')
 const FICHIER=process.env.FICHIER||path.join(__dirname,'..','index.html')
 const b=await chromium.launch()
 const ctx=await b.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Paris',locale:'fr-FR'})
 const pg=await ctx.newPage()
 const errs=[];pg.on('pageerror',e=>errs.push(e.message))
 let accepter=true,nbDialogues=0
 pg.on('dialog',d=>{nbDialogues++;accepter?d.accept():d.dismiss()})
 await pg.route('**/*',r=>{const u=r.request().url()
   if(u.includes('supabase')) return r.fulfill({body:fs.readFileSync(STUB,'utf8'),contentType:'application/javascript'})
   if(u.startsWith('file:')) return r.continue()
   return r.fulfill({body:'',contentType:'application/javascript'})})
 await pg.goto('file://'+FICHIER);await pg.waitForTimeout(2200)
 await pg.evaluate(()=>document.querySelectorAll('[id^="modal-"]').forEach(m=>m.remove()))
 let ko=0;const verifie=(c,m)=>{console.log((c?'ok':'KO')+' : '+m);if(!c)ko++}
 // Ce que l'appli envoie a la base pour les tables quiz et questions
 await pg.evaluate(()=>{
   window.__ops=[];let n=0
   __DB.quiz.push({id:'qA',titre:'Exercice pompes',module_id:2,mode_examen:false,actif:true,archive:false,total_points:8})
   __DB.questions.push(
     {id:'a1',quiz_id:'qA',ordre:0,enonce:'Cylindrée ?',type_question:'multi',options:['a','b','c','d'],bonnes_reponses:[0],bonne_reponse:0,points:4},
     {id:'a2',quiz_id:'qA',ordre:1,enonce:'Débit ?',type_question:'multi',options:['a','b','c','d'],bonnes_reponses:[1],bonne_reponse:1,points:4})
   __DB.quiz.push({id:'qB',titre:'Examen déjà passé',module_id:2,mode_examen:false,actif:true,archive:false,total_points:4})
   __DB.questions.push({id:'b1',quiz_id:'qB',ordre:0,enonce:'Pression ?',type_question:'multi',options:['a','b','c','d'],bonnes_reponses:[0],bonne_reponse:0,points:4})
   __DB.tentatives.push({id:'tB',quiz_id:'qB',aspirant_id:'a1',score:12,completed_at:'2026-12-01T20:00:00Z',reponses:{}})
   const f=db.from.bind(db)
   db.from=function(t){const o=f(t);if(t!=='questions'&&t!=='quiz')return o
     ;['insert','update','delete'].forEach(function(nom){const orig=o[nom];o[nom]=function(v){o._op={t:t,nom:nom,v:v===undefined?null:JSON.parse(JSON.stringify(v))};return orig.apply(this,arguments)}})
     const eq=o.eq;o.eq=function(k,v){if(o._op)o._op.eq=v;return eq.apply(this,arguments)}
     const inn=o.in;o.in=function(k,v){if(o._op)o._op.in=v;return inn.apply(this,arguments)}
     const th=o.then;o.then=function(res,rej){
       if(o._op){__ops.push(o._op)
         if(o._op.nom==='insert'){n++;return Promise.resolve({data:{id:'n'+n},error:null}).then(res,rej)}
         if(o._op.nom==='update') return Promise.resolve({data:[{id:o._op.eq}],error:null}).then(res,rej)
         return Promise.resolve({data:[],error:null}).then(res,rej)}
       return th.call(this,res,rej)}
     return o}
   G.admin=true;G.profil=__DB.profils[0]
 })
 const ops=()=>pg.evaluate(()=>__ops)
 const vider=()=>pg.evaluate(()=>{__ops.length=0})
 const etat=()=>pg.evaluate(()=>(document.getElementById('eq-etat')||{}).textContent||'')
 const majQ=(l,id)=>l.filter(o=>o.t==='questions'&&o.nom==='update'&&o.eq===id).pop()

 await pg.evaluate(()=>editerQuiz('qA'));await pg.waitForSelector('#modal-edit-quiz',{timeout:5000});await pg.waitForTimeout(300)
 verifie(/automatique/i.test(await etat()),'état affiché : '+await etat())

 // 1. Une frappe part seule
 await vider();await pg.fill('#eq-e-0','Cylindrée d une pompe à pistons ?');await pg.waitForTimeout(1800)
 let l=await ops();let u=majQ(l,'a1')
 verifie(u&&u.v.enonce==='Cylindrée d une pompe à pistons ?','énoncé modifié enregistré sans cliquer sur Enregistrer')
 verifie(/Enregistré à/.test(await etat()),'état : '+await etat())
 verifie(!!(await pg.$('#modal-edit-quiz')),'la fenêtre reste ouverte')

 // 2. Le bug : taper puis cliquer tout de suite sur Ajouter
 await vider()
 await pg.fill('#eq-e-1','Débit d une pompe à 1500 tr/min ?')
 await pg.fill('#eq-op-0-2','Option C modifiée');await pg.check('#eq-cb-0-2')
 await pg.click('#modal-edit-quiz >> text=Ajouter une question');await pg.waitForTimeout(150)
 const apres=await pg.evaluate(()=>[$('eq-e-1').value,$('eq-op-0-2').value,$('eq-cb-0-2').checked,document.querySelectorAll('[id^="eq-e-"]').length])
 console.log('après Ajouter :',JSON.stringify(apres))
 verifie(apres[0]==='Débit d une pompe à 1500 tr/min ?','énoncé tapé gardé après Ajouter')
 verifie(apres[1]==='Option C modifiée'&&apres[2]===true,'proposition et case cochée gardées après Ajouter')
 verifie(apres[3]===3,'nouvelle question affichée')
 await pg.waitForTimeout(1000)
 l=await ops()
 verifie(majQ(l,'a2')&&majQ(l,'a2').v.enonce==='Débit d une pompe à 1500 tr/min ?','Q2 enregistrée au moment d Ajouter')
 const u1=majQ(l,'a1');verifie(u1&&u1.v.options[2]==='Option C modifiée'&&u1.v.bonnes_reponses.includes(2),'Q1 : proposition et bonne réponse enregistrées')
 verifie(!l.some(o=>o.t==='questions'&&o.nom==='insert'),'question vide pas encore créée')

 // 3. La nouvelle question est creee des qu'elle a un enonce
 await vider();await pg.fill('#eq-e-2','Rendement volumétrique ?');await pg.waitForTimeout(1800)
 l=await ops();const ins=l.find(o=>o.t==='questions'&&o.nom==='insert')
 verifie(ins&&ins.v.enonce==='Rendement volumétrique ?'&&ins.v.ordre===2,'nouvelle question créée avec son énoncé')
 const tot=l.filter(o=>o.t==='quiz'&&o.nom==='update'&&o.v&&'total_points' in o.v).pop()
 verifie(tot&&tot.v.total_points===12,'total des points mis à jour : '+(tot&&tot.v.total_points))

 // 4. Monter la nouvelle question
 await vider();await pg.evaluate(()=>eqMv(2,-1));await pg.waitForTimeout(800)
 l=await ops()
 verifie(majQ(l,'n1')&&majQ(l,'n1').v.ordre===1&&majQ(l,'a2')&&majQ(l,'a2').v.ordre===2,'déplacement enregistré (ordre 1 et 2)')
 verifie(await pg.evaluate(()=>$('eq-e-1').value)==='Rendement volumétrique ?','affichage dans le nouvel ordre')

 // 5. Supprimer la premiere question
 await vider();await pg.evaluate(()=>eqDel(0));await pg.waitForTimeout(800)
 l=await ops();const del=l.find(o=>o.t==='questions'&&o.nom==='delete')
 verifie(del&&JSON.stringify(del.in)==='["a1"]','suppression enregistrée (a1)')
 await vider();await pg.fill('#eq-e-0','Rendement volumétrique d une pompe ?');await pg.waitForTimeout(1800)
 l=await ops()
 verifie(!l.some(o=>o.t==='questions'&&o.nom==='delete'),'question supprimée pas redemandée ensuite')

 // 6. Fermer juste apres une frappe : enregistre avant de fermer
 await vider();await pg.fill('#eq-titre','Exercice pompes (v2)');await pg.click('#modal-edit-quiz >> text=Fermer');await pg.waitForTimeout(900)
 l=await ops();const mt=l.find(o=>o.t==='quiz'&&o.nom==='update'&&o.v&&o.v.titre)
 verifie(mt&&mt.v.titre==='Exercice pompes (v2)','Fermer : titre tapé enregistré')
 verifie(!(await pg.$('#modal-edit-quiz')),'Fermer : fenêtre fermée')

 // 7. Quiz avec une copie : prevenu une fois ; refus = pause, Enregistrer redemande
 accepter=false;nbDialogues=0
 await pg.evaluate(()=>editerQuiz('qB'));await pg.waitForSelector('#modal-edit-quiz',{timeout:5000});await pg.waitForTimeout(300)
 await vider();await pg.fill('#eq-e-0','Pression de service ?');await pg.waitForTimeout(1800)
 l=await ops()
 verifie(nbDialogues===1&&!majQ(l,'b1'),'copie rendue : question avant d enregistrer, refus = rien envoyé')
 verifie(/pause/i.test(await etat()),'état : '+await etat())
 await pg.fill('#eq-e-0','Pression de service (bar) ?');await pg.waitForTimeout(1800)
 verifie(nbDialogues===1,'en pause : plus de question à chaque frappe')
 accepter=true;await vider();await pg.evaluate(()=>eqSave('qB'));await pg.waitForTimeout(900)
 l=await ops()
 verifie(nbDialogues===2&&majQ(l,'b1')&&majQ(l,'b1').v.enonce==='Pression de service (bar) ?','Enregistrer redemande, puis enregistre')
 verifie(!(await pg.$('#modal-edit-quiz')),'Enregistrer ferme la fenêtre')
 // Accepte une fois : plus redemande ensuite
 nbDialogues=0
 await pg.evaluate(()=>editerQuiz('qB'));await pg.waitForSelector('#modal-edit-quiz',{timeout:5000});await pg.waitForTimeout(300)
 await pg.fill('#eq-e-0','A');await pg.waitForTimeout(1800);await pg.fill('#eq-e-0','AB');await pg.waitForTimeout(1800)
 verifie(nbDialogues===1,'accepté une fois : une seule question pour toute l ouverture ('+nbDialogues+')')

 console.log(ko?ko+' vérification(s) en échec':'toutes les vérifications passent')
 console.log('ERREURS JS :',errs.length?errs:(ko?['vérifications en échec']:'aucune'))
 await b.close();process.exit(ko?1:0)})()
