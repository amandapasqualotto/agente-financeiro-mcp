"""Gera index.html a partir de prototipo-local/src/template.html + src/data/amostra-sandbox.json.

Uso (na raiz do repositório):  python prototipo-local/src/build.py
"""
import json
from pathlib import Path

base = Path(__file__).resolve().parent.parent          # prototipo-local/
raiz = base.parent                                      # raiz do repositório
dados = json.loads((raiz / "src" / "data" / "amostra-sandbox.json").read_text(encoding="utf-8"))
modelo = (base / "src" / "template.html").read_text(encoding="utf-8")
saida = modelo.replace("/*__DATA__*/null", json.dumps(dados, ensure_ascii=False))
(base / "index.html").write_text(saida, encoding="utf-8")
print("index.html gerado")
