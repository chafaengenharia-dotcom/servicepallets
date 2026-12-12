"""Gera ServicePallets_demo.html juntando Index.html + simulador + Code.gs + dados de exemplo.
Uso: python3 montar_demo.py  (rode dentro da pasta demo)"""
import os
aqui = os.path.dirname(os.path.abspath(__file__))
raiz = os.path.dirname(aqui)
ler = lambda p: open(p, encoding='utf-8').read()
index = ler(os.path.join(raiz, 'Index.html'))
code = ler(os.path.join(raiz, 'Code.gs'))
code = code.replace("const EMAIL_ADMIN = 'troque-pelo-email@gmail.com';", "const EMAIL_ADMIN = 'carambei@demo.com';")
assert "carambei@demo.com" in code
shim, seed = ler(os.path.join(aqui, 'shim.js')), ler(os.path.join(aqui, 'seed.js'))
marca = '<script>\n/* ---------- utilidades ---------- */'
assert marca in index
inj = '<script>\n' + shim + '\n</script>\n<script>\n' + code.replace('</script', '<\\/script') + '\n</script>\n'
app_fim = index.index('</script>', index.index(marca)) + len('</script>')
saida = index[:app_fim] + '\n<script>\n' + seed + '\n</script>' + index[app_fim:]
saida = saida.replace(marca, inj + marca, 1)
saida = saida.replace('<title>', '<title>').replace('<head>', '<head>\n<title>ServicePallets (demo)</title>\n<meta name="claude:search" content="Demonstração clicável de um marketplace de pallets de madeira no estilo de app de delivery. Dá para entrar como comprador, vendedor ou administradora, anunciar pallets com ficha técnica, calcular frete por raio, fazer pedidos, simular o pagamento e acompanhar a entrega. Visual de app de celular em laranja e madeira.">', 1)
open(os.path.join(aqui, 'ServicePallets_demo.html'), 'w', encoding='utf-8').write(saida)
print('ok', len(saida))
