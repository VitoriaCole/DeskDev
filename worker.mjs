import { assets } from './assets.js';

const kinds = ['pedidos', 'servicos'];
const services = ['Site institucional', 'Loja virtual', 'Landing page', 'Agendamento online', 'Ajustes e manutenção', 'App mobile', 'Automação e integrações', 'SEO e desempenho'];
const budgets = ['Até R$ 500', 'R$ 500 a R$ 1.500', 'R$ 1.500 a R$ 5.000', 'Acima de R$ 5.000', 'A combinar'];
const headers = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=31536000',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};

function json(data, status = 200, extra = {}) {
  return Response.json(data, {status, headers: {...headers, 'Cache-Control': 'no-store', ...extra}});
}

class Invalid extends Error {}

function sameSecret(left,right){
  if(typeof left!=='string'||typeof right!=='string'||left.length!==right.length)return false;
  let difference=0;
  for(let i=0;i<left.length;i++)difference|=left.charCodeAt(i)^right.charCodeAt(i);
  return difference===0;
}

const minute=60*1000;
const accountLimits={
  entrar:['login',30,5*minute],
  criar:['cadastro',8,10*minute],
  'recuperar-senha':['pedido-recuperacao',15,10*minute],
  'redefinir-senha':['troca-senha',25,10*minute],
  'codigo-recuperacao':['codigo-recuperacao',12,10*minute],
};

function ratePolicy(method,path){
  if(method==='GET'&&/^\/api\/(pedidos|servicos)\/\d+\/contato$/.test(path))return ['contato',45,5*minute];
  if(method==='GET')return null;
  const accountAction=method==='POST'&&path.match(/^\/api\/conta\/([a-z-]+)$/)?.[1];
  if(Object.hasOwn(accountLimits,accountAction))return accountLimits[accountAction];
  if(/^\/api\/(pedidos|servicos|propostas|conta\/(foto|perfil))(\/|$)/.test(path))return ['escrita',100,10*minute];
  return null;
}

function clientAddress(request,env){
  const trusted=Boolean(env.DESKDEV_INGRESS_KEY)&&sameSecret(
    request.headers.get('X-DeskDev-Ingress'),env.DESKDEV_INGRESS_KEY);
  const address=(trusted?request.headers.get('X-DeskDev-Client-IP'):env.LOCAL_CLIENT_IP??request.headers.get('CF-Connecting-IP'))?.toLowerCase();
  if(!address||!/^[0-9a-f:.]{3,45}$/.test(address))return 'desconhecido';
  if(!address.includes(':'))return address;
  const parsed=URL.parse('http://['+address+']/');
  if(!parsed)return 'desconhecido';
  const host=parsed.hostname.slice(1,-1);
  const [prefix,suffix]=host.split('::');
  const groups=prefix?prefix.split(':'):[];
  if(suffix!==undefined){
    const tail=suffix?suffix.split(':'):[];
    groups.push(...Array(8-groups.length-tail.length).fill('0'),...tail);
  }
  if(groups.slice(0,6).join(':')==='0:0:0:0:0:ffff'){
    const octets=groups.slice(6).flatMap(group=>{
      const part=Number.parseInt(group,16);
      return [part>>8,part&255];
    });
    return octets.join('.');
  }
  return groups.slice(0,4).join(':')+'::/64';
}

async function checkRateLimit(request,env,context,[category,limit,window]){
  const now=Date.now();
  const bucket=await ownerDigest([env.DESKDEV_INGRESS_KEY??'',category,clientAddress(request,env)].join(':'));
  const hit=await env.DB.prepare(`INSERT INTO security_limits(bucket,hits,expires) VALUES(?,1,?)
    ON CONFLICT(bucket) DO UPDATE SET
      hits=CASE WHEN expires<=? THEN 1 ELSE hits+1 END,
      expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END
    WHERE expires<=? OR hits<?
    RETURNING hits`).bind(bucket,now+window,now,now,now,limit).first();
  if(!hit){
    const row=await env.DB.prepare('SELECT expires FROM security_limits WHERE bucket=?').bind(bucket).first();
    return json({erro:'Muitas solicitações. Aguarde um pouco e tente novamente.'},429,
      {'Retry-After':String(Math.max(1,Math.ceil(((row?.expires??now)-now)/1000)))});
  }
  if(Math.random()<1/32){
    const clean=async()=>{
      for(const [table,key] of [['security_limits','bucket'],['account_sessions','digest']]){
        await env.DB.prepare(`DELETE FROM ${table} WHERE ${key} IN (
          SELECT ${key} FROM ${table} WHERE expires<=? ORDER BY expires LIMIT 128
        ) RETURNING ${key}`).bind(now).all();
      }
    };
    const cleanup=clean().catch(()=>console.error('DeskDev: falha ao limpar registros expirados.'));
    if(context?.waitUntil)context.waitUntil(cleanup);
    else await cleanup;
  }
  return null;
}

function text(input, key, max, min = 1) {
  const value = typeof input[key] === 'string' ? input[key].trim() : '';
  if (value.length < min || value.length > max) throw new Invalid('Confira os campos e os limites do formulário.');
  return value;
}

function choice(input, key, options) {
  const value = input[key];
  if (!options.includes(value)) throw new Invalid('Selecione uma das opções disponíveis.');
  return value;
}

