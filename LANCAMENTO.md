# Roadmap de lançamento oficial

O que falta pra tirar o site do "projeto de fã no vercel.app" e lançar com domínio próprio, anúncios pagando pra você, segurança e LGPD em ordem.

> **Aviso honesto:** risco zero de invasão não existe. O objetivo é deixar o site sem alvo fácil, com o mínimo de dado guardado e com um plano pronto pra quando algo der errado. As partes de imposto e LGPD aqui são o que costuma ser feito, não conselho jurídico ou contábil: confirme com um contador (impostos) e, se o site crescer, com um advogado (LGPD).

**Legenda:** 👤 = você faz (conta, documento, pagamento) · 🤖 = eu faço (código, texto, configuração no repo)

---

## Visão geral

| Fase | O quê | Quando | Custo |
|---|---|---|---|
| **A** | Segurança básica | Agora, antes de divulgar | R$ 0 |
| **B** | Domínio e mudança pra Cloudflare | Semana 1-2 | ~R$ 40/ano |
| **C** | LGPD e páginas legais | Semana 2-3 | R$ 0 |
| **D** | Conteúdo mínimo pra aprovação | Semanas 2-8 (em paralelo) | R$ 0 |
| **E** | AdSense e anúncios | Depois de B, C e D | R$ 0 |
| **F** | Receber o dinheiro e impostos | No 1º pagamento | Contador, se precisar |
| **G** | Rotina depois do lançamento | Sempre | R$ 0 |
| **H** | Progresso salvo na conta (banco) | Quando você decidir | R$ 0 no começo |

**Caminho crítico:** A → B → C → E. A fase D corre em paralelo e é a que mais demora.

---

## Fase A — Segurança básica (agora)

O site já tem uma base boa: não guarda senha, não tem banco, o login é o da Steam, o cookie é assinado, e eu já testei login forjado, cookie falso e redirecionamento malicioso. O que falta:

### Contas (o maior risco real)
Se alguém invadir o seu GitHub, a Vercel/Cloudflare ou o registro do domínio, consegue trocar o site por um golpe de "login da Steam falso". Isso é muito mais provável que alguém quebrar o código.

- [ ] 👤 **Verificação em duas etapas** (app autenticador, não SMS) em: GitHub, Vercel, Cloudflare, Google (AdSense) e registro.br.
- [ ] 👤 Guardar os **códigos de recuperação** de cada uma num lugar seguro (gerenciador de senhas ou papel).
- [ ] 👤 Senhas únicas em cada conta, num gerenciador de senhas (Bitwarden é grátis).
- [ ] 👤 **Trocar a chave da Steam** se a que está na Vercel é a que foi colada no chat: revogar em steamcommunity.com/dev/apikey, gerar outra, atualizar a variável e fazer Redeploy.

### Segredos
- [ ] 🤖 Separar o segredo do cookie da chave da Steam. Hoje o cookie é assinado com um valor derivado da `STEAM_API_KEY`; vou exigir um `SESSION_SECRET` próprio em produção.
- [ ] 👤 Criar a variável `SESSION_SECRET` (eu te passo como gerar um valor aleatório). Trocar ela desloga todo mundo, o que é útil em caso de incidente.
- [ ] 👤 Ativar no repo: **Secret scanning** e **Push protection** (Settings → Code security). Grátis em repo público; bloqueia commit com chave por engano.

