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
const ICONES = {
  inicio: '<path d="M3 7h18l-2 12H5L3 7z"/><path d="M8 7V5a4 4 0 0 1 8 0v2"/>',
  pedidos: '<path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  vender: '<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9h18M9 20v-6h6v6"/>',
  admin: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>'
};
const icone = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONES[n]}</svg>`;
const ehVendedor = () => est.usuario && (est.usuario.tipo === 'vendedor' || est.usuario.tipo === 'admin');
function montarNav() {
  const u = est.usuario;
  const itens = [['inicio', 'Comprar'], ['pedidos', 'Minhas compras']];
  if (ehVendedor()) itens.push(['vender', 'Vender']);
  if (u.tipo === 'admin') itens.push(['admin', 'Admin']);
  itens.push(['perfil', 'Perfil']);
  const atual = { anuncio: 'inicio', pedir: 'inicio', meus: 'vender', editar: 'vender' }[est.tela] || est.tela;
  $('#nav').innerHTML = itens.map(([id, nome]) =>
    `<button class="${atual === id ? 'ativo' : ''} ${id === 'vender' ? 'vender' : ''}" onclick="ir('${id}')">${icone(id)}${nome}</button>`).join('');
  $('#nav').style.display = 'flex';
}
function ir(tela, arg) {
  if (tela === 'meus') { tela = 'vender'; arg = 'anuncios'; }
  est.tela = tela; window.scrollTo(0, 0);
  const vend = tela === 'vender' || tela === 'editar';
  document.body.classList.toggle('vend', vend);
  $('#modo').style.display = vend ? 'inline-block' : 'none';
  $('#modo').textContent = 'Área do vendedor';
  if (est.usuario) montarNav();
  ({ inicio: telaInicio, anuncio: telaAnuncio, pedir: telaPedir, pedidos: telaPedidos, vender: telaVender,
     editar: telaEditar, admin: telaAdmin, perfil: telaPerfil })[tela](arg);
}
function sair() { localStorage.removeItem('sp_token'); est.token = null; est.usuario = null; $('#nav').style.display = 'none'; document.body.classList.remove('vend'); $('#modo').style.display = 'none'; telaEntrar(); }

/* ---------- 1. Entrar / cadastro ---------- */
function telaEntrar() {
  $('#app').innerHTML = `
    <div class="card"><div class="entrar"><img src="${LOGO}" alt="Carambeí Pallets">
      <h2 style="margin-top:10px">Pallets perto de você</h2>
      <p class="muted">Compre de vendedores da sua região ou venda seus pallets. Entre com seu e-mail: enviamos um código de acesso.</p></div>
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
  if (r.usuario) { est.usuario = r.usuario; ir(ehVendedor() && r.usuario.tipo !== 'admin' ? 'vender' : 'inicio'); } else telaCadastro();
}
const SEGMENTOS = ['Indústria', 'Distribuidora / atacado', 'Transportadora / logística', 'Agronegócio', 'Comércio / varejo', 'Construção', 'Outro'];
/* Campos do cadastro do cliente: usados no cadastro e em "Meus dados". */
function camposPerfil(u, tipo) {
  const v = k => esc(u[k] || '');
  const vend = tipo === 'vendedor' || tipo === 'admin';
  return `
    <h3>Dados da empresa ou pessoa</h3>
    <label>Tipo</label><select name="tipo_pessoa"><option value="PJ" ${u.tipo_pessoa !== 'PF' ? 'selected' : ''}>Empresa (CNPJ)</option><option value="PF" ${u.tipo_pessoa === 'PF' ? 'selected' : ''}>Pessoa física (CPF)</option></select>
    <label>Nome do responsável</label><input name="nome" value="${v('nome')}" required>
    <label>Empresa / nome fantasia</label><input name="empresa" value="${v('empresa')}">
    <div class="linha"><div><label>CNPJ ou CPF</label><input name="cnpj_cpf" value="${v('cnpj_cpf')}"></div>
      <div><label>Inscrição estadual</label><input name="inscricao_estadual" value="${v('inscricao_estadual')}" placeholder="opcional"></div></div>
    <h3>Contato</h3>
    <div class="linha"><div><label>WhatsApp com DDD</label><input name="whatsapp" inputmode="tel" value="${v('whatsapp')}" required></div>
      <div><label>Telefone (opcional)</label><input name="telefone" inputmode="tel" value="${v('telefone')}"></div></div>
    <h3>Endereço</h3>
    <div class="linha"><div><label>CEP</label><input name="cep" inputmode="numeric" value="${v('cep')}"></div>
      <div style="flex:2 1 200px"><label>Rua</label><input name="endereco" value="${v('endereco')}"></div></div>
    <div class="linha"><div><label>Número</label><input name="numero" value="${v('numero')}"></div>
      <div style="flex:2 1 200px"><label>Bairro</label><input name="bairro" value="${v('bairro')}"></div></div>
    <div class="linha"><div style="flex:2 1 200px"><label>Cidade</label><input name="cidade" value="${v('cidade')}" required></div>
      <div><label>UF</label><select name="uf">${opts(UFS, u.uf || 'PR')}</select></div></div>
    <div id="boxVend" style="display:${vend ? 'block' : 'none'}">
      <h3>Dados de vendedor</h3>
      <label>Tem frota própria para entregar?</label><select name="frota_propria"><option value="nao">Não, uso a logística da Carambeí ou o cliente retira</option><option value="sim" ${u.frota_propria === 'sim' ? 'selected' : ''}>Sim, entrego com veículo próprio</option></select>
      <label>Capacidade aproximada (pallets por mês)</label><input name="capacidade_mensal" type="number" min="0" value="${v('capacidade_mensal')}">
      <label>Chave Pix para receber os repasses</label><input name="chave_pix" value="${v('chave_pix')}">
      <label>Comissão das vendas com pagamento combinado: como prefere pagar?</label><select name="cobranca_comissao">${opts2(COBRANCAS, u.cobranca_comissao || 'pix')}</select></div>
    <div id="boxComp" style="display:${vend ? 'none' : 'block'}">
      <label>Segmento da sua empresa</label><select name="segmento">${opts(SEGMENTOS, u.segmento, 'Escolha')}</select></div>
    <label>Observações (opcional)</label><textarea name="observacoes" rows="2">${v('observacoes')}</textarea>`;
}
function trocarTipoCadastro(t) { $('#boxVend').style.display = t === 'vendedor' ? 'block' : 'none'; $('#boxComp').style.display = t === 'vendedor' ? 'none' : 'block'; }
function telaCadastro() {
  $('#app').innerHTML = `
    <div class="card"><h2>Complete seu cadastro</h2>
      <form id="fCad" onsubmit="event.preventDefault(); salvarCadastro()">
        <label>Você quer</label><select name="tipo" onchange="trocarTipoCadastro(this.value)"><option value="comprador">Comprar pallets</option><option value="vendedor">Vender pallets (e também comprar)</option></select>
        ${camposPerfil({}, 'comprador')}
        <label style="color:var(--texto);display:flex;gap:8px;align-items:flex-start;margin-top:14px"><input type="checkbox" name="aceite" value="sim" style="width:auto;margin-top:3px" required>
          <span>Li e aceito os termos de uso do ServicePallets e autorizo a Carambeí Pallets a guardar meus dados para operar os pedidos.</span></label>
        <button class="btn">Salvar cadastro</button></form></div>`;
}
async function salvarCadastro() {
  est.usuario = await api('cadastrar', est.token, form('#fCad'));
  if (est.usuario.status === 'pendente') aviso('Cadastro enviado. A Carambeí Pallets vai aprovar seu perfil de vendedor.');
  ir(est.usuario.tipo === 'vendedor' ? 'vender' : 'inicio');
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
function enderecoUsuario() {
  const u = est.usuario || {};
  const rua = [u.endereco, u.numero].filter(Boolean).join(', ');
  return [rua, u.bairro].filter(Boolean).join(' - ') + (u.cidade ? (rua ? ', ' : '') + u.cidade + ' - ' + (u.uf || '') : '');
}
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
        <div class="linha"><input name="endereco_entrega" id="endereco" style="flex:3" value="${esc(enderecoUsuario())}"><button type="button" class="btn sec peq" style="flex:1;margin:0" onclick="calcularFrete()">Calcular frete</button></div>
        <div id="opFrete" class="muted" style="margin-top:8px">Calcule o frete para ver as opções de entrega.</div>
        <label>Pagamento</label>
        ${pags.map((x, i) => `<label style="color:var(--texto)"><input type="radio" name="forma_pagamento" value="${x}" style="width:auto" ${i === 0 ? 'checked' : ''}> ${esc(PAGAMENTOS[x] || x)}</label>`).join('')}
        <label>Data desejada</label><input name="data_desejada" type="date">
        <label>Observação</label><textarea name="observacao" rows="2"></textarea>
        <div class="card" style="margin-top:12px" id="resumo"></div>
        <button class="btn">Confirmar pedido</button></form></div>`;
  if (!/Entrega própria|Logística/.test(a.entrega) || $('#endereco').value) calcularFrete();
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
  est.recarregar = telaPedidos;
  $('#app').innerHTML = '<h2>Minhas compras</h2><div id="lista"></div>';
  const todos = await api('meusPedidos', est.token);
  est.pedidos = todos;
  const lista = todos.filter(p => p.papel === 'comprador');
  $('#lista').innerHTML = lista.length ? lista.map(cardPedido).join('') : '<div class="card muted">Você ainda não comprou pallets. Veja as ofertas em Comprar.</div>';
}
function cardPedido(p) {
  const zap = p.outro_whatsapp ? `<a class="btn sec peq" target="_blank" href="${WHATSAPP}55${esc(p.outro_whatsapp)}?text=${encodeURIComponent('Olá! Sobre o pedido ' + p.id + ' no ServicePallets')}">WhatsApp</a>` : '';
  const acoes = p.acoes.map(s => `<button class="btn peq ${s === 'Recusado' || s === 'Cancelado' ? 'sec' : ''}" onclick="mudar('${esc(p.id)}','${esc(s)}')">${esc(s)}</button>`).join('');
  const pagar = p.papel === 'comprador' && p.status === 'Aguardando pagamento'
    ? (p.frete === '' ? '<p class="muted">Aguardando a Carambeí informar o frete.</p>'
      : `<button class="btn peq" onclick="pagar('${esc(p.id)}')">Pagar ${brl(p.total)}</button><button class="btn sec peq" onclick="conferir('${esc(p.id)}')">Já paguei</button>`) : '';
  const aval = p.status === 'Entregue' && !p.ja_avaliei && p.papel !== 'admin' ? `<button class="btn peq" onclick="avaliarPedido('${esc(p.id)}')">Avaliar ★</button>` : '';
  return `<div class="card ${p.status === 'Novo' && p.papel === 'vendedor' ? 'novo' : ''}">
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
  (est.recarregar || telaPedidos)();
}
async function avaliarPedido(id) {
  const r = await dialogo('Avaliar pedido ' + id, `<label>Nota</label><select name="nota">${[5, 4, 3, 2, 1].map(n => `<option value="${n}">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</option>`).join('')}</select>
    <label>Comentário (opcional)</label><textarea name="c" rows="2"></textarea>`);
  if (!r) return;
  await api('avaliar', est.token, id, r.nota, r.c);
  aviso('Obrigado pela avaliação!'); (est.recarregar || telaPedidos)();
}

