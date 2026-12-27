(function () {
  if (window.__ytmAudioTap) return;

  // ============================================================================
  // YouTube Music for Mac — Gerçek Zamanlı Pasif MSE Ses Analiz Motoru
  // <video> ses yönlendirmesine (createMediaElementSource) dokunmaz; sessizlik
  // veya TCC izin penceresi oluşturmadan doğrudan MSE ses paketlerini (WebM/Opus
  // ve fMP4/AAC) OfflineAudioContext ile stereo PCM'e çözer, 1024-nokta Hann FFT
  // (18 logaritmik bant) ve bağımsız Sol/Sağ RMS + Peak dB VU verisi üretir.
  // ============================================================================

  const FFT_SIZE = 1024;
  const HALF_FFT = FFT_SIZE >> 1;
  const MAX_CHUNKS = 64; // ~4-5 dakikalık tam 48kHz stereo ses penceresi

  let nextMsId = 1;
  let activeMsId = 0;
  const msToId = new WeakMap();
  const blobUrlToMsId = new Map();
  const sbStates = new WeakMap();

  // Çözülmüş stereo PCM segmentleri: { msId, start, end, sr, left: Int16Array, right: Int16Array }
  let chunks = [];
  let decodeChain = Promise.resolve();
  let offlineCtx = null;

  const stats = {
    mimeType: '',
    hasInit: false,
    appendedChunks: 0,
    decodedCount: 0,
    decodeErrors: 0,
    lastError: '',
    lastRmsL: 0,
    lastRmsR: 0
  };

  function getOfflineCtx() {
    if (!offlineCtx) {
      const Ctor = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (Ctor) offlineCtx = new Ctor(2, 1, 48000);
    }
    return offlineCtx;
  }

  function toUint8Copy(data) {
    if (!data) return null;
    if (data instanceof ArrayBuffer) return new Uint8Array(data.slice(0));
    if (ArrayBuffer.isView(data)) {
      return new Uint8Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
    }
    return null;
  }

  function concatBytes(...arrays) {
    let total = 0;
    for (const a of arrays) total += a.length;
    const out = new Uint8Array(total);
    let off = 0;
    for (const a of arrays) {
      out.set(a, off);
      off += a.length;
    }
    return out;
  }

  // ---------- EBML / WebM (Opus) Akış Ayrıştırıcısı ----------
  function readEbmlId(u8, pos) {
    if (pos >= u8.length) return null;
    const b0 = u8[pos];
    let len = 0;
    if (b0 & 0x80) len = 1;
    else if (b0 & 0x40) len = 2;
    else if (b0 & 0x20) len = 3;
    else if (b0 & 0x10) len = 4;
    else return null;
    if (pos + len > u8.length) return null;
    let id = 0;
    for (let i = 0; i < len; i++) id = id * 256 + u8[pos + i];
    return { id, len };
  }

  function readEbmlSize(u8, pos) {
    if (pos >= u8.length) return null;
    const b0 = u8[pos];
    let len = 0;
    let mask = 0x80;
    for (let i = 1; i <= 8; i++) {
      if (b0 & mask) { len = i; break; }
      mask >>= 1;
    }
    if (!len || pos + len > u8.length) return null;
    let val = b0 & (mask - 1);
    let allOnes = (val === (mask - 1));
    for (let i = 1; i < len; i++) {
      const b = u8[pos + i];
      if (b !== 0xff) allOnes = false;
      val = val * 256 + b;
    }
    return { size: allOnes ? -1 : val, len };
  }

  function parseWebmTimecodeScale(infoPayload) {
    let p = 0;
    while (p < infoPayload.length) {
      const idObj = readEbmlId(infoPayload, p);
      if (!idObj) break;
      const szObj = readEbmlSize(infoPayload, p + idObj.len);
      if (!szObj || szObj.size < 0) break;
      const dataStart = p + idObj.len + szObj.len;
      if (dataStart + szObj.size > infoPayload.length) break;
      if (idObj.id === 0x2ad7b1 && szObj.size >= 1 && szObj.size <= 8) {
        let v = 0;
        for (let i = 0; i < szObj.size; i++) v = v * 256 + infoPayload[dataStart + i];
        if (v > 0) return v;
      }
      p = dataStart + szObj.size;
    }
    return 1000000; // Varsayılan 1ms (1,000,000 ns)
  }

  function extractAndZeroWebmClusterTimecode(clusterBytes) {
    const copy = new Uint8Array(clusterBytes);
    const idObj = readEbmlId(copy, 0);
    if (!idObj || idObj.id !== 0x1f43b675) return { bytes: copy, timecode: 0 };
    const szObj = readEbmlSize(copy, idObj.len);
    if (!szObj) return { bytes: copy, timecode: 0 };
    let p = idObj.len + szObj.len;
    let timecode = 0;
    const scanLim = Math.min(copy.length, p + 64);
    while (p < scanLim) {
      const cid = readEbmlId(copy, p);
      if (!cid) break;
      const csz = readEbmlSize(copy, p + cid.len);
      if (!csz || csz.size < 0) break;
      const dStart = p + cid.len + csz.len;
      if (dStart + csz.size > copy.length) break;
      if (cid.id === 0xe7 && csz.size >= 1 && csz.size <= 8) {
        for (let i = 0; i < csz.size; i++) {
          timecode = timecode * 256 + copy[dStart + i];
          copy[dStart + i] = 0;
        }
        break;
      }
      p = dStart + csz.size;
    }
    return { bytes: copy, timecode };
  }

  function processWebmBuffer(st) {
    const KNOWN_IDS = new Set([
      0x1a45dfa3, // EBML
      0x18538067, // Segment
      0x114d9b74, // SeekHead
      0x1549a966, // Info
      0x1654ae6b, // Tracks
      0x1c53bb6b, // Cues
      0x1f43b675, // Cluster
      0x1254c367, // Tags
      0xec,       // Void
      0xbf        // CRC-32
    ]);

    let u8 = st.buf;
    let pos = 0;

    while (pos + 4 <= u8.length) {
      const idObj = readEbmlId(u8, pos);
      if (!idObj || !KNOWN_IDS.has(idObj.id)) {
        // Akış ortasından yakalandıysa bir sonraki EBML veya Cluster başlığına hizala
        let sync = -1;
        for (let i = pos + 1; i + 4 <= u8.length; i++) {
          if ((u8[i] === 0x1f && u8[i + 1] === 0x43 && u8[i + 2] === 0xb6 && u8[i + 3] === 0x75) ||
              (u8[i] === 0x1a && u8[i + 1] === 0x45 && u8[i + 2] === 0xdf && u8[i + 3] === 0xa3)) {
            sync = i;
            break;
          }
        }
        if (sync < 0) {
          pos = Math.max(pos, u8.length - 4);
          break;
        }
        pos = sync;
        continue;
      }

      const szObj = readEbmlSize(u8, pos + idObj.len);
      if (!szObj) break; // Boyut baytları henüz tam gelmedi
      const hdrLen = idObj.len + szObj.len;

      // Segment kapsayıcısının kendisi tüm dosyayı sarar; sadece başlığını geçip iç elemanlara gir
      if (idObj.id === 0x18538067) {
        pos += hdrLen;
        continue;
      }

      if (szObj.size < 0) {
        pos += hdrLen;
        continue;
      }

      const totalLen = hdrLen + szObj.size;
      if (pos + totalLen > u8.length) break; // Paket henüz ağdan tam gelmedi, sonraki appendBuffer'ı bekle

      const elemBytes = u8.subarray(pos, pos + totalLen);
      const payload = u8.subarray(pos + hdrLen, pos + totalLen);

      if (idObj.id === 0x1a45dfa3) {
        st.webmEbml = new Uint8Array(elemBytes);
      } else if (idObj.id === 0x1549a966) {
        st.webmInfo = new Uint8Array(elemBytes);
        st.webmTimecodeScale = parseWebmTimecodeScale(payload);
      } else if (idObj.id === 0x1654ae6b) {
        st.webmTracks = new Uint8Array(elemBytes);
        if (st.webmEbml && st.webmInfo && st.webmTracks) {
          // Bilinmeyen uzunluklu (streaming) temiz Segment başlığı ile evrensel WebM init oluştur
          const segHdr = new Uint8Array([0x18, 0x53, 0x80, 0x67, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]);
          st.initSegment = concatBytes(st.webmEbml, segHdr, st.webmInfo, st.webmTracks);
          stats.hasInit = true;
        }
      } else if (idObj.id === 0x1f43b675) {
        if (st.initSegment) {
          const { bytes: zeroedCluster, timecode } = extractAndZeroWebmClusterTimecode(elemBytes);
          const scale = st.webmTimecodeScale || 1000000;
          const startSec = (timecode * scale) / 1e9 + st.lastTimestampOffset;
          const combined = concatBytes(st.initSegment, zeroedCluster);
          enqueueDecode(st.msId, startSec, combined.buffer);
        }
      }

      pos += totalLen;
    }

    if (pos > 0) {
      st.buf = u8.slice(pos);
    }
    if (st.buf.length > 4 * 1024 * 1024) {
      st.buf = new Uint8Array(0);
    }
  }

  // ---------- ISO BMFF / fMP4 (AAC) Akış Ayrıştırıcısı ----------
  function readFourCC(u8, pos) {
    return String.fromCharCode(u8[pos], u8[pos + 1], u8[pos + 2], u8[pos + 3]);
  }

  function readMp4BoxHeader(u8, pos) {
    if (pos + 8 > u8.length) return null;
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let size = dv.getUint32(pos, false);
    const type = readFourCC(u8, pos + 4);
    let hdrLen = 8;
    if (size === 1) {
      if (pos + 16 > u8.length) return null;
      const hi = dv.getUint32(pos + 8, false);
      const lo = dv.getUint32(pos + 12, false);
      size = hi * 4294967296 + lo;
      hdrLen = 16;
    } else if (size === 0) {
      return null;
    }
    if (size < hdrLen) return null;
    return { size, type, hdrLen };
  }

  function parseMp4Timescale(moovBytes) {
    const dv = new DataView(moovBytes.buffer, moovBytes.byteOffset, moovBytes.byteLength);
    for (let i = 0; i + 24 <= moovBytes.length; i++) {
      if (moovBytes[i + 4] === 0x6d && moovBytes[i + 5] === 0x64 &&
          moovBytes[i + 6] === 0x68 && moovBytes[i + 7] === 0x64) { // 'mdhd'
        const boxSz = dv.getUint32(i, false);
        const ver = moovBytes[i + 8];
        if (ver === 0 && boxSz >= 24 && i + 24 <= moovBytes.length) {
          const ts = dv.getUint32(i + 20, false);
          if (ts > 0) return ts;
        } else if (ver === 1 && boxSz >= 32 && i + 32 <= moovBytes.length) {
          const ts = dv.getUint32(i + 28, false);
          if (ts > 0) return ts;
        }
      }
    }
    return 44100;
  }

  function extractAndZeroMp4Tfdt(fragBytes) {
    const copy = new Uint8Array(fragBytes);
    const dv = new DataView(copy.buffer);
    let decodeTicks = 0;
    for (let i = 0; i + 16 <= copy.length; i++) {
      if (copy[i + 4] === 0x74 && copy[i + 5] === 0x66 &&
          copy[i + 6] === 0x64 && copy[i + 7] === 0x74) { // 'tfdt'
        const sz = dv.getUint32(i, false);
        const ver = copy[i + 8];
        if (ver === 1 && sz >= 20 && i + 20 <= copy.length) {
          const hi = dv.getUint32(i + 12, false);
          const lo = dv.getUint32(i + 16, false);
          decodeTicks = hi * 4294967296 + lo;
          for (let z = 12; z < 20; z++) copy[i + z] = 0;
          break;
        } else if (ver === 0 && sz >= 16 && i + 16 <= copy.length) {
          decodeTicks = dv.getUint32(i + 12, false);
          for (let z = 12; z < 16; z++) copy[i + z] = 0;
          break;
        }
      }
    }
    return { bytes: copy, decodeTicks };
  }

  function processMp4Buffer(st) {
    const VALID_BOXES = new Set([
      'ftyp', 'styp', 'moov', 'moof', 'mdat', 'sidx', 'emsg', 'prft', 'free', 'skip', 'uuid', 'meta', 'pdin'
    ]);
    let u8 = st.buf;
    let pos = 0;

    while (pos + 8 <= u8.length) {
      const hdr = readMp4BoxHeader(u8, pos);
      if (!hdr || !VALID_BOXES.has(hdr.type)) {
        // Kutu sınırını yeniden bul
        let sync = -1;
        for (let i = pos + 1; i + 8 <= u8.length; i++) {
          const c0 = u8[i + 4], c1 = u8[i + 5], c2 = u8[i + 6], c3 = u8[i + 7];
          if ((c0 === 0x6d && c1 === 0x6f && c2 === 0x6f && c3 === 0x66) || // moof
              (c0 === 0x66 && c1 === 0x74 && c2 === 0x79 && c3 === 0x70)) { // ftyp
            sync = i;
            break;
          }
        }
        if (sync < 0) {
          pos = Math.max(pos, u8.length - 8);
          break;
        }
        pos = sync;
        continue;
      }

      if (hdr.type === 'moof') {
        if (pos + hdr.size + 8 > u8.length) break; // mdat başlığını da bekle
        const nextHdr = readMp4BoxHeader(u8, pos + hdr.size);
        if (!nextHdr) break;
        if (nextHdr.type === 'mdat') {
          const fragTotal = hdr.size + nextHdr.size;
          if (pos + fragTotal > u8.length) break; // mdat gövdesi tamamlanana kadar bekle
          if (st.initSegment) {
            const rawFrag = u8.subarray(pos, pos + fragTotal);
            const { bytes: zeroedFrag, decodeTicks } = extractAndZeroMp4Tfdt(rawFrag);
            const ts = st.mp4Timescale || 44100;
            const startSec = (decodeTicks / ts) + st.lastTimestampOffset;
            const combined = concatBytes(st.initSegment, zeroedFrag);
            enqueueDecode(st.msId, startSec, combined.buffer);
          }
          pos += fragTotal;
          continue;
        }
      }

      if (pos + hdr.size > u8.length) break; // Kutu tamamlanana kadar bekle
      const boxBytes = u8.subarray(pos, pos + hdr.size);

      if (hdr.type === 'ftyp') {
        st.mp4Ftyp = new Uint8Array(boxBytes);
      } else if (hdr.type === 'moov') {
        st.mp4Moov = new Uint8Array(boxBytes);
        st.mp4Timescale = parseMp4Timescale(st.mp4Moov);
        st.initSegment = st.mp4Ftyp ? concatBytes(st.mp4Ftyp, st.mp4Moov) : st.mp4Moov;
        stats.hasInit = true;
      }

      pos += hdr.size;
    }

    if (pos > 0) {
      st.buf = u8.slice(pos);
    }
    if (st.buf.length > 4 * 1024 * 1024) {
      st.buf = new Uint8Array(0);
    }
  }

  // ---------- Asenkron OfflineAudioContext PCM Çözücü ----------
  function enqueueDecode(msId, startSec, arrayBuffer) {
    decodeChain = decodeChain.then(async () => {
      if (msId !== activeMsId) return;
      const ctx = getOfflineCtx();
      if (!ctx) return;
      try {
        const audioBuf = await ctx.decodeAudioData(arrayBuffer);
        if (msId !== activeMsId) return;
        const len = audioBuf.length;
        if (!len) return;
        const sr = audioBuf.sampleRate || 48000;
        const ch0 = audioBuf.getChannelData(0);
        const ch1 = audioBuf.numberOfChannels > 1 ? audioBuf.getChannelData(1) : ch0;

        const left = new Int16Array(len);
        const right = new Int16Array(len);
        for (let i = 0; i < len; i++) {
          const l = ch0[i];
          const r = ch1[i];
          left[i] = l >= 1 ? 32767 : (l <= -1 ? -32768 : (l * 32767) | 0);
          right[i] = r >= 1 ? 32767 : (r <= -1 ? -32768 : (r * 32767) | 0);
        }

        const endSec = startSec + audioBuf.duration;
        // Aynı MediaSource içinde çakışan eski aralığı temizle (şarkı değişimi / yeniden tamponlama)
        chunks = chunks.filter((c) => {
          if (c.msId !== msId) return c.msId === activeMsId;
          const overlap = Math.min(c.end, endSec) - Math.max(c.start, startSec);
          return overlap < 0.15;
        });

        chunks.push({ msId, start: startSec, end: endSec, sr, left, right });
        chunks.sort((a, b) => a.start - b.start);

        if (chunks.length > MAX_CHUNKS) {
          const v = document.querySelector('video');
          const cur = v ? (v.currentTime || 0) : 0;
          // Çalma konumuna en uzak segmentleri buda
          while (chunks.length > MAX_CHUNKS) {
            const dFirst = Math.abs(chunks[0].end - cur);
            const dLast = Math.abs(chunks[chunks.length - 1].start - cur);
            if (dFirst >= dLast) chunks.shift();
            else chunks.pop();
          }
        }
        stats.decodedCount++;
      } catch (err) {
        stats.decodeErrors++;
        stats.lastError = String(err?.message || err);
      }
    });
  }

  // ---------- MediaSource / ManagedMediaSource / SourceBuffer Kancaları ----------
  function hookMediaSourceClass(MSCtor) {
    if (!MSCtor || !MSCtor.prototype || MSCtor.prototype.__ytmTapped) return;
    Object.defineProperty(MSCtor.prototype, '__ytmTapped', { value: true, enumerable: false });

    const origAdd = MSCtor.prototype.addSourceBuffer;
    if (typeof origAdd !== 'function') return;

    MSCtor.prototype.addSourceBuffer = function (mimeType) {
      const sb = origAdd.apply(this, arguments);
      try {
        let msId = msToId.get(this);
        if (!msId) {
          msId = nextMsId++;
          msToId.set(this, msId);
        }
        const mime = String(mimeType || '');
        if (/^audio\//i.test(mime)) {
          activeMsId = msId;
          stats.mimeType = mime;
          sbStates.set(sb, {
            msId,
            mime,
            isWebm: /webm/i.test(mime),
            isMp4: /mp4/i.test(mime),
            buf: new Uint8Array(0),
            initSegment: null,
            lastTimestampOffset: 0
          });
          hookSourceBufferProto(Object.getPrototypeOf(sb));
        }
      } catch (e) {}
      return sb;
    };
  }

  function hookSourceBufferProto(proto) {
    if (!proto || proto.__ytmSbTapped) return;
    Object.defineProperty(proto, '__ytmSbTapped', { value: true, enumerable: false });

    const origAppend = proto.appendBuffer;
    if (typeof origAppend === 'function') {
      proto.appendBuffer = function (data) {
        const ret = origAppend.apply(this, arguments);
        try {
          const st = sbStates.get(this);
          if (st) {
            activeMsId = st.msId;
            st.lastTimestampOffset = Number(this.timestampOffset) || 0;
            const incoming = toUint8Copy(data);
            if (incoming && incoming.length) {
              stats.appendedChunks++;
              st.buf = st.buf.length ? concatBytes(st.buf, incoming) : incoming;
              if (st.isWebm) processWebmBuffer(st);
              else if (st.isMp4) processMp4Buffer(st);
            }
          }
        } catch (e) {}
        return ret;
      };
    }

    const origAbort = proto.abort;
    if (typeof origAbort === 'function') {
      proto.abort = function () {
        try {
          const st = sbStates.get(this);
          if (st) st.buf = new Uint8Array(0);
        } catch (e) {}
        return origAbort.apply(this, arguments);
      };
    }

    const origRemove = proto.remove;
    if (typeof origRemove === 'function') {
      proto.remove = function (start, end) {
        try {
          const st = sbStates.get(this);
          if (st && isFinite(start) && isFinite(end)) {
            chunks = chunks.filter((c) => c.msId !== st.msId || c.end <= start + 0.05 || c.start >= end - 0.05);
          }
        } catch (e) {}
        return origRemove.apply(this, arguments);
      };
    }
  }

  hookMediaSourceClass(window.MediaSource);
  hookMediaSourceClass(window.ManagedMediaSource);
  if (window.SourceBuffer) hookSourceBufferProto(window.SourceBuffer.prototype);
  if (window.ManagedSourceBuffer) hookSourceBufferProto(window.ManagedSourceBuffer.prototype);

  // URL.createObjectURL ile video.src -> MediaSource eşleşmesini kaydet
  if (window.URL && typeof URL.createObjectURL === 'function') {
    const origCreateURL = URL.createObjectURL;
    URL.createObjectURL = function (obj) {
      const url = origCreateURL.apply(this, arguments);
      try {
        if (obj && (
          (window.MediaSource && obj instanceof window.MediaSource) ||
          (window.ManagedMediaSource && obj instanceof window.ManagedMediaSource)
        )) {
          let id = msToId.get(obj);
          if (!id) {
            id = nextMsId++;
            msToId.set(obj, id);
          }
          blobUrlToMsId.set(url, id);
          while (blobUrlToMsId.size > 64) {
            const oldestKey = blobUrlToMsId.keys().next().value;
            if (oldestKey === undefined) break;
            blobUrlToMsId.delete(oldestKey);
          }
        }
      } catch (e) {}
      return url;
    };
  }

  // ---------- 1024-Nokta Hann Pencereli Radix-2 FFT & DSP ----------
  const hann = new Float32Array(FFT_SIZE);
  const bitRev = new Uint16Array(FFT_SIZE);
  const cosTbl = new Float32Array(HALF_FFT);
  const sinTbl = new Float32Array(HALF_FFT);
  const fftRe = new Float32Array(FFT_SIZE);
  const fftIm = new Float32Array(FFT_SIZE);

  (function initDspTables() {
    for (let i = 0; i < FFT_SIZE; i++) {
      hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1)));
      let x = i, y = 0;
      for (let b = 0; b < 10; b++) {
        y = (y << 1) | (x & 1);
        x >>= 1;
      }
      bitRev[i] = y;
    }
    for (let i = 0; i < HALF_FFT; i++) {
      const ang = (-2 * Math.PI * i) / FFT_SIZE;
      cosTbl[i] = Math.cos(ang);
      sinTbl[i] = Math.sin(ang);
    }
  })();

  function runFft1024() {
    for (let i = 0; i < FFT_SIZE; i++) {
      const j = bitRev[i];
      if (j > i) {
        const tr = fftRe[i]; fftRe[i] = fftRe[j]; fftRe[j] = tr;
        const ti = fftIm[i]; fftIm[i] = fftIm[j]; fftIm[j] = ti;
      }
    }
    for (let size = 2; size <= FFT_SIZE; size <<= 1) {
      const half = size >> 1;
      const step = FFT_SIZE / size;
      for (let i = 0; i < FFT_SIZE; i += size) {
        let k = 0;
        for (let j = i; j < i + half; j++) {
          const wr = cosTbl[k];
          const wi = sinTbl[k];
          k += step;
          const m = j + half;
          const tr = wr * fftRe[m] - wi * fftIm[m];
          const ti = wr * fftIm[m] + wi * fftRe[m];
          fftRe[m] = fftRe[j] - tr;
          fftIm[m] = fftIm[j] - ti;
          fftRe[j] += tr;
          fftIm[j] += ti;
        }
      }
    }
  }

  // 18 logaritmik müzik bandı kenar frekansları (42 Hz alt bas -> 17.5 kHz zil/hava)
  const BAND_EDGES_HZ = [
    42, 68, 105, 155, 225, 325, 465, 660, 930, 1300,
    1800, 2500, 3450, 4750, 6500, 8900, 12200, 15200, 18000
  ];

  // Şarkılar arası loudness farklarını yumuşakça dengeleyen yavaş referans kazanç
  let agcCeiling = 0.28;

  const SILENT_FRAME = {
    hasSignal: false,
    sampleRate: 48000,
    lDb: -48,
    rDb: -48,
    bands: new Float32Array(18),
    wave: new Float32Array(128)
  };

  function findChunkAt(msId, t) {
    // Önce aktif MediaSource içinde tam eşleşen segmenti ara
    for (let i = chunks.length - 1; i >= 0; i--) {
      const c = chunks[i];
      if (msId && c.msId !== msId) continue;
      if (t >= c.start - 0.04 && t <= c.end + 0.04) return c;
    }
    // Yedek: herhangi bir aktif segment
    for (let i = chunks.length - 1; i >= 0; i--) {
      const c = chunks[i];
      if (t >= c.start - 0.04 && t <= c.end + 0.04) return c;
    }
    return null;
  }

  function resolveVideoMsId(videoEl) {
    if (!videoEl) return activeMsId;
    if (videoEl.srcObject) {
      const id = msToId.get(videoEl.srcObject);
      if (id) return id;
    }
    if (videoEl.currentSrc && blobUrlToMsId.has(videoEl.currentSrc)) {
      return blobUrlToMsId.get(videoEl.currentSrc);
    }
    return activeMsId;
  }

  function sampleNow(videoEl, volumePct = 80, needFft = false) {
    const v = videoEl || document.querySelector('video');
    if (!v || v.paused || v.ended) {
      stats.lastRmsL = 0;
      stats.lastRmsR = 0;
      return SILENT_FRAME;
    }

    const effectiveVol = v.muted ? 0 : Math.max(0, Math.min(100, Number(volumePct ?? 80))) / 100;
    if (effectiveVol <= 0.001 || v.volume <= 0.001) {
      stats.lastRmsL = 0;
      stats.lastRmsR = 0;
      return SILENT_FRAME;
    }

    const t = v.currentTime || 0;
    const msId = resolveVideoMsId(v);
    const chunk = findChunkAt(msId, t);
    if (!chunk) {
      return SILENT_FRAME;
    }

    const sr = chunk.sr || 48000;
    const centerIdx = Math.floor((t - chunk.start) * sr);
    const totalLen = chunk.left.length;
    if (centerIdx < 0 || centerIdx >= totalLen) {
      return SILENT_FRAME;
    }

    // Kulaklıkta kısık seste de VU/spektrum canlı kalsın, ses açıldıkça +3dB kırmızı bölgeye vursun
    const volScale = 0.56 + 0.44 * Math.sqrt(effectiveVol * v.volume);

    // 1) Stereo Sol / Sağ RMS + True Peak (1536 örnek ≈ 32ms pencere)
    const winHalf = 768;
    const i0 = Math.max(0, centerIdx - winHalf);
    const i1 = Math.min(totalLen, centerIdx + winHalf);
    const count = Math.max(1, i1 - i0);

    let sumSqL = 0, sumSqR = 0;
    let peakL = 0, peakR = 0;
    const inv = 1 / 32768;

    for (let i = i0; i < i1; i++) {
      const sL = chunk.left[i] * inv;
      const sR = chunk.right[i] * inv;
      sumSqL += sL * sL;
      sumSqR += sR * sR;
      const aL = sL < 0 ? -sL : sL;
      const aR = sR < 0 ? -sR : sR;
      if (aL > peakL) peakL = aL;
      if (aR > peakR) peakR = aR;
    }

    const rmsL = Math.sqrt(sumSqL / count);
    const rmsR = Math.sqrt(sumSqR / count);
    stats.lastRmsL = rmsL;
    stats.lastRmsR = rmsR;

    // Yumuşak tavan takibi: yüksek girişlerde ibreyi sona dayamadan hızlı yakala, sessizlikte koru
    const instantEnergy = Math.max(rmsL, rmsR) * 0.68 + Math.max(peakL, peakR) * 0.32;
    if (instantEnergy > agcCeiling) {
      agcCeiling += (instantEnergy - agcCeiling) * 0.36;
    } else if (instantEnergy > 0.015) {
      agcCeiling += (instantEnergy - agcCeiling) * 0.008;
    }
    agcCeiling = Math.max(0.10, Math.min(0.68, agcCeiling));
    const normGain = (0.33 / agcCeiling) * volScale;

    const meterL = (rmsL * 0.65 + peakL * 0.35) * normGain;
    const meterR = (rmsR * 0.65 + peakR * 0.35) * normGain;

    // 0 VU referansı = 0.37: normal güçlü pasajlar -3..0 VU'da gezer, davul/bas vuruşları +1..+3 VU kırmızıya vurur
    const lDb = meterL < 0.0012 ? -48 : 20 * Math.log10(meterL / 0.37);
    const rDb = meterR < 0.0012 ? -48 : 20 * Math.log10(meterR / 0.37);

    const bands = new Float32Array(18);
    const wave = new Float32Array(128);

    if (needFft) {
      const fftStart = Math.max(0, Math.min(totalLen - FFT_SIZE, centerIdx - HALF_FFT));
      for (let i = 0; i < FFT_SIZE; i++) {
        const idx = fftStart + i;
        const mono = idx < totalLen ? ((chunk.left[idx] + chunk.right[idx]) * (0.5 * inv)) : 0;
        fftRe[i] = mono * hann[i];
        fftIm[i] = 0;
      }
      runFft1024();

      const hzPerBin = sr / FFT_SIZE;
      const fftScale = (2.6 / FFT_SIZE) * normGain;

      for (let b = 0; b < 18; b++) {
        let binLo = Math.max(1, Math.floor(BAND_EDGES_HZ[b] / hzPerBin));
        let binHi = Math.min(HALF_FFT - 1, Math.ceil(BAND_EDGES_HZ[b + 1] / hzPerBin));
        if (binHi < binLo) binHi = binLo;

        let energySum = 0;
        let maxMag = 0;
        const binCount = binHi - binLo + 1;
        for (let k = binLo; k <= binHi; k++) {
          const re = fftRe[k], im = fftIm[k];
          const mag = Math.sqrt(re * re + im * im) * fftScale;
          energySum += mag * mag;
          if (mag > maxMag) maxMag = mag;
        }
        const rmsMag = Math.sqrt(energySum / binCount);
        const blended = rmsMag * 0.55 + maxMag * 0.45;

        // Pembe gürültü (+3.8 dB/oktav) eğim telafisi: yumuşak caz/piyano kayıtlarında da üst harmonikler net görünür
        const tilt = 0.85 + Math.pow(b / 17, 1.12) * 4.6;
        const scaled = blended * tilt;
        // Logaritmik dB ölçeği (-46 dB .. 0 dB -> 0.0 .. 1.0)
        if (scaled > 0.00045) {
          const db = 20 * Math.log10(scaled / 0.24);
          bands[b] = Math.max(0, Math.min(1, (db + 46) / 48));
        } else {
          bands[b] = 0;
        }
      }

      // Osiloskop için yükselen sıfır-geçişe (rising zero-crossing) kilitlenmiş gerçek dalga formu
      let trig = Math.max(0, centerIdx - 256);
      const trigEnd = Math.min(totalLen - 260, trig + 256);
      for (let i = trig; i < trigEnd; i++) {
        const s0 = chunk.left[i] + chunk.right[i];
        const s1 = chunk.left[i + 1] + chunk.right[i + 1];
        if (s0 <= 0 && s1 > 0) {
          trig = i;
          break;
        }
      }
      const waveGain = Math.min(2.4, normGain * 1.45);
      for (let w = 0; w < 128; w++) {
        const idx = Math.min(totalLen - 1, trig + w * 2);
        const mono = idx >= 0 ? ((chunk.left[idx] + chunk.right[idx]) * (0.5 * inv)) : 0;
        wave[w] = Math.max(-1, Math.min(1, mono * waveGain));
      }
    }

    return {
      hasSignal: true,
      sampleRate: sr,
      lDb,
      rDb,
      bands,
      wave
    };
  }

  window.__ytmAudioTap = {
    sampleNow,
    getStats() {
      return Object.assign({}, stats, {
        bufferedChunks: chunks.length,
        activeMsId
      });
    }
  };
})();
