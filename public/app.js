(function(){
  var $=function(s,r){return (r||document).querySelector(s)};
  var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  function el(tag,props,kids){
    var n=document.createElement(tag);
    if(props){for(var k in props){var v=props[k];
      if(k==='class')n.className=v;
      else if(k==='text')n.textContent=v;
      else if(v!==false&&v!=null)n.setAttribute(k,v===true?'':v);}}
    (kids||[]).forEach(function(c){if(c==null||c===false)return;n.append(c.nodeType?c:document.createTextNode(c));});
    return n;
  }
  function norm(s){return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');}
  var ICON={
    arrow:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
    back:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6"/></svg>',
    bm:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3.5h11v17L12 16.5l-5.5 4z"/></svg>'
  };
  function icon(n){var s=document.createElement('span');s.className='ic';s.innerHTML=ICON[n];return s;}

  /* ---------- dados ---------- */
  var SERVICOS=['Site institucional','Loja virtual','Landing page','Agendamento online','Ajustes e manutenção','App mobile','Automação e integrações','SEO e desempenho'];
  var ORCAMENTOS=['Até R$ 500','R$ 500 a R$ 1.500','R$ 1.500 a R$ 5.000','Acima de R$ 5.000','A combinar'];
  var ORC_RANK={'A combinar':0,'Até R$ 500':1,'R$ 500 a R$ 1.500':2,'R$ 1.500 a R$ 5.000':3,'Acima de R$ 5.000':4};
  const siteStatusLabels={novo:'Projeto novo',existente:'Site ou sistema existente',indefinido:'A definir'};
  var NEGOCIOS=['Padaria','Salão de beleza','Barbearia','Clínica','Restaurante','Loja de roupas','Academia','Escritório contábil','Pet shop','Oficina mecânica'];
  var ACCENTS=[
    {id:'vermelho',nome:'Vermelho',sw:'#DC2A1A'},
    {id:'cobalto',nome:'Cobalto',sw:'#2448E0'},
    {id:'verde',nome:'Pinheiro',sw:'#0E7A4F'},
    {id:'rosa',nome:'Amora',sw:'#C2255C'},
    {id:'violeta',nome:'Violeta',sw:'#6D3FD0'}
  ];
  var DAY=86400000;
  var KEY='deskdev:preferencias';
  function load(){try{return JSON.parse(localStorage.getItem(KEY))||{};}catch(e){return {};}}
  var prefs=load();
  var store={
    accent: ACCENTS.some(function(a){return a.id===prefs.accent;}) ? prefs.accent : 'violeta',
    theme: ['light','dark'].includes(prefs.theme) ? prefs.theme : null,
    saved: Array.isArray(prefs.saved) ? prefs.saved : [],
    pedidos: [],
    servicos: []
  };
  function persist(){
    try{localStorage.setItem(KEY,JSON.stringify({accent:store.accent,theme:store.theme,saved:store.saved}));}catch(e){}
  }
  function allPedidos(){return store.pedidos;}
  function allServicos(){return store.servicos;}
  function findPedido(id){return allPedidos().filter(function(p){return p.id===id;})[0];}

  /* ---------- utilidades ---------- */
  var reduced=function(){return window.matchMedia('(prefers-reduced-motion: reduce)').matches;};
  var mqMobile=window.matchMedia('(max-width:900px)');
  function ago(ts){
    var m=Math.round((Date.now()-ts)/60000);
    if(m<2)return 'agora';
    if(m<60)return 'há '+m+' min';
    var h=Math.round(m/60);
    if(h<24)return 'há '+h+' h';
    var d=Math.round(h/24);
    return d===1?'há 1 dia':'há '+d+' dias';
  }
  function isNew(p){return Date.now()-p.ts<DAY;}
  function isRemote(p){return norm(p.local).indexOf('remot')>-1;}
  function money(n){return 'R$ '+Number(n).toLocaleString('pt-BR');}
  var toastTimer;
  function toast(msg){var t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(function(){t.classList.remove('show');},3200);}
  function flash(btn,txt){var old=btn.dataset.old||btn.textContent;btn.dataset.old=old;btn.textContent=txt;setTimeout(function(){btn.textContent=old;},1600);}
  function copy(text,btn,node){
    (async function(){
      try{await navigator.clipboard.writeText(text);flash(btn,'Copiado');}
      catch(e){var r=document.createRange();r.selectNodeContents(node);var s=window.getSelection();s.removeAllRanges();s.addRange(r);flash(btn,'Selecionado');}
    })();
  }
  function fillSelect(sel,list,placeholder){
    if(placeholder!==undefined)sel.append(el('option',{value:'',text:placeholder}));
    list.forEach(function(v){sel.append(el('option',{value:v,text:v}));});
  }
  function initials(t,two){
    var w=String(t).replace(/[^A-Za-zÀ-ÿ ]/g,'').split(/\s+/).filter(Boolean);
    if(!w.length)return '?';
    if(two&&w.length>1)return (w[0][0]+w[1][0]).toUpperCase();
    return w[0].slice(0,2).toUpperCase();
  }
  function variant(key){var h=0,s=String(key);for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return ['lg-a','lg-b','lg-c'][h%3];}
  function logo(text,key,size,two){
    var n=el('span',{class:'logo '+variant(key),'aria-hidden':'true',text:initials(text,two)});
    if(size)n.style.setProperty('--s',size+'px');
    return n;
  }
  function go(h){if(location.hash==='#'+h)route(true);else location.hash=h;}

  /* ---------- peças ---------- */
  function photoView(item,kind,caption){
    if(!item.hasPhoto)return null;
    return el('figure',{class:'example-photo'},[
      el('img',{src:'/api/'+kind+'/'+item.id+'/foto',alt:caption,loading:'lazy'}),
      el('figcaption',{text:caption})
    ]);
  }
  async function preparePhoto(file,edge=1000,limit=720000){
    if(!file || !file.size)return undefined;
    if(file.size>10000000 || !['image/jpeg','image/png','image/webp'].includes(file.type)){
      throw new Error('Escolha uma foto JPG, PNG ou WebP de até 10 MB.');
    }
    let image;
    try{image=await createImageBitmap(file);}catch{throw new Error('Não foi possível ler a foto. Escolha outra imagem.');}
    try{
      const canvas=document.createElement('canvas');
      const ratio=Math.min(1,edge/Math.max(image.width,image.height));
      canvas.width=Math.max(1,Math.round(image.width*ratio));
      canvas.height=Math.max(1,Math.round(image.height*ratio));
      const context=canvas.getContext('2d');
      context.fillStyle='#fff';
      context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(image,0,0,canvas.width,canvas.height);
      for(const quality of [.82,.65,.45,.3]){
        const encoded=canvas.toDataURL('image/jpeg',quality).split(',')[1];
        if(encoded && encoded.length<=limit)return encoded;
      }
      throw new Error('Escolha uma imagem menor para publicar.');
    }finally{image.close();}
  }
  function contactBox(){
    return el('div',{class:'contact',hidden:true});
  }
  function revealBtn(box,kind,id){
    var b=el('button',{class:'btn btn-solid',type:'button','aria-expanded':'false',text:'Ver contato'});
    b.addEventListener('click',async function(){
      if(!box.hidden){
        box.hidden=true;
        b.setAttribute('aria-expanded','false');
        b.textContent='Ver contato';
        return;
      }
      b.disabled=true;
      try{
        var data=await api('/'+kind+'/'+id+'/contato');
        var code=el('code',{text:data.contato});
        var copyBtn=el('button',{class:'btn btn-sm',type:'button',text:'Copiar'});
        copyBtn.addEventListener('click',function(){copy(data.contato,copyBtn,code);});
        box.replaceChildren(el('span',{class:'lbl',text:'contato'}),code,copyBtn);
        box.hidden=false;
        b.setAttribute('aria-expanded','true');
        b.textContent='Ocultar contato';
      }catch(error){toast(error.message);}
      finally{b.disabled=false;}
    });
    return b;
  }
  function isSaved(id){return store.saved.indexOf(id)>-1;}
  function bmButton(id){
    var b=el('button',{class:'bm',type:'button','data-save':id,'aria-pressed':String(isSaved(id)),'aria-label':isSaved(id)?'Remover dos salvos':'Salvar vaga'});
    b.append(icon('bm'));
    b.addEventListener('click',function(){toggleSave(id);});
    return b;
  }
  function toggleSave(id){
    var i=store.saved.indexOf(id);
    if(i>-1)store.saved.splice(i,1);else store.saved.push(id);
    persist();syncSaved();
    if(fil().salvas)renderPedidos();
  }
  function syncSaved(){
    $$('[data-save]').forEach(function(b){
      var id=Number(b.dataset.save),on=isSaved(id);
      b.setAttribute('aria-pressed',String(on));
      if(b.classList.contains('bm'))b.setAttribute('aria-label',on?'Remover dos salvos':'Salvar vaga');
      var l=$('.lbl',b);if(l)l.textContent=on?'Salva':'Salvar';
    });
    $('#chip-salvas').textContent='Salvas ('+store.saved.length+')';
  }

  /* ---------- vagas (lista + detalhe) ---------- */
  var sel=null,detailFor=null;
  function fil(){
    return {q:$('#f-q').value.trim(),loc:$('#f-loc').value.trim(),serv:$('#f-serv').value,orc:$('#f-orc').value,sort:$('#f-sort').value,
      remoto:$('#chip-remoto').getAttribute('aria-pressed')==='true',novas:$('#chip-novas').getAttribute('aria-pressed')==='true',salvas:$('#chip-salvas').getAttribute('aria-pressed')==='true'};
  }
  function clearFilters(){
    $('#f-q').value='';$('#f-loc').value='';$('#f-serv').value='';$('#f-orc').value='';$('#f-sort').value='recentes';
    ['#chip-remoto','#chip-novas','#chip-salvas'].forEach(function(s){$(s).setAttribute('aria-pressed','false');});
  }
  function filtered(){
    var f=fil();
    var list=allPedidos().filter(function(p){
      if(f.serv&&p.servico!==f.serv)return false;
      if(f.orc&&p.orcamento!==f.orc)return false;
      if(f.remoto&&!isRemote(p))return false;
      if(f.novas&&!isNew(p))return false;
      if(f.salvas&&!isSaved(p.id))return false;
      if(f.loc&&norm(p.local).indexOf(norm(f.loc))<0)return false;
      if(f.q){
        var hay=norm([p.titulo,p.descricao,p.entregasEsperadas,p.tipoNegocio,p.servico].join(' '));
        if(!norm(f.q).split(/\s+/).filter(Boolean).every(function(w){return hay.indexOf(w)>-1;}))return false;
      }
      return true;
    });
    if(f.sort==='orcamento')list.sort(function(a,b){return (ORC_RANK[b.orcamento]-ORC_RANK[a.orcamento])||(b.ts-a.ts);});
    return list;
  }
  function jobItem(p){
    var btn=el('button',{class:'job-link',type:'button',text:p.titulo});
    btn.addEventListener('click',function(){select(p.id,true);});
    return el('li',{class:'jitem','data-id':p.id,'aria-current':String(p.id===sel)},[
      logo(p.tipoNegocio,p.id),
      el('div',{class:'j-main'},[
        el('h3',{class:'j-title'},[btn]),
        el('p',{class:'j-co',text:p.tipoNegocio+' · '+p.local}),
        el('p',{class:'j-meta',text:p.orcamento+' · '+p.prazo}),
        el('div',{class:'j-foot'},[
          isNew(p)&&el('span',{class:'badge badge-new',text:'Novo'}),
          el('span',{text:ago(p.ts)}),

          p.mine&&el('span',{class:'badge badge-mine',text:'seu pedido'})
        ])
      ]),
      bmButton(p.id)
    ]);
  }
  function renderPedidos(){
    var f=fil(),list=filtered(),ul=$('#jlist');
    ul.replaceChildren();
    var active=!!(f.q||f.loc||f.serv||f.orc||f.remoto||f.novas||f.salvas);
    $('#f-clear').hidden=!active;
    $('#pedidos-count').textContent=list.length+(list.length===1?' vaga':' vagas')+(active?' com esses filtros':' abertas');
    if(!list.some(function(p){return p.id===sel;}))sel=list.length?list[0].id:null;
    if(!list.length){
      var clear=el('button',{class:'btn btn-sm',type:'button',text:'Limpar filtros'});
      clear.addEventListener('click',function(){clearFilters();renderPedidos();});
      ul.append(el('li',{class:'empty'},[el('p',{text:active?'Nenhuma vaga corresponde à busca.':'Ainda não há vagas abertas.'}),active&&clear]));
    }else list.forEach(function(p){ul.append(jobItem(p));});
    if(sel!==detailFor)renderDetail();
    syncSaved();
  }
  function select(id,open){
    sel=id;
    $$('#jlist .jitem').forEach(function(li){li.setAttribute('aria-current',String(Number(li.dataset.id)===id));});
    renderDetail();
    var d=$('#detail');d.scrollTop=0;
    if(open&&mqMobile.matches){
      $('#board').dataset.view='detail';
      $('#board').scrollIntoView({block:'start'});
    }
  }
  function renderDetail(){
    var box=$('#detail');box.replaceChildren();
    detailFor=sel;
    var p=findPedido(sel);
    if(!p){box.append(el('div',{class:'d-empty'},[el('code',{text:'$ selecione uma vaga'}),el('p',{text:'Os detalhes do pedido aparecem aqui.'})]));return;}
    const currentSite=publicPortfolio(p.siteAtual);
    var contact=contactBox();
    var save=el('button',{class:'btn','data-save':p.id,type:'button','aria-pressed':String(isSaved(p.id))},[icon('bm'),el('span',{class:'lbl',text:isSaved(p.id)?'Salva':'Salvar'})]);
    save.addEventListener('click',function(){toggleSave(p.id);});
    var acts=[revealBtn(contact,'pedidos',p.id),save];
    if(p.acceptsProposals&&!p.mine){
      const offer=el('button',{class:'btn',type:'button',text:'Enviar proposta'});
      offer.onclick=function(){
        if(accountName)openProposals(p);
        else{setAccountMode(false);accountDialog.showModal();$('#account-message').textContent='Entre para enviar uma proposta.';}
      };
      acts.push(offer);
    }
    if(p.mine){
      var close=el('button',{class:'btn',type:'button',text:'Encerrar pedido'});
      close.addEventListener('click',function(){closePedido(p.id,close);});
      acts.push(close);
    }
    var back=el('button',{class:'back',type:'button'},[icon('back'),'Voltar às vagas']);
    back.addEventListener('click',function(){
      $('#board').dataset.view='list';
      var cur=$('#jlist .jitem[aria-current="true"] .job-link');
      if(cur){cur.focus({preventScroll:true});cur.scrollIntoView({block:'center'});}
    });
    var sim=allPedidos().filter(function(x){return x.id!==p.id&&x.servico===p.servico;});
    if(!sim.length)sim=allPedidos().filter(function(x){return x.id!==p.id&&x.tipoNegocio===p.tipoNegocio;});
    sim=sim.slice(0,3);
    var simSec=null;
    if(sim.length){
      var ul=el('ul',{class:'sim'});
      sim.forEach(function(x){
        var b=el('button',{type:'button'},[logo(x.tipoNegocio,x.id,36),el('span',{},[el('b',{text:x.titulo}),el('small',{text:x.tipoNegocio+' · '+x.local})])]);
        b.addEventListener('click',function(){select(x.id,false);});
        ul.append(el('li',{},[b]));
      });
      simSec=el('div',{class:'d-sec'},[el('h4',{text:'Pedidos parecidos'}),ul]);
    }
    function fact(l,v){return el('div',{},[el('dt',{text:l}),el('dd',{text:v})]);}
    box.append(
      el('div',{class:'d-head'},[
        back,
        el('div',{class:'d-id'},[
          logo(p.tipoNegocio,p.id,56),
          el('div',{},[
            el('h2',{class:'d-title',text:p.titulo}),
            el('p',{class:'d-co',text:p.tipoNegocio+' · '+p.local+(isRemote(p)?'':' · presencial ou híbrido')}),
            el('div',{class:'d-meta'},[
              el('span',{class:'st',text:'aberto'}),el('span',{text:'#'+p.id}),el('span',{text:ago(p.ts)}),
              isNew(p)&&el('span',{class:'badge badge-new',text:'Novo'}),

              p.mine&&el('span',{class:'badge badge-mine',text:'seu pedido'})
            ])
          ])
        ]),
        el('div',{class:'d-act'},acts),
        contact
      ]),
      el('div',{class:'d-body'},[
        el('dl',{class:'facts'},[fact('Serviço',p.servico),fact('Orçamento',p.orcamento),fact('Prazo',p.prazo),fact('Local',p.local),fact('Modalidade',isRemote(p)?'Remoto':'Presencial ou híbrido'),fact('Publicado',ago(p.ts))]),
        el('div',{class:'d-sec'},[el('h4',{text:'Sobre o pedido'}),el('p',{text:p.descricao})]),
        p.estadoSite&&el('div',{class:'d-sec'},[
          el('h4',{text:'Situação atual'}),
          el('p',{text:siteStatusLabels[p.estadoSite]}),
          currentSite&&el('a',{href:currentSite.href,target:'_blank',rel:'noopener noreferrer',text:'Visitar o site informado'})
        ]),
        p.entregasEsperadas&&el('div',{class:'d-sec'},[el('h4',{text:'O que precisa estar pronto'}),el('p',{text:p.entregasEsperadas})]),
        !p.mine&&el('div',{class:'d-sec'},[el('h4',{text:'Como propor'}),el('p',{text:p.acceptsProposals?
          'Use “Enviar proposta” para informar o valor, o prazo, o que será entregue e o suporte oferecido.':
          'Use “Ver contato” para enviar uma proposta com o valor, o prazo e o que será entregue.'})]),
        photoView(p,'pedidos','Referência para '+p.titulo),
        simSec
      ])
    );
  }
  function closePedido(id,button){
    removeListing('pedidos',id,button,'Encerrar este pedido?','Pedido encerrado.');
  }
  /* ---------- empresa ---------- */
  function renderMine(){
    var ul=$('#mine-list');ul.replaceChildren();
    var mine=allPedidos().filter(function(p){return p.mine;});
    if(!mine.length){
      ul.append(el('li',{class:'empty'},[el('code',{text:'$ nenhum pedido ainda'}),el('p',{text:'Quando você publicar, o pedido aparece aqui e na busca dos devs.'})]));
      return;
    }
    mine.forEach(function(p){
      var view=el('a',{class:'btn btn-sm',href:directoryLink('dev',{pedido:p.id}),text:'Ver na busca'});
      var close=el('button',{class:'btn btn-sm',type:'button',text:'Encerrar'});
      close.addEventListener('click',function(){closePedido(p.id,close);});
      const proposals=p.acceptsProposals&&el('button',{class:'btn btn-sm',type:'button',text:'Propostas','aria-label':'Propostas para '+p.titulo});
      if(proposals)proposals.onclick=()=>openProposals(null,p.id);
      ul.append(el('li',{class:'mrow'},[
        logo(p.tipoNegocio,p.id,40),
        el('div',{class:'mr-main'},[el('p',{class:'mr-t',text:p.titulo}),el('p',{class:'mr-m',text:'#'+p.id+' · aberto · '+ago(p.ts)})]),
        el('div',{class:'mr-a'},[view,proposals,listingEditButton('pedidos',p),close])
      ]));
    });
  }
  function renderMini(){
    var ul=$('#mini-list');ul.replaceChildren();
    if(!allServicos().length)ul.append(el('li',{class:'empty',text:'Ainda não há anúncios de devs.'}));
    allServicos().slice(0,3).forEach(function(o){
      var b=el('button',{type:'button'},[logo(o.nome,o.id,40,true),el('span',{},[el('b',{text:o.titulo}),el('small',{text:o.nome+' · a partir de '+money(o.preco)})])]);
      b.addEventListener('click',function(){go('empresa-devs');});
      ul.append(el('li',{class:'mini'},[b]));
    });
  }

  /* ---------- devs ---------- */
  function devCard(o,managing=false){
    var contact=contactBox();
    var acts=[revealBtn(contact,'servicos',o.id)];
    if(o.mine){
      if(managing)acts.push(
        el('a',{class:'btn btn-sm',href:directoryLink('empresa-devs',{anuncio:o.id}),text:'Ver na busca'}),
        listingEditButton('servicos',o)
      );
      var rm=el('button',{class:'btn',type:'button',text:'Remover'});
      rm.addEventListener('click',function(){
        removeListing('servicos',o.id,rm,'Remover este anúncio?','Anúncio removido.');
      });
      acts.push(rm);
    }
    var link=(o.portfolio&&o.portfolio.indexOf('https://')===0)?el('a',{href:o.portfolio,target:'_blank',rel:'noopener noreferrer',text:'Portfólio'}):null;
    return el('article',{class:'dcard'},[
      el('div',{class:'dc-top'},[
        logo(o.nome,o.id,44,true),
        el('div',{},[el('p',{class:'dc-who',text:o.nome}),el('p',{class:'dc-sub',text:ago(o.ts)})]),

        o.mine&&el('span',{class:'badge badge-mine',style:'margin-left:auto',text:'seu anúncio'})
      ]),
      el('h3',{text:o.titulo}),
      el('p',{class:'d',text:o.descricao}),
      el('div',{class:'tags'},[el('span',{class:'tag tag-a',text:o.servico})].concat((o.stack||[]).map(function(s){return el('span',{class:'tag',text:s});}))),
      photoView(o,'servicos','Exemplo de trabalho de '+o.nome),
      el('div',{class:'dc-foot'},[
        el('div',{class:'price'},[el('small',{text:'a partir de'}),money(o.preco)]),
        el('div',{class:'pz'},['prazo médio',el('br'),o.prazo]),
        link
      ]),
      el('div',{class:'d-act'},acts),
      contact
    ]);
  }
  let linkedService=null;
  function renderDevs(){
    var q=$('#d-q').value.trim(),s=$('#d-serv').value;
    var list=allServicos().filter(function(o){
      if(linkedService&&o.id!==linkedService)return false;
      if(s&&o.servico!==s)return false;
      if(!q)return true;
      var hay=norm([o.nome,o.titulo,o.descricao,o.servico,(o.stack||[]).join(' ')].join(' '));
      return norm(q).split(/\s+/).filter(Boolean).every(function(w){return hay.indexOf(w)>-1;});
    });
    $('#devs-count').textContent=list.length+(list.length===1?' anúncio':' anúncios');
    var box=$('#devs-list');box.replaceChildren();
    if(!list.length)box.append(el('div',{class:'empty box',style:'grid-column:1/-1'},[el('code',{text:'$ nenhum dev encontrado'}),el('p',{text:'Tente outra tecnologia ou remova o filtro de serviço.'})]));
    else list.forEach(function(o){box.append(devCard(o));});
  }
  function renderMyAds(){
    var box=$('#my-ads');box.replaceChildren();
    var mine=allServicos().filter(function(p){return p.mine;});
    if(!mine.length){
      box.append(el('div',{class:'empty'},[el('code',{text:'$ nenhum anúncio ainda'}),el('p',{text:'Publique o formulário ao lado e seu anúncio aparece aqui e na busca das empresas.'})]));
      return;
    }
    var wrap=el('div',{style:'display:grid;gap:12px;padding:14px'});
    mine.forEach(function(o){wrap.append(devCard(o,true));});
    box.append(wrap);
  }


  function directoryLink(directory, params){
    const query=new URLSearchParams(params).toString();
    return '#'+directory+(query?'?'+query:'');
  }

  function renderHomeProjects(){
    const list=$('#home-project-list'), status=$('#home-project-status');
    const projects=allPedidos().slice(0,6);
    status.textContent=projects.length?'':'Ainda não há trabalhos abertos.';
    status.hidden=Boolean(projects.length);
    list.hidden=!projects.length;
    list.replaceChildren(...projects.map(p=>el('li',{},[
      el('a',{class:'home-project',href:directoryLink('dev',{pedido:p.id})},[
        el('p',{class:'home-project-category',text:p.servico}),
        el('h3',{text:p.titulo}),
        el('p',{text:p.local+' · '+p.orcamento})
      ])
    ])));
  }
  function renderAll(){renderPedidos();renderMine();renderMini();renderDevs();renderMyAds();renderHomeProjects();renderGlobalSearch();}

  /* ---------- conexão e formulários ---------- */
  var loaded=false,pending=0,revision=0,refreshing=false;
  var forms=[['#form-pedido','pedidos'],['#form-servico','servicos']];
  const listingEdits=new Map();

  async function api(path,options){
    var response;
    try{
      response=await fetch('/api'+path,Object.assign({signal:AbortSignal.timeout(15000)},options));
    }catch(error){throw new Error('A conexão com o DeskDev falhou. Tente novamente.');}
    var data=await response.json().catch(function(){return null;});
    if(!response.ok||!data)throw new Error(data?.erro||'Não foi possível acessar o DeskDev agora.');
    return data;
  }
  function syncForms(){
    forms.forEach(function(entry){
      var f=$(entry[0]);
      $('button[type=submit]',f).disabled=!loaded||f.getAttribute('aria-busy')==='true';
    });
  }
  var accountName=null, accountHasAvatar=false, createMode=false;
  var accountDialog=$('#account-dialog'), accountForm=$('#account-form');
  function setAccountMode(create){
    createMode=create;
    $('#signup-email').hidden=!create;
    $('#account-email').disabled=!create;
    $('#account-email').required=create;
    $('label[for="account-name"]').textContent=create?'Nome de usuário':'Usuário ou e-mail';
    $('#account-name').maxLength=create?32:254;
    if(create)$('#account-name').pattern='[A-Za-z0-9_.\\-]{3,32}';
    else $('#account-name').removeAttribute('pattern');
    $('#account-title').textContent=create?'Crie sua conta':'Entre na sua conta';
    $('#account-submit').textContent=create?'Criar conta':'Entrar';
    $('#account-switch').textContent=create?'Já tenho conta':'Criar conta';
    $('#account-password').autocomplete=create?'new-password':'current-password';
    $('#forgot-password').hidden=create;
    $('#account-message').textContent='';
  }
  function syncAccount(name,hasAvatar,updated=false){
    accountName=name;
    accountHasAvatar=Boolean(hasAvatar);
    $('#account-label').textContent=name?'Meu perfil':'Entrar';
    $('#signup-btn').hidden=Boolean(name);
    $('#footer-signup').hidden=Boolean(name);
    $('#profile-name').textContent=name?'@'+name:'';
    $$('.avatar-editor').forEach(function(editor){
      editor.hidden=!name;
      $('.avatar-remove',editor).hidden=!accountHasAvatar;
    });
    const url='/api/conta/foto?v='+Date.now();
    for(const img of [$('#nav-avatar'),$('#profile-image')]){
      if(img.id==='profile-image'&&!profileForm.hidden&&!updated)continue;
      img.hidden=!accountHasAvatar;
      if(!accountHasAvatar)img.removeAttribute('src');
      else if(updated||!img.hasAttribute('src'))img.src=url;
    }
  }
  $('#signup-btn').onclick=function(){setAccountMode(true);accountDialog.showModal();};
  $('#account-switch').onclick=function(){setAccountMode(!createMode);};
  $('#guest').onclick=function(){accountDialog.close();};
  accountDialog.addEventListener('close',function(){
    accountForm.reset();setAccountMode(false);

  });
  const recoveryDialog=$('#recovery-dialog'), recoveryRequest=$('#recovery-request'), recoveryReset=$('#recovery-reset');
  const recoveryMessage=$('#recovery-message'), recoveryMethod=$('#recovery-method'), recoveryLogin=$('#recovery-login');
  const recoveryCodeField=$('#recovery-code-field'), recoveryCodeInput=$('#recovery-code-input');
  const recoveryEmailStatus=$('#recovery-email-status'), recoveryEmailSubmit=$('button[type=submit]',recoveryRequest);
  const recoveryIdentifier=$('#recovery-email'), recoveryIdentity=$('#recovery-identity');
  let recoveryCredential={}, recoveryView=0, recoveryMode='email', emailRecoveryAvailable=null, sendingRecoveryEmail=false;
  function syncRecoveryMethod(){
    recoveryMethod.hidden=recoveryMode==='device';
    recoveryMethod.textContent=recoveryMode==='email'?'Tenho um código salvo':
      recoveryMode==='link'?'Solicitar outro link':'Usar e-mail cadastrado';
    recoveryEmailSubmit.disabled=sendingRecoveryEmail||emailRecoveryAvailable!==true;
    recoveryIdentity.disabled=sendingRecoveryEmail;
    recoveryEmailStatus.hidden=emailRecoveryAvailable===true;
    if(emailRecoveryAvailable===false)recoveryEmailStatus.textContent='O envio por e-mail está temporariamente indisponível.';
  }
  function setRecoveryIdentifier(byUsername){
    recoveryIdentifier.type=byUsername?'text':'email';
    recoveryIdentifier.name=byUsername?'username':'email';
    recoveryIdentifier.autocomplete=byUsername?'username':'email';
    recoveryIdentifier.maxLength=byUsername?32:254;
    recoveryIdentifier.value='';
    $('label[for="recovery-email"]').textContent=byUsername?'Nome de usuário':'E-mail cadastrado';
    $('#recovery-request-info').textContent=byUsername?'Informe seu usuário para enviar o link ao e-mail cadastrado na conta.':
      'Informe o e-mail cadastrado para receber um link de redefinição.';
    recoveryIdentity.textContent=byUsername?'Tentar pelo e-mail cadastrado':'Tentar pelo nome de usuário';
  }
  function openRecovery(mode='email',credential={}){
    recoveryView++;
    recoveryMode=mode;
    recoveryCredential=credential;
    recoveryRequest.reset();
    setRecoveryIdentifier(false);
    recoveryReset.reset();
    $('#recovery-title').textContent=mode==='link'||mode==='device'?'Escolha uma nova senha':'Recuperar senha';
    recoveryRequest.hidden=mode!=='email';
    recoveryReset.hidden=mode==='email';
    recoveryCodeField.hidden=mode!=='code';
    recoveryCodeInput.disabled=mode!=='code';
    $('#recovery-device-info').hidden=mode!=='device';
    recoveryLogin.textContent=mode==='device'?'Voltar ao perfil':'Voltar ao login';
    recoveryMessage.textContent='';
    syncRecoveryMethod();
    if(accountDialog.open)accountDialog.close();
    if(!recoveryDialog.open)recoveryDialog.showModal();
    $(mode==='code'?'#recovery-code-input':mode==='email'?'#recovery-email':'#recovery-password').focus();
  }
  $('#forgot-password').onclick=()=>openRecovery();
  recoveryIdentity.onclick=()=>{
    setRecoveryIdentifier(recoveryIdentifier.name==='email');
    recoveryMessage.textContent='';
    recoveryIdentifier.focus();
  };
  recoveryMethod.onclick=()=>openRecovery(recoveryMode==='email'?'code':'email');
  recoveryLogin.onclick=function(){
    recoveryDialog.close();
    if(recoveryMode==='device'&&accountName){openProfile();return;}
    setAccountMode(false);
    accountDialog.showModal();
  };
  recoveryDialog.addEventListener('close',function(){
    if(recoveryDialog.open)return;
    recoveryCredential={};
    recoveryReset.reset();
    recoveryRequest.reset();
  });
  recoveryDialog.addEventListener('submit',async function(event){
    event.preventDefault();
    const form=event.target;
    const resetting=form===recoveryReset;
    const submit=$('button[type=submit]',form);
    if(submit.disabled)return;
    const data=Object.fromEntries(new FormData(form));
    if(resetting&&data.password!==data.confirmation){
      recoveryMessage.textContent='As senhas precisam ser iguais.';
      $('#recovery-confirm').focus();
      return;
    }
    const view=recoveryView;
    const path=resetting?'/conta/redefinir-senha':'/conta/recuperar-senha';
    const credential=recoveryMode==='device'?{device:true}:recoveryMode==='link'?recoveryCredential:{code:data.code};
    const body=resetting?{...credential,password:data.password}:data;
    if(resetting)submit.disabled=recoveryLogin.disabled=recoveryMethod.disabled=true;
    else{
      sendingRecoveryEmail=true;
      syncRecoveryMethod();
    }
    recoveryMessage.textContent=resetting?'Salvando a nova senha…':'Solicitando o link…';
    try{
      const result=await api(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(resetting){syncAccount(null,false,true);refresh();}
      if(!recoveryDialog.open||view!==recoveryView)return;
      if(resetting){
        recoveryDialog.close();
        showRecoveryCode(result.recoveryCode,'reset');
      }else{
        recoveryMessage.textContent='Se os dados corresponderem à conta, enviaremos o link ao e-mail cadastrado. Confira também a caixa de spam.';
        if(result.reference)recoveryMessage.textContent+=' Referência do pedido '+result.reference+'.';
      }
    }catch(error){
      if(recoveryDialog.open&&view===recoveryView)recoveryMessage.textContent=error.message;
    }finally{
      if(resetting)submit.disabled=recoveryLogin.disabled=recoveryMethod.disabled=false;
      else{
        sendingRecoveryEmail=false;
        syncRecoveryMethod();
      }
    }
  });
  function openRecoveryLink(){
    const url=new URL(location.href);
    if(url.searchParams.get('recuperacao')==='descope'){
      const descopeToken=url.searchParams.get('t')??'';
      const state=url.searchParams.get('estado')??'';
      for(const key of ['recuperacao','t','estado'])url.searchParams.delete(key);
      history.replaceState(history.state,'',url.pathname+url.search+url.hash);
      const valid=/^[A-Za-z0-9._~-]{16,512}$/.test(descopeToken)&&/^[a-f0-9]{64}$/.test(state);
      openRecovery(valid?'link':'email',{descopeToken,state});
      if(!valid)recoveryMessage.textContent='Este link é inválido. Solicite outro pelo e-mail cadastrado.';
      return true;
    }
    const prefix='#redefinir-senha/';
    if(!location.hash.startsWith(prefix))return false;
    const token=location.hash.slice(prefix.length);
    history.replaceState(history.state,'',location.pathname+location.search);
    const valid=/^[a-f0-9]{64}$/.test(token);
    openRecovery(valid?'link':'email',{token});
    if(!valid)recoveryMessage.textContent='Este link é inválido. Solicite outro pelo e-mail cadastrado.';
    return true;
  }
  recoveryDialog.addEventListener('cancel',function(event){
    if($('button[type=submit]',recoveryReset).disabled)event.preventDefault();
  });
  const recoveryCodeDialog=$('#recovery-code-dialog'), recoveryCodeForm=$('#recovery-code-form');
  const recoveryCodeResult=$('#recovery-code-result'), recoveryCodeValue=$('#recovery-code-value');
  const recoveryCodeMessage=$('#recovery-code-message'), closeRecoveryCode=$('#close-recovery-code');
  let recoveryCodeSource='profile';
  function showRecoveryCode(code='',source='profile'){
    recoveryCodeSource=source;
    $('#recovery-code-title').textContent=source==='reset'?'Senha atualizada':'Código de recuperação';
    recoveryCodeForm.reset();
    recoveryCodeForm.hidden=Boolean(code);
    recoveryCodeResult.hidden=!code;
    recoveryCodeValue.textContent=code;
    recoveryCodeMessage.textContent='';
    if(!recoveryCodeDialog.open)recoveryCodeDialog.showModal();
    $(code?'#copy-recovery-code':'#recovery-current-password').focus();
  }
  $('#manage-recovery-code').onclick=()=>showRecoveryCode();
  $('#copy-recovery-code').onclick=async function(){
    try{
      await navigator.clipboard.writeText(recoveryCodeValue.textContent);
      recoveryCodeMessage.textContent='Código copiado.';
    }catch{recoveryCodeMessage.textContent='Selecione o código para copiar manualmente.';}
  };
  recoveryCodeForm.onsubmit=async function(event){
    event.preventDefault();
    const submit=$('button[type=submit]',recoveryCodeForm);
    if(submit.disabled)return;
    submit.disabled=closeRecoveryCode.disabled=true;
    recoveryCodeMessage.textContent='Gerando um código…';
    try{
      const result=await api('/conta/codigo-recuperacao',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(Object.fromEntries(new FormData(recoveryCodeForm)))
      });
      showRecoveryCode(result.recoveryCode);
    }catch(error){recoveryCodeMessage.textContent=error.message;}
    finally{submit.disabled=closeRecoveryCode.disabled=false;}
  };
  recoveryCodeDialog.addEventListener('cancel',function(event){
    if(closeRecoveryCode.disabled)event.preventDefault();
  });
  recoveryCodeDialog.addEventListener('close',function(){
    recoveryCodeValue.textContent='';
    recoveryCodeForm.reset();
    if(recoveryCodeSource==='signup')location.reload();
    if(recoveryCodeSource==='reset'){
      setAccountMode(false);
      accountDialog.showModal();
    }
  });
  const profileDialog=$('#profile-dialog'), profileForm=$('#profile-form');
  const deviceRecovery=$('#device-recovery');
  deviceRecovery.onclick=function(){
    profileDialog.close();
    openRecovery('device');
  };
  $('#account-btn').onclick=function(){
    if(accountName){openProfile();return;}
    setAccountMode(false);accountDialog.showModal();
  };
  const profileLabels={
    dev:{name:'Nome de exibição',headline:'Título profissional',about:'Sobre mim',skills:'Competências e tecnologias',experience:'Experiência e projetos',education:'Formação e cursos',website:'Portfólio'},
    empresa:{name:'Nome da empresa',headline:'Segmento de atuação',about:'Sobre a empresa',skills:'Especialidades',experience:'Projetos e realizações',education:'Certificações e reconhecimentos',website:'Site da empresa'}
  };
  let profileRecord=null, removePhoto=false, profileRequest=0;
  const photoInput=$('#pr-photo'), preview=$('#profile-image');
  function showPortrait(){
    preview.hidden=!accountHasAvatar;
    if(accountHasAvatar)preview.src='/api/conta/foto?v='+Date.now();
    else preview.removeAttribute('src');
  }
  function viewProfile(){
    const p=profileRecord?.profile||{}, labels=profileLabels[p.role]||profileLabels.dev;
    $('#professional-name').textContent=p.name||accountName;
    $('#professional-headline').textContent=p.headline||'';
    $('#profile-initial').textContent=initials(p.name||accountName,true);
    $('#profile-view').hidden=false;
    profileForm.hidden=true;
    deviceRecovery.hidden=!profileRecord?.recuperacaoDispositivo;
    const details=$('#professional-details'); details.replaceChildren();
    function section(title,content){
      if(content)details.append(el('section',{},[el('h4',{text:title}),typeof content==='string'?el('p',{text:content}):content]));
    }
    if(p.role)section('Tipo de perfil',p.role==='empresa'?'Empresa':'Desenvolvedor(a)');
    section('Localização',p.location);
    for(const field of ['about','skills','experience','education'])section(labels[field],p[field]);
    if(p.website)section(labels.website,el('a',{href:p.website,target:'_blank',rel:'noopener noreferrer',text:p.website}));
    section('E-mail da conta',profileRecord?.email);
    showPortrait();
  }
  async function openProfile(){
    const request=++profileRequest;
    profileRecord=null;viewProfile();profileDialog.showModal();
    $('#edit-profile').disabled=true;
    $('#profile-status').textContent='Carregando perfil…';
    try{
      const record=await api('/conta/perfil');
      if(request!==profileRequest)return;
      profileRecord=record;accountHasAvatar=record.hasAvatar;
      viewProfile();$('#edit-profile').disabled=false;$('#profile-status').textContent='';
    }catch(error){if(request===profileRequest)$('#profile-status').textContent=error.message;}
  }
  function labelProfile(){
    const labels=profileLabels[profileForm.elements.role.value];
    $$('[data-pr]',profileForm).forEach(node=>node.textContent=labels[node.dataset.pr]);
  }
  profileForm.elements.role.onchange=labelProfile;
  $('#edit-profile').onclick=function(){
    const p=profileRecord.profile;
    profileForm.reset();removePhoto=false;
    profileForm.elements.role.value=p.role||($('#panel-empresa').hidden?'dev':'empresa');
    for(const key of ['name','headline','location','about','skills','experience','education','website']){
      profileForm.elements[key].value=p[key]||(key==='name'?accountName:'');
    }
    labelProfile();
    $('#pr-remove').hidden=!accountHasAvatar;
    $('#profile-status').textContent='';
    $('#profile-view').hidden=true;profileForm.hidden=false;
    profileForm.elements.name.focus();
  };
  let previewVersion=0;
  photoInput.onchange=async function(){
    const version=++previewVersion;
    try{
      const foto=await preparePhoto(photoInput.files[0],320,160000);
      if(version!==previewVersion)return;
      removePhoto=false;
      if(foto){preview.src='data:image/jpeg;base64,'+foto;preview.hidden=false;}
      else showPortrait();
      $('#pr-remove').hidden=!foto&&!accountHasAvatar;$('#profile-status').textContent='';
    }catch(error){if(version===previewVersion){photoInput.value='';showPortrait();$('#profile-status').textContent=error.message;}}
  };
  $('#pr-remove').onclick=function(){previewVersion++;removePhoto=true;photoInput.value='';preview.hidden=true;$('#pr-remove').hidden=true;};
  $('#cancel-profile').onclick=function(){previewVersion++;$('#profile-status').textContent='';viewProfile();};
  profileForm.onsubmit=async function(event){
    event.preventDefault();
    const btn=$('button[type=submit]',profileForm);
    if(btn.disabled)return;
    btn.disabled=true;
    const request=profileRequest;
    try{
      const profile=Object.fromEntries(new FormData(profileForm));
      const body={profile,version:profileRecord.version};
      if(removePhoto)body.foto=null;
      else if(photoInput.files.length)body.foto=await preparePhoto(photoInput.files[0],320,160000);
      const result=await api('/conta/perfil',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(request!==profileRequest)return;
      profileRecord={...profileRecord,...result};
      syncAccount(accountName,result.hasAvatar,true);viewProfile();
      $('#profile-status').textContent='Perfil atualizado.';
    }catch(error){if(request===profileRequest)$('#profile-status').textContent=error.message;}
    finally{btn.disabled=false;}
  };
  $('#close-profile').onclick=function(){profileDialog.close();};
  profileDialog.addEventListener('close',function(){profileRequest++;previewVersion++;profileForm.reset();$('#profile-status').textContent='';});
  $('#logout').onclick=async function(){
    try{await api('/conta/sair',{method:'POST'});location.reload();}catch(error){$('#profile-status').textContent=error.message;}
  };
  $$('.avatar-editor').forEach(function(editor){
    const file=$('input',editor), remove=$('button',editor), status=$('[role=status]',editor);
    async function savePhoto(clear){
      if(!clear&&!file.files.length)return;
      file.disabled=remove.disabled=true;
      status.textContent='Salvando…';
      try{
        const foto=clear?null:await preparePhoto(file.files[0],320,160000);
        const result=await api('/conta/foto',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({foto})});
        syncAccount(accountName,result.hasAvatar,true);
        status.textContent=clear?'Foto removida.':'Foto de perfil salva.';
      }catch(error){status.textContent=error.message;}
      finally{file.value='';file.disabled=remove.disabled=false;}
    }
    file.addEventListener('change',()=>savePhoto(false));
    remove.addEventListener('click',()=>savePhoto(true));
  });
  accountForm.addEventListener('submit',async function(e){
    e.preventDefault();
    const submit=$('#account-submit');
    if(submit.disabled)return;
    submit.disabled=true;
    try{
      const data=Object.fromEntries(new FormData(accountForm));
      const result=await api('/conta/'+(createMode?'criar':'entrar'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      if(result.recoveryCode){
        accountDialog.close();
        showRecoveryCode(result.recoveryCode,'signup');
      }else location.reload();
    }catch(error){$('#account-message').textContent=error.message;}
    finally{submit.disabled=false;}
  });
  const proposalsDialog=$('#proposals-dialog'), proposalForm=$('#proposal-form');
  const proposalStatus=$('#proposals-status'), proposalList=$('#proposals-list');
  const comparisonPanel=$('#proposal-comparison'), comparisonProject=$('#proposal-comparison-project');
  const openComparison=$('#open-proposal-comparison');
  let selectedJob=null, proposalLoad=0;
  let comparableProjects=new Map();
  const statusLabels={pendente:'Pendente',aceita:'Aceita',recusada:'Recusada',encerrada:'Pedido encerrado'};
  const proposalPrice=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  function postProposal(data){
    return api('/propostas',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  }
  function syncProposalCount(count){
    $('#open-proposals').textContent=count?'Propostas ('+count+')':'Propostas';
    const badge=$('#nav-unread');
    badge.hidden=!count;
    badge.textContent=count?String(count):'';
    const profile=$('#account-btn');
    if(count)profile.setAttribute('aria-label','Meu perfil, '+count+' avisos de propostas');
    else profile.removeAttribute('aria-label');
  }

  function conversation(proposal){
    const label=el('summary',{text:proposal.unread?'Conversa · '+proposal.unread+' novo(s)':'Conversa'});
    const status=el('p',{role:'status'});
    const thread=el('ol',{class:'proposal-thread','aria-label':'Histórico da conversa'});
    const field=el('textarea',{maxlength:1600,required:true,placeholder:'Escreva sua mensagem'});
    const send=el('button',{class:'btn btn-sm',type:'submit',text:'Enviar mensagem'});
    const form=el('form',{},[el('label',{},['Mensagem',field]),send]);
    const panel=el('details',{class:'proposal-conversation'},[label,status,thread,form]);
    let lastMessage='', submission;

    async function refreshThread(){
      const data=await postProposal({id:proposal.id,acao:'conversa'});
      const labels={nova:'Proposta recebida',aceita:'Proposta aceita',recusada:'Proposta recusada'};
      thread.replaceChildren(...data.eventos.map(event=>el('li',{},[
        el('strong',{text:event.kind==='mensagem'?(event.mine?'Você':'Outra parte'):labels[event.kind]}),
        event.body?el('p',{text:event.body}):null
      ])));
      label.textContent='Conversa';
      syncProposalCount(data.naoLidas);
    }
    panel.addEventListener('toggle',async function(){
      if(!panel.open)return;
      try{await refreshThread();status.textContent='';}
      catch(error){status.textContent=error.message;}
    });
    form.onsubmit=async function(event){
      event.preventDefault();
      if(send.disabled)return;
      send.disabled=true;
      try{
        const message=field.value;
        if(message!==lastMessage){lastMessage=message;submission=crypto.randomUUID();}
        await postProposal({id:proposal.id,acao:'mensagem',mensagem:message,submission});
        lastMessage='';
        field.value='';
        status.textContent='Mensagem enviada.';
        await refreshThread();
      }catch(error){status.textContent=error.message;}
      finally{send.disabled=false;}
    };
    return panel;
  }
  function renderProposalComparison(){
    const proposals=comparableProjects.get(Number(comparisonProject.value));
    if(!proposals)return;
    const columns=el('tr',{},[el('th',{scope:'col',text:'Critério'}),
      ...proposals.map(p=>el('th',{scope:'col',text:'@'+p.sender}))]);
    const criteria=[
      ['Valor',p=>proposalPrice.format(p.amount/100)],
      ['Prazo',p=>p.deadline],
      ['Entregas',p=>p.deliverables],
      ['Suporte',p=>p.support],
      ['Situação',p=>statusLabels[p.status]]
    ];
    const rows=criteria.map(([label,present])=>el('tr',{},[
      el('th',{scope:'row',text:label}),
      ...proposals.map(p=>el('td',{text:present(p)||'Sem informação'}))
    ]));
    $('#proposal-comparison-table').replaceChildren(el('table',{class:'proposal-comparison-table'},[
      el('caption',{class:'sr',text:'Comparação de propostas para '+proposals[0].title}),
      el('thead',{},[columns]),
      el('tbody',{},rows)
    ]));
  }
  function showComparison(active){
    comparisonPanel.hidden=!active;
    proposalList.hidden=Boolean(selectedJob)||active;
    openComparison.hidden=Boolean(selectedJob)||active||!comparableProjects.size;
    proposalsDialog.classList.toggle('is-comparing',active);
    if(active)renderProposalComparison();
  }
  openComparison.onclick=()=>{
    showComparison(true);
    $('#proposal-comparison-title').focus();
  };
  $('#close-proposal-comparison').onclick=()=>{
    showComparison(false);
    openComparison.focus();
  };
  comparisonProject.onchange=renderProposalComparison;
  async function loadProposals(preferredProject){
    const load=++proposalLoad;
    proposalStatus.textContent='Carregando propostas…';
    try{
      const data=await api('/propostas');
      if(load!==proposalLoad||!proposalsDialog.open)return;
      syncProposalCount(data.naoLidas);
      const groups=new Map();
      for(const proposal of data.propostas){
        if(!proposal.received)continue;
        if(!groups.has(proposal.listingId))groups.set(proposal.listingId,[]);
        groups.get(proposal.listingId).push(proposal);
      }
      const previousProject=Number(comparisonProject.value);
      comparableProjects=new Map([...groups].filter(([,items])=>items.length>=2));
      comparisonProject.replaceChildren(...[...comparableProjects].map(([id,items])=>
        el('option',{value:id,text:items[0].title+' · pedido #'+id})));
      if(comparableProjects.has(preferredProject))comparisonProject.value=preferredProject;
      else if(comparableProjects.has(previousProject))comparisonProject.value=previousProject;
      proposalList.replaceChildren();
      for(const received of [true,false]){
        const stack=el('section',{},[el('h3',{text:received?'Recebidas':'Enviadas'})]);
        const items=data.propostas.filter(p=>Boolean(p.received)===received);
        if(!items.length)stack.append(el('p',{text:'Nenhuma proposta.'}));
        for(const p of items){
          const card=el('article',{class:'proposal-card'},[
            el('h4',{text:p.title}),
            el('p',{text:statusLabels[p.status]+' · '+proposalPrice.format(p.amount/100)+' · '+p.deadline}),
            received?el('p',{text:'Enviada por @'+p.sender}):null,
            el('p',{text:p.message}),
            p.deliverables&&el('p',{},[el('strong',{text:'Entregas'}),' — '+p.deliverables]),
            p.support&&el('p',{},[el('strong',{text:'Suporte'}),' — '+p.support])
          ]);
          if(received&&p.status==='pendente'){
            for(const [status,label] of [['aceita','Aceitar'],['recusada','Recusar']]){
              const button=el('button',{class:'btn btn-sm',type:'button',text:label});
              button.onclick=async function(){
                card.querySelectorAll('button').forEach(item=>item.disabled=true);
                try{await postProposal({id:p.id,status});await loadProposals();}
                catch(error){proposalStatus.textContent=error.message;card.querySelectorAll('button').forEach(item=>item.disabled=false);}
              };
              card.append(button);
            }
          }
          card.append(conversation(p));
          stack.append(card);
        }
        proposalList.append(stack);
      }
      const showPreferred=comparableProjects.has(preferredProject);
      showComparison(comparableProjects.size>0&&(!comparisonPanel.hidden||showPreferred));
      if(showPreferred)$('#proposal-comparison-title').focus();
      proposalStatus.textContent='';
    }catch(error){if(load===proposalLoad)proposalStatus.textContent=error.message;}
  }
  function openProposals(job,preferredProject){
    proposalLoad++;
    selectedJob=job||null;
    comparableProjects=new Map();
    proposalList.replaceChildren();
    showComparison(false);
    proposalForm.reset();
    proposalForm.hidden=!job;
    proposalStatus.textContent='';
    if(job)$('#proposal-job').textContent=job.titulo;
    proposalsDialog.showModal();
    if(!job)loadProposals(preferredProject);
  }
  $('#open-proposals').onclick=function(){profileDialog.close();openProposals();};
  proposalForm.onsubmit=async function(event){
    event.preventDefault();
    const button=$('button[type=submit]',proposalForm);
    if(button.disabled||!selectedJob)return;
    const fields=new FormData(proposalForm);
    const listingId=selectedJob.id;
    button.disabled=true;
    try{
      await postProposal({listingId,amount:Math.round(Number(fields.get('amount'))*100),deadline:fields.get('deadline'),
        deliverables:fields.get('deliverables'),support:fields.get('support'),message:fields.get('message')});
      proposalsDialog.close();toast('Proposta enviada.');
    }catch(error){proposalStatus.textContent=error.message;}
    finally{button.disabled=false;}
  };
  async function refresh(){
    if(refreshing||pending)return;
    refreshing=true;
    var before=revision;
    try{
      var data=await api('/publicacoes');
      if(pending||before!==revision)return;
      searchFailed=false;
      emailRecoveryAvailable=Boolean(data.recuperacaoEmail);
      syncRecoveryMethod();
      const wasLoaded=loaded, previousAccount=accountName;
      var changed=JSON.stringify([store.pedidos,store.servicos])!==JSON.stringify([data.pedidos,data.servicos]);
      store.pedidos=data.pedidos;
      store.servicos=data.servicos;
      if(!loaded||changed){detailFor=undefined;loaded=true;renderAll();}
      syncAccount(data.username,data.hasAvatar);
      syncProposalCount(data.propostasNaoLidas);
      if(!wasLoaded||previousAccount!==accountName)route(false);
      showLinkedJob();
      $('#connection').hidden=true;
    }catch(error){
      emailRecoveryAvailable=false;
      syncRecoveryMethod();
      if(!loaded){
        searchFailed=true;
        route(false);
        $('#home-project-status').textContent='Não foi possível carregar os trabalhos agora.';
      }
      $('#connection-msg').textContent=error.message;
      $('#retry').hidden=false;
      $('#connection').hidden=false;
    }finally{refreshing=false;syncForms();}
  }
  async function removeListing(kind,id,button,question,success){
    if(button.disabled||!confirm(question))return;
    button.disabled=true;
    pending++;revision++;
    try{
      await api('/'+kind+'/'+id,{method:'DELETE'});
      store[kind]=store[kind].filter(function(item){return item.id!==id;});
      if(kind==='pedidos'){store.saved=store.saved.filter(function(value){return value!==id;});persist();}
      renderAll();toast(success);
    }catch(error){toast(error.message);}
    finally{pending--;button.disabled=false;}
  }
  function listingEditButton(kind,item){
    const button=el('button',{class:'btn btn-sm',type:'button',text:'Editar','aria-label':'Editar '+item.titulo});
    button.onclick=()=>openListingEditor(kind,item.id,button);
    return button;
  }
  const orderForm=$('#form-pedido'), orderPanels=$$('[data-order-step]',orderForm);
  const orderSteps=$$('.order-steps li',orderForm), orderBack=$('#pedido-voltar');
  const orderSite=$('#p-site'), orderSiteField=$('#p-site-field');
  let orderStep=0;
  orderForm.noValidate=true;
  function syncOrderSite(){
    const exists=orderForm.elements.estadoSite.value==='existente';
    orderSiteField.hidden=!exists;
    orderSite.disabled=!exists;
  }
  orderForm.elements.estadoSite.addEventListener('change',syncOrderSite);
  function showOrderStep(index,focus=false){
    orderStep=index;
    const final=index===orderPanels.length-1, editing=listingEdits.has(orderForm);
    for(let i=0;i<orderPanels.length;i++){
      orderPanels[i].hidden=i!==index;
      orderSteps[i].classList.toggle('is-done',i<index);
      if(i===index)orderSteps[i].setAttribute('aria-current','step');
      else orderSteps[i].removeAttribute('aria-current');
    }
    syncOrderSite();
    orderBack.hidden=index===0;
    $('button[type=submit]',orderForm).textContent=final?(editing?'Salvar alterações':'Publicar pedido'):'Continuar';
    $('[data-create-hint]',orderForm).hidden=!final||editing;
    if(final){
      const values=orderForm.elements;
      const rows=[
        ['Título',values.titulo.value],
        ['Serviço',values.servico.value],
        ['Negócio e local',values.tipoNegocio.value+' · '+values.local.value],
        ['O que precisa mudar',values.descricao.value],
        ['Situação atual',siteStatusLabels[values.estadoSite.value]],
        ['Site atual',orderSite.disabled?'':orderSite.value],
        ['Entregas esperadas',values.entregasEsperadas.value],
        ['Prazo',values.prazo.value],
        ['Orçamento',values.orcamento.value],
        ['Foto de referência',values.foto.files[0]?.name||(editing&&!$('[data-edit-photo]',orderForm).hidden&&
          !$('[data-remove-photo]',orderForm).checked?'Foto atual':'')]
      ];
      $('#pedido-review').replaceChildren(...rows.filter(([,value])=>value).map(([label,value])=>
        el('div',{},[el('dt',{text:label}),el('dd',{text:value})])));
    }
    if(focus)$('legend',orderPanels[index]).focus();
  }
  function validOrderSteps(panels){
    for(const panel of panels){
      const invalid=$$('input,select,textarea',panel).find(field=>field.willValidate&&!field.validity.valid);
      if(!invalid)continue;
      showOrderStep(orderPanels.indexOf(panel));
      invalid.reportValidity();
      return false;
    }
    return true;
  }
  orderBack.onclick=()=>{
    if(orderForm.getAttribute('aria-busy')==='true')return;
    $('[data-listing-status]',orderForm).textContent='';
    showOrderStep(orderStep-1,true);
  };
  async function openListingEditor(kind,id,button){
    const [selector]=forms.find(([,type])=>type===kind);
    const form=$(selector);
    const status=$('[data-listing-status]',form);
    if(form.getAttribute('aria-busy')==='true')return;
    if(listingEdits.has(form)){toast('Salve ou cancele a edição atual para abrir outra publicação.');return;}
    const submit=$('button[type=submit]',form);
    button.disabled=true;
    form.setAttribute('aria-busy','true');
    syncForms();
    try{
      const {record,contato,version}=await api('/'+kind+'/'+id+'/edicao');
      const draft=new FormData(form);
      const state={id,version,draft,label:form.getAttribute('aria-label'),submit:submit.textContent,
        step:form===orderForm?orderStep:0};
      form.reset();
      for(const [key,value] of Object.entries({...record,contato})){
        const field=form.elements.namedItem(key);
        if(field)field.value=Array.isArray(value)?value.join(', '):value;
      }
      form.elements.consent.checked=true;
      const caption=kind==='pedidos'?'Editando pedido':'Editando anúncio';
      const heading=$('[data-edit-heading]',form);
      heading.textContent=caption+' #'+id;
      heading.hidden=false;
      form.setAttribute('aria-label',caption);
      submit.textContent='Salvar alterações';
      $('[data-cancel-edit]',form).hidden=false;
      $('[data-create-hint]',form).hidden=true;
      const photo=$('[data-edit-photo]',form);
      photo.hidden=!record.hasPhoto;
      if(record.hasPhoto)$('img',photo).src='/api/'+kind+'/'+id+'/foto';
      listingEdits.set(form,state);
      if(form===orderForm)showOrderStep(0);
      status.textContent='';
      form.elements.titulo.focus({preventScroll:true});
      form.scrollIntoView({behavior:reduced()?'auto':'smooth',block:'start'});
    }catch(error){toast(error.message);}
    finally{
      button.disabled=false;
      form.removeAttribute('aria-busy');
      syncForms();
    }
  }
  function finishListingEdit(form){
    const state=listingEdits.get(form);
    if(!state)return;
    listingEdits.delete(form);
    form.reset();
    for(const [name,value] of state.draft){
      const field=form.elements.namedItem(name);
      if(field.type==='checkbox')field.checked=true;
      else if(field.type==='file'&&value.size){
        const files=new DataTransfer();
        files.items.add(value);
        field.files=files.files;
      }else if(field.type!=='file')field.value=value;
    }
    form.setAttribute('aria-label',state.label);
    $('button[type=submit]',form).textContent=state.submit;
    $('[data-edit-heading]',form).hidden=true;
    $('[data-cancel-edit]',form).hidden=true;
    $('[data-create-hint]',form).hidden=false;
    const photo=$('[data-edit-photo]',form);
    photo.hidden=true;
    $('img',photo).removeAttribute('src');
    $('[data-listing-status]',form).textContent='';
    if(form===orderForm)showOrderStep(state.step);
  }
  forms.forEach(function(entry){
    var f=$(entry[0]),kind=entry[1],lastBody,lastKey;
    const status=$('[data-listing-status]',f);
    const removePhoto=$('[data-remove-photo]',f);
    $('[data-cancel-edit]',f).onclick=function(){
      if(f.getAttribute('aria-busy')==='true')return;
      finishListingEdit(f);
      if(f===orderForm)$('legend',orderPanels[orderStep]).focus();
      else f.elements.titulo.focus();
    };
    f.elements.foto.addEventListener('change',function(){
      if(this.files.length)removePhoto.checked=false;
    });
    f.addEventListener('submit',async function(e){
      e.preventDefault();
      if(!loaded||f.getAttribute('aria-busy')==='true')return;
      if(f===orderForm){
        const final=orderStep===orderPanels.length-1;
        if(!validOrderSteps(final?orderPanels:[orderPanels[orderStep]]))return;
        if(!final){
          status.textContent='';
          showOrderStep(orderStep+1,true);
          return;
        }
      }
      var data=Object.fromEntries(new FormData(f));
      const edit=listingEdits.get(f);
      data.consent=data.consent==='on';
      if(kind==='servicos')data.preco=Number(data.preco);
      f.setAttribute('aria-busy','true');
      pending++;revision++;
      syncForms();
      status.textContent=edit?'Salvando alterações…':'Publicando…';
      try{
        const photo=await preparePhoto(data.foto);
        data.foto=photo??(edit&&removePhoto.checked?null:undefined);
        const headers={'Content-Type':'application/json'};
        if(edit)data.version=edit.version;
        const body=JSON.stringify(data);
        if(!edit){
          if(body!==lastBody){lastBody=body;lastKey=crypto.randomUUID();}
          headers['Idempotency-Key']=lastKey;
        }
        const path='/'+kind+(edit?'/'+edit.id+'/edicao':'');
        const record=await api(path,{method:edit?'PATCH':'POST',headers,body});
        store[kind]=[record].concat(store[kind].filter(function(item){return item.id!==record.id;})).sort(function(a,b){return b.id-a.id;});
        if(edit)finishListingEdit(f);
        else{
          lastBody=undefined;
          f.reset();
          if(f===orderForm)showOrderStep(0);
        }
        status.textContent='';
        renderAll();
        toast(edit?'Alterações salvas.':kind==='pedidos'?'Pedido publicado. Ele já aparece nas vagas.':'Anúncio publicado. Ele já aparece para as empresas.');
        $(kind==='pedidos'?'#mine-block':'#my-ads').scrollIntoView({behavior:reduced()?'auto':'smooth',block:'nearest'});
      }catch(error){status.textContent=error.message;}
      finally{pending--;f.removeAttribute('aria-busy');syncForms();}
    });
  });
  $('#retry').addEventListener('click',refresh);
  window.addEventListener('focus',refresh);
  setInterval(function(){if(!document.hidden)refresh();},45000);

  /* ---------- tema e cor ---------- */
  var root=document.documentElement;
  function effectiveTheme(){return root.dataset.theme||(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');}
  function syncThemeIcon(){var dark=effectiveTheme()==='dark';$('#ic-sun').hidden=!dark;$('#ic-moon').hidden=dark;$('#theme-btn').setAttribute('aria-pressed',String(dark));}
  function applyPrefs(){
    root.dataset.accent=store.accent;
    if(store.theme)root.dataset.theme=store.theme;else delete root.dataset.theme;
    syncThemeIcon();
  }
  $('#theme-btn').addEventListener('click',function(){store.theme=effectiveTheme()==='dark'?'light':'dark';persist();applyPrefs();});
  try{window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',syncThemeIcon);}catch(e){}
  $('#open-settings').onclick=function(){$('#settings-dialog').showModal();};
  ACCENTS.forEach(function(a){
    var inp=el('input',{type:'radio',name:'accent',value:a.id,'aria-label':a.nome});
    inp.checked=a.id===store.accent;
    inp.addEventListener('change',function(){store.accent=a.id;persist();applyPrefs();});
    var dot=el('span',{class:'sw','aria-hidden':'true'});dot.style.setProperty('--sw',a.sw);
    $('#swatches').append(el('label',{title:a.nome},[inp,dot]));
  });

  /* ---------- pesquisa geral ---------- */
  const searchTypes=['todos','trabalhos','pessoas','empresas','sites'];
  const searchTerm=$('#global-term'), searchType=$('#global-type');
  const searchRow=$('.global-search-row'), homeSearchSlot=$('#home-search-slot'), resultsSearchSlot=$('#results-search-slot');
  let activeSearch=null, searchFailed=false, searchLimit=24;

  function publicPortfolio(value){
    if(!value)return null;
    try{
      const link=new URL(value);
      return link.protocol==='https:'&&!link.username&&!link.password?link:null;
    }catch{return null;}
  }

  function searchEntries(type){
    const work=()=>allPedidos().map(p=>({
      href:directoryLink('dev',{pedido:p.id}), type:'Trabalho', title:p.titulo,
      summary:[p.servico,p.local,p.orcamento].join(' · '),
      keywords:[p.tipoNegocio,p.descricao,p.entregasEsperadas,p.prazo], ts:p.ts
    }));
    const companies=()=>allPedidos().map(p=>({
      href:directoryLink('dev',{pedido:p.id}), type:'Empresa', title:p.tipoNegocio,
      summary:[p.local,p.titulo].join(' · '), keywords:[p.servico,p.descricao], ts:p.ts
    }));
    const people=()=>allServicos().map(p=>({
      href:directoryLink('empresa-devs',{anuncio:p.id}), type:'Dev', title:p.nome,
      summary:[p.servico,p.titulo].join(' · '), keywords:[p.descricao,...(p.stack||[])], ts:p.ts
    }));
    const sites=()=>allServicos().flatMap(p=>{
      const link=publicPortfolio(p.portfolio);
      return link?[{href:link.href,external:true,type:'Portfólio',title:p.nome+' · '+link.hostname,
        summary:p.titulo,keywords:[link.href,p.servico,...(p.stack||[])],ts:p.ts}]:[];
    });
    if(type==='trabalhos')return work();
    if(type==='empresas')return companies();
    if(type==='pessoas')return people();
    if(type==='sites')return sites();
    return [...work(),...people(),...companies(),...sites()];
  }

  function renderGlobalSearch(){
    if(!activeSearch)return;
    const results=$('#global-results-list'), status=$('#global-results-status'), more=$('#global-more');
    results.replaceChildren();
    more.hidden=true;
    $('#global-retry').hidden=loaded||!searchFailed;
    if(!loaded){
      status.textContent=searchFailed?'Não foi possível carregar a pesquisa.':'Carregando publicações…';
      return;
    }
    const {q,type}=activeSearch;
    const words=norm(q).split(/\s+/).filter(Boolean);
    const matches=searchEntries(type).filter(item=>{
      const text=norm([item.title,item.summary,...item.keywords].join(' '));
      return words.every(word=>text.includes(word));
    }).sort((a,b)=>b.ts-a.ts);
    status.textContent=matches.length
      ? matches.length+(matches.length===1?' resultado':' resultados')+(q?' para “'+q+'”':'')+'.'
      : 'Nenhum resultado. Tente outra palavra ou tipo de busca.';
    more.hidden=matches.length<=searchLimit;
    for(const item of matches.slice(0,searchLimit)){
      const link=el('a',{class:'home-project',href:item.href},[
        el('p',{class:'home-project-category',text:item.type}),
        el('h3',{text:item.title}),
        el('p',{text:item.summary})
      ]);
      if(item.external){link.target='_blank';link.rel='noopener noreferrer';}
      results.append(el('li',{},[link]));
    }
  }

  function submitSearch(){
    go(directoryLink('pesquisa',{q:searchTerm.value.trim(),tipo:searchType.value}).slice(1));
  }
  const clearSearch=$('#global-clear');
  function syncClearSearch(){clearSearch.hidden=!searchTerm.value;}
  searchTerm.addEventListener('input',syncClearSearch);
  clearSearch.onclick=function(){
    searchTerm.value='';syncClearSearch();
    if(activeSearch)submitSearch();
    searchTerm.focus();
  };
  $('#global-search').onsubmit=function(event){event.preventDefault();submitSearch();};
  searchType.onchange=function(){if(activeSearch)submitSearch();};
  $('#global-retry').onclick=refresh;
  $('#global-more').onclick=function(){
    const firstNew=searchLimit;
    searchLimit+=24;renderGlobalSearch();
    $('#global-results-list').children[firstNew]?.querySelector('a').focus();
  };

  /* ---------- abas e rotas por hash ---------- */
  var ROUTES={'empresa':{tab:'empresa',sub:'publicar'},'empresa-devs':{tab:'empresa',sub:'devs'},'dev':{tab:'dev',sub:'vagas'},'dev-servicos':{tab:'dev',sub:'anunciar'}};
  function setSel(b,on){b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;}
  function route(moveFocus){
    const [key,query='']=location.hash.slice(1).split('?');
    const params=new URLSearchParams(query);
    const requested=Object.hasOwn(ROUTES,key)?ROUTES[key]:null;
    const restricted=Boolean(requested)&&!accountName;
    const current=restricted?null:requested;
    const searching=key==='pesquisa';
    const area=searching?'pesquisa':requested?.tab||'inicio';
    $('#inicio').hidden=Boolean(requested)||searching;
    $('#login-required').hidden=!restricted;
    if(restricted){
      const name=area==='empresa'?'Empresas':'Devs';
      $('#access-title').textContent=loaded?'Entre para acessar a área de '+name:'Acessar a área de '+name;
      $('#access-message').textContent=loaded
        ?'Faça login ou crie uma conta para continuar.'
        :searchFailed?'Não foi possível verificar sua sessão.':'Verificando sua sessão…';
      $('#access-actions').hidden=!loaded;
      $('#access-retry').hidden=loaded||!searchFailed;
    }
    $('#global-results').hidden=!searching;
    const searchSlot=searching?resultsSearchSlot:homeSearchSlot;
    if(searchRow.parentElement!==searchSlot)searchSlot.append(searchRow);
    const type=params.get('tipo');
    activeSearch=searching?{q:(params.get('q')||'').trim().slice(0,120),type:searchTypes.includes(type)?type:'todos'}:null;
    if(activeSearch){
      searchTerm.value=activeSearch.q;
      searchType.value=activeSearch.type;
      syncClearSearch();
      searchLimit=24;renderGlobalSearch();
    }
    $('#panels').hidden=!current;
    for(const link of $$('.site-nav a')){
      if(link.dataset.area===area)link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    $('#panel-empresa').hidden=area!=='empresa';
    $('#panel-dev').hidden=area!=='dev';
    ['publicar','devs','vagas','anunciar'].forEach(function(sub){
      const active=sub===current?.sub;
      setSel($('#sub-'+sub),active);
      $('#view-'+sub).hidden=!active;
    });
    applyDirectoryLink(restricted?'':key,params);
    document.title=restricted?'Acesso à conta · DeskDev':searching?'Resultados da busca · DeskDev':current?$('#sub-'+current.sub).textContent+' · DeskDev':'DeskDev';
    if(moveFocus){
      const target=restricted?$('#access-title'):searching?$('#global-results-title'):current?$('#sub-'+current.sub):$('#home-title');
      target.focus({preventScroll:true});
      window.scrollTo({top:0,behavior:'instant'});
    }
    showLinkedJob();
  }
  function openAccessForm(create){
    setAccountMode(create);accountDialog.showModal();
  }
  $('#footer-signup').onclick=()=>openAccessForm(true);
  const footerInfo=$('#footer-info');
  function openFooterInfo(cookies){
    $('#footer-guide-content').hidden=cookies;
    $('#footer-cookies-content').hidden=!cookies;
    footerInfo.setAttribute('aria-labelledby',cookies?'footer-cookies-title':'footer-info-title');
    footerInfo.showModal();
  }
  $('#footer-guide').onclick=()=>openFooterInfo(false);
  $('#footer-cookies').onclick=()=>openFooterInfo(true);
  $('#access-login').onclick=()=>openAccessForm(false);
  $('#access-signup').onclick=()=>openAccessForm(true);
  $('#access-retry').onclick=refresh;
  const linkedFilters=new Set();
  let linkedJob=null;
  function applyDirectoryLink(key,params){
    linkedJob=null;
    if(key!=='dev'&&key!=='empresa-devs')return;
    const search=params.get('q')||'', service=params.get('servico')||'';
    const job=key==='dev'?Number(params.get('pedido')):0;
    const ad=key==='empresa-devs'?Number(params.get('anuncio')):0;
    const hasFilter=Boolean(search||service||job||ad);
    if(!hasFilter&&!linkedFilters.delete(key))return;
    if(hasFilter)linkedFilters.add(key);
    const category=SERVICOS.includes(service)?service:'';
    if(key==='dev'){
      clearFilters();
      $('#board').dataset.view='list';
      $('#f-q').value=search.slice(0,100);
      $('#f-serv').value=category;
      renderPedidos();
      if(Number.isSafeInteger(job)&&job>0)linkedJob=job;
    }else{
      linkedService=Number.isSafeInteger(ad)&&ad>0?ad:null;
      $('#d-q').value=search.slice(0,100);
      $('#d-serv').value=category;
      renderDevs();
    }
  }
  function showLinkedJob(){
    if(linkedJob&&findPedido(linkedJob)){
      const id=linkedJob;linkedJob=null;
      select(id,true);
    }
  }
  $$('[data-go]').forEach(function(b){b.addEventListener('click',function(){go(b.dataset.go);});});
  $$('[role=tablist]').forEach(function(list){
    list.addEventListener('keydown',function(e){
      if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
      var tabs=$$('[role=tab]',list),i=tabs.indexOf(document.activeElement);
      if(i<0)return;
      var n=tabs[(i+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length];
      n.focus();n.click();
    });
  });
  window.addEventListener('hashchange',function(){route(!openRecoveryLink());});

  /* ---------- início ---------- */
  SERVICOS.forEach(function(s,i){
    $('#p-servicos').append(el('label',{class:'chip'},[el('input',{type:'radio',name:'servico',value:s,required:i===0}),el('span',{text:s})]));
  });
  NEGOCIOS.forEach(function(n){$('#tipos-negocio').append(el('option',{value:n}));});
  fillSelect($('#p-orc'),ORCAMENTOS,'Escolha uma faixa');
  fillSelect($('#f-serv'),SERVICOS,'Todos os serviços');
  fillSelect($('#f-orc'),ORCAMENTOS,'Qualquer orçamento');
  fillSelect($('#d-serv'),SERVICOS,'Todos os serviços');
  fillSelect($('#s-servico'),SERVICOS,'Escolha o serviço');

  ['#f-q','#f-loc'].forEach(function(s){$(s).addEventListener('input',renderPedidos);});
  ['#f-serv','#f-orc','#f-sort'].forEach(function(s){$(s).addEventListener('change',renderPedidos);});
  ['#chip-remoto','#chip-novas','#chip-salvas'].forEach(function(s){
    $(s).addEventListener('click',function(){var b=$(s);b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));renderPedidos();});
  });
  $('#f-clear').addEventListener('click',function(){clearFilters();renderPedidos();});
  $('#search-form').addEventListener('submit',function(e){e.preventDefault();renderPedidos();$('#board').scrollIntoView({behavior:reduced()?'auto':'smooth',block:'start'});});
  function editServiceSearch(){linkedService=null;renderDevs();}
  $('#d-q').addEventListener('input',editServiceSearch);
  $('#d-serv').addEventListener('change',editServiceSearch);

  const wave=$('#home-wave');
  const waveContext=wave.getContext('2d');
  if(waveContext&&'ResizeObserver' in window&&'IntersectionObserver' in window){
    const waveMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
    let waveVisible=false, waveFrame=0, waveLastTime=0, wavePhase=0;
    let waveWidth=0, waveHeight=0;

    function drawWave(){
      waveContext.clearRect(0,0,waveWidth,waveHeight);
      const hue=253+35*Math.sin(wavePhase*.94);
      const narrow=waveWidth<640;
      const ribbons=narrow?16:23;
      const horizon=narrow ? .38 : .37;
      const fieldHeight=narrow?Math.min(waveHeight,Math.max(430,window.innerHeight*.84)):waveHeight;
      const amplitudeScale=waveMotion.matches ? .55 : 1;
      for(let row=0;row<ribbons;row++){
        const depth=row/(ribbons-1);
        const perspective=.73+depth*.52;
        const color=waveContext.createLinearGradient(waveWidth*.1,0,waveWidth,0);
        color.addColorStop(0,'transparent');
        color.addColorStop(.43,'hsla('+hue+',88%,64%,'+(.20+depth*.27)+')');
        color.addColorStop(.72,'hsla('+hue+',92%,69%,'+(.39+depth*.35)+')');
        color.addColorStop(1,'hsla('+(hue+32)+',87%,65%,.19)');
        waveContext.strokeStyle=color;
        waveContext.lineWidth=.65+depth*.55;
        waveContext.beginPath();
        for(let column=0;column<=72;column++){
          const across=column/72;
          const amplitude=.48+.52*Math.sin(across*Math.PI);
          const swell=Math.sin(across*8.6-depth*3.7-wavePhase)*.18;
          const ripple=Math.sin(across*14.2+depth*2.5+wavePhase*.61)*.036;
          const x=waveWidth*(.53+(across-.5)*1.33*perspective+depth*.13);
          const y=fieldHeight*(horizon+depth*.35-(across-.5)*.27+(swell+ripple)*amplitude*perspective*amplitudeScale);
          if(column===0)waveContext.moveTo(x,y);
          else waveContext.lineTo(x,y);
        }
        waveContext.stroke();
      }
    }

    function animateWave(now){
      const elapsed=now-waveLastTime;
      if(elapsed>=32){
        const speed=waveMotion.matches ? .0007 : .00125;
        wavePhase+=Math.min(elapsed,65)*speed;
        waveLastTime=now;
        drawWave();
      }
      waveFrame=requestAnimationFrame(animateWave);
    }
    function syncWave(){
      const animate=waveVisible&&!document.hidden;
      if(animate&&!waveFrame){
        waveLastTime=performance.now();
        waveFrame=requestAnimationFrame(animateWave);
      }else if(!animate&&waveFrame){
        cancelAnimationFrame(waveFrame);
        waveFrame=0;
      }
    }
    function resumeWave(){
      cancelAnimationFrame(waveFrame);
      waveFrame=0;
      syncWave();
    }
    new ResizeObserver(function([entry]){
      const {width,height}=entry.contentRect;
      if(!width||!height)return;
      waveWidth=width;
      waveHeight=height;
      const scale=Math.min(window.devicePixelRatio||1,1.5);
      wave.width=Math.round(width*scale);
      wave.height=Math.round(height*scale);
      waveContext.setTransform(scale,0,0,scale,0,0);
      drawWave();
    }).observe(wave);
    new IntersectionObserver(function([entry]){
      waveVisible=entry.isIntersecting;
      syncWave();
    }).observe(wave);
    document.addEventListener('visibilitychange',resumeWave);
    window.addEventListener('pageshow',resumeWave);
  }

  const springCursor=$('#cursor-spring');
  const cursorMotion=window.matchMedia('(any-hover:hover) and (any-pointer:fine) and (prefers-reduced-motion:no-preference)');
  let cursorFrame=0, cursorTime=0, cursorX=0, cursorY=0, targetX=0, targetY=0, speedX=0, speedY=0;
  function placeCursor(){
    springCursor.style.transform='translate3d('+cursorX+'px,'+cursorY+'px,0)';
  }
  function hideCursor(){
    cancelAnimationFrame(cursorFrame);
    cursorFrame=cursorTime=speedX=speedY=0;
    springCursor.classList.remove('is-visible');
  }
  function animateCursor(now){
    const elapsed=cursorTime?Math.min(now-cursorTime,32):16;
    cursorTime=now;
    const steps=Math.max(1,Math.ceil(elapsed/8)), dt=elapsed/steps/1000;
    for(let step=0;step<steps;step++){
      speedX+=((targetX-cursorX)*220-speedX*19)*dt;
      speedY+=((targetY-cursorY)*220-speedY*19)*dt;
      cursorX+=speedX*dt;
      cursorY+=speedY*dt;
    }
    if(Math.hypot(targetX-cursorX,targetY-cursorY)<.25&&Math.hypot(speedX,speedY)<2){
      cursorX=targetX;cursorY=targetY;
      cursorFrame=cursorTime=speedX=speedY=0;
    }else cursorFrame=requestAnimationFrame(animateCursor);
    placeCursor();
  }
  document.addEventListener('pointermove',function(event){
    if(!cursorMotion.matches||event.pointerType!=='mouse')return;
    targetX=event.clientX;targetY=event.clientY;
    if(!springCursor.classList.contains('is-visible')){
      cursorX=targetX;cursorY=targetY;
      placeCursor();springCursor.classList.add('is-visible');
    }else if(!cursorFrame)cursorFrame=requestAnimationFrame(animateCursor);
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',hideCursor);
  window.addEventListener('blur',hideCursor);
  cursorMotion.addEventListener?.('change',hideCursor);

  const buttonPresses=new WeakMap();
  document.addEventListener('click',function(event){
    const button=event.target.closest?.('button,a.btn,[role="button"]');
    if(!button||button.matches(':disabled,[aria-disabled="true"]')||typeof button.animate!=='function')return;

    const subtle=reduced();
    const frames=subtle ? [
      {filter:'brightness(.92)'},
      {filter:'brightness(1.06)',offset:.5},
      {filter:'brightness(1)'}
    ] : [
      {scale:'.96',filter:'brightness(.92)'},
      {scale:'1.025',filter:'brightness(1.09)',offset:.62},
      {scale:'1',filter:'brightness(1)'}
    ];
    buttonPresses.get(button)?.cancel();
    buttonPresses.set(button,button.animate(frames,{duration:subtle?150:260,easing:'ease-out'}));
  },true);

  applyPrefs();
  syncForms();
  openRecoveryLink();
  route(false);
  refresh();
})();

