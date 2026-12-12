"""Gera os arquivos finais a partir de src/:

  Index.html                     -> cole no Apps Script (arquivo "Index")
  demo/ServicePallets_demo.html  -> demo que roda direto no navegador

Uso: python3 montar.py

Por que o Index.html leva o código codificado: o HtmlService do Apps Script processa o
JavaScript embutido na página e quebra código moderno (corta o que vem depois de // mesmo
dentro de textos e se perde em template strings). Por isso o código da tela (src/app.js)
vai em base64 e é carregado no navegador, onde roda sem alteração.
"""
import base64, os

RAIZ = os.path.dirname(os.path.abspath(__file__))
ler = lambda *p: open(os.path.join(RAIZ, *p), encoding='utf-8').read()

def gravar(caminho, texto):
    open(os.path.join(RAIZ, caminho), 'w', encoding='utf-8').write(texto)
    print('gerado', caminho, len(texto), 'bytes')

pagina = ler('src', 'pagina.html')
logo = 'data:image/jpeg;base64,' + base64.b64encode(open(os.path.join(RAIZ, 'assets', 'logo-carambei.jpg'), 'rb').read()).decode('ascii')
app = ler('src', 'app.js')
# A logo vai dentro do código da tela (que é codificado), para o HTML não ter sequências que o Apps Script estraga
app = "const LOGO = '" + logo + "';\n" + app
assert '%%APP%%' in pagina

# ---------- Index.html para o Apps Script ----------
b64 = base64.b64encode(app.encode('utf-8')).decode('ascii').replace('+', '-').replace('/', '_')
carregador = """<script>
(function () {
  function mostrarErro(msg, linha) {
    var el = document.getElementById('app');
    if (el) el.innerHTML = '<div class="card" style="border:2px solid #b00020"><b>Erro ao carregar o app</b><br>' +
      String(msg).split('<').join('&lt;') + (linha ? ' (linha ' + linha + ')' : '') +
      '<br><span class="muted">Mande um print desta mensagem.</span></div>';
  }
  window.onerror = function (msg, arq, linha) { mostrarErro(msg, linha); };
  var codigo = '""" + b64 + """';
  try {
    var bin = atob(codigo.split('-').join('+').split('_').join(String.fromCharCode(47)));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var s = document.createElement('script');
    s.textContent = new TextDecoder('utf-8').decode(bytes);
    document.body.appendChild(s);
  } catch (e) { mostrarErro(e.message, 0); }
})();
</script>"""
indice = pagina.replace('%%APP%%', carregador)
assert '//' not in carregador
gravar('Index.html', indice)

# ---------- Demo no navegador ----------
code = ler('Code.gs').replace("const EMAIL_ADMIN = 'troque-pelo-email@gmail.com';", "const EMAIL_ADMIN = 'carambei@demo.com';")
assert 'carambei@demo.com' in code
demo = pagina.replace('%%APP%%',
    '<script>\n' + ler('demo', 'shim.js') + '\n</script>\n'
    '<script>\n' + code.replace('</script', '<\\/script') + '\n</script>\n'
    '<script>\n' + app + '\n</script>\n'
    '<script>\n' + ler('demo', 'seed.js') + '\n</script>')
demo = demo.replace('<head>', '<head>\n<title>ServicePallets (demo)</title>\n<meta name="claude:search" content="Demonstração clicável de um marketplace de pallets de madeira no estilo de app de delivery. Dá para entrar como comprador, vendedor ou administradora, anunciar pallets com ficha técnica, calcular frete por faixas, fazer pedidos, simular o pagamento e acompanhar a entrega. Visual de app de celular em laranja e madeira.">', 1)
gravar(os.path.join('demo', 'ServicePallets_demo.html'), demo)
