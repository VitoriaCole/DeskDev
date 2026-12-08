# DeskDev

Mural de vagas e serviços de desenvolvimento. Empresas publicam pedidos e devs anunciam serviços. O contato é mostrado sob demanda. O visitante gerencia suas publicações com um cookie do navegador. Quem cria uma conta com nome de usuário, e-mail e senha pode gerenciar em outros aparelhos as publicações que fez enquanto estava conectado. Os favoritos e as preferências visuais ficam no navegador.

Na **Área da empresa**, o pedido guiado reúne os dados do projeto, o prazo e as referências e permite revisar o pedido antes de publicar. Em **Seus pedidos → Propostas** ou em **Meu perfil → Propostas**, compare duas ou mais propostas do mesmo pedido por valor, prazo, entregas, suporte e situação.

## Executar

Com Node.js 24 ou superior, rode `npm start` na pasta do projeto e acesse `http://127.0.0.1:8787`. O banco SQLite é inicializado na pasta `data/` e as publicações persistem ao reiniciar. A porta padrão pode ser alterada com `DESKDEV_PORT`.

## Hospedar

- O build `npm run build` gera o Worker em `dist/server/index.js`. Mantenha `assets.js` ao lado do Worker, configure o banco Cloudflare D1 com o binding `DB` e aplique as migrações SQL de `drizzle/` em ordem numérica antes de abrir o acesso.
- Para hospedar com Node.js, execute `npm start` em um serviço com armazenamento persistente para a pasta `data/` e coloque o serviço atrás de um proxy HTTPS. Defina `DESKDEV_ORIGIN` para a origem pública completa, por exemplo `https://deskdev.seudominio.com.br`. Use `DESKDEV_HOST=0.0.0.0` se o proxy precisar alcançar o serviço por uma interface externa. Adote a política de acesso no serviço de hospedagem ou no proxy.

Os contatos ficam acessíveis a quem pode abrir o site. Para visitantes, o vínculo com o navegador preserva a gestão enquanto o cookie estiver disponível. Se o cookie for apagado, as publicações ficam no banco e a recuperação exige intervenção administrativa. A versão original do HTML armazenava dados na origem antiga do navegador. Quem quiser levar um item anterior para o DeskDev pode publicá-lo pelos formulários.

## Recuperação de senha

A recuperação padrão usa um código de uso único que aparece no cadastro e após cada redefinição. Em **Meu perfil → Código de recuperação**, o usuário pode gerar outro com a senha atual. O Cloudflare D1 guarda somente o hash do código no ambiente publicado. A instalação local usa SQLite. A troca de senha invalida o código anterior e encerra as sessões existentes.

Contas antigas que ainda não têm código podem redefinir a senha em **Meu perfil → Redefinir senha neste dispositivo** nos primeiros 15 minutos de uma sessão iniciada com senha. O servidor verifica a sessão e a ausência do código antes e durante a troca. Essa operação encerra as sessões e fornece um novo código. Uma conta sem sessão recente precisa de um código previamente salvo ou de um canal de recuperação ativo.

**Esqueci minha senha** abre o formulário de e-mail cadastrado. Em **Tentar pelo nome de usuário**, o DeskDev usa o e-mail já associado à conta. Quando o Worker tem `DESCOPE_PROJECT_ID` configurado, o Descope envia e valida o link de uso único. A senha continua no DeskDev. O Descope recebe o e-mail cadastrado para entregar o link e comprovar acesso à caixa de entrada. Configure Magic Link com o conector Descope e aprove apenas `deskdev-dun.vercel.app` como domínio de retorno. O link vence conforme a configuração de Magic Link. Quem já guardou um código pode usar **Tenho um código salvo**. A referência exibida no formulário permite localizar o resultado do envio nos logs sem registrar o endereço.

Em instalações que usam Brevo, as variáveis `BREVO_API_KEY` e `DESKDEV_RESET_FROM` continuam disponíveis como opção de envio.

## Publicar na Vercel

Importe o repositório na Vercel e selecione como raiz a pasta que contém vercel.json. Use Node.js 24. O projeto inclui o site estático e uma função em api/market.js. A configuração define o build e as rotas. As variáveis de banco são desnecessárias nesta modalidade.

Os visitantes utilizam o domínio da Vercel. A função encaminha as operações para a API pública do DeskDev no Sites, que mantém os registros. Mantenha o site de origem publicado e público. Cada domínio tem seus próprios cookies. Uma publicação feita como visitante é gerenciada no navegador e domínio de origem. Para publicações feitas com login, entre com a mesma conta.
O endereço da Vercel acompanha automaticamente a página, os estilos e o JavaScript publicados no DeskDev de origem. Alterações na função de API ou nas rotas da Vercel exigem uma nova publicação do projeto na Vercel.

## Segurança

Os limites de login, cadastro, recuperação, contatos e alterações são aplicados no banco da aplicação. Configure `DESKDEV_INGRESS_KEY` como um segredo aleatório compartilhado entre a Vercel e a origem. A origem usa essa chave para aceitar o endereço encaminhado pela Vercel e para calcular os identificadores dos limites. O acesso direto usa o endereço informado pela Cloudflare. Os registros expiram e guardam somente o identificador calculado.

Configure `DESKDEV_PASSWORD_PEPPER` como um segundo segredo independente no ambiente da origem antes de usar o cadastro em produção. O DeskDev o usa para proteger os verificadores de senha e atualiza contas antigas quando a senha correta é apresentada. Preserve esse segredo junto com o plano de restauração do banco. O código de recuperação e o e-mail cadastrado continuam disponíveis para redefinir a senha.

