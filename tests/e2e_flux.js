// Onglet Flux : publier (photo, video), aimer, commenter, supprimer, pannes ; menus par role
const {chromium}=require('playwright');const fs=require('fs'),os=require('os'),path=require('path')
;(async()=>{
 const STUB=path.join(__dirname,'stub.js')
 const FICHIER=process.env.FICHIER||path.join(__dirname,'..','index.html')
 const b=await chromium.launch();const pg=await b.newPage({viewport:{width:390,height:844}})
 const errs=[],dialogues=[];let reponse=true
 pg.on('pageerror',e=>errs.push(e.message));pg.on('dialog',d=>{dialogues.push(d.message());reponse?d.accept():d.dismiss()})
 await pg.route('**/*',r=>{const u=r.request().url()
   if(u.includes('supabase')) return r.fulfill({body:fs.readFileSync(STUB,'utf8').replace("const U={id:'admin1'","const U={id:'a2'"),contentType:'application/javascript'})
   if(/^(file|blob|data):/.test(u)) return r.continue()
   return r.fulfill({body:'',contentType:'application/javascript'})})
 await pg.goto('file://'+FICHIER);await pg.waitForTimeout(2200)
 let echecs=0
 const verifie=(ok,msg)=>{console.log((ok?'ok : ':'ECHEC : ')+msg);if(!ok)echecs++}
 await pg.evaluate(()=>{document.querySelectorAll('[id^="modal-"]').forEach(m=>m.remove())
   // Stockage : on note ce qui est depose et retire
   window.__depots=[];window.__retraits=[];window.__refusDepot=null
   db.storage.from=()=>({createSignedUrl:async()=>({data:{signedUrl:'about:blank'}}),
     upload:async(p,f,o)=>{if(window.__refusDepot&&window.__refusDepot(p))return {error:{message:window.__motif||'reseau coupe'}};window.__depots.push({p,taille:f.size,type:o.contentType});return {data:{path:p},error:null}},
     remove:async l=>{window.__retraits.push(...l);return {}}})})
 // 1) Flux vide, puis publication avec une photo
 await pg.click('#b-flux');await pg.waitForTimeout(300)
 verifie(/Le Flux est vide/.test(await pg.innerText('#fx-liste')),'flux vide : invitation a publier')
 await pg.click('#v-flux .fx-tetiere .btn');await pg.waitForSelector('#modal-flux')
 await pg.click('#fx-publier');await pg.waitForTimeout(150)
 verifie(await pg.evaluate(()=>!!document.getElementById('modal-flux')&&!(__DB.publications||[]).length),'publication vide refusee')
 const png=Buffer.from(await pg.evaluate(()=>{const c=document.createElement('canvas');c.width=2400;c.height=1200;c.getContext('2d').fillRect(0,0,900,900);return c.toDataURL('image/png').split(',')[1]}),'base64')
 await pg.setInputFiles('#fx-in-photo',Array.from({length:7},(_,i)=>({name:i+'.png',mimeType:'image/png',buffer:png})))
 await pg.waitForFunction(()=>_fxEnvoi&&!_fxEnvoi.prepare)
 verifie(await pg.evaluate(()=>_fxEnvoi.pieces.length)===6,'6 photos au plus')
 await pg.evaluate(()=>{for(let i=0;i<4;i++)retirerPieceFlux(0)})
 await pg.click('#fx-cats button:has-text("Chantier")')
 await pg.fill('#fx-texte','Vérin <img src=x onerror=alert(1)> refait\nhttps://exemple.test/a?b=1&c=2')
 // 2) Reseau coupe sur la 2e photo : rien n'est perdu, la 1re ne repart pas
 await pg.evaluate(()=>{let n=0;window.__refusDepot=()=>++n===2})
 await pg.click('#fx-publier');await pg.waitForTimeout(400)
 const rate=await pg.evaluate(()=>({ouvert:!!$('modal-flux'),texte:$('fx-texte').value.length,pieces:_fxEnvoi.pieces.length,bouton:$('fx-publier').innerText,actif:!$('fx-publier').disabled,base:(__DB.publications||[]).length}))
 console.log('panne :',JSON.stringify(rate))
 verifie(rate.ouvert&&rate.texte>10&&rate.pieces===2&&rate.actif&&rate.base===0,'panne d envoi : texte et photos gardes')
 await pg.evaluate(()=>{window.__refusDepot=null});await pg.click('#fx-publier');await pg.waitForTimeout(700)
 const pub=await pg.evaluate(()=>({p:__DB.publications,d:__depots,ferme:!$('modal-flux'),html:document.querySelector('.fx-texte').innerHTML,img:document.querySelectorAll('.fx-photo').length,cat:document.querySelector('.fx-cat').innerText}))
 console.log('publie :',JSON.stringify(pub.p[0].medias),JSON.stringify(pub.d))
 verifie(pub.p.length===1&&pub.d.length===2&&pub.ferme&&pub.img===2&&/Chantier/.test(pub.cat),'publie une fois, 2 depots en tout')
 verifie(pub.p[0].medias.every(m=>m.p.startsWith('flux/a2/'))&&pub.d.every(d=>d.type==='image/jpeg'),'photos en JPEG dans le dossier de l auteur')
 verifie(!/<img/.test(pub.html)&&/href="https:\/\/exemple\.test\/a\?b=1&amp;c=2"/.test(pub.html),'texte piege neutralise, lien cliquable')
 // 3) Video : vrai fichier, apercu, taille maximale
 const vid=await pg.evaluate(async()=>{ecrireFlux()
   const c=document.createElement('canvas');c.width=320;c.height=240;const x=c.getContext('2d'),r=new MediaRecorder(c.captureStream(20),{mimeType:'video/webm'}),l=[]
   r.ondataavailable=e=>l.push(e.data);r.start();for(let i=0;i<15;i++){x.fillStyle=i%2?'#a00':'#0a0';x.fillRect(0,0,320,240);await new Promise(o=>setTimeout(o,50))}
   await new Promise(o=>{r.onstop=o;r.stop()})
   await ajouterVideoFlux({files:[new File(l,'panne.webm',{type:'video/webm'})],value:''})
   const a={t:_fxEnvoi.pieces[0].t,apercu:!!_fxEnvoi.pieces[0].apercu}
   await ajouterVideoFlux({files:[{name:'g.mp4',type:'video/mp4',size:80*1048576}],value:''});a.nb=_fxEnvoi.pieces.length;return a})
 verifie(vid.t==='video'&&vid.apercu&&vid.nb===1&&dialogues.some(d=>/80 Mo, pour 50 Mo/.test(d)),'video acceptee avec apercu, video de 80 Mo refusee')
 await pg.click('#fx-publier');await pg.waitForTimeout(700)
 const pv=await pg.evaluate(()=>({m:__DB.publications[1].medias[0],bouton:!!document.querySelector('.fx .fx-video button'),lue:!!document.querySelector('.fx video')}))
 console.log('video :',JSON.stringify(pv))
 verifie(/\.webm$/.test(pv.m.p)&&/\.jpg$/.test(pv.m.a)&&pv.bouton&&!pv.lue,'video publiee, chargee seulement au toucher')
 // 4) Stockage plein
 const plein=await pg.evaluate(async()=>{ecrireFlux();_fxEnvoi.pieces=[{t:'photo',blob:new Blob(['x'])}];window.__refusDepot=()=>true;window.__motif='new row violates row-level security policy';const rpc=db.rpc;db.rpc=async n=>n==='flux_place_libre'?{data:false}:rpc(n);await publierFlux();const t=$('toast').innerText;db.rpc=rpc;window.__refusDepot=null;return t})
 verifie(/Flux est plein/.test(plein),'stockage plein : message clair')
 reponse=false;await pg.evaluate(()=>fermerFlux());verifie(await pg.evaluate(()=>!!$('modal-flux')),'fermer demande avant de perdre la publication')
 reponse=true;await pg.evaluate(()=>fermerFlux())
 // 5) J'aime et commentaires
 await pg.evaluate(()=>{const d=h=>new Date(Date.now()-h*36e5).toISOString();for(let i=0;i<12;i++)__DB.publications.push({id:'v'+i,auteur_id:'a1',categorie:'depannage',texte:'Vieille '+i,medias:[],created_at:d(30+i)});_flux.liste=[];return chargerFlux()})
 verifie(await pg.evaluate(()=>document.querySelectorAll('.fx').length)===10,'10 publications a la fois')
 await pg.click('#fx-suite');await pg.waitForTimeout(300)
 verifie(await pg.evaluate(()=>document.querySelectorAll('.fx').length===14&&new Set([...document.querySelectorAll('.fx')].map(x=>x.id)).size===14&&!$('fx-suite')),'Voir plus : toutes, sans doublon')
 await pg.click('#fx-v0 .fx-actions button >> nth=0');await pg.waitForTimeout(100)
 verifie(/· 1/.test(await pg.innerText('#fx-v0 .fx-actions'))&&await pg.evaluate(()=>__DB.publications_jaime.length)===1,'j aime enregistre')
 await pg.click('#fx-v0 .fx-actions button >> nth=0');await pg.waitForTimeout(100)
 verifie(await pg.evaluate(()=>__DB.publications_jaime.length)===0,'j aime retire')
 await pg.click('#fx-v0 .fx-actions button >> nth=1')
 await pg.fill('#fx-v0 .fx-com-champ','Même panne "ici" <b>x');await pg.keyboard.press('Enter');await pg.waitForTimeout(200)
 verifie(await pg.evaluate(()=>__DB.publications_commentaires.length===1&&!document.querySelector('#fx-v0 .fx-com p b')&&document.querySelector('#fx-v0 .fx-com-champ').value===''),'commentaire enregistre, sans danger')
 await pg.evaluate(()=>{window.__fluxPanne=true});await pg.fill('#fx-v0 .fx-com-champ','à garder');await pg.keyboard.press('Enter');await pg.waitForTimeout(200)
 await pg.click('#fx-v0 .fx-actions button >> nth=0');await pg.waitForTimeout(200)
 verifie(await pg.inputValue('#fx-v0 .fx-com-champ')==='à garder'&&!/· 1/.test(await pg.innerText('#fx-v0 .fx-actions')),'panne : commentaire garde, j aime annule')
 await pg.evaluate(()=>{window.__fluxPanne=false})
 // 6) Suppression : la sienne avec ses fichiers, jamais celle d'un autre ; un gacheur peut tout retirer
 verifie(await pg.evaluate(()=>!document.querySelector('#fx-v1 .ti-trash')),'pas de suppression chez les autres')
 const sup=await pg.evaluate(async()=>{__retraits.length=0;const p=__DB.publications[1];await retirerFlux(document.querySelector('#fx-'+p.id+' .fx-tete .fx-icone'));return {reste:__DB.publications.some(x=>x.id===p.id),fichiers:__retraits.length}})
 verifie(!sup.reste&&sup.fichiers===2,'publication retiree avec sa video et son apercu')
 // 7) Filtre et nouveautes
 await pg.evaluate(()=>filtrerFlux('chantier'));await pg.waitForTimeout(300)
 verifie(await pg.evaluate(()=>document.querySelectorAll('.fx').length)===1,'filtre Chantier')
 await pg.evaluate(()=>filtrerFlux(''));await pg.waitForTimeout(300)
 await pg.evaluate(()=>{nav('dashboard');__DB.publications.push({id:'neuf',auteur_id:'a1',categorie:'question',texte:'Une question',medias:[],created_at:new Date(Date.now()+1000).toISOString()});return nouveautesFlux()})
 verifie(await pg.evaluate(()=>getComputedStyle(document.querySelector('#b-flux .pt-flux')).display==='block'&&/Une question/.test($('d-flux').innerText)),'nouveaute : point rouge et ligne sur l accueil')
 await pg.click('#b-flux');await pg.waitForTimeout(400)
 verifie(await pg.evaluate(()=>getComputedStyle(document.querySelector('#b-flux .pt-flux')).display==='none'),'point rouge efface une fois lu')
 // 8) Panne au chargement
 await pg.evaluate(()=>{window.__fluxPanne=true;_flux.liste=[];return chargerFlux()})
 verifie(/ne répond pas/.test(await pg.innerText('#fx-liste')),'panne au chargement : message et bouton');await pg.evaluate(()=>{window.__fluxPanne=false})
 // 9) Menus par role, position gardee au retour
 const menus=await pg.evaluate(()=>{const l=()=>[...document.querySelectorAll('.bnav-item')].filter(x=>x.offsetParent).map(x=>x.id.slice(2)).join(),r={asp:l()}
   const a=G.aspirant;G.aspirant=false;G.ancien=true;appliquerMenus();r.anc=l();G.ancien=false;G.admin=true;appliquerMenus();r.adm=l();r.sup=!!carteFlux(__DB.publications.find(x=>x.id==='v1')).match(/ti-trash/);nav('quiz-admin');r.allume=document.querySelector('.bnav-item.on').id;G.admin=false;G.aspirant=a;appliquerMenus();nav('carnet');r.carnet=document.querySelector('.bnav-item.on').id;return r})
 console.log('menus :',JSON.stringify(menus))
 verifie(menus.asp==='dashboard,modules,flux,suivi'&&menus.anc==='dashboard,flux,modules,anciens'&&menus.adm==='dashboard,corrections,aspirants,flux,gerer','menus par role')
 verifie(menus.sup&&menus.allume==='b-gerer'&&menus.carnet==='b-suivi','gacheur : suppression partout ; onglet parent allume')
 await pg.evaluate(()=>nav('flux'));await pg.waitForTimeout(300);await pg.evaluate(()=>window.scrollTo(0,600));await pg.evaluate(()=>nav('modules'));await pg.waitForTimeout(200)
 const haut=await pg.evaluate(()=>scrollY);await pg.goBack();await pg.waitForTimeout(400)
 const retour=await pg.evaluate(()=>scrollY);console.log('defilement :',haut,retour)
 verifie(haut===0&&retour>300,'une page s ouvre en haut, Retour retrouve sa place')
 for(const p of ['dashboard','flux','modules','suivi','carnet','anciens','chercher']){await pg.evaluate(p=>nav(p),p);await pg.waitForTimeout(120);if(!await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)){verifie(false,'debordement sur '+p)}}
 console.log('ERREURS JS :',errs.length?errs:'aucune')
 await b.close();process.exit(echecs||errs.length?1:0)
})().catch(e=>{console.error(e);process.exit(1)})
