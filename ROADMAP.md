# Roadmap — Trackers de Platina

> O plano de lançamento oficial (segurança, domínio, LGPD, anúncios e recebimento) está em [LANCAMENTO.md](LANCAMENTO.md).

Objetivo: sair de um checklist só do Dark Souls III para um site com **20 jogos**, listas conferidas, em português primeiro, com anúncios que paguem pelo menos o domínio e cresçam com o tráfego.

Expectativa realista: dá **dinheiro de lanche, não renda**. O que move a receita é o tráfego vindo do Google, e isso leva meses pra engrenar.

---

## 1. Os 20 jogos

> **Mudança em 13/12/2026:** o site virou **só Steam**. A pessoa entra com a conta Steam, o site descobre os jogos dela pela Steam Web API e marca sozinho o que já foi desbloqueado. Por isso Bloodborne, Demon's Souls, Astro Bot e Ghost of Yōtei (exclusivos de PlayStation) saíram da lista. Todo jogo novo precisa existir na Steam.

Escolhi jogos com **coleta pesada** (onde um checklist ajuda de verdade) e **bastante busca**. Eles saem em três ondas: primeiro os soulslike, que aproveitam o que já existe (ciclos NG/NG+, anéis, magias), e depois os jogos grandes, que trazem mais visitas.

| Onda | Jogo | O que rastrear | Esforço de dados |
|---|---|---|---|
| 1 | Dark Souls III | Já feito, só falta conferir | Baixo |
| 1 | Dark Souls Remastered | Armas, magias, covenants | Médio |
| 1 | Dark Souls II: SotFS | Anéis, magias, armas de boss | Alto |
| 1 | Elden Ring | Feitiços, encantamentos, cinzas, armaduras lendárias, finais | Alto |
| 1 | Sekiro | Próteses, habilidades, contas de oração, finais | Baixo |
| 1 | Lies of P | Armas, P-Organ, gravações, finais | Médio |
| 2 | Red Dead Redemption 2 | Desafios, colecionáveis, lendários | Muito alto |
| 2 | Ghost of Tsushima | Santuários, haikus, faixas, mapas, etc. | Alto |
| 2 | God of War (2018) | Corvos, artefatos, santuários | Médio |
| 2 | God of War Ragnarök | Corvos, artefatos, lore, poemas | Alto |
| 2 | Marvel's Spider-Man 2 | Colecionáveis por distrito | Médio |
| 2 | Horizon Forbidden West | Colecionáveis, máquinas, trabalhos | Alto |
| 2 | Hogwarts Legacy | Páginas, desafios de Merlin, coleções | Alto |
| 2 | Black Myth: Wukong | Transformações, bebidas, itens de lore | Médio |
| 3 | Hollow Knight | Amuletos, fragmentos de máscara, %, etc. | Médio |
| 3 | Hollow Knight: Silksong | Ferramentas, fragmentos, itens | Alto |
| 3 | Nioh 2 | Kodamas, armas, missões | Alto |
| 3 | Baldur's Gate 3 | Finais, companheiros, conquistas de escolha | Alto |
| 3 | Cuphead | Chefes, notas, armas | Baixo |
| 3 | Lords of the Fallen (2023) | Armas, magias, finais | Médio |

Dá pra trocar qualquer um conforme o que você jogar ou o que estiver em alta. **Jogo que você conhece bem sai mais rápido e com menos erro.**

---

## 2. Conferência das listas (a parte mais importante)

Um tracker com item faltando é pior do que não ter tracker. Cada jogo passa por este processo antes de ser publicado:

1. **Lista oficial de conquistas da Steam**: define *quais* conquistas têm checklist e o nome exato de cada uma.
2. **Montar a lista de itens** com pelo menos **duas fontes independentes** (ex.: wiki do jogo + guia de troféus do PowerPyx ou PlayStationTrophies). Quando as fontes discordarem, anota e investiga.
3. **Bater o total**: a quantidade de itens tem que fechar com o contador do jogo ou com o número citado nos guias (ex.: "Master of Rings = X anéis").
4. **Marcar os perdíveis** (missables) e o ciclo/NG em que cada item aparece.
5. **Guardar as fontes** no próprio arquivo de dados (campo `sources`), pra quem vier revisar depois.
6. **Marcar como verificado** (`verified: true` + data). Jogo não verificado aparece com o selo "beta".
7. **Botão "reportar erro"** em cada item, abrindo uma issue no GitHub já preenchida. A comunidade ajuda a corrigir.

