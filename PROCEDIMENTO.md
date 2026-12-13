# Procedimento: como criar o checklist de um jogo

Este é o processo padrão pra todo jogo novo. A ferramenta `npm run rascunho` faz a parte mecânica (buscar, comparar, montar o arquivo); a parte de julgamento (qual fonte está certa, o que é perdível, como descrever um local) continua sendo humana.

**Tempo esperado:** 30 a 60 minutos por jogo médio, contra 3 a 6 horas fazendo tudo na mão.

---

## Visão geral

```
1. Escolher o jogo          → pedidos no GitHub + biblioteca da galera
2. init                     → conquistas da Steam, coleções detectadas, sugestões da wiki
3. Achar 2 fontes por coleção
4. build                    → relatório com o que bate e o que diverge
5. Resolver divergências    → config + fontes/*.txt
6. Revisar o rascunho       → perdíveis, ciclos, notas em português
7. Publicar como beta       → build --publicar --beta
8. Conferir e promover      → verified: true quando todas as coleções tiverem 2 fontes
```

---

## 1. Escolher o jogo

Prioridade, nesta ordem:
1. Pedidos no GitHub (botão "Pedir checklist desse jogo" na página automática). Cada pedido é alguém que usaria o checklist.
2. Jogos populares com **coleções grandes** nas conquistas (é onde o checklist ajuda: a página automática já resolve conquista avulsa).
3. Jogos que você conhece bem (sai mais rápido e com menos erro).

Requisito: o jogo precisa estar na Steam e ter conquistas.

## 2. `init`: esqueleto a partir da Steam

```bash
npm run rascunho -- init <appid> --id <id-curto> --fandom <subdominio-da-fandom>
```

- `appid`: o número na URL da loja (`store.steampowered.com/app/367520/...` → `367520`).
- `id`: curto e estável, vira o nome do arquivo e a chave do progresso salvo (`hk`, `er`, `sekiro`). **Nunca muda depois de publicado.**
- `--fandom`: o subdomínio da wiki da Fandom do jogo, se existir (`hollowknight` para `hollowknight.fandom.com`).

O `init` cria `drafts/<id>/` com:
- `steam.json`: todas as conquistas (nome, descrição em inglês e em português, raridade).
- `config.json`: o arquivo que você vai editar. Cada conquista foi classificada:

| Tipo | Como é detectado | O que vira |
|---|---|---|
| **coleção** | "acquire/collect/learn... **all/every**" | uma seção com lista de itens (você precisa das fontes) |
| parcial | "half", "first", um número | item na seção *Progresso* (sai no caminho da coleção) |
| chefe | "defeat/kill/slay/destroy" | item na seção *Chefes* |
| final | "ending", ou `ENDING` no nome interno | item na seção *Finais* |
| avulsa | o resto | item na seção *Outras* |
| platina | "all achievements" | ignorada |

A classificação erra às vezes (ex.: "Spend a **final** moment with Quirrel" virou final). Você corrige no passo 6.

## 3. Achar duas fontes por coleção

Cada coleção em `config.json → colecoes` tem `sugestoes` (páginas da Fandom que parecem relevantes). Preencha `fontes` com **duas fontes independentes**: duas pessoas diferentes montaram aquela lista.

Boas fontes, em ordem de preferência:
1. **Fandom** (API funciona direto, sem navegador): uma categoria ou uma tabela de página.
2. **Checklists open source no GitHub** (`gameData.json`, `data.yaml`...): costumam ser bem revisados pela comunidade do jogo.
3. **Fextralife**: só abre pelo navegador. Copie a lista de nomes pra `drafts/<id>/fontes/<nome>.txt` (um item por linha) e registre a URL em `origem`.
4. Guias de troféu (PowerPyx, PlayStationTrophies): bons para conferir **totais** e perdíveis.

**Não conta como segunda fonte:** outra página da mesma wiki, ou uma lista que você escreveu de memória.

### Tipos de fonte no config

```jsonc
// Membros de uma categoria da Fandom (o jeito mais limpo, quando existe)
{ "fandom": "hollowknight", "category": "Charms" }

// Primeiro link de cada linha das tabelas/listas de uma página
{ "fandom": "hollowknight", "page": "Charms", "pick": "first", "section": "Charms" }

// Regex direto no wikitext (pra tabelas com formato próprio). "formato" monta o nome com os grupos.
{ "fandom": "hollowknight", "page": "Grub", "regex": "^\\|(\\d+)\\n\\|([^\\n]+)\\n...", "formato": "$2 #$1 ($3)" }

// JSON de um checklist no GitHub, com caminho ("*" percorre listas e objetos)
{ "url": "https://raw.githubusercontent.com/.../gameData.json", "json": "charms.*.name" }

// Texto/HTML de uma URL, com regex (grupo 1 = nome)
{ "url": "https://...", "regex": "<li>(.*?)</li>" }

// Arquivo local (Fextralife copiada pelo navegador, ou lista escrita por você)
{ "file": "fontes/estacoes-fextralife.txt", "origem": "https://...fextralife.com/Stag+Stations" }
```

Todas aceitam `"exclude": ["regex", ...]` (remove itens) e `"rename": { "De": "Para" }` (unifica nomes).

### Opções de cada coleção

| Campo | Pra quê |
|---|---|
| `expected` | Total oficial. **Sempre preencha** (descrição da conquista, guia de troféu, contador do jogo). |
| `comparar: "contagem"` | Coleções de **locais** (fragmentos, larvas): compara só a quantidade; os nomes saem da 1ª fonte. |
| `prefixo` | Prefixo do id dos itens em coleções de locais (`mascara-01`, `mascara-02`...). |
| `wiki` | Página da wiki pro link ↗ de todos os itens (útil pra locais). |
| `nota` | Dica em português que aparece no topo da seção. |
| `itens` | Ajuste por item: `{ "Nome": { "missable": true, "note": "...", "cycle": 1 } }`. |
| `semLista: true` | Coleção difícil de listar agora: vira item avulso e a lista fica pra depois. |
| `ignorar: true` | Some do checklist. |

