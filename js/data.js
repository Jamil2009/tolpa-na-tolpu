// All tunable game data in one place.
export const FIGHTERS = [
  { id:'king',    name:'Бородатый король',     ability:'fartjump', hp:125, speed:6.6, power:1.1,  build:'mog', suit:'king',    c1:'#7a1020', c2:'#e8b64a', trim:'#e8b64a' },
  { id:'riad',    name:'Риад яйцо',            ability:'slime',    hp:105, speed:6.9, power:1.0,  suit:'hazmat',  c1:'#5fae2e', c2:'#f3f0e4', trim:'#f3f0e4' },
  { id:'voin',    name:'Жирный воин',          ability:'stink',    hp:160, speed:5.8, power:1.25, build:'fat', suit:'mail',    c1:'#7d8791', c2:'#7a2f1e', trim:'#b9a06a' },
  { id:'rayon',   name:'Районский',            ability:'ram',      hp:120, speed:6.5, power:1.1,  build:'wide', suit:'track',   c1:'#14161c', c2:'#f2f2f2', trim:'#d9b04a' },
  { id:'yanig',   name:'Йаныг',                ability:'ghost',    hp:95,  speed:7.5, power:0.95, build:'lean', suit:'runner',  c1:'#c8101c', c2:'#0b3fc4', trim:'#ffffff' },
  { id:'anime',   name:'Щимкирский анимешник', ability:'dash',     hp:100, speed:7.2, power:1.05, suit:'school',  c1:'#1c2f7a', c2:'#f1c33c', trim:'#d8263a' },
  { id:'boldi',   name:'Мистер болди',         ability:'flash',    hp:120, speed:6.4, power:1.05, build:'bear', suit:'stringer', c1:'#eceae2', c2:'#c8102e', trim:'#ffffff' },
  { id:'slender', name:'Слендер',              ability:'fringe',   hp:100, speed:7.0, power:1.0,  build:'slim', suit:'suit',    c1:'#15161a', c2:'#f4f4f4', trim:'#2a1c14' },
  { id:'jet',     name:'Raga007',                 ability:'scooter',  hp:108, speed:7.3, power:1.0,  suit:'tee',     c1:'#15171d', c2:'#5b5f63', trim:'#3fbeff' },
  { id:'eger',    name:'emoboy',                ability:'stag',     hp:112, speed:6.8, power:1.05, suit:'tee',     c1:'#0f0f12', c2:'#27303f', trim:'#60be4a' },
];
// average skin and hair colours of the photos: hands, ears, neck and the back of the head match the face
export const HEADS={riad:['#9b7360','#2e2824'],voin:['#b2846b','#33241a'],rayon:['#d29b85','#1d1a1b'],yanig:['#cca999','#5f4c3a'],anime:['#dca68f','#15110f'],boldi:['#a87c66','#2a211d'],king:['#a87a63','#17161b'],slender:['#c8988c','#1d1512'],jet:['#bc8062','#17151a'],eger:['#cc9a7c','#2f2019']};
export const ABILITIES = {
  fartjump:{ name:'Пердёж-прыжок',   cd:7,  color:'#8fd14a', text:'Взлетаешь на зелёном облаке. При приземлении волна валит всех рядом с ног.' },
  slime:   { name:'Токсичный плевок', cd:5,  color:'#7be03a', text:'Плюёшь слаймом. Попадание бьёт, а липкая лужа замедляет всех, кто в неё наступит.' },
  stink:   { name:'Вонючая волна',   cd:7,  color:'#a8c94b', text:'Короткая волна перед собой: сильно замедляет врагов на 4 секунды.' },
  ram:     { name:'Призыв барана',   cd:9,  color:'#f2e6cf', text:'Баран таранит случайного врага и отправляет его в нокаут на 3,6 секунды. Пока он в нокауте, бить его нельзя.' },
  ghost:   { name:'Невидимость',     cd:13, color:'#57d6ff', text:'5 секунд тебя не видно и не достать. Проходишь сквозь всех, но сам бить не можешь.' },
  dash:    { name:'Аниме-рывок',     cd:6,  color:'#6fb7ff', text:'Молниеносный рывок сквозь толпу. Удары прилетают всем на пути мгновением позже.' },
  flash:   { name:'Блик лысиной',    cd:10, color:'#fff2b0', text:'Ослепительная вспышка. Все враги вокруг оглушены на 2,5 секунды.' },
  fringe:  { name:'Удар чёлкой',     cd:6,  color:'#c9a27a', text:'Чёлка вытягивается на 7 метров, хлещет всех на линии и притягивает их к тебе.' },
  scooter: { name:'Скутер JET',      cd:9,  color:'#38b6ff', text:'Из-под ног выскакивает голубой скутер. Три секунды ты летишь на нём сквозь толпу и рулишь сам, а в конце спрыгиваешь: дальше скутер едет один и врезается во врагов.' },
  stag:    { name:'Дух оленя',       cd:8,  color:'#5fd04a', text:'Бросаешь зелёную бутылку. Она разбивается, и из травяного облака вырывается светящийся олень: он несётся вперёд и поднимает всех на рога.' },
};
export const ENEMIES = {
  gopnik:{ name:'Гопник',   species:'human', suit:'leather', hp:62,  speed:5.0, power:.8,  special:'tackle', aggr:1 },
  zombie:{ name:'Зомби',    species:'human', suit:'zombie',  hp:52,  speed:3.4, power:.85, special:'lunge',  aggr:1.4 },
  dino:  { name:'Динозавр', species:'dino',  suit:'dino',    hp:95,  speed:6.4, power:1.1, special:'leap',   aggr:1.2 },
  robot: { name:'Робот',    species:'robot', suit:'robot',   hp:85,  speed:4.6, power:.95, special:'laser',  aggr:1 },
  bandit:{ name:'Бандит',   species:'human', suit:'bandit',  hp:68,  speed:5.6, power:.9,  special:'tackle', aggr:1.1 },
};
export const MODES = [
  { id:'yard',   name:'Двор',             foe:'Гопники',          enemy:'gopnik', weapons:['baseball_bat','crowbar_01','SchoolChair_01','plastic_monobloc_chair_01','xmas'], start:null,           sky:'yard' },
  { id:'grave',  name:'Кладбище',         foe:'Зомби',            enemy:'zombie', weapons:['sledgehammer_01','wooden_axe','plunger','garden_gnome','baseball_bat'],           start:'baseball_bat', sky:'grave' },
  { id:'jungle', name:'Юрские джунгли',   foe:'Динозавры',        enemy:'dino',   weapons:['smg','shotgun','mg','sledgehammer_01','grenade','sniper'],                                       start:'smg',          sky:'jungle' },
  { id:'neon',   name:'Неоновый квартал', foe:'Роботы',           enemy:'robot',  weapons:['pistol','smg','crowbar_01','revolver','WetFloorSign_01','grenade'],                                    start:'pistol',       sky:'neon' },
  { id:'roof',   name:'Крыша',            foe:'Банда',            enemy:'bandit', weapons:['baseball_bat','WetFloorSign_01','plastic_monobloc_chair_01','plunger','xmas'],    start:null,           sky:'roof' },
  { id:'show',   name:'Медовые соты',     foe:'Друзья на друзей', enemy:'friends',weapons:['croissant','rubber_duck_toy','xmas','plunger','WetFloorSign_01'],                 start:null,           sky:'show' },
];
export const LVN=['Разминка','Серьёзно','Жёстко','Кошмар','Безумие'];
export const SIZES = [ [2,2],[3,3],[4,7],[6,14],[8,30] ];
// what the fight is about; sizes: [friends, enemies], a rule without sizes has only one
export const RULES = [
  { id:'crowd', name:'Стенка',       t:'Команда на команду, раунд за раундом. В последнем ждёт босс.', sizes:SIZES },
  { id:'duel',  name:'Дуэль',        t:'Один на один. Пять соперников подряд, каждый злее прошлого.', sizes:[[1,5]] },
  { id:'hill',  name:'Царь горы',    t:'Удержи круг, пока не наберётся 100 очков. Круг переезжает.', sizes:[[3,4],[4,7],[6,10]] },
  { id:'boss',  name:'Охота на босса', t:'Три великана по очереди, у каждого своя охрана.', sizes:[[4,3]] },
  { id:'guns',  name:'Перестрелка',  t:'Стволы у всех. Целься в голову.', sizes:[[2,3],[4,7],[6,14]] },
  { id:'surv',  name:'Выживание',    t:'Волны без конца. Сколько раундов продержишься?', sizes:[[2,Infinity],[4,Infinity]] },
];
// len: how far it reaches, grip: point held in the hand (fraction of its length), scale: size in the hand
// blocking, parrying and stepping aside. stance: the bar a block eats up; times in seconds, distances in metres
export const DEFENSE={ stance:100, regen:30, wait:1.1, cost:3.0, big:.7, chip:.12, broken:.55, breakStun:1.05, front:-.12, move:.42,
  parry:.15, again:.40, open:1.25, parryStun:1.0, counter:1.7, slow:[.42,.22],
  dodge:{ t:.34, inv:[.03,.26], speed:10.5, hop:2.2, cd:.62, cost:14, near:.13 } };