### Código e servidor
- [ ] 🤖 **Cabeçalhos de segurança** em todas as páginas: HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` e proteção contra o site ser aberto dentro de iframe de outro (clickjacking).
- [ ] 🤖 **Content-Security-Policy**: lista do que o site pode carregar. Primeiro em modo "só avisar", porque os anúncios do Google carregam de muitos domínios; depois, valendo.
- [ ] 🤖 **Limite de requisições** na API (`/api/me`, `/api/game`): por IP e por sessão. Protege o limite de 100 mil chamadas/dia da chave da Steam contra abuso.
- [ ] 🤖 **Cache compartilhado** das listas de conquistas e raridade (hoje fica na memória de cada função, que some). Menos chamadas à Steam, menos risco de estourar a cota.
- [ ] 🤖 **Dependabot** (atualizações de segurança das dependências) e `npm audit` no CI.
- [ ] 👤 **Proteger a branch `main`**: exigir que o CI passe antes de aceitar push. (Eu continuo subindo do mesmo jeito; só não sobe se o build quebrar.)
- [ ] 🤖 **Revisão de segurança completa** antes do lançamento: rodar uma revisão do código inteiro e um scan automático (OWASP ZAP) no site publicado.

### Plano de incidente (escrito antes de precisar)
- [ ] 🤖 Documento curto `SEGURANCA.md` com: como voltar o site pra versão anterior em 1 clique, como revogar a chave da Steam, como deslogar todo mundo (trocar `SESSION_SECRET`), quem avisar (ver LGPD, fase C) e um e-mail pra pesquisadores reportarem falhas (`security.txt`).

---

## Fase B — Domínio e hospedagem

### Domínio
- [ ] 👤 Escolher e comprar o domínio no registro.br (~R$ 40/ano). Sugestões que estavam livres: `rotadaplatina.com.br`, `boraplatinar.com.br`, `missaoplatina.com.br`. **Confira de novo na hora**, pode ter sido registrado.
- [ ] 👤 Pesquisar o nome no **INPI** (busca de marcas, grátis) pra não usar nome que já é marca registrada de outro na área de jogos. Registrar a marca é opcional e pode ficar pra quando der dinheiro.
- [ ] 👤 No registro.br: verificação em duas etapas, **renovação automática** e (depois de apontar pra Cloudflare) **DNSSEC**.

### Por que sair da Vercel
O plano grátis da Vercel não permite uso comercial, e anúncio é uso comercial. Opções: Vercel Pro (US$ 20/mês, mais do que o site vai render no começo) ou **Cloudflare (grátis e permite)**. Recomendo Cloudflare.

- [ ] 👤 Criar conta na Cloudflare, adicionar o domínio e trocar os servidores DNS no registro.br (eu te passo o passo a passo).
- [ ] 🤖 Trocar o adaptador do Astro de Vercel pra Cloudflare e adaptar a API (o código de login usa `node:crypto`, que tem equivalente lá).
- [ ] 👤 Conectar o repo na Cloudflare e cadastrar as variáveis `STEAM_API_KEY` e `SESSION_SECRET` (você, nunca eu).
- [ ] 🤖 E-mail de contato grátis com **Cloudflare Email Routing**: `contato@seudominio` encaminhando pro seu Gmail, sem expor o seu e-mail pessoal no site.
- [ ] 🤖 Registros DNS de segurança: CAA (só uma autoridade pode emitir certificado), SPF/DMARC (ninguém manda e-mail fingindo ser o domínio).
- [ ] 👤 Gerar uma **chave nova da Steam** com o domínio novo no cadastro.

### ⚠ Não perder o progresso de quem já usa
O progresso marcado fica no navegador **por endereço**: quem marcou itens em `ds3platinumlist.vercel.app` não vai ver nada no domínio novo.

- [ ] 🤖 No site antigo: aviso "o site mudou de endereço" com um botão que leva o progresso junto (os dados vão no fragmento `#` do link, que não passa por servidor nenhum), e o site novo importa sozinho.
- [ ] 🤖 Depois de umas semanas, o endereço antigo só redireciona pro novo.
- [ ] 🤖 Trocar `SITE_URL`, sitemap e links pro domínio novo.

---

## Fase C — LGPD e páginas legais

O site hoje trata pouco dado pessoal (SteamID, cookie de login, logs de acesso da hospedagem). Os anúncios mudam isso: o Google usa cookies pra anúncio personalizado, e isso exige consentimento.

### Quem é responsável
- [ ] 👤 Decidir como você aparece como **controlador** dos dados na política de privacidade. Pela LGPD alguém tem que ser identificado; pessoa física pode usar nome + e-mail de contato do site. (Se abrir CNPJ, passa a ser a empresa.)
- [ ] 🤖 **Canal do titular**: o e-mail `contato@` (ou `privacidade@`) na política. Agentes de pequeno porte não precisam nomear encarregado (DPO), mas precisam de um canal pra pedidos.

### Política de privacidade (reescrever antes dos anúncios)
- [ ] 🤖 Base legal de cada uso: login e biblioteca (execução do serviço que a pessoa pediu), segurança e logs (legítimo interesse), **anúncios personalizados (consentimento)**.
- [ ] 🤖 Seção de anúncios exigida pelo Google: uso de cookies do Google e de terceiros, link pra desativar anúncios personalizados.
- [ ] 🤖 **Onde os dados ficam**: servidores fora do Brasil (Cloudflare/Google, EUA e outros). A LGPD exige informar transferência internacional, e os termos da Steam Web API exigem dizer em que país os dados da Steam são guardados.
- [ ] 🤖 Tempo de guarda de cada dado e como apagar.
- [ ] 🤖 Trocar o Google Fonts por **fontes hospedadas no próprio site**: tira um terceiro (Google) recebendo o IP de todo visitante sem necessidade.

