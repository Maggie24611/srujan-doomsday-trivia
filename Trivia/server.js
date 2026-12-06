const express=require('express'),http=require('http'),{Server}=require('socket.io'),{Pool}=require('pg'),
bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken'),rateLimit=require('express-rate-limit');
const app=express(),srv=http.createServer(app),io=new Server(srv);
const db=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_URL&&!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)?{rejectUnauthorized:false}:false});
const SECRET=process.env.JWT_SECRET||'dev-secret-change-me';
const BASE={easy:100,medium:200,hard:300,expert:500},LIMIT=20,PER_QUIZ=10;
app.set('trust proxy',1);app.use(express.json());app.use(express.static('public'));
app.use('/api/',rateLimit({windowMs:60000,limit:300}));
const authLimit=rateLimit({windowMs:600000,limit:30});
const wrap=f=>(q,s)=>f(q,s).catch(e=>{console.error(e);s.status(500).json({error:'Server error'})});
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const sign=(o,t='12h')=>jwt.sign(o,SECRET,{expiresIn:t});
const auth=role=>(q,s,n)=>{try{const u=jwt.verify((q.headers.authorization||'').replace('Bearer ',''),SECRET);
 if(u.role!==role)throw 0;q.user=u;n()}catch{s.status(401).json({error:'Unauthorized'})}};
const setting=async(k,d)=>{const r=await db.query('select value from settings where key=$1',[k]);return r.rows[0]?r.rows[0].value:d};
const put=(k,v)=>db.query('insert into settings values($1,$2) on conflict(key) do update set value=$2',[k,v]);
const lbSql=`select p.pid,p.name,sum(a.score)::int score,sum(a.correct)::int correct,sum(a.idx)::int answered,
 coalesce(extract(epoch from sum(coalesce(a.finished_at,a.started_at)-a.started_at)),0)::int secs,bool_and(a.status='done') done
 from attempts a join participants p on p.id=a.participant_id
 where ($1::text is null or a.difficulty=$1) and ($2::text is null or a.category=$2)
 group by p.id order by score desc,secs asc`;
const board=async(d,c)=>(await db.query(lbSql,[d||null,c||null])).rows.map((r,i)=>({...r,rank:i+1}));
const ping=(msg)=>{io.emit('lb');if(msg)io.emit('feed',msg)};

async function init(){
 await db.query(`create table if not exists participants(id serial primary key,pid text unique,name text,email text unique,pass text,created timestamptz default now());
 create table if not exists questions(id serial primary key,category text,difficulty text,q text,options jsonb,answer int,fact text);
 create table if not exists attempts(id serial primary key,participant_id int references participants(id) on delete cascade,difficulty text,category text,
  ord jsonb,idx int default 0,score int default 0,correct int default 0,streak int default 0,served_at timestamptz,started_at timestamptz default now(),finished_at timestamptz,status text default 'active',
  unique(participant_id,difficulty,category));
 create table if not exists adjustments(id serial primary key,attempt_id int,admin text,delta int,reason text,at timestamptz default now());
 create table if not exists settings(key text primary key,value text);`);
 if(!(await db.query('select 1 from questions limit 1')).rowCount)
  for(const [c,d,q,o,a,f] of require('./questions.json'))await db.query('insert into questions(category,difficulty,q,options,answer,fact) values($1,$2,$3,$4,$5,$6)',[c,d,q,JSON.stringify(o),a,f]);
 if(!(await setting('quiz_open')))await put('quiz_open','true');
 if(!(await setting('state')))await put('state','live');
}

// ---------- participants ----------
app.post('/api/register',authLimit,wrap(async(q,s)=>{
 const {name,email,password}=q.body||{};
 if(!name||!email||!password||password.length<6)return s.status(400).json({error:'Name, email and a 6+ character password are required'});
 const pid='MCU-'+Math.random().toString(36).slice(2,7).toUpperCase();
 try{const r=await db.query('insert into participants(pid,name,email,pass) values($1,$2,$3,$4) returning id,pid,name',[pid,name.trim().slice(0,40),email.toLowerCase().trim(),await bcrypt.hash(password,10)]);
  const u=r.rows[0];s.json({token:sign({role:'player',id:u.id}),pid:u.pid,name:u.name});io.emit('stats');
 }catch(e){s.status(409).json({error:'That email is already registered'})}}));
app.post('/api/login',authLimit,wrap(async(q,s)=>{
 const r=await db.query('select * from participants where email=$1',[(q.body.email||'').toLowerCase().trim()]);const u=r.rows[0];
 if(!u||!(await bcrypt.compare(q.body.password||'',u.pass)))return s.status(401).json({error:'Wrong email or password'});
 s.json({token:sign({role:'player',id:u.id}),pid:u.pid,name:u.name})}));
