/*
 * Messages between the phones of a room. The site has no server, so they travel through public MQTT
 * relays (a tiny MQTT 3.1.1 client over WebSocket is all it takes). Every message goes through every
 * relay that answers, so one of them failing is not noticed, and is encrypted with the room code.
 * Delivery is not guaranteed: whoever uses this must repeat its current state from time to time.
 */
const RELAYS = [
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://broker.emqx.io:8084/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
];
const KEEPALIVE_S = 30;

const utf8 = new TextEncoder();

function mqttPacket(type, body) {
  const length = [];
  let n = body.length;
  do {
    length.push((n % 128) | (n >= 128 ? 128 : 0));
    n = Math.floor(n / 128);
  } while (n > 0);
  return new Uint8Array([type, ...length, ...body]);
}

const mqttString = text => {
  const bytes = utf8.encode(text);
  return [bytes.length >> 8, bytes.length & 255, ...bytes];
};

/* Takes the first whole packet out of the bytes received: { type, body, rest }, or null if incomplete. */
function readPacket(bytes) {
  let length = 0, at = 1, scale = 1, byte;
  do {
    if (at >= bytes.length) return null;
    byte = bytes[at++];
    length += (byte & 127) * scale;
    scale *= 128;
  } while (byte & 128);
  if (bytes.length < at + length) return null;
  return { type: bytes[0] >> 4, body: bytes.subarray(at, at + length), rest: bytes.subarray(at + length) };
}

/* One relay: connects, subscribes to the topic and reconnects by itself until closed. */
function openRelay(url, topic, onPayload, onChange) {
  let ws, ping, retry;
  let closed = false;
  let delay = 1000;
  const relay = { up: false };

  const connect = () => {
    let received = new Uint8Array();
    try { ws = new WebSocket(url, 'mqtt'); } catch { return; }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => {
      const id = `rescat${Math.random().toString(36).slice(2, 14)}`;
      ws.send(mqttPacket(0x10, [...mqttString('MQTT'), 4, 2, 0, KEEPALIVE_S, ...mqttString(id)]));
    };
    ws.onmessage = ({ data }) => {
      received = new Uint8Array([...received, ...new Uint8Array(data)]);
      for (let packet; (packet = readPacket(received));) {
        received = packet.rest;
        const { type, body } = packet;
        if (type === 2 && body[1] === 0) ws.send(mqttPacket(0x82, [0, 1, ...mqttString(topic), 0]));
        else if (type === 2) ws.close();
        else if (type === 9 && body[2] < 128) {
          relay.up = true;
          delay = 1000;
          ping = setInterval(() => ws.send(mqttPacket(0xc0, [])), KEEPALIVE_S * 600);
          onChange();
        } else if (type === 3) onPayload(body.slice(2 + body[0] * 256 + body[1]));
      }
    };
    ws.onclose = () => {
      clearInterval(ping);
      relay.up = false;
      if (closed) return;
      onChange();
      retry = setTimeout(connect, delay);
      delay = Math.min(delay * 2, 15000);
    };
  };

  relay.publish = payload => { if (relay.up) ws.send(mqttPacket(0x30, [...mqttString(topic), ...payload])); };
  relay.close = () => {
    closed = true;
    relay.up = false;
    clearInterval(ping);
    clearTimeout(retry);
    ws?.close();
  };
  connect();
  return relay;
}

/*
 * Joins the room: onMessage gets what the others send, onChange is called when up may have changed.
 * me is this player's id; the messages of one sender always arrive in order and only once.
 */
async function openChannel(code, me, onMessage, onChange) {
  const secret = await crypto.subtle.importKey('raw', utf8.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: utf8.encode('rescat-room'), iterations: 150000 }, secret, 512));
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const topic = `rescat/${[...bits.slice(32, 48)].map(b => b.toString(16).padStart(2, '0')).join('')}`;

  const seen = new Map(); // sender -> number of the last message
  let count = 0;

  const onPayload = async payload => {
    let message;
    try {
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: payload.slice(0, 12) }, key, payload.slice(12));
      message = JSON.parse(new TextDecoder().decode(plain));
    } catch { return; } // not one of ours
    if (typeof message?.from !== 'string' || message.from === me || !(message.n > (seen.get(message.from) ?? 0))) return;
    seen.set(message.from, message.n);
    onMessage(message);
  };

  const relays = RELAYS.map(url => openRelay(url, topic, onPayload, () => onChange()));
  return {
    get up() { return relays.some(relay => relay.up); },
    async send(message) {
      count = Math.max(count + 1, Date.now()); // keeps growing even if the page is reloaded
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const plain = utf8.encode(JSON.stringify({ ...message, from: me, n: count }));
      const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
      const payload = [...iv, ...sealed];
      for (const relay of relays) relay.publish(payload);
    },
    close() { for (const relay of relays) relay.close(); },
  };
}