### Banner de cookies (consentimento)
- [ ] 👤🤖 Usar o **CMP do próprio Google** (AdSense → Privacidade e mensagens). É grátis, certificado e já integra com o "Consent Mode". Obrigatório pra visitante da Europa; no Brasil, é o que a ANPD recomenda pra cookie não essencial.
- [ ] 🤖 Garantir que **nenhum script de anúncio carrega antes do consentimento**, e que "Rejeitar" é tão fácil quanto "Aceitar". Quem rejeita vê anúncio não personalizado (ainda paga, só menos).
- [ ] 🤖 Os cookies de login (`plat_sid`, `plat_in`) são essenciais e não precisam de consentimento, mas ficam listados na política.

### Menores de idade
Muita gente que joga é menor de 18. Duas leis pesam aqui:
- **LGPD, art. 14**: dado de criança (até 12 anos) precisa de consentimento dos pais.
- **ECA Digital (Lei 15.211/2025)**: regras pra serviços digitais que provavelmente são acessados por crianças e adolescentes, incluindo restrições a anúncio direcionado por perfil.

- [ ] 🤖 Termos: o login é pra maiores de 13 (mesma idade mínima da Steam pra conta própria) e o site não coleta nada além do SteamID.
- [ ] 👤🤖 No AdSense, avaliar marcar o site como **"tratar como direcionado a menores"** ou limitar anúncio personalizado, o que reduz receita mas reduz risco. **Esse é o ponto que mais vale perguntar pra um advogado antes de ligar os anúncios.**

### Incidente de segurança
- [ ] 🤖 No `SEGURANCA.md`: se houver incidente com risco relevante pros usuários, a LGPD exige comunicar a **ANPD e os usuários** (o regulamento da ANPD dá 3 dias úteis). Com o site guardando quase nada, o risco é baixo, mas o passo a passo fica escrito.

### Termos da Steam Web API (já li)
- [x] Política de privacidade publicada (exigência deles) — **feito**, revisar com a fase C.
- [x] Não dar a entender que o site é da Valve ou afiliado — **feito** (rodapé e Sobre).
- [x] Links pra Steam **sem `nofollow`** (exigência deles) — **conferido**, nenhum link usa.
- [x] Limite de 100 mil chamadas/dia — **coberto** pelo limite de requisições e cache (fase A).
- [ ] 🤖 Usar o botão oficial "Sign in through Steam" seguindo as regras de marca da Valve.

### Termos de uso
- [ ] 🤖 Atualizar com: idade mínima, anúncios, sem garantia das listas, contato.

---

## Fase D — Conteúdo mínimo pra aprovação

O AdSense recusa site com pouco conteúdo próprio. Página automática com dados da Steam **não conta** como conteúdo seu.

- [ ] 🤖 Chegar a **10-12 checklists** com o [PROCEDIMENTO.md](PROCEDIMENTO.md) (hoje: 7). Próximos: Silksong, Black Myth: Wukong, Hogwarts Legacy, RDR2, Hades II.
- [ ] 🤖 Guias com **texto próprio** além do gerado: rota recomendada e perdíveis explicados em 3-5 parágrafos por jogo. É isso que o Google indexa e que o AdSense avalia.
- [ ] 🤖 Promover o Hollow Knight de beta pra conferido (2ª fonte dos mapas).
- [ ] 👤 Algum tráfego real antes de pedir: divulgar em comunidades (r/Soulslike BR, grupos de platina, Discord). Sem spam.
- [ ] 👤 **Google Search Console** com o domínio novo, e enviar o sitemap.

---

## Fase E — AdSense e anúncios

### Pedir
- [ ] 👤 Criar a conta AdSense **no seu nome, com seus dados reais** (são eles que recebem o pagamento). Eu não preencho nada disso.
- [ ] 🤖 Colocar o código de verificação do AdSense e o arquivo **`ads.txt`** (sem ele, os anunciantes pagam menos ou não compram).
- [ ] 👤 Aguardar a análise (de dias a algumas semanas). Se recusar, o e-mail diz o motivo; normalmente é "conteúdo de baixo valor", que se resolve com a fase D.

