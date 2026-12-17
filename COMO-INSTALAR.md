# Portal do Projeto: como colocar no ar

Leva uns 20 minutos. É o mesmo caminho do app da Tissi: Supabase guarda os dados e o GitHub Pages deixa o site no ar.

Antes de configurar, dá para abrir o `index.html` direto no navegador: sem o Supabase, o portal abre em **modo demonstração**.

---

## 1. Criar o banco no Supabase

Se você já tinha rodado uma versão anterior do `supabase.sql`, rode o arquivo novo inteiro de novo. Ele só acrescenta o que falta e não apaga dados.

Na primeira vez que o SQL roda num banco sem nenhum cliente, ele já cadastra a Dra. Fáthima Oliveira (agenda de segunda a sexta) (Reels na segunda, caixinha na terça, carrossel na quarta, post na quinta e Reels na sexta) e a Tissiana Ramos (Reels na terça e na quinta), as duas começando na semana 1 desta segunda-feira. Depois é só colocar o e-mail e o WhatsApp de cada uma em Configurações do cliente (ícone de engrenagem na visão geral).


1. Entre em supabase.com e clique em **New project**. Use um projeto novo e separado do da Tissi.
2. Dê um nome (ex.: `portal-projeto`), crie uma senha qualquer e escolha a região **South America (São Paulo)**.
3. Quando o projeto terminar de criar, abra **SQL Editor > New query**.
4. Abra o arquivo `supabase.sql`, copie **tudo**, cole no editor e clique em **Run**. Tem que aparecer *Success*.

## 2. Ajustar o login

1. Vá em **Authentication > Sign In / Providers > Email**.
2. Deixe o **Email** ativado.
3. Desligue **Confirm email** (recomendado). Assim o cliente cria o acesso e já entra. Só consegue se cadastrar quem tiver o e-mail liberado por você num projeto.

## 3. Ligar o portal ao Supabase

1. No Supabase, abra **Project Settings > API** (ou **Data API**).
2. Copie a **Project URL** e a chave **anon public**.
3. Abra o `config.js` e cole:
   - `SUPABASE_URL: "https://xxxx.supabase.co"`
   - `SUPABASE_ANON_KEY: "eyJ..."`
   - `WHATSAPP: "5577999999999"` (opcional; aparece como botão "Falar com o Ian" para o cliente)

A chave *anon* pode ficar pública. Quem protege os dados são as regras de segurança que o `supabase.sql` criou.

## 4. Subir no GitHub Pages

1. No GitHub, crie um repositório novo (ex.: `portal`). Para o Pages grátis, ele precisa ser **público**.
2. Clique em **Add file > Upload files** e arraste **todos os arquivos e pastas** (`index.html`, `styles.css`, `config.js`, `manifest.json`, `sw.js`, `js/`, `icons/`). Clique em **Commit changes**.
3. Vá em **Settings > Pages**, escolha **Deploy from a branch**, branch **main**, pasta **/(root)** e salve.
4. Em 1 ou 2 minutos aparece o link, algo como `https://seuusuario.github.io/portal/`.

## 5. Avisar o Supabase qual é o link

1. No Supabase, abra **Authentication > URL Configuration**.
2. Em **Site URL**, cole o link do portal.
3. Em **Redirect URLs**, adicione o mesmo link. Isso faz o "Esqueci minha senha" voltar para o portal.

## 6. Criar a SUA conta (antes de mandar para qualquer cliente)

1. Abra o link do portal.
2. Clique em **Primeiro acesso**, use o seu e-mail e crie a senha.
3. **A primeira conta criada vira a conta do Ian (administrador).** Por isso faça isso antes de divulgar o link.

## 7. Manter o Supabase acordado

O plano grátis pausa o projeto depois de 7 dias sem uso. O arquivo `.github/workflows/manter-ativo.yml` chama o Supabase todo dia. Ele lê o endereço e a chave pública do `config.js`, então não precisa configurar mais nada.

## 8. Cadastrar um cliente

1. No painel, clique em **Novo cliente** e preencha nome, profissão, @ e **e-mail do cliente**.
2. O portal mostra a mensagem de convite pronta. Copie e mande no WhatsApp.
3. O cliente entra no link, clica em **Primeiro acesso**, usa aquele e-mail e começa pelo briefing.

---

## 9. Instalar no celular

O portal funciona como aplicativo, sem passar por loja. Abra o seu link do GitHub Pages no celular e:

- **iPhone:** abra no Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".
- **Android:** abra no Chrome, toque nos três pontinhos e depois em "Instalar app".
- **Computador:** no Chrome ou no Edge, clique no ícone de instalar na barra de endereço.

Ele abre em tela cheia, com ícone próprio, e o botão "Instalar no celular" no menu mostra esse passo a passo. Seus clientes podem instalar do mesmo jeito.