app.get('/api/meta',wrap(async(q,s)=>{
 const c=await db.query('select distinct category from questions order by 1');
 s.json({categories:c.rows.map(r=>r.category),state:await setting('state'),open:await setting('quiz_open')==='true'})}));
app.get('/api/me',auth('player'),wrap(async(q,s)=>{
 const a=await db.query('select difficulty,category,score,correct,idx,status from attempts where participant_id=$1',[q.user.id]);s.json({attempts:a.rows})}));

const nextQ=async(att)=>{
 if(att.idx>=att.ord.length)return null;
 const r=(await db.query('select id,category,q,options from questions where id=$1',[att.ord[att.idx]])).rows[0];
 await db.query('update attempts set served_at=now() where id=$1',[att.id]);
 return{id:r.id,category:r.category,q:r.q,options:shuffle(r.options),n:att.idx+1,total:att.ord.length,limit:LIMIT}};

app.post('/api/quiz/start',auth('player'),wrap(async(q,s)=>{
 const {difficulty,category}=q.body;if(!BASE[difficulty])return s.status(400).json({error:'Pick a difficulty'});
 if(await setting('state')!=='live'||await setting('quiz_open')!=='true')return s.status(403).json({error:'The quiz is closed right now'});
 const cat=category&&category!=='all'?category:'all';
 let a=(await db.query('select * from attempts where participant_id=$1 and difficulty=$2 and category=$3',[q.user.id,difficulty,cat])).rows[0];
 if(a&&a.status==='done')return s.status(409).json({error:'You already completed this quiz. Ask an organizer to reset it.'});
 if(!a){const ids=(await db.query('select id from questions where difficulty=$1 and ($2=\'all\' or category=$2)',[difficulty,cat])).rows.map(r=>r.id);
  if(!ids.length)return s.status(404).json({error:'No questions for that choice yet'});
  a=(await db.query('insert into attempts(participant_id,difficulty,category,ord) values($1,$2,$3,$4) returning *',[q.user.id,difficulty,cat,JSON.stringify(shuffle(ids).slice(0,PER_QUIZ))])).rows[0];
  ping()}
 s.json({question:await nextQ(a),score:a.score,streak:a.streak})}));

app.post('/api/quiz/answer',auth('player'),wrap(async(q,s)=>{
 const {difficulty,category,choice}=q.body,cat=category||'all';
 const a=(await db.query('select * from attempts where participant_id=$1 and difficulty=$2 and category=$3 and status=\'active\'',[q.user.id,difficulty,cat])).rows[0];
 if(!a)return s.status(404).json({error:'No active quiz'});
 const qu=(await db.query('select * from questions where id=$1',[a.ord[a.idx]])).rows[0];
 const used=(Date.now()-new Date(a.served_at).getTime())/1000;
 const ok=choice!=null&&used<=LIMIT+2&&choice===qu.options[qu.answer];
 let pts=0,streak=0;
 if(ok){streak=a.streak+1;pts=BASE[difficulty]+Math.floor(BASE[difficulty]*.5*Math.max(0,(LIMIT-used)/LIMIT))+Math.min(streak,5)*25}
 const idx=a.idx+1,done=idx>=a.ord.length;
 const u=(await db.query('update attempts set idx=$1,score=score+$2,correct=correct+$3,streak=$4,status=$5,finished_at=case when $6 then now() else null end where id=$7 returning *',
  [idx,pts,ok?1:0,streak,done?'done':'active',done,a.id])).rows[0];
 const me=(await db.query('select name from participants where id=$1',[q.user.id])).rows[0].name;
 ping(done?`${me} finished ${difficulty} with ${u.score} pts`:null);
 const out={correct:ok,answer:qu.options[qu.answer],fact:qu.fact,points:pts,streak,score:u.score,done};
 if(done){const b=await board();out.rank=(b.find(r=>r.pid===(null))||{}).rank;
  const pid=(await db.query('select pid from participants where id=$1',[q.user.id])).rows[0].pid;out.rank=(b.find(r=>r.pid===pid)||{}).rank;out.correctCount=u.correct;out.total=a.ord.length}
 else out.next=await nextQ(u);
 s.json(out)}));

app.get('/api/leaderboard',wrap(async(q,s)=>{
 const b=await board(q.query.difficulty,q.query.category);
 let me=null;if(q.query.pid)me=b.find(r=>r.pid===q.query.pid)||null;
 const term=(q.query.search||'').toLowerCase();
 s.json({top:(term?b.filter(r=>r.name.toLowerCase().includes(term)||r.pid.toLowerCase().includes(term)):b).slice(0,term?50:10),me,total:b.length})}));

