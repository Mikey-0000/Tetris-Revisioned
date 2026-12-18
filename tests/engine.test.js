const {run}=require('./harness');
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:(fail++,console.log('FAIL '+n))};
const emptyGrid=()=>Array.from({length:20},()=>Array(10).fill(null));
const T_UP=[[1,0],[0,1],[1,1],[2,1]];

let t=run(); const {g1,g2}=t;
ok('init marathon, p2 hidden',t.getState().mode==='marathon'&&g2.wrap._c.has('hidden')&&g1.piece);
ok('two player blocks built',t.els.players.children.length===2);
ok('help closed for returning visitor',!t.getState().helpOpen);
// bag
g1.reset(); const seven=[g1.piece.kind,...g1.queue,g1.nextKind()]; ok('7-bag unique',new Set(seven).size===7);

// lock delay
g1.reset(); g1.piece.y+=g1.dropDistance(); const ref=g1.piece;
g1.update(400); ok('no lock before 500ms',g1.piece===ref);
g1.act('left')||g1.act('right'); g1.update(400); ok('slide resets lock timer',g1.piece===ref);
g1.update(200); ok('locks after delay',g1.piece!==ref);
// max resets
g1.reset(); g1.piece={kind:'I',cells:SHAPESI=[[0,1],[1,1],[2,1],[3,1]],x:3,y:g1.piece.y}; g1.piece.y+=g1.dropDistance(); const r2=g1.piece;
for(let i=0;i<20;i++){ g1.act(i%2?'left':'right'); g1.update(300); if(g1.piece!==r2) break; }
ok('infinite slide prevented',g1.piece!==r2);

// scoring: soft/hard drop
g1.reset(); const d=g1.dropDistance(); g1.act('down'); ok('soft drop +1',g1.score===1); const s0=g1.score; g1.hardDrop(); ok('hard drop +2/cell',g1.score>=s0+2*(d-1));

// T-spin single
function tspinSetup(rotated){
 g1.reset(); const g=emptyGrid();
 for(let c=0;c<10;c++){ if(c!==3&&c!==4&&c!==5) g[18][c]='X'; if(c!==4) g[19][c]='X'; }
 g[17][3]='X'; g1.grid=g; g1.piece={kind:'T',cells:T_UP,x:3,y:17}; g1.lastRotate=rotated; g1.level=1; g1.score=0; g1.combo=-1; g1.b2b=false;
}
tspinSetup(true); g1.lockPiece(); ok('T-spin single = 800',g1.score===800); ok('T-spin label',g1.toast.textContent.startsWith('T-SPIN SINGLE'));
ok('T-spin sets b2b',g1.b2b===true); ok('T-spin shakes board',g1.boardEl._c.has('shake'));
tspinSetup(false); g1.lockPiece(); ok('no rotation = no T-spin (100)',g1.score===100);
// T-spin with no lines
g1.reset(); let g=emptyGrid(); for(let c=0;c<10;c++){ if(c!==4) g[19][c]='X'; } g[17][3]='X'; g1.grid=g; g1.piece={kind:'T',cells:T_UP,x:3,y:17}; g1.lastRotate=true; g1.lockPiece(); ok('T-spin no lines = 400',g1.score===400);

// Tetris + b2b + attack
t.startMode('versus'); const [a,b]=[t.g1,t.g2]; ok('versus: p2 visible',!b.wrap._c.has('hidden')&&a.opp===b&&b.opp===a);
function tetrisSetup(game){ game.reset(); const gg=emptyGrid(); for(let r=16;r<20;r++) for(let c=0;c<9;c++) gg[r][c]='X'; game.grid=gg;
 game.piece={kind:'I',cells:[[2,0],[2,1],[2,2],[2,3]],x:7,y:16}; game.lastRotate=false; game.score=0; game.level=1; game.combo=-1; game.b2b=false; game.pending=0; game.opp.pending=0; }
