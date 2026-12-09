const {chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:process.env.HEADED!=='1',args:process.env.SOFTWARE_GPU==='1'?['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage']:['--disable-dev-shm-usage']});const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true});let errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:8790/tools/nature/preview.html?fixture');await p.waitForFunction(()=>window.island&&island.renderStats().pending===0&&(island.renderStats().loaded||island.renderStats().source==="original"),undefined,{timeout:90000});await p.evaluate(async()=>window.validate=(await import('/be-preview/homestead/diagnostic-suite.mjs')).validateScenario);
for(const id of (process.argv.slice(2).length?process.argv.slice(2):['spawn','forest','water','overview','walk','avatar','building'])){
 await p.evaluate(id=>{island.setFirstPerson(!['overview','avatar'].includes(id));if(['spawn','forest','water','overview','walk'].includes(id))island.prepareScenario(id==='walk'?'spawn':id);if(id==='building')island.walkTo({x:18,z:10,yaw:.12,feet:state.buildings[0].y});if(id==='avatar'){island.setFirstPerson(true);island.prepareScenario('spawn');island.characterOriginal();island.characterEnable(true);island.setFirstPerson(false);island.prepareScenario('overview')}},id);
 await p.waitForFunction(()=>island.renderStats().pending===0,undefined,{timeout:90000});if(id==='avatar')await p.waitForFunction(()=>island.sampleContext().avatarReady,undefined,{timeout:45000}).catch(()=>{});
 await p.waitForTimeout(700);
 await p.evaluate(()=>island.startPerformanceSample());
 if(id==='walk'){await p.locator('canvas').focus();await p.keyboard.down('d');await p.waitForTimeout(4800);await p.keyboard.up('d');await p.keyboard.down('a');await p.waitForTimeout(4800);await p.keyboard.up('a');await p.waitForTimeout(400)}
 else if(id==='avatar'){await p.evaluate(()=>{const a=island.sampleContext().avatarAt;if(!a)return;for(let r=8;r>=3;r--)for(let angle=0;angle<6.3;angle+=.5){const point={x:a.x+r*Math.cos(angle),z:a.z+r*Math.sin(angle)};if(island.diagnostics.avatarTarget(point))return}});await p.waitForTimeout(10000)}
 else await p.waitForTimeout(10000);
 const report=await p.evaluate(id=>{const x=island.finishPerformanceSample();return {...x,valid:!validate(id,x),reason:validate(id,x)}},id);
 console.log(JSON.stringify({id,report,errors}));await p.screenshot({path:(process.env.PROFILE_OUT||'/tmp')+'/eco135-suite-'+id+'.png'});
}
await browser.close();if(errors.length)throw Error(errors.join('; '))})().catch(e=>{console.error(e);process.exit(1)});
