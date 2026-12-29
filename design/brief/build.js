// node build.js <Name>  : src/<Name>.html -> project/<Name>.dc.html, with the shared logic, plus static checks
const fs=require('fs'),p=require('path'),B=__dirname,n=process.argv[2];
let h=fs.readFileSync(p.join(B,'..','src',n+'.html'),'utf8');const logic=fs.readFileSync(p.join(B,'logic.js'),'utf8');const err=[];
const m=h.match(/(<script type="text\/x-dc"[^>]*>)([\s\S]*?)(<\/script>)/);if(!m)throw 'no x-dc script';
const code=logic.replace('/*EXTRA*/',()=>m[2].trim());h=h.replace(m[0],()=>m[1]+'\n'+code+m[3]);
if(!h.includes('<script src="./support.js"></script>'))err.push('support.js line missing');
const dp=m[1].match(/data-props='([^']*)'/);if(dp)JSON.parse(dp[1].replace(/&amp;/g,'&').replace(/&#39;/g,"'"));else err.push('data-props missing');
global.DCLogic=class{constructor(p){this.props=p}setState(f){Object.assign(this.state,typeof f==='function'?f(this.state):f)}};
const C=eval('('+code+')'),c=new C({});const t=h.match(/<x-dc>([\s\S]*)<\/x-dc>/)[1];
const VOID=/^(area|br|col|hr|img|input|link|meta|source|wbr)$/;
const get=(o,k)=>k.split('.').reduce((a,b)=>a==null?undefined:a[b],o);
function check(vals,tag){const st=[],sc=[{...vals}];
 const body=t.replace(/<style>[\s\S]*?<\/style>/g,'').replace(/<!--[\s\S]*?-->/g,'');
 for(const x of body.matchAll(/<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|\{\{\s*([^}]+?)\s*\}\}/g)){
  const top=sc[sc.length-1];const hole=k=>{if(/^(true|false|\$index|[\d.]+|'.*')$/.test(k))return;if(!/^[\w$.]+$/.test(k))return err.push(tag+' expression hole '+k);if(top.__dead)return;if(get(top,k)===undefined)err.push(tag+' unresolved {{'+k+'}}')};
  if(x[4]){hole(x[4]);continue}
  const[,cl,name,at]=x;if(cl){const o=st.pop();if(o!==name)err.push(tag+` tag mismatch <${o}> closed by </${name}> near `+body.slice(x.index-60,x.index+20).replace(/\s+/g,' '));if(name==='sc-for')sc.pop();continue}
  for(const y of at.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g))if(!/hint/.test(at.slice(Math.max(0,y.index-24),y.index)))hole(y[1]);
  if(/\/\s*$/.test(at)&&!VOID.test(name)){if(!/^(path|circle|rect|line|ellipse|polygon|polyline|use|stop)$/.test(name))err.push('self-closed <'+name+'>');continue}
  if(VOID.test(name))continue;st.push(name);
  if(name==='sc-for'){const l=(at.match(/list="\{\{\s*([^}]+?)\s*\}\}"/)||[])[1],as=(at.match(/as="(\w+)"/)||[])[1];const L=l&&get(top,l);sc.push({...top,[as]:L&&L[0],__dead:top.__dead||!(L&&L.length)})}
 }
 if(st.length)err.push(tag+' unclosed: '+st.join(' '))}
for(const view of['items','short','full'])for(const scale of[.5,1,1.25,2]){c.state.view=view;c.state.scale=scale;check(c.renderVals(),view+'@'+scale)}
const u=[...new Set(err)];if(u.length){console.log('FAIL\n'+u.slice(0,25).join('\n'));process.exit(1)}
fs.writeFileSync(p.join(B,'..','project',n+'.dc.html'),h);console.log('OK',n,h.length,'chars');