// walls to hide behind in the shooting rule (js/cover.js): how many, how strong, which on every map [low, tall]
export const COVER={ n:11, blast:150, blow:55,
  hp:{ bag:240, crate:170, stone:330, slab:380, log:220, plate:320, metal:340, brick:280, choco:180, wafer:160 },
  map:{ yard:['bag','crate'], grave:['stone','slab'], jungle:['log','crate'], neon:['plate','metal'], roof:['bag','brick'], show:['choco','wafer'] } };
// how bots behave on the levels 1..5: chance to block and to step aside, seconds before the first shot, seconds of the red beam of a sniper, seconds between grenades
export const BOTS={ block:[.10,.18,.26,.33,.40], dodge:[0,.05,.10,.15,.20], parry:[0,0,0,.12,.22], react:[.75,.62,.50,.40,.32], sniper:[1.05,.95,.85,.75,.68], nade:[0,22,17,13,10], warn:.42, spread:[1.5,1.25,1,.85,.72] };
// bosses: js/boss.js. set: new moves of the phase 2 and of the phase 3
// what they say when they come in
export const BOSS_SAY={gopnik:'Семечки есть? А если найду?',zombie:'Не с той могилы встал',dino:'Сегодня на обед вся команда',robot:'Гарантия на вас закончилась',bandit:'Этот район уже занят',friend:'Свои тоже бьют больно'};
export const BOSS={ fast:1.16, speed:1.07, summon:2, pause:[[4.5,7],[3,5]],
  slam:{wind:.55,fly:.70,r:2.5}, charge:{wind:.80,speed:15,len:11,r:.85,dmg:20}, hands:{n:5,wind:1.05,r:1.15}, rain:{n:5,wind:1.35,r:1.9}, rockets:{n:5,wind:1.10,r:1.35}, bombs:{n:3,wind:.70}, sweep:{wind:.95,t:1.5,arc:3.6,len:11,dmg:17},
  set:{ gopnik:[['charge'],['slam','summon']], zombie:[['hands'],['slam','summon']], dino:[['charge'],['rain','slam']], robot:[['sweep'],['rockets','slam']], bandit:[['bombs'],['charge','summon']], friend:[['slam'],['charge']] } };