**Sobre direitos autorais:** nome de item é um fato e pode ser usado. **Não copie** descrições, textos de localização nem imagens de wikis e guias. As dicas de localização têm que ser escritas por você, curtas. Wikis da Fandom são CC BY-SA, então copiar texto delas obrigaria a dar crédito e licenciar igual; melhor evitar. Também não use logo nem arte oficial dos jogos.

**Tempo estimado:** de 3 a 6 horas por jogo médio, e de 15 a 25 horas para os gigantes (RDR2, Elden Ring).

---

## 3. Arquitetura técnica

Hoje é um `index.html` com os dados dentro do código. Pra 20 jogos isso não escala.

- **Framework:** [Astro](https://astro.build). Gera HTML estático (ótimo pra SEO e pra hospedagem grátis), com um pedaço de JS só no checklist.
- **Dados:** um arquivo por jogo, `src/data/<jogo>.json`, com um formato fixo:
  ```json
  {
    "id": "ds3", "name": "Dark Souls III", "verified": false,
    "cycles": ["NG", "NG+", "NG++"],
    "achievements": [
      { "id": "rings", "name": "Master of Rings",
        "items": [{ "id": "life-ring-1", "name": "Life Ring+1", "cycle": 1, "missable": false, "where": "..." }] }
    ],
    "sources": ["https://..."]
  }
  ```
- **IDs estáveis:** o progresso salvo é ligado ao `id` do item, não ao nome. Assim, corrigir um nome não apaga o progresso de ninguém. Na migração, o progresso que já está salvo do DS3 (`ds3-plat-v1`) é convertido.
- **Validação automática:** um script de CI confere se todo item tem `id` único, se os totais batem com o esperado e se as fontes estão preenchidas.
- **Páginas:** `/` (lista de jogos), `/<jogo>` (tracker), `/<jogo>/guia` (texto sobre os perdíveis e a rota recomendada; é isso que traz visita do Google e conta pra aprovação no AdSense).
- **PWA / offline:** dá pra "instalar" no celular e usar sem internet enquanto joga.
- **Depois:** versão em inglês (`/en/...`), link pra compartilhar o progresso e sincronização com conta (só se tiver gente pedindo).

---

## 4. Hospedagem e domínio

| Item | Escolha | Custo |
|---|---|---|
| Hospedagem | **Cloudflare Pages** (grátis, permite uso comercial, banda ilimitada) | R$ 0 |
| Domínio | `.com.br` no Registro.br, ou `.com` no Cloudflare Registrar | ~R$ 40 a 70/ano |
| Analytics | Cloudflare Web Analytics (grátis, sem cookies) | R$ 0 |
| Repositório | GitHub (este) | R$ 0 |

- **Sair da Vercel** antes de colocar anúncio: o plano Hobby é só para uso não comercial.
- **Nome do domínio:** algo genérico e sem marca registrada (nada de "playstation", "psn", "souls" ou nome de jogo). Ex.: `listaplatina`, `trofeucompleto`. Confira a disponibilidade antes.

**Custo fixo total: ~R$ 5/mês** (só o domínio).

---

## 5. Anúncios e monetização

### Antes de pedir o AdSense
- [ ] Domínio próprio (o AdSense não aceita `.vercel.app` nem `.pages.dev`)
- [ ] Páginas: **Sobre**, **Contato**, **Política de Privacidade** (LGPD) e **Termos**
- [ ] Pelo menos **8 a 10 jogos** publicados, cada um com uma página de guia escrita
- [ ] Google Search Console + sitemap enviados
- [ ] Aviso de cookies/consentimento (o Google exige uma CMP certificada para tráfego da Europa; dá pra usar a do próprio AdSense)

### Onde colocar
- Um banner fixo no rodapé (mobile) e uma lateral (desktop). **Nada no meio do checklist**, porque o pessoal usa o site com o controle na mão e anúncio atrapalhando faz a pessoa ir embora.

### Ordem das plataformas
1. **Google AdSense**: o primeiro, aprova sites pequenos.
2. **Journey by Mediavine / Ezoic**: pagam mais, mas exigem um volume mínimo de tráfego (confira os requisitos atuais quando chegar lá).
3. **Extras:** Pix/Ko-fi de apoio ("me paga um Estus 🔥") e links de afiliado de loja de jogos, sem exagero.

### Receita estimada (chute educado, não promessa)
RPM de site de games com público BR: ~US$ 1 a 4 a cada 1.000 visualizações.

| Cenário | Visualizações/mês | Receita/mês |
|---|---|---|
| Começo (meses 1–4) | 500 a 3.000 | US$ 0 a 10 |
| Engrenou (meses 6–12) | 10.000 a 30.000 | US$ 15 a 100 |
| Bom (um jogo grande lançado e você chegou primeiro) | 50.000+ | US$ 100 a 300+ |

**O maior acelerador:** ter o tracker de um **lançamento grande pronto na semana em que ele sai**, em português. Concorrência zero e muita busca.

---

## 6. Cronograma

| Fase | Quando | Entregas |
|---|---|---|
| **0 — Fundação** | Semana 1–2 | Conferir as listas do DS3, migrar pro Astro, definir o formato dos dados, validação no CI, Cloudflare Pages, comprar o domínio |
| **1 — Soulslike** | Semanas 3–8 | Os 7 jogos restantes da Onda 1 + uma página de guia pra cada |
| **2 — Pronto pra anúncio** | Semanas 8–10 | Páginas legais, Search Console, analytics, PWA, pedido no AdSense |
| **3 — AAA** | Meses 3–5 | Onda 2 (8 jogos) |
| **4 — Expansão** | Meses 5–7 | Onda 3, versão em inglês, compartilhar progresso |

**Ponto de decisão no mês 4:** se o site estiver com menos de ~1.000 visitas/mês, rever a escolha dos jogos e o SEO antes de continuar colocando jogo novo.

---

## 7. Status

**Fase 0 (em andamento)**
- [x] Listas do DS3 conferidas com duas fontes (wiki Fextralife + Dark Souls 3 Cheat Sheet): 287 itens em 10 conquistas
- [x] Migração para Astro, com arquivo de dados por jogo e IDs estáveis
- [x] Progresso da versão antiga convertido automaticamente
- [x] Validação dos dados no build + CI no GitHub
- [ ] Criar conta no Cloudflare Pages e conectar o repositório
- [ ] Escolher e comprar o domínio

**Fase 1 (soulslike) — concluída em 13/12/2026**
- [x] Dark Souls Remastered: 152 itens. Knight's Honor marcada "fontes divergem" (3 armas disputadas, todas incluídas)
- [x] Dark Souls II: Scholar of the First Sin: 158 itens
- [x] ~~Demon's Souls (PS5) e Bloodborne~~ removidos depois (só PlayStation)
- [x] Sekiro: 161 itens. Height of Technique marcada "1 fonte"
- [x] Elden Ring: 67 itens (sem DLC)
- [x] Lies of P: 128 itens (sem DLC Overture). Special Weapon Collector "fontes divergem" e End of Riddles "1 fonte"
- [x] Campo `flag` para avisar listas com conferência incompleta
- [ ] Páginas de guia por jogo (texto próprio sobre perdíveis e rota): pendente

**Login com a Steam — implementado em 13/12/2026**
- [x] Login via Steam OpenID (sem senha, sem banco de dados; sessão num cookie assinado)
- [x] `/api/me`: perfil, jogos da biblioteca que o site cobre e conquistas desbloqueadas
- [x] Home mostra "Seus jogos" com o progresso da Steam; página do jogo marca sozinha o que já saiu
- [x] Cada conquista dos dados ligada ao `apiname` da Steam (campo `steam`), conferido pelo build
- [x] Bloodborne e Demon's Souls removidos (só PlayStation)
- [ ] Configurar `STEAM_API_KEY` na Vercel (você)
- [ ] Testar o login com uma conta de verdade
- [ ] Página de privacidade (exigida pelo AdSense; explicar o cookie de login)

**Biblioteca automática — implementada em 13/12/2026**
- [x] Home mostra a biblioteca inteira (jogos com conquistas), com busca
- [x] `/jogo/?app=<appid>`: lista automática de conquistas de qualquer jogo (faltando/desbloqueadas, raridade, secretas escondidas, nomes em português quando o jogo tem)
- [x] Botão "Pedir checklist desse jogo" (abre issue): é assim que a gente escolhe os próximos checklists
- [ ] Ferramenta de rascunho de checklist (`npm run rascunho -- <appid>`)

**Procedimento, conteúdo e páginas legais — 13/12/2026**
- [x] [PROCEDIMENTO.md](PROCEDIMENTO.md) + ferramenta `npm run rascunho` (init/build/publicar)
- [x] Hollow Knight criado com a ferramenta (beta: Cartographer com 1 fonte)
- [x] Páginas de guia por jogo (`/<jogo>/guia/`), geradas dos dados conferidos
- [x] Privacidade, Sobre e Termos; sitemap.xml e robots.txt
- [ ] Google Search Console (você: precisa de conta Google; depois do domínio próprio)
- [ ] Próxima leva com a ferramenta: Silksong, Black Myth: Wukong, Hogwarts Legacy, RDR2
- [ ] Hollow Knight: lista do Hunter's Journal (146 entradas) e 2ª fonte dos mapas
