(function () {
  var SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
  var RX = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
  var TX = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
  var status = document.getElementById('status');
  var timer = null;

  function log(msg, tone) {
    status.textContent = msg;
    status.dataset.tone = tone || 'info';
  }

  function onChanged(e) {
    var text = new TextDecoder().decode(e.target.value);
    var obj;
    try { obj = JSON.parse(text); } catch (err) { return; }
    if (timer) { clearTimeout(timer); timer = null; }
    if (obj.ok) {
      log('已保存，设备正在重启并连接 WiFi。请连接到该 WiFi 后访问设备 IP。', 'ok');
    } else {
      log('设备返回错误：' + (obj.error || '未知错误'), 'err');
    }
  }

  async function run() {
    if (!navigator.bluetooth) {
      log('当前浏览器不支持 Web Bluetooth。请使用 Android Chrome / 桌面 Chrome，或通过设备热点配网页面。', 'err');
      return;
    }
    var ssid = document.getElementById('ssid').value.trim();
    var pw = document.getElementById('pw').value;
    if (!ssid) { log('请填写 WiFi 名称（SSID）', 'err'); return; }
    log('正在搜索设备…', 'info');
    try {
      var device = await navigator.bluetooth.requestDevice({
        filters: [{ services: [SERVICE] }],
        optionalServices: [SERVICE]
      });
      var server = await device.gatt.connect();
      var service = await server.getPrimaryService(SERVICE);
      var rx = await service.getCharacteristic(RX);
      var tx = await service.getCharacteristic(TX);
      await tx.startNotifications();
      tx.addEventListener('characteristicvaluechanged', onChanged);
      var bytes = new TextEncoder().encode(JSON.stringify({ ssid: ssid, password: pw }) + '\n');
      for (var i = 0; i < bytes.length; i += 20) {
        await rx.writeValueWithResponse(bytes.slice(i, i + 20));
      }
      log('凭证已发送，等待设备确认…', 'info');
      timer = setTimeout(function () { log('等待超时，请重试。', 'err'); }, 15000);
    } catch (err) {
      log('连接或写入失败：' + err, 'err');
    }
  }

  document.getElementById('connect').onclick = run;
})();