function validJpeg(bytes){
  if(!bytes.endsWith('\xff\xd9'))return false;
  const numberAt=offset=>bytes.charCodeAt(offset)*256+bytes.charCodeAt(offset+1);
  let offset=2;
  while(offset+3<bytes.length){
    if(bytes.charCodeAt(offset++)!==0xff)return false;
    while(bytes.charCodeAt(offset)===0xff)offset++;
    const marker=bytes.charCodeAt(offset++);
    const size=numberAt(offset);
    if(marker===0xda||!(size>=2)||offset+size>bytes.length-2)return false;
    if([0xc0,0xc1,0xc2].includes(marker)){
      if(size<8)return false;
      const height=numberAt(offset+3), width=numberAt(offset+5);
      return width>0&&height>0&&width<=4096&&height<=4096&&width*height<=12000000;
    }
    offset+=size;
  }
  return false;
}

function checkedPhoto(foto,limit=720000) {
  if (foto !== undefined && (typeof foto !== 'string' || foto.length > limit ||
      foto.length % 4 !== 0 || !/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(foto) ||
      !validJpeg(atob(foto)))) {
    throw new Invalid('A foto enviada é inválida.');
  }
  return foto;
}

function validate(kind, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || input.consent !== true) {
    throw new Invalid('Confirme que o contato ficará acessível a quem pode usar o site.');
  }
  const foto = checkedPhoto(input.foto);
  const contato = text(input, 'contato', 80);
  const digits = contato.replace(/\D/g, '');
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contato);
  const phone = /^[+\d ().-]+$/.test(contato) && digits.length >= 10 && digits.length <= 15;
  if (!email && !phone) throw new Invalid('Informe um e-mail válido ou um telefone com DDD.');
  const servico = choice(input, 'servico', services);
  if (kind === 'pedidos') {
    const estadoSite=text(input,'estadoSite',10,0);
    if(estadoSite&&!['novo','existente','indefinido'].includes(estadoSite))
      throw new Invalid('Confira a situação atual do projeto.');
    const siteAtual=estadoSite==='existente'?text(input,'siteAtual',240,0):'';
    if(siteAtual){
      const link=URL.parse(siteAtual);
      if(!link||link.protocol!=='https:'||link.username||link.password)
        throw new Invalid('Use um endereço público do site que comece com https://.');
    }
    return {
      contato, servico, foto,
      titulo: text(input, 'titulo', 90),
      tipoNegocio: text(input, 'tipoNegocio', 40),
      local: text(input, 'local', 40),
      descricao: text(input, 'descricao', 600, 30),
      orcamento: choice(input, 'orcamento', budgets),
      prazo: text(input, 'prazo', 120),
      estadoSite, siteAtual,
      entregasEsperadas:text(input,'entregasEsperadas',360,0),
    };
  }
  const preco = input.preco;
  if (!Number.isFinite(preco) || preco < 0 || preco > 1000000 || Math.abs(preco * 100 - Math.round(preco * 100)) > 0.000001) {
    throw new Invalid('Informe um preço entre R$ 0 e R$ 1.000.000, com até duas casas decimais.');
  }
  const portfolio = text(input, 'portfolio', 160, 0);
  if (portfolio) {
    const url = URL.parse(portfolio);
    if (!url || url.protocol !== 'https:' || url.username || url.password) throw new Invalid('Informe um endereço HTTPS válido para o portfólio.');
  }
  return {
    contato, servico, foto, preco, portfolio,
    nome: text(input, 'nome', 40),
    titulo: text(input, 'titulo', 80),
    descricao: text(input, 'descricao', 500, 30),
    prazo: text(input, 'prazo', 120),
    stack: text(input, 'stack', 120, 0).split(',').map(item => item.trim().slice(0, 24)).filter(Boolean).slice(0, 8),
  };
}

function ownerCookie(request) {
  return request.headers.get('Cookie')?.match(/(?:^|;\s*)deskdev_owner=([0-9a-f]{32})(?:;|$)/)?.[1] ?? '';
}

async function ownerDigest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

function listing(row, owner) {
  const {foto, ...details} = JSON.parse(row.details);
  return {...details, hasPhoto: Boolean(foto || row.has_photo), acceptsProposals:Boolean(row.accepts_proposals), id: row.id, ts: row.created_at, mine: row.owner_key === owner};
}

const listingFields="id, owner_key, json_remove(details,'$.foto') AS details, json_type(details,'$.foto')='text' AS has_photo, created_at";

async function editListing(request,db,kind,id,{owner,username}){
  const missing=()=>json({erro:'Esta publicação não está disponível para edição.'},404);
  const find=()=>db.prepare(`SELECT ${listingFields},contact,version FROM listings
    WHERE id=? AND kind=? AND owner_key=?`).bind(id,kind,owner).first();
  if(request.method==='GET'){
    const record=await find();
    if(!record)return missing();
    return json({record:listing({...record,accepts_proposals:Boolean(username)},owner),contato:record.contact,version:record.version});
  }
  const input=await bodyJson(request);
  if(!Number.isSafeInteger(input?.version)||input.version<0)
    throw new Invalid('Reabra a publicação antes de editar.');
  const {contato,foto,...details}=validate(kind,input.foto===null?{...input,foto:undefined}:input);
  const row=await db.prepare(`UPDATE listings
    SET details=json_patch(?,json_object('foto',CASE WHEN ? THEN ? ELSE json_extract(details,'$.foto') END)),
        contact=?,version=version+1 WHERE id=? AND kind=? AND owner_key=? AND version=?
    RETURNING ${listingFields}`)
    .bind(JSON.stringify(details),Number(Object.hasOwn(input,'foto')),foto??null,contato,id,kind,owner,input.version).first();
  if(row)return json(listing({...row,accepts_proposals:Boolean(username)},owner));
  return await find()
    ? json({erro:'A publicação mudou em outra aba. Cancele a edição e abra a versão mais recente.'},409)
    : missing();
}

