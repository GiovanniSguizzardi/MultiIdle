# Novidades do MultiIdle

Cada versão nova entra no topo, no formato `## vX.Y.Z — Título`. O texto da seção vira a descrição
do Release no GitHub. Sem a seção, a publicação não roda.

## v1.16.0 — 🛒 Preço justo na hora de comprar

### ✨ Novidades
- **💎 Preço → 🛒 Comprar: confira se um pokémon à venda está no valor real antes de comprar.** Abra o Mercado do jogo numa conta e veja os pokémon à venda (vitrine, favoritos, loja de um vendedor ou um anúncio aberto). Os anúncios que você viu entram na lista do 💎. Escolha um e clique em Avaliar.
- Ele mostra o preço pedido com um selo: **🟢 Abaixo do comum**, **🟡 Preço justo** ou **🔴 Caro**, e quanto está acima ou abaixo do preço justo. O preço justo sai das vendas parecidas dos últimos 30 dias, na moeda do anúncio.
- Também avisa se **tem um parecido mais barato à venda agora** e mostra as vendas e os outros anúncios parecidos.
- Leilões ficam de fora, porque lá o preço é lance. Pra **itens**, o próprio jogo já mostra o "Preço médio vendido nos últimos 7 dias" na página de cada item.

### 🔧 Mudanças
- O 💎 Preço agora tem dois modos: **🏷️ Vender** (por quanto anunciar um pokémon seu, como antes) e **🛒 Comprar**. O MultiIdle lembra o último modo usado.

## v1.15.0 — 💎 Preço em Gemas ou em Coins

### ✨ Novidades
- **💎 Preço agora avalia em Gemas ou em Coins.** Escolha a moeda nos botões **💎 Gemas** e **💰 Coins**, logo acima do Avaliar. O preço sai só das vendas e dos anúncios naquela moeda. Trocar de moeda com um pokémon já escolhido avalia de novo sozinho, e o MultiIdle lembra a última moeda usada.

### 🔧 Mudanças
- **O resultado do 💎 Preço ficou mais fácil de ler.** Cada parte tem seu bloco, com espaço entre eles: o pokémon com nível, nota e potência em etiquetas; o preço sugerido em destaque, com o botão de copiar ao lado; as três opções; o **Por que esse preço**; e as vendas e os anúncios parecidos, um por linha.

## v1.14.1 — 💸 Aba Preços saiu

### 🔧 Mudanças
- **A aba 💸 Preços saiu do MultiIdle.** O próprio PokeIdle já avisa quando muda o preço de um pokémon dos seus **★ Favoritos** no Mercado: ▼ verde se caiu, ▲ vermelho se subiu.
- Também saíram o tipo de alerta "💸 Preço bom no Mercado" e o som dele.
- O **💎 Preço** (por quanto anunciar um pokémon) continua igual.

## v1.14.0 — 🤖 Repor itens e chocadeira agora são do próprio jogo

### 🔧 Mudanças
- **O PokeIdle ganhou as próprias automações de repor itens e de chocar ovos**, que rodam no servidor, até com o MultiIdle fechado. As do MultiIdle saíram: menos trabalho e menos memória no seu PC.
- **Se você usava o repor ou a chocadeira do 🤖 Auto**, ligue o **Repor itens** e o **Chocar sozinho** nas 🤖 Automações do jogo, em cada conta. Lá dá pra escolher os itens, o mínimo e o máximo, o ouro guardado, um teto de gasto e até comprar ovos.
- O **🤖 Auto** agora faz só o que o jogo não faz: **trocar de hunt sozinho** pela melhor do 🎯 HUNT sem risco de morte. A configuração das contas marcadas continua como estava.
- Com a troca de hunt desligada em todas as contas, o 🤖 Auto não roda nada.

## v1.13.0 — 💎 Preço: por quanto anunciar um pokémon

