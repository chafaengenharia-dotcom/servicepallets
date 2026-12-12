/**
 * ServicePallets — MVP v0.2 (Google Apps Script + Google Sheets)
 * Carambeí Pallets (agenciadora)
 *
 * Instalação: veja LEIAME.md
 * Novidades da v0.2: modelos técnicos de pallet, frete por raio (distância real pelo Google Maps),
 * logística pela agenciadora e pagamento pelo app (Mercado Pago) ou combinado.
 */

const EMAIL_ADMIN = 'troque-pelo-email@gmail.com'; // e-mail do admin (Carambeí Pallets)

const ABAS = {
  // Base de clientes (vendedores e compradores). Colunas novas vão sempre no FIM, para não desalinhar dados já gravados.
  Usuarios: ['id', 'tipo', 'nome', 'empresa', 'cnpj_cpf', 'email', 'whatsapp', 'cidade', 'uf', 'status', 'cobranca_comissao', 'criado_em',
    'tipo_pessoa', 'inscricao_estadual', 'telefone', 'cep', 'endereco', 'numero', 'bairro', 'chave_pix', 'frota_propria',
    'capacidade_mensal', 'segmento', 'observacoes', 'aceite_termos_em', 'ultimo_acesso'],
  Modelos: ['modelo', 'norma', 'dimensoes_mm', 'entradas', 'face', 'madeira', 'fixacao',
    'carga_estatica_kg', 'carga_dinamica_kg', 'carga_rack_kg', 'tratamento', 'aplicacoes'],
  Anuncios: ['id', 'vendedor_id', 'titulo', 'modelo', 'norma', 'dimensoes_mm', 'entradas', 'face', 'madeira', 'fixacao',
    'carga_estatica_kg', 'carga_dinamica_kg', 'carga_rack_kg', 'tratamento', 'aplicacoes', 'condicao',
    'preco_unit', 'qtd_minima', 'estoque', 'cidade', 'uf',
    'entrega', 'raio_km', 'frete_faixas', 'pagamentos', 'descricao', 'foto_urls', 'status', 'criado_em'],
  Pedidos: ['id', 'anuncio_id', 'vendedor_id', 'comprador_id', 'quantidade', 'preco_unit', 'subtotal',
    'logistica', 'distancia_km', 'frete', 'total', 'forma_pagamento', 'endereco_entrega', 'data_desejada', 'observacao',
    'status', 'motivo', 'mp_preference_id', 'mp_payment_id', 'pago_em', 'comissao', 'repasse_valor', 'repasse_status', 'comissao_cobranca', 'comissao_cobranca_status', 'frete_cobranca_status', 'entregue_em',
    'criado_em', 'atualizado_em'],
  Historico_Pedidos: ['pedido_id', 'status_anterior', 'status_novo', 'usuario_id', 'data', 'comentario'],
  Avaliacoes: ['pedido_id', 'avaliador_id', 'avaliado_id', 'nota', 'comentario', 'data'],
  Config: ['chave', 'valor', 'descricao']
};

// Lista técnica enviada pela Carambeí Pallets (Modelos_de_Paletes_de_Madeira.xlsx)
const MODELOS_PADRAO = [
  ['Pallet PBR (Padrão Brasileiro)', 'ABRAS', '1000 × 1200', '4 entradas', 'Face simples', 'Pinus ou Eucalipto', 'Pregos anelados ou espirais', 'Até 4.000', '1.200 a 1.500', '~1.000', 'Opcional (HT)', 'Giro em CDs, porta-pallets, supermercados e linhas automatizadas'],
  ['Pallet PBR Tratado HT (Exportação)', 'ABRAS / NIMF 15 (ISPM 15)', '1000 × 1200', '4 entradas', 'Face simples', 'Pinus ou Eucalipto', 'Pregos anelados ou espirais', 'Até 4.000', '1.200 a 1.500', '~1.000', 'Obrigatório HT (56 °C / 30 min) com marcação IPPC', 'Exportação'],
  ['Euro Pallet (EUR / EPAL)', 'UIC 435-2 / EPAL', '800 × 1200', '4 entradas', 'Face simples', 'Pinus ou Eucalipto', 'Pregos certificados', 'Até 4.000', '~1.500', '~1.000', 'Geralmente HT/IPPC', 'Cargas fracionadas, corredores estreitos, operações com a Europa'],
  ['Pallet One Way (Descartável)', 'Sem norma fixa', '1000 × 1200 / 800 × 1200', '2 ou 4 entradas', 'Face simples leve', 'Pinus (tábuas mais finas)', 'Pregos anelados/espirais', '1.500 a 2.000', '500 a 1.000', 'Não indicado', 'Opcional (HT para exportação)', 'Ida única sem logística reversa, cargas leves a médias'],
  ['Pallet de Dupla Face (Reversível)', 'Sem norma fixa', '1000 × 1200 / 1200 × 1200', '2 ou 4 entradas (só empilhadeira)', 'Dupla face (reversível)', 'Eucalipto ou Pinus reforçado', 'Pregos anelados ou espirais', 'Até 5.000', '1.500 a 2.500', '1.200 a 1.500', 'Opcional', 'Blocagem, sacarias pesadas, química, cimento e bebidas'],
  ['Pallet de 2 Entradas (Longarina)', 'Sem norma fixa', '1000 × 1200 (variável)', '2 entradas opostas', 'Face simples / dupla', 'Eucalipto ou Pinus', 'Pregos anelados ou espirais', '3.000 a 4.500', '1.200 a 1.800', '1.000 a 1.200', 'Opcional', 'Cargas pesadas lineares, movimentação simples com empilhadeira'],
  ['Pallet de 4 Entradas (Tacos)', 'Sem norma fixa', '1000 × 1200 (variável)', '4 entradas (9 blocos)', 'Face simples', 'Pinus ou Eucalipto', 'Pregos anelados ou espirais', '2.500 a 4.000', '1.000 a 1.500', '800 a 1.000', 'Opcional', 'Transpaleteiras e empilhadeiras em docas e corredores estreitos'],
  ['Pallet Sob Medida / Especial', 'Projeto Técnico do Cliente', 'Conforme carga (ex: 1100 × 1100)', '2 ou 4 entradas', 'Customizada', 'Pinus ou Eucalipto selecionados', 'Pregos anelados/espirais', 'Sob projeto', 'Sob projeto', 'Sob projeto', 'Conforme destino', 'Máquinas, peças automotivas, tambores, big bags, contêineres ISO']
];

