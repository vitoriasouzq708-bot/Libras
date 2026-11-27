"""
09_treinar_com_dados_do_site.py
Treina o modelo usando as gravacoes feitas PELO SITE (coletar.html), juntando (opcionalmente)
os dados antigos do Python. O teste final usa SO gravacoes do site, que e o que importa de verdade.

Pasta: C:\\libras_tcc  (venv_tf ativo). Coloque os arquivos .bin baixados em  dados_site\\
Rodar:  python 09_treinar_com_dados_do_site.py
"""
import glob
import os
import re
import sys

os.environ['TF_USE_LEGACY_KERAS'] = '1'
if not os.getcwd().isascii():
    sys.exit('PARE: caminho com acento: ' + os.getcwd() + '. Use C:\\libras_tcc')

import numpy as np
import tensorflow as tf
from tensorflow.keras.callbacks import CSVLogger, EarlyStopping
from tensorflow.keras.layers import LSTM, BatchNormalization, Dense
from tensorflow.keras.models import Sequential
from tensorflow.keras.optimizers import Adam

USAR_DADOS_ANTIGOS = os.environ.get('USAR_ANTIGOS', '1') == '1'   # 0 = treinar so com o site
PESO_SITE = 3.0                                                   # gravacoes do site valem mais
EPOCAS = int(os.environ.get('EPOCAS', '300'))
Q, K = 30, 1662

tf.random.set_seed(42)
rng = np.random.RandomState(42)

sinais = [l.strip() for l in open('sinais.txt', encoding='utf-8-sig') if l.strip()]
n = len(sinais)

# ---- gravacoes do site ----
Xs_tr, ys_tr, Xs_te, ys_te = [], [], [], []
arquivos = sorted(glob.glob(os.path.join('dados_site', '*.bin')))
if not arquivos:
    sys.exit('Nenhum .bin em dados_site\\. Coloque os arquivos baixados do coletar.html la.')
por_sinal = {}
for caminho in arquivos:
    m = re.match(r'(\d+)_', os.path.basename(caminho))
    if not m:
        print('ignorando (nome estranho):', caminho); continue
    idx = int(m.group(1))
    if idx >= n:
        print('ignorando (indice fora do sinais.txt):', caminho); continue
    dados = np.fromfile(caminho, dtype='float32')
    if dados.size % (Q * K) != 0:
        print('ARQUIVO CORROMPIDO/INCOMPLETO:', caminho); continue
    seq = dados.reshape(-1, Q, K)
    por_sinal.setdefault(idx, []).append(seq)

for idx, partes in sorted(por_sinal.items()):
    seq = np.concatenate(partes)
    rng.shuffle(seq)
    n_te = 3 if len(seq) >= 12 else (1 if len(seq) >= 4 else 0)
    Xs_te.append(seq[:n_te]); ys_te += [idx] * n_te
    Xs_tr.append(seq[n_te:]); ys_tr += [idx] * (len(seq) - n_te)
    print('%-18s %2d gravacoes do site (%d treino, %d teste)' % (sinais[idx], len(seq), len(seq) - n_te, n_te))

Xs_tr = np.concatenate(Xs_tr); ys_tr = np.array(ys_tr)
Xs_te = np.concatenate(Xs_te) if ys_te else np.zeros((0, Q, K), 'float32'); ys_te = np.array(ys_te)
print('\nSite: %d para treino, %d para teste, %d sinais gravados no site' % (len(Xs_tr), len(Xs_te), len(por_sinal)))

# ---- dados antigos (Python) ----
if USAR_DADOS_ANTIGOS and os.path.exists('X_treino.npy'):
    Xo = np.load('X_treino.npy').astype('float32'); yo = np.load('y_treino.npy')
    yo = np.argmax(yo, axis=1) if yo.ndim == 2 else yo.astype(int)
    Xot = np.load('X_teste.npy').astype('float32'); yot = np.load('y_teste.npy')
    yot = np.argmax(yot, axis=1) if yot.ndim == 2 else yot.astype(int)
    X_tr = np.concatenate([Xo, Xot, Xs_tr]); y_tr = np.concatenate([yo, yot, ys_tr])
    w_tr = np.concatenate([np.ones(len(Xo) + len(Xot)), np.full(len(Xs_tr), PESO_SITE)]).astype('float32')
    print('Dados antigos incluidos: %d sequencias' % (len(Xo) + len(Xot)))
else:
    X_tr, y_tr = Xs_tr, ys_tr
    w_tr = np.ones(len(Xs_tr), dtype='float32')
    print('Treinando SO com dados do site.')

eye = np.eye(n, dtype='float32')
Y_tr = eye[y_tr]
if len(Xs_te) == 0:
    sys.exit('Poucas gravacoes por sinal para separar um teste (grave pelo menos 12 por sinal).')
Y_te = eye[ys_te]

modelo = Sequential([
    BatchNormalization(input_shape=(Q, K)),
    LSTM(64, return_sequences=True),
    LSTM(128, return_sequences=True),
    LSTM(64, return_sequences=False),
    Dense(64, activation='relu'), Dense(32, activation='relu'),
    Dense(n, activation='softmax'),
])
modelo.compile(optimizer=Adam(learning_rate=0.001, clipnorm=1.0),
               loss='categorical_crossentropy', metrics=['categorical_accuracy'])

parar = EarlyStopping(monitor='val_loss', patience=40, start_from_epoch=10, restore_best_weights=True)
modelo.fit(X_tr, Y_tr, sample_weight=w_tr, epochs=EPOCAS, batch_size=32,
           validation_data=(Xs_te, Y_te), callbacks=[parar, CSVLogger('historico_treino_site.csv')], verbose=2)

prev = np.argmax(modelo.predict(Xs_te, verbose=0), axis=1)
acc = float(np.mean(prev == ys_te))
print('\nACURACIA NO TESTE DO SITE: {:.1%}  ({} gravacoes que o modelo nunca viu)'.format(acc, len(ys_te)))
print('\nPor sinal (acertos/teste):')
for idx in sorted(set(ys_te.tolist())):
    mask = ys_te == idx
    print('  %-18s %d/%d' % (sinais[idx], int((prev[mask] == idx).sum()), int(mask.sum())))
erros = [(sinais[a], sinais[b]) for a, b in zip(ys_te, prev) if a != b]
if erros:
    print('\nErros (real -> previsto):')
    for a, b in erros[:15]:
        print('  %s -> %s' % (a, b))

os.makedirs('modelos', exist_ok=True)
modelo.save('modelos/modelo_libras.h5')
print('\nSalvo modelos/modelo_libras.h5 (%d bytes). Agora rode: python 06_converter_tfjs.py' %
      os.path.getsize('modelos/modelo_libras.h5'))