## Dia a dia

- **Hoje:** é a sua tela inicial. Mostra o que é seu em todos os clientes (atrasado, hoje, até domingo), o tempo de cada tarefa e a carga da semana. O botão Focar abre o cronômetro e grava o tempo real quando você conclui.
- **Quadro da semana:** dentro de cada cliente, a visão geral mostra a semana atual em 5 etapas (Demandas, Em produção, Gravação, Aprovação, Pronto). O que atrasou aparece na semana atual com a etiqueta "Veio da S4".
- **Agenda de postagem:** cada cliente tem os dias e formatos dela (o padrão é segunda, quarta e sexta). Toda semana esses conteúdos entram sozinhos em Demandas, já com a data certa. Dá para mudar a agenda de cada cliente na engrenagem e a agenda padrão em Configurações. Se você apagar ou mudar um conteúdo que veio da agenda, ele não volta.
- **Estúdio (menu lateral, só você vê):** o centro de virais do portal.
  - **Virais reais do Instagram:** com o token do Apify em Configurações, toda segunda, na primeira vez que você abre o Estúdio, o portal puxa os Reels mais vistos das hashtags (do Brasil e de fora) e dos perfis de referência que você escolher. Entram só os dos últimos 14 dias e acima do mínimo de plays que você definir, com plays, curtidas, comentários, duração, áudio e, se você ligar, a transcrição da fala. A IA lê legenda e fala e descreve o modelo de cada um (gancho, gravação, edição, por que funciona, se é do Brasil ou gringo e para qual cliente serve). Tudo cai em "Para aprovar".
  - **Um viral por dia:** o que você aprova é distribuído na semana, um por dia, na faixa de dias do Estúdio. A referência do dia também aparece na tela Hoje. Dá para fixar outra em qualquer dia.
  - **Adaptação por cliente:** cada viral tem uma aba por cliente. Escolha "Pelo posicionamento" (a IA cria a partir da estratégia) ou "Com a minha ideia" (você escreve a ideia e a IA usa a estrutura do viral a serviço dela). Sai título, gancho, roteiro, legenda, como gravar e como editar, cada parte com copiar e editar. "Mandar para a semana" coloca tudo no próximo conteúdo daquele formato na agenda do cliente.
  - **Formatos virais e Áudios em alta:** banco de modelos fixos por formato e os áudios da semana (a busca da IA na web traz os áudios).
  - **Custos:** o plano gratuito do Apify dá US$ 5 de uso por mês, e o coletor oficial cobra cerca de US$ 2,60 a cada mil Reels; uma busca por semana usa uns 150 a 200. A transcrição é cobrada à parte, por minuto de áudio.
- **IA dentro do portal (com a chave da Anthropic em Configurações):**
  - **Planejar com IA** (visão geral do cliente): define tema, gancho, ideia e linha editorial de todas as demandas vazias da semana, usando estratégia, virais aprovados e o foco que você pedir, sem repetir temas recentes. Você revisa antes de aplicar e pode mandar já escrever roteiro e legenda.
  - **Montar com IA** (Estratégia da marca): monta posicionamento, persona, linhas editoriais com pesos, tom de voz e bio a partir do briefing.
  - **Aplicar com IA** (no conteúdo com ajuste pedido): reescreve roteiro e legenda aplicando os comentários do cliente.
  - **Reescrever com IA** (Resumo da semana) e **Escrever com IA** (Resultados do mês: leitura e 3 ajustes).
  - **Escrever com IA** em qualquer card de conteúdo.
  - Sem a chave, cada botão mostra o pedido pronto para você copiar e colar no Claude. A Anthropic cobra por uso, direto no seu cartão.
- **Busca rápida:** Ctrl K (ou o botão Buscar no topo) leva a qualquer cliente, seção, conteúdo, referência ou ação.
- **Novidades dos clientes:** na tela Hoje, quem aprovou, gravou ou pediu ajuste nos últimos 4 dias.
- **Cliente vê como gravar:** quando um conteúdo com modelo vai para Gravação, o cliente vê o passo a passo e o link do vídeo de exemplo junto do roteiro.
- **Semanas:** a semana 1 começa na segunda-feira da data de início. Toda segunda a semana vira sozinha.
- **Tarefas de início de projeto:** em Configurações você define horas por semana, tempo de cada tipo de tarefa e as tarefas fixas do método (call de imersão, manual da marca, relatórios). Cliente novo já nasce com elas.
- **Resumo da semana:** o botão na visão geral monta o resumo com os dados da semana. Você edita, copia para o WhatsApp e publica no portal.
- **WhatsApp do cliente:** cadastre nas configurações do projeto para o botão Lembrar abrir a conversa pronta.

