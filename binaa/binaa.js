/* تجمّع رجال العلم والبناء — page behaviour: entrances, the pinned charter deck, the live brick, the join form
   and the members wall (counts per governorate only, from public.binaa_stats(); see supabase/binaa-members.sql). */
(function () {
  'use strict';
  var SB = 'https://pawvtskgquzydpppjbcd.supabase.co';
  var KEY = 'sb_publishable_-d2JAm4vNQlq3uONGG_ivA_v6TyZFNV';
  var GOVS = ['بغداد','البصرة','نينوى','أربيل','السليمانية','دهوك','كركوك','ديالى','الأنبار','صلاح الدين','بابل','كربلاء','النجف','واسط','القادسية','ميسان','ذي قار','المثنى','حلبجة','خارج العراق'];
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;
  root.classList.add('js');

  /* ---- entrances ---- */
  function start() {
    var title = document.querySelector('.hero-title');
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      title.classList.add('in'); document.querySelector('.hero').classList.add('ready');
    }); });

    var items = [].slice.call(document.querySelectorAll('[data-rise]'));
    if (!('IntersectionObserver' in window) || reduce) { items.forEach(function (el) { el.classList.add('in'); }); }
    else {
      // Stagger the parts of one section: heading, then text, then picture.
      var bySection = new Map();
      items.forEach(function (el) {
        var s = el.closest('section') || document.body;
        var i = bySection.get(s) || 0; bySection.set(s, i + 1);
        el.style.setProperty('--d', Math.min(i, 6) * 80 + 'ms');
      });
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      items.forEach(function (el) { io.observe(el); });
    }
    // Safety net: nothing stays hidden if the observer never fires.
    setTimeout(function () { items.forEach(function (el) { el.classList.add('in'); }); }, 6000);

    var v = document.querySelector('.hero video');
    if (v && reduce) { v.removeAttribute('autoplay'); v.pause(); }

    brick(); wall(); form();
  }

  /* ---- the live brick: the name and governorate are stamped as the visitor types ---- */
  var stampTimer;
  function brick() {
    var f = document.getElementById('joinForm');
    var nameEl = document.getElementById('stampName'), govEl = document.getElementById('stampGov');
    var b = document.getElementById('brick');
    function draw() {
      var n = f.full_name.value.trim(), g = f.governorate.value;
      nameEl.textContent = n || 'اسمك هنا';
      govEl.textContent = g ? (g === 'خارج العراق' ? 'من أبناء العراق في الخارج' : 'من ' + g) : 'من محافظتك';
      clearTimeout(stampTimer);
      stampTimer = setTimeout(function () {
        b.classList.remove('stamped'); void b.offsetWidth; b.classList.add('stamped');
      }, 350);
    }
    f.full_name.addEventListener('input', draw);
    f.governorate.addEventListener('change', draw);
  }

  /* ---- the wall: members per governorate ---- */
  var counts = null;
  function wall() {
    fetch(SB + '/rest/v1/rpc/binaa_stats', {
      method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: '{}'
    }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) { counts = d; drawWall(); })
      .catch(function () { counts = { total: 0, by_gov: {} }; drawWall(); });
  }
  function drawWall() {
    var list = document.getElementById('wallList'), total = document.getElementById('wallTotal');
    var by = (counts && counts.by_gov) || {}, t = (counts && counts.total) || 0;
    total.textContent = t ? 'جدار التجمّع: ' + t.toLocaleString('en-US') + ' طابوقة حتى الآن' : 'جدار التجمّع: كن أول طابوقة فيه';
    list.innerHTML = '';
    var empty = 0;
    GOVS.forEach(function (g) {
      var n = by[g] || 0;
      if (!n) { empty++; return; }
      var li = document.createElement('li');
      var name = document.createElement('span'); name.className = 'g'; name.textContent = g;
      var bricks = document.createElement('span'); bricks.className = 'bricks'; bricks.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < Math.min(n, 24); i++) bricks.appendChild(document.createElement('i'));
      var num = document.createElement('span'); num.className = 'n';
      num.textContent = (n > 24 ? '+' : '') + n.toLocaleString('en-US');
      li.appendChild(name); li.appendChild(bricks); li.appendChild(num);
      list.appendChild(li);
    });
    var rest = document.createElement('li'); rest.className = 'rest';
    rest.textContent = empty === GOVS.length
      ? 'كل المحافظات تنتظر طابوقتها الأولى. ابدأ أنت جدار محافظتك.'
      : empty + ' من المحافظات وأبناء الخارج ما زالت تنتظر طابوقتها الأولى.';
    if (empty) list.appendChild(rest);
  }

  /* ---- join form ---- */
  function form() {
    var f = document.getElementById('joinForm'), msg = document.getElementById('formMsg');
    var btn = f.querySelector('button[type="submit"]');
    function fail(el, text) { msg.textContent = text; msg.className = 'form-msg err'; if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } }
    f.addEventListener('input', function (e) { e.target.removeAttribute && e.target.removeAttribute('aria-invalid'); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      msg.textContent = ''; msg.className = 'form-msg';
      var name = f.full_name.value.trim().replace(/\s+/g, ' ');
      // Arabic-Indic digits typed on Arabic keyboards become Western digits.
      var phone = f.phone.value.replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[^\d+ ]/g, '').replace(/\s+/g, ' ').trim();
      if (name.length < 3) return fail(f.full_name, 'اكتب اسمك الكامل.');
      if (!f.governorate.value) return fail(f.governorate, 'اختر محافظتك.');
      if (phone.replace(/\D/g, '').length < 7) return fail(f.phone, 'اكتب رقم واتساب صحيحاً، مثلاً ‎+964 770 000 0000‎.');
      if (!f.consent.checked) return fail(f.consent, 'الانضمام يحتاج موافقتك على الميثاق وحفظ بياناتك.');
      var roles = [].slice.call(f.querySelectorAll('input[name="roles"]:checked')).map(function (x) { return x.value; });
      var q = new URLSearchParams(location.search);
      var body = {
        full_name: name.slice(0, 80), governorate: f.governorate.value, phone: phone.slice(0, 20),
        age_group: f.age_group.value || null, field: f.field.value.trim().slice(0, 80) || null,
        roles: roles, consent: true, source: (q.get('utm_source') || q.get('ref') || 'web').slice(0, 60)
      };
      btn.disabled = true; btn.textContent = 'نختم طابوقتك…';
      fetch(SB + '/rest/v1/binaa_members', {
        method: 'POST',
        headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(body)
      }).then(function (r) {
        if (!r.ok) throw new Error(String(r.status));
        done(body);
      }).catch(function () {
        btn.disabled = false; btn.textContent = 'اختم طابوقتي وانضمّ';
        msg.className = 'form-msg err';
        msg.innerHTML = '';
        msg.appendChild(document.createTextNode('لم يصل طلبك بسبب خلل في الاتصال. حاول مرة أخرى، أو انضمّ عبر '));
        var a = document.createElement('a');
        a.href = 'https://wa.me/46707181137?text=' + encodeURIComponent('أريد الانضمام إلى تجمّع رجال العلم والبناء. اسمي ' + name + ' من ' + f.governorate.value);
        a.textContent = 'واتساب'; a.className = 'textlink'; a.target = '_blank'; a.rel = 'noopener';
        msg.appendChild(a); msg.appendChild(document.createTextNode('.'));
      });
    });

    function done(b) {
      var share = document.getElementById('shareBtn'), joined = document.getElementById('joined');
      var text = 'انضممت إلى تجمّع رجال العلم والبناء، حركة عراقية تجمع أهل الهمّة رجالاً ونساءً على العلم لبناء العراق. ضع طابوقتك أنت أيضاً: https://www.sioss.se/binaa/?ref=share';
      share.href = 'https://wa.me/?text=' + encodeURIComponent(text);
      f.hidden = true; joined.hidden = false;
      document.getElementById('brick').classList.add('stamped');
      if (counts) { counts.total = (counts.total || 0) + 1; counts.by_gov = counts.by_gov || {}; counts.by_gov[b.governorate] = (counts.by_gov[b.governorate] || 0) + 1; drawWall(); }
      try { localStorage.setItem('binaa:joined', '1'); } catch (e) {}
      joined.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