tetrisSetup(a); a.lockPiece(); ok('Tetris = 800',a.score===800); ok('Tetris attacks 4',b.pending===4); ok('Tetris shake',a.boardEl._c.has('shake'));
ok('clear is animated (piece null, rows flashing)',a.clearing&&a.piece===null&&a.clearing.rows.length===4);
a.render('versus'); ok('flash class applied',a.cells[16*10+0].className.includes('flash'));
a.update(100); ok('still clearing at 100ms',!!a.clearing&&a.lines===0);
a.update(200); ok('clear finishes',!a.clearing&&a.lines===4&&a.piece&&a.grid.flat().every(c=>!c));
tetrisSetup(a); a.b2b=true; a.lockPiece(); ok('B2B tetris = 1200',a.score===1200); ok('B2B attack 5',b.pending===5); ok('B2B label',a.toast.textContent.includes('BACK-TO-BACK'));
// combo
tetrisSetup(a); a.combo=0; a.lockPiece(); ok('combo adds 50/link',a.score===850&&a.toast.textContent.includes('COMBO ×1'));
// cancel
tetrisSetup(a); a.pending=3; a.lockPiece(); ok('attack cancels own garbage first',a.pending===0&&b.pending===1);
// garbage insertion + hole
b.reset(); b.pending=2; b.piece.y+=b.dropDistance(); b.lockPiece();
const bottom=b.grid.slice(18); ok('garbage rows inserted w/ one hole',bottom.every(r=>r.filter(x=>x==='G').length===9&&r.filter(x=>x===null).length===1)&&b.pending===0);
ok('garbage rows share hole column',bottom[0].indexOf(null)===bottom[1].indexOf(null));
// garbage overflow -> top out
b.reset(); const gt=emptyGrid(); gt[0][0]='X'; b.grid=gt; b.pending=2; b.addGarbage(2); ok('garbage overflow tops out',b.over);
// versus keys
t.startMode('versus'); const ax=t.g1.piece.x,bx=t.g2.piece.x;
t.key('a'); ok('P1 A moves P1 only',t.g1.piece.x===ax-1&&t.g2.piece.x===bx);
t.key('ArrowLeft'); ok('P2 arrow moves P2 only',t.g2.piece.x===bx-1&&t.g1.piece.x===ax-1);
const y1=t.g1.piece; t.key('q'); ok('Q holds for P1',t.g1.held&&!t.g2.held); t.key('/'); ok('/ holds for P2',!!t.g2.held);
const sp=t.g1.score; t.key(' ',{repeat:true}); ok('repeat ignored for hard drop',t.g1.score===sp);
t.key('Enter'); ok('Enter hard-drops P2',t.g2.score>0);
// versus end
t.g2.over=true; t.tick(1); ok('versus winner P1',t.getState().ended&&t.els.overTitle.textContent==='Player 1 wins!');
t.key('r'); ok('R rematch restarts',!t.getState().ended&&!t.g2.over&&!t.els.over._c.has('show'));

// solo keys
t.startMode('marathon'); const sx=t.g1.piece.x; t.key('ArrowLeft'); t.key('a'); ok('solo arrows+WASD both work',t.g1.piece.x===sx-2);
ok('p2 hidden after switch',t.g2.wrap._c.has('hidden')&&t.g1.opp===null);
// pause
t.key('p'); const yy=t.g1.piece.y; t.tick(2000); ok('pause freezes',t.getState().paused&&t.g1.piece.y===yy&&t.els.app._c.has('paused')); t.key('p'); ok('unpause',!t.getState().paused);
// gravity
t.startMode('marathon'); const y0=t.g1.piece.y; t.tick(800); ok('gravity moves piece',t.g1.piece.y>y0);

