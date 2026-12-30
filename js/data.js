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
];
// average skin and hair colours of the photos: hands, ears, neck and the back of the head match the face
export const HEADS={riad:['#9b7360','#2e2824'],voin:['#b2846b','#33241a'],rayon:['#d29b85','#1d1a1b'],yanig:['#cca999','#5f4c3a'],anime:['#dca68f','#15110f'],boldi:['#a87c66','#2a211d'],king:['#a87a63','#17161b'],slender:['#c8988c','#1d1512']};
export const ABILITIES = {
  fartjump:{ name:'Пердёж-прыжок',   cd:7,  color:'#8fd14a', text:'Взлетаешь на зелёном облаке. При приземлении волна валит всех рядом с ног.' },
  slime:   { name:'Токсичный плевок', cd:5,  color:'#7be03a', text:'Плюёшь слаймом. Попадание бьёт, а липкая лужа замедляет всех, кто в неё наступит.' },
  stink:   { name:'Вонючая волна',   cd:7,  color:'#a8c94b', text:'Короткая волна перед собой: сильно замедляет врагов на 4 секунды.' },
  ram:     { name:'Призыв барана',   cd:9,  color:'#f2e6cf', text:'Баран таранит случайного врага и отправляет его в нокаут на 3,6 секунды. Пока он в нокауте, бить его нельзя.' },
  ghost:   { name:'Невидимость',     cd:13, color:'#57d6ff', text:'5 секунд тебя не видно и не достать. Проходишь сквозь всех, но сам бить не можешь.' },
  dash:    { name:'Аниме-рывок',     cd:6,  color:'#6fb7ff', text:'Молниеносный рывок сквозь толпу. Удары прилетают всем на пути мгновением позже.' },
  flash:   { name:'Блик лысиной',    cd:10, color:'#fff2b0', text:'Ослепительная вспышка. Все враги вокруг оглушены на 2,5 секунды.' },
  fringe:  { name:'Удар чёлкой',     cd:6,  color:'#c9a27a', text:'Чёлка вытягивается на 7 метров, хлещет всех на линии и притягивает их к тебе.' },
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
  { id:'jungle', name:'Юрские джунгли',   foe:'Динозавры',        enemy:'dino',   weapons:['smg','shotgun','pistol','sledgehammer_01'],                                       start:'smg',          sky:'jungle' },
  { id:'neon',   name:'Неоновый квартал', foe:'Роботы',           enemy:'robot',  weapons:['pistol','smg','crowbar_01','WetFloorSign_01'],                                    start:'pistol',       sky:'neon' },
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
  pistol:  { name:'Пистолет', gun:true, dmg:14, rate:.24, mag:12, reload:1.0, spread:.012, kb:.7,  pellets:1 },
  smg:     { name:'Автомат',  gun:true, dmg:7,  rate:.085,mag:36, reload:1.5, spread:.045, kb:.35, pellets:1, auto:true },
  shotgun: { name:'Дробовик', gun:true, dmg:9,  rate:.8,  mag:6,  reload:1.7, spread:.11,  kb:.9,  pellets:7 },
};
