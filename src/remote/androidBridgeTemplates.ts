// Ready-to-use hardware & Android companion bridge code for real Bluetooth control
// of stock Android / Android TV projectors from this Web Bluetooth app.

export const ANDROID_BLE_RECEIVER_KOTLIN = `// AndroidBleProjectorReceiver.kt
// Chạy trên MÁY CHIẾU ANDROID để phát dịch vụ BLE GATT (Nordic UART).
// Khi bật, Chrome trên điện thoại quét Bluetooth BLE sẽ thấy ngay máy chiếu và điều khiển trực tiếp.

package com.chieuviet.projectorreceiver

import android.accessibilityservice.AccessibilityService
import android.bluetooth.*
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.content.Context
import android.media.AudioManager
import android.os.ParcelUuid
import java.util.UUID

class BleProjectorReceiverService : AccessibilityService() {

    companion object {
        val SERVICE_UUID: UUID = UUID.fromString("6e400001-b5a3-f393-e0a9-e50e24dcca9e")
        val RX_CHAR_UUID: UUID = UUID.fromString("6e400002-b5a3-f393-e0a9-e50e24dcca9e")
        val TX_CHAR_UUID: UUID = UUID.fromString("6e400003-b5a3-f393-e0a9-e50e24dcca9e")
    }

    private var gattServer: BluetoothGattServer? = null
    private lateinit var audioManager: AudioManager

    override fun onServiceConnected() {
        super.onServiceConnected()
        audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        startBleGattServer()
    }

    private fun startBleGattServer() {
        val manager = getSystemService(Context.BLUETOOTH_SERVICE) as BluetoothManager
        val adapter = manager.adapter ?: return

        val rxChar = BluetoothGattCharacteristic(
            RX_CHAR_UUID,
            BluetoothGattCharacteristic.PROPERTY_WRITE or
                BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE,
            BluetoothGattCharacteristic.PERMISSION_WRITE
        )
        val txChar = BluetoothGattCharacteristic(
            TX_CHAR_UUID,
            BluetoothGattCharacteristic.PROPERTY_NOTIFY,
            BluetoothGattCharacteristic.PERMISSION_READ
        )

        val service = BluetoothGattService(SERVICE_UUID, BluetoothGattService.SERVICE_TYPE_PRIMARY)
        service.addCharacteristic(rxChar)
        service.addCharacteristic(txChar)

        gattServer = manager.openGattServer(this, object : BluetoothGattServerCallback() {
            override fun onCharacteristicWriteRequest(
                device: BluetoothDevice,
                requestId: Int,
                characteristic: BluetoothGattCharacteristic,
                preparedWrite: Boolean,
                responseNeeded: Boolean,
                offset: Int,
                value: ByteArray
            ) {
                val cmd = String(value, Charsets.UTF_8).trim()
                handleRemoteCommand(cmd)
                if (responseNeeded) {
                    gattServer?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, 0, null)
                }
            }
        })
        gattServer?.addService(service)

        val settings = AdvertiseSettings.Builder()
            .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
            .setConnectable(true)
            .build()
        val data = AdvertiseData.Builder()
            .setIncludeDeviceName(true)
            .addServiceUuid(ParcelUuid(SERVICE_UUID))
            .build()

        adapter.bluetoothLeAdvertiser?.startAdvertising(settings, data, object : AdvertiseCallback() {})
    }

    private fun handleRemoteCommand(cmd: String) {
        when {
            cmd == "KEYCODE:4" -> performGlobalAction(GLOBAL_ACTION_BACK)
            cmd == "KEYCODE:3" -> performGlobalAction(GLOBAL_ACTION_HOME)
            cmd == "KEYCODE:24" -> audioManager.adjustVolume(AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI)
            cmd == "KEYCODE:25" -> audioManager.adjustVolume(AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI)
            cmd == "KEYCODE:164" -> audioManager.adjustVolume(AudioManager.ADJUST_TOGGLE_MUTE, AudioManager.FLAG_SHOW_UI)
            cmd.startsWith("KEYCODE:") -> {
                val code = cmd.removePrefix("KEYCODE:").toIntOrNull() ?: return
                Runtime.getRuntime().exec(arrayOf("input", "keyevent", code.toString()))
            }
            cmd.startsWith("TEXT_SUBMIT:") -> {
                val text = cmd.removePrefix("TEXT_SUBMIT:")
                // Gán văn bản vào ô nhập đang focus qua AccessibilityNodeInfo.ACTION_SET_TEXT
                val focused = rootInActiveWindow?.findFocus(android.view.accessibility.AccessibilityNodeInfo.FOCUS_INPUT)
                val args = android.os.Bundle().apply {
                    putCharSequence(android.view.accessibility.AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
                }
                focused?.performAction(android.view.accessibility.AccessibilityNodeInfo.ACTION_SET_TEXT, args)
            }
        }
    }

    override fun onAccessibilityEvent(event: android.view.accessibility.AccessibilityEvent?) {}
    override fun onInterrupt() {}
    override fun onDestroy() {
        gattServer?.close()
        super.onDestroy()
    }
}
`;

