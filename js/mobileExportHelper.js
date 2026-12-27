/**
 * DeepPredictBet — Cross-Platform Mobile & Desktop Graphic Export Engine
 *
 * Engineered for reliable, high-resolution PNG and self-contained SVG exports across:
 *   - Desktop Chrome & Desktop Edge (instant Blob <a download>)
 *   - iPadOS Safari (including iPadOS 13+ desktop-class UA detection!)
 *   - iPhone iOS Safari (WebKit safe base64 SVG decoding, Canvas memory guard, native Share Sheet & Save Sheet)
 *   - Android Chrome & modern mobile browsers (Blob download + native Share Sheet)
 *
 * Key Reliability Guarantees:
 *   1. Uses binary Blob + Object URL (NEVER passes massive base64 PNG strings to <a download>).
 *   2. Encodes SVG as UTF-8 base64 data URI before Canvas rasterization so WebKit/Safari
 *      reliably paints embedded base64 club logos (<image href="data:image/...">).
 *   3. Enforces WebKit Canvas area guard (<= 16,000,000 px) & frees GPU memory immediately.
 *   4. Prevents repeated/concurrent clicks via an active export lock with visible status feedback.
 *   5. Defers Object URL revocation safely (>= 60s or on modal close) so mobile browsers never
 *      cancel in-progress downloads.
 *   6. Provides a native-gesture Mobile Save / Share Sheet fallback when iPadOS/iOS Safari
 *      restricts programmatic downloads after async work.
 */

