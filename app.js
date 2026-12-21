(function () {
  var API = window.DEVICE_API_BASE || '/api';

  function post(path, body, raw) {
    return fetch(API + path, {
      method: 'POST',
      headers: {'Content-Type': raw ? 'application/octet-stream' : 'application/json'},
      body: raw ? body : JSON.stringify(body)
    }).then(function (r) { return r.json(); });
  }

  function sha256(bytes) {
    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var l = bytes.length;
    var msg = new Uint8Array((((l + 9) >> 6) + 1) * 64);
    msg.set(bytes); msg[l] = 0x80;
    var bits = l * 8;
    msg[msg.length - 1] = bits & 0xff;
    msg[msg.length - 2] = (bits >>> 8) & 0xff;
    msg[msg.length - 3] = (bits >>> 16) & 0xff;
    msg[msg.length - 4] = (bits >>> 24) & 0xff;
    var w = new Uint32Array(64);
    for (var i = 0; i < msg.length; i += 64) {
      for (var t = 0; t < 16; t++) {
        w[t] = (msg[i+t*4]<<24)|(msg[i+t*4+1]<<16)|(msg[i+t*4+2]<<8)|msg[i+t*4+3];
      }
      for (t = 16; t < 64; t++) {
        var s0 = ((w[t-15]>>>7)|(w[t-15]<<25)) ^ ((w[t-15]>>>18)|(w[t-15]<<14)) ^ (w[t-15]>>>3);
        var s1 = ((w[t-2]>>>17)|(w[t-2]<<15)) ^ ((w[t-2]>>>19)|(w[t-2]<<13)) ^ (w[t-2]>>>10);
        w[t] = (w[t-16] + s0 + w[t-7] + s1) >>> 0;
      }
      var a=h[0],b=h[1],c=h[2],d=h[3],e=h[4],f=h[5],g=h[6],hh=h[7];
      for (t = 0; t < 64; t++) {
        var S1 = ((e>>>6)|(e<<26)) ^ ((e>>>11)|(e<<21)) ^ ((e>>>25)|(e<<7));
        var ch = (e & f) ^ (~e & g);
        var t1 = (hh + S1 + ch + K[t] + w[t]) >>> 0;
        var S0 = ((a>>>2)|(a<<30)) ^ ((a>>>13)|(a<<19)) ^ ((a>>>22)|(a<<10));
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) >>> 0;
        hh=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
      }
      h[0]=(h[0]+a)>>>0; h[1]=(h[1]+b)>>>0; h[2]=(h[2]+c)>>>0; h[3]=(h[3]+d)>>>0;
      h[4]=(h[4]+e)>>>0; h[5]=(h[5]+f)>>>0; h[6]=(h[6]+g)>>>0; h[7]=(h[7]+hh)>>>0;
    }
    return h.map(function (x) { return ('00000000' + x.toString(16)).slice(-8); }).join('');
  }

  function render(st) {
    var el = document.getElementById('app');
    if (!el) return;
    el.innerHTML = '<h1>ESP32 设备管理</h1><pre>' + JSON.stringify(st, null, 2) + '</pre>';
  }

  function refresh() {
    fetch(API + '/status').then(function (r) { return r.json(); }).then(render)
      .catch(function (e) { render({error: String(e)}); });
  }

  function bind() {
    var btn = document.getElementById('toggle');
    if (btn) btn.onclick = function () {
      post('/gpio', {name: 'led', action: 'toggle'}).then(refresh);
    };
    var reboot = document.getElementById('reboot');
    if (reboot) reboot.onclick = function () { post('/reboot', {}); };
    var file = document.getElementById('fw');
    if (file) file.onchange = function () {
      var f = file.files[0];
      var reader = new FileReader();
      reader.onload = function () {
        var bytes = new Uint8Array(reader.result);
        var digest = sha256(bytes);
        var path = f.name.indexOf('core') >= 0 ? '/core/' + f.name : '/main.py';
        post('/update/begin', {path: path, size: bytes.length, sha256: digest}).then(function (r) {
          if (!r.ok) throw new Error(r.error);
          return post('/update/chunk?offset=0', bytes, true);
        }).then(function (r) {
          if (!r.ok) throw new Error(r.error);
          return post('/update/commit', {});
        }).then(refresh).catch(function (e) { alert(String(e)); });
      };
      reader.readAsArrayBuffer(f);
    };
  }

  var fallback = document.getElementById('fallback');
  if (fallback) fallback.style.display = 'none';
  document.body.insertAdjacentHTML('beforeend',
    '<div id="app"></div><button id="toggle">切换 LED</button><button id="reboot">重启</button>' +
    '<input type="file" id="fw">');
  bind();
  refresh();
  setInterval(refresh, 30000);
})();