export const ESP32_BLE_TO_HID_INO = `// esp32_projector_ble_hid_bridge.ino
// Cầu nối ESP32: KHÔNG CẦN CÀI GÌ LÊN MÁY CHIẾU ANDROID.
// 1) Ghép đôi ESP32 ("ChieuViet-HID") trong Cài đặt Bluetooth của máy chiếu Android như remote chuẩn.
// 2) Mở Chiếu Việt trên Chrome điện thoại -> chọn chuẩn "Android KeyEvent / HID" -> Quét Bluetooth BLE.

#include <BleKeyboard.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>

#define UART_SERVICE_UUID "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define UART_RX_CHAR_UUID "6e400002-b5a3-f393-e0a9-e50e24dcca9e"

BleKeyboard bleKeyboard("ChieuViet-HID", "ChieuViet", 100);

void executeCommand(const String& cmd) {
  if (!bleKeyboard.isConnected()) return;

  if (cmd == "KEYCODE:19") bleKeyboard.write(KEY_UP_ARROW);
  else if (cmd == "KEYCODE:20") bleKeyboard.write(KEY_DOWN_ARROW);
  else if (cmd == "KEYCODE:21") bleKeyboard.write(KEY_LEFT_ARROW);
  else if (cmd == "KEYCODE:22") bleKeyboard.write(KEY_RIGHT_ARROW);
  else if (cmd == "KEYCODE:23" || cmd == "KEYCODE:66") bleKeyboard.write(KEY_RETURN);
  else if (cmd == "KEYCODE:4") bleKeyboard.write(KEY_ESC);
  else if (cmd == "KEYCODE:3") bleKeyboard.write(KEY_MEDIA_WWW_HOME);
  else if (cmd == "KEYCODE:24") bleKeyboard.write(KEY_MEDIA_VOLUME_UP);
  else if (cmd == "KEYCODE:25") bleKeyboard.write(KEY_MEDIA_VOLUME_DOWN);
  else if (cmd == "KEYCODE:164") bleKeyboard.write(KEY_MEDIA_MUTE);
  else if (cmd == "KEYCODE:85") bleKeyboard.write(KEY_MEDIA_PLAY_PAUSE);
  else if (cmd == "KEYCODE:67") bleKeyboard.write(KEY_BACKSPACE);
  else if (cmd.startsWith("TEXT:")) {
    bleKeyboard.print(cmd.substring(5));
  } else if (cmd.startsWith("TEXT_SUBMIT:")) {
    bleKeyboard.print(cmd.substring(12));
    delay(40);
    bleKeyboard.write(KEY_RETURN);
  }
}

class UartRxCallbacks : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic* pChar) override {
    std::string val = pChar->getValue();
    if (val.empty()) return;
    String cmd = String(val.c_str());
    cmd.trim();
    executeCommand(cmd);
  }
};

void setup() {
  Serial.begin(115200);
  bleKeyboard.begin();
  // Thêm dịch vụ Nordic UART song song để Chrome điện thoại gửi lệnh BLE vào ESP32
  BLEServer* server = BLEDevice::getServer();
  if (server) {
    BLEService* uartSvc = server->createService(UART_SERVICE_UUID);
    BLECharacteristic* rxChar = uartSvc->createCharacteristic(
      UART_RX_CHAR_UUID,
      BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR
    );
    rxChar->setCallbacks(new UartRxCallbacks());
    uartSvc->start();
  }
}

void loop() {
  delay(20);
}
`;
