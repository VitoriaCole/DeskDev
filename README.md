# DeskDev

Mural de vagas e serviços de desenvolvimento. Empresas publicam pedidos e devs anunciam serviços. O contato é mostrado sob demanda. O visitante gerencia suas publicações com um cookie do navegador. Quem cria uma conta com nome de usuário, e-mail e senha pode gerenciar em outros aparelhos as publicações que fez enquanto estava conectado. Os favoritos e as preferências visuais ficam no navegador.

## Executar

Com Node.js 24 ou superior, rode `npm start` na pasta do projeto e acesse `http://127.0.0.1:8787`. O banco SQLite é inicializado na pasta `data/` e as publicações persistem ao reiniciar. A porta padrão pode ser alterada com `DESKDEV_PORT`.

## Hospedar

- O build `npm run build` gera o Worker em `dist/server/index.js`. Mantenha `assets.js` ao lado do Worker, configure o banco Cloudflare D1 com o binding `DB` e aplique as migrações SQL de `drizzle/` em ordem numérica antes de abrir o acesso.
- Para hospedar com Node.js, execute `npm start` em um serviço com armazenamento persistente para a pasta `data/` e coloque o serviço atrás de um proxy HTTPS. Defina `DESKDEV_ORIGIN` para a origem pública completa, por exemplo `https://deskdev.seudominio.com.br`. Use `DESKDEV_HOST=0.0.0.0` se o proxy precisar alcançar o serviço por uma interface externa. Adote a política de acesso no serviço de hospedagem ou no proxy.

Os contatos ficam acessíveis a quem pode abrir o site. Para visitantes, o vínculo com o navegador preserva a gestão enquanto o cookie estiver disponível. Se o cookie for apagado, as publicações ficam no banco e a recuperação exige intervenção administrativa. A versão original do HTML armazenava dados na origem antiga do navegador. Quem quiser levar um item anterior para o DeskDev pode publicá-lo pelos formulários.

## Recuperação de senha

O envio usa a API transacional do [Brevo](https://developers.brevo.com/reference/send-transac-email). Verifique o e-mail do remetente no Brevo e ative o envio transacional. Configure `BREVO_API_KEY` como segredo e `DESKDEV_RESET_FROM` com o endereço verificado no ambiente do Worker que mantém o banco. Na implantação atual, o Vercel encaminha as chamadas para o Worker do Sites. A configuração de e-mail fica no Sites. Para executar com Node.js, use as mesmas variáveis de ambiente. Mantenha o rastreamento de cliques desativado para esses e-mails.

O link de recuperação aponta para o domínio público do DeskDev no Vercel. Ele expira em 20 minutos e só pode ser usado uma vez. A troca de senha encerra as sessões anteriores. A recuperação por e-mail requer que a conta tenha um endereço cadastrado.

## Publicar na Vercel

Importe o repositório na Vercel e selecione como raiz a pasta que contém vercel.json. Use Node.js 24. O projeto inclui o site estático e uma função em api/market.js. A configuração define o build e as rotas. As variáveis de banco são desnecessárias nesta modalidade.

Os visitantes utilizam o domínio da Vercel. A função encaminha as operações para a API pública do DeskDev no Sites, que mantém os registros. Mantenha o site de origem publicado e público. Cada domínio tem seus próprios cookies. Uma publicação feita como visitante é gerenciada no navegador e domínio de origem. Para publicações feitas com login, entre com a mesma conta.
O endereço da Vercel acompanha automaticamente a página, os estilos e o JavaScript publicados no DeskDev de origem. Alterações na função de API ou nas rotas da Vercel exigem uma nova publicação do projeto na Vercel.