### ✨ Novidades
- **Botão 💎 Preço no topo.** Escolha a conta e um pokémon dela, clique em Avaliar e veja por quanto anunciar no Mercado, em Gemas.
- O preço sai das **vendas dos últimos 30 dias que mais se parecem com o seu**: nível, nota, potência, shiny, Z-Move e AoE. As vendas recentes pesam mais. Leilões, vendas de contas banidas e outras espécies com nome parecido ficam de fora.
- Ele também olha os **parecidos à venda agora**: se tiver um mais barato que o preço bom, sugere ficar logo abaixo dele, mas nunca abaixo do que é comum pagar.
- Três opções: **vender rápido**, **preço bom** e **sem pressa**, com o motivo do preço, as vendas mais parecidas e os anúncios parecidos. O 📋 copia o preço.
- Avisa quando o Mercado não aceita o pokémon (nível ou nota baixos) e quando há poucas vendas pra dar um preço confiável.
- **Só lê o Mercado**, um pedido por vez e com pausa entre eles: daqui não sai compra, venda nem anúncio. Quem anuncia é você, no jogo.
- Método do Precificador do Z Deck, de dgomes04 (MIT).

## v1.12.0 — 🤖 Auto: repor com ouro, chocar ovos e trocar de hunt sozinho

### ✨ Novidades
- **Botão 🤖 Auto no topo. Tudo começa desligado:** você liga só o que quiser.
- **🛒 Repor na loja com ouro:** quando revives, poções ou pokébolas caem até o mínimo, o MultiIdle compra até o máximo. Ele só compra o que a automação do jogo daquela conta usa (os itens marcados no auto do jogo, com ele ligado) e nunca gasta o ouro que você mandou guardar. Se o ouro não der, ele avisa uma vez e compra quando juntar.
- **🥚 Chocadeira:** quando uma chocadeira fica vazia e tem ovo na mochila, ele coloca o ovo sozinho. Primeiro o Shiny Egg, depois o P4, o P3 e o P2.
- **🎯 Trocar de hunt sozinho**, nas contas que você marcar: a cada 15 min o 🎯 HUNT calcula a melhor hunt liberada sem risco de morte. Se ela render pelo menos 10% a mais que a atual, a conta vai pra lá. Você escolhe o objetivo: XP do pokémon ou do treinador. Conta no Centro, no Safari, na Torre, no boss ou num mapa de evento fica onde está.
- **Cada compra, ovo e troca aparece no 🔔**, com o novo tipo de alerta 🤖 Automação. Se o jogo não aceitar alguma coisa, ele avisa e só tenta de novo depois de 15 min.
- Nunca gasta diamante. O 🔁 Migrar leva a configuração do 🤖 Auto junto.
- Ideias da reposição e da chocadeira vindas do Z Deck, de dgomes04 (MIT).

## v1.11.0 — 🐧 MultiIdle no Linux

### ✨ Novidades
- **Agora tem versão pra Linux:** o `MultiIdle-x.y.z.AppImage`, publicado junto com o instalador do Windows. É um arquivo só: marque como executável e abra. Os passos, e o que fazer se ele pedir a FUSE, estão no README.
- **A atualização automática funciona no Linux também**, igual à do Windows.
- As contas chegam no PC com Linux pelo **🔁 Migrar**.
- "Iniciar com o Windows" aparece desligado no Linux, que não tem esse recurso.

## v1.10.0 — 🔁 Migrar: leve as 4 contas pra outro PC com um código

### ✨ Novidades
- **Botão 🔁 Migrar no topo.** No PC antigo, crie uma senha e gere um código. No PC novo, cole o código, digite a senha, confira as contas que vêm nele e importe.
- O código leva as contas logadas no jogo e as configurações do MultiIdle: alertas, regras de preço, layout, FPS, zoom e as lives escolhidas. Os logins da Twitch e da Kick não vão junto: entre de novo neles no PC novo.
- **O código sai criptografado com a sua senha.** Sem a senha ele não abre, e se alguém alterar o código ele é recusado. Mesmo assim, código + senha dão acesso às suas contas: mande só pra você mesmo e importe logo depois de gerar.
- Uma conta só fica num PC por vez: quando o PC novo entra, o antigo mostra "sessão tomada" e fica pausado.

## v1.9.3 — 📺 Tela cheia e até 4 lives do mesmo site

