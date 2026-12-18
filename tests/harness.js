// harness.js: loads the real js/*.js files (in index.html order) into a fake browser, for the tests.
const fs=require('fs'),vm=require('vm');
const path=require('path');
const ROOT=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const SCRIPTS=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);
const sources=SCRIPTS.map(f=>[f,fs.readFileSync(path.join(ROOT,f),'utf8')]);
// classes the page markup starts with (a fake DOM doesn't read HTML, so we do): { id: [classes] }
const START_CLASSES={};
for(const m of html.matchAll(/<[^>]+>/g)){const id=m[0].match(/\bid="([^"]+)"/),cl=m[0].match(/\bclass="([^"]+)"/);if(id&&cl)START_CLASSES[id[1]]=cl[1].split(/\s+/);}
const startHidden=(e,id)=>{(START_CLASSES[id]||[]).forEach(c=>e._c.add(c));return e};
function run({seen=true,preset={},bundled=false}={}){
 const mk=(tag='div')=>{const e={tagName:tag.toUpperCase(),children:[],className:'',textContent:'',dataset:{},L:{},_c:new Set(),style:{setProperty(k,v){this[k]=v}},value:'',offsetWidth:1,
  get firstChild(){return this.children[0]||null},
  appendChild(c){this.children.push(c);return c},removeChild(c){this.children.splice(this.children.indexOf(c),1)},
  addEventListener(t,f){e.L[t]=f},blur(){},focus(){},setAttribute(k,v){e['@'+k]=v},getAttribute(k){return e['@'+k]},getBoundingClientRect(){return{left:0,top:0,width:100,height:50}},setPointerCapture(){},
  querySelector(sel){const cls=sel.replace('.','');const f=(n)=>{for(const c of n.children||[]){if(String(c.className).split(/\s+/).includes(cls))return c;const r=f(c);if(r)return r}return null};return f(e)},
  classList:{add(n){e._c.add(n)},remove(n){e._c.delete(n)},toggle(n,f){const on=f===undefined?!e._c.has(n):f;on?e._c.add(n):e._c.delete(n)},contains:n=>e._c.has(n)}};return e};
 const els={},st={...preset};if(seen)st['tetris-seen-help']='1';
 const mkBtns=(key,vals)=>vals.map(v=>{const b=mk('button');b.dataset[key]=v;return b});
 const modeB=mkBtns('mode',['marathon','sprint','ultra','versus']),themeB=mkBtns('theme',['neon','aero','gameboy']),touchB=mkBtns('act',['left','rotate','right','down','drop','hold','pause']);
 let kd,ku; let raf; const timers=[]; const pads={list:[]};
 const document={body:mk('body'),createElement:mk,getElementById:id=>els[id]||(els[id]=startHidden(mk(),id)),addEventListener:(t,f)=>{if(t==='keydown')kd=f;if(t==='keyup')ku=f},
  querySelectorAll:q=>q==='#modes button'?modeB:q==='#themes button'?themeB:q==='#touch button'?touchB:[]};
 const ctx={btoa:(s)=>Buffer.from(s,"binary").toString("base64"),atob:(s)=>Buffer.from(s,'base64').toString('binary'),TextDecoder,Uint8Array,document,Math,Array,Object,Set,JSON,String,Number,Date,parseInt,console,
  localStorage:{getItem:k=>st[k]??null,setItem:(k,v)=>{st[k]=String(v)},key:i=>Object.keys(st)[i]??null,get length(){return Object.keys(st).length}},
  navigator:{getGamepads:()=>pads.list},location:{href:'file:///x/tetris.html',hash:''},
  requestAnimationFrame:f=>{raf=f},setTimeout:f=>{timers.push(f)}};
 if(bundled) ctx.CLASSIC_B64=Buffer.from('<!DOCTYPE html><title>Tetris</title>← How to play').toString('base64');
 vm.createContext(ctx);
 for(const [f,src] of sources) vm.runInContext(src,ctx,{filename:f});
 vm.runInContext('this.api={g1,g2,startMode,keydown,tick,endGame,loadLB,saveRecord,qualifies,addScore,fmtTime,setView,getState:()=>({mode,paused,ended,helpOpen,viewClassic,puzzleIdx,puzzleUnlocked:unlockedNow(),puzzleSolved,aiLevel}),nameInput,perform,stepPuzzle,setAI,bot,aiStep,aiPlan,aiOptions,PUZZLES,SHAPES,COLS,ROWS,CLEAR_MS,AI_LEVELS,HAS_LB,fmtValue,keyup,pollGamepads,advanceHeld,held,releaseAll,setBinding,resetSettings,setSetting,keyLabel,openPanel,closePanel,resume,togglePause,toggleMusic,musicUpdate,music,mulberry32,STEP_MS,getSettings:()=>settings,getKeyMap:()=>keyMap,getCapture:()=>capture,getMenu:()=>({menuOpen,menuPanel,paused}),renderKeys,frame,loadSettings,restart,loadStats,saveStats,recordGame,afterGame,gameInfo,checkAchievements,ACHIEVEMENTS,flushStats,startReplay,loadReplays,saveLastReplay,exitReplay,feedReplay,setReplaySpeed,solvePuzzle,parsePuzzle,encodePuzzle,validatePuzzle,puzzleGrid,maker,makerPuzzle,makerCheck,makerReset,makerPlay,makerShare,puzzleLink,loadPuzzleFromHash,shareDaily,todayKey,seedFromText,aiPlacementScore,renderStats,renderReplays,renderMaker,showToast,checkLiveAchievements,currentPuzzle,cleanRules,loadPresets,savePreset,setRule,getRules:()=>customRules,renderRules,packTones,SOUND_PACKS,applyDisplaySettings,swipeDown,swipeMove,swipeUp,swipe,bindSwipe,sfx,SOUNDS,FLIP_MS,BLITZ_PHASE_MS,BLITZ_MS,INVIS_MS,CHEESE_ROWS,TIME_LIMIT,QUEUE_LEN,KINDS,Game,PACKS,packList,setPack,packProgress:()=>packProgress,totalStars,recordPuzzleSolved,puzzleStars,puzzleWon,starText,DRILLS,setDrill,drillOptions,getDrill:()=>trainerDrill,startGauntlet,startBracket,seriesContinue,getSeries:()=>series,STAGES,startStage,campaignAfter,getCampaign:()=>campaign,stageUnlocked,getStage:()=>stageIdx,getAi:()=>aiLevel,aiExplain,aiBoardStats,tr,LANGS,cleanLang,currentLang,translatePage,cleanHighlight,openHighlight,highlightRange,getReplayData:()=>replayData,lbKey,weekKey,weeklyTwist,weekFromSeed,seedFromText,getRunWeek:()=>runWeek,specHostCode,specHostAccept,specAdd,specCount,specFlush,specBroadcast,specStartAll,specAttach,specOnMessage,specBegin,specLeave,specLive,specCloseAll,getSpecs:()=>specs,getSpecWatch:()=>specWatch,getReplayLive:()=>replayData,SPEC_CHUNK,describeProbe,netProbe,routeOf,netShowRoute,THEME_GALLERY,importThemeText,cleanPadMap,setPadButton,resetPadMap,getPadMap:()=>padMap,PAD_BUTTONS,padWatch,getPadCapture:()=>padCapture,setPadCapture:(a)=>{padCapture=a},padName,renderPad,PAD_DEFAULT_MAP,analyseReplay,finesseBest,countPresses,practiceOptions,practiceFrom,takeOverNow,openAnalysis,watchMoment,stackHeight,rowsOf,packInputs,coopTurn,coopKey,rogueOffer,rogueCheck,roguePick,rogueRemoveRows,ROGUE_BOOSTS,ROGUE_GOAL,getRogue:()=>rogue,getRogueChoices:()=>rogueChoices,seasonOf,applySeason,seasonalDefaultTheme,getSeasonNow:()=>seasonNow,streakInfo,calendarGrid,cleanDays,dayOf,noteDayPlayed,keypadDown,keypadUp,keypadFlash,keypadLabel,kpCaps,kpLit,layoutKeypad,setKeypadPos,resetKeypadPos,getKpPos:()=>kpPos,haptic,rumble,press,release,KEYPAD_ACTIONS,KEY_PRESETS,applyKeyPreset,makeBackup,restoreBackup,backupKeys,cleanTheme,parseThemeHash,themeLink,useMyTheme,loadThemeFromHash,getMyTheme:()=>myTheme,MYTHEME_FIELDS,applyMyTheme,setTheme,cleanVs,setVs,getVs:()=>vsOpts,getRunVs:()=>runVs,replayToText,parseReplayText,replayLink,loadReplayFromHash,shareReplay,loadBest,considerBest,raceBest,feedGhost,ghostVerdict,GHOST_MODES,getGhost:()=>ghost,cleanOnlineUrl,loadOnline,setOnline,getOnline:()=>online,onlineValue,onlineSubmit,onlineTop,showWorld,setOnlineFetch:(f)=>{onlineFetch=f},offerOnline,sendWorld,netAttach,recordInput,netClose,cleanIce,loadIce,rtcConfig,netOnMessage,netRematch,netIsGuest,getNet:()=>net,NET_DELAY,packDesc,unpackDesc,netHost,netJoin,netAccept,netStartGame,lastReplayId:()=>lastReplayId,getX:()=>({packId,lastStars,runRules,replaying,customPuzzle,recording,simStep,replayPos,runSeeds,replaySpeed,ended,puzzleSolved})};',ctx);
 const key=(k,extra={})=>ctx.api.keydown({key:k,preventDefault(){},...extra});
 const up=(k)=>ctx.api.keyup({key:k});
 return {...ctx.api,els,st,key,up,pads,ctx,modeB,touchB,raf:()=>raf,timers,doc:document};
}
module.exports={run};
