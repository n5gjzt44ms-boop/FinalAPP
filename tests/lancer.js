// Lance tous les scenarios de test.
//   node tests/lancer.js            tous les scenarios rapides
//   node tests/lancer.js --long     + le rattrapage de 65 s
//   node tests/lancer.js --detail   affiche la sortie de chaque scenario
// Autre fichier a tester : FICHIER=/chemin/vers/index.html node tests/lancer.js
const {spawn,execSync}=require('child_process'),fs=require('fs'),path=require('path')
const long=process.argv.includes('--long'),detail=process.argv.includes('--detail')
let racineGlobale='';try{racineGlobale=execSync('npm root -g',{stdio:['ignore','pipe','ignore']}).toString().trim()}catch(e){}
const env=Object.assign({},process.env,{NODE_PATH:[path.join(__dirname,'..','node_modules'),racineGlobale,process.env.NODE_PATH||''].filter(Boolean).join(path.delimiter)})
const fichiers=fs.readdirSync(__dirname).filter(f=>/^(e2e_|test_).*\.js$/.test(f)).filter(f=>long||f!=='e2e_ratt_long.js').sort()
  // Les plus longs d'abord : l'ensemble finit plus tot
  .sort((a,b)=>/ratt_long|editeur_auto/.test(b)-/ratt_long|editeur_auto/.test(a))
// 5 scenarios a la fois : chacun a son navigateur, ils ne partagent rien
let ko=0
function lancer(f){return new Promise(fin=>{
  const p=spawn(process.execPath,[path.join(__dirname,f)],{env})
  let sortie='';p.stdout.on('data',d=>sortie+=d);p.stderr.on('data',d=>sortie+=d)
  const m=setTimeout(()=>p.kill(),240000)
  p.on('close',code=>{
    clearTimeout(m)
    const ok=code===0&&(f.startsWith('test_')||/erreurs js : aucune/i.test(sortie))
    if(!ok) ko++
    console.log((ok?'OK    ':'ÉCHEC ')+f)
    if(!ok||detail) console.log(sortie.trim().split('\n').map(l=>'       '+l).join('\n'))
    fin()
  })
})}
;(async()=>{
  const file=fichiers.slice()
  await Promise.all([1,2,3,4,5].map(async()=>{while(file.length) await lancer(file.shift())}))
  console.log(ko?'\n'+ko+' scénario(s) en échec':'\nTous les scénarios passent')
  process.exit(ko?1:0)
})()
