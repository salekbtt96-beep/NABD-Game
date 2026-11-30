(()=> {
const $=id=>document.getElementById(id), screens=["home","levels","game","result","settings","melodies"];
const show=id=>screens.forEach(s=>$(s).classList.toggle("hidden",s!==id));
const canvas=$("arena"),ctx=canvas.getContext("2d");
const levelDefs=[
["الأساسيات",75,"regular"],["نبض متواصل",80,"regular"],["إيقاع ثابت",85,"regular"],
["مساحات صامتة",90,"rests"],["بين النبضات",95,"rests"],["تنفّس الإيقاع",100,"rests"],
["إيقاع متقطع 1",105,"sync"],["إيقاع متقطع 2",110,"sync"],["تحدي التقطيع",115,"sync"],
["تسارع 1",90,"accelerate"],["تسارع 2",100,"accelerate"],["تسارع 3",110,"accelerate"],
["مزيج الإيقاعات 1",115,"mixed"],["مزيج الإيقاعات 2",125,"mixed"],["نبض النهائي",135,"mixed"]
];
let unlocked=+(localStorage.nabdUnlocked||1),level=1,score=0,hits=0,misses=0,combo=1,best=1,beats=[],particles=[],notes=[],running=false,paused=false,raf=0,startAt=0,pauseAt=0,muted=false,audio=null,currentStyle=localStorage.nabdStyle||"oriental",dailyMode=false;
const patterns={regular:[1,1,1,1,1,1,1,1],rests:[1,0,1,1,0,1,1,0],sync:[1,0,1,0,1,1,0,1],accelerate:[1,1,1,1,1,1,1,1],mixed:[1,0,1,1,0,1,1,1]};
function resize(){let r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.floor(r.width*d));canvas.height=Math.max(1,Math.floor(r.height*d));ctx.setTransform(d,0,0,d,0,0)}
addEventListener("resize",resize);
const scales={
 oriental:{name:"شرقي",notes:[220,246.94,261.63,293.66,329.63,349.23,392,440],wave:"triangle"},
 calm:{name:"هادئ",notes:[220,261.63,293.66,329.63,392,440,523.25,587.33],wave:"sine"},
 electronic:{name:"إلكتروني",notes:[110,138.59,164.81,196,220,261.63,329.63,392],wave:"sawtooth"}
};
function tone(freq=440,dur=.15,type=null){
 if(muted)return;
 try{
  audio||=new(window.AudioContext||window.webkitAudioContext)();
  if(audio.state==="suspended")audio.resume();
  const now=audio.currentTime,o=audio.createOscillator(),g=audio.createGain(),filter=audio.createBiquadFilter();
  o.type=type||scales[currentStyle].wave;o.frequency.setValueAtTime(freq,now);
  filter.type="lowpass";filter.frequency.setValueAtTime(currentStyle==="electronic"?2400:1800,now);
  g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(.13,now+.018);
  g.gain.setValueAtTime(.075,now+Math.min(.09,dur*.55));g.gain.exponentialRampToValueAtTime(.0001,now+dur);
  o.connect(filter);filter.connect(g);g.connect(audio.destination);o.start(now);o.stop(now+dur+.03);
 }catch(e){}
}
function scaleFrequency(index){const a=scales[currentStyle].notes;return a[((index%a.length)+a.length)%a.length];}
function playCountIn(bpm){if(muted)return;const interval=60000/bpm;[0,1,2,3].forEach(i=>setTimeout(()=>tone(i===0?523.25:392,.07,"sine"),i*interval));}
function dailyLevel(){const d=new Date(),seed=d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();return (seed%15)+1;}
function renderStyleOptions(){
 const styles=[["oriental","شرقي","ذهبي • نغمات دافئة"],["calm","هادئ","ناعم • موجات جيبية"],["electronic","إلكتروني","نيون • صوت إلكتروني"]];
 const holder=$("styleOptions");if(!holder)return;holder.innerHTML="";
 styles.forEach(([id,name,desc])=>{const b=document.createElement("button");b.className="style-option"+(currentStyle===id?" selected":"");b.innerHTML=`<b>${name}</b><small>${desc}</small>`;b.onclick=()=>{currentStyle=id;localStorage.nabdStyle=id;renderStyleOptions();tone(scaleFrequency(3),.2)};holder.appendChild(b)});
}
function renderLevels(){let grid=$("levelGrid");grid.innerHTML="";levelDefs.forEach((d,i)=>{let n=i+1,btn=document.createElement("button");btn.className="level "+(n<=unlocked?"":"locked")+(n===level?" current":"");btn.innerHTML=`<strong>${String(n).padStart(2,"0")}</strong><small>${n<=unlocked?d[0]:"مقفلة 🔒"}</small>`;btn.disabled=n>unlocked;btn.onclick=()=>start(n);grid.appendChild(btn)})}
function setLevel(n){level=n;let d=levelDefs[n-1];$("headerLevel").textContent="المستوى "+String(n).padStart(2,"0");$("levelName").textContent=d[0]+" • "+d[1]+" BPM"}
function start(n=level){setLevel(n);let d=levelDefs[level-1];score=hits=misses=0;combo=best=1;notes=[];particles=[];paused=false;running=true;let baseBeat=60000/d[1];beats=[];let seq=patterns[d[2]],t=0;for(let i=0;i<seq.length;i++){t+=baseBeat*(d[2]==="accelerate"&&i>3?.82:1);if(seq[i])beats.push({time:t,angle:[-Math.PI/2,0,Math.PI/2,Math.PI][i%4],done:false,judged:false,index:i})} $("score").textContent="0";$("combo").textContent="×1";$("misses").textContent="0/3";$("gameStatus").textContent="استعد للإيقاع";$("pauseBtn").textContent="إيقاف Ⅱ";show("game");resize();startAt=performance.now()+950;cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);tone(330,.12)}
function feedback(s){let e=$("feedback");e.textContent=s;e.classList.remove("show");void e.offsetWidth;e.classList.add("show")}
function update(){let total=hits+misses;$("accuracy")?.textContent}
function miss(){misses++;combo=1;$("misses").textContent=misses+"/3";$("combo").textContent="×1";feedback("فاتتك الضربة");tone(125,.1,"sawtooth");if(misses>=3)finish(true)}
function burst(color){let w=canvas.clientWidth,h=canvas.clientHeight;for(let i=0;i<13;i++){let a=i*Math.PI*2/13;particles.push({x:w/2+Math.cos(a)*29,y:h/2+Math.sin(a)*29,dx:Math.cos(a)*23,dy:Math.sin(a)*23,t:performance.now(),color})}}
function loop(now){if(!running||paused)return;let w=canvas.clientWidth,h=canvas.clientHeight,elapsed=now-startAt;if(canvas.width!==Math.floor(w*Math.min(devicePixelRatio||1,2)))resize();ctx.clearRect(0,0,w,h);let cx=w/2,cy=h/2,r=Math.min(w,h)*.31;
let bg=ctx.createRadialGradient(cx,cy,4,cx,cy,r*1.8);bg.addColorStop(0,"rgba(22,100,170,.15)");bg.addColorStop(1,"rgba(4,8,20,0)");ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
ctx.beginPath();ctx.arc(cx,cy,30,0,Math.PI*2);ctx.strokeStyle="#35e6ff";ctx.lineWidth=2;ctx.shadowBlur=20;ctx.shadowColor="#35e6ff";ctx.stroke();ctx.shadowBlur=0;
let bpm=levelDefs[level-1][1],phase=(Math.max(0,elapsed)%(60000/bpm))/(60000/bpm),rad=12+Math.sin(phase*Math.PI*2)*3;let g=ctx.createRadialGradient(cx-4,cy-5,1,cx,cy,rad+5);g.addColorStop(0,"#fff");g.addColorStop(.4,"#65efff");g.addColorStop(1,"#3974ff");ctx.beginPath();ctx.arc(cx,cy,rad,0,Math.PI*2);ctx.fillStyle=g;ctx.shadowBlur=25;ctx.shadowColor="#35e6ff";ctx.fill();ctx.shadowBlur=0;
beats.forEach(b=>{let p=(elapsed-(b.time-1050))/1050;if(!b.done&&!b.judged&&elapsed>b.time+125){b.judged=true;miss()}if(!b.done&&p>0&&p<1){let rr=r*(1-p),x=cx+Math.cos(b.angle)*rr,y=cy+Math.sin(b.angle)*rr;ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fillStyle="#ffc86b";ctx.shadowBlur=18;ctx.shadowColor="#ffc86b";ctx.fill();ctx.shadowBlur=0;ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.strokeStyle="#ffc86b55";ctx.stroke()}});
particles=particles.filter(p=>now-p.t<450);particles.forEach(p=>{let a=1-(now-p.t)/450;ctx.globalAlpha=a;ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x+p.dx*(now-p.t)/100,p.y+p.dy*(now-p.t)/100,3*a,0,Math.PI*2);ctx.fill()});ctx.globalAlpha=1;
if(elapsed>Math.max(...beats.map(b=>b.time))+1250){finish(false);return}raf=requestAnimationFrame(loop)}
function hit(){if(!running||paused)return;let elapsed=performance.now()-startAt,candidate=null,delta=Infinity;beats.forEach(b=>{if(!b.done&&!b.judged){let d=Math.abs(elapsed-b.time);if(d<delta){delta=d;candidate=b}}});if(!candidate||delta>125){feedback("حاول مجدداً");return}candidate.done=candidate.judged=true;hits++;combo=Math.min(4,combo+1);best=Math.max(best,combo);let perfect=delta<=48;let freq=scaleFrequency(candidate.index+(level%3));notes.push({freq,duration:.22,delay:candidate.time,style:currentStyle});score+=(perfect?100:50)*combo;$("score").textContent=score;$("combo").textContent="×"+combo;feedback(perfect?"ممتاز!":"جيد!");burst(perfect?"#ffc86b":"#35e6ff");tone(freq,.22);$("misses").textContent=misses+"/3"}
function finish(early){if(!running)return;running=false;cancelAnimationFrame(raf);let acc=Math.round(hits/Math.max(1,hits+misses)*100),stars=early?0:(acc>=95&&misses===0?3:acc>=80?2:1);$("resultTitle").textContent=early?"حاول مرة أخرى":"أحسنت!";$("finalScore").textContent=score;$("finalAccuracy").textContent=acc+"%";$("finalCombo").textContent="×"+best;$("finalNotes").textContent=hits;$("stars").textContent="★".repeat(stars)+"☆".repeat(3-stars);if(!early&&stars>0&&level<15)unlocked=Math.max(unlocked,level+1);localStorage.nabdUnlocked=unlocked;renderLevels();$("nextBtn").style.display=level<15&&!early?"inline-block":"none";show("result")}
function playMelody(items){
 if(!items.length){feedback("لا توجد نغمات محفوظة");return}
 const first=items[0].delay||0;
 items.forEach(n=>setTimeout(()=>{const old=currentStyle;if(n.style&&scales[n.style])currentStyle=n.style;tone(n.freq,n.duration||.2);currentStyle=old;},Math.max(0,(n.delay||0)-first)));
}
function saveMelody(){if(!notes.length){feedback("لم تُعزف نغمات بعد");return}let all=JSON.parse(localStorage.nabdMelodies||"[]");all.unshift({name:"لحن المرحلة "+level,date:new Date().toLocaleDateString("ar"),notes,score});localStorage.nabdMelodies=JSON.stringify(all.slice(0,30));feedback("تم حفظ اللحن")}
function renderMelodies(){let list=$("melodyList"),all=JSON.parse(localStorage.nabdMelodies||"[]");list.innerHTML=all.length?"":"<p class='small-note'>لم تحفظ أي لحن بعد. أكمل مرحلة واحفظ لحنك.</p>";all.forEach((m,i)=>{let row=document.createElement("div");row.className="melody-item";let info=document.createElement("div");info.innerHTML=`<b>${m.name}</b><small>${m.date} • ${m.notes.length} نغمات • ${m.score} نقطة</small>`;let btn=document.createElement("button");btn.textContent="تشغيل ♫";btn.onclick=()=>playMelody(m.notes);row.append(info,btn);list.append(row)})}
$("playBtn").onclick=()=>{dailyMode=false;start(1)};
if($("dailyBtn"))$("dailyBtn").onclick=()=>{dailyMode=true;start(dailyLevel());feedback("تحدي اليوم")};
if($("settingsBtn"))$("settingsBtn").onclick=()=>{renderStyleOptions();show("settings")};
$("levelsBtn").onclick=()=>{renderLevels();show("levels")};$("melodiesBtn").onclick=()=>{renderMelodies();show("melodies")};document.querySelectorAll("[data-back]").forEach(b=>b.onclick=()=>show(b.dataset.back));
$("pauseBtn").onclick=()=>{if(!running)return;paused=!paused;if(paused){pauseAt=performance.now();cancelAnimationFrame(raf);$("pauseBtn").textContent="متابعة ▶";$("gameStatus").textContent="متوقفة"}else{startAt+=performance.now()-pauseAt;$("pauseBtn").textContent="إيقاف Ⅱ";$("gameStatus").textContent="حافظ على الإيقاع";raf=requestAnimationFrame(loop)}};
$("retryBtn").onclick=()=>start(level);$("homeBtn").onclick=()=>{running=false;show("home")};$("nextBtn").onclick=()=>start(Math.min(15,level+1));$("replayMelody").onclick=()=>playMelody(notes);$("saveMelody").onclick=saveMelody;$("soundBtn").onclick=()=>{muted=!muted;$("soundBtn").textContent=muted?"×":"♫"};
$("game").addEventListener("pointerdown",e=>{if(e.target.id!=="pauseBtn")hit()});addEventListener("keydown",e=>{if(e.code==="Space"&&!e.repeat){e.preventDefault();if(! $("game").classList.contains("hidden"))hit();else if(!$("home").classList.contains("hidden"))start(1)}});
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
renderLevels();
})();