const CONFIG_PADRAO = [
  ['comissao_pct', 10, 'Comissão da plataforma sobre o valor dos pallets (%), cobrada do vendedor'],
  ['imposto_comissao_pct', '', 'Impostos somados à comissão quando a Carambeí emite a nota (% sobre a comissão). Vazio = 0'],
  ['frete_agenciadora_km', '', 'R$ por km quando a logística é da Carambeí. Vazio = frete cotado manualmente pelo admin'],
  ['frete_agenciadora_minimo', '', 'Frete mínimo da Carambeí (R$)'],
  ['raio_agenciadora_km', '', 'Até quantos km a Carambeí atende. Vazio = sem limite']
];

// Entregas possíveis num anúncio
const ENTREGA = { RETIRADA: 'Retirada no local', PROPRIA: 'Entrega própria', AGENCIADORA: 'Logística Carambeí' };

// Quem pode mover o pedido de um status para outro ("sistema" = só o próprio app, ao confirmar o pagamento)
const TRANSICOES = {
  'Novo': { 'Aceito': 'vendedor', 'Recusado': 'vendedor', 'Cancelado': 'comprador' },
  'Aguardando pagamento': { 'Cancelado': 'comprador', 'Pago': 'sistema' },
  'Pago': { 'Em preparo': 'operador', 'A caminho': 'operador' },
  'Aceito': { 'Em preparo': 'operador', 'A caminho': 'operador' },
  'Em preparo': { 'A caminho': 'operador' },
  'A caminho': { 'Entregue': 'ambos' }
};

/* ============================ SETUP ============================ */

