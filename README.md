<div align='center'>
  <img width="600" height="600" alt="icon" src="https://github.com/user-attachments/assets/8baeb85e-e73b-4425-bc67-6f52e8383de8" />
</div>

# MultiIdle

Até 4 contas do [PokeIdle](https://pokeidle.io/app) numa janela só, para deixar AFK sem precisar de 4 abas.

Projeto de fã, sem ligação oficial com o PokeIdle.

## Instalar
1. Baixe o `MultiIdle-Setup-x.y.z.exe` mais recente em [Releases](https://github.com/GiovanniSguizzardi/MultiIdle/releases/latest).
2. Abra o instalador. O Windows pode mostrar **"O Windows protegeu o computador"**, porque o app não tem assinatura digital paga. Clique em **Mais informações → Executar assim mesmo**.
3. Entre com uma conta em cada painel. Os logins ficam salvos.

### No Linux
1. Baixe o `MultiIdle-x.y.z.AppImage` mais recente em [Releases](https://github.com/GiovanniSguizzardi/MultiIdle/releases/latest).
2. Marque como executável e abra: `chmod +x MultiIdle-*.AppImage` e depois `./MultiIdle-*.AppImage` (ou clique duas vezes, depois de marcar "Permitir executar como programa" nas propriedades do arquivo).
3. Se aparecer **"AppImages require FUSE to run"**, instale a FUSE 2: `sudo apt install libfuse2t64` no Ubuntu 24.04 ou mais novo, `sudo apt install libfuse2` no 22.04. Sem instalar nada, dá pra abrir com `./MultiIdle-*.AppImage --appimage-extract-and-run`.
4. Se ele fechar sozinho com um erro de **"SUID sandbox"** (acontece no Ubuntu 24.04 ou mais novo), abra com `./MultiIdle-*.AppImage --no-sandbox`. Isso desliga uma proteção do Chromium: as páginas abertas no app (o jogo, a Twitch e a Kick) ficam menos isoladas do resto do sistema.

No Linux, o ícone da bandeja depende da área de trabalho: no GNOME (padrão do Ubuntu) precisa da extensão AppIndicator; no KDE funciona direto. "Iniciar com o Windows" não existe no Linux. Para voltar à janela escondida sem a bandeja, abra o MultiIdle de novo.

## Atualizações
O MultiIdle procura versão nova sozinho (ao abrir e a cada 3 horas) e baixa em segundo plano. Quando terminar, aparece um botão dourado **"🔄 Atualizar para vX"** no topo. As contas voltam logadas depois da atualização.

## O que ele faz
- **4 contas, cada uma com login próprio.** O layout pode ser 2×2, 1 grande + 3 pequenas ou 4 lado a lado, com divisórias ajustáveis e zoom por conta.
- **Não deixa o jogo desacelerar** quando a janela está minimizada. O X esconde o app na bandeja, e as contas continuam rodando.
- **Alertas:** shiny visto ou capturado, capturas, desmaio, boss, item vendido no Market, pokébolas acabando e conta travada. Os alertas aparecem como notificação do Windows, com sons próprios.
- **💸 Aviso de preço bom no Mercado:** você cria regras ("Fire Stone até 500", "qualquer item abaixo de 70% da média", "Pikachu shiny até 10.000") e o MultiIdle avisa quando aparecer, pelos anúncios com alto-falante e pelo menor preço da vitrine. Ele só avisa: a compra é sua, pelo jogo.
- **🎯 HUNT:** o botão HUNT de cada conta abre, por cima da tela dela, onde o pokémon em campo ganha mais XP por hora: todas as hunts simuladas com os stats reais dele, o XP/h do pokémon e do treinador já com os bônus ativos, abates/h, tempo até o próximo nível, risco de morte e o melhor golpe. O **▶ Ir** leva a conta direto para a hunt escolhida. As fórmulas vêm do próprio jogo, sempre na versão no ar. Motor baseado no [/hunt for PokeIdle](https://chromewebstore.google.com/detail/hunt-for-pokeidle/mhnplloljgchpfpcpbhmcokmnefodjnh), de Liang, usado com autorização dele.
- **📋 Modo Painel:** um botão no topo troca a tela do jogo de cada conta por um card com onde ela está, treinador, equipe com HP, pokébolas, ouro, a melhor hunt (com ▶ Ir) e o último alerta. A cena do jogo quase para, então fica leve como na bandeja. O **👁 Ver o jogo** mostra a tela de uma conta quando precisar.
- **💎 Preço:** escolha a conta e um pokémon dela e veja por quanto anunciar no Mercado, em Gemas. O preço sai das vendas dos últimos 30 dias que mais se parecem com o seu (nível, nota, potência, shiny, Z-Move e AoE), com mais peso pras recentes, e dos parecidos à venda agora. Mostra as opções vender rápido, preço bom e sem pressa, o motivo do preço e as vendas e anúncios usados. Ele só lê o Mercado: quem anuncia é você. Método do Precificador do [Z Deck](https://github.com/dgomes04/z-deck), de dgomes04 (MIT).
- **🤖 Auto (tudo começa desligado):** repõe revives, poções e pokébolas na loja **com ouro** quando acabam (só os itens que a automação do jogo daquela conta usa, e nunca o ouro que você mandou guardar), coloca ovo na chocadeira quando uma esvazia (Shiny Egg primeiro, depois P4, P3 e P2) e, nas contas que você marcar, troca de hunt sozinho a cada 15 min pela melhor do 🎯 HUNT sem risco de morte, se ela render pelo menos 10% a mais. Nunca gasta diamante. Cada compra, ovo e troca aparece no 🔔. Ideias da reposição e da chocadeira vindas do [Z Deck](https://github.com/dgomes04/z-deck), de dgomes04 (MIT).
- **🔁 Migrar:** leva as contas logadas e as configurações do MultiIdle pra outro PC com um código protegido por uma senha que você escolhe. Os logins da Twitch e da Kick ficam de fora.
- **📺 Lives parceiras da Twitch:** a lista das lives oficiais do PokeIdle, no mesmo visual do jogo, com o bônus de cada conta. Um clique abre a live no seu navegador.
- **📺 Assistindo:** uma janela à parte com até 4 lives, da Twitch ou da Kick, pra farmar os pontos dos canais sem abrir o navegador. Cada vaga tem um seletor Twitch/Kick; o ⛶ abre a live em tela cheia. Com mais de 2 lives do mesmo site os pontos podem não entrar direito. Você escolhe os canais e entra na sua conta de cada site uma vez; as lives começam mudas e voltam abertas quando o app abre. O X manda a janela pra bandeja com as lives rodando; o ⏹ Fechar as lives para tudo.
- **Recarrega sozinho** a conta que travar e aperta o "Recarregar agora" quando o jogo atualiza.
- **🍃 Modo Economia** do próprio jogo, numa conta ou em todas, para pesar menos no PC.

## O que ele NÃO faz
Ele não joga por você: não captura, não ataca e não joga pokébolas (isso é a automação do próprio jogo). Com o 🤖 Auto desligado (o padrão), ele não envia nada ao jogo por conta própria: no máximo recarrega a página, aperta o "Recarregar agora" e manda a troca de hunt quando **você** clica em **▶ Ir**. O 💎 Preço só manda pedidos de leitura do Mercado (o histórico de vendas e a vitrine), os mesmos que a tela do Mercado do jogo manda. Ligado, o 🤖 Auto manda só três mensagens, as mesmas dos botões do jogo: comprar na loja com ouro, colocar ovo na chocadeira e trocar de hunt. Os Termos do PokeIdle permitem automação (sem exploits, sem passar de 4 contas e sem sobrecarregar o servidor). Ele nunca gasta diamante nem mexe no Mercado.

## Para quem desenvolve
```
npm install
npm start          # ou MultiIdle.bat
npm run testes     # auto-testes da leitura dos eventos e do estado do jogo
npm run build      # gera o instalador em dist/ (sem publicar)
```
Para publicar uma versão nova, use `Publicar-Atualizacao.bat`. Ele precisa da variável de ambiente `GH_TOKEN`, e o passo a passo está dentro do arquivo.
