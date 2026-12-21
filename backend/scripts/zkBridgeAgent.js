/**
 * Al-Ansar ERP — Local Biometric Bridge Agent (ZKTeco LAN -> Cloud API)
 *
 * Usage on a Windows/Linux PC on the same LAN as the fingerprint machine:
 *   1. npm install node-zklib
 *   2. Set BACKEND_URL, DEVICE_TOKEN, DEVICE_IP
 *   3. node zkBridgeAgent.js
 */
import ZKLib from 'node-zklib';

const BACKEND_URL = process.env.BACKEND_URL || 'https://your-backend.vercel.app';
const DEVICE_TOKEN = process.env.DEVICE_TOKEN || 'PUT_DEVICE_API_TOKEN_HERE';
const DEVICE_IP = process.env.DEVICE_IP || '192.168.1.201';
const DEVICE_PORT = Number(process.env.DEVICE_PORT || 4370);
const POLL_SECONDS = Number(process.env.POLL_SECONDS || 60);

async function syncOnce() {
  const zk = new ZKLib(DEVICE_IP, DEVICE_PORT, 10000, 4000);
  try {
    await zk.createSocket();
    const res = await zk.getAttendances();
    const logs = res?.data || [];

    if (logs.length === 0) {
      console.log(`[${new Date().toISOString()}] No attendance logs on device.`);
      return;
    }

    const punches = logs.map((l) => ({
      pin: String(l.deviceUserId || l.userSn || '').trim(),
      timestamp: new Date(l.recordTime),
      punch_type: 'AUTO',
      verify_mode: 'FP',
    }));

    const response = await fetch(`${BACKEND_URL.replace(/\/+$/, '')}/api/hr/biometric/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-token': DEVICE_TOKEN,
      },
      body: JSON.stringify({ punches }),
    });

    const data = await response.json();
    console.log(`[${new Date().toISOString()}] Synced:`, data);
  } catch (err) {
    console.error(`[${new Date().toISOString()}] Bridge sync error:`, err.message);
  } finally {
    try {
      await zk.disconnect();
    } catch {
      /* ignore disconnect errors */
    }
  }
}

console.log(`Starting ZKTeco Bridge Agent for ${DEVICE_IP}:${DEVICE_PORT} -> ${BACKEND_URL}`);
syncOnce();
setInterval(syncOnce, POLL_SECONDS * 1000);