- **Calendário:** clique em um dia para criar conteúdo. Cada conteúdo tem formato, linha editorial, etapa, roteiro, legenda, artes e links.
- **Mandar para gravar:** o roteiro aparece para o cliente em *Roteiros para gravação*, com teleprompter.
- **Enviar para aprovação:** suba as artes (carrossel na ordem) ou cole o link do vídeo editado no Drive (compartilhado como "qualquer pessoa com o link"). O cliente vê igual ao Instagram e aprova ou pede ajuste no slide exato.
- **Ajustes:** quando você reenvia, a versão antiga fica guardada e os comentários são marcados como resolvidos.
- **Resultados:** no fim do mês, clique em *Lançar mês*. Os gráficos e o crescimento desde o início são calculados sozinhos.
- **PDF:** briefing, estratégia e resultados têm botão de PDF (use "Salvar como PDF" na janela de impressão).

### Microfone: fale e o portal organiza

O botão verde de microfone fica no canto da tela no computador e no meio da barra de baixo no celular (no computador, a tecla M também abre). Fale do jeito natural, por exemplo logo depois de uma reunião: "Reunião com a Dra. agora. Ela quer um carrossel sobre birra no mercado para semana que vem, pediu para mudar a bio, e vai me mandar os depoimentos até segunda."

O portal transcreve, a IA separa cada tarefa, escolhe o cliente, o tipo e o prazo, procura o que já existe para atualizar em vez de duplicar e mostra tudo para você conferir. Você pode desmarcar, trocar o título, o cliente ou a data, e toca em Aplicar. Se você contar uma reunião, ela também guarda a ata nas demandas daquele cliente.

Para funcionar, o portal precisa de uma chave grátis do **Groq** (não pede cartão):

1. Entre em **console.groq.com** e crie a conta (dá para entrar com o Google).
2. Vá em **API Keys**, toque em **Create API Key** e copie a chave (começa com `gsk_`).
3. No portal, vá em **Configurações**, na parte "IA e microfone", cole a chave e salve.

Essa mesma chave liga a IA do resto do portal (planejar a semana, montar estratégia, escrever no modelo, resumo da semana). O plano grátis tem limite por minuto e por dia, que sobra para o uso de uma pessoa. As chaves pagas da Anthropic e da OpenAI continuam opcionais: a da Anthropic escreve um texto mais refinado e é a única que pesquisa virais na internet.

Se faltar internet ou a IA falhar, nada se perde: o texto fica guardado e aparece quando você abrir o microfone de novo, e dá para guardar como anotação nas demandas do cliente.

### Demandas além do conteúdo

Briefing, referências, estratégia, design, perfil, anúncios, páginas, gravações, relatórios e pedidos ao cliente ficam em **Demandas**, no menu de cada cliente. Para criar, use "Nova demanda" (no Hoje, em Demandas ou no "Adicionar" do quadro da semana) e escolha o tipo.

Cada demanda tem tipo, quem faz, prazo, prioridade, descrição, checklist, links (Drive, Canva, Figma) e a entrega. Se marcar "Precisa da aprovação do cliente", ela vai para a aprovação dele. Nos pedidos ao cliente, ele responde com um texto ou um link e marca como feito.

Os tipos são seus: em Configurações, em "Tipos de demanda", você cria, renomeia, troca ícone e cor, define quem faz, se o cliente aprova e o checklist que já vem pronto.

### Cada formato tem o seu espaço

Ao escolher o formato de um conteúdo, os campos mudam na hora:

- **Reels:** gancho, roteiro, como gravar, como editar e legenda.
- **Reels reagindo:** link do vídeo que vai reagir, gancho, roteiro da reação, como gravar, como editar e legenda.
- **Carrossel:** texto de cada slide (capa e slides, com adicionar, mover e tirar), direção de arte e legenda.
- **Caixinha de perguntas:** cada pergunta com a resposta, direção de arte e legenda.
- **Post pessoal:** foto ou momento, texto na imagem e legenda.
- **Post:** título da arte, texto de apoio, direção de arte e legenda.
- **Stories:** sequência de telas, cada uma com o tipo (fala, texto, enquete e outros), e a chamada final.

Se você trocar o formato no meio, o que já foi escrito no outro formato fica guardado. A IA escreve no formato certo, e o cliente vê o conteúdo do jeito que vai sair, inclusive os slides em texto antes da arte ficar pronta.

## Limites do plano grátis

- 500 MB de banco e 1 GB de arquivos. Imagens são comprimidas antes de subir. Vídeos entram por link do Drive.
- Arquivo de até 50 MB.

## Atualizar o portal no futuro

Substitua os arquivos no GitHub, **menos o `config.js`** (senão você apaga suas chaves).
