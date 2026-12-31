import { rehook } from './lean.js';
import { warm, renderer, setQuality, Q, camera, scene, time, post } from './gfx.js';
import { initPhys, resetWorld, P } from './phys.js';
import { loadModels } from './models.js';
import { initFx } from './fx.js';
import { initInput, I } from './input.js';
import { frame, M, tickFrame, cam, startMatch, showHero, setPaused, paused } from './game.js';
import { fail, askFaces, comeBack, initUi, openMenu, apply, progress, fight } from './ui.js';
import { W } from './world.js';
import { recipe, texNames } from './heat.js';
import { mind } from './ai.js';
import { N } from './net.js';
import { openFaces } from './faces.js';
import { loadHeads } from './people.js';

(async()=>{
  const $=id=>document.getElementById(id);
  // the phone took the video memory away (many tabs, a call, a long sleep): the picture is built again and the fight goes on from the same place
  let lostT=0,was=null;const gone=()=>{was={p:paused,h:$('load').hidden};if(!N.on)setPaused(true);$('load').hidden=false;$('load').classList.remove('off');$('loadT').textContent='Телефон забрал видеопамять. Возвращаем картинку…';clearTimeout(lostT);lostT=setTimeout(()=>fail({say:'Телефон не вернул видеопамять. Закрой лишние вкладки и нажми «Повторить».'},()=>location.reload()),9000);};
  const back=async()=>{clearTimeout(lostT);rehook();setQuality(Q.level);try{await warm();}catch(e){console.warn(e);}if(!was)return;$('load').hidden=was.h;setPaused(was.p);was=null;};
  try{
    document.getElementById('view').append(renderer.domElement);
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();gone();});
    renderer.domElement.addEventListener('webglcontextrestored',()=>setTimeout(back));
    await progress(.08,'Собираем толпу…');
    const fonts=Promise.race([Promise.all(['900 60px Rubik','900 60px "Sofia Sans Extra Condensed"','600 16px "Sofia Sans"'].map(f=>document.fonts.load(f,'ТОЛПА').catch(()=>0))),new Promise(r=>setTimeout(r,2500))]);
    await Promise.all([openFaces().then(loadHeads),initPhys(),loadModels(),fonts]); resetWorld(); apply(); initFx(); initInput(renderer.domElement); initUi();
    if(/^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&location.search.includes('dev'))Object.assign(window,{G:{recipe,texNames,get post(){return post;},renderer,camera,scene,time,P,view(...v){setPaused(true);camera.fov=v[6]||58;camera.updateProjectionMatrix();camera.position.set(v[0],v[1],v[2]);camera.lookAt(v[3],v[4],v[5]);},setPaused,M,W,I,N,Q,cam,showHero,tickFrame,startMatch,fight,progress,mind,step:tickFrame,info:()=>({calls:renderer.info.render.calls,tri:renderer.info.render.triangles,prog:renderer.info.programs.length,f:W.fighters.length})}});
    await openMenu(); askFaces(); comeBack(); requestAnimationFrame(frame); window.READY=1;
  }catch(e){ fail(e,()=>location.reload()); }
})();
