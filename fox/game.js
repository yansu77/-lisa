'use strict';
const {canvas,context:g}=kontra.init('game');
const W=1152,H=720,cream='#fff4d8',dark='#0b3236',yellow='#ffcf58',mint='#87fbd5';
const {sin,cos,PI,abs,hypot,min,max}=Math;
const random=(a,b)=>a+Math.random()*(b-a);
const levels=[
 {name:'Тёплый луг',goal:6,speed:138,period:1.04},
 {name:'Мшистый бор',goal:8,speed:169,period:.87},
 {name:'Долина ветра',goal:10,speed:195,period:.73}
];
let screen='home',stage=0,player,items=[],bits=[],buttons=[],total=0,caught=0,
 life=3,time=0,remaining=0,next=0,serial=0,muted=false,audio,target=null;
const keys=new Set();
function unlock(){
 if(!audio&&window.AudioContext)audio=new AudioContext();
 if(audio?.state==='suspended')audio.resume();
}
function note(hz,len=.2,delay=0){
 if(!audio||muted)return;
 const o=audio.createOscillator(),v=audio.createGain(),now=audio.currentTime+delay;
 o.frequency.value=hz;o.type='triangle';o.connect(v);v.connect(audio.destination);
 v.gain.setValueAtTime(.001,now);v.gain.exponentialRampToValueAtTime(.14,now+.015);
 v.gain.exponentialRampToValueAtTime(.001,now+len);o.start(now);o.stop(now+len);
}
function stopInput(){keys.clear();target=null}
function start(i){
 stage=i;screen='run';stopInput();caught=0;life=3;remaining=35;next=.2;serial=0;
 total=levels.slice(0,i).reduce((sum,l)=>sum+l.goal,0);
 items=[];bits=[];player={x:576,dir:1,moving:false,immune:0,reload:0,spin:0};
 note(440);note(659,.3,.1);
}
function action(){
 if(screen==='home'||screen==='win')start(0);
 else if(screen==='clear')start(stage+1);
 else if(screen==='lost')start(stage);
 else if(screen==='pause')pause();
 else sweep();
}
function pause(){
 stopInput();
 if(screen==='run')screen='pause';else if(screen==='pause')screen='run';
}
function toggle(){muted=!muted;if(!muted)note(600)}
// Взмах воздействует только на светлячков. Захваченные летят за лисой.
function sweep(){
 if(screen!=='run'||player.reload>0)return;
 player.reload=4;player.spin=.55;note(370);note(740,.35,.1);
 for(const a of items)if(!a.spike&&hypot(player.x-a.x,548-a.y)<=265)a.pulled=true;
}
function spawn(){
 const l=levels[stage];
 serial++;
 const spike=serial%3===0||(stage===2&&serial%6===5);
 const x=random(110,1042);
 items.push({x,base:x,y:52,phase:random(0,6),spike,speed:l.speed*random(.91,1.1),pulled:false});
}
function finish(result){
 screen=result;stopInput();
 (result==='lost'?[294,220,147]:[523,659,784,1047]).forEach((n,i)=>note(n,.36,i*.11));
}
function update(dt){
 if(screen==='pause')return;
 time+=dt;
 if(screen!=='run')return;
 const p=player,l=levels[stage];
 remaining=max(0,remaining-dt);
 if(!remaining){finish('lost');return}
 for(const name of ['immune','reload','spin'])p[name]=max(0,p[name]-dt);
 const d=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
 const dx=target===null?d*420*dt:max(-420*dt,min(420*dt,target-p.x));
 p.x=max(54,min(1098,p.x+dx));p.moving=abs(dx)>.01;
 if(p.moving)p.dir=Math.sign(dx);
 next-=dt;if(next<=0){spawn();next=l.period}
 for(const b of bits){b.x+=b.vx*dt;b.y+=b.vy*dt;b.vy+=380*dt;b.life-=dt}
 bits=bits.filter(b=>b.life>0);
 for(const a of items){
  if(a.pulled){
   const f=min(1,dt*850/max(1,hypot(p.x-a.x,548-a.y)));
   a.x+=(p.x-a.x)*f;a.y+=(548-a.y)*f;
  }else{
   a.y+=a.speed*dt;a.x=a.base+(22+stage*16)*sin(time*2+a.phase);
  }
  // Небольшой запас вокруг тела для сбора. Хвост безопасен.
  if(abs(p.x-a.x)<(a.spike?44:62)&&a.y>506&&a.y<596){
   a.done=true;
   if(a.spike&&p.immune)continue;
   if(a.spike){life--;p.immune=1.35;note(130,.4)}
   else{caught++;total++;note(660+30*caught);note(988,.18,.09)}
   for(let j=0;j<16;j++)bits.push({x:a.x,y:a.y,vx:random(-160,160),vy:random(-230,10),life:random(.28,.65),col:a.spike?'#ff6867':yellow});
   if(!life){finish('lost');return}
   if(caught>=l.goal){finish(stage===levels.length-1?'win':'clear');return}
  }
 }
 items=items.filter(a=>!a.done&&a.y<610);
}
// Векторная графика и заранее отрисованный дальний план.
function box(x,y,w,h,col,r=0){g.fillStyle=col;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
function oval(x,y,w,h,col,angle=0){g.fillStyle=col;g.beginPath();g.ellipse(x,y,w,h,angle,0,PI*2);g.fill()}
function poly(col,...v){g.fillStyle=col;g.beginPath();for(let i=0;i<v.length;i+=2)g.lineTo(v[i],v[i+1]);g.fill()}
function halo(x,y,r,col){
 const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,col);grad.addColorStop(1,'transparent');oval(x,y,r,r,grad);
}
function text(s,x,y,size,color=cream,align='center',weight=700){
 g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';g.font=weight+' '+size+'px Arial,sans-serif';g.fillText(s,x,y);
}
function tree(x,y,h,col){
 box(x-h*.023,y-h,h*.046,h,col);
 for(let i=0;i<6;i++){
  const w=h*(.085+i*.026),top=y-h+h*i*.115;
  poly(col,x,top,x+w,top+h*.29,x,top+h*.23,x-w,top+h*.29);
 }
}
const forest=document.createElement('canvas');forest.width=W;forest.height=H;
function paintForest(){
 const grad=g.createLinearGradient(0,0,0,565);
 ['#327f87','#96c7aa','#ffe0a2','#f8a56c'].forEach((col,i)=>grad.addColorStop(i/3,col));
 box(0,0,W,H,grad);halo(850,220,280,'#fff2ad');oval(850,220,85,85,'#fff7cb');
 for(let i=0;i<32;i++)box(random(0,W),random(90,360),random(40,290),random(2,9),'#fffae342',6);
 for(let j=0;j<4;j++){
  const col=['#81a597','#508c84','#246764','#10484b'][j];
  for(let x=-15;x<1190;x+=5){
   const y=341+j*79+sin(x*.006+j*2)*52+sin(x*.014)*17;
   box(x,y,7,720-y,col);
   if(Math.random()<.14)tree(x,y+15,random(27,98)+j*22,col);
  }
 }
 for(const x of [30,1100,1135,-10]){
  tree(x,637,random(545,815),'#0a3a40');
 }
 for(let i=0;i<100;i++){
  const x=random(0,W),y=615-abs(x-576)*.125;
  oval(x,y,random(20,66),random(17,45),['#165850','#20735b','#348558'][i%3]);
 }
 box(0,596,W,124,'#0b3836');box(0,595,W,14,'#72af55');box(0,608,W,8,'#2b7650');
 for(let i=0;i<440;i++){
  const x=random(0,W),y=random(595,607);
  poly(i%2?'#81bd52':'#aac85a',x,y,x+random(-9,9),y-random(4,22),x+5,y);
 }
 for(let i=0;i<58;i++){
  const x=random(0,W),y=random(577,602);
  oval(x,y,4,3,i%2?'#ffb554':'#ffe995');
 }
 forest.getContext('2d').drawImage(canvas,0,0);
}
paintForest();
function fox(x,y,scale,dir,run,spin){
 g.save();g.translate(x,y);g.scale(scale*dir,scale);
 const fur='#ef6927',light='#ff8933',tip='#fff0ce',black='#38242a',bounce=run?abs(sin(time*13))*6:sin(time*3)*1.5;
 oval(0,0,56,6,'#092c3455');g.translate(0,-bounce);
 g.save();g.translate(-20,-23);g.rotate(-.07+sin(time*4)*.13+spin*2*PI/.55);
 g.fillStyle=fur;g.beginPath();g.moveTo(6,1);g.bezierCurveTo(-40,17,-67,-1,-74,-52);g.bezierCurveTo(-43,-31,-22,-55,6,1);g.fill();
 g.fillStyle=tip;g.beginPath();g.moveTo(-74,-52);g.quadraticCurveTo(-61,-42,-42,-40);g.lineTo(-49,-35);g.lineTo(-37,-31);g.lineTo(-51,-25);g.lineTo(-43,-17);g.lineTo(-61,-15);g.quadraticCurveTo(-70,-30,-74,-52);g.fill();g.restore();
 for(let i=0;i<4;i++){const a=(i<2?-20:17)+(i%2?7:-5)+(run?sin(time*13+i*3)*11:0);box(a,-26,11,26,black,5)}
 oval(0,-30,37,21,fur);oval(16,-29,18,18,tip);
 box(-4,-49,39,11,'#068078',5);poly('#0bb49c',1,-49,-32,-53,-22,-46,-31,-41,6,-40);
 g.translate(17,-61);
 for(const s of [-1,1]){
  poly(black,s*30,-40,s*32,-1,s*5,-17);
  poly(fur,s*29,-32,s*31,-1,s*5,-16);
  poly('#853934',s*26,-24,s*26,-8,s*13,-14);
 }
 oval(0,0,32,25,light);
 poly(light,-31,-8,-39,6,-24,14,0,25,25,14,39,6,30,-8);
 for(const s of [-1,1]){
  oval(s*15,12,19,10,tip,-s*.37);
  oval(s*13+3,-2,3.8,5.5,black);oval(s*13+4,-4,1.3,1.4,'white');
 }
 oval(4,10,6,4.4,black);g.restore();
}
function bug(x,y,s=1){
 g.save();g.translate(x,y);g.scale(s,s);
 halo(0,0,54,'#ffec55ee');
 for(const d of [-1,1])oval(d*13,-11,11,6,'#fffce6',d*(-.6+sin(time*24)*.29));
 oval(0,2,13,16,'#805222');oval(0,4,11,13,'#ffcd1b');oval(0,6,7,8,'#fffcb2');
 oval(0,-8,8,7,'#573521');g.restore();
}
function thorn(x,y,s=1){
 g.save();g.translate(x,y);g.scale(s,s);g.rotate(time*1.6);
 for(let i=0;i<9;i++){g.rotate(PI*2/9);poly('#5a223c',-9,-10,0,-29,9,-10)}
 oval(0,0,18,18,'#571e3c');oval(0,0,14,14,'#ef4562');oval(-3,-4,7,6,'#ff8b79');g.restore();
}
function button(x,y,w,h,title,fn,bright=false){
 buttons.push({x,y,w,h,fn});
 box(x,y+4,w,h,'#052629',16);box(x,y,w,h,bright?yellow:'#23605b',16);
 text(title,x+w/2,y+h/2+1,bright?23:19,bright?dark:cream);
}
function soundButton(){button(985,26,135,44,muted?'Без звука':'Звук вкл',toggle)}
function render(){
 buttons=[];g.drawImage(forest,0,0);
 if(screen!=='home')box(0,0,W,595,['#0000','#09444c38','#312a585c'][stage]);
 for(let i=0;i<38;i++)oval((i*137+time*11)%W,120+(i*79)%447+sin(i+time)*8,2,2,'#ffffceaa');
 if(screen==='home'){
  box(46,45,608,626,'#082e32f5',32);
  text('ЛЕСНАЯ АРКАДА    /    3 ПОЛЯНЫ',94,104,18,mint,'left');
  text('Лисичка',89,188,85,cream,'left',900);text('и искры леса',90,267,72,yellow,'left',900);
  text('Собери светлячков до темноты!',94,347,27,cream,'left');
  bug(115,410);text('Лови светлячков взмахом хвоста',156,410,23,cream,'left',400);
  thorn(115,471,.86);text('Уворачивайся от колючек',156,471,23,cream,'left',400);
  button(94,525,251,65,'В лес   →',action,true);
  text('Enter — начать',370,557,20,mint,'left');
  text('←  →   Бег       •       Пробел   Взмах хвоста',94,626,20,cream,'left');
  fox(901,595,2.85,-1,false,0);bug(754,300,1.35);bug(1010,262);bug(710,437,.85);soundButton();return;
 }
 const p=player,l=levels[stage];
 for(const a of items)if(!a.done)(a.spike?thorn:bug)(a.x,a.y);
 if(p.spin){
  g.strokeStyle=mint;g.globalAlpha=p.spin/.55;g.lineWidth=6;
  g.beginPath();g.arc(p.x,548,265*(1-p.spin/.55),0,2*PI);g.stroke();g.globalAlpha=1;
 }
 if(p.immune&&sin(time*28)>0)g.globalAlpha=.48;
 fox(p.x,595,1,p.dir,p.moving,p.spin);g.globalAlpha=1;
 for(const b of bits)oval(b.x,b.y,4,4,b.col);
 box(16,10,1120,76,'#082e32f5',21);
 text('0'+(stage+1)+'   '+l.name,40,49,22,cream,'left');
 bug(332,48,.85);text(caught+' / '+l.goal,366,49,24,yellow,'left');
 text(Math.ceil(remaining)+' сек',548,49,24,remaining<7?'#ff8b79':cream);
 for(let i=0;i<3;i++)text('♥',660+i*40,50,33,i<life?'#ff7272':'#42706a');
 button(844,26,129,44,'Пауза',pause);soundButton();
 text('←  →    или    A D',44,661,23,cream,'left');
 text('Беги к месту касания',44,689,17,mint,'left',400);
 text('Пробел или кнопка справа',541,669,20,cream);
 button(775,636,335,59,p.reload?'Взмах через '+Math.ceil(p.reload)+' с':'Взмах хвоста',sweep,!p.reload);
 box(795,688,295*(1-p.reload/4),4,mint,2);
 if(screen==='run')return;
 buttons=[];box(0,0,W,H,'#031e267a');box(236,135,680,454,'#082e32fb',32);
 const [title,sub,btn]={
  pause:['Пауза','Продолжай с того же места','Продолжить'],
  win:['Лес светится!','Все 24 светлячка спасены','Играть снова'],
  clear:['Поляна сияет!','Впереди — '+levels[stage+1]?.name,'Дальше  →'],
  lost:[life?'Время вышло':'Колючки задели лису','Попробуй ещё раз на этой поляне','Повторить']
 }[screen];
 text('ПОЛЯНА  '+(stage+1)+' / 3     •     СВЕТЛЯЧКИ  '+caught+' / '+l.goal,576,195,19,mint);
 text(title,576,268,49,yellow);text(sub,576,333,25);
 text('Всего собрано  '+total+' / 24',576,381,20,mint);
 button(420,420,312,59,btn,action,true);
 button(452,502,248,47,'В главное меню',()=>{screen='home';stopInput()});
}
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 const k=e.code;
 if(['Space','ArrowLeft','ArrowRight'].includes(k))e.preventDefault();
 if(e.repeat)return;
 unlock();
 if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(k)){target=null;keys.add(k)}
 if(k==='KeyP'||k==='Escape')pause();
 if(k==='KeyM')toggle();
 if(k==='Enter'&&screen!=='run')action();
 if(k==='Space')sweep();
 if(k==='KeyR'&&['run','pause','lost'].includes(screen))start(stage);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function point(e){
 const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)*W/b.width,(e.clientY-b.top)*H/b.height];
}
let drag=null;
canvas.addEventListener('pointerdown',e=>{
 unlock();const [x,y]=point(e);
 const b=buttons.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
 if(b){b.fn();render();return}
 if(screen==='run'){target=x;drag=e.pointerId;canvas.setPointerCapture(drag)}
});
canvas.addEventListener('pointermove',e=>{if(screen==='run'&&drag===e.pointerId)target=point(e)[0]});
canvas.addEventListener('lostpointercapture',e=>{if(drag===e.pointerId)drag=null});
window.addEventListener('blur',()=>{stopInput();if(screen==='run'){pause();render()}});
kontra.GameLoop({update,render}).start();
