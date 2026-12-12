/* ServicePallets — dados de exemplo e barra da demo (roda depois do Code.gs) */
(function () {
  const store = window.__demoStore;
  // Fotos: o Code.gs real guarda no Google Drive; na demo a foto fica no próprio navegador
  window.salvarFoto_ = f => f.base64;

  function fotoPallet(cor, texto) {
    let tabuas = '';
    for (let i = 0; i < 7; i++) tabuas += `<rect x="${40 + i * 46}" y="70" width="34" height="120" rx="3" fill="${cor}" stroke="#5a3a1a" stroke-width="2"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#efe6da"/>` +
      `<rect x="30" y="190" width="340" height="22" fill="${cor}" stroke="#5a3a1a" stroke-width="2"/>` + tabuas +
      `<rect x="40" y="212" width="40" height="34" fill="${cor}" stroke="#5a3a1a" stroke-width="2"/><rect x="180" y="212" width="40" height="34" fill="${cor}" stroke="#5a3a1a" stroke-width="2"/><rect x="320" y="212" width="40" height="34" fill="${cor}" stroke="#5a3a1a" stroke-width="2"/>` +
      `<text x="200" y="42" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="700" fill="#5a3a1a">${texto}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function popular() {
    setup();
    store.mails = [];
    const COB = { 'U-0002': 'pix', 'U-0003': 'boleto_mensal', 'U-0004': 'boleto_mensal', 'U-0005': 'pix', 'U-0006': 'pix' };
    const EXTRA = {
      'U-0002': { cnpj_cpf: '12.345.678/0001-01', endereco: 'Rua das Araucárias', numero: '1200', bairro: 'Centro', cep: '83702000', frota_propria: 'sim', capacidade_mensal: '3000', chave_pix: '12345678000101' },
      'U-0003': { cnpj_cpf: '23.456.789/0001-02', endereco: 'Rodovia da Uva', numero: '850', bairro: 'Roça Grande', cep: '83402000', frota_propria: 'nao', capacidade_mensal: '1200', chave_pix: 'financeiro@palletscolombo.com' },
      'U-0004': { cnpj_cpf: '34.567.890/0001-03', endereco: 'Av. Rui Barbosa', numero: '4500', bairro: 'Afonso Pena', cep: '83045000', frota_propria: 'sim', capacidade_mensal: '5000', chave_pix: '34567890000103' },
      'U-0005': { cnpj_cpf: '45.678.901/0001-04', endereco: 'Rua Xavier da Silva', numero: '310', bairro: 'Vila Bancária', cep: '83601000', frota_propria: 'sim', capacidade_mensal: '800', chave_pix: '41999990004' },
      'U-0006': { cnpj_cpf: '56.789.012/0001-05', endereco: 'Rua XV de Novembro', numero: '77', bairro: 'Centro', cep: '83320000', frota_propria: 'nao', capacidade_mensal: '600' },
      'U-0007': { cnpj_cpf: '67.890.123/0001-06', endereco: 'Rua João Bettega', numero: '3000', bairro: 'Cidade Industrial', cep: '81070000', segmento: 'Distribuidora / atacado', inscricao_estadual: '9012345678' }
    };
    const u = (id, tipo, nome, empresa, email, whats, cidade, status) =>
      inserir('Usuarios', Object.assign({ id, tipo, nome, empresa, email, whatsapp: whats, cidade, uf: 'PR', status, tipo_pessoa: 'PJ', cobranca_comissao: COB[id] || '',
        criado_em: agora(), aceite_termos_em: agora(), ultimo_acesso: agora() }, EXTRA[id] || {}));
    // U-0001 = Carambeí (admin), criado pelo setup(). Lançamento: Curitiba e região, 5 vendedores
    u('U-0002', 'vendedor', 'Marcos Lima', 'Pallets Araucária', 'vendedor@demo.com', '41999990001', 'Araucária', 'aprovado');
    u('U-0003', 'vendedor', 'Ana Souza', 'Pallets Colombo', 'semfrota@demo.com', '41999990002', 'Colombo', 'aprovado');
    u('U-0004', 'vendedor', 'Rafael Costa', 'Madeireira São José', 'saojose@demo.com', '41999990003', 'São José dos Pinhais', 'aprovado');
    u('U-0005', 'vendedor', 'Luciana Alves', 'Reforma Pallets Campo Largo', 'campolargo@demo.com', '41999990004', 'Campo Largo', 'aprovado');
    u('U-0006', 'vendedor', 'Paulo Rocha', 'Serraria Pinhais', 'pinhais@demo.com', '41999990005', 'Pinhais', 'pendente');
    u('U-0007', 'comprador', 'João Pereira', 'Distribuidora CIC', 'comprador@demo.com', '41999990006', 'Curitiba', 'aprovado');

    const modelo = nome => {
      const m = listarModelos().find(x => x.modelo === nome);
      const r = {}; CAMPOS_TECNICOS.forEach(c => { if (c !== 'condicao') r[c] = m[c]; });
      return r;
    };
    const a = (id, vend, titulo, mod, extra) => {
      const faixas = extra.frete_faixas || '';
      const f = faixas ? faixas.split(';') : [];
      inserir('Anuncios', Object.assign(modelo(mod), {
        id, vendedor_id: vend, titulo, status: 'ativo', criado_em: agora(), uf: 'PR', pagamentos: 'app;combinado',
        raio_km: f.length ? Number(f[f.length - 1].split(':')[0]) : ''
      }, extra));
    };
    const FROTA = 'Retirada no local;Entrega própria', SEM_FROTA = 'Retirada no local;Logística Carambeí';
    a('A-0001', 'U-0002', 'PBR 1000 x 1200 semi-novo', 'Pallet PBR (Padrão Brasileiro)', {
      condicao: 'Semi-novo', preco_unit: 38, qtd_minima: 50, estoque: 800, cidade: 'Araucária', entrega: FROTA,
      frete_faixas: '15:90;30:150;50:220', descricao: 'Pallets PBR revisados, sem tábuas quebradas. Ideal para porta-pallets.',
      foto_urls: fotoPallet('#d9a066', 'PBR semi-novo')
    });
    a('A-0002', 'U-0004', 'PBR tratado HT para exportação', 'Pallet PBR Tratado HT (Exportação)', {
      condicao: 'Novo', preco_unit: 62, qtd_minima: 100, estoque: 1200, cidade: 'São José dos Pinhais', entrega: FROTA,
      frete_faixas: '20:120;40:180;60:260', descricao: 'Com carimbo IPPC. Perto do Porto de Paranaguá e do aeroporto.',
      foto_urls: fotoPallet('#e8c48f', 'PBR HT · IPPC')
    });
    a('A-0003', 'U-0001', 'Euro Pallet 800 x 1200 novo', 'Euro Pallet (EUR / EPAL)', {
      condicao: 'Novo', preco_unit: 75, qtd_minima: 30, estoque: 400, cidade: 'Carambeí', entrega: FROTA,
      frete_faixas: '50:250;100:380;150:520', descricao: 'Fabricação própria Carambeí Pallets.', foto_urls: fotoPallet('#f0d2a0', 'Euro Pallet')
    });
    a('A-0004', 'U-0003', 'Pallet One Way leve', 'Pallet One Way (Descartável)', {
      condicao: 'Novo', preco_unit: 22, qtd_minima: 100, estoque: 2000, cidade: 'Colombo', entrega: SEM_FROTA,
      descricao: 'Sem frota própria: entrega pela Carambeí.', foto_urls: fotoPallet('#f3dcb2', 'One Way')
    });
    a('A-0005', 'U-0005', 'Dupla face reformado', 'Pallet de Dupla Face (Reversível)', {
      condicao: 'Reformado', preco_unit: 55, qtd_minima: 20, estoque: 150, cidade: 'Campo Largo', entrega: FROTA,
      frete_faixas: '20:100;40:170', pagamentos: 'combinado', foto_urls: fotoPallet('#b9814a', 'Dupla face')
    });
    a('A-0006', 'U-0005', 'PBR reformado econômico', 'Pallet PBR (Padrão Brasileiro)', {
      condicao: 'Reformado', preco_unit: 29, qtd_minima: 50, estoque: 600, cidade: 'Campo Largo', entrega: FROTA,
      frete_faixas: '20:100;40:170', foto_urls: fotoPallet('#c48d55', 'PBR reformado')
    });
    __demoSalvar();
  }
  if (window.__demoNovo) popular();

  /* ---------- Barra da demo ---------- */
  const PERFIS = [['comprador@demo.com', 'Comprador'], ['vendedor@demo.com', 'Vendedor (frota própria)'],
    ['semfrota@demo.com', 'Vendedor (sem frota)'], [EMAIL_ADMIN, 'Carambeí (admin)']];
  const css = document.createElement('style');
  css.textContent = `#demoBar{background:#fff7e0;border-bottom:1px solid #e9d9a8;padding:8px 12px;font-size:13px}
    #demoBar b{color:#8a5a00} #demoBar button{border:1px solid #c9a94f;background:#fff;border-radius:999px;padding:4px 10px;margin:3px 4px 0 0;font-size:12px;cursor:pointer}
    #demoBar button.on{background:#8a5a00;color:#fff;border-color:#8a5a00}
    #caixa{display:none;position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:20}
    #caixa .in{background:#fff;max-width:520px;margin:40px auto;border-radius:12px;padding:16px;max-height:80vh;overflow:auto}
    #demoToast{display:none;position:fixed;top:10px;left:12px;right:12px;max-width:560px;margin:0 auto;background:#fff7e0;border:1px solid #c9a94f;border-radius:10px;padding:10px 12px;z-index:30;font-size:14px;box-shadow:0 4px 14px rgba(0,0,0,.15)}
    #caixa .m{border-bottom:1px solid #eee;padding:8px 0;font-size:13px;white-space:pre-wrap}`;
  document.head.appendChild(css);
  const bar = document.createElement('div');
  bar.id = 'demoBar';
  document.getElementById('topo').after(bar);
  const caixa = document.createElement('div');
  caixa.id = 'caixa';
  caixa.onclick = e => { if (e.target === caixa) caixa.style.display = 'none'; };
  document.body.appendChild(caixa);
  const toast = document.createElement('div');
  toast.id = 'demoToast';
  toast.onclick = () => { toast.style.display = 'none'; };
  document.body.appendChild(toast);

  window.__demoBarra = function () {
    const atual = est.usuario && est.usuario.email;
    bar.innerHTML = `<b>DEMO</b> · dados de teste salvos só neste navegador · pagamento simulado<br>Entrar como: ` +
      PERFIS.map(([e, n]) => `<button class="${e === atual ? 'on' : ''}" onclick="__demoEntrar('${e}')">${n}</button>`).join('') +
      `<button onclick="__demoCaixa()">✉ E-mails (${store.mails.length})</button><button onclick="dialogo('Apagar tudo e voltar aos dados de exemplo?').then(r => r && __demoReiniciar())">Reiniciar demo</button>`;
  };
  window.__demoEntrar = function (email) {
    const token = Utilities.getUuid();
    CacheService.getScriptCache().put('tok_' + token, email.toLowerCase(), 21600);
    localStorage.setItem('sp_token', token);
    est.token = token;
    est.usuario = eu(token);
    ir('inicio');
  };
  window.__demoCaixa = function () {
    caixa.innerHTML = `<div class="in"><h2>Caixa de e-mails simulada</h2><p class="muted">No app real estes avisos chegam por Gmail.</p>` +
      (store.mails.map(m => `<div class="m"><b>${esc(m.assunto)}</b><br><span class="muted">para ${esc(m.para)} · ${dataBR(m.data)}</span><br>${esc(m.corpo)}</div>`).join('') || '<p>Nenhum e-mail ainda.</p>') +
      `<button class="btn sec" onclick="document.getElementById('caixa').style.display='none'">Fechar</button></div>`;
    caixa.style.display = 'block';
  };
  window.__demoNovoEmail = function (para, assunto) {
    toast.innerHTML = '✉ <b>E-mail simulado</b> para ' + esc(para) + '<br>' + esc(assunto);
    toast.style.display = 'block';
    clearTimeout(window.__demoT); window.__demoT = setTimeout(() => { toast.style.display = 'none'; }, 7000);
    __demoBarra();
  };
  // Atualiza a barra sempre que a tela muda
  setTimeout(function ligar() {
    if (typeof ir !== 'function') return setTimeout(ligar, 50);
    const irOriginal = ir;
    window.ir = function (t, a) { irOriginal(t, a); __demoBarra(); };
    const sairOriginal = sair;
    window.sair = function () { sairOriginal(); __demoBarra(); };
    __demoBarra();
  }, 0);
})();
