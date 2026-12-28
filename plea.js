/* Pleading for drops: any reason will do, as long as it is at least two real-looking words.
   The reason is only looked at here. It is never saved or sent anywhere. */

// pairs of consonants that turn up in English and Latvian; keyboard mashing is full of other ones
const PAIRS = new Set(('bb bd bj bl br bs bt bv cc ch ck cl cn cr cs ct dd dg dj dk dl dm dn dr ds dt dv dw dz ff fl fr fs ft gd gg gh gl gm gn gr gs gt gz hd hl hm hn hr hs ht '
  + 'kd kk kl km kn kp kr ks kt kv lb lc ld lf lg lj lk ll lm ln lp lr ls lt lv lz mb md mf mj mk ml mm mn mp mr ms mt mz nb nc nd nf ng nh nj nk nl nm nn np nq nr ns nt nv nw nz '
  + 'pd ph pj pk pl pm pn pp pr ps pt rb rc rd rf rg rh rj rk rl rm rn rp rq rr rs rt rv rw rz sb sc sd sf sg sh sj sk sl sm sn sp sq sr ss st sv sw sz '
  + 'tb tc td tf tg th tj tk tl tm tn tp tr ts tt tv tw tz vd vj vk vl vn vr vs wb wd wf wh wk wl wm wn wp wr ws wt xc xh xp xt zb zd zg zk zl zm zn zp zr zs zv zz').split(' '));
const KEYBOARD = /qwer|werty|tyui|yuio|uiop|asdf|sdfg|dfgh|fghj|ghjk|hjkl|zxcv|xcvb|cvbn|vbnm/;
const NO_VOWELS = new Set(['pls', 'plz', 'tv', 'pc', 'pms', 'adhd', 'bf', 'gf', 'hmm', 'brb', 'tbh', 'nvm', 'mr', 'dr', 'rn', 'bff', 'btw']);

function looksReal(word) {
  const w = word.normalize('NFD').replace(/\p{M}/gu, '').replace(/(.)\1{2,}/gu, '$1$1');
  if (NO_VOWELS.has(w) || w === 'i' || w === 'a') return true;
  if (w.length < 2 || w.length > 24 || new Set(w).size < 2) return false;
  if (!/^[a-z]+$/.test(w)) return !/\p{Script=Cyrillic}/u.test(w) || /[аеиоуыэюяіїє]/.test(w);
  if (!/[aeiouy]/.test(w) || KEYBOARD.test(w)) return false;
  let odd = 0;
  for (let i = 1; i < w.length; i++) if (!/[aeiouy]/.test(w[i - 1] + w[i]) && !PAIRS.has(w[i - 1] + w[i])) odd++;
  return odd === 0 || (odd === 1 && w.length >= 9); // long compound words may join two parts oddly
}

/* false for blank, a dot, one word or random letters */
function goodReason(text) {
  const words = text.toLowerCase().replace(/['’`]/g, '').match(/[\p{L}\p{M}]+/gu) || [], real = words.filter(looksReal);
  return real.length >= 2 && real.length >= words.length / 2 && real.join('').length >= 4;
}
