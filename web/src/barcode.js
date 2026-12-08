// Leitura do código de barras pela câmera e consulta do produto no Open Food Facts.

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

/** Abre a câmera em tela cheia e devolve os dígitos do código lido ('' se a pessoa cancelar). */
export async function scanLive() {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
  const box = document.createElement('div');
  box.className = 'scan';
  box.innerHTML = '<video playsinline muted></video><div class="aim"></div><footer><span>Enquadre o código de barras na moldura.</span><button class="btn" type="button">Cancelar</button></footer>';
  document.body.appendChild(box);
  const video = box.querySelector('video');
  video.srcObject = stream;
  await video.play().catch(() => {});

  let stop = () => {};
  const code = await new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    box.querySelector('button').addEventListener('click', () => finish(''));
    if ('BarcodeDetector' in window) {
      const detector = new window.BarcodeDetector({ formats: FORMATS });
      const timer = setInterval(async () => {
        try { const r = await detector.detect(video); if (r[0]?.rawValue) finish(r[0].rawValue); } catch { /* quadro ainda não disponível */ }
      }, 200);
      stop = () => clearInterval(timer);
    } else {
      import('@zxing/library').then(({ BrowserMultiFormatReader }) => {
        const reader = new BrowserMultiFormatReader();
        stop = () => reader.reset();
        if (done) return;
        reader.decodeFromStream(stream, video, (result) => { if (result) finish(result.getText()); });
      }).catch(() => finish(''));
    }
  });
  stop();
  stream.getTracks().forEach((t) => t.stop());
  box.remove();
  return String(code).replace(/\D/g, '');
}

const n = (v) => (Number.isFinite(+v) ? +v : 0);
const r1 = (v) => Math.round(n(v) * 10) / 10;

/** Converte a resposta do Open Food Facts no formato de produto do app (valores por 100 g ou 100 ml). Nulo sem energia informada. */
export function fromOFF(ean, product) {
  const m = product?.nutriments ?? {};
  const kcal = m['energy-kcal_100g'] ?? (m['energy-kj_100g'] != null ? m['energy-kj_100g'] / 4.184 : m.energy_100g != null ? m.energy_100g / 4.184 : null);
  if (kcal == null) return null;
  const title = product.product_name_pt || product.product_name || '';
  const brand = product.brands?.split(',')[0]?.trim() ?? '';
  const name = [title.toLowerCase().includes(brand.toLowerCase()) ? '' : brand, title, product.quantity].filter(Boolean).join(' ').slice(0, 80);
  const pk = n(product.product_quantity);
  return {
    ean, name: name || 'Produto', pk, pg: n(product.serving_quantity) || pk || 100,
    k: r1(kcal), p: r1(m.proteins_100g), c: r1(m.carbohydrates_100g), f: r1(m.fat_100g), fb: r1(m.fiber_100g),
    na: Math.round(m.sodium_100g != null ? n(m.sodium_100g) * 1000 : n(m.salt_100g) * 400),
  };
}

/** Busca o produto pelo código. Nulo se a base não tiver o produto ou a tabela nutricional; lança erro sem conexão. */
export async function lookupEAN(ean) {
  const fields = 'product_name,product_name_pt,brands,quantity,product_quantity,serving_quantity,nutriments';
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(ean)}.json?fields=${fields}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('off ' + res.status);
  const body = await res.json();
  return body.status === 1 ? fromOFF(ean, body.product) : null;
}