### ✨ Novidades
- **Botão ⛶ Tela cheia em cada vaga** da janela 📺 Assistindo. O Esc volta pra janela. A Twitch começa em 160p pra gastar pouco: pra assistir em tela cheia, aumente a qualidade no player.
- **Sem limite por site:** dá pra abrir 3 ou 4 lives da Twitch, ou da Kick. Com mais de 2 do mesmo site os pontos podem não entrar direito; o aviso fica no topo da janela.

## v1.9.2 — 📺 Escolha Twitch ou Kick em cada vaga

### ✨ Novidades
- **Cada vaga da janela 📺 Assistindo agora tem um seletor Twitch/Kick**, e lembra a sua escolha. O limite continua em 2 lives por site: com mais que isso os pontos param de entrar direito, então a terceira é recusada com um aviso.
- Colar o link de um canal já troca a vaga pro site certo.
- Trocar o site de uma vaga fecha a live que estava aberta nela. As lives que você já tinha continuam nas mesmas vagas.

## v1.9.1 — 📺 Lives na bandeja

### ✨ Novidades
- **O X da janela 📺 Assistindo agora manda as lives pra bandeja**, igual à janela principal. Elas continuam rodando e os pontos continuam entrando. Para ver a janela de novo, use o ícone da bandeja → 📺 Assistindo.
- **Botão ⏹ Fechar as lives** no topo da janela: fecha e para tudo. As lives não voltam sozinhas quando o MultiIdle abrir de novo.

## v1.9.0 — 📺 Assistindo: farme os pontos de até 2 lives da Twitch e 2 da Kick dentro do MultiIdle

### ✨ Novidades
- **Janela 📺 Assistindo**, separada das contas: 2 vagas da Twitch em cima e 2 da Kick embaixo. Até 2 lives por site é o limite em que os pontos do canal ainda entram direito.
- Abre pelo botão **📺 Assistir aqui no MultiIdle** no painel de Lives, ou pelo ícone da bandeja.
- Em cada vaga, escolha o canal na lista (os parceiros do PokeIdle, ao vivo e com pontos ativos primeiro) ou digite o nome. Colar o link do canal também funciona.
- **Entre na sua conta da Twitch e da Kick uma vez**, dentro de uma vaga: o login fica salvo e vale pras duas vagas daquele site.
- As lives começam **mudas** (🔇/🔊 em cada vaga) e voltam abertas quando o MultiIdle abre de novo.
- Minimizar a janela, ou mandar o MultiIdle pra bandeja, deixa as lives rodando. Fechar a janela no X fecha as lives.
- O MultiIdle não resgata baús nem troca de live sozinho: quem escolhe o canal e clica é você.

### ⚡ Desempenho
- **Sem os iframes de anúncio e de troca de cookies** da Twitch e da Kick: cada página da Twitch abria uns 35, cada um num processo à parte. Medido com 3 lives: de 50 para 16 processos e cerca de 1,5 GB de RAM a menos. O vídeo, o chat, as extensões e os pontos continuam iguais.
- **A Twitch começa em 160p.** Os pontos entram igual e cada live baixa uns 0,1 GB por hora, em vez de uns 2,7 GB em 1080p. Se você trocar a qualidade no player, vale a sua escolha.

## v1.8.0 — 📋 Modo Painel: as 4 contas num relance, quase sem gastar o PC

### ✨ Novidades
- **Botão 📋 Painel no topo.** Ligado, a tela do jogo de cada conta vira um card com:
  - onde a conta está: hunt, Centro Pokémon, Safari, Torre, Casa, arena, ou se ela está pausada ou carregando;
  - nível do treinador com a barra de XP, ouro e pokébolas (em vermelho quando estão acabando);
  - a equipe com a barra de HP de cada pokémon, e o pokémon em campo também com a barra de XP;
  - a melhor hunt pro pokémon em campo, com o **▶ Ir**. Ela se recalcula sozinha a cada 5 minutos;
  - o último alerta daquela conta.
