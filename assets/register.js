(function () {
  var cfg = window.HOCAMBUNE_AUTH || { ready: function () { return false; } };
  var SOON = 'Registration opens soon. Google sign-in will be connected shortly.';
  var form = document.getElementById('reg-form');
  var status = form.querySelector('.reg-status');
  function say(msg) { status.textContent = msg; status.hidden = false; }
  function err(id, msg, input) {
    var e = document.getElementById(id);
    e.textContent = msg || ''; e.hidden = !msg;
    if (input) { if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
  }
  document.querySelectorAll('[data-auth="google"]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (cfg.ready() && window.hocambuneGoogleSignIn) { window.hocambuneGoogleSignIn(); return; }
      say(SOON);
    });
  });
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    status.hidden = true;
    var name = form.elements.full_name, email = form.elements.email, pass = form.elements.password, terms = form.elements.terms;
    var city = form.elements.city, country = form.elements.country, school = form.elements.school_name;
    var first = null;
    function bad(el) { if (!first) first = el; }
    var ok = true;
    if (!name.value.trim()) { err('err-name', 'Please enter your full name.', name); bad(name); ok = false; } else err('err-name', '', name);
    if (!email.value.trim()) { err('err-email', 'Please enter your email address.', email); bad(email); ok = false; }
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) { err('err-email', 'Please enter a valid email address.', email); bad(email); ok = false; }
    else err('err-email', '', email);
    if (pass.value.length < 8) { err('err-pass', 'Password must be at least 8 characters.', pass); bad(pass); ok = false; } else err('err-pass', '', pass);
    if (!city.value.trim()) { err('err-city', 'Please enter your city.', city); bad(city); ok = false; } else err('err-city', '', city);
    if (!country.value) { err('err-country', 'Please choose your country.', country); bad(country); ok = false; } else err('err-country', '', country);
    if (!school.value.trim()) { err('err-school', 'Please enter your school name.', school); bad(school); ok = false; } else err('err-school', '', school);
    if (!terms.checked) { err('err-terms', 'Please agree to the Terms & Privacy Policy.', terms); bad(terms); ok = false; } else err('err-terms', '', terms);
    if (!ok) { if (first) first.focus(); return; }
    if (cfg.ready() && window.hocambuneRegister) {
      window.hocambuneRegister({ full_name: name.value.trim(), email: email.value.trim(), password: pass.value,
        levels: [],
        city: city.value.trim(), country: country.value, school_name: school.value.trim() });
      return;
    }
    say(SOON);
  });
})();