/* ---------- 6. Área do vendedor ---------- */
async function telaVender(sub) {
  est.sub = sub = sub || est.sub || 'pedidos';
  est.recarregar = () => telaVender(sub);
  const u = est.usuario;
  const cab = `<div class="faixa"><div class="muted">Área do vendedor</div><h2>${esc(u.empresa || u.nome)}</h2>
    <div class="muted">${esc(u.cidade)}-${esc(u.uf)} · ${u.frota_propria === 'sim' ? 'entrega com frota própria' : 'sem frota própria (logística Carambeí ou retirada)'}</div></div>`;
  if (u.status !== 'aprovado') {
    $('#app').innerHTML = cab + `<div class="card novo"><b>Cadastro em análise</b><p class="muted">A Carambeí Pallets está conferindo seus dados. Quando aprovar, você recebe um e-mail e já pode publicar seus pallets aqui.</p></div>`;
    return;
  }
  $('#app').innerHTML = cab + '<div id="kpis" class="kpis"></div><div class="abas">' +
    `<button class="${sub === 'pedidos' ? 'on' : ''}" onclick="ir('vender','pedidos')">Pedidos de venda</button>` +
    `<button class="${sub === 'anuncios' ? 'on' : ''}" onclick="ir('vender','anuncios')">Meus anúncios</button></div><div id="lista"></div>`;
  const [pedidos, anuncios] = await Promise.all([api('meusPedidos', est.token), api('meusAnuncios', est.token)]);
  est.meus = anuncios;
  const vendas = pedidos.filter(p => p.papel === 'vendedor');
  const mes = new Date().toISOString().slice(0, 7);
  const valida = p => ['Recusado', 'Cancelado'].indexOf(p.status) < 0;
  const doMes = vendas.filter(p => valida(p) && String(p.criado_em).slice(0, 7) === mes);
  const novos = vendas.filter(p => p.status === 'Novo').length;
  const andamento = vendas.filter(p => valida(p) && p.status !== 'Novo' && p.status !== 'Entregue').length;
  const pct = est.cfg && est.cfg.comissao_pct !== undefined ? Number(est.cfg.comissao_pct) : 10;
  const bruto = doMes.reduce((t, p) => t + Number(p.subtotal || 0), 0);
  $('#kpis').innerHTML = `
    <div class="kpi ${novos ? 'alerta' : ''}"><b>${novos}</b><span>novo(s) pedido(s) para responder</span></div>
    <div class="kpi"><b>${andamento}</b><span>em andamento</span></div>
    <div class="kpi"><b>${brl(bruto)}</b><span>vendas no mês (${doMes.length})</span></div>
    <div class="kpi"><b>${brl(bruto * (1 - pct / 100))}</b><span>você recebe no mês (aprox., menos ${pct}% de comissão)</span></div>
    <div class="kpi"><b>${anuncios.filter(a => a.status === 'ativo').length}</b><span>anúncio(s) ativo(s)</span></div>`;
  if (sub === 'pedidos') {
    const ordem = p => p.status === 'Novo' ? 0 : valida(p) && p.status !== 'Entregue' ? 1 : 2;
    const lista = vendas.slice().sort((a, b) => ordem(a) - ordem(b));
    $('#lista').innerHTML = lista.length ? lista.map(cardPedido).join('')
      : '<div class="card muted">Nenhum pedido de venda ainda. Quando um comprador pedir, ele aparece aqui e você recebe um e-mail.</div>';
  } else {
    $('#lista').innerHTML = `<button class="btn" style="margin:0 0 12px" onclick="ir('editar')">+ Novo anúncio</button>` +
      (anuncios.map(a => `<div class="card anuncio" style="cursor:default">
        ${a.fotos[0] ? `<img src="${esc(a.fotos[0])}" alt="">` : '<div class="thumb"></div>'}
        <div><b>${esc(a.titulo)}</b><div class="preco">${brl(a.preco_unit)}</div>
          <div class="muted">Estoque ${esc(a.estoque)} · <b style="color:${a.status === 'ativo' ? 'var(--verde)' : 'var(--cinza)'}">${a.status === 'ativo' ? 'Ativo' : 'Pausado'}</b></div>
          <button class="btn sec peq" onclick="ir('editar','${esc(a.id)}')">Editar</button>
          <button class="btn sec peq" onclick="alternar('${esc(a.id)}','${a.status === 'ativo' ? 'pausado' : 'ativo'}')">${a.status === 'ativo' ? 'Pausar' : 'Ativar'}</button></div></div>`).join('')
      || '<div class="card muted">Você ainda não tem anúncios. Publique o primeiro.</div>');
  }
}
async function alternar(id, st) { await api('pausarAnuncio', est.token, id, st); telaVender('anuncios'); }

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
async function telaAdmin(sub) {
  est.subAdm = sub = sub || est.subAdm || 'resumo';
  const abas = `<h2>Painel Carambeí Pallets</h2><div class="abas">
    <button class="${sub === 'resumo' ? 'on' : ''}" onclick="ir('admin','resumo')">Resumo</button>
    <button class="${sub === 'pedidos' ? 'on' : ''}" onclick="ir('admin','pedidos')">Pedidos</button>
    <button class="${sub === 'clientes' ? 'on' : ''}" onclick="ir('admin','clientes')">Clientes</button></div>`;
  est.recarregar = () => telaAdmin(sub);
  if (sub === 'clientes') return telaClientes(abas);
  if (sub === 'pedidos') {
    $('#app').innerHTML = abas + '<p class="muted">Todos os pedidos da plataforma. Nos pedidos com Logística Carambeí, é você quem atualiza a entrega.</p><div id="lista"></div>';
    const ativos = p => ['Recusado', 'Cancelado', 'Entregue'].indexOf(p.status) < 0;
    const lista = (await api('meusPedidos', est.token)).filter(p => p.papel !== 'comprador').sort((a, b) => (ativos(b) && b.acoes.length ? 1 : 0) - (ativos(a) && a.acoes.length ? 1 : 0));
    $('#lista').innerHTML = lista.map(cardPedido).join('') || '<div class="card muted">Nenhum pedido.</div>';
    return;
  }
  const d = await api('adminPainel', est.token);
  $('#app').innerHTML = `${abas}
    <div class="kpis"><div class="kpi"><b>${d.pedidosHoje}</b><span>pedidos hoje</span></div>
      <div class="kpi"><b>${d.pedidosAbertos}</b><span>em aberto</span></div>
      <div class="kpi"><b>${d.anunciosAtivos}</b><span>anúncios ativos</span></div>
      <div class="kpi ${d.pendentes.length ? 'alerta' : ''}"><b>${d.pendentes.length}</b><span>vendedor(es) para aprovar</span></div></div>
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
async function receber(ids, tipo) { if (await dialogo('Confirmar o recebimento (' + ids.join(', ') + ')?')) { await api('adminMarcarCobranca', est.token, ids, tipo); telaAdmin('resumo'); } }
async function repassar(id) { if (await dialogo('Confirmar que o repasse do pedido ' + id + ' foi feito?')) { await api('adminMarcarRepasse', est.token, id); telaAdmin(); } }
async function decidir(id, st) { await api('adminDefinirStatusUsuario', est.token, id, st); telaAdmin(); }

/* ---------- 8b. Base de clientes (admin) ---------- */
async function telaClientes(abas) {
  est.clientes = await api('adminClientes', est.token);
  $('#app').innerHTML = `${abas}
    <input id="bCli" placeholder="Buscar por nome, empresa, cidade, CNPJ ou e-mail" oninput="filtrarClientes()">
    <div class="filtros" style="margin-top:8px"><select id="fCli" onchange="filtrarClientes()"><option value="">Todos</option><option value="vendedor">Vendedores</option><option value="comprador">Compradores</option><option value="pendente">Aguardando aprovação</option></select></div>
    <div id="resCli" class="muted" style="margin:8px 0"></div><div id="lista"></div>`;
  filtrarClientes();
}
function filtrarClientes() {
  const b = $('#bCli').value.toLowerCase(), f = $('#fCli').value;
  const lista = est.clientes.filter(u => (!f || (f === 'pendente' ? u.status === 'pendente' : f === 'vendedor' ? (u.tipo === 'vendedor' || u.tipo === 'admin') : u.tipo === f))
    && (!b || [u.nome, u.empresa, u.cidade, u.cnpj_cpf, u.email, u.whatsapp].join(' ').toLowerCase().indexOf(b) >= 0));
  const nv = est.clientes.filter(u => u.tipo !== 'comprador').length;
  $('#resCli').textContent = `${est.clientes.length} clientes: ${nv} vendedor(es) e ${est.clientes.length - nv} comprador(es). Mostrando ${lista.length}.`;
  $('#lista').innerHTML = lista.map(cardCliente).join('') || '<div class="card muted">Nenhum cliente encontrado.</div>';
}
function cardCliente(u) {
  const vend = u.tipo !== 'comprador';
  const linha = (r, v) => v ? `<tr><td>${r}</td><td>${esc(v)}</td></tr>` : '';
  const end = [[u.endereco, u.numero].filter(Boolean).join(', '), u.bairro, u.cep && 'CEP ' + u.cep].filter(Boolean).join(' - ');
  return `<details class="card"><summary style="cursor:pointer;list-style:none">
      <b>${esc(u.empresa || u.nome)}</b> <span class="tag">${vend ? (u.tipo === 'admin' ? 'Carambeí' : 'Vendedor') : 'Comprador'}</span>${u.status !== 'aprovado' ? ` <span class="tag" style="background:#fff3dc;color:var(--ambar)">${esc(u.status)}</span>` : ''}
      <div class="muted">${esc(u.cidade)}-${esc(u.uf)} · ${vend ? `${u.n_vendas} venda(s), ${brl(u.total_vendas)} · ${u.anuncios_ativos} anúncio(s)` : `${u.n_compras} compra(s), ${brl(u.total_compras)}`}</div></summary>
    <table class="tabela" style="margin-top:8px">
      ${linha('Responsável', u.nome)}${linha(u.tipo_pessoa === 'PF' ? 'CPF' : 'CNPJ', u.cnpj_cpf)}${linha('Inscrição estadual', u.inscricao_estadual)}
      ${linha('E-mail', u.email)}${linha('WhatsApp', u.whatsapp)}${linha('Telefone', u.telefone)}${linha('Endereço', end)}
      ${vend ? linha('Frota própria', u.frota_propria === 'sim' ? 'Sim' : 'Não') + linha('Capacidade/mês', u.capacidade_mensal && u.capacidade_mensal + ' pallets') + linha('Chave Pix', u.chave_pix) + linha('Comissão do combinado', COBRANCAS[u.cobranca_comissao]) : linha('Segmento', u.segmento)}
      ${vend && u.n_compras ? linha('Também comprou', u.n_compras + ' pedido(s), ' + brl(u.total_compras)) : ''}
      ${linha('Observações', u.observacoes)}${linha('Cliente desde', dataBR(u.criado_em))}${linha('Último acesso', dataBR(u.ultimo_acesso))}
    </table>
    ${u.whatsapp ? `<a class="btn sec peq" target="_blank" href="${WHATSAPP}55${esc(u.whatsapp)}">WhatsApp</a>` : ''}
    ${u.status === 'pendente' ? `<button class="btn peq" onclick="decidir('${esc(u.id)}','aprovado')">Aprovar</button>` : ''}</details>`;
}

/* ---------- Perfil / Meus dados ---------- */
function telaPerfil() {
  const u = est.usuario;
  const papel = u.tipo === 'admin' ? 'Carambeí (administrador)' : u.tipo === 'vendedor' ? 'Vendedor e comprador' : 'Comprador';
  $('#app').innerHTML = `<div class="card"><h2>Meus dados</h2>
      <p class="muted">${esc(u.email)} · ${papel}${u.status !== 'aprovado' ? ' (' + esc(u.status) + ')' : ''}</p>
      <form id="fPerfil" onsubmit="event.preventDefault(); salvarPerfil()">${camposPerfil(u, u.tipo)}
        <p class="muted">Nas vendas pagas pelo app, a comissão já sai descontada do repasse.</p>
        <button class="btn">Salvar alterações</button></form>
      ${u.tipo === 'comprador' ? '<p class="muted" style="margin-top:14px">Quer vender pallets também? Fale com a Carambeí Pallets para ativar sua área de vendedor.</p>' : ''}
      <button class="btn sec" onclick="sair()">Sair</button></div>`;
}
async function salvarPerfil() { est.usuario = await api('atualizarPerfil', est.token, form('#fPerfil')); aviso('Dados salvos'); }

/* ---------- início ---------- */
(async function () {
  $('#logo').src = LOGO;
  api('listarModelos').then(m => { est.modelos = m; }).catch(() => {});
  api('configPublica').then(c => { est.cfg = c; }).catch(() => {});
  if (!est.token) return telaEntrar();
  try {
    est.usuario = await api('eu', est.token);
    est.usuario ? ir(est.usuario.tipo === 'vendedor' ? 'vender' : 'inicio') : telaCadastro();
  } catch (e) { telaEntrar(); }
})();