function setup() {
  const props = PropertiesService.getScriptProperties();
  let ss;
  if (props.getProperty('DB_ID')) {
    ss = SpreadsheetApp.openById(props.getProperty('DB_ID'));
  } else {
    // Script criado dentro da planilha (Extensões > Apps Script): usa a própria planilha como banco.
    // Script avulso: cria uma planilha nova.
    ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.create('ServicePallets_DB');
    props.setProperty('DB_ID', ss.getId());
  }
  Object.keys(ABAS).forEach(nome => {
    let sh = ss.getSheetByName(nome);
    if (!sh) sh = ss.insertSheet(nome);
    sh.getRange(1, 1, 1, ABAS[nome].length).setValues([ABAS[nome]]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  ['Sheet1', 'Página1', 'Planilha1'].forEach(n => { const s = ss.getSheetByName(n); if (s && ss.getSheets().length > 1) ss.deleteSheet(s); });

  const modelos = ss.getSheetByName('Modelos');
  if (modelos.getLastRow() < 2) modelos.getRange(2, 1, MODELOS_PADRAO.length, MODELOS_PADRAO[0].length).setValues(MODELOS_PADRAO);
  const cfg = ss.getSheetByName('Config');
  if (cfg.getLastRow() < 2) cfg.getRange(2, 1, CONFIG_PADRAO.length, 3).setValues(CONFIG_PADRAO);

  if (!props.getProperty('PASTA_FOTOS_ID')) {
    // A pasta de fotos fica ao lado da planilha
    const pais = DriveApp.getFileById(ss.getId()).getParents();
    const pai = pais.hasNext() ? pais.next() : DriveApp.getRootFolder();
    props.setProperty('PASTA_FOTOS_ID', pai.createFolder('ServicePallets_Fotos').getId());
  }

  if (!acharPor('Usuarios', 'email', EMAIL_ADMIN)) {
    inserir('Usuarios', {
      id: novoId('U', 'Usuarios'), tipo: 'admin', nome: 'Carambeí Pallets', empresa: 'Carambeí Pallets',
      email: EMAIL_ADMIN.toLowerCase(), cidade: 'Carambeí', uf: 'PR', status: 'aprovado', criado_em: agora()
    });
  }

  // Verifica pagamentos pendentes a cada 10 minutos (garantia caso o aviso do Mercado Pago não chegue)
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'verificarPendentes')) {
    ScriptApp.newTrigger('verificarPendentes').timeBased().everyMinutes(10).create();
  }
  Logger.log('Planilha: ' + ss.getUrl());
}

/** Rode uma vez, colando o Access Token de PRODUÇÃO (ou de teste) da conta Mercado Pago da Carambeí. */
function configurarMercadoPago() {
  const token = 'COLE_AQUI_O_ACCESS_TOKEN';
  PropertiesService.getScriptProperties().setProperty('MP_TOKEN', token);
  Logger.log('Token do Mercado Pago salvo nas propriedades do script (não fica na planilha).');
}

/* ============================ WEB APP ============================ */

function doGet(e) {
  // Volta do Checkout do Mercado Pago: ?pedido=P-0001
  if (e && e.parameter && e.parameter.pedido) {
    try { verificarPagamento_(e.parameter.pedido); } catch (err) { console.warn(err); }
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('ServicePallets')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// Aviso (webhook) do Mercado Pago. O Apps Script responde com redirecionamento 302, então o MP pode
// considerar o aviso como falho e repetir; por isso também existe o gatilho verificarPendentes().
function doPost(e) {
  try {
    const corpo = JSON.parse((e.postData && e.postData.contents) || '{}');
    const id = (corpo.data && corpo.data.id) || (e.parameter && (e.parameter['data.id'] || e.parameter.id));
    if (id && (corpo.type === 'payment' || (e.parameter && e.parameter.type === 'payment'))) {
      const pg = mp_('get', '/v1/payments/' + id);
      if (pg.external_reference) verificarPagamento_(pg.external_reference);
    }
  } catch (err) { console.warn('Webhook: ' + err); }
  return ContentService.createTextOutput('ok');
}

/* ============================ BANCO (planilha) ============================ */

let DB_CACHE_ = null;
/** Abre a planilha-banco. Se o setup() ainda não rodou, encontra a planilha e roda o setup sozinho. */
function db_() {
  if (DB_CACHE_) return DB_CACHE_;
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('DB_ID')) {
    let ss = null;
    try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { }
    if (!ss) {
      const arqs = DriveApp.getFilesByName('ServicePallets_DB');
      if (arqs.hasNext()) ss = SpreadsheetApp.open(arqs.next());
    }
    if (!ss) throw new Error('App ainda não configurado: no editor do Apps Script, rode a função setup.');
    props.setProperty('DB_ID', ss.getId());
    DB_CACHE_ = ss;
    setup(); // primeira vez: cria as abas, modelos, Config e o admin
  }
  DB_CACHE_ = DB_CACHE_ || SpreadsheetApp.openById(props.getProperty('DB_ID'));
  // Versão nova do código com colunas novas: acrescenta os cabeçalhos que faltam (uma vez só)
  const versao = JSON.stringify(ABAS).length + '';
  if (props.getProperty('ESQUEMA') !== versao) {
    Object.keys(ABAS).forEach(nome => {
      let sh = DB_CACHE_.getSheetByName(nome);
      if (!sh) sh = DB_CACHE_.insertSheet(nome);
      sh.getRange(1, 1, 1, ABAS[nome].length).setValues([ABAS[nome]]).setFontWeight('bold');
    });
    props.setProperty('ESQUEMA', versao);
  }
  return DB_CACHE_;
}
function aba_(nome) { return db_().getSheetByName(nome); }
function agora() { return new Date().toISOString(); }
function num(v) { return Number(String(v).replace(',', '.')) || 0; }
function arred(v) { return Math.round(v * 100) / 100; }
function reais(v) { return 'R$ ' + num(v).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

function lerTudo(nome) {
  const valores = aba_(nome).getDataRange().getValues();
  const cab = valores.shift();
  return valores.map(linha => {
    const obj = {};
    cab.forEach((c, i) => { obj[c] = linha[i] instanceof Date ? linha[i].toISOString() : linha[i]; });
    return obj;
  });
}

function acharPor(nome, campo, valor) {
  return lerTudo(nome).find(r => String(r[campo]).toLowerCase() === String(valor).toLowerCase()) || null;
}

function inserir(nome, obj) {
  aba_(nome).appendRow(ABAS[nome].map(c => obj[c] === undefined ? '' : obj[c]));
  return obj;
}

function atualizar(nome, id, mudancas) {
  const sh = aba_(nome);
  const valores = sh.getDataRange().getValues();
  const cab = valores[0];
  for (let i = 1; i < valores.length; i++) {
    if (String(valores[i][0]) === String(id)) {
      Object.keys(mudancas).forEach(c => {
        const col = cab.indexOf(c);
        if (col >= 0) valores[i][col] = mudancas[c];
      });
      sh.getRange(i + 1, 1, 1, cab.length).setValues([valores[i]]);
      return true;
    }
  }
  throw new Error('Registro não encontrado: ' + id);
}

function novoId(prefixo, nome) {
  return prefixo + '-' + String(aba_(nome).getLastRow()).padStart(4, '0');
}

function comTrava_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function config_() {
  const c = {};
  lerTudo('Config').forEach(r => { c[r.chave] = r.valor; });
  return c;
}

/* ============================ LOGIN (código por e-mail) ============================ */

function solicitarCodigo(email) {
  email = String(email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('E-mail inválido');
  const codigo = String(Math.floor(100000 + Math.random() * 900000));
  CacheService.getScriptCache().put('cod_' + email, codigo, 600);
  MailApp.sendEmail(email, 'Seu código ServicePallets: ' + codigo,
    'Use o código ' + codigo + ' para entrar no ServicePallets. Ele vale por 10 minutos.');
  return true;
}

function verificarCodigo(email, codigo) {
  email = String(email || '').trim().toLowerCase();
  const cache = CacheService.getScriptCache();
  if (cache.get('cod_' + email) !== String(codigo).trim()) throw new Error('Código incorreto ou expirado');
  cache.remove('cod_' + email);
  const token = Utilities.getUuid();
  cache.put('tok_' + token, email, 21600);
  const usuario = acharPor('Usuarios', 'email', email);
  if (usuario) atualizar('Usuarios', usuario.id, { ultimo_acesso: agora() });
  return { token: token, usuario: usuario };
}

function sessao_(token) {
  const email = CacheService.getScriptCache().get('tok_' + token);
  if (!email) throw new Error('Sessão expirada. Entre novamente.');
  return { email: email, usuario: acharPor('Usuarios', 'email', email) };
}

function usuarioLogado_(token) {
  const s = sessao_(token);
  if (!s.usuario) throw new Error('Complete seu cadastro');
  if (s.usuario.status === 'bloqueado') throw new Error('Usuário bloqueado');
  return s.usuario;
}

function cadastrar(token, d) {
  const s = sessao_(token);
  if (s.usuario) return s.usuario;
  const tipo = d.tipo === 'vendedor' ? 'vendedor' : 'comprador';
  if (!d.nome || !d.whatsapp || !d.cidade) throw new Error('Preencha nome, WhatsApp e cidade');
  if (!d.aceite) throw new Error('É preciso aceitar os termos de uso');
  return comTrava_(() => {
    const u = inserir('Usuarios', Object.assign(dadosPerfil_(d, tipo), {
      id: novoId('U', 'Usuarios'), tipo: tipo, email: s.email,
      status: tipo === 'vendedor' ? 'pendente' : 'aprovado',
      aceite_termos_em: agora(), ultimo_acesso: agora(), criado_em: agora()
    }));
    if (tipo === 'vendedor') avisar_(EMAIL_ADMIN, 'Novo vendedor aguardando aprovação', u.nome + ' (' + u.email + ') de ' + u.cidade + '-' + u.uf);
    return u;
  });
}

function eu(token) { return sessao_(token).usuario; }

const SO_DIGITOS = v => String(v || '').replace(/\D/g, '');
/** Campos do perfil que o próprio cliente preenche (cadastro e "Meus dados"). */
function dadosPerfil_(d, tipo) {
  const r = {
    nome: d.nome, empresa: d.empresa || '', tipo_pessoa: d.tipo_pessoa === 'PF' ? 'PF' : 'PJ',
    cnpj_cpf: d.cnpj_cpf || '', inscricao_estadual: d.inscricao_estadual || '',
    whatsapp: SO_DIGITOS(d.whatsapp), telefone: SO_DIGITOS(d.telefone), cep: SO_DIGITOS(d.cep),
    endereco: d.endereco || '', numero: d.numero || '', bairro: d.bairro || '',
    cidade: d.cidade, uf: String(d.uf || '').toUpperCase(), observacoes: d.observacoes || ''
  };
  if (tipo === 'vendedor' || tipo === 'admin') {
    r.cobranca_comissao = d.cobranca_comissao === 'boleto_mensal' ? 'boleto_mensal' : 'pix';
    r.chave_pix = d.chave_pix || '';
    r.frota_propria = d.frota_propria === 'sim' ? 'sim' : 'nao';
    r.capacidade_mensal = d.capacidade_mensal || '';
  } else {
    r.segmento = d.segmento || '';
  }
  return r;
}

/** "Meus dados": o cliente atualiza o próprio cadastro. */
function atualizarPerfil(token, d) {
  const u = usuarioLogado_(token);
  if (!d.nome || !d.whatsapp || !d.cidade) throw new Error('Preencha nome, WhatsApp e cidade');
  atualizar('Usuarios', u.id, dadosPerfil_(d, u.tipo));
  return acharPor('Usuarios', 'id', u.id);
}

/* ============================ MODELOS E ANÚNCIOS ============================ */

function listarModelos() { return lerTudo('Modelos'); }

function listarAnuncios(f) {
  f = f || {};
  const vendedores = {};
  lerTudo('Usuarios').forEach(u => { vendedores[u.id] = u; });
  const notas = mediaNotas_();
  return lerTudo('Anuncios')
    .filter(a => a.status === 'ativo' && vendedores[a.vendedor_id] && vendedores[a.vendedor_id].status === 'aprovado')
    .filter(a => !f.busca || (a.titulo + ' ' + a.modelo + ' ' + a.cidade).toLowerCase().includes(f.busca.toLowerCase()))
    .filter(a => !f.modelo || a.modelo === f.modelo)
    .filter(a => !f.condicao || a.condicao === f.condicao)
    .filter(a => !f.uf || a.uf === f.uf)
    .filter(a => !f.entrega || String(a.entrega).includes(f.entrega))
    .filter(a => !f.tratamento || /HT/i.test(a.tratamento))
    .map(a => publico_(a, vendedores[a.vendedor_id], notas))
    .reverse();
}

function obterAnuncio(id) {
  const a = acharPor('Anuncios', 'id', id);
  if (!a) throw new Error('Anúncio não encontrado');
  return publico_(a, acharPor('Usuarios', 'id', a.vendedor_id), mediaNotas_());
}

function publico_(a, v, notas) {
  const r = Object.assign({}, a);
  r.fotos = String(a.foto_urls || '').split('\n').filter(Boolean);
  r.vendedor_nome = v ? (v.empresa || v.nome) : '';
  r.vendedor_nota = notas[a.vendedor_id] || null;
  return r;
}

function meusAnuncios(token) {
  const u = usuarioLogado_(token);
  return lerTudo('Anuncios').filter(a => a.vendedor_id === u.id).map(a => publico_(a, u, {})).reverse();
}

const CAMPOS_TECNICOS = ['modelo', 'norma', 'dimensoes_mm', 'entradas', 'face', 'madeira', 'fixacao',
  'carga_estatica_kg', 'carga_dinamica_kg', 'carga_rack_kg', 'tratamento', 'aplicacoes', 'condicao'];

function salvarAnuncio(token, dados, fotos) {
  const u = usuarioLogado_(token);
  if (u.tipo !== 'vendedor' && u.tipo !== 'admin') throw new Error('Apenas vendedores podem anunciar');
  if (u.status !== 'aprovado') throw new Error('Seu cadastro de vendedor ainda está em análise');

  const urls = (fotos || []).slice(0, 4).map(f => salvarFoto_(f));
  const campos = {
    titulo: dados.titulo, preco_unit: num(dados.preco_unit), qtd_minima: num(dados.qtd_minima) || 1,
    estoque: num(dados.estoque), cidade: dados.cidade || u.cidade, uf: (dados.uf || u.uf).toUpperCase(),
    entrega: dados.entrega, frete_faixas: normalizarFaixas_(dados.frete_faixas),
    pagamentos: dados.pagamentos || '', descricao: dados.descricao || ''
  };
  CAMPOS_TECNICOS.forEach(c => { campos[c] = dados[c] || ''; });
  if (!campos.titulo || !(campos.preco_unit > 0)) throw new Error('Preencha título e preço');
  if (!campos.entrega) throw new Error('Escolha ao menos uma forma de entrega');
  if (!campos.pagamentos) throw new Error('Escolha ao menos uma forma de pagamento');
  const faixas = lerFaixas_(campos.frete_faixas);
  campos.raio_km = faixas.length ? faixas[faixas.length - 1].ate : '';
  if (String(campos.entrega).includes(ENTREGA.PROPRIA) && !faixas.length) {
    throw new Error('Para entrega própria, informe ao menos uma faixa de frete (até X km, valor R$)');
  }

  return comTrava_(() => {
    if (dados.id) {
      const atual = acharPor('Anuncios', 'id', dados.id);
      if (!atual || atual.vendedor_id !== u.id) throw new Error('Anúncio não é seu');
      if (urls.length) campos.foto_urls = urls.join('\n');
      atualizar('Anuncios', dados.id, campos);
      return dados.id;
    }
    const id = novoId('A', 'Anuncios');
    inserir('Anuncios', Object.assign(campos, { id: id, vendedor_id: u.id, foto_urls: urls.join('\n'), status: 'ativo', criado_em: agora() }));
    return id;
  });
}

function pausarAnuncio(token, id, status) {
  const u = usuarioLogado_(token);
  const a = acharPor('Anuncios', 'id', id);
  if (!a || (a.vendedor_id !== u.id && u.tipo !== 'admin')) throw new Error('Sem permissão');
  atualizar('Anuncios', id, { status: status });
  return true;
}

function salvarFoto_(f) {
  const pasta = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('PASTA_FOTOS_ID'));
  const base64 = String(f.base64).split(',').pop();
  const arq = pasta.createFile(Utilities.newBlob(Utilities.base64Decode(base64), 'image/jpeg', f.nome || 'foto.jpg'));
  try { arq.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { }
  return 'https://drive.google.com/thumbnail?id=' + arq.getId() + '&sz=w800';
}

/* ============================ FRETE ============================ */

/** Faixas de frete do vendedor, texto "ate_km:valor;ate_km:valor" (ex.: "20:80;50:150;80:250"). */
function lerFaixas_(txt) {
  return String(txt || '').split(';').map(f => f.split(':'))
    .map(([ate, valor]) => ({ ate: num(ate), valor: num(valor) }))
    .filter(f => f.ate > 0)
    .sort((a, b) => a.ate - b.ate);
}
function normalizarFaixas_(txt) { return lerFaixas_(txt).map(f => f.ate + ':' + f.valor).join(';'); }

/** Distância de carro em km entre a cidade do anúncio e o endereço do comprador (Google Maps, 1.000 consultas/dia). */
function distanciaKm_(origem, destino) {
  const chave = 'dist_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, origem + '|' + destino));
  const cache = CacheService.getScriptCache();
  const salvo = cache.get(chave);
  if (salvo) return Number(salvo);
  const rota = Maps.newDirectionFinder().setOrigin(origem).setDestination(destino)
    .setMode(Maps.DirectionFinder.Mode.DRIVING).setRegion('br').getDirections();
  if (!rota.routes || !rota.routes.length) throw new Error('Não encontrei rota até esse endereço. Confira cidade e UF.');
  const km = Math.round(rota.routes[0].legs[0].distance.value / 100) / 10;
  cache.put(chave, String(km), 21600);
  return km;
}

/**
 * Devolve as opções de entrega para um anúncio e endereço:
 * [{logistica, rotulo, disponivel, frete (null = a cotar), distancia_km, obs}]
 */
function cotarFrete(anuncioId, endereco) {
  const a = acharPor('Anuncios', 'id', anuncioId);
  if (!a) throw new Error('Anúncio não encontrado');
  const ents = String(a.entrega || '').split(';');
  const cfg = config_();
  const opcoes = [];

  if (ents.includes(ENTREGA.RETIRADA)) {
    opcoes.push({ logistica: 'retirada', rotulo: 'Retirar em ' + a.cidade + '-' + a.uf, disponivel: true, frete: 0, distancia_km: '' });
  }
  const precisaDistancia = ents.includes(ENTREGA.PROPRIA) || ents.includes(ENTREGA.AGENCIADORA);
  if (precisaDistancia && !endereco) return { opcoes: opcoes, aviso: 'Informe o endereço para calcular o frete' };
  const km = precisaDistancia ? distanciaKm_(a.cidade + ' - ' + a.uf + ', Brasil', endereco + ', Brasil') : 0;

  if (ents.includes(ENTREGA.PROPRIA)) {
    // Frete do vendedor = valor da primeira faixa que cobre a distância
    const faixa = lerFaixas_(a.frete_faixas).find(f => km <= f.ate);
    opcoes.push({
      logistica: 'vendedor', rotulo: 'Entrega do vendedor', disponivel: !!faixa, distancia_km: km,
      frete: faixa ? arred(faixa.valor) : null,
      obs: faixa ? km + ' km (faixa até ' + faixa.ate + ' km)' : 'Fora do raio do vendedor (' + a.raio_km + ' km)'
    });
  }
  // A logística Carambeí aparece quando o vendedor marcou a opção, ou como alternativa quando ele não entrega até o comprador
  const vendedorNaoAtende = !opcoes.some(o => o.logistica === 'vendedor' && o.disponivel);
  if (ents.includes(ENTREGA.AGENCIADORA) || (vendedorNaoAtende && ents.includes(ENTREGA.PROPRIA))) {
    const raioAg = num(cfg.raio_agenciadora_km);
    const atende = !raioAg || km <= raioAg;
    const temTabela = num(cfg.frete_agenciadora_km) > 0;
    opcoes.push({
      logistica: 'agenciadora', rotulo: 'Logística Carambeí Pallets', disponivel: atende, distancia_km: km,
      frete: atende && temTabela ? arred(Math.max(num(cfg.frete_agenciadora_minimo), km * num(cfg.frete_agenciadora_km))) : null,
      obs: !atende ? 'Fora da área atendida' : (temTabela ? km + ' km' : 'Frete cotado pela Carambeí após o pedido')
    });
  }
  return { opcoes: opcoes, distancia_km: km };
}

/* ============================ PEDIDOS ============================ */

function criarPedido(token, d) {
  const u = usuarioLogado_(token);
  return comTrava_(() => {
    const a = acharPor('Anuncios', 'id', d.anuncio_id);
    if (!a || a.status !== 'ativo') throw new Error('Anúncio indisponível');
    if (a.vendedor_id === u.id) throw new Error('Você não pode comprar do próprio anúncio');
    const qtd = num(d.quantidade);
    if (!(qtd >= num(a.qtd_minima || 1))) throw new Error('Quantidade mínima: ' + a.qtd_minima);
    if (qtd > num(a.estoque)) throw new Error('Estoque disponível: ' + a.estoque);

    // O frete é recalculado no servidor; o valor que veio do navegador não é usado
    const cot = cotarFrete(a.id, d.endereco_entrega);
    const op = cot.opcoes.find(o => o.logistica === d.logistica && o.disponivel);
    if (!op) throw new Error('Forma de entrega indisponível para esse endereço');
    const pags = String(a.pagamentos || 'app;combinado').split(';');
    if (pags.indexOf(d.forma_pagamento) < 0) throw new Error('Forma de pagamento não aceita neste anúncio');
    const subtotal = arred(qtd * num(a.preco_unit));
    const frete = op.frete === null ? '' : op.frete;

    const p = inserir('Pedidos', {
      id: novoId('P', 'Pedidos'), anuncio_id: a.id, vendedor_id: a.vendedor_id, comprador_id: u.id,
      quantidade: qtd, preco_unit: num(a.preco_unit), subtotal: subtotal, logistica: op.logistica,
      distancia_km: op.distancia_km, frete: frete, total: frete === '' ? '' : arred(subtotal + frete),
      forma_pagamento: d.forma_pagamento === 'app' ? 'app' : 'combinado',
      endereco_entrega: d.endereco_entrega || '', data_desejada: d.data_desejada || '', observacao: d.observacao || '',
      status: 'Novo', criado_em: agora(), atualizado_em: agora()
    });
    historico_(p.id, '', 'Novo', u.id, op.logistica === 'agenciadora' ? 'Logística pela Carambeí' : '');
    const v = acharPor('Usuarios', 'id', a.vendedor_id);
    avisar_(v.email, 'Novo pedido ' + p.id + ' — ' + qtd + ' x ' + a.titulo,
      'Você recebeu um pedido de ' + (u.empresa || u.nome) + '. Abra o ServicePallets para aceitar ou recusar.');
    if (op.logistica === 'agenciadora') {
      avisar_(EMAIL_ADMIN, 'Pedido ' + p.id + ' com logística Carambeí',
        'Rota: ' + a.cidade + '-' + a.uf + ' → ' + d.endereco_entrega + ' (' + op.distancia_km + ' km). ' +
        (frete === '' ? 'Informe o valor do frete no painel admin.' : 'Frete calculado: ' + reais(frete)));
    }
    return p.id;
  });
}

/** Comissão da plataforma: % sobre os pallets + impostos sobre a comissão (aba Config). O frete não entra. */
function comissao_(subtotal) {
  const cfg = config_();
  const base = num(subtotal) * num(cfg.comissao_pct) / 100;
  return arred(base * (1 + num(cfg.imposto_comissao_pct) / 100));
}

function historico_(pedidoId, de, para, usuarioId, comentario) {
  inserir('Historico_Pedidos', { pedido_id: pedidoId, status_anterior: de, status_novo: para, usuario_id: usuarioId, data: agora(), comentario: comentario || '' });
}

function meusPedidos(token) {
  const u = usuarioLogado_(token);
  const anuncios = {}; lerTudo('Anuncios').forEach(a => { anuncios[a.id] = a; });
  const usuarios = {}; lerTudo('Usuarios').forEach(x => { usuarios[x.id] = x; });
  const hist = lerTudo('Historico_Pedidos');
  const avals = lerTudo('Avaliacoes');
  return lerTudo('Pedidos')
    .filter(p => p.comprador_id === u.id || p.vendedor_id === u.id || u.tipo === 'admin')
    .map(p => {
      const souVendedor = p.vendedor_id === u.id;
      const outro = usuarios[souVendedor ? p.comprador_id : p.vendedor_id] || {};
      const an = anuncios[p.anuncio_id] || {};
      return Object.assign({}, p, {
        papel: souVendedor ? 'vendedor' : (p.comprador_id === u.id ? 'comprador' : 'admin'),
        titulo: an.titulo || '',
        foto: String(an.foto_urls || '').split('\n')[0] || '',
        outro_nome: outro.empresa || outro.nome || '',
        outro_whatsapp: (p.status === 'Novo' && !souVendedor) ? '' : (outro.whatsapp || ''),
        historico: hist.filter(h => h.pedido_id === p.id),
        ja_avaliei: avals.some(x => x.pedido_id === p.id && x.avaliador_id === u.id),
        acoes: acoesPossiveis_(p, u)
      });
    })
    .reverse();
}

function acoesPossiveis_(p, u) {
  const opcoes = TRANSICOES[p.status] || {};
  return Object.keys(opcoes).filter(novo => {
    const quem = opcoes[novo];
    if (quem === 'sistema') return false;
    if (u.tipo === 'admin') return true;
    if (quem === 'ambos') return p.vendedor_id === u.id || p.comprador_id === u.id;
    // "operador" = quem faz a entrega: o vendedor, ou só a Carambeí quando a logística é dela
    if (quem === 'operador') return p.vendedor_id === u.id && p.logistica !== 'agenciadora';
    return (quem === 'vendedor' && p.vendedor_id === u.id) || (quem === 'comprador' && p.comprador_id === u.id);
  });
}

function mudarStatus(token, pedidoId, novo, comentario) {
  const u = usuarioLogado_(token);
  return comTrava_(() => {
    const p = acharPor('Pedidos', 'id', pedidoId);
    if (!p) throw new Error('Pedido não encontrado');
    if (acoesPossiveis_(p, u).indexOf(novo) < 0) throw new Error('Mudança não permitida: ' + p.status + ' → ' + novo);
    if (novo === 'Recusado' && !comentario) throw new Error('Informe o motivo da recusa');

    if (novo === 'Aceito') {
      const a = acharPor('Anuncios', 'id', p.anuncio_id);
      const resta = num(a.estoque) - num(p.quantidade);
      if (resta < 0) throw new Error('Estoque insuficiente (' + a.estoque + ')');
      atualizar('Anuncios', a.id, { estoque: resta, status: resta === 0 ? 'esgotado' : a.status });
      if (p.forma_pagamento === 'app') novo = 'Aguardando pagamento';
    }
    if (novo === 'Cancelado' && p.status === 'Aguardando pagamento') devolverEstoque_(p);

    const mud = { status: novo, motivo: comentario || p.motivo, atualizado_em: agora() };
    if (novo === 'Entregue') mud.entregue_em = agora();
    // Pagamento combinado: o dinheiro não passa pela plataforma. Na entrega a Carambeí registra o que tem a receber:
    // a comissão, paga pelo VENDEDOR (Pix a cada pedido ou boleto mensal, como ele escolheu no cadastro),
    // e, se a logística foi dela, o frete, pago pelo COMPRADOR
    if (novo === 'Entregue' && p.forma_pagamento === 'combinado') {
      const v = acharPor('Usuarios', 'id', p.vendedor_id) || {};
      mud.comissao = comissao_(p.subtotal);
      mud.comissao_cobranca = v.cobranca_comissao === 'boleto_mensal' ? 'boleto_mensal' : 'pix';
      mud.comissao_cobranca_status = 'pendente';
      if (p.logistica === 'agenciadora') mud.frete_cobranca_status = 'pendente';
      if (mud.comissao_cobranca === 'pix' && v.email) {
        avisar_(v.email, 'Comissão do pedido ' + p.id, 'Pedido entregue. Comissão da plataforma: ' + reais(mud.comissao) + ', a pagar por Pix à Carambeí Pallets.');
      }
    }
    atualizar('Pedidos', p.id, mud);
    historico_(p.id, p.status, novo, u.id, comentario);
    [p.vendedor_id, p.comprador_id].filter(id => id !== u.id).forEach(id => {
      const x = acharPor('Usuarios', 'id', id);
      if (x) avisar_(x.email, 'Pedido ' + p.id + ': ' + novo, 'O pedido ' + p.id + ' mudou para "' + novo + '".' + (comentario ? '\nObs.: ' + comentario : ''));
    });
    return true;
  });
}

function devolverEstoque_(p) {
  const a = acharPor('Anuncios', 'id', p.anuncio_id);
  if (a) atualizar('Anuncios', a.id, { estoque: num(a.estoque) + num(p.quantidade), status: a.status === 'esgotado' ? 'ativo' : a.status });
}

function avaliar(token, pedidoId, nota, comentario) {
  const u = usuarioLogado_(token);
  const p = acharPor('Pedidos', 'id', pedidoId);
  if (!p || p.status !== 'Entregue') throw new Error('Só é possível avaliar pedidos entregues');
  if (u.id !== p.comprador_id && u.id !== p.vendedor_id) throw new Error('Sem permissão');
  if (lerTudo('Avaliacoes').some(x => x.pedido_id === p.id && x.avaliador_id === u.id)) throw new Error('Você já avaliou');
  inserir('Avaliacoes', {
    pedido_id: p.id, avaliador_id: u.id, avaliado_id: u.id === p.vendedor_id ? p.comprador_id : p.vendedor_id,
    nota: Math.max(1, Math.min(5, num(nota))), comentario: comentario || '', data: agora()
  });
  return true;
}

function mediaNotas_() {
  const soma = {};
  lerTudo('Avaliacoes').forEach(a => {
    soma[a.avaliado_id] = soma[a.avaliado_id] || { t: 0, n: 0 };
    soma[a.avaliado_id].t += num(a.nota); soma[a.avaliado_id].n++;
  });
  const r = {};
  Object.keys(soma).forEach(k => { r[k] = { media: Math.round(soma[k].t / soma[k].n * 10) / 10, total: soma[k].n }; });
  return r;
}

/* ============================ PAGAMENTO (Mercado Pago, conta da Carambeí) ============================ */

// Sem Access Token do Mercado Pago, o app roda em MODO SIMULAÇÃO: o comprador vê um checkout de teste
// e o pagamento é aprovado com um clique. Ao configurar o token, o Checkout Pro real passa a valer.
function modoSimulacao_() { return !PropertiesService.getScriptProperties().getProperty('MP_TOKEN'); }

function mp_(metodo, caminho, corpo) {
  const token = PropertiesService.getScriptProperties().getProperty('MP_TOKEN');
  if (!token) throw new Error('Mercado Pago não configurado');
  const opt = { method: metodo, contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token } };
  if (corpo) opt.payload = JSON.stringify(corpo);
  const r = UrlFetchApp.fetch('https://api.mercadopago.com' + caminho, opt);
  const json = JSON.parse(r.getContentText() || '{}');
  if (r.getResponseCode() >= 300) throw new Error('Mercado Pago: ' + (json.message || r.getResponseCode()));
  return json;
}

/** Gera o pagamento de um pedido aceito: {url} do Checkout Pro, ou {simulado:true, ...} sem conta Mercado Pago. */
function gerarPagamento(token, pedidoId) {
  const u = usuarioLogado_(token);
  const p = acharPor('Pedidos', 'id', pedidoId);
  if (!p || p.comprador_id !== u.id) throw new Error('Pedido não encontrado');
  if (p.status !== 'Aguardando pagamento') throw new Error('Este pedido não está aguardando pagamento');
  if (p.frete === '') throw new Error('Aguarde a Carambeí informar o valor do frete');
  const a = acharPor('Anuncios', 'id', p.anuncio_id);
  if (modoSimulacao_()) {
    return { simulado: true, pedido: p.id, titulo: p.quantidade + ' x ' + a.titulo, subtotal: num(p.subtotal), frete: num(p.frete), total: num(p.total) };
  }
  const url = ScriptApp.getService().getUrl();
  const itens = [{ id: a.id, title: p.quantidade + ' x ' + a.titulo, quantity: 1, currency_id: 'BRL', unit_price: num(p.subtotal) }];
  if (num(p.frete) > 0) itens.push({ id: 'FRETE', title: 'Frete', quantity: 1, currency_id: 'BRL', unit_price: num(p.frete) });
  const pref = mp_('post', '/checkout/preferences', {
    items: itens,
    external_reference: p.id,
    payer: { email: u.email },
    back_urls: { success: url + '?pedido=' + p.id, pending: url + '?pedido=' + p.id, failure: url + '?pedido=' + p.id },
    auto_return: 'approved',
    notification_url: url
  });
  atualizar('Pedidos', p.id, { mp_preference_id: pref.id, atualizado_em: agora() });
  return { url: pref.init_point };
}

/** Consulta o Mercado Pago e marca o pedido como Pago se houver pagamento aprovado. */
function verificarPagamento_(pedidoId) {
  return comTrava_(() => {
    const p = acharPor('Pedidos', 'id', pedidoId);
    if (!p || p.status !== 'Aguardando pagamento') return p ? p.status : null;
    if (modoSimulacao_()) return p.status;
    const busca = mp_('get', '/v1/payments/search?external_reference=' + encodeURIComponent(p.id) + '&sort=date_created&criteria=desc');
    const ok = (busca.results || []).find(x => x.status === 'approved');
    if (!ok) return p.status;
    return marcarPago_(p, ok.id, 'Mercado Pago ' + ok.id);
  });
}

function marcarPago_(p, pagamentoId, comentario) {
    const comissao = comissao_(p.subtotal);
    // Repasse ao vendedor: pallets menos comissão, mais o frete quando a entrega é dele
    const repasse = arred(num(p.subtotal) - comissao + (p.logistica === 'vendedor' ? num(p.frete) : 0));
    atualizar('Pedidos', p.id, {
      status: 'Pago', mp_payment_id: pagamentoId, pago_em: agora(), comissao: comissao,
      repasse_valor: repasse, repasse_status: 'pendente', atualizado_em: agora()
    });
    historico_(p.id, 'Aguardando pagamento', 'Pago', 'sistema', comentario);
    const v = acharPor('Usuarios', 'id', p.vendedor_id);
    avisar_(v.email, 'Pedido ' + p.id + ' pago', 'O comprador pagou o pedido ' + p.id + '. Pode preparar a carga.');
    return 'Pago';
}

/** MODO SIMULAÇÃO: o comprador "paga" no checkout de teste. Bloqueado quando o Mercado Pago real está configurado. */
function simularPagamento(token, pedidoId, metodo) {
  const u = usuarioLogado_(token);
  if (!modoSimulacao_()) throw new Error('Simulação desligada: o Mercado Pago real está configurado');
  return comTrava_(() => {
    const p = acharPor('Pedidos', 'id', pedidoId);
    if (!p || p.comprador_id !== u.id) throw new Error('Pedido não encontrado');
    if (p.status !== 'Aguardando pagamento') throw new Error('Este pedido não está aguardando pagamento');
    if (p.frete === '') throw new Error('Aguarde a Carambeí informar o valor do frete');
    return marcarPago_(p, 'SIM-' + Date.now(), 'Pagamento simulado (' + (metodo || 'Pix') + ')');
  });
}

function conferirPagamento(token, pedidoId) {
  usuarioLogado_(token);
  return verificarPagamento_(pedidoId);
}

/** Gatilho a cada 10 min: confere pedidos aguardando pagamento. */
function verificarPendentes() {
  lerTudo('Pedidos').filter(p => p.status === 'Aguardando pagamento' && p.mp_preference_id)
    .forEach(p => { try { verificarPagamento_(p.id); } catch (e) { console.warn(p.id + ': ' + e); } });
}

/* ============================ ADMIN ============================ */

function admin_(token) {
  const u = usuarioLogado_(token);
  if (u.tipo !== 'admin') throw new Error('Apenas admin');
  return u;
}

function adminPainel(token) {
  admin_(token);
  const pedidos = lerTudo('Pedidos');
  const hoje = new Date().toISOString().slice(0, 10);
  return {
    pendentes: lerTudo('Usuarios').filter(x => x.tipo === 'vendedor' && x.status === 'pendente'),
    pedidosHoje: pedidos.filter(p => String(p.criado_em).slice(0, 10) === hoje).length,
    pedidosAbertos: pedidos.filter(p => ['Novo', 'Aceito', 'Aguardando pagamento', 'Pago', 'Em preparo', 'A caminho'].indexOf(p.status) >= 0).length,
    anunciosAtivos: lerTudo('Anuncios').filter(a => a.status === 'ativo').length,
    freteACotar: pedidos.filter(p => p.logistica === 'agenciadora' && p.frete === '' && ['Novo', 'Aguardando pagamento'].indexOf(p.status) >= 0),
    repasses: pedidos.filter(p => p.repasse_status === 'pendente'),
    comissoesPix: pedidos.filter(p => p.comissao_cobranca_status === 'pendente' && p.comissao_cobranca === 'pix'),
    boletosMensais: boletosMensais_(pedidos),
    fretesReceber: pedidos.filter(p => p.frete_cobranca_status === 'pendente')
  };
}

/** Comissões de pagamento combinado em boleto mensal, agrupadas por vendedor e mês da entrega. */
function boletosMensais_(pedidos) {
  const nomes = {}; lerTudo('Usuarios').forEach(u => { nomes[u.id] = u.empresa || u.nome; });
  const grupos = {};
  pedidos.filter(p => p.comissao_cobranca_status === 'pendente' && p.comissao_cobranca === 'boleto_mensal').forEach(p => {
    const mes = String(p.entregue_em || p.atualizado_em).slice(0, 7);
    const k = p.vendedor_id + '|' + mes;
    grupos[k] = grupos[k] || { vendedor_id: p.vendedor_id, vendedor: nomes[p.vendedor_id] || p.vendedor_id, mes: mes, total: 0, pedidos: [] };
    grupos[k].total = arred(grupos[k].total + num(p.comissao));
    grupos[k].pedidos.push(p.id);
  });
  return Object.keys(grupos).map(k => grupos[k]);
}

/** Base de clientes para o painel: cadastro + números de compras e vendas. */
function adminClientes(token) {
  admin_(token);
  const pedidos = lerTudo('Pedidos').filter(p => ['Recusado', 'Cancelado'].indexOf(p.status) < 0);
  const anuncios = lerTudo('Anuncios');
  return lerTudo('Usuarios').map(u => {
    const compras = pedidos.filter(p => p.comprador_id === u.id);
    const vendas = pedidos.filter(p => p.vendedor_id === u.id);
    return Object.assign({}, u, {
      n_compras: compras.length, total_compras: arred(compras.reduce((t, p) => t + num(p.subtotal), 0)),
      n_vendas: vendas.length, total_vendas: arred(vendas.reduce((t, p) => t + num(p.subtotal), 0)),
      anuncios_ativos: anuncios.filter(a => a.vendedor_id === u.id && a.status === 'ativo').length
    });
  }).reverse();
}

function adminDefinirStatusUsuario(token, usuarioId, status) {
  admin_(token);
  atualizar('Usuarios', usuarioId, { status: status });
  const alvo = acharPor('Usuarios', 'id', usuarioId);
  if (status === 'aprovado') avisar_(alvo.email, 'Cadastro aprovado no ServicePallets', 'Você já pode publicar seus pallets.');
  return true;
}

function adminDefinirFrete(token, pedidoId, valor) {
  const u = admin_(token);
  const p = acharPor('Pedidos', 'id', pedidoId);
  const frete = arred(num(valor));
  atualizar('Pedidos', p.id, { frete: frete, total: arred(num(p.subtotal) + frete), atualizado_em: agora() });
  historico_(p.id, p.status, p.status, u.id, 'Frete Carambeí definido: ' + reais(frete));
  const c = acharPor('Usuarios', 'id', p.comprador_id);
  avisar_(c.email, 'Frete do pedido ' + p.id, 'O frete ficou em ' + reais(frete) + '. Total: ' + reais(num(p.subtotal) + frete) + '.');
  return true;
}

function adminMarcarRepasse(token, pedidoId) {
  const u = admin_(token);
  atualizar('Pedidos', pedidoId, { repasse_status: 'feito', atualizado_em: agora() });
  historico_(pedidoId, '', '', u.id, 'Repasse ao vendedor feito');
  return true;
}

/** tipo: 'comissao' (vendedor) ou 'frete' (comprador). Aceita uma lista de pedidos (boleto mensal). */
function adminMarcarCobranca(token, pedidoIds, tipo) {
  const u = admin_(token);
  [].concat(pedidoIds).forEach(id => {
    const campo = tipo === 'frete' ? 'frete_cobranca_status' : 'comissao_cobranca_status';
    const m = {}; m[campo] = 'recebida';
    atualizar('Pedidos', id, m);
    historico_(id, '', '', u.id, tipo === 'frete' ? 'Frete Carambeí recebido do comprador' : 'Comissão recebida do vendedor');
  });
  return true;
}

/** O vendedor muda como prefere pagar a comissão dos pedidos combinados. */
function atualizarCobrancaComissao(token, forma) {
  const u = usuarioLogado_(token);
  atualizar('Usuarios', u.id, { cobranca_comissao: forma === 'boleto_mensal' ? 'boleto_mensal' : 'pix' });
  return acharPor('Usuarios', 'id', u.id);
}

/** Valores públicos usados nas telas (ex.: prévia de quanto o vendedor recebe). */
function configPublica() {
  const c = config_();
  return { comissao_pct: num(c.comissao_pct), imposto_comissao_pct: num(c.imposto_comissao_pct) };
}

/* ============================ AVISOS ============================ */

function avisar_(para, assunto, corpo) {
  try { MailApp.sendEmail(para, '[ServicePallets] ' + assunto, corpo); } catch (e) { console.warn('E-mail não enviado: ' + e); }
}
