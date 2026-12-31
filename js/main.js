import { renderer, setQuality, Q, camera, scene, time, post } from './gfx.js';
import { initPhys, resetWorld, P } from './phys.js';
import { loadModels } from './models.js';
import { initFx } from './fx.js';
import { initInput, I } from './input.js';
import { frame, M, tickFrame, cam, startMatch, showHero, setPaused } from './game.js';
import { askFaces, initUi, openMenu, apply, progress, fight } from './ui.js';
import { W } from './world.js';
import { mind } from './ai.js';
import { N } from './net.js';
import { openFaces } from './faces.js';
import { loadHeads } from './people.js';

(async()=>{
  const $=id=>document.getElementById(id);
  try{
    document.getElementById('view').append(renderer.domElement);
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();$('load').hidden=false;$('load').classList.remove('off');$('loadT').textContent='Видеокарта устала. Обнови страницу.';});
    await progress(.08,'Собираем толпу…');
    const fonts=Promise.race([Promise.all(['900 60px Rubik','900 60px "Sofia Sans Extra Condensed"','600 16px "Sofia Sans"'].map(f=>document.fonts.load(f,'ТОЛПА').catch(()=>0))),new Promise(r=>setTimeout(r,2500))]);
    await Promise.all([openFaces().then(loadHeads),initPhys(),loadModels(),fonts]); resetWorld(); apply(); initFx(); initInput(renderer.domElement); initUi();
    if(/^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&location.search.includes('dev'))Object.assign(window,{G:{get post(){return post;},renderer,camera,scene,time,P,view(...v){setPaused(true);camera.fov=v[6]||58;camera.updateProjectionMatrix();camera.position.set(v[0],v[1],v[2]);camera.lookAt(v[3],v[4],v[5]);},setPaused,M,W,I,N,Q,cam,showHero,tickFrame,startMatch,fight,progress,mind,step:tickFrame,info:()=>({calls:renderer.info.render.calls,tri:renderer.info.render.triangles,prog:renderer.info.programs.length,f:W.fighters.length})}});
    await openMenu(); askFaces(); requestAnimationFrame(frame); window.READY=1;
  }catch(e){ console.error(e); $('loadT').textContent='Игра не запустилась. Обнови страницу или открой её в свежем Chrome.'; $('tip').textContent=String(e?.message||e).slice(0,200); }
})();
