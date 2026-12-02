// Cookie consent for the Fluoride course site.
// Google Analytics is only loaded after the visitor clicks "Accept analytics".
// Essential cookies (Firebase login and course progress) do not need consent.
// The choice is remembered in this browser; window.dntCookieSettings() reopens the banner.
(function () {
  var GA_ID = 'G-0L9NXXFBFR';
  var KEY = 'cookieConsent'; // 'granted' | 'denied' (older value '1' meant accepted)

  function getChoice() {
    try {
      var v = localStorage.getItem(KEY);
      if (v === '1') return 'granted';
      return v === 'granted' || v === 'denied' ? v : null;
    } catch (e) { return null; }
  }
  function setChoice(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function loadAnalytics() {
    if (window.__dntGaLoaded) return;
    window.__dntGaLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
  }

  function removeAnalyticsCookies() {
    var host = location.hostname;
    var domains = ['', host, '.' + host, '.' + host.split('.').slice(-2).join('.')];
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (name === '_ga' || name.indexOf('_ga_') === 0 || name === '_gid') {
        domains.forEach(function (d) {
          document.cookie = name + '=; Max-Age=0; path=/' + (d ? '; domain=' + d : '');
        });
      }
    });
  }

  function showBanner() {
    var old = document.getElementById('cookieBar');
    if (old) old.remove();
    var bar = document.createElement('div');
    bar.id = 'cookieBar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Cookie choices');
    bar.style.cssText = 'position:fixed;bottom:0;left:0;right:0;background:#1A2E2F;color:#E5E7EB;font-size:0.82rem;padding:0.85rem 1.25rem;display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap;z-index:99999;box-shadow:0 -2px 12px rgba(0,0,0,0.2)';
    var btn = 'border-radius:6px;padding:0.45rem 1.1rem;font-size:0.82rem;font-weight:600;cursor:pointer;white-space:nowrap;font-family:inherit;';
    bar.innerHTML = '<span style="flex:1;min-width:220px">We use essential cookies to keep you logged in and save your course progress. With your permission we would also like to use Google Analytics to understand how the site is used. See our <a href="/privacy-policy.html" style="color:#7DD3D5;text-decoration:underline">Privacy Policy</a>.</span>'
      + '<span style="display:flex;gap:0.5rem;flex-wrap:wrap">'
      + '<button type="button" id="cookieReject" style="' + btn + 'background:transparent;color:#E5E7EB;border:1px solid #7DD3D5">Reject analytics</button>'
      + '<button type="button" id="cookieAccept" style="' + btn + 'background:#00747A;color:#fff;border:1px solid #00747A">Accept analytics</button>'
      + '</span>';
    document.body.appendChild(bar);
    document.getElementById('cookieAccept').onclick = function () { setChoice('granted'); bar.remove(); loadAnalytics(); };
    document.getElementById('cookieReject').onclick = function () { setChoice('denied'); bar.remove(); removeAnalyticsCookies(); };
  }

  window.dntCookieSettings = showBanner;

  var choice = getChoice();
  if (choice === 'granted') { loadAnalytics(); return; }
  if (choice === 'denied') return;
  if (document.body) showBanner();
  else document.addEventListener('DOMContentLoaded', showBanner);
})();