- **👁 Ver o jogo** mostra a tela de uma conta sem sair do modo. O **📋** na barra dela volta pro card.
- A escolha fica salva: o MultiIdle abre do jeito que você deixou.

### ⚡ Desempenho
- **No Modo Painel, as contas em card caem pra 1 fps**, igual a quando o MultiIdle está na bandeja. Dá pra deixar a janela aberta acompanhando tudo, quase sem gastar CPU nem placa de vídeo.

### 🔧 Por dentro
- Teste do app mais confiável: só traz a janela de teste pra frente quando mede o desenho da tela, e não falha se ela for minimizada no meio.

## v1.7.0 — ▶ Ir direto pra hunt pelo HUNT

### ✨ Novidades
- **Botão ▶ Ir no 🎯 HUNT:** em cada hunt liberada da lista e no card "Melhor hunt pra XP". Um clique leva a conta direto para lá, sem abrir o mapa do jogo. É a mesma troca que o clique no mapa faz, e o jogo continua valendo as regras dele: se a conta estiver em combate ou na espera entre trocas, ele recusa e mostra o aviso na tela da conta.
- **No Safari ou na Torre, o ▶ Ir não tira a conta de lá:** o jogo pede confirmação antes de sair (por causa do ticket e do andar), então a saída fica com você, pelo jogo.

## v1.6.0 — 🎯 HUNT de volta e adeus ao painel do celular

### 🐛 Correções
- **O botão 🎯 HUNT voltou a funcionar.** O PokeIdle tirou do ar um arquivo que o HUNT usava, e a janela só mostrava o erro "herdar-golpes-orre.mjs: Failed to fetch". O próprio jogo não usa mais esse arquivo, e agora o HUNT também não.
- **Lucario com os tipos certos** (Lutador/Aço) na conta do HUNT, como no jogo.

### 🗑️ Removido
- **📱 Painel do celular:** saíram o botão, a página, o acesso pelo Tailscale e a compra na loja pelo celular. O MultiIdle não abre mais nenhuma porta na rede do PC. Os alertas, sons e o histórico no PC continuam iguais.

## v1.5.2 — 🎞️ Mais leve com a janela aberta

### ⚡ Desempenho
- **A cena do jogo agora começa em 10 fps** (antes 30). Medido com 4 contas caçando e a janela aberta: o MultiIdle caiu de **~52% para ~4% de CPU**. O jogo continua igual; só a animação do mapa fica menos fluida. Quer mais fluidez? Clique em **🎞️** na barra de cima (60, 30, 20 ou 10 fps). Quem já tinha escolhido um valor continua com ele.

## v1.5.1 — 🧹 Casa arrumada por dentro

### 🔧 Por dentro
- **Tela principal dividida por assunto** (contas, alertas, celular, preços, lives, HUNT, FPS, atualização), em vez de um arquivo único de mil linhas. Nada muda pra quem usa; fica mais fácil e seguro mexer em cada parte sem quebrar as outras.
- **Teste do limite de FPS mais confiável:** a medição não falha mais quando a janela de teste fica atrás de outra.

## v1.5.0 — 💤 AFK sem parar: o PC não dorme e o MultiIdle abre com o Windows

### ✨ Novidades
- **Impedir o PC de dormir** (ligado por padrão): enquanto o MultiIdle estiver aberto, o Windows não suspende o PC. A tela ainda pode apagar normalmente. Fica no menu do ícone da bandeja.
- **Iniciar com o Windows** (desligado por padrão): ligado, o MultiIdle abre sozinho quando o Windows liga, já escondido na bandeja, e as contas entram como sempre. Útil depois de uma queda de luz ou de uma atualização do Windows. Também fica no menu da bandeja.

### 🔧 Por dentro
- **Testes do app de verdade:** antes de cada versão, o MultiIdle é aberto com uma página de jogo de teste e conferido em 11 situações: alertas, preços, lives, painel do celular, compra, limite de FPS, "Recarregar agora", sessão tomada e conta presa carregando.
- **Testes automáticos no GitHub** em toda mudança e em toda contribuição (pull request), e **publicação feita pelo próprio GitHub**, que só publica se todos os testes passarem.