### Onde os anúncios ficam
- [ ] 🤖 **Só nas páginas de checklist, guia e home.** Nada nas páginas de login, API, privacidade e termos. Nas páginas automáticas (`/jogo/`), nada no começo: é conteúdo da Steam, não nosso, e pode violar a política de "conteúdo do editor".
- [ ] 🤖 **Longe dos checkboxes.** Anúncio colado num lugar onde o pessoal clica muito gera clique acidental, e o Google bane conta por isso. Posições: faixa fixa no rodapé no celular, lateral no PC, um bloco entre seções grandes.
- [ ] 🤖 Anúncios automáticos desligados (ou bem restritos): eles enfiam anúncio no meio da lista.
- [ ] 🤖 Medir que o site continua rápido depois dos anúncios (Lighthouse).

### Regras que derrubam conta (anote)
- **Nunca clique nos seus próprios anúncios**, nem pra testar. Nem peça pra amigo clicar. É a causa nº 1 de banimento, e o banimento perde o saldo.
- Não escreva "clique nos anúncios pra ajudar o site".
- Não compre tráfego barato (bots).

### Outras rendas (depois, opcional)
- Doação: botão de Pix / Apoia.se / Ko-fi. Pra site de nicho, às vezes rende mais que anúncio.
- Afiliados de lojas de chave (Nuuvem, Green Man Gaming), com aviso de link afiliado.
- Redes maiores (Ezoic, Raptive, Mediavine) pedem tráfego bem maior; avaliar depois de 6-12 meses.

---

## Fase F — Receber o dinheiro e impostos

- [ ] 👤 No AdSense: preencher **endereço**; o Google manda uma carta com um **PIN** quando o saldo passa de US$ 10, e sem digitar o PIN não tem pagamento. Confira que o endereço está certo.
- [ ] 👤 Preencher as **informações fiscais dos EUA** (formulário W-8BEN, como pessoa física brasileira) dentro do AdSense.
- [ ] 👤 Cadastrar a **conta bancária** pra transferência internacional. O pagamento sai quando o saldo passa de **US$ 100**.
- [ ] 👤 **Imposto de renda**: dinheiro que vem do exterior pra pessoa física normalmente entra no **carnê-leão** (mensal) e na declaração anual. Com pouco valor talvez nem gere imposto, mas precisa declarar. **Fale com um contador no primeiro pagamento.** Se a receita crescer, ele vai dizer se vale abrir MEI ou empresa.
- [ ] 👤 Guardar os comprovantes de cada pagamento e do câmbio.

---

## Fase G — Rotina depois do lançamento

- [ ] 🤖 Monitor de disponibilidade grátis (UptimeRobot ou o da Cloudflare) com alerta no seu e-mail se o site cair.
- [ ] 🤖 Estatística de visitas **sem cookie** (Cloudflare Web Analytics): não precisa de consentimento e mostra o que importa.
- [ ] 🤖 Alerta se a API da Steam começar a falhar ou chegar perto da cota.
- [ ] 👤 Mensal: olhar Search Console, AdSense (avisos de política), alertas do Dependabot.
- [ ] 🤖 Responder issues de "reportar erro" e "pedido de checklist" toda semana.
- [ ] 👤 Anual: renovar domínio (automático), revisar a política de privacidade.

---

## Fase H — Progresso salvo na conta (quando você decidir)

Resolve o "marquei no PC e não aparece no celular", mas é o ponto em que o site passa a **guardar dado de usuário**, então aumenta a responsabilidade.

- [ ] 👤 Decidir fazer. Recomendo depois das fases B e C.
- [ ] 🤖 Banco **Cloudflare D1** (grátis no começo, mesmo lugar do site). Guardar só: SteamID, progresso, data da última alteração. Nada de nome, e-mail ou avatar.
- [ ] 🤖 Proteção contra requisição forjada (CSRF) em tudo que grava, e limite de tamanho por usuário.
- [ ] 🤖 Botões **"Baixar meus dados"** e **"Apagar minha conta"** (direitos da LGPD, sem depender de você responder e-mail).
- [ ] 🤖 Contas sem acesso por 2 anos são apagadas sozinhas (e isso fica na política).
- [ ] 🤖 Backup automático do banco.
- [ ] 🤖 Atualizar a política: o que é guardado, onde, por quanto tempo.

---

## Checklist final do dia do lançamento

- [ ] Fases A, B e C completas
- [ ] Revisão de segurança feita e sem pendência grave
- [ ] Domínio novo com HTTPS, redirecionamento do endereço antigo funcionando
- [ ] Login com a Steam testado com conta real no domínio novo
- [ ] Banner de cookies aparecendo e bloqueando anúncio até a escolha
- [ ] Política de privacidade e termos atualizados, com data
- [ ] `ads.txt`, sitemap e `robots.txt` no domínio novo
- [ ] Monitor de disponibilidade ligado
- [ ] Verificação em duas etapas em todas as contas
