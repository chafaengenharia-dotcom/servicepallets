# ServicePallets MVP v0.2

## Testar sem instalar nada (demo)
Abra `demo/ServicePallets_demo.html` no navegador (ou o link da demo publicada). É o mesmo app, com o mesmo Code.gs,
rodando com uma planilha simulada no próprio navegador. A barra amarela troca entre comprador, vendedor e Carambeí,
mostra os e-mails simulados e reinicia os dados de exemplo. 
## Como o código está organizado
- `Code.gs`: servidor (Apps Script). Cole como está.
- `src/app.js` e `src/pagina.html`: código da tela, legível. **Edite aqui**, não no Index.html.
- `python3 montar.py` gera o `Index.html` (para colar no Apps Script) e a demo.
- O `Index.html` leva o código da tela codificado em base64, porque o HtmlService do Apps Script
  quebra JavaScript moderno embutido na página (corta o que vem depois de `//` e se perde em template strings).

## Como instalar no Google Apps Script

1. Acesse https://script.google.com com a conta Google da Carambeí Pallets e clique em **Novo projeto**.
2. Apague o conteúdo de `Code.gs` e cole o arquivo `Code.gs` desta pasta.
3. Na linha `const EMAIL_ADMIN = ...`, coloque o e-mail do administrador.
4. Clique em **+ > HTML**, dê o nome `Index` e cole o arquivo `Index.html`.
5. Escolha a função `setup` e clique em **Executar**. Autorize (Planilhas, Drive, Gmail, Maps e acesso externo).
   Isso cria a planilha `ServicePallets_DB` (com a aba **Modelos** já preenchida com os 8 modelos técnicos),
   a pasta `ServicePallets_Fotos` e o gatilho que confere pagamentos a cada 10 minutos.
6. **Implantar > Nova implantação > App da Web**: Executar como **Eu**, Quem pode acessar **Qualquer pessoa**.
7. Na aba **Config** da planilha, preencha (se quiser) `comissao_pct`, `frete_agenciadora_km`, `frete_agenciadora_minimo`
   e `raio_agenciadora_km`. Deixando o valor por km vazio, o frete da Carambeí é cotado à mão no painel admin.

## Base de clientes (aba Usuarios)

A aba `Usuarios` da planilha guarda vendedores e compradores: tipo (PJ/PF), CNPJ/CPF, inscrição estadual, contatos, endereço completo, data do aceite dos termos e último acesso. Vendedores têm ainda frota própria, capacidade mensal, chave Pix e forma de pagar a comissão; compradores têm o segmento. As colunas novas ficam no fim da aba, então uma planilha antiga continua funcionando (o `setup()` acrescenta o que falta). No app, a Carambeí vê tudo em **Admin > Clientes**, com busca e o total comprado/vendido de cada um. Cada cliente edita os próprios dados em **Perfil**.

## Pagamento pelo app (Mercado Pago)
1. Crie ou use a conta Mercado Pago da Carambeí e acesse https://www.mercadopago.com.br/developers/panel/app.
2. Crie uma aplicação (Checkout Pro) e copie o **Access Token** (comece pelo de teste).
3. No `Code.gs`, cole o token na função `configurarMercadoPago` e execute essa função uma vez.
   O token fica nas propriedades do script, nunca na planilha.
4. Sem o token, o app fica em **modo simulação**: o comprador vê um checkout de teste e aprova o pagamento com um clique.

Nesta versão o dinheiro cai na conta da Carambeí, que repassa ao vendedor (pallets menos comissão, mais o frete quando
a entrega é do vendedor). O painel admin lista os repasses pendentes.

## Limites da conta Google comum (sem Workspace)
- E-mails: 100 destinatários por dia (código de login e avisos contam).
- Cálculo de rota (Google Maps): 1.000 consultas por dia; o app guarda cada rota por 6 horas.
- Gatilhos: 90 minutos de execução por dia.
- Fotos ficam públicas por link no Drive.
