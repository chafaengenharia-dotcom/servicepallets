/* =====================================================================
 * ServicePallets — SIMULADOR DO GOOGLE APPS SCRIPT NO NAVEGADOR
 * Faz o mesmo Code.gs rodar sem Google: a "planilha" fica no navegador
 * (localStorage), os e-mails aparecem na Caixa de e-mails da demo e a
 * distância é estimada por uma tabela de cidades.
 * ===================================================================== */
(function () {
  const CHAVE = 'servicepallets_demo_v4';
  let store;
  try { store = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch (e) { store = null; }
  store = store || { sheets: {}, props: {}, cache: {}, mails: [] };
  window.__demoStore = store;
  window.__demoNovo = !Object.keys(store.sheets).length;

  function salvar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(store)); }
    catch (e) { throw new Error('Armazenamento da demo cheio (fotos grandes). Use "Reiniciar demo".'); }
  }
  window.__demoSalvar = salvar;
  window.__demoReiniciar = () => { try { localStorage.removeItem(CHAVE); localStorage.removeItem('sp_token'); } catch (e) { } location.reload(); };

  /* ---------- SpreadsheetApp ---------- */
  function Aba(nome) { this.nome = nome; }
  Aba.prototype = {
    linhas() { return store.sheets[this.nome]; },
    getDataRange() {
      const l = this.linhas();
      return { getValues: () => JSON.parse(JSON.stringify(l.length ? l : [[]])) };
    },
    appendRow(row) { this.linhas().push(row.slice()); salvar(); },
    getLastRow() { return this.linhas().length; },
    getRange(r, c, nr, nc) {
      const aba = this;
      return {
        setValues(v) {
          for (let i = 0; i < nr; i++) {
            const l = aba.linhas();
            const row = l[r - 1 + i] || (l[r - 1 + i] = []);
            for (let j = 0; j < nc; j++) row[c - 1 + j] = v[i][j];
          }
          salvar(); return this;
        },
        setFontWeight() { return this; }
      };
    },
    setFrozenRows() { }
  };
  const planilha = {
    getSheetByName: n => store.sheets[n] ? new Aba(n) : null,
    insertSheet: n => { store.sheets[n] = []; salvar(); return new Aba(n); },
    getSheets: () => Object.keys(store.sheets).map(n => new Aba(n)),
    deleteSheet: a => { delete store.sheets[a.nome]; salvar(); },
    getUrl: () => '(planilha simulada no navegador)',
    getId: () => 'demo-db'
  };
  window.SpreadsheetApp = { create: () => planilha, openById: () => planilha, getActiveSpreadsheet: () => planilha };

  /* ---------- Propriedades, cache, trava ---------- */
  window.PropertiesService = {
    getScriptProperties: () => ({
      getProperty: k => store.props[k] || null,
      setProperty: (k, v) => { store.props[k] = v; salvar(); }
    })
  };
  window.CacheService = {
    getScriptCache: () => ({
      get: k => { const x = store.cache[k]; return x && x.exp > Date.now() ? x.v : null; },
      put: (k, v, s) => { store.cache[k] = { v: v, exp: Date.now() + (s || 600) * 1000 }; salvar(); },
      remove: k => { delete store.cache[k]; salvar(); }
    })
  };
  window.LockService = { getScriptLock: () => ({ waitLock() { }, releaseLock() { } }) };

  /* ---------- E-mail simulado ---------- */
  window.MailApp = {
    sendEmail(para, assunto, corpo) {
      store.mails.unshift({ para: para, assunto: assunto, corpo: corpo, data: new Date().toISOString() });
      store.mails = store.mails.slice(0, 50);
      salvar();
      setTimeout(() => window.__demoNovoEmail && window.__demoNovoEmail(para, assunto), 0);
    }
  };

  /* ---------- Drive, gatilhos, utilidades ---------- */
  window.DriveApp = {
    createFolder: () => ({ getId: () => 'pasta-demo' }),
    getFileById: () => ({ getParents: () => ({ hasNext: () => false }) }),
    getRootFolder: () => ({ createFolder: () => ({ getId: () => 'pasta-demo' }) }),
    Access: {}, Permission: {}
  };
  const encadear = () => new Proxy({}, { get: () => () => encadear() });
  window.ScriptApp = {
    getProjectTriggers: () => [],
    newTrigger: () => encadear(),
    getService: () => ({ getUrl: () => location.href.split('?')[0] })
  };
  window.Utilities = {
    getUuid: () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()),
    DigestAlgorithm: { MD5: 'MD5' },
    computeDigest: (alg, txt) => txt,
    base64EncodeWebSafe: x => btoa(unescape(encodeURIComponent(x)))
  };
  window.Logger = { log: console.log };

  /* ---------- Distância simulada (no Apps Script real usa o Google Maps) ---------- */
  const CIDADES = {
    'carambei': [-24.95, -50.10], 'ponta grossa': [-25.09, -50.16], 'castro': [-24.79, -50.01], 'curitiba': [-25.43, -49.27],
    'tibagi': [-24.51, -50.41], 'palmeira': [-25.43, -50.00], 'telemaco borba': [-24.32, -50.62], 'guarapuava': [-25.39, -51.46],
    'londrina': [-23.31, -51.16], 'maringa': [-23.42, -51.94], 'cascavel': [-24.96, -53.46], 'jaguariaiva': [-24.25, -49.71],
    'arapoti': [-24.16, -49.83], 'pirai do sul': [-24.53, -49.94], 'irati': [-25.47, -50.65], 'lapa': [-25.77, -49.72],
    'paranagua': [-25.52, -48.51], 'joinville': [-26.30, -48.85], 'blumenau': [-26.92, -49.07], 'florianopolis': [-27.59, -48.55],
    'sao jose dos pinhais': [-25.53, -49.21], 'araucaria': [-25.59, -49.41], 'colombo': [-25.29, -49.22], 'pinhais': [-25.44, -49.19],
    'campo largo': [-25.46, -49.53], 'fazenda rio grande': [-25.66, -49.31], 'almirante tamandare': [-25.32, -49.31],
    'quatro barras': [-25.37, -49.08], 'piraquara': [-25.44, -49.06], 'campina grande do sul': [-25.31, -49.06],
    'mandirituba': [-25.78, -49.33], 'balsa nova': [-25.58, -49.63], 'contenda': [-25.68, -49.53], 'rio negro': [-26.10, -49.80],
    'sao paulo': [-23.55, -46.63], 'campinas': [-22.91, -47.06], 'sorocaba': [-23.50, -47.46], 'porto alegre': [-30.03, -51.23]
  };
  const semAcento = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function acharCidade(txt) {
    const t = semAcento(txt);
    const nome = Object.keys(CIDADES).sort((a, b) => b.length - a.length).find(c => t.includes(c));
    if (!nome) throw new Error('Na simulação, informe uma cidade de Curitiba e região (Curitiba, São José dos Pinhais, Araucária, Colombo, Pinhais, Campo Largo, Fazenda Rio Grande, Almirante Tamandaré, Piraquara, Quatro Barras...) ou Ponta Grossa, Carambeí, Castro, Joinville, São Paulo');
    return CIDADES[nome];
  }
  function kmEstrada(a, b) {
    const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
    return Math.max(3, 2 * 6371 * Math.asin(Math.sqrt(h)) * 1.3); // 1,3 = fator estrada
  }
  window.Maps = {
    DirectionFinder: { Mode: { DRIVING: 'driving' } },
    newDirectionFinder() {
      const q = {};
      const b = {
        setOrigin: o => { q.o = o; return b; }, setDestination: d => { q.d = d; return b; },
        setMode: () => b, setRegion: () => b,
        getDirections: () => ({ routes: [{ legs: [{ distance: { value: Math.round(kmEstrada(acharCidade(q.o), acharCidade(q.d)) * 1000) } }] }] })
      };
      return b;
    }
  };

  /* ---------- google.script.run ---------- */
  function executor(ok, falha) {
    return new Proxy({}, {
      get(_, nome) {
        if (nome === 'withSuccessHandler') return h => executor(h, falha);
        if (nome === 'withFailureHandler') return h => executor(ok, h);
        return (...args) => setTimeout(() => {
          try {
            const fn = window[nome];
            if (typeof fn !== 'function') throw new Error('Função não encontrada: ' + nome);
            const r = fn(...JSON.parse(JSON.stringify(args)));
            ok && ok(r === undefined ? null : JSON.parse(JSON.stringify(r)));
          } catch (e) { console.error(e); falha && falha(e); }
        }, 200);
      }
    });
  }
  window.google = { script: { run: executor() } };
})();
