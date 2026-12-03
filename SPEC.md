# Spec: Mapa de Baias, Sala da Pós (2027/1)

Página que mostra a planta da sala com as baias livres ou ocupadas por dia e turno. Abre no momento atual, permite navegar pelo calendário do semestre e deixa o discente liberado reservar e cancelar a própria baia. O admin gerencia as reservas de qualquer usuário.

## 1. Planta

21 baias. Corredor à esquerda, entrada no canto superior esquerdo, impressora antes da baia 1.

```
[Entrada]  Impressora │ 1 │ 2 │
C        │ 3 │ 4 │ 5 │
O        ├───┼───┼───┤   (costas com costas)
R        │ 6 │ 7 │ 8 │
R      │ 9 │10 │11 │12 │
E      ├───┼───┼───┼───┤
D      │13 │14 │15 │16 │
O    │17 │18 │19 │20 │21 │   (parede de baixo)
```

O layout fica em `src/config/planta.ts`.

## 2. Semestre e turnos

- 2027/1: 01/03/2027 a 31/07/2027, segunda a sexta. Feriados bloqueados: 26/03, 21/04 e 27/05.
- Turnos: Manhã 08–12h, Tarde 12–18h, Noite 18–22h. Uma reserva pode ter um ou mais turnos.
- Fuso: `America/Sao_Paulo`.
- Cada combinação de baia, data e turno tem no máximo um discente.
- Cada discente usa **uma única baia** no semestre. Pode ter várias reservas, mas todas na mesma baia; para trocar, cancela as reservas futuras.
- Entre 22h e 8h, fim de semana e feriado, a página mostra o próximo turno com expediente e um aviso. Antes do semestre, mostra o primeiro dia; depois dele, o último.

## 3. Acesso e perfis

- Login com "Entrar com Google", aceitando só contas `@gmail.com` (configurável).
- No primeiro login, o usuário é criado na aba `usuarios` com `habilitado = não`.
- Enquanto `habilitado = não`, a pessoa vê só a tela "Seu acesso ainda não foi liberado", com o e-mail logado e os botões "Verificar novamente" e "Sair".
- Toda a página exige login e habilitação, inclusive ver a planta.

| Perfil | Pode |
|---|---|
| Não habilitado | ver a tela de bloqueio e sair |
| Discente (`habilitado = sim`) | ver a planta, reservar para si e cancelar as próprias reservas |
| Admin (`admin = sim`) | tudo do discente, mais reservar para qualquer usuário **já cadastrado e liberado** e cancelar qualquer reserva |

## 4. Reservas recorrentes

| Modo | Exemplo |
|---|---|
| `unico` | só 15/03 |
| `avulsas` | 15/03, 18/03, 02/04 |
| `periodo` | todo dia letivo de 15/03 a 30/04 |
| `semana` | seg e qua até o fim do semestre |
| `intervalo` | a cada N dias letivos (N = 2 é dia sim, dia não) |

- Não aceita datas passadas. Fim de semana e feriado são pulados.
- **Conflito parcial:** o servidor recusa, a menos que o pedido venha com `aceitarParcial`; aí grava só as datas livres e as ocupadas viram exceções.
- **Cancelamento:** da reserva inteira (só as datas futuras) ou de dias específicos. Dias passados ficam no histórico. Só o dono ou um admin cancela.
- **Privacidade:** a API nunca devolve o e-mail de outro discente para quem não é admin.

## 5. Planilha (Fase 2)

**`usuarios`:** `email` (chave), `nome_google`, `habilitado` (padrão `não`), `admin` (padrão `não`), `criado_em`, `ultimo_acesso`.

**`reservas`:** `id`, `semestre`, `baia`, `nome_discente` (obrigatório), `nivel` (`mestrado` | `doutorado`), `orientador` (opcional), `email_discente`, `criado_por`, `turnos` (`manha;tarde`), `modo`, `inicio`, `fim`, `dias_semana` (`1;3`, com 0 = domingo), `intervalo`, `datas`, `excecoes`, `status` (`ativa` | `cancelada`), `criado_em`, `atualizado_em`.

**`config`:** semestre, início, fim, dias letivos, horários dos turnos e domínios aceitos.

**`feriados`:** `data`, `descricao`.

## 6. API (Google Apps Script, `apps-script/Code.gs`)

| Ação | Quem | Descrição |
|---|---|---|
| `eu` | qualquer login | perfil; cria o usuário pendente no primeiro acesso |
| `ocupacao` | habilitado | reservas ativas, sem e-mail de terceiros para não admin |
| `usuarios` | admin | usuários habilitados |
| `reservar` | habilitado / admin | aplica as regras da seção 4 usando `LockService` |
| `cancelar {id, datas?}` | dono / admin | sem `datas` cancela tudo; com `datas`, adiciona exceções |

- Toda chamada envia o ID token do Google. O script valida assinatura, `aud`, `email_verified` e domínio, com cache em `CacheService`.
- POST com `Content-Type: text/plain` e corpo JSON, para evitar o preflight de CORS.
- As regras são as mesmas de `src/domain/regras.ts` e `src/domain/reservas.ts`; o script as replica.

## 7. Telas (prontas na Fase 1)

Login · Acesso pendente · Mapa · Painel da baia · Modal de reserva em 3 passos · Minhas reservas.

O mapa tem a faixa de dias, o seletor de turno, "Voltar para agora", o contador de ocupação, a legenda, a busca por nome e o destaque "Sua baia". Os dados atualizam ao abrir a página, depois de reservar ou cancelar e no botão "Atualizar" (sem polling).

Visual minimalista: Inter, tema claro e escuro, animações com Framer Motion respeitando `prefers-reduced-motion`.

## 8. Custos e limites

Tudo gratuito: GitHub Pages (repositório público), Apps Script, Planilha e OAuth Client ID.

- A tela de consentimento do OAuth precisa estar **"Em produção"**; em "Teste", só aceita 100 usuários. Com os escopos `openid`, `email` e `profile`, não exige verificação.
- Latência do Apps Script: 1–3 s. A página mostra o último dado em cache enquanto atualiza.
- Sem atualização automática: a pessoa recarrega a página ou clica em "Atualizar". O conflito é sempre resolvido no servidor.

## 9. Entregas

1. **Fase 1, pronta:** demonstração local com login simulado, dados fictícios em `src/data/mock.ts` e `localStorage`. Simula o horário com `?agora=2027-03-16T14:32`.
2. **Fase 2:** planilha, `apps-script/Code.gs`, `AppsScriptRepositorio` implementando `src/data/repositorio.ts`, login Google real e passo a passo no README. O modo de dados é escolhido por `VITE_MODO_DADOS` (`mock` | `apps-script`); a demonstração continua funcionando.
3. **Fase 3:** tela de admin para liberar usuários e marcar admins, e exportação CSV/XLSX.

## 10. Critérios de aceite

1. O primeiro login cria o usuário pendente, que vê só a tela de bloqueio.
2. Um e-mail fora de `@gmail.com` é recusado.
3. Aberta numa terça às 14h, a página mostra a tarde de hoje. Às 23h, mostra a manhã seguinte.
4. As recorrências respeitam dias da semana, intervalo, feriados e fins de semana.
5. Reservas simultâneas para a mesma baia, data e turno: só uma é gravada.
6. Quem já usa uma baia não reserva outra.
7. Discente só cancela o que é dele. Admin reserva para outros e cancela qualquer reserva, e a planilha registra `criado_por`.
8. Nenhum e-mail de terceiros chega a quem não é admin.
9. Push na `main` publica no GitHub Pages. O workflow `.github/workflows/deploy.yml` ainda precisa ser criado.
