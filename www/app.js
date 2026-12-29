const uploadBox = document.getElementById('uploadBox');
const imageInput = document.getElementById('imageInput');
const previewContainer = document.getElementById('previewContainer');
const canvas = document.getElementById('previewCanvas');
const ctx = canvas.getContext('2d');

const resolutionSelect = document.getElementById('resolutionSelect');
const formatSelect = document.getElementById('formatSelect');
const qualityRange = document.getElementById('qualityRange');
const qualityVal = document.getElementById('qualityVal');
const sharpenRange = document.getElementById('sharpenRange');
const sharpenVal = document.getElementById('sharpenVal');

const processBtn = document.getElementById('processBtn');
const downloadBtn = document.getElementById('downloadBtn');

const origRes = document.getElementById('origRes');
const newRes = document.getElementById('newRes');
const origSize = document.getElementById('origSize');
const newSize = document.getElementById('newSize');

let originalImage = null;
let outputBlob = null;

uploadBox.addEventListener('click', () => imageInput.click());

qualityRange.addEventListener('input', () => {
  qualityVal.textContent = qualityRange.value;
});

sharpenRange.addEventListener('input', () => {
  sharpenVal.textContent = sharpenRange.value;
});

imageInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  origSize.textContent = `Ukuran Asli: ${(file.size / 1024).toFixed(1)} KB`;
  const reader = new FileReader();
  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      originalImage = img;
      origRes.textContent = `Asli: ${img.width}x${img.height}`;
      previewContainer.style.display = 'block';
      processBtn.disabled = false;
      downloadBtn.style.display = 'none';
      document.getElementById('fileInfo').textContent = file.name;
      renderPreview(img.width, img.height);
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
});

function renderPreview(w, h) {
  canvas.width = w;
  canvas.height = h;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(originalImage, 0, 0, w, h);
}

// Algoritma Sharpen (Unsharp Mask sederhana via Convolution Matrix)
function applySharpen(imageData, amount) {
  if (amount <= 0) return imageData;
  const w = imageData.width;
  const h = imageData.height;
  const src = imageData.data;
  const out = new Uint8ClampedArray(src);
  const k = amount / 100;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const val =
          src[idx + c] * (1 + 4 * k) -
          (src[((y - 1) * w + x) * 4 + c] +
            src[((y + 1) * w + x) * 4 + c] +
            src[(y * w + (x - 1)) * 4 + c] +
            src[(y * w + (x + 1)) * 4 + c]) *
            k;
        out[idx + c] = Math.min(255, Math.max(0, val));
      }
    }
  }
  return new ImageData(out, w, h);
}

processBtn.addEventListener('click', () => {
  if (!originalImage) return;
  processBtn.textContent = 'Memproses HD...';
  processBtn.disabled = true;

  setTimeout(() => {
    const targetLongSide = parseInt(resolutionSelect.value, 10);
    const ratio = originalImage.width / originalImage.height;

    let targetW, targetH;
    if (originalImage.width >= originalImage.height) {
      targetW = targetLongSide;
      targetH = Math.round(targetLongSide / ratio);
    } else {
      targetH = targetLongSide;
      targetW = Math.round(targetLongSide * ratio);
    }

    canvas.width = targetW;
    canvas.height = targetH;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(originalImage, 0, 0, targetW, targetH);

    // Terapkan efek tajam
    const sharpenLevel = parseInt(sharpenRange.value, 10);
    if (sharpenLevel > 0) {
      const imgData = ctx.getImageData(0, 0, targetW, targetH);
      const sharpened = applySharpen(imgData, sharpenLevel * 0.6);
      ctx.putImageData(sharpened, 0, 0);
    }

    const format = formatSelect.value;
    const quality = parseInt(qualityRange.value, 10) / 100;

    canvas.toBlob(
      (blob) => {
        outputBlob = blob;
        newRes.textContent = `Target: ${targetW}x${targetH}`;
        newSize.textContent = `Estimasi Baru: ${(blob.size / 1024).toFixed(1)} KB`;
        downloadBtn.style.display = 'block';
        processBtn.textContent = 'Proses Ulang';
        processBtn.disabled = false;
      },
      format,
      quality
    );
  }, 100);
});

downloadBtn.addEventListener('click', () => {
  if (!outputBlob) return;
  const ext = formatSelect.value.split('/')[1];
  const url = URL.createObjectURL(outputBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `HD_${resolutionSelect.value}p_${Date.now()}.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});