## 4. `build`: comparar as fontes

```bash
npm run rascunho -- build <id>
```

Gera `drafts/<id>/relatorio.md` e o rascunho `drafts/<id>/<id>.json`. Para cada coleção, o relatório diz:
- **✓ fontes batem**: as duas listas têm os mesmos itens (comparando sem maiúsculas, acentos e pontuação).
- **⚠ fontes divergem**: mostra o que está só em uma e só na outra.
- **⚠ total ≠ esperado**: a lista não fecha com o número oficial.
- **⚠ só 1 fonte**: falta a segunda.

## 5. Resolver divergências

As causas mais comuns, e como resolver:

| Divergência | Exemplo real | Solução |
|---|---|---|
| Item que não é item | "Charm Synergies" na categoria de amuletos | `exclude` |
| Variante contada separado | "Unbreakable Heart" além de "Fragile Heart" | `exclude` (conta como o mesmo slot) |
| Par que conta como um | Grimmchild / Carefree Melody | `exclude` um e `rename` o outro |
| Nome diferente pro mesmo item | "City of Tears - King's Station" vs "(King's Station)" | já bate sozinho (pontuação é ignorada); senão `rename` |
| Item de DLC paga | arma da DLC na lista de armas | `exclude`, e explique nas `notes` do jogo |
| Fontes discordam de verdade | DS1: Demon's Spear conta ou não? | 3ª fonte. Se continuar incerto: inclua com `note` "Fontes divergem: pegue por garantia" e deixe a `flag` |

**Regra de ouro:** quando não dá pra ter certeza, inclua o item e avise. Sobrar um item custa um minuto pro jogador; faltar um item custa a platina.

## 6. Revisar o rascunho

Abra `drafts/<id>/<id>.json` e confira, seção por seção:
- **Grupos:** conquistas no grupo errado → `avulsas: { "API": { "grupo": "outras" } }` no config.
- **Perdíveis:** `avulsas: { "API": { "perdivel": true } }` ou `itens: { "Nome": { "missable": true } }`. Procure "missable" no guia de troféu do jogo.
- **Conquistas excludentes:** procure no guia de troféu por "mutually exclusive" / "missable". Duas conquistas que não saem no mesmo save (matar ou poupar um NPC, expulsar ou completar um ritual) vão pra jogadas diferentes, com uma nota dizendo com qual é exclusiva.
- **Ciclos (NG, NG+...):** se o jogo exige mais de uma jogada, defina `cycles` no config e o `ciclo` dos itens.
- **Notas em português:** as conquistas avulsas já vêm com a descrição em português da Steam (quando o jogo tem). Dicas de local e requisito você escreve, **curtas e com suas palavras**.
- **Locais:** descreva o lugar de forma que dê pra achar ("Queen's Station, lado leste"). Não copie o parágrafo da wiki.

Rode `build` de novo depois de cada ajuste. O config é a fonte da verdade: **não edite o `.json` gerado à mão**, senão o próximo `build` apaga.

## 7. Publicar como beta

```bash
npm run rascunho -- build <id> --publicar --beta
```

Copia o rascunho pra `src/data/games/<id>.json` e roda a validação (totais, ids únicos, conquistas da Steam ligadas uma vez só). O jogo aparece no site com o selo **beta**, e as coleções com uma fonte só aparecem com o aviso **"1 fonte"**.

Sem `--beta`, a publicação só passa com zero pendências.

Depois: `npm run build`, testar a página no navegador, commit e push.

## 8. Conferir e promover

Um jogo vira **conferido** (`verified: true` + `verifiedAt`) quando:
- [ ] Toda coleção tem duas fontes independentes que batem (ou divergências resolvidas e anotadas).
- [ ] Todo total bate com o número oficial.
- [ ] Perdíveis marcados a partir de um guia de troféu.
- [ ] As 100% das conquistas da Steam estão ligadas (o relatório mostra `N/N`).
- [ ] Alguém jogou com a lista aberta, ou os reports de erro dos usuários foram resolvidos.

Pra promover: adicione `"verified": true` e `"verifiedAt": "AAAA-MM-DD"` no `config.json` (campos extras do jogo), ou edite direto o arquivo publicado se o rascunho não for mais ser regerado.

---

## Direitos autorais (resumo)

- **Pode:** nomes de itens, chefes, áreas e números (são fatos). Descrições das conquistas da Steam (o site mostra o que a Steam mostra).
- **Não pode:** copiar descrições, textos de localização ou imagens das wikis e guias. Texto da Fandom é CC BY-SA (copiar obriga a dar crédito e licenciar igual); Fextralife e PowerPyx são proprietários.
- As dicas e locais do checklist são escritos por nós.

## Erros que já aconteceram (e o procedimento pega)

- DS3 montado de memória: magia do DS2 na lista, piromancia que não existe, gestos inventados. → *duas fontes obrigatórias.*
- DS1: três armas em que as fontes divergiam. → *3ª fonte + aviso no item.*
- Hollow Knight: a categoria da wiki tinha 46 "amuletos" pra uma conquista de 40. → *`expected` + `exclude`.*
- Hollow Knight: Purity/Happy Couple, Ritual/Banishment e Rivalry/Neglect não saem no mesmo save. A ferramenta não tem como saber. → *passo 6: procurar conquistas excludentes no guia de troféu.*
- Hollow Knight: duas estações com o mesmo nome antes dos parênteses viraram uma. → *comparação por nome completo.*
