(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};

  // Ending sound classification for digits 0..9 in Korean reading
  var DIGIT_BATCHIM = [true, true, false, true, false, false, true, true, true, false];
  var DIGIT_RIEUL = [false, true, false, false, false, false, false, true, true, false];

  // Conservative letter-by-letter reading for trailing Latin characters
  var ALPHA_BATCHIM = {
    l: true, m: true, n: true, r: true
  };
  var ALPHA_RIEUL = {
    l: true, r: true
  };

  function stripTrailingDecor(text) {
    var s = String(text || '').trim();
    // Strip trailing parentheses like "(2027)" first if something precedes it
    if (/[)\]]$/.test(s)) {
      var stripped = s.replace(/\s*[(\[][^()\[\]]*[)\]]$/, '').trim();
      if (stripped) s = stripped;
    }
    return s.replace(/[\s"'`’”」』〉》.,!?…~]+$/g, '');
  }

  function inspectEnd(word) {
    var s = stripTrailingDecor(word);
    if (!s) return { hasBatchim: false, isRieul: false, known: false };

    var ch = s.charAt(s.length - 1);
    var code = s.charCodeAt(s.length - 1);

    // Hangul syllable
    if (code >= 0xac00 && code <= 0xd7a3) {
      var jong = (code - 0xac00) % 28;
      return { hasBatchim: jong !== 0, isRieul: jong === 8, known: true };
    }

    // ASCII digit
    if (ch >= '0' && ch <= '9') {
      var d = ch.charCodeAt(0) - 48;
      return { hasBatchim: DIGIT_BATCHIM[d], isRieul: DIGIT_RIEUL[d], known: true };
    }

    // ASCII letter
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
      var lower = ch.toLowerCase();
      return {
        hasBatchim: Boolean(ALPHA_BATCHIM[lower]),
        isRieul: Boolean(ALPHA_RIEUL[lower]),
        known: true
      };
    }

    return { hasBatchim: false, isRieul: false, known: false };
  }

  var PAIRS = {
    '은/는': ['은', '는'],
    '는/은': ['은', '는'],
    '이/가': ['이', '가'],
    '가/이': ['이', '가'],
    '을/를': ['을', '를'],
    '를/을': ['을', '를'],
    '과/와': ['과', '와'],
    '와/과': ['과', '와'],
    '아/야': ['아', '야'],
    '야/아': ['아', '야'],
    '이라/라': ['이라', '라'],
    '으로/로': ['으로', '로'],
    '로/으로': ['으로', '로']
  };

  function pick(word, pairKey) {
    var pair = PAIRS[pairKey];
    if (!pair) return '';
    var info = inspectEnd(word);
    if (!info.known) return pair[0];
    if (pairKey === '으로/로' || pairKey === '로/으로') {
      return (!info.hasBatchim || info.isRieul) ? '로' : '으로';
    }
    return info.hasBatchim ? pair[0] : pair[1];
  }

  function attach(word, pairKey) {
    var w = String(word || '').trim();
    if (!w) return '';
    return w + pick(w, pairKey);
  }

  // Safe framing helper: eliminates awkward particle mismatch on arbitrary user tokens
  function frameKeyword(keyword, mode) {
    var clean = String(keyword || '').replace(/[「」"'<>]/g, '').trim();
    if (!clean) return '';
    if (mode === 'subject') return '「' + clean + '」 관련 일';
    if (mode === 'topic') return '「' + clean + '」 관련 사안';
    return '「' + clean + '」 관련';
  }

  function formatDateKo(dateObj) {
    if (!dateObj || typeof dateObj.getFullYear !== 'function') return '';
    return dateObj.getFullYear() + '년 ' + (dateObj.getMonth() + 1) + '월 ' + dateObj.getDate() + '일';
  }

  function formatMonthKo(dateObj) {
    if (!dateObj || typeof dateObj.getFullYear !== 'function') return '';
    return dateObj.getFullYear() + '년 ' + (dateObj.getMonth() + 1) + '월';
  }

  PFS.josa = Object.freeze({
    inspectEnd: inspectEnd,
    pick: pick,
    attach: attach,
    frameKeyword: frameKeyword,
    formatDateKo: formatDateKo,
    formatMonthKo: formatMonthKo
  });
})(typeof window !== 'undefined' ? window : globalThis);
