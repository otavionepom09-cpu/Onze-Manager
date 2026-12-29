# Relatório Final Consolidado — Jogadores Reais no Onze Manager (Fases 1 a 7)

- **Data de referência:** 2026-12-28
- **Fontes públicas verificáveis:** Wikipedia (CC BY-SA 4.0) + Wikidata (CC0)
- **Banco de produção verificado:** `onze-manager-db` (`xxmdlasfyegwcialydmx`)

## 1. Cobertura Consolidada (Países Jogáveis)

| País | Divisões | Clubes Totais | Clubes Completos (>=14 reais) | Parciais | Pendentes | Jogadores Reais Coletados | QIDs Wikidata |
|---|---|---:|---:|---:|---:|---:|---:|
| **Brasil** | Séries A, B, C e D | 92 | **70** (76,1%) | 0 | 22 | 1.967 | 1.350 |
| **Espanha** | LaLiga até Tercera Fed. | 100 | **94** (94,0%) | 1 | 5 | 2.293 | 1.497 |
| **Inglaterra** | Premier League até National League | 116 | **116** (100,0%) | 0 | 0 | 3.370 | 2.813 |
| **TOTAL** | **14 divisões** | **308** | **280 (90,9%)** | **1** | **27** | **7.630** | **5.660** |

> **Deduplicação cross-country no banco ao vivo:** `7.627` jogadores reais ativos únicos em `public.players` (`3` registros que constavam em dois clubes simultaneamente por empréstimo/transição foram automaticamente consolidados via `ON CONFLICT (external_id)`).

## 2. Integridade e Isolamento de Carreiras (Verificado ao Vivo)
- **Jogadores reais ativos (`is_active = TRUE, is_fictional = FALSE`):** `7.627`
- **Jogadores genéricos ativos apenas nos 28 clubes pendentes/parciais:** `532` *(preservados para nenhum clube ficar sem elenco; serão substituídos assim que houver fonte pública verificável)*
- **Jogadores genéricos desativados (`is_active = FALSE`, sem `DELETE CASCADE`):** `5.320` *(100% das carreiras antigas preservadas intactas)*
- **Controle de qualidade:**
  - Duplicatas por `external_id`: `0`
  - Posições inválidas: `0`
  - Atributos fora da escala 1–20: `0`
  - Divergências entre `overall` no banco e `calculatePositionOverall(position, 42 attrs)`: `0`
- **Salvamento de Táticas, Treinos e Escalação:**
  - `save_tactics`: `200 OK` (colunas `pressing`, `play_style`, `defensive_line`, `lineup_slots` reparadas + RLS ativo)
  - `save_training_plans`: `200 OK` (colunas `collective_focus`, `intensity` reparadas + RLS ativo)

## 3. Próxima Etapa Opcional — Fase 8
Expansão progressiva da base internacional (clubes de ligas estrangeiras cadastradas no mercado internacional, como Itália e Alemanha) utilizando o mesmo pipeline verificável `scripts/real-players/collect-country.mjs`.