## v1.4.1 — ✏️ Editar regras de preço

### ✨ Novidades
- **💸 Preços: botão ✏️ em cada regra.** A regra vai para o formulário já preenchida. Troque o preço, a condição (preço máximo ou % da média), a moeda ou o item e clique em **💾 Salvar alterações**: ela é atualizada no mesmo lugar da lista, sem precisar apagar e criar de novo. **Cancelar** desiste da edição.

## v1.4.0 — 🎯 HUNT: a melhor hunt pra XP de cada conta

Contribuição do **[clamenezesbr](https://github.com/clamenezesbr)**. O motor do HUNT é baseado no **[/hunt for PokeIdle](https://chromewebstore.google.com/detail/hunt-for-pokeidle/mhnplloljgchpfpcpbhmcokmnefodjnh)**, de Liang, usado com autorização dele.

### ✨ Novidades
- **Botão 🎯 HUNT em cada conta.** Ele abre, por cima da tela da conta, o ranking de **todas as hunts** simuladas com os stats reais do Pokémon em campo:
  - XP/h do Pokémon e do treinador, já com os bônus ativos;
  - abates por hora, tempo até o próximo nível, risco de morte e o melhor golpe.
  - As fórmulas vêm do **próprio jogo**, sempre na versão que está no ar. O HUNT só mostra o ranking: quem troca de hunt é você.
- **O botão HUNT fica vermelho** quando a conta não está na melhor hunt para XP (ele atualiza ao abrir o HUNT).
- **Novo alerta "🏥 Parada no Centro Pokémon"** quando uma conta fica mais de 1 minuto no Centro, sem caçar. No celular, a conta ganha o status "centro" e uma borda vermelha.
- **Novo alerta "🧩 O jogo mudou"**, que avisa quando o PokeIdle muda algo que o MultiIdle lê, antes que os alertas parem em silêncio.
- **Ctrl+1…4 amplia uma conta** (o mesmo que o ⛶), de qualquer lugar da janela.
- **📺 Lives:** botão **"Abrir todas"**, que abre de uma vez as lives com pontos ativos no seu navegador.
- **Medidor de CPU e memória** de cada conta e do MultiIdle inteiro.
- **"Zerar" na aba Geral do celular** zera todas as contas de uma vez, incluindo os alertas.

### 🔧 Correções e segurança
- **Links que o jogo abre** (Discord, termos etc.) agora vão para o seu navegador, e não para uma janela do MultiIdle.
- **As páginas das contas ficaram mais isoladas:** nenhuma pode ganhar acesso ao seu computador, e a janela principal não navega para fora do app.
- **Uma compra feita na loja do próprio jogo** não é mais confundida com a compra pedida pelo celular.
- **Abrir o MultiIdle de novo com ele já aberto** só traz a janela de volta, sem iniciar nada em paralelo.

### 🧹 Removido
- O alerta "🔴 Live parceira no ar", o "⏰ Bônus da Twitch acabou" e as notificações do Windows de "continua rodando na bandeja" e de "atualização pronta". O botão dourado de atualizar continua no topo.

## v1.3.1 — 📺 Lives da Twitch adaptadas à regra nova do PokeIdle

### 🔧 Correções
- **O painel 📺 Lives voltou a funcionar.** Em 04/11 o PokeIdle mudou o bônus da Twitch, e o MultiIdle parou de entender os dados. Agora ele segue a regra nova:
  - você **assiste na página do canal** (ou no app da Twitch) com o vídeo rodando e ganha os **pontos do canal**;
  - com os pontos, **resgata no canal** horas de bônus (+15% de XP, Capture Boost ou Secret Lure), e as horas se somam.
- **Os canais oficiais** mostram o selo roxo **"pontos ativos"** (dá para resgatar ali) ou **"em breve"**, como no jogo.
- **O bônus de cada conta** mostra o que está valendo e quanto tempo falta. Por exemplo: "+15% XP · 42min".
- **O ponto vermelho** no botão 📺 Lives acende quando tem live com pontos ativos no ar e alguma conta vinculada está sem bônus.

### ✨ Novidades
- **Novo alerta "⏰ Bônus da Twitch acabou"**, para você saber a hora de resgatar mais horas.

## v1.3.0 — 📱 Painel do celular novo, mais limpo

### ✨ Novidades
- **Visual novo no celular:** fundo escuro liso, cartões simples e botões maiores para o dedo. As cores do jogo continuam nos detalhes.
- **Pokébolas, poções, revives e ouro sempre à vista:** uma barra fixa no topo da conta que não some ao rolar.
  - **Fica vermelha com ⚠** quando o estoque está baixo: menos de 50 bolas, 20 poções ou 5 revives.
  - **Toque num bloco** para ver o estoque por tipo, com um botão **"Comprar"** que abre a loja já na aba certa.
- **Poções e revives** agora aparecem no painel. Antes, só dava para ver dentro da loja.
- **Na aba Geral,** cada conta mostra pokébolas, poções e revives em destaque, para ver de relance qual conta precisa de reposição.
- **Mais limpo:** capturas, achados e a tela ficam em seções que abrem e fecham, e o celular lembra como você deixou.

## v1.2.0 — 📺 Lives parceiras da Twitch

### ✨ Novidades
- **Novo botão 📺 Lives no topo**, com o mesmo visual da tela da Twitch do PokeIdle:
  - as lives oficiais **ao vivo** primeiro, com o selo dourado **"⚡ Bônus ativado"**, os espectadores e o "● AO VIVO";
  - **"✓ você já está lá"** quando o jogo já encontrou as suas contas na live;
  - os canais offline ficam dobrados embaixo.
- **Clique numa live para abrir o canal no seu navegador**, onde você já está logado na Twitch.
- **O bônus de cada conta** aparece no alto do painel: "+15% de XP", "live no ar, ainda não detectado", "offline" ou "Twitch não vinculada".
- **Ponto vermelho piscando no botão** quando tem live com bônus no ar que alguma das suas contas com Twitch vinculada ainda não abriu.
- **Novo alerta "🔴 Live parceira no ar"** quando uma live com bônus começa (no máximo um aviso por live a cada 2 horas).

> O bônus é de quem assiste de verdade: o MultiIdle só mostra as lives e abre o canal no navegador. A conta da Twitch é vinculada no próprio PokeIdle.

## v1.1.1 — 🐛 Caça aos bugs: o MultiIdle não "rouba" mais a sua conta

### 🔧 Correções
- **Abriu a conta no celular ou no navegador? O MultiIdle não toma mais ela de volta.** Antes, quando o jogo mostrava o aviso de "sessão tomada", o MultiIdle recarregava aquela conta depois de 3 minutos e derrubava você de onde estava jogando. Agora a conta fica **⏸️ pausada**: você recebe um aviso e, quando quiser voltar, é só clicar em **"Jogar aqui"** na tela dela.
- **Conta com aviso de bloqueio** (banimento, rede bloqueada) também fica pausada, sem o MultiIdle insistir em recarregar.
- **Página do jogo travando em sequência:** o app recarrega com espera crescente e, se ela fechar 4 vezes em 10 minutos, para e avisa, em vez de ficar em ciclo.
- **Um evento de captura sem os dados do Pokémon** não faz mais o app perder os outros eventos que vieram junto (abates, XP, drops).
- **A notificação "MultiIdle vX pronto"** aparece uma vez só, em vez de repetir a cada 3 horas.
- **Correção de um pequeno vazamento de memória** nos avisos de preço, em sessões muito longas.

### ✨ Novidades
- **O 🔇 de cada conta agora é lembrado** quando o MultiIdle abre de novo.
- **Novo alerta "⏸️ Conta pausada"** no PC e no celular, onde a conta aparece com o status "⏸️ pausada".

## v1.1.0 — 💸 Aviso de preço bom no Mercado

### ✨ Novidades
- **Botão 💸 Preços no topo:** crie regras e o MultiIdle avisa quando aparecer um preço bom no Mercado:
  - um item até um preço, por exemplo "Fire Stone até 500 coins";
  - um item abaixo de uma % da média de 7 dias do próprio jogo;
  - **qualquer item** abaixo de uma % da média (use `*` no nome);
  - um Pokémon até um preço, com a opção "só shiny".
- **O aviso vem com som próprio** ("ding-ding-ding", com liga/desliga e botão Testar), notificação do Windows, histórico e painel do celular, onde o telefone vibra.
- **De onde vêm os avisos:** dos anúncios com **alto-falante**, que chegam ao vivo pelo chat, e do **menor preço** de cada item quando você abre o Mercado de itens em qualquer conta.
- **Sem repetição:** o mesmo anúncio visto pelas 4 contas avisa uma vez só, e anúncios velhos do histórico do chat não avisam.

> O MultiIdle **só avisa**: a compra continua sendo sua, pelo próprio jogo.

## v1.0.4 — 🔁 Retry automático de conta presa carregando

### 🔧 Correções
- **Conta presa carregando depois de um hotfix agora volta sozinha.** Se uma conta com sessão salva passar 2 minutos sem entrar no jogo, o MultiIdle recarrega a página. O mesmo vale se a página nem carregar.
- **As tentativas vão ficando mais espaçadas** (2, 3, 5 e depois a cada 10 minutos), para não martelar o servidor durante o deploy.
- **Da 3ª tentativa em diante, o cache daquela conta é limpo antes de recarregar.** Os logins não são afetados.
- **O "Recarregar agora" automático** vale no máximo 1 vez a cada 5 minutos, para não virar um ciclo durante o deploy.
- **A tela de login de quem saiu da conta** continua sem retry.

## v1.0.3 — ⚡ Muito menos CPU com o app na bandeja

### ⚡ Desempenho
- **Com o MultiIdle minimizado, na bandeja ou coberto, o PC para de desenhar as 4 contas.** No teste, o consumo caiu de **46% para menos de 2%** de CPU.
- **As contas continuam conectadas e farmando normalmente:** os relógios do jogo (o "ping" a cada 25 s e o vigia de conexão) seguem no ritmo certo, mesmo depois de horas escondido.

## v1.0.2 — 🎞️ Limite de FPS

### ⚡ Desempenho
- **Novo botão 🎞️ no topo:** limita quantos quadros por segundo cada conta desenha (60, 30, 20 ou 10). O padrão é **30**, metade do desenho de antes. O jogo não fica em câmera lenta, só menos fluido, e o farm, que acontece no servidor, não muda.
- **Contas que ninguém está vendo caem para 1 quadro por segundo sozinhas:** janela minimizada ou na bandeja, ou outra conta ampliada no ⛶.

### 🔧 Correções
- **O alerta pisca 7 vezes e o anel dourado fica parado,** em vez de piscar sem parar até você clicar.

## v1.0.1 — 🧹 Tela do celular mais simples

### 🔧 Correções
- **Saem as notificações pelo app ntfy:** a seção da janela 📱 Celular e a coluna 📱 dos alertas.
- O painel do celular, em casa e pelo Tailscale, continua igual.

## v1.0.0 — 🎉 Primeira versão

### ✨ Novidades
- **4 contas do PokeIdle numa janela só,** cada uma com seu login salvo.
- **Layouts 2×2, 1 grande + 3 e 4 lado a lado,** com divisórias ajustáveis e zoom por conta.
- **O AFK continua com a janela minimizada.** O X esconde o app na bandeja.
- **Alertas:** shiny visto ou capturado, capturas, desmaio, boss, item vendido no Market, pokébolas acabando e conta travada. Os alertas têm sons próprios e notificação do Windows.
- **Recarrega sozinho** a conta que travar e aperta o "Recarregar agora" quando o jogo atualiza.
- **🍃 Modo Economia** do jogo, numa conta ou em todas.
- **📱 Painel no celular:** nível, equipe com HP, sessão por hora, pokébolas, **loja** (comprar bolas e poções), tela ao vivo e alertas. Funciona em casa e, com o Tailscale, de qualquer lugar.
- **Atualização automática:** as versões novas chegam sozinhas.