// marathon game over + leaderboard + name
t.startMode('marathon'); t.g1.score=1234; t.g1.over=true; t.tick(1);
ok('marathon game over shown',t.els.over._c.has('show')&&t.els.overTitle.textContent==='Game over'&&!t.els.nameForm._c.has('hidden'));
t.nameInput.value='Michael'; t.saveRecord(); let lb=t.loadLB('marathon');
ok('record saved',lb.length===1&&lb[0].name==='Michael'&&lb[0].value===1234&&t.els.best.textContent==='1234');
ok('name remembered',t.st['tetris-name']==='Michael');
for(const v of [10,5000,3000,2000,1500,900]) t.addScore('marathon','x',v); lb=t.loadLB('marathon');
ok('top 5 only, sorted desc',lb.length===5&&lb.map(x=>x.value).join()==='5000,3000,2000,1500,1234'); ok('qualifies rule',t.qualifies('marathon',1300)&&!t.qualifies('marathon',100)&&!t.qualifies('marathon',0));
t.key('r'); ok('rematch hides name form',t.els.nameForm._c.has('hidden'));

// sprint
t.startMode('sprint'); t.g1.lines=40; t.g1.time=83450; t.tick(1); ok('sprint finish',t.els.overTitle.textContent==='40 lines!'&&t.els.overMsg.textContent.includes('1:23.4'));
t.nameInput.value='Fast'; t.saveRecord(); t.startMode('sprint'); t.g1.lines=40; t.g1.time=60000; t.tick(1); t.nameInput.value='Faster'; t.saveRecord();
lb=t.loadLB('sprint'); ok('sprint sorted fastest first',lb[0].name==='Faster'&&lb[1].name==='Fast'&&t.els.best.textContent==='1:00.00'&&t.els.bestLabel.textContent==='Best time');
t.startMode('sprint'); t.g1.over=true; t.tick(1); ok('sprint top-out = fail, no record',t.els.overTitle.textContent==='Topped out'&&t.els.nameForm._c.has('hidden'));
// ultra
t.startMode('ultra'); t.g1.score=4200; t.g1.time=120000; t.tick(1); ok('ultra ends at 2:00',t.getState().ended&&t.els.overTitle.textContent==="Time's up!"&&!t.els.nameForm._c.has('hidden'));
t.startMode('ultra'); t.g1.render('ultra'); ok('ultra shows time left',t.g1.v.time.textContent==='2:00'&&t.g1.labels.time.textContent==='Time left');
// separate boards per mode
ok('leaderboards per mode',t.loadLB('ultra').length===0&&t.loadLB('sprint').length===2);
// input typed into name field ignored
t.startMode('marathon'); const px=t.g1.piece.x; t.key('a',{target:{tagName:'INPUT'}}); ok('typing in input ignored',t.g1.piece.x===px);
// touch
t.touchB[0].L.pointerdown({preventDefault(){}}); ok('touch left',t.g1.piece.x===px-1);
t.touchB[6].L.pointerdown({preventDefault(){}}); ok('touch pause',t.getState().paused);
// help first visit
t=run({seen:false}); ok('first visit shows help',t.els.help._c.has('show')&&t.getState().helpOpen); const hx=t.g1.piece.x; t.key('ArrowLeft'); ok('keys blocked by help',t.g1.piece.x===hx); t.tick(5000); ok('time frozen by help',t.g1.time===0); t.key('Enter'); ok('Enter closes help',!t.getState().helpOpen&&t.st['tetris-seen-help']==='1');
// mode buttons
t.modeB[3].L.click(); ok('mode button starts versus',t.getState().mode==='versus'&&t.modeB[3]._c.has('active'));
// rendering frame loop runs
t.raf()(16); ok('frame loop ticks',t.raf()!==undefined);
// rendering sanity: ghost + piece
t=run(); t.g1.render('marathon'); const cn=t.g1.cells.map(c=>c.className); ok('piece + ghost drawn',cn.filter(c=>/^cell [IOTSZJL]$/.test(c)).length===4&&cn.filter(c=>c.includes('ghost')).length===4);
// hold mini render
t.key('c'); t.g1.render('marathon'); ok('hold panel painted & dimmed',t.g1.holdCells.filter(c=>/^cell [IOTSZJL]$/.test(c.className)).length===4&&t.g1.holdEl.style.opacity===0.4);
// theme still cycles
t.setTheme('neon'); t.key('t'); ok('theme cycles',t.doc.body.dataset.theme==='aero'&&t.st['tetris-theme']==='aero');