// ---------- admin ----------
app.post('/api/admin/login',authLimit,(q,s)=>{
 const u=process.env.ADMIN_USER||'admin',p=process.env.ADMIN_PASS;
 if(!p)return s.status(500).json({error:'ADMIN_PASS is not set on the server'});
 if(q.body.user===u&&q.body.password===p)return s.json({token:sign({role:'admin',name:u},'8h')});
 s.status(401).json({error:'Wrong credentials'})});
const A=auth('admin');
app.get('/api/admin/overview',A,wrap(async(q,s)=>{
 const n=async t=>+(await db.query(t)).rows[0].n;
 s.json({registered:await n('select count(*) n from participants'),active:await n("select count(distinct participant_id) n from attempts where status='active'"),
  completed:await n("select count(*) n from attempts where status='done'"),avg:await n("select coalesce(round(avg(score)),0) n from attempts where status='done'"),
  state:await setting('state'),open:await setting('quiz_open')==='true',master:await board(),
  log:(await db.query('select * from adjustments order by id desc limit 30')).rows})}));
app.get('/api/admin/participant/:pid',A,wrap(async(q,s)=>{
 s.json((await db.query('select a.id,a.difficulty,a.category,a.score,a.correct,a.idx,a.status from attempts a join participants p on p.id=a.participant_id where p.pid=$1',[q.params.pid])).rows)}));
app.get('/api/admin/export.csv',A,wrap(async(q,s)=>{
 const b=await board(),esc=v=>`"${String(v).replace(/"/g,'""')}"`;
 s.type('text/csv').attachment('leaderboard.csv').send(['Rank,ID,Name,Score,Correct,Answered,Seconds'].concat(b.map(r=>[r.rank,r.pid,esc(r.name),r.score,r.correct,r.answered,r.secs].join(','))).join('\n'))}));
app.post('/api/admin/adjust',A,wrap(async(q,s)=>{
 const {pid,delta,reason}=q.body;if(!pid||!Number.isInteger(delta)||!reason)return s.status(400).json({error:'pid, whole-number delta and reason required'});
 const a=(await db.query('select a.id from attempts a join participants p on p.id=a.participant_id where p.pid=$1 order by a.id desc limit 1',[pid])).rows[0];
 if(!a)return s.status(404).json({error:'No attempt found for that ID'});
 await db.query('update attempts set score=score+$1 where id=$2',[delta,a.id]);
 await db.query('insert into adjustments(attempt_id,admin,delta,reason) values($1,$2,$3,$4)',[a.id,q.user.name,delta,reason]);ping();s.json({ok:true})}));
app.post('/api/admin/reset',A,wrap(async(q,s)=>{
 await db.query('delete from attempts using participants p where p.id=attempts.participant_id and p.pid=$1 and ($2::int is null or attempts.id=$2)',[q.body.pid,q.body.attemptId||null]);ping();s.json({ok:true})}));
app.post('/api/admin/control',A,wrap(async(q,s)=>{
 const {state,open}=q.body;
 if(['idle','live','ended'].includes(state))await put('state',state);
 if(typeof open==='boolean')await put('quiz_open',String(open));
 if(state==='ended'){const b=await board();io.emit('winners',b.slice(0,3))}
 io.emit('meta');s.json({ok:true})}));
app.get('/api/admin/questions',A,wrap(async(q,s)=>s.json((await db.query('select * from questions order by id')).rows)));
app.post('/api/admin/questions',A,wrap(async(q,s)=>{
 const {category,difficulty,q:text,options,answer,fact}=q.body;
 if(!BASE[difficulty]||!text||!Array.isArray(options)||options.length!==4||!(answer>=0&&answer<4))return s.status(400).json({error:'Need difficulty, question, 4 options and answer 0-3'});
 await db.query('insert into questions(category,difficulty,q,options,answer,fact) values($1,$2,$3,$4,$5,$6)',[category,difficulty,text,JSON.stringify(options),answer,fact||'']);s.json({ok:true})}));
app.delete('/api/admin/questions/:id',A,wrap(async(q,s)=>{await db.query('delete from questions where id=$1',[q.params.id]);s.json({ok:true})}));
app.get('/admin',(q,s)=>s.sendFile(__dirname+'/public/admin.html'));

init().then(()=>srv.listen(process.env.PORT||3000,()=>console.log('Doomsday trivia live'))).catch(e=>{console.error(e);process.exit(1)});