(function (root) {
  'use strict';

  const MAX_WEBKIT_CANVAS_AREA = 15500000; // Safe margin below WebKit/iOS 16.7M px canvas cap
  const SAFE_REVOKE_DELAY_MS = 60000;      // 60s safe revocation window for mobile download managers
  let exportInFlight = false;
  let activeModalBlobUrl = null;

  function detectDeviceExportProfile() {
    if (typeof navigator === 'undefined') {
      return { isIOS: false, isIPad: false, isSafari: false, isAndroid: false, isMobile: false, canNativeShareFiles: false };
    }
    const ua = String(navigator.userAgent || '');
    const platform = String(navigator.platform || '');
    const maxTouch = Number(navigator.maxTouchPoints || 0);

    const isIPad = /iPad/i.test(ua) || (platform === 'MacIntel' && maxTouch > 1) || (/Macintosh/i.test(ua) && maxTouch > 1);
    const isIPhone = /iPhone|iPod/i.test(ua);
    const isIOS = isIPad || isIPhone;
    const isAndroid = /Android/i.test(ua);
    const isSafari = /Safari/i.test(ua) && !/Chrome|CriOS|FxiOS|Edg|EdgiOS|OPR|Android/i.test(ua);
    const isMobile = isIOS || isAndroid || /Mobile|Tablet/i.test(ua);
    const canNativeShareFiles = typeof navigator.share === 'function' && typeof navigator.canShare === 'function';

    return { isIOS, isIPad, isIPhone, isSafari, isAndroid, isMobile, canNativeShareFiles };
  }

  function isExportBusy() {
    return exportInFlight;
  }

  function encodeUtf8ToBase64(str) {
    const clean = String(str || '');
    if (typeof TextEncoder !== 'undefined' && typeof btoa === 'function') {
      const bytes = new TextEncoder().encode(clean);
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      }
      return btoa(binary);
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(clean, 'utf8').toString('base64');
    }
    return btoa(unescape(encodeURIComponent(clean)));
  }

  function dataUrlToBlob(dataUrl, fallbackMime = 'image/png') {
    const str = String(dataUrl || '');
    const commaIdx = str.indexOf(',');
    if (commaIdx === -1) return new Blob([], { type: fallbackMime });
    const header = str.slice(0, commaIdx);
    const data = str.slice(commaIdx + 1);
    const mimeMatch = header.match(/data:([^;]+)/i);
    const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
    const isB64 = /;base64/i.test(header);
    if (!isB64) {
      return new Blob([decodeURIComponent(data)], { type: mime });
    }
    const binary = atob(data);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      if (typeof FileReader === 'undefined') {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => reject(new Error('Failed to read exported image blob'));
      reader.readAsDataURL(blob);
    });
  }

  /**
   * Normalizes SVG markup for strict standalone SVG compatibility & WebKit canvas decoding.
   */
  function normalizeValidSvgDocument(svgString, width, height) {
    let svg = String(svgString || '').trim();
    if (!svg.startsWith('<svg')) {
      throw new Error('Invalid SVG payload generated.');
    }
    if (!/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/i.test(svg)) {
      svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    if (!/xmlns:xlink=/i.test(svg)) {
      svg = svg.replace('<svg', '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
    }
    // Ensure explicit numeric width/height attributes for Safari/Illustrator/Preview compatibility
    const w = Math.round(Number(width) || 1080);
    const h = Math.round(Number(height) || 1350);
    if (!/\bwidth="/i.test(svg.slice(0, 300))) {
      svg = svg.replace('<svg', `<svg width="${w}" height="${h}"`);
    }
    return `<?xml version="1.0" encoding="UTF-8"?>\n${svg}`;
  }

  /**
   * Creates a valid standalone SVG Blob (verifies XML header & namespaces).
   */
  function createSvgBlob(svgString, width, height) {
    const validSvg = normalizeValidSvgDocument(svgString, width, height);
    return new Blob([validSvg], { type: 'image/svg+xml;charset=utf-8' });
  }

  /**
   * Safari/iPadOS/Android/Desktop-safe SVG -> PNG Blob rasterizer.
   * Uses base64 data URI (NOT blob URL) for Image.src so WebKit reliably paints embedded club logos.
   */
  async function svgToPngBlob(svgString, width, height, { bgColor = '#040915' } = {}) {
    if (typeof document === 'undefined' || typeof Image === 'undefined') {
      throw new Error('PNG rasterization requires a browser environment.');
    }

    const rawW = Math.max(100, Math.round(Number(width) || 1080));
    const rawH = Math.max(100, Math.round(Number(height) || 1350));

    // WebKit/iOS Canvas area safety guard (prevents silent blank canvas / Safari tab crash on ultra-tall slates)
    const profile = detectDeviceExportProfile();
    const maxArea = profile.isIOS ? MAX_WEBKIT_CANVAS_AREA : 32000000;
    let targetW = rawW;
    let targetH = rawH;
    if (targetW * targetH > maxArea) {
      const scale = Math.sqrt(maxArea / (targetW * targetH));
      targetW = Math.max(320, Math.floor(targetW * scale));
      targetH = Math.max(320, Math.floor(targetH * scale));
    }

    const svgDoc = normalizeValidSvgDocument(svgString, rawW, rawH);
    const svgBase64Url = `data:image/svg+xml;base64,${encodeUtf8ToBase64(svgDoc)}`;

    const img = new Image();
    img.decoding = 'async';
    img.crossOrigin = 'anonymous';

    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Image decoding timed out while building PNG.')), 15000);
      img.onload = () => { clearTimeout(timer); resolve(); };
      img.onerror = () => { clearTimeout(timer); reject(new Error('Browser could not decode the graphic SVG for PNG export.')); };
      img.src = svgBase64Url;
    });

    if (typeof img.decode === 'function') {
      try { await img.decode(); } catch (e) {}
    }

    // WebKit paint-settle tick so embedded data-URI club logos flush completely into GPU texture
    if (profile.isIOS || profile.isSafari) {
      await new Promise(r => setTimeout(r, 60));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to initialize 2D canvas context.');

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    try {
      const blob = await new Promise((resolve, reject) => {
        if (typeof canvas.toBlob === 'function') {
          canvas.toBlob((b) => {
            if (b && b.size > 0) resolve(b);
            else {
              try { resolve(dataUrlToBlob(canvas.toDataURL('image/png'), 'image/png')); }
              catch (err) { reject(err); }
            }
          }, 'image/png');
        } else {
          try { resolve(dataUrlToBlob(canvas.toDataURL('image/png'), 'image/png')); }
          catch (err) { reject(err); }
        }
      });

      if (!blob || blob.size === 0) {
        throw new Error('Generated PNG file was empty.');
      }

      return { blob, width: targetW, height: targetH, requestedWidth: rawW, requestedHeight: rawH };
    } finally {
      // Release canvas backing memory immediately to protect iPad/iPhone Safari RAM
      try { canvas.width = 0; canvas.height = 0; } catch (e) {}
    }
  }

  /**
   * Renders a clean, mobile-friendly Save / Share Sheet Modal when on iPadOS/iOS Safari
   * or mobile browsers so users ALWAYS have a fresh user-gesture Share Sheet, Open-in-New-Tab
   * (long-press Save to Photos), and Direct File Download option!
   */
  function openMobileExportSheet({ blob, blobUrl, filename, format, width, height, title }) {
    if (typeof document === 'undefined' || !document.body) return;
    closeMobileExportSheet();
    activeModalBlobUrl = blobUrl;

    const sizeKb = Math.max(1, Math.round((blob.size || 0) / 1024));
    const profile = detectDeviceExportProfile();
    const fileObj = (typeof File !== 'undefined')
      ? new File([blob], filename, { type: blob.type || (format === 'PNG' ? 'image/png' : 'image/svg+xml') })
      : null;
    const supportsShareFile = Boolean(
      fileObj &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      (() => { try { return navigator.canShare({ files: [fileObj] }); } catch (e) { return false; } })()
    );

    const backdrop = document.createElement('div');
    backdrop.id = 'dp-mobile-export-sheet';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.style.cssText = 'position:fixed;inset:0;z-index:9999999;background:rgba(3,7,18,0.88);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box;';
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeMobileExportSheet(); });

    const card = document.createElement('div');
    card.style.cssText = 'width:100%;max-width:520px;max-height:92vh;display:flex;flex-direction:column;background:#0b1326;border:1px solid rgba(56,189,248,0.42);border-radius:18px;box-shadow:0 28px 70px rgba(0,0,0,0.85);overflow:hidden;color:#f8fafc;font-family:Inter,system-ui,-apple-system,sans-serif;';

    card.innerHTML = `
      <div style="padding:14px 16px;background:rgba(15,23,42,0.95);border-bottom:1px solid rgba(148,163,184,0.18);display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <div>
          <div style="font-size:0.7rem;font-weight:900;color:#34d399;text-transform:uppercase;letter-spacing:0.8px;">✓ ${format} Export Ready</div>
          <div style="font-size:0.95rem;font-weight:900;color:#ffffff;margin-top:2px;">${String(title || 'Save or Share Graphic').replace(/</g, '&lt;')}</div>
          <div style="font-size:0.72rem;color:#94a3b8;margin-top:2px;">${width}×${height} px · ${sizeKb} KB · ${filename.replace(/</g, '&lt;')}</div>
        </div>
        <button type="button" id="dp-exp-close-btn" aria-label="Close export dialog" style="background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.16);color:#e2e8f0;width:34px;height:34px;border-radius:50%;font-size:1rem;cursor:pointer;flex-shrink:0;">✕</button>
      </div>

      <div style="padding:12px 16px;overflow-y:auto;flex:1;background:#040812;display:flex;justify-content:center;align-items:flex-start;">
        <img src="${blobUrl}" alt="${filename.replace(/"/g, '&quot;')}" style="max-width:100%;height:auto;border-radius:10px;border:1px solid rgba(148,163,184,0.22);display:block;-webkit-touch-callout:default;" />
      </div>

      <div style="padding:14px 16px;background:rgba(15,23,42,0.96);border-top:1px solid rgba(148,163,184,0.18);display:flex;flex-direction:column;gap:8px;">
        <div id="dp-exp-sheet-status" style="font-size:0.74rem;color:#93c5fd;text-align:center;line-height:1.4;">
          ${profile.isIOS
            ? 'On iPad & iPhone: tap <strong>Share / Save to Photos</strong> below, or press &amp; hold the image above to save directly.'
            : 'Tap <strong>Download File</strong> or <strong>Share</strong> below to save this graphic.'}
        </div>
        <div style="display:grid;grid-template-columns:${supportsShareFile ? '1fr 1fr' : '1fr 1fr'};gap:8px;">
          ${supportsShareFile ? `
            <button type="button" id="dp-exp-share-btn" style="grid-column:1 / -1;padding:12px 14px;border-radius:10px;border:none;background:linear-gradient(135deg,#16a34a,#2563eb);color:#ffffff;font-size:0.86rem;font-weight:900;cursor:pointer;">
              📤 Share / Save to Photos &amp; Files
            </button>
          ` : ''}
          <a id="dp-exp-download-link" href="${blobUrl}" download="${filename.replace(/"/g, '&quot;')}" style="display:flex;align-items:center;justify-content:center;gap:6px;padding:11px 12px;border-radius:10px;background:rgba(37,99,235,0.26);border:1px solid rgba(56,189,248,0.5);color:#ffffff;font-size:0.82rem;font-weight:800;text-decoration:none;text-align:center;">
            ⬇ Download ${format}
          </a>
          <button type="button" id="dp-exp-newtab-btn" style="padding:11px 12px;border-radius:10px;background:rgba(255,255,255,0.07);border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;font-size:0.82rem;font-weight:800;cursor:pointer;">
            🔗 Open Full View
          </button>
        </div>
      </div>
    `;

    backdrop.appendChild(card);
    document.body.appendChild(backdrop);

    const statusEl = card.querySelector('#dp-exp-sheet-status');
    const closeBtn = card.querySelector('#dp-exp-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeMobileExportSheet);

    const shareBtn = card.querySelector('#dp-exp-share-btn');
    if (shareBtn && supportsShareFile) {
      shareBtn.addEventListener('click', async () => {
        try {
          await navigator.share({
            files: [fileObj],
            title: title || 'DeepPredictBet Standings Graphic'
          });
          if (statusEl) statusEl.innerHTML = '<span style="color:#34d399;font-weight:800;">✓ Shared / saved successfully!</span>';
        } catch (err) {
          if (err && err.name === 'AbortError') return;
          if (statusEl) statusEl.innerHTML = '<span style="color:#fde68a;">Share cancelled or unavailable — tap <strong>Download</strong> or <strong>Open Full View</strong>.</span>';
        }
      });
    }

    const newTabBtn = card.querySelector('#dp-exp-newtab-btn');
    if (newTabBtn) {
      newTabBtn.addEventListener('click', () => {
        const win = window.open(blobUrl, '_blank', 'noopener');
        if (!win && statusEl) {
          statusEl.innerHTML = '<span style="color:#fde68a;">Popup blocked — press and hold the image preview above to save directly.</span>';
        }
      });
    }
  }

  function closeMobileExportSheet() {
    if (typeof document !== 'undefined') {
      const existing = document.getElementById('dp-mobile-export-sheet');
      if (existing) existing.remove();
    }
    if (activeModalBlobUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      const toRevoke = activeModalBlobUrl;
      activeModalBlobUrl = null;
      setTimeout(() => { try { URL.revokeObjectURL(toRevoke); } catch (e) {} }, 5000);
    }
  }

  /**
   * Master Export Delivery Pipeline:
   *  - Guards against concurrent clicks.
   *  - Desktop browsers: triggers instant binary Blob <a download> with safe 60s URL cleanup.
   *  - iPadOS / iPhone Safari: triggers Mobile Save & Share Sheet (native share + open in tab + download).
   *  - Android Chrome: triggers Blob <a download> AND offers Mobile Save & Share Sheet when requested.
   */
  async function exportGraphicBlob({ blob, filename, format = 'PNG', width = 1080, height = 1350, title = 'DeepPredictBet Graphic', forceMobileSheet = false } = {}) {
    if (!blob || !(blob.size > 0)) {
      throw new Error(`Cannot export empty ${format} file.`);
    }
    if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return { delivered: false, method: 'non-browser', filename, size: blob.size };
    }

    const profile = detectDeviceExportProfile();
    const blobUrl = URL.createObjectURL(blob);

    // iPadOS Safari & iPhone Safari (or explicit mobile share mode):
    // Opening our dedicated Mobile Save & Share Sheet guarantees a fresh user-gesture tap for
    // navigator.share({ files }) + Save to Photos + Open in New Tab + Download, eliminating
    // Safari's silent async <a download> drop!
    if (forceMobileSheet || profile.isIOS) {
      openMobileExportSheet({ blob, blobUrl, filename, format, width, height, title });
      return { delivered: true, method: 'mobile_export_sheet', filename, size: blob.size, width, height, profile };
    }

    // Android Chrome & Desktop Chrome / Edge / Firefox:
    // Use real binary Blob Object URL with <a download> + 60s safe deferred revocation!
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    // On Android Chrome, also offer the mobile Save/Share sheet if the user is on a touch device
    // so they can immediately share to WhatsApp/Telegram/Instagram or re-save if needed.
    if (profile.isAndroid) {
      openMobileExportSheet({ blob, blobUrl, filename, format, width, height, title });
      return { delivered: true, method: 'android_download_and_sheet', filename, size: blob.size, width, height, profile };
    }

    setTimeout(() => {
      try { URL.revokeObjectURL(blobUrl); } catch (e) {}
    }, SAFE_REVOKE_DELAY_MS);

    return { delivered: true, method: 'desktop_blob_download', filename, size: blob.size, width, height, profile };
  }

  /**
   * High-level convenience wrapper with concurrency lock & status callbacks.
   */
  async function runLockedExport(format, generatorFn, { filename, width, height, title, onStatus, forceMobileSheet = false } = {}) {
    if (exportInFlight) {
      if (typeof onStatus === 'function') onStatus('Export already in progress — please wait…', 'info');
      return { skipped: true, reason: 'export_in_progress' };
    }
    exportInFlight = true;
    try {
      if (typeof onStatus === 'function') onStatus(`⏳ Preparing high-resolution ${format}…`, 'info');
      const result = await generatorFn();
      const blob = result.blob || result;
      const finalW = result.width || width || 1080;
      const finalH = result.height || height || 1350;
      const delivery = await exportGraphicBlob({
        blob,
        filename,
        format,
        width: finalW,
        height: finalH,
        title,
        forceMobileSheet
      });
      const sizeKb = Math.max(1, Math.round(blob.size / 1024));
      if (typeof onStatus === 'function') {
        const msg = delivery.method === 'mobile_export_sheet'
          ? `✅ ${format} ready (${finalW}×${finalH}, ${sizeKb} KB) — use Share / Save in the preview sheet.`
          : `✅ Downloaded ${format} (${finalW}×${finalH}, ${sizeKb} KB).`;
        onStatus(msg, 'success');
      }
      return { ok: true, ...delivery, blob };
    } catch (err) {
      const msg = err && err.message ? err.message : `Failed to export ${format}.`;
      if (typeof onStatus === 'function') onStatus(`❌ Export failed: ${msg}`, 'error');
      throw err;
    } finally {
      exportInFlight = false;
    }
  }

  const api = {
    MAX_WEBKIT_CANVAS_AREA,
    SAFE_REVOKE_DELAY_MS,
    detectDeviceExportProfile,
    isExportBusy,
    encodeUtf8ToBase64,
    dataUrlToBlob,
    blobToDataUrl,
    normalizeValidSvgDocument,
    createSvgBlob,
    svgToPngBlob,
    exportGraphicBlob,
    openMobileExportSheet,
    closeMobileExportSheet,
    runLockedExport
  };

  root.DeepPredictMobileExport = api;
  if (typeof globalThis !== 'undefined') globalThis.DeepPredictMobileExport = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