// ---- embedded classic
t=run(); const f=t.doc.getElementById('classicFrame'); t.doc.getElementById('viewModern'); t.doc.getElementById('viewClassic'); t.doc.getElementById('app'); ok('classic hidden at start',f._c.has('hidden')&&!t.els.app._c.has('hidden')&&t.els.viewModern._c.has('active'));
t.setView('classic'); ok('classic view: app hidden, frame shown',t.els.app._c.has('hidden')&&!f._c.has('hidden')&&t.els.viewClassic._c.has('active'));
ok('folder mode: classic loads from classic/index.html',f.src==='classic/index.html');
const cy=t.g1.piece.y,cx=t.g1.piece.x; t.tick(5000); t.key('ArrowLeft'); ok('modern game frozen & keys ignored while classic shown',t.g1.piece.y===cy&&t.g1.piece.x===cx&&t.g1.time===0);
t.setView('modern'); ok('back to modern: frame unloaded (classic stops running)',!t.els.app._c.has('hidden')&&f._c.has('hidden')&&f.src==='about:blank');
t.key('ArrowLeft'); ok('modern keys work again',t.g1.piece.x===cx-1);
t.els.viewClassic.L.click({currentTarget:t.els.viewClassic}); ok('tab button switches',t.getState().viewClassic);

// ---- layout / stats / background
t=run(); t.doc.getElementById('bg'); 
ok('background pieces built',t.doc.getElementById('bg').children.length===18&&t.doc.getElementById('bg').children[0].children.length===4);
ok('stats rows built',t.doc.getElementById('gstats').children.length===10);
t.g1.piece.y+=t.g1.dropDistance(); t.g1.lockPiece(); t.g1.time=2000; t.raf()(16);
ok('piece counter',t.g1.pieces===1); ok('pps shown',t.doc.getElementById('gstats').children[3].textContent==='0.50'||t.doc.getElementById('gstats').children[3].textContent===0.5);
t.startMode('versus'); ok('body.versus on',t.doc.body._c.has('versus')); t.startMode('marathon'); ok('body.versus off',!t.doc.body._c.has('versus'));
// tspin / tetris / combo counters
t.g1.reset(); let gg=Array.from({length:20},()=>Array(10).fill(null)); for(let r=16;r<20;r++) for(let c=0;c<9;c++) gg[r][c]='X'; t.g1.grid=gg; t.g1.piece={kind:'I',cells:[[2,0],[2,1],[2,2],[2,3]],x:7,y:16}; t.g1.lockPiece();
ok('tetris counter + combo peak',t.g1.tetrises===1&&t.g1.maxCombo===0);
t.raf()(10000); ok('tip rotates',t.doc.getElementById('tip').textContent.length>10);

// ---- single-file bundle mode: classic comes from CLASSIC_B64 via srcdoc (utf-8 intact)
t=run({bundled:true}); const fb=t.doc.getElementById('classicFrame'); t.doc.getElementById('viewModern'); t.doc.getElementById('viewClassic'); t.doc.getElementById('app');
t.setView('classic'); ok('bundle mode: srcdoc decoded intact',fb.srcdoc.startsWith('<!DOCTYPE html>')&&fb.srcdoc.includes('← How to play'));
t.setView('modern'); ok('bundle mode: srcdoc cleared on leaving',fb.srcdoc==='');
console.log(`${pass} passed, ${fail} failed`);
