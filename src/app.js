/* ServicePallets — código da tela (navegador).
 * Edite AQUI e rode `python3 montar.py` para gerar o Index.html e a demo.
 * O Index.html leva este código codificado porque o HtmlService do Apps Script
 * corrompe JavaScript moderno embutido (template strings, // dentro de textos). */

/* ---------- utilidades ---------- */
const WHATSAPP = 'https://wa.me/';
const CONDICOES = ['Novo', 'Semi-novo', 'Reformado'];
const ENTREGAS = ['Retirada no local', 'Entrega própria', 'Logística Carambeí'];
const COBRANCAS = { pix: 'Pix a cada pedido entregue', boleto_mensal: 'Boleto mensal (soma do mês)' };
const opts2 = (mapa, sel) => Object.keys(mapa).map(k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${mapa[k]}</option>`).join('');
const PAGAMENTOS = { app: 'Pagar pelo app (Pix, cartão ou boleto)', combinado: 'Combinar com o vendedor' };
const TECNICOS = [['norma', 'Norma'], ['dimensoes_mm', 'Dimensões (mm)'], ['entradas', 'Entradas de garfo'], ['face', 'Face'],
  ['madeira', 'Madeira'], ['fixacao', 'Fixação'], ['carga_estatica_kg', 'Carga estática (kg)'], ['carga_dinamica_kg', 'Carga dinâmica (kg)'],
  ['carga_rack_kg', 'Carga em rack (kg)'], ['tratamento', 'Tratamento'], ['aplicacoes', 'Aplicações']];
const UFS = ['PR','SC','RS','SP','MG','RJ','MS','MT','GO','DF','BA','ES','PE','CE','PA','AM','MA','PB','RN','AL','SE','PI','TO','RO','AC','AP','RR'];

const lerLS = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const est = { token: lerLS('sp_token'), usuario: null, tela: 'inicio', filtros: {}, modelos: [] };
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = iso => iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
const lerFaixas = t => String(t || '').split(';').map(f => f.split(':')).map(([a, v]) => ({ ate: Number(a), valor: Number(v) })).filter(f => f.ate > 0);
const nomesModelos = () => est.modelos.map(m => m.modelo);
const opts = (lista, sel, vazio) => (vazio ? `<option value="">${vazio}</option>` : '') + lista.map(o => `<option ${o === sel ? 'selected' : ''}>${esc(o)}</option>`).join('');

function api(fn, ...args) {
  $('#carregando').style.display = 'flex';
  return new Promise((ok, falha) => {
    google.script.run
      .withSuccessHandler(r => { $('#carregando').style.display = 'none'; ok(r); })
      .withFailureHandler(e => {
        $('#carregando').style.display = 'none';
        const m = (e && e.message) || String(e);
        aviso(m);
        if (/Sessão expirada/.test(m)) sair();
        falha(e);
      })[fn](...args);
  });
}
// Caixa de diálogo própria (alert/confirm/prompt são bloqueados em alguns navegadores e frames)
function dialogo(titulo, html) {
  return new Promise(ok => {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:40;display:flex;align-items:center;justify-content:center;padding:16px';
    d.innerHTML = `<form class="card" style="max-width:420px;width:100%"><h2>${esc(titulo)}</h2>${html || ''}
      <div class="linha"><button type="button" class="btn sec" data-n>Voltar</button><button class="btn">Confirmar</button></div></form>`;
    document.body.appendChild(d);
    const f = d.querySelector('form');
    d.querySelector('[data-n]').onclick = () => { d.remove(); ok(null); };
    f.onsubmit = e => { e.preventDefault(); const o = {}; new FormData(f).forEach((v, k) => { o[k] = v; }); d.remove(); ok(o); };
    const campo = f.querySelector('input,textarea,select'); if (campo) campo.focus();
  });
}
function aviso(t) { const m = $('#msg'); m.textContent = t; m.style.display = 'block'; setTimeout(() => m.style.display = 'none', 3500); }
function form(sel) { const o = {}; new FormData($(sel)).forEach((v, k) => { o[k] = o[k] ? o[k] + ';' + v : v; }); return o; }

/* ---------- navegação ---------- */
function montarNav() {
  const u = est.usuario;
  const itens = [['inicio', '🏠', 'Início'], ['pedidos', '📦', 'Pedidos']];
  if (u.tipo === 'vendedor' || u.tipo === 'admin') itens.push(['meus', '🪵', 'Meus anúncios']);
  if (u.tipo === 'admin') itens.push(['admin', '⚙️', 'Admin']);
  itens.push(['perfil', '👤', 'Perfil']);
  $('#nav').innerHTML = itens.map(([id, ic, nome]) =>
    `<button class="${est.tela === id ? 'ativo' : ''}" onclick="ir('${id}')"><span class="ic">${ic}</span>${nome}</button>`).join('');
  $('#nav').style.display = 'flex';
}
function ir(tela, arg) {
  est.tela = tela; window.scrollTo(0, 0);
  if (est.usuario) montarNav();
  ({ inicio: telaInicio, anuncio: telaAnuncio, pedir: telaPedir, pedidos: telaPedidos, meus: telaMeus,
     editar: telaEditar, admin: telaAdmin, perfil: telaPerfil })[tela](arg);
}
function sair() { localStorage.removeItem('sp_token'); est.token = null; est.usuario = null; $('#nav').style.display = 'none'; telaEntrar(); }

/* ---------- 1. Entrar / cadastro ---------- */
function telaEntrar() {
  $('#app').innerHTML = `
    <div class="card"><h2>Entrar</h2>
      <p class="muted">Compre e venda pallets perto de você. Informe seu e-mail para receber um código.</p>
      <form id="fEmail" onsubmit="event.preventDefault(); pedirCodigo()">
        <label>E-mail</label><input name="email" type="email" required>
        <button class="btn">Receber código</button></form>
      <form id="fCod" style="display:none" onsubmit="event.preventDefault(); conferirCodigo()">
        <label>Código de 6 dígitos</label><input name="codigo" inputmode="numeric" maxlength="6" required>
        <button class="btn">Entrar</button></form>
    </div>`;
}
async function pedirCodigo() { est.email = form('#fEmail').email; await api('solicitarCodigo', est.email); $('#fEmail').style.display = 'none'; $('#fCod').style.display = 'block'; aviso('Código enviado para ' + est.email); }
async function conferirCodigo() {
  const r = await api('verificarCodigo', est.email, form('#fCod').codigo);
  est.token = r.token; localStorage.setItem('sp_token', r.token);
  if (r.usuario) { est.usuario = r.usuario; ir('inicio'); } else telaCadastro();
}
function telaCadastro() {
  $('#app').innerHTML = `
    <div class="card"><h2>Complete seu cadastro</h2>
      <form id="fCad" onsubmit="event.preventDefault(); salvarCadastro()">
        <label>Você quer</label><select name="tipo" onchange="$('#boxCob').style.display = this.value === 'vendedor' ? 'block' : 'none'"><option value="comprador">Comprar pallets</option><option value="vendedor">Vender pallets (e também comprar)</option></select>
        <div id="boxCob" style="display:none"><label>Comissão de vendas com pagamento combinado: como prefere pagar?</label>
          <select name="cobranca_comissao">${opts2(COBRANCAS)}</select></div>
        <label>Nome</label><input name="nome" required>
        <label>Empresa (opcional)</label><input name="empresa">
        <label>CNPJ ou CPF</label><input name="cnpj_cpf">
        <label>WhatsApp com DDD</label><input name="whatsapp" inputmode="tel" required>
        <div class="linha"><div><label>Cidade</label><input name="cidade" required></div>
          <div><label>UF</label><select name="uf">${opts(UFS, 'PR')}</select></div></div>
        <button class="btn">Salvar</button></form></div>`;
}
async function salvarCadastro() {
  est.usuario = await api('cadastrar', est.token, form('#fCad'));
  if (est.usuario.status === 'pendente') aviso('Cadastro enviado. A Carambeí Pallets vai aprovar seu perfil de vendedor.');
  ir('inicio');
}

/* ---------- 2. Início (catálogo) ---------- */
async function telaInicio() {
  const f = est.filtros;
  $('#app').innerHTML = `
    <input id="busca" placeholder="Buscar pallets, tipo ou cidade" value="${esc(f.busca || '')}" onkeydown="if(event.key==='Enter') filtrar()">
    <div class="filtros" style="margin-top:8px">
      <select id="fTipo" onchange="filtrar()">${opts(nomesModelos(), f.modelo, 'Modelo')}</select>
      <select id="fCond" onchange="filtrar()">${opts(CONDICOES, f.condicao, 'Condição')}</select>
      <select id="fUf" onchange="filtrar()">${opts(UFS, f.uf, 'UF')}</select>
      <select id="fEnt" onchange="filtrar()">${opts(ENTREGAS, f.entrega, 'Entrega')}</select>
    </div>
    <div id="lista" style="margin-top:10px"></div>`;
  const lista = await api('listarAnuncios', f);
  $('#lista').innerHTML = lista.length ? lista.map(cardAnuncio).join('') : '<p class="muted">Nenhum pallet encontrado com esses filtros.</p>';
}
function filtrar() {
  est.filtros = { busca: $('#busca').value, modelo: $('#fTipo').value, condicao: $('#fCond').value, uf: $('#fUf').value, entrega: $('#fEnt').value };
  telaInicio();
}
function cardAnuncio(a) {
  return `<div class="card anuncio" onclick="ir('anuncio','${esc(a.id)}')">
    ${a.fotos[0] ? `<img src="${esc(a.fotos[0])}" alt="">` : '<div class="thumb"></div>'}
    <div><b>${esc(a.titulo)}</b><div class="preco">${brl(a.preco_unit)} <span class="muted">/un</span></div>
      <div class="muted">${esc(a.cidade)}-${esc(a.uf)} · mín. ${esc(a.qtd_minima)} un</div>
      <div class="muted">${esc(a.vendedor_nome)}${a.vendedor_nota ? ' · ★ ' + a.vendedor_nota.media : ''}</div>
      <span class="tag">${esc(a.modelo)}</span><span class="tag">${esc(a.condicao)}</span>${/HT/i.test(a.tratamento) && !/opcional/i.test(a.tratamento) ? '<span class="tag">HT</span>' : ''}</div></div>`;
}

/* ---------- 3. Detalhe do anúncio ---------- */
async function telaAnuncio(id) {
  const a = await api('obterAnuncio', id);
  est.anuncio = a;
  const ent = String(a.entrega || '').split(';').map(e => `<span class="tag">${esc(e)}</span>`).join('');
  $('#app').innerHTML = `
    <button class="btn sec peq" onclick="ir('inicio')">← Voltar</button>
    <div class="card" style="margin-top:10px">
      <div class="galeria">${a.fotos.map(f => `<img src="${esc(f)}" alt="">`).join('') || '<div class="thumb"></div>'}</div>
      <h2 style="margin-top:12px">${esc(a.titulo)}</h2>
      <div class="preco">${brl(a.preco_unit)} <span class="muted">por unidade</span></div>
      <p class="muted">${esc(a.vendedor_nome)}${a.vendedor_nota ? ` · ★ ${a.vendedor_nota.media} (${a.vendedor_nota.total})` : ' · sem avaliações'} · ${esc(a.cidade)}-${esc(a.uf)}</p>
      <table style="width:100%; font-size:14px">
        <tr><td class="muted">Modelo</td><td>${esc(a.modelo)}</td></tr>
        <tr><td class="muted">Condição</td><td>${esc(a.condicao)}</td></tr>
        ${TECNICOS.filter(([c]) => a[c]).map(([c, n]) => `<tr><td class="muted">${n}</td><td>${esc(a[c])}</td></tr>`).join('')}
        <tr><td class="muted">Estoque</td><td>${esc(a.estoque)} un · pedido mínimo ${esc(a.qtd_minima)}</td></tr>
        <tr><td class="muted">Entrega</td><td>${ent}${lerFaixas(a.frete_faixas).length ? '<div class="muted">Frete do vendedor: ' + lerFaixas(a.frete_faixas).map(f => 'até ' + f.ate + ' km ' + brl(f.valor)).join(' · ') + '</div>' : ''}</td></tr>
        <tr><td class="muted">Pagamento</td><td>${String(a.pagamentos || 'app;combinado').split(';').map(x => `<span class="tag">${esc(PAGAMENTOS[x] || x)}</span>`).join('')}</td></tr>
      </table>
      ${a.descricao ? `<p>${esc(a.descricao)}</p>` : ''}
      ${a.vendedor_id === est.usuario.id ? '<p class="muted">Este anúncio é seu.</p>' : `<button class="btn" onclick="ir('pedir')">Fazer pedido</button>`}
    </div>`;
}

/* ---------- 4. Fazer pedido ---------- */
function telaPedir() {
  const a = est.anuncio;
  const pags = String(a.pagamentos || 'app;combinado').split(';').filter(Boolean);
  est.frete = null;
  $('#app').innerHTML = `
    <button class="btn sec peq" onclick="ir('anuncio','${esc(a.id)}')">← Voltar</button>
    <div class="card" style="margin-top:10px"><h2>Pedido: ${esc(a.titulo)}</h2>
      <form id="fPed" onsubmit="event.preventDefault(); confirmarPedido()">
        <label>Quantidade (mín. ${esc(a.qtd_minima)}, estoque ${esc(a.estoque)})</label>
        <input name="quantidade" type="number" min="${esc(a.qtd_minima)}" max="${esc(a.estoque)}" value="${esc(a.qtd_minima)}" oninput="calcTotal()" required>
        <label>Endereço de entrega (rua, número, cidade - UF)</label>
        <div class="linha"><input name="endereco_entrega" id="endereco" style="flex:3"><button type="button" class="btn sec peq" style="flex:1;margin:0" onclick="calcularFrete()">Calcular frete</button></div>
        <div id="opFrete" class="muted" style="margin-top:8px">Calcule o frete para ver as opções de entrega.</div>
        <label>Pagamento</label>
        ${pags.map((x, i) => `<label style="color:var(--texto)"><input type="radio" name="forma_pagamento" value="${x}" style="width:auto" ${i === 0 ? 'checked' : ''}> ${esc(PAGAMENTOS[x] || x)}</label>`).join('')}
        <label>Data desejada</label><input name="data_desejada" type="date">
        <label>Observação</label><textarea name="observacao" rows="2"></textarea>
        <div class="card" style="margin-top:12px" id="resumo"></div>
        <button class="btn">Confirmar pedido</button></form></div>`;
  if (!/Entrega própria|Logística/.test(a.entrega)) calcularFrete();
  calcTotal();
}
async function calcularFrete() {
  const r = await api('cotarFrete', est.anuncio.id, $('#endereco').value);
  est.opcoesFrete = r.opcoes;
  // Com endereço informado, já deixa marcada a primeira entrega disponível (a retirada fica como alternativa)
  let pad = r.opcoes.findIndex(x => x.disponivel && x.logistica !== 'retirada');
  if (pad < 0) pad = r.opcoes.findIndex(x => x.disponivel);
  $('#opFrete').innerHTML = (r.aviso ? `<p>${esc(r.aviso)}</p>` : '') + r.opcoes.map((o, i) => `
    <label style="color:var(--texto)"><input type="radio" name="logistica" value="${o.logistica}" style="width:auto" ${o.disponivel ? '' : 'disabled'} ${i === pad ? 'checked' : ''} onchange="calcTotal()">
      ${esc(o.rotulo)} — <b>${!o.disponivel ? 'indisponível' : o.frete === null ? 'frete a cotar' : o.frete === 0 ? 'sem frete' : brl(o.frete)}</b>
      ${o.obs ? `<span class="muted">(${esc(o.obs)})</span>` : ''}</label>`).join('');
  calcTotal();
}
function calcTotal() {
  const f = $('#fPed'); if (!f) return;
  const sub = Number(f.quantidade.value) * Number(est.anuncio.preco_unit);
  const sel = f.querySelector('input[name=logistica]:checked');
  const op = sel && (est.opcoesFrete || []).find(o => o.logistica === sel.value);
  const frete = !op ? 'escolha a entrega' : op.frete === null ? 'a cotar pela Carambeí' : brl(op.frete);
  const total = !op || op.frete === null ? brl(sub) + ' + frete' : brl(sub + op.frete);
  $('#resumo').innerHTML = `<div class="linha"><span>Pallets</span><b style="text-align:right">${brl(sub)}</b></div>
    <div class="linha"><span>Frete</span><b style="text-align:right">${frete}</b></div>
    <div class="linha preco"><span>Total</span><span style="text-align:right">${total}</span></div>
    <p class="muted">Com pagamento pelo app, você paga depois que o vendedor aceitar o pedido.</p>`;
}
async function confirmarPedido() {
  const d = form('#fPed'); d.anuncio_id = est.anuncio.id;
  if (!d.logistica) return aviso('Calcule o frete e escolha a forma de entrega');
  const id = await api('criarPedido', est.token, d);
  aviso('Pedido ' + id + ' enviado! Aguarde o vendedor aceitar.');
  ir('pedidos');
}

/* ---------- 5. Pedidos e acompanhamento ---------- */
async function telaPedidos() {
  $('#app').innerHTML = '<h2>Pedidos</h2><div id="lista"></div>';
  const lista = await api('meusPedidos', est.token);
  est.pedidos = lista;
  $('#lista').innerHTML = lista.length ? lista.map(cardPedido).join('') : '<p class="muted">Você ainda não tem pedidos.</p>';
}
function cardPedido(p) {
  const zap = p.outro_whatsapp ? `<a class="btn sec peq" target="_blank" href="${WHATSAPP}55${esc(p.outro_whatsapp)}?text=${encodeURIComponent('Olá! Sobre o pedido ' + p.id + ' no ServicePallets')}">WhatsApp</a>` : '';
  const acoes = p.acoes.map(s => `<button class="btn peq ${s === 'Recusado' || s === 'Cancelado' ? 'sec' : ''}" onclick="mudar('${esc(p.id)}','${esc(s)}')">${esc(s)}</button>`).join('');
  const pagar = p.papel === 'comprador' && p.status === 'Aguardando pagamento'
    ? (p.frete === '' ? '<p class="muted">Aguardando a Carambeí informar o frete.</p>'
      : `<button class="btn peq" onclick="pagar('${esc(p.id)}')">Pagar ${brl(p.total)}</button><button class="btn sec peq" onclick="conferir('${esc(p.id)}')">Já paguei</button>`) : '';
  const aval = p.status === 'Entregue' && !p.ja_avaliei && p.papel !== 'admin' ? `<button class="btn peq" onclick="avaliarPedido('${esc(p.id)}')">Avaliar ★</button>` : '';
  return `<div class="card">
    <div class="anuncio" style="cursor:default">${p.foto ? `<img src="${esc(p.foto)}" alt="">` : '<div class="thumb"></div>'}
      <div><b>${esc(p.id)} · ${esc(p.titulo)}</b>
        <div class="status st-${esc(String(p.status).replace(' ', '-'))}">${esc(p.status)}</div>
        <div class="muted">${esc(p.quantidade)} un · ${brl(p.subtotal)} + frete ${p.frete === '' ? 'a cotar' : brl(p.frete)} = <b>${p.total === '' ? '—' : brl(p.total)}</b></div>
        <div class="muted">Entrega: ${esc({ retirada: 'retirada', vendedor: 'pelo vendedor', agenciadora: 'Logística Carambeí' }[p.logistica] || p.logistica)} · Pagamento: ${p.forma_pagamento === 'app' ? 'pelo app' : 'combinado'}</div>
        <div class="muted">${p.papel === 'vendedor' ? 'Comprador' : 'Vendedor'}: ${esc(p.outro_nome)}</div>
        ${p.papel !== 'comprador' && p.comissao !== '' ? `<div class="muted">Comissão da plataforma: ${brl(p.comissao)}${p.repasse_valor !== '' ? ' · repasse ao vendedor ' + brl(p.repasse_valor) + ' (' + esc(p.repasse_status) + ')' : ''}${p.comissao_cobranca_status ? ' · a pagar à Carambeí por ' + (p.comissao_cobranca === 'boleto_mensal' ? 'boleto mensal' : 'Pix') + ' (' + esc(p.comissao_cobranca_status) + ')' : ''}</div>` : ''}
        ${p.papel === 'comprador' && p.forma_pagamento === 'combinado' && p.logistica === 'agenciadora' ? `<div class="muted">O frete (${p.frete === '' ? 'a cotar' : brl(p.frete)}) é pago à Carambeí Pallets${p.frete_cobranca_status ? ' · ' + esc(p.frete_cobranca_status) : ''}.</div>` : ''}</div></div>
    <div class="tempo">${p.historico.map(h => `<div><b>${esc(h.status_novo)}</b> <span class="muted">${dataBR(h.data)}</span>${h.comentario ? '<br>' + esc(h.comentario) : ''}</div>`).join('')}</div>
    ${pagar}${acoes}${zap}${aval}</div>`;
}
async function pagar(id) {
  const r = await api('gerarPagamento', est.token, id);
  if (r.simulado) return telaCheckoutSimulado(r);
  // Link clicável: navegadores bloqueiam abrir janelas depois de uma chamada assíncrona
  $('#app').insertAdjacentHTML('afterbegin', `<div class="card"><b>Pagamento do pedido ${esc(id)}</b>
    <a class="btn" href="${esc(r.url)}" target="_top" style="text-align:center;text-decoration:none">Ir para o Mercado Pago</a></div>`);
  window.scrollTo(0, 0);
}
// Checkout de teste (sem conta Mercado Pago). Some sozinho quando o token real é configurado.
function telaCheckoutSimulado(r) {
  window.scrollTo(0, 0);
  // QR Code ilustrativo (não é um Pix de verdade)
  const olho = (x, y) => `<rect x="${x}" y="${y}" width="70" height="70"/><rect x="${x + 10}" y="${y + 10}" width="50" height="50" fill="#fff"/><rect x="${x + 20}" y="${y + 20}" width="30" height="30"/>`;
  let qr = olho(0, 0) + olho(180, 0) + olho(0, 180);
  for (let i = 0; i < 625; i++) {
    const x = (i % 25) * 10, y = Math.floor(i / 25) * 10;
    const noOlho = (x < 80 && y < 80) || (x >= 170 && y < 80) || (x < 80 && y >= 170);
    if (!noOlho && ((i * 2654435761) >>> 0) % 7 < 3) qr += `<rect x="${x}" y="${y}" width="10" height="10"/>`;
  }
  $('#app').innerHTML = `
    <div class="card" style="border:2px dashed #c08a00"><b>Modo simulação</b><div class="muted">Nenhum dinheiro é cobrado. Com a conta Mercado Pago configurada, esta tela vira o checkout real.</div></div>
    <div class="card"><h2>Pagamento do pedido ${esc(r.pedido)}</h2>
      <div class="linha"><span>${esc(r.titulo)}</span><b style="text-align:right">${brl(r.subtotal)}</b></div>
      <div class="linha"><span>Frete</span><b style="text-align:right">${brl(r.frete)}</b></div>
      <div class="linha preco"><span>Total</span><span style="text-align:right">${brl(r.total)}</span></div>
      <label>Forma de pagamento</label>
      <select id="metodo" onchange="$('#pix').style.display = this.value === 'Pix' ? 'block' : 'none'"><option>Pix</option><option>Cartão de crédito</option><option>Boleto</option></select>
      <div id="pix" style="text-align:center;margin-top:12px"><svg viewBox="-10 -10 270 270" width="170" height="170" fill="#222" style="background:#fff">${qr}</svg>
        <div class="muted">QR Code de exemplo</div></div>
      <button class="btn" onclick="aprovarSimulado('${esc(r.pedido)}')">Aprovar pagamento (simulação)</button>
      <button class="btn sec" onclick="ir('pedidos')">Voltar sem pagar</button></div>`;
}
async function aprovarSimulado(id) {
  await api('simularPagamento', est.token, id, $('#metodo').value);
  aviso('Pagamento aprovado! O vendedor foi avisado.');
  ir('pedidos');
}
async function conferir(id) {
  const st = await api('conferirPagamento', est.token, id);
  aviso(st === 'Pago' ? 'Pagamento confirmado!' : 'Pagamento ainda não identificado. Pode levar alguns minutos.');
  telaPedidos();
}
async function mudar(id, novo) {
  let coment = '';
  if (novo === 'Recusado') {
    const r = await dialogo('Recusar pedido ' + id, '<label>Motivo da recusa</label><input name="m" required>');
    if (!r) return; coment = r.m;
  }
  if (novo === 'Cancelado' && !(await dialogo('Cancelar o pedido ' + id + '?'))) return;
  await api('mudarStatus', est.token, id, novo, coment);
  telaPedidos();
}
async function avaliarPedido(id) {
  const r = await dialogo('Avaliar pedido ' + id, `<label>Nota</label><select name="nota">${[5, 4, 3, 2, 1].map(n => `<option value="${n}">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</option>`).join('')}</select>
    <label>Comentário (opcional)</label><textarea name="c" rows="2"></textarea>`);
  if (!r) return;
  await api('avaliar', est.token, id, r.nota, r.c);
  aviso('Obrigado pela avaliação!'); telaPedidos();
}

/* ---------- 6. Meus anúncios ---------- */
async function telaMeus() {
  if (est.usuario.status !== 'aprovado') { $('#app').innerHTML = '<div class="card">Seu cadastro de vendedor está em análise pela Carambeí Pallets.</div>'; return; }
  $('#app').innerHTML = `<button class="btn" onclick="ir('editar')">+ Novo anúncio</button><div id="lista" style="margin-top:12px"></div>`;
  const lista = await api('meusAnuncios', est.token);
  est.meus = lista;
  $('#lista').innerHTML = lista.map(a => `<div class="card anuncio" style="cursor:default">
      ${a.fotos[0] ? `<img src="${esc(a.fotos[0])}" alt="">` : '<div class="thumb"></div>'}
      <div><b>${esc(a.titulo)}</b><div class="preco">${brl(a.preco_unit)}</div>
        <div class="muted">Estoque ${esc(a.estoque)} · <b>${esc(a.status)}</b></div>
        <button class="btn sec peq" onclick="ir('editar','${esc(a.id)}')">Editar</button>
        <button class="btn sec peq" onclick="alternar('${esc(a.id)}','${a.status === 'ativo' ? 'pausado' : 'ativo'}')">${a.status === 'ativo' ? 'Pausar' : 'Ativar'}</button></div></div>`).join('')
    || '<p class="muted">Você ainda não tem anúncios.</p>';
}
async function alternar(id, st) { await api('pausarAnuncio', est.token, id, st); telaMeus(); }

/* ---------- 7. Novo / editar anúncio ---------- */
function telaEditar(id) {
  const a = (est.meus || []).find(x => x.id === id) || { cidade: est.usuario.cidade, uf: est.usuario.uf, qtd_minima: 1, pagamentos: 'app;combinado' };
  const ents = String(a.entrega || '').split(';'), pags = String(a.pagamentos || '').split(';');
  const faixas = lerFaixas(a.frete_faixas);
  const campo = (c, n) => `<div><label>${n}</label><input name="${c}" value="${esc(a[c])}"></div>`;
  $('#app').innerHTML = `
    <button class="btn sec peq" onclick="ir('meus')">← Voltar</button>
    <div class="card" style="margin-top:10px"><h2>${id ? 'Editar' : 'Novo'} anúncio</h2>
    <form id="fAn" onsubmit="event.preventDefault(); salvarAn('${esc(id || '')}')">
      <label>Modelo do pallet</label><select name="modelo" onchange="preencherModelo(this.value)">${opts(nomesModelos(), a.modelo, 'Escolha o modelo')}</select>
      <p class="muted">Ao escolher o modelo, a ficha técnica é preenchida. Ajuste o que for diferente no seu pallet.</p>
      <label>Título</label><input name="titulo" value="${esc(a.titulo)}" placeholder="Ex.: PBR 1000 x 1200 semi-novo" required>
      <label>Condição</label><select name="condicao">${opts(CONDICOES, a.condicao)}</select>
      <div class="linha">${campo('norma', 'Norma')}${campo('dimensoes_mm', 'Dimensões (mm)')}</div>
      <div class="linha">${campo('entradas', 'Entradas de garfo')}${campo('face', 'Face')}</div>
      <div class="linha">${campo('madeira', 'Madeira')}${campo('fixacao', 'Fixação')}</div>
      <div class="linha">${campo('carga_estatica_kg', 'Estática (kg)')}${campo('carga_dinamica_kg', 'Dinâmica (kg)')}${campo('carga_rack_kg', 'Rack (kg)')}</div>
      <div class="linha">${campo('tratamento', 'Tratamento')}</div>
      <div class="linha">${campo('aplicacoes', 'Aplicações típicas')}</div>
      <div class="linha"><div><label>Preço por unidade (R$)</label><input name="preco_unit" type="number" step="0.01" value="${esc(a.preco_unit)}" required></div>
        <div><label>Pedido mínimo</label><input name="qtd_minima" type="number" value="${esc(a.qtd_minima)}"></div>
        <div><label>Estoque</label><input name="estoque" type="number" value="${esc(a.estoque)}" required></div></div>
      <p class="muted" id="liquido"></p>
      <div class="linha"><div><label>Cidade de saída</label><input name="cidade" value="${esc(a.cidade)}"></div>
        <div><label>UF</label><select name="uf">${opts(UFS, a.uf)}</select></div></div>
      <h2 style="margin-top:16px">Entrega</h2>
      ${ENTREGAS.map(e => `<label style="color:var(--texto)"><input type="checkbox" name="entrega" value="${e}" style="width:auto" ${ents.includes(e) ? 'checked' : ''} onchange="mostrarFrete()"> ${e}${e === 'Logística Carambeí' ? ' <span class="muted">(não tenho frota ou disponibilidade: a Carambeí organiza o frete)</span>' : ''}</label>`).join('')}
      <div id="boxFrete">
        <p class="muted">Frete por faixa de distância até o comprador. A última faixa é o seu raio de atendimento.</p>
        ${[0, 1, 2, 3].map(i => { const f = faixas[i] || {}; return `<div class="linha"><div><label>Faixa ${i + 1}: até (km)</label><input name="fx_ate_${i}" type="number" value="${esc(f.ate)}"></div>
          <div><label>Frete (R$)</label><input name="fx_val_${i}" type="number" step="0.01" value="${esc(f.valor)}"></div></div>`; }).join('')}
        <p class="muted">Fora do seu raio, o comprador vê a retirada ou a Logística Carambeí.</p></div>
      <h2 style="margin-top:16px">Pagamento aceito</h2>
      ${Object.keys(PAGAMENTOS).map(k => `<label style="color:var(--texto)"><input type="checkbox" name="pagamentos" value="${k}" style="width:auto" ${pags.includes(k) ? 'checked' : ''}> ${PAGAMENTOS[k]}</label>`).join('')}
      <label>Descrição</label><textarea name="descricao" rows="3">${esc(a.descricao)}</textarea>
      <label>Fotos (até 4)${id ? ' — enviar novas substitui as atuais' : ''}</label><input id="fotos" type="file" accept="image/*" multiple>
      <button class="btn">Publicar</button></form></div>`;
  mostrarFrete();
  $('#fAn').preco_unit.oninput = mostrarLiquido; mostrarLiquido();
}
function mostrarLiquido() {
  const c = est.cfg || { comissao_pct: 10, imposto_comissao_pct: 0 };
  const preco = Number($('#fAn').preco_unit.value) || 0;
  const com = preco * c.comissao_pct / 100 * (1 + c.imposto_comissao_pct / 100);
  $('#liquido').textContent = preco ? `Comissão da plataforma: ${c.comissao_pct}%${c.imposto_comissao_pct ? ' + ' + c.imposto_comissao_pct + '% de impostos' : ''} (${brl(com)}/un). Você recebe ${brl(preco - com)} por unidade, mais o frete quando a entrega é sua.` : '';
}
function preencherModelo(nome) {
  const m = est.modelos.find(x => x.modelo === nome); if (!m) return;
  const f = $('#fAn');
  TECNICOS.forEach(([c]) => { if (f[c]) f[c].value = m[c] || ''; });
  if (!f.titulo.value) f.titulo.value = nome;
}
function mostrarFrete() {
  const marcado = Array.from(document.querySelectorAll('input[name=entrega]:checked')).some(x => x.value === 'Entrega própria');
  $('#boxFrete').style.display = marcado ? 'block' : 'none';
}
async function salvarAn(id) {
  const d = form('#fAn'); if (id) d.id = id;
  d.frete_faixas = [0, 1, 2, 3].map(i => [d['fx_ate_' + i], d['fx_val_' + i]]).filter(([k, v]) => Number(k) > 0 && v !== '').map(([k, v]) => k + ':' + v).join(';');
  [0, 1, 2, 3].forEach(i => { delete d['fx_ate_' + i]; delete d['fx_val_' + i]; });
  if (String(d.entrega).includes('Entrega própria') && !d.frete_faixas) return aviso('Preencha ao menos uma faixa de frete');
  if (!d.entrega) return aviso('Escolha ao menos uma forma de entrega');
  if (!d.pagamentos) return aviso('Escolha ao menos uma forma de pagamento');
  const arquivos = Array.from($('#fotos').files).slice(0, 4);
  const fotos = await Promise.all(arquivos.map(reduzirFoto));
  await api('salvarAnuncio', est.token, d, fotos);
  aviso('Anúncio salvo!'); ir('meus');
}
// Reduz a foto para no máximo 1200 px antes de enviar (deixa o envio rápido no celular)
function reduzirFoto(arq) {
  return new Promise(ok => {
    const img = new Image(), url = URL.createObjectURL(arq);
    img.onload = () => {
      const r = Math.min(1, 1200 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = img.width * r; c.height = img.height * r;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok({ nome: arq.name.replace(/\.\w+$/, '') + '.jpg', base64: c.toDataURL('image/jpeg', 0.8) });
    };
    img.src = url;
  });
}

/* ---------- 8. Admin ---------- */
async function telaAdmin() {
  const d = await api('adminPainel', est.token);
  $('#app').innerHTML = `<h2>Painel Carambeí Pallets</h2>
    <div class="linha"><div class="card"><div class="muted">Pedidos hoje</div><div class="preco">${d.pedidosHoje}</div></div>
      <div class="card"><div class="muted">Em aberto</div><div class="preco">${d.pedidosAbertos}</div></div>
      <div class="card"><div class="muted">Anúncios ativos</div><div class="preco">${d.anunciosAtivos}</div></div></div>
    <h2>Vendedores aguardando aprovação</h2>
    ${d.pendentes.map(u => `<div class="card"><b>${esc(u.empresa || u.nome)}</b><div class="muted">${esc(u.email)} · ${esc(u.whatsapp)} · ${esc(u.cidade)}-${esc(u.uf)} · ${esc(u.cnpj_cpf)}</div>
      <button class="btn peq" onclick="decidir('${esc(u.id)}','aprovado')">Aprovar</button>
      <button class="btn sec peq" onclick="decidir('${esc(u.id)}','bloqueado')">Recusar</button></div>`).join('') || '<p class="muted">Nenhum pendente.</p>'}
    <h2>Frete Carambeí a cotar</h2>
    ${d.freteACotar.map(p => `<div class="card"><b>${esc(p.id)}</b> · ${esc(p.quantidade)} un · ${esc(p.distancia_km)} km<div class="muted">${esc(p.endereco_entrega)}</div>
      <div class="linha"><input id="fr-${esc(p.id)}" type="number" step="0.01" placeholder="Frete R$"><button class="btn peq" onclick="definirFrete('${esc(p.id)}')">Salvar frete</button></div></div>`).join('') || '<p class="muted">Nada a cotar.</p>'}
    <h2>Comissões a receber: Pix por pedido</h2>
    ${d.comissoesPix.map(p => `<div class="card"><b>${esc(p.id)}</b> · comissão <b>${brl(p.comissao)}</b> <span class="muted">(vendedor paga)</span>
      <button class="btn peq" onclick="receber(['${esc(p.id)}'],'comissao')">Marcar recebido</button></div>`).join('') || '<p class="muted">Nada pendente.</p>'}
    <h2>Comissões a receber: boleto mensal</h2>
    ${d.boletosMensais.map(g => `<div class="card"><b>${esc(g.vendedor)}</b> · ${esc(g.mes.slice(5))}/${esc(g.mes.slice(0, 4))} · boleto de <b>${brl(g.total)}</b>
      <div class="muted">${g.pedidos.length} pedido(s): ${g.pedidos.map(esc).join(', ')}</div>
      <button class="btn peq" onclick='receber(${JSON.stringify(g.pedidos)},"comissao")'>Marcar boleto pago</button></div>`).join('') || '<p class="muted">Nada pendente.</p>'}
    <h2>Frete Carambeí a receber dos compradores</h2>
    ${d.fretesReceber.map(p => `<div class="card"><b>${esc(p.id)}</b> · frete <b>${brl(p.frete)}</b> <span class="muted">(comprador paga)</span>
      <button class="btn peq" onclick="receber(['${esc(p.id)}'],'frete')">Marcar recebido</button></div>`).join('') || '<p class="muted">Nada pendente.</p>'}
    <h2>Repasses aos vendedores</h2>
    ${d.repasses.map(p => `<div class="card"><b>${esc(p.id)}</b> · repassar <b>${brl(p.repasse_valor)}</b> <span class="muted">(comissão ${brl(p.comissao)})</span>
      <button class="btn peq" onclick="repassar('${esc(p.id)}')">Marcar repasse feito</button></div>`).join('') || '<p class="muted">Nenhum repasse pendente.</p>'}`;
}
async function definirFrete(id) { await api('adminDefinirFrete', est.token, id, $('#fr-' + id).value); telaAdmin(); }
async function receber(ids, tipo) { if (await dialogo('Confirmar o recebimento (' + ids.join(', ') + ')?')) { await api('adminMarcarCobranca', est.token, ids, tipo); telaAdmin(); } }
async function repassar(id) { if (await dialogo('Confirmar que o repasse do pedido ' + id + ' foi feito?')) { await api('adminMarcarRepasse', est.token, id); telaAdmin(); } }
async function decidir(id, st) { await api('adminDefinirStatusUsuario', est.token, id, st); telaAdmin(); }

/* ---------- Perfil ---------- */
function telaPerfil() {
  const u = est.usuario;
  $('#app').innerHTML = `<div class="card"><h2>${esc(u.nome)}</h2>
    <p class="muted">${esc(u.empresa)}<br>${esc(u.email)}<br>${esc(u.whatsapp)}<br>${esc(u.cidade)}-${esc(u.uf)}<br>Perfil: ${esc(u.tipo)} (${esc(u.status)})</p>
    ${u.tipo === 'vendedor' ? `<label>Comissão das vendas com pagamento combinado (10%)</label>
      <select onchange="mudarCobranca(this.value)">${opts2(COBRANCAS, u.cobranca_comissao || 'pix')}</select>
      <p class="muted">Nas vendas pagas pelo app, a comissão já sai descontada do repasse.</p>` : ''}
    <button class="btn sec" onclick="sair()">Sair</button></div>`;
}

async function mudarCobranca(v) { est.usuario = await api('atualizarCobrancaComissao', est.token, v); aviso('Preferência salva'); }

/* ---------- início ---------- */
(async function () {
  api('listarModelos').then(m => { est.modelos = m; }).catch(() => {});
  api('configPublica').then(c => { est.cfg = c; }).catch(() => {});
  if (!est.token) return telaEntrar();
  try {
    est.usuario = await api('eu', est.token);
    est.usuario ? ir('inicio') : telaCadastro();
  } catch (e) { telaEntrar(); }
})();
