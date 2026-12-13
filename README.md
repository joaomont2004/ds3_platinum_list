# Trackers de Platina

Checklists para platinar jogos: anéis, magias, gestos, colecionáveis e finais, separados por ciclo (NG, NG+, NG++). O progresso fica salvo no navegador.

Jogos disponíveis (conferidos em 13/12/2026): Dark Souls Remastered, Dark Souls II: Scholar of the First Sin, Dark Souls III, Sekiro, Elden Ring e Lies of P. Só jogos da Steam.

Veja o [ROADMAP.md](ROADMAP.md) para os próximos jogos e o plano de hospedagem.

## Login com a Steam

O usuário entra com a Steam (OpenID) e o site busca os jogos e as conquistas dele pela Steam Web API (`src/pages/api/`). Para funcionar em produção, configure na Vercel a variável de ambiente `STEAM_API_KEY` (gerada em https://steamcommunity.com/dev/apikey). **Nunca coloque a chave no código.**

Sem a variável, rodando `npm run dev`, o login entra numa conta de teste com dados falsos, pra dar pra mexer na interface.

## Rodando localmente

```bash
npm install
npm run dev
```

`npm run build` valida os dados (`scripts/validate.mjs`) e gera o site estático em `dist/`.

## Adicionando um jogo

1. Crie `src/data/games/<id>.json` seguindo o formato de `ds3.json`.
2. Cada conquista precisa de `expected` (o total oficial de itens). A validação falha se a lista não bater.
3. Liste em `sources` as fontes usadas na conferência (pelo menos duas independentes).
4. IDs de itens nunca devem mudar depois de publicados: o progresso das pessoas é salvo por ID.
5. Só marque `verified: true` depois de conferir com as duas fontes.
6. Ligue cada conquista à Steam: `steamAppId` no jogo, `steam` (apiname) na conquista quando ela é uma coleção, ou no item quando o item é uma conquista sozinho. O build recusa apiname repetido.
7. Se uma conquista só foi conferida em uma fonte, ou as fontes divergem, use `flag` (ex.: `"1 fonte"`). O site mostra o aviso.