async function bodyJson(request, maxBytes=736384) {
  if (Number(request.headers.get('Content-Length')) > maxBytes) {
    throw new Invalid('Os dados enviados excedem o tamanho permitido.');
  }
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type') ?? '')) {
    throw new Invalid('Envie os dados pelo formulário do DeskDev.');
  }
  const reader = request.body?.getReader();
  if (!reader) throw new Invalid('Preencha os dados do formulário.');
  const decoder = new TextDecoder();
  let length = 0;
  let data = '';
  try {
    for (;;) {
      const {value, done} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) {
        await reader.cancel();
        throw new Invalid('Os dados enviados excedem o tamanho permitido.');
      }
      data += decoder.decode(value, {stream: true});
    }
    const parsed=JSON.parse(data + decoder.decode());
    if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Invalid('Preencha os dados do formulário.');
    return parsed;
  } catch (error) {
    if (error instanceof Invalid) throw error;
    throw new Invalid('Os dados enviados estão incompletos.');
  }
}

async function identity(db, token, session) {
  const digest = await ownerDigest(token);
  if (!session) return {owner:digest,username:null};
  const user = await db.prepare('SELECT a.username, a.owner_key, a.avatar IS NOT NULL AS has_avatar FROM account_sessions s JOIN accounts a ON a.username=s.username WHERE s.digest=? AND s.expires>?').bind(await ownerDigest(session),Date.now()).first();
  return {owner:user?.owner_key ?? digest, username:user?.username ?? null, hasAvatar: Boolean(user?.has_avatar)};
}

function cookie(token,url,seconds) {
  return 'deskdev_session='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+seconds+(url.protocol==='https:'?'; Secure':'');
}

