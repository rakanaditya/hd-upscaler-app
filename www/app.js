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

const saveLocationSelect = document.getElementById('saveLocationSelect');
const customFolderGroup = document.getElementById('customFolderGroup');
const customFolderInput = document.getElementById('customFolderInput');
const fileNameInput = document.getElementById('fileNameInput');

const statusMsg = document.getElementById('statusMsg');
const processBtn = document.getElementById('processBtn');
const downloadBtn = document.getElementById('downloadBtn');

const origRes = document.getElementById('origRes');
const newRes = document.getElementById('newRes');
const origSize = document.getElementById('origSize');
const newSize = document.getElementById('newSize');

let originalImage = null;
let outputBlob = null;

// Ingat pilihan lokasi simpan terakhir
if (localStorage.getItem('save_location')) {
  saveLocationSelect.value = localStorage.getItem('save_location');
  customFolderGroup.style.display = saveLocationSelect.value === 'custom' ? 'flex' : 'none';
}
if (localStorage.getItem('custom_folder')) {
  customFolderInput.value = localStorage.getItem('custom_folder');
}

saveLocationSelect.addEventListener('change', () => {
  const val = saveLocationSelect.value;
  localStorage.setItem('save_location', val);
  customFolderGroup.style.display = val === 'custom' ? 'flex' : 'none';
});

customFolderInput.addEventListener('change', () => {
  localStorage.setItem('custom_folder', customFolderInput.value.trim());
});

uploadBox.addEventListener('click', () => imageInput.click());

qualityRange.addEventListener('input', () => {
  qualityVal.textContent = qualityRange.value;
});

sharpenRange.addEventListener('input', () => {
  sharpenVal.textContent = sharpenRange.value;
});

function setStatus(text, isError = false, isSuccess = false) {
  statusMsg.style.display = 'block';
  statusMsg.style.color = isError ? '#f87171' : isSuccess ? '#34d399' : '#94a3b8';
  statusMsg.textContent = text;
}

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
      statusMsg.style.display = 'none';
      document.getElementById('fileInfo').textContent = file.name;
      renderImageToCanvas(img, img.width, img.height);
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
});

function renderImageToCanvas(img, w, h) {
  canvas.width = w;
  canvas.height = h;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
}

// Algoritma Sharpen (Unsharp Mask via Convolution Matrix)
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
  downloadBtn.style.display = 'none';
  setStatus('Sedang memproses gambar secara offline di perangkat...');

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

    renderImageToCanvas(originalImage, targetW, targetH);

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
        setStatus('Selesai! Klik "Simpan ke Lokasi Terpilih" untuk menyimpan.', false, true);
      },
      format,
      quality
    );
  }, 100);
});

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64Data = reader.result.split(',')[1];
      resolve(base64Data);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function getSafeFileName() {
  const ext = formatSelect.value.split('/')[1];
  const custom = fileNameInput.value.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  if (custom) {
    return `${custom}.${ext}`;
  }
  return `HD_${resolutionSelect.value}p_${Date.now()}.${ext}`;
}

downloadBtn.addEventListener('click', async () => {
  if (!outputBlob) return;

  const fileName = getSafeFileName();
  const selectedLoc = saveLocationSelect.value;
  let folderPath = selectedLoc;

  if (selectedLoc === 'custom') {
    const cleanCustom = customFolderInput.value.trim().replace(/^\/+|\/+$/g, '') || 'HD-Upscaler-Custom';
    folderPath = `Documents/${cleanCustom}`;
  }

  // Simpan native ke penyimpanan perangkat menggunakan Capacitor Filesystem (jika jalan di APK)
  if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
    try {
      const { Filesystem } = window.Capacitor.Plugins;

      // Cek dan minta izin akses penyimpanan jika belum diberikan
      if (Filesystem.checkPermissions && Filesystem.requestPermissions) {
        const permStatus = await Filesystem.checkPermissions();
        if (permStatus.publicStorage !== 'granted') {
          await Filesystem.requestPermissions();
        }
      }

      const base64Data = await blobToBase64(outputBlob);

      // Pastikan folder tersedia dan tulis file ke ExternalStorage (memori internal HP)
      await Filesystem.writeFile({
        path: `${folderPath}/${fileName}`,
        data: base64Data,
        directory: 'EXTERNAL_STORAGE',
        recursive: true
      });

      setStatus(`Berhasil disimpan ke:\nInternal Storage/${folderPath}/${fileName}`, false, true);
      return;
    } catch (err) {
      // Fallback jika izin ExternalStorage terbatas di Android 13+
      try {
        const { Filesystem } = window.Capacitor.Plugins;
        const base64Data = await blobToBase64(outputBlob);
        await Filesystem.writeFile({
          path: `HD-Upscaler/${fileName}`,
          data: base64Data,
          directory: 'DOCUMENTS',
          recursive: true
        });
        setStatus(`Berhasil disimpan ke:\nDocuments/HD-Upscaler/${fileName}`, false, true);
        return;
      } catch (fallbackErr) {
        setStatus(`Gagal akses folder native (${fallbackErr.message}), memakai unduhan browser...`, true);
      }
    }
  }

  // Fallback standar (untuk browser / WebView)
  const url = URL.createObjectURL(outputBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  setStatus(`File "${fileName}" diunduh ke folder Download perangkat.`, false, true);
});
