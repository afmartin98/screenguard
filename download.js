// ScreenGuard download buttons. ONE config value, ONE script. No cookies, no storage, no third-party requests.
//
// Without JavaScript every button keeps its plain App Store link (the href in the HTML).
//
// To switch the site to AppsFlyer, paste the OneLink base URL between the quotes below, e.g.
//   const ONELINK_BASE = 'https://screenguard.onelink.me/AbCd/xyz12345';
// Leave it empty ('') and the buttons stay on the App Store URL.
const ONELINK_BASE = '';

(() => {
  if (!ONELINK_BASE) return;
  let base;
  try { base = new URL(ONELINK_BASE); } catch (e) { return; }
  const here = new URLSearchParams(location.search);
  const out = new URLSearchParams(base.search);   // keep whatever the OneLink already carries
  const put = (key, val) => { if (val && !out.has(key)) out.set(key, val); };
  // Visitor's UTM values -> OneLink parameters (names per AppsFlyer OneLink / Smart Script docs:
  // pid = media source, c = campaign, af_channel, af_ad, af_adset, af_sub1..5).
  put('pid', here.get('pid') || here.get('utm_source') || 'website');
  put('c', here.get('c') || here.get('utm_campaign'));
  put('af_channel', here.get('utm_medium'));
  put('af_ad', here.get('af_ad') || here.get('utm_content'));
  put('af_adset', here.get('af_adset'));
  put('af_sub1', here.get('utm_term'));
  // Click IDs go into af_sub2..4 (AppsFlyer: a GCLID only reaches raw data if it is one of af_sub1..5).
  put('af_sub2', here.get('gclid'));
  put('af_sub3', here.get('fbclid'));
  put('af_sub4', here.get('ttclid'));
  base.search = out.toString();
  const url = base.toString();
  document.querySelectorAll('a[href^="https://apps.apple.com/app/id"]').forEach(a => { a.href = url; });
})();