// everybody fights in his own way. light: the series on the punch button; k: the kick after 0-1, 2 and 3 punches; heavy, run: charged and running blows
export const STYLE={
  king:   { n:'Царский бокс',      light:['jab','cross','back','upper'],    k:['kick','knee','round'],  heavy:'mega',   run:'charge' },
  riad:   { n:'Скользкие шлепки',  light:['slapR','slapL','slapR','headb'], k:['lowk','sweep','palms'], heavy:'palms',  run:'charge' },
  voin:   { n:'Сумо',              light:['palms','slapL','belly','hammer'],k:['kick','belly','hammer'],heavy:'hammer', run:'belly' },
  rayon:  { n:'Уличный',           light:['jab','elbow','bodyR','headb'],   k:['lowk','knee','kick'],   heavy:'mega',   run:'knee' },
  yanig:  { n:'Быстрые ноги',      light:['jab','kickL','spink','round'],   k:['lowk','kickL','sweep'], heavy:'spink',  run:'airk' },
  anime:  { n:'Школа дракона',     light:['jab','cross','spink','dragon'],  k:['kickL','axe','round'],  heavy:'dragon', run:'airk' },
  boldi:  { n:'Железный зал',      light:['hook','hookL','bodyR','upper'],  k:['knee','headb','hammer'],heavy:'mega',   run:'charge' },
  slender:{ n:'Длинные руки',      light:['longj','claw','longj','longk'],  k:['longk','sweep','longk'],heavy:'longk',  run:'charge' },
  jet:    { n:'С разбега',         light:['jab','cross','elbow','spink'],   k:['kickL','knee','sweep'], heavy:'mega',   run:'knee' },
  eger:   { n:'Охотничий',         light:['hook','bodyR','back','hammer'],  k:['kick','axe','round'],   heavy:'hammer', run:'charge' },
  // the enemies, by clothes
  leather:{ light:['jab','elbow','headb'],  k:['lowk','kick','round'], heavy:'mega',  run:'charge' },
  bandit: { light:['jab','cross','bodyR','elbow'], k:['kick','knee','sweep'], heavy:'mega', run:'charge' },
  robot:  { light:['longj','hookL','hammer'], k:['kick','kick','round'], heavy:'hammer', run:'charge' },
};
export const WEAPONS = {
  baseball_bat:             { name:'Бита',              dmg:15, len:.95, scale:1.0,  kb:1.15, spd:1.0 },
  crowbar_01:               { name:'Лом',               dmg:17, len:.85, scale:1.45, kb:1.0,  spd:1.05 },
  sledgehammer_01:          { name:'Кувалда',           dmg:26, len:1.0, scale:.95,  kb:1.6,  spd:.72 },
  wooden_axe:               { name:'Топор',             dmg:21, len:.85, scale:1.3,  kb:1.15, spd:.88 },
  SchoolChair_01:           { name:'Школьный стул',     dmg:20, len:.95, scale:.85,  kb:1.5,  spd:.8 },
  plastic_monobloc_chair_01:{ name:'Пластиковый стул',  dmg:14, len:.95, scale:.9,   kb:1.3,  spd:.95 },
  WetFloorSign_01:          { name:'«Мокрый пол»',      dmg:13, len:.85, scale:1.25, kb:1.3,  spd:1.05 },
  plunger:                  { name:'Вантуз',            dmg:11, len:.8,  scale:1.7,  kb:1.1,  spd:1.25 },
  garden_gnome:             { name:'Садовый гном',      dmg:19, len:.75, scale:1.15, kb:1.35, spd:.9 },
  croissant:                { name:'Круассан',          dmg:14, len:1.0, scale:5.0,  kb:1.5,  spd:1.1 },
  rubber_duck_toy:          { name:'Гигантская уточка', dmg:16, len:.9,  scale:2.9,  kb:2.0,  spd:.95 },
  xmas:                     { name:'Ёлка',              dmg:18, len:1.25,scale:1.0,  kb:1.7,  spd:.85 },
  pistol:  { name:'Пистолет', gun:true, dmg:14, rate:.24, mag:12, ammo:48, reload:1.15, spread:.012, kb:.7,  pellets:1, rk:.016, rv:1.0, mz:.3, want:6.5, t:'Точный и быстрый' },
  smg:     { name:'Автомат',  gun:true, dmg:7,  rate:.085,mag:36, ammo:108, reload:1.6, spread:.045, kb:.35, pellets:1, auto:true, rk:.007, rv:.55, mz:.7, want:6.5 },
  shotgun: { name:'Дробовик', gun:true, dmg:9,  rate:.8,  mag:6,  ammo:24, reload:2.4, one:.42, bolt:1, spread:.11,  kb:.9,  pellets:7, rk:.050, rv:1.6, mz:.8, want:3.5 },
  revolver:{ name:'Револьвер',gun:true, dmg:33, rate:.46, mag:6,  ammo:24, reload:1.9, spread:.007, kb:1.7, pellets:1, rk:.055, rv:2.1, mz:.42, want:7 },
  sniper:  { name:'Снайперка',gun:true, dmg:74, rate:1.35,mag:5,  ammo:15, reload:2.1, bolt:1, spread:.075, kb:2.4, pellets:1, pierce:3, scope:1, rk:.075, rv:1.9, mz:1.08, want:14, slow:.86 },
  mg:      { name:'Пулемёт',  gun:true, dmg:8,  rate:.072,mag:90, ammo:180,reload:3.1, spread:.060, kb:.42, pellets:1, auto:true, rk:.0085,rv:.75, mz:.85, want:8, slow:.70 },
  grenade: { name:'Гранаты',  nade:true, mag:3, dmg:11, len:.34, scale:1, kb:1.0, spd:1.2 },
};
