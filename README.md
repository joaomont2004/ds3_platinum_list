# Trackers de Platina

Checklists para platinar jogos: anéis, magias, gestos, colecionáveis e finais, separados por ciclo (NG, NG+, NG++). O progresso fica salvo no navegador.

Jogos disponíveis: **Dark Souls III** (conferido em 13/12/2026).

Veja o [ROADMAP.md](ROADMAP.md) para os próximos jogos e o plano de hospedagem.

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