async function verifier(password,salt,pepper) {
  const encoder=new TextEncoder();
  let input=encoder.encode(password);
  if(pepper){
    const hmac=await crypto.subtle.importKey('raw',encoder.encode(pepper),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    input=await crypto.subtle.sign('HMAC',hmac,input);
  }
  const key=await crypto.subtle.importKey('raw',input,'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(salt),iterations:100000},key,256);
  return Array.from(new Uint8Array(bits),b=>b.toString(16).padStart(2,'0')).join('');
}

const validEmail=value=>value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const validAccountUsername=value=>/^[a-z0-9_.-]{3,32}$/.test(value);
const validPassword=value=>typeof value==='string'&&value.length>=10&&value.length<=128;
const canSendRecoveryEmail=env=>Boolean(env.DESCOPE_PROJECT_ID)||
  (Boolean(env.BREVO_API_KEY)&&validEmail(env.DESKDEV_RESET_FROM??''));
const sessionLifetimeSeconds=30*24*60*60;
const deviceRecoveryWindow=15*60*1000;
// Sessions expire a fixed interval after password authentication and are never extended.
const deviceRecoveryFilter=`recovery_digest IS NULL AND username=(
  SELECT username FROM account_sessions WHERE digest=? AND expires>? AND expires<=?
)`;
function deviceRecoveryArgs(digest,now=Date.now()){
  const newlyIssuedExpiry=now+sessionLifetimeSeconds*1000;
  return [digest,newlyIssuedExpiry-deviceRecoveryWindow,newlyIssuedExpiry];
}
const resetLifetime=20*60*1000;
const resetCooldown=5*60*1000;
const resetSite='https://deskdev-dun.vercel.app/';
const descopeResetLifetime=5*60*1000;
const descopeResetCooldown=60*1000;

function requestDescope(env,action,body){
  return fetch('https://api.descope.com/v1/auth/magiclink/'+action,{
    method:'POST',
    headers:{Authorization:'Bearer '+env.DESCOPE_PROJECT_ID,'Content-Type':'application/json'},
    body:JSON.stringify(body),
    redirect:'manual',
    signal:AbortSignal.timeout(8000)
  });
}

async function createRecoveryCode(){
  const raw=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  return {code:raw.match(/.{8}/g).join('-').toUpperCase(),digest:await ownerDigest(raw)};
}

async function passwordError(db,user,password,env){
  const now=Date.now();
  if(user?.retry_at>now)return json({erro:'Aguarde alguns minutos para tentar novamente.'},429,{
    'Retry-After':String(Math.max(1,Math.ceil((user.retry_at-Date.now())/1000)))
  });
  const pepper=env.DESKDEV_PASSWORD_PEPPER;
  if(user?.password_scheme===2&&!pepper)throw new Error('Proteção de senha indisponível.');
  const actual=await verifier(password,user?.salt??'deskdev-unknown-account',
    !user||user.password_scheme===2?pepper:undefined);
  if(!user||!sameSecret(actual,user.verifier)){
    if(user)await db.prepare(`UPDATE accounts
      SET failures=CASE WHEN retry_at>0 THEN 1 ELSE failures+1 END,
        retry_at=CASE WHEN retry_at=0 AND failures>=5 THEN ? ELSE 0 END
      WHERE username=? AND salt=? AND retry_at<=? RETURNING username`)
      .bind(now+5*minute,user.username,user.salt,now).first();
    return json({erro:'Usuário ou senha incorretos.'},401);
  }
  const upgrade=Boolean(pepper)&&user.password_scheme===1;
  await db.prepare(`UPDATE accounts SET failures=0,retry_at=0,verifier=?,password_scheme=?
    WHERE username=? AND salt=? AND verifier=? RETURNING username`)
    .bind(upgrade?await verifier(password,user.salt,pepper):actual,upgrade?2:user.password_scheme,
      user.username,user.salt,user.verifier).first();
  return null;
}

async function replaceRecoveryCode(request,db,session,env){
  const username=session&&(await identity(db,'',session)).username;
  if(!username)return json({erro:'Entre na conta para gerar um código de recuperação.'},401);
  const {password}=await bodyJson(request,2048)??{};
  if(!validPassword(password))throw new Invalid('Informe a senha atual da conta.');
  const user=await db.prepare('SELECT username,salt,verifier,password_scheme,retry_at,recovery_digest FROM accounts WHERE username=?')
    .bind(username).first();
  const error=await passwordError(db,user,password,env);
  if(error)return error;
  const {code,digest}=await createRecoveryCode();
  const saved=await db.prepare(`UPDATE accounts SET recovery_digest=?
    WHERE username=? AND salt=? AND recovery_digest IS ? RETURNING username`)
    .bind(digest,username,user.salt,user.recovery_digest).first();
  return saved?json({recoveryCode:code}):json({erro:'Os dados da conta mudaram em outra aba. Tente novamente.'},409);
}

async function sendPasswordReset(db,env,lookup,identifier){
  const condition=lookup==='username'?'username=?':'email=?';
  const account=await db.prepare(`SELECT username,email FROM accounts WHERE ${condition}`).bind(identifier).first();
  const email=account?.email;
  if(!email||!validEmail(email))return 'sem endereco elegivel';

  const now=Date.now();
  const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
  const descope=Boolean(env.DESCOPE_PROJECT_ID);
  const lifetime=descope?descopeResetLifetime:resetLifetime;
  const cooldown=descope?descopeResetCooldown:resetCooldown;
  const digest=await ownerDigest(descope?'descope:'+token:token);
  const reserved=await db.prepare(`INSERT INTO account_password_resets(digest,username,expires)
    SELECT ?, a.username, ? FROM accounts a
    WHERE a.username=? AND a.email=? AND NOT EXISTS (
      SELECT 1 FROM account_password_resets p WHERE p.username=a.username AND p.expires>?
    ) RETURNING username`).bind(digest,now+lifetime,account.username,email,now+lifetime-cooldown).first();
  if(!reserved)return 'pedido recente ou conta alterada';
  await db.prepare(`DELETE FROM account_password_resets WHERE rowid IN (
    SELECT rowid FROM account_password_resets WHERE expires<=? ORDER BY expires LIMIT 100
  ) RETURNING digest`).bind(now).all();

  if(descope){
    const redirectUrl=new URL(resetSite);
    redirectUrl.searchParams.set('recuperacao','descope');
    redirectUrl.searchParams.set('estado',token);
    const response=await requestDescope(env,'signup-in/email',{loginId:email,redirectUrl:redirectUrl.href});
    await response.body?.cancel();
    return response.ok?'aceito pelo Descope':'Descope rejeitou com HTTP '+response.status;
  }
  const link=resetSite+'#redefinir-senha/'+token;
  const response=await fetch('https://api.brevo.com/v3/smtp/email',{
    method:'POST',
    headers:{'api-key':env.BREVO_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({
      sender:{name:'DeskDev',email:env.DESKDEV_RESET_FROM},
      to:[{email}],
      subject:'Redefina sua senha do DeskDev',
      textContent:'Use este link para escolher uma nova senha no DeskDev:\n\n'+link+
        '\n\nO link expira em 20 minutos. Se você não pediu a redefinição, ignore este e-mail.'
    }),
    signal:AbortSignal.timeout(8000)
  });
  await response.body?.cancel();
  return response.ok?'aceito pelo Brevo':'Brevo rejeitou com HTTP '+response.status;
}

async function passwordRecovery(request,db,env,url,action,context,session){
  const body=await bodyJson(request,2048);
  if(action==='recuperar-senha'){
    const byUsername=typeof body?.username==='string';
    const field=byUsername?'username':'email';
    const identifier=typeof body?.[field]==='string'?body[field].trim().toLowerCase():'';
    const validIdentifier=byUsername?validAccountUsername(identifier):validEmail(identifier);
    if(!validIdentifier)
      throw new Invalid(byUsername?'Informe seu nome de usuário no DeskDev.':'Informe o e-mail cadastrado na sua conta.');
    if(!canSendRecoveryEmail(env))
      return json({erro:'O envio de recuperação está temporariamente indisponível. Tente mais tarde.'},503);
    const reference=crypto.randomUUID().replaceAll('-','').slice(0,12);
    // Keep the same public response for requests with and without a matching account.
    const send=sendPasswordReset(db,env,field,identifier)
      .then(result=>console.info('DeskDev: recuperação por e-mail',reference,result))
      .catch(()=>console.error('DeskDev: recuperação por e-mail',reference,'falha interna'));
    if(context?.waitUntil)context.waitUntil(send);
    else await send;
    return json({ok:true,reference},202);
  }

  const byDevice=body?.device===true;
  const byCode=typeof body?.code==='string';
  const byDescope=!byDevice&&!byCode&&typeof body?.descopeToken==='string';
  const credential=byCode?body.code.replace(/[\s-]/g,'').toLowerCase():byDescope?body.state:body?.token;
  const error=byDevice?'Use uma sessão iniciada com senha nos últimos 15 minutos em uma conta que ainda não tem código de recuperação.':
    byCode?'Código inválido ou já usado. Confira o código que você guardou.':
    'Este link expirou ou já foi usado. Solicite outro.';
  if(byDevice){
    if(!session)return json({erro:'Abra Meu perfil em um dispositivo em que você já entrou no DeskDev.'},401);
  }else{
    const expected=byCode?/^[a-f0-9]{32}$/:/^[a-f0-9]{64}$/;
    if(typeof credential!=='string'||!expected.test(credential))throw new Invalid(error);
  }
  if(!validPassword(body?.password))
    throw new Invalid('Use uma senha de 10 a 128 caracteres.');
  if(byDescope&&(!env.DESCOPE_PROJECT_ID||!/^[A-Za-z0-9._~-]{16,512}$/.test(body.descopeToken)))
    throw new Invalid(error);

  const digest=await ownerDigest(byDevice?session:byDescope?'descope:'+credential:credential);
  const filter=byDevice?deviceRecoveryFilter:
    byCode?'recovery_digest=?':'username=(SELECT username FROM account_password_resets WHERE digest=? AND expires>?)';
  const args=()=>byDevice?deviceRecoveryArgs(digest):byCode?[digest]:[digest,Date.now()];
  const active=await db.prepare(`SELECT email,salt,password_scheme FROM accounts WHERE ${filter}`).bind(...args()).first();
  if(!active)return json({erro:error},byDevice?403:400);
  const replacement=await createRecoveryCode();
  const salt=crypto.randomUUID();
  const pepper=env.DESKDEV_PASSWORD_PEPPER;
  if(active.password_scheme===2&&!pepper)throw new Error('Proteção de senha indisponível.');
  const passwordVerifier=await verifier(body.password,salt,pepper);
  if(byDescope){
    const response=await requestDescope(env,'verify',{token:body.descopeToken});
    if(!response.ok){
      await response.body?.cancel();
      if(response.status===429||response.status>=500)
        return json({erro:'A verificação por e-mail está indisponível agora. Tente novamente em instantes.'},503);
      return json({erro:error},400);
    }
    const {user}=await response.json();
    if(!active.email||user?.verifiedEmail!==true||user.test===true||
      typeof user.email!=='string'||user.email.toLowerCase()!==active.email)return json({erro:error},400);
  }
  const updated=await db.prepare(`UPDATE accounts SET salt=?,verifier=?,password_scheme=?,failures=0,retry_at=0,recovery_digest=?
    WHERE ${filter} AND salt=? AND email IS ? RETURNING username`)
    .bind(salt,passwordVerifier,pepper?2:1,replacement.digest,...args(),active.salt,active.email).first();
  if(!updated)return json({erro:error},byDevice?403:400);
  return json({ok:true,recoveryCode:replacement.code},200,{'Set-Cookie':cookie('',url,0)});
}

async function professionalProfile(request,db,url,session){
  const username=session && (await identity(db,'',session)).username;
  if(!username)return json({erro:'Entre para acessar seu perfil.'},401);
  if(request.method==='GET'){
    const row=await db.prepare(`SELECT profile,profile_version,email,avatar IS NOT NULL AS has_avatar,
      (${deviceRecoveryFilter}) AS device_recovery FROM accounts WHERE username=?`)
      .bind(...deviceRecoveryArgs(await ownerDigest(session)),username).first();
    return json({profile:JSON.parse(row.profile),version:row.profile_version,email:row.email,hasAvatar:Boolean(row.has_avatar),
      recuperacaoDispositivo:Boolean(row.device_recovery)});
  }
  if(request.method!=='POST'||request.headers.get('Origin')!==url.origin)return json({erro:'Operação indisponível.'},403);
  const body=await bodyJson(request);
  if(!body?.profile||!Number.isSafeInteger(body.version))throw new Invalid('Reabra o perfil e tente novamente.');
  const input=body.profile;
  const role=choice(input,'role',['dev','empresa']);
  const profile={role,name:text(input,'name',80)};
  for(const [key,limit] of Object.entries({headline:100,location:80,about:1600,skills:350,experience:2000,education:1200,website:240})){
    profile[key]=text(input,key,limit,0);
  }
  if(profile.website){
    const link=URL.parse(profile.website);
    if(link?.protocol!=='https:'||link.username||link.password)throw new Invalid('Informe um site ou portfólio que comece com https://.');
  }
  const changePhoto=Object.hasOwn(body,'foto');
  const photo=changePhoto && body.foto!==null ? checkedPhoto(body.foto,160000) : null;
  const row=await db.prepare('UPDATE accounts SET profile=?,profile_version=profile_version+1,avatar=CASE WHEN ? THEN ? ELSE avatar END WHERE username=? AND profile_version=? RETURNING profile_version,avatar IS NOT NULL AS has_avatar').bind(JSON.stringify(profile),Number(changePhoto),photo,username,body.version).first();
  if(!row)return json({erro:'O perfil mudou em outra aba. Feche e abra Meu perfil para carregar a versão mais recente.'},409);
  return json({profile,version:row.profile_version,hasAvatar:Boolean(row.has_avatar)});
}

async function account(request,db,url,token,env,context) {
  if(url.pathname==='/api/conta/perfil')return professionalProfile(request,db,url,token);
  if(url.pathname.endsWith('/foto')){
    const user=token && (await identity(db,'',token)).username;
    if(!user)return json({erro:'Entre na sua conta para gerenciar a foto.'},401);
    if(request.method==='GET'){
      const row=await db.prepare('SELECT avatar FROM accounts WHERE username=?').bind(user).first();
      if(!row?.avatar)return json({erro:'Perfil sem foto.'},404);
      return new Response(Uint8Array.from(atob(row.avatar),c=>c.charCodeAt(0)),{headers:{...headers,'Content-Type':'image/jpeg','Cache-Control':'private, no-store'}});
    }
    if(request.method!=='POST'||request.headers.get('Origin')!==url.origin)return json({erro:'Operação indisponível.'},403);
    const {foto}=await bodyJson(request);
    if(foto===undefined)throw new Invalid('Escolha uma foto.');
    const avatar=foto===null?null:checkedPhoto(foto,160000);
    await db.prepare('UPDATE accounts SET avatar=?,profile_version=profile_version+1 WHERE username=? RETURNING username').bind(avatar,user).first();
    return json({hasAvatar:Boolean(avatar)});
  }
  if(request.method!=='POST' || request.headers.get('Origin')!==url.origin) return json({erro:'Operação indisponível.'},403);
  const action=url.pathname.split('/').pop();
  if(action==='sair'){
    if(token)await db.prepare('DELETE FROM account_sessions WHERE digest=? RETURNING digest').bind(await ownerDigest(token)).first();
    return json({ok:true},200,{'Set-Cookie':cookie('',url,0)});
  }
  if(action==='recuperar-senha'||action==='redefinir-senha')
    return passwordRecovery(request,db,env,url,action,context,token);
  if(action==='codigo-recuperacao')return replaceRecoveryCode(request,db,token,env);
  if(!['entrar','criar'].includes(action))return json({erro:'Operação indisponível.'},404);
  const body=await bodyJson(request,8192);
  let username=String(body?.username??'').trim().toLowerCase();
  const password=body?.password;
  const validName=validAccountUsername(username);
  if((!validName && (action==='criar'||!validEmail(username)))||!validPassword(password))
    throw new Invalid('Use um usuário de 3 a 32 caracteres e uma senha de 10 a 128 caracteres.');
  let checkedSalt;
  let recoveryCode;
  if(action==='criar'){
    const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
    if(!validEmail(email))throw new Invalid('Informe um e-mail válido para criar a conta.');
    const salt=crypto.randomUUID();
    const recovery=await createRecoveryCode();
    const pepper=env.DESKDEV_PASSWORD_PEPPER;
    const row=await db.prepare(`INSERT INTO accounts(username,owner_key,salt,verifier,password_scheme,email,recovery_digest)
      VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING username`)
      .bind(username,crypto.randomUUID(),salt,await verifier(password,salt,pepper),pepper?2:1,email,recovery.digest).first();
    if(!row)return json({erro:'O usuário ou e-mail já está cadastrado.'},409);
    checkedSalt=salt;
    recoveryCode=recovery.code;
  }else{
    const user=await db.prepare('SELECT username,salt,verifier,password_scheme,retry_at FROM accounts WHERE username=? OR email=?').bind(username,username).first();
    const error=await passwordError(db,user,password,env);
    if(error)return error;
    username=user.username;
    checkedSalt=user.salt;
  }
  const fresh=crypto.randomUUID().replaceAll('-','');
  const session=await db.prepare(`INSERT INTO account_sessions(digest,username,expires)
    SELECT ?,username,? FROM accounts WHERE username=? AND salt=? RETURNING digest`)
    .bind(await ownerDigest(fresh),Date.now()+sessionLifetimeSeconds*1000,username,checkedSalt).first();
  if(!session)return json({erro:'Usuário ou senha incorretos.'},401);
  if(token){
    await db.prepare('DELETE FROM account_sessions WHERE digest=? RETURNING digest').bind(await ownerDigest(token)).first();
  }
  return json({username,recoveryCode},200,{'Set-Cookie':cookie(fresh,url,sessionLifetimeSeconds)});
}

async function countUnreadProposals(db,owner){
  const row=await db.prepare('SELECT count(*) AS total FROM proposal_events WHERE recipient=? AND seen_at IS NULL').bind(owner).first();
  return row.total;
}

async function proposalConversation(db,body,username,owner){
  if(!Number.isSafeInteger(body.id)||body.id<1)throw new Invalid('Proposta inválida.');
  const row=await db.prepare(`
    SELECT p.id,p.sender,p.recipient,a.owner_key AS sender_owner
    FROM proposals p JOIN accounts a ON a.username=p.sender
    WHERE p.id=? AND (p.sender=? OR p.recipient=?)
  `).bind(body.id,username,owner).first();
  if(!row)return json({erro:'Conversas são privadas para os participantes da proposta.'},404);
  if(body.acao==='mensagem'){
    const message=text(body,'mensagem',1600);
    if(typeof body.submission!=='string'||! /^[a-f0-9-]{36}$/.test(body.submission))throw new Invalid('Identificador de mensagem inválido.');
    const recipient=row.sender===username?row.recipient:row.sender_owner;
    await db.prepare("INSERT INTO proposal_events(proposal_id,recipient,kind,body,submission) VALUES(?,?,'mensagem',?,?) ON CONFLICT(proposal_id,submission) DO NOTHING RETURNING id").bind(row.id,recipient,message,username+':'+body.submission).first();
    return json({ok:true},201);
  }
  if(body.acao!=='conversa')throw new Invalid('Operação indisponível.');
  const {results}=await db.prepare(`
    SELECT id,kind,body,created_at,recipient<>? AS mine
    FROM proposal_events WHERE proposal_id=? ORDER BY id DESC LIMIT 100
  `).bind(owner,row.id).all();
  if(results.length){
    await db.prepare('UPDATE proposal_events SET seen_at=? WHERE proposal_id=? AND recipient=? AND id<=? AND seen_at IS NULL RETURNING id')
      .bind(Date.now(),row.id,owner,results[0].id).first();
  }
  return json({eventos:results.reverse(),naoLidas:await countUnreadProposals(db,owner)});
}

async function proposals(request,db,url,session){
  const {username,owner}=await identity(db,'',session);
  if(!username)return json({erro:'Entre na sua conta para acessar propostas.'},401);
  if(request.method==='GET'){
    const {results}=await db.prepare(`
      SELECT p.id,p.listing_id AS listingId,COALESCE(json_extract(l.details,'$.titulo'),p.title) AS title,
        p.sender,p.amount,p.deadline,p.message,p.deliverables,p.support,
        p.recipient=? AS received,
        (SELECT count(*) FROM proposal_events e WHERE e.proposal_id=p.id AND e.recipient=? AND e.seen_at IS NULL) AS unread,
        CASE WHEN l.id IS NULL AND p.status='pendente' THEN 'encerrada' ELSE p.status END AS status
      FROM proposals p LEFT JOIN listings l ON l.id=p.listing_id
      WHERE p.sender=? OR p.recipient=? ORDER BY p.id DESC LIMIT 150
    `).bind(owner,owner,username,owner).all();
    return json({propostas:results,naoLidas:await countUnreadProposals(db,owner)});
  }
  if(request.method!=='POST'||request.headers.get('Origin')!==url.origin)
    return json({erro:'Operação indisponível.'},403);
  const body=await bodyJson(request,8192);
  if(body?.acao!==undefined)return proposalConversation(db,body,username,owner);
  if(body?.status!==undefined){
    const status=choice(body,'status',['aceita','recusada']);
    if(!Number.isSafeInteger(body.id)||body.id<1)throw new Invalid('Proposta inválida.');
    const updated=await db.prepare(`
      UPDATE proposals SET status=? WHERE id=? AND recipient=? AND status='pendente'
        AND EXISTS(SELECT 1 FROM listings WHERE id=listing_id)
      RETURNING id
    `).bind(status,body.id,owner).first();
    return updated?json(updated):json({erro:'Esta proposta não está disponível para decisão.'},409);
  }
  if(!Number.isSafeInteger(body?.listingId)||body.listingId<1||!Number.isSafeInteger(body.amount)||body.amount<1||body.amount>100000000)
    throw new Invalid('Informe um valor entre R$ 0,01 e R$ 1.000.000.');
  const deadline=text(body,'deadline',120);
  const message=text(body,'message',1600,10);
  const deliverables=text(body,'deliverables',800,0);
  const support=text(body,'support',280,0);
  const created=await db.prepare(`
    INSERT INTO proposals (listing_id,title,recipient,sender,amount,deadline,message,deliverables,support)
    SELECT id,json_extract(details,'$.titulo'),owner_key,?,?,?,?,?,?
    FROM listings WHERE id=? AND kind='pedidos' AND owner_key<>?
      AND EXISTS(SELECT 1 FROM accounts WHERE owner_key=listings.owner_key)
    ON CONFLICT(listing_id,sender) DO NOTHING RETURNING id
  `).bind(username,body.amount,deadline,message,deliverables,support,body.listingId,owner).first();
  return created?json(created,201):json({erro:'Este pedido não aceita uma nova proposta desta conta.'},409);
}

async function api(request, env, url, context) {
  const {pathname} = url;
  const method = request.method;
  const db = env.DB;
  if (!db) return json({erro: 'Banco de dados indisponível.'}, 503);
  if(!['GET','POST','PATCH','DELETE'].includes(method))return json({erro:'Operação indisponível.'},405);
  if(method!=='GET'&&request.headers.get('Origin')!==url.origin)
    return json({erro:'Abra o DeskDev para fazer esta ação.'},403);
  const policy=ratePolicy(method,pathname);
  if(policy){
    const blocked=await checkRateLimit(request,env,context,policy);
    if(blocked)return blocked;
  }

  let token = ownerCookie(request);
  const session=request.headers.get('Cookie')?.match(/(?:^|;\s*)deskdev_session=([a-f0-9]{32})(?:;|$)/)?.[1];
  if(pathname==='/api/propostas')return proposals(request,db,url,session);
  if(pathname.startsWith('/api/conta/'))return account(request,db,url,session,env,context);
  if (pathname === '/api/publicacoes' && method === 'GET') {
    const fresh = !token;
    if (fresh) token = crypto.randomUUID().replaceAll('-', '');
    const {owner,username,hasAvatar=false} = await identity(db,token,session);
    const {results} = await db.prepare("SELECT id, kind, owner_key, json_remove(details, '$.foto') AS details, json_type(details,'$.foto') IS NOT NULL AS has_photo, EXISTS(SELECT 1 FROM accounts WHERE owner_key=listings.owner_key) AS accepts_proposals, created_at FROM listings ORDER BY id DESC").all();
    const groups = {pedidos: [], servicos: []};
    for (const row of results) groups[row.kind].push(listing(row, owner));
    const secure = url.protocol === 'https:' ? '; Secure' : '';
    const propostasNaoLidas=username?await countUnreadProposals(db,owner):0;
    return json({...groups,username,hasAvatar,propostasNaoLidas,
      recuperacaoEmail:canSendRecoveryEmail(env)}, 200, fresh ? {'Set-Cookie': 'deskdev_owner=' + token + '; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax' + secure} : {});
  }

  const match = pathname.match(/^\/api\/(pedidos|servicos)(?:\/(\d+)(\/(?:contato|foto|edicao))?)?$/);
  if (!match) return json({erro: 'Endereço indisponível.'}, 404);
  const [, kind, rawId, contactPath] = match;
  if (!kinds.includes(kind)) return json({erro: 'Endereço indisponível.'}, 404);
  const id = Number(rawId);
  if (rawId && (!Number.isSafeInteger(id) || id < 1)) return json({erro: 'Publicação indisponível.'}, 404);
  if (contactPath === '/foto' && method === 'GET') {
    const row = await db.prepare("SELECT json_extract(details, '$.foto') AS photo FROM listings WHERE id = ? AND kind = ?").bind(id,kind).first();
    if (!row?.photo) return json({erro:'Foto indisponível.'},404);
    const bytes = Uint8Array.from(atob(row.photo), char => char.charCodeAt(0));
    return new Response(bytes,{headers:{...headers,'Content-Type':'image/jpeg','Cache-Control':'no-store'}});
  }
  if (contactPath === '/contato' && method === 'GET') {
    const row = await db.prepare('SELECT contact FROM listings WHERE id = ? AND kind = ?').bind(id, kind).first();
    return row ? json({contato: row.contact}) : json({erro: 'Esta publicação foi encerrada ou removida.'}, 404);
  }
  if(contactPath==='/edicao'&&(method==='GET'||method==='PATCH')){
    if(method==='PATCH'&&request.headers.get('Origin')!==url.origin)
      return json({erro:'Abra o DeskDev para fazer esta ação.'},403);
    if(!token&&!session)return json({erro:'Entre na conta ou abra a publicação no navegador onde ela foi criada.'},403);
    return editListing(request,db,kind,id,await identity(db,token,session));
  }
  if (!((method === 'POST' && !rawId) || (method === 'DELETE' && rawId && !contactPath))) {
    return json({erro: 'Operação indisponível.'}, 405);
  }
  if (request.headers.get('Origin') !== url.origin) return json({erro: 'Abra o DeskDev para fazer esta ação.'}, 403);
  if (!token) return json({erro: 'Ative os cookies e recarregue a página para gerenciar suas publicações.'}, 403);
  const {owner,username} = await identity(db,token,session);
  if (method === 'DELETE') {
    const row = await db.prepare('DELETE FROM listings WHERE id = ? AND kind = ? AND owner_key = ? RETURNING id').bind(id, kind, owner).first();
    return row ? json({id}) : json({erro: 'A publicação não está disponível para este navegador.'}, 404);
  }
  const {contato, ...details} = validate(kind, await bodyJson(request));
  const submission = request.headers.get('Idempotency-Key');
  if (!submission || !/^[0-9a-f-]{36}$/.test(submission)) throw new Invalid('Recarregue a página antes de publicar.');
  const row = await db.prepare(`INSERT INTO listings (kind, owner_key, details, contact, created_at, submission)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (owner_key, kind, submission) DO UPDATE SET submission = excluded.submission
    RETURNING ${listingFields}`).bind(kind, owner, JSON.stringify(details), contato, Date.now(), submission).first();
  return json(listing({...row,accepts_proposals:Boolean(username)},owner),201);
}

export default {
  async fetch(request, env, context) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await api(request, env, url, context);
      } catch (error) {
        if (error instanceof Invalid) return json({erro: error.message}, 400);
        console.error('DeskDev: falha interna ao processar a solicitação.', error?.name);
        return json({erro: 'Não foi possível concluir agora. Tente novamente.'}, 503);
      }
    }
    const asset = Object.hasOwn(assets, url.pathname) && assets[url.pathname];
    if (!asset) return new Response('Página indisponível.', {status: 404, headers});
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, {status: 405, headers});
    return new Response(request.method === 'HEAD' ? null : asset.body, {
      headers: {...headers, 'Content-Type': asset.type, 'Cache-Control': 'no-cache'},
    });
  },
};
