const upstream = 'https://deskdev.workspace-de-8885.chatgpt.site';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const route = url.searchParams.get('route') ?? url.pathname.replace(/^\/api\//, '');
    if (!/^(propostas|conta\/(entrar|criar|sair|foto|perfil|recuperar-senha|redefinir-senha|codigo-recuperacao)|publicacoes|(pedidos|servicos)(\/\d+(\/(?:foto|contato|edicao))?)?)$/.test(route)) {
      return new Response(null, {status: 404});
    }
    const method = request.method;
    if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(method)) return new Response(null, {status: 405});
    if (method !== 'GET' && request.headers.get('Origin') !== url.origin) {
      return new Response(null, {status: 403});
    }
    const headers = new Headers({Origin: upstream, Accept: 'application/json'});
    const cookies=(request.headers.get('Cookie')??'').split(';').map(value=>value.trim()).filter(value=>/^deskdev_(owner|session)=[a-f0-9]{32}$/.test(value));
    if(cookies.length)headers.set('Cookie',cookies.join('; '));
    for (const name of ['Content-Type', 'Idempotency-Key']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    try {
      const result = await fetch(upstream + '/api/' + route, {
        method, headers, redirect: 'manual', signal: AbortSignal.timeout(12000),
        ...((method === 'POST' || method === 'PATCH') && {body: request.body, duplex: 'half'}),
      });
      if (route.endsWith('/foto') && result.ok && result.headers.get('Content-Type') === 'image/jpeg') {
        return new Response(result.body,{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}});
      }
      if (!result.headers.get('Content-Type')?.includes('application/json')) throw new Error('Resposta inesperada');
      const out = new Headers({'Cache-Control': 'private, no-store', 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff'});
      const cookie = result.headers.getSetCookie().find(value => /^deskdev_(owner|session)=(?:[a-f0-9]{32})?;/.test(value));
      if (cookie) out.set('Set-Cookie', cookie);
      return new Response(result.body, {status: result.status, headers: out});
    } catch {
      return Response.json({erro:'O serviço de publicações está indisponível. Tente novamente.'}, {status:503, headers:{'Cache-Control':'no-store'}});
    }
  }
};
