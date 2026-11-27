package com.chieuviet.remote

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothHidDevice
import android.bluetooth.BluetoothHidDeviceAppSdpSettings
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.text.Normalizer
import java.util.concurrent.Executors

/**
 * Native Android Bluetooth HID Device bridge.
 *
 * Registers the phone as a standard 3-report USB/Bluetooth HID Peripheral:
 *  - Report ID 1: Standard Keyboard (D-pad arrows, Enter, Esc, Backspace, Space, ASCII text)
 *  - Report ID 2: Consumer Control Remote (Home, Back, Menu, Volume Up/Down/Mute, Play/Pause, Seek, Power)
 *  - Report ID 3: Relative 3-Button Mouse (Touchpad pointer move & click)
 *
 * Because Android projectors natively accept Bluetooth HID remotes/keyboards,
 * no companion software needs to be installed on the projector.
 */
class BluetoothHidBridge(
    private val activity: MainActivity,
    private val webView: WebView
) {
    private val mainHandler = Handler(Looper.getMainLooper())
    private val hidExecutor = Executors.newSingleThreadExecutor()

    private val bluetoothManager =
        activity.getSystemService(Context.BLUETOOTH_SERVICE) as BluetoothManager
    private val bluetoothAdapter: BluetoothAdapter? = bluetoothManager.adapter

    private var hidDevice: BluetoothHidDevice? = null
    private var hidAppRegistered = false
    private var connectedHost: BluetoothDevice? = null
    private var pendingConnectDevice: BluetoothDevice? = null
    private var receiverRegistered = false

    companion object {
        private const val REPORT_ID_KEYBOARD = 1
        private const val REPORT_ID_CONSUMER = 2
        private const val REPORT_ID_MOUSE = 3

        // Combo USB HID Descriptor: Keyboard (ID 1) + Consumer Control (ID 2) + Relative Mouse (ID 3)
        private val HID_REPORT_DESCRIPTOR = byteArrayOf(
            // === Report ID 1: Keyboard ===
            0x05, 0x01,       // Usage Page (Generic Desktop)
            0x09, 0x06,       // Usage (Keyboard)
            0xA1.toByte(), 0x01, // Collection (Application)
            0x85.toByte(), REPORT_ID_KEYBOARD.toByte(),
            0x05, 0x07,       //   Usage Page (Key Codes)
            0x19, 0xE0.toByte(), // Usage Minimum (224)
            0x29, 0xE7.toByte(), // Usage Maximum (231)
            0x15, 0x00,       //   Logical Minimum (0)
            0x25, 0x01,       //   Logical Maximum (1)
            0x75, 0x01,       //   Report Size (1)
            0x95.toByte(), 0x08, // Report Count (8)
            0x81.toByte(), 0x02, // Input (Data, Variable, Absolute) - Modifier byte
            0x95.toByte(), 0x01, // Report Count (1)
            0x75, 0x08,       //   Report Size (8)
            0x81.toByte(), 0x01, // Input (Constant) - Reserved byte
            0x95.toByte(), 0x06, // Report Count (6)
            0x75, 0x08,       //   Report Size (8)
            0x15, 0x00,       //   Logical Minimum (0)
            0x25, 0x65,       //   Logical Maximum (101)
            0x05, 0x07,       //   Usage Page (Key Codes)
            0x19, 0x00,       //   Usage Minimum (0)
            0x29, 0x65,       //   Usage Maximum (101)
            0x81.toByte(), 0x00, // Input (Data, Array) - 6 keycodes
            0xC0.toByte(),    // End Collection

            // === Report ID 2: Consumer Control (Android TV / Projector Remote Keys) ===
            0x05, 0x0C,       // Usage Page (Consumer)
            0x09, 0x01,       // Usage (Consumer Control)
            0xA1.toByte(), 0x01, // Collection (Application)
            0x85.toByte(), REPORT_ID_CONSUMER.toByte(),
            0x15, 0x00,       //   Logical Minimum (0)
            0x26, 0xFF.toByte(), 0x03, // Logical Maximum (0x03FF)
            0x19, 0x00,       //   Usage Minimum (0)
            0x2A, 0xFF.toByte(), 0x03, // Usage Maximum (0x03FF)
            0x75, 0x10,       //   Report Size (16)
            0x95.toByte(), 0x01, // Report Count (1)
            0x81.toByte(), 0x00, // Input (Data, Array)
            0xC0.toByte(),    // End Collection

            // === Report ID 3: Relative Mouse (Touchpad) ===
            0x05, 0x01,       // Usage Page (Generic Desktop)
            0x09, 0x02,       // Usage (Mouse)
            0xA1.toByte(), 0x01, // Collection (Application)
            0x85.toByte(), REPORT_ID_MOUSE.toByte(),
            0x09, 0x01,       //   Usage (Pointer)
            0xA1.toByte(), 0x00, // Collection (Physical)
            0x05, 0x09,       //     Usage Page (Buttons)
            0x19, 0x01,       //     Usage Minimum (1)
            0x29, 0x03,       //     Usage Maximum (3)
            0x15, 0x00,       //     Logical Minimum (0)
            0x25, 0x01,       //     Logical Maximum (1)
            0x95.toByte(), 0x03, //   Report Count (3)
            0x75, 0x01,       //     Report Size (1)
            0x81.toByte(), 0x02, //   Input (Data, Variable, Absolute)
            0x95.toByte(), 0x01, //   Report Count (1)
            0x75, 0x05,       //     Report Size (5)
            0x81.toByte(), 0x01, //   Input (Constant)
            0x05, 0x01,       //     Usage Page (Generic Desktop)
            0x09, 0x30,       //     Usage (X)
            0x09, 0x31,       //     Usage (Y)
            0x15, 0x81.toByte(), //   Logical Minimum (-127)
            0x25, 0x7F,       //     Logical Maximum (127)
            0x75, 0x08,       //     Report Size (8)
            0x95.toByte(), 0x02, //   Report Count (2)
            0x81.toByte(), 0x06, //   Input (Data, Variable, Relative)
            0xC0.toByte(),    //   End Collection
            0xC0.toByte()     // End Collection
        )
    }

    private val discoveryReceiver = object : BroadcastReceiver() {
        @SuppressLint("MissingPermission")
        override fun onReceive(context: Context, intent: Intent) {
            when (intent.action) {
                BluetoothDevice.ACTION_FOUND -> {
                    val device: BluetoothDevice? =
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            intent.getParcelableExtra(
                                BluetoothDevice.EXTRA_DEVICE,
                                BluetoothDevice::class.java
                            )
                        } else {
                            @Suppress("DEPRECATION")
                            intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)
                        }
                    if (device != null && hasConnectPermission()) {
                        emitEvent(
                            JSONObject().apply {
                                put("type", "device_found")
                                put("device", deviceToJson(device))
                            }
                        )
                    }
                }

                BluetoothAdapter.ACTION_DISCOVERY_FINISHED -> {
                    emitEvent(JSONObject().apply { put("type", "discovery_finished") })
                }

                BluetoothDevice.ACTION_BOND_STATE_CHANGED -> {
                    val device: BluetoothDevice? =
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            intent.getParcelableExtra(
                                BluetoothDevice.EXTRA_DEVICE,
                                BluetoothDevice::class.java
                            )
                        } else {
                            @Suppress("DEPRECATION")
                            intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)
                        }
                    val bondState =
                        intent.getIntExtra(BluetoothDevice.EXTRA_BOND_STATE, BluetoothDevice.ERROR)
                    if (device != null && pendingConnectDevice?.address == device.address) {
                        if (bondState == BluetoothDevice.BOND_BONDED) {
                            pendingConnectDevice = null
                            connectHidHostInternal(device)
                        } else if (bondState == BluetoothDevice.BOND_NONE) {
                            pendingConnectDevice = null
                            emitError("Không thể ghép đôi Bluetooth với thiết bị này. Hãy chấp nhận mã ghép đôi trên màn hình máy chiếu.")
                        }
                    }
                }
            }
        }
    }

    private val hidCallback = object : BluetoothHidDevice.Callback() {
        @SuppressLint("MissingPermission")
        override fun onAppStatusChanged(pluggedDevice: BluetoothDevice?, registered: Boolean) {
            hidAppRegistered = registered
            emitEvent(
                JSONObject().apply {
                    put("type", "hid_ready")
                    put("registered", registered)
                }
            )
            if (registered && pendingConnectDevice != null) {
                val target = pendingConnectDevice
                pendingConnectDevice = null
                if (target != null) connectHidHostInternal(target)
            }
        }

        @SuppressLint("MissingPermission")
        override fun onConnectionStateChanged(device: BluetoothDevice, state: Int) {
            when (state) {
                BluetoothProfile.STATE_CONNECTED -> {
                    connectedHost = device
                    emitEvent(
                        JSONObject().apply {
                            put("type", "connected")
                            put("device", deviceToJson(device))
                        }
                    )
                }

                BluetoothProfile.STATE_CONNECTING -> {
                    emitEvent(
                        JSONObject().apply {
                            put("type", "connecting")
                            put("device", deviceToJson(device))
                        }
                    )
                }

                BluetoothProfile.STATE_DISCONNECTED -> {
                    if (connectedHost?.address == device.address) {
                        connectedHost = null
                    }
                    emitEvent(
                        JSONObject().apply {
                            put("type", "disconnected")
                            put("address", device.address)
                        }
                    )
                }
            }
        }
    }

    private val profileListener = object : BluetoothProfile.ServiceListener {
        @SuppressLint("MissingPermission")
        override fun onServiceConnected(profile: Int, proxy: BluetoothProfile) {
            if (profile != BluetoothProfile.HID_DEVICE) return
            hidDevice = proxy as BluetoothHidDevice
            if (!hasConnectPermission()) return
            val sdp = BluetoothHidDeviceAppSdpSettings(
                "Chieu Viet Remote",
                "Bluetooth Remote & Keyboard for Android Projector",
                "ChieuViet",
                BluetoothHidDevice.SUBCLASS1_COMBO,
                HID_REPORT_DESCRIPTOR
            )
            hidDevice?.registerApp(sdp, null, null, hidExecutor, hidCallback)
        }

        override fun onServiceDisconnected(profile: Int) {
            if (profile == BluetoothProfile.HID_DEVICE) {
                hidAppRegistered = false
                hidDevice = null
                connectedHost = null
            }
        }
    }

    fun initialize() {
        if (!receiverRegistered) {
            val filter = IntentFilter().apply {
                addAction(BluetoothDevice.ACTION_FOUND)
                addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED)
                addAction(BluetoothDevice.ACTION_BOND_STATE_CHANGED)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                activity.registerReceiver(discoveryReceiver, filter, Context.RECEIVER_EXPORTED)
            } else {
                activity.registerReceiver(discoveryReceiver, filter)
            }
            receiverRegistered = true
        }
        ensureHidProfileProxy()
    }

    @SuppressLint("MissingPermission")
    fun ensureHidProfileProxy() {
        val adapter = bluetoothAdapter ?: return
        if (!adapter.isEnabled || !hasConnectPermission()) return
        if (hidDevice == null) {
            adapter.getProfileProxy(activity, profileListener, BluetoothProfile.HID_DEVICE)
        }
    }

    @SuppressLint("MissingPermission")
    fun cleanup() {
        try {
            if (receiverRegistered) {
                activity.unregisterReceiver(discoveryReceiver)
                receiverRegistered = false
            }
        } catch (_: Exception) {
        }
        try {
            if (hasConnectPermission()) {
                connectedHost?.let { hidDevice?.disconnect(it) }
                hidDevice?.unregisterApp()
            }
            hidDevice?.let { bluetoothAdapter?.closeProfileProxy(BluetoothProfile.HID_DEVICE, it) }
        } catch (_: Exception) {
        }
        hidDevice = null
        connectedHost = null
        hidExecutor.shutdownNow()
    }

    private fun hasConnectPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            ContextCompat.checkSelfPermission(
                activity,
                Manifest.permission.BLUETOOTH_CONNECT
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    private fun hasScanPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            ContextCompat.checkSelfPermission(
                activity,
                Manifest.permission.BLUETOOTH_SCAN
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            ContextCompat.checkSelfPermission(
                activity,
                Manifest.permission.ACCESS_FINE_LOCATION
            ) == PackageManager.PERMISSION_GRANTED
        }
    }

    @SuppressLint("MissingPermission")
    private fun deviceToJson(device: BluetoothDevice): JSONObject {
        val safeName = try {
            device.name?.takeIf { it.isNotBlank() } ?: "Thiết bị Bluetooth (${device.address.takeLast(5)})"
        } catch (_: SecurityException) {
            "Thiết bị Bluetooth"
        }
        return JSONObject().apply {
            put("name", safeName)
            put("address", device.address)
            put("bonded", device.bondState == BluetoothDevice.BOND_BONDED)
            put("deviceClass", device.bluetoothClass?.majorDeviceClass ?: 0)
        }
    }

    private fun emitEvent(payload: JSONObject) {
        val js = "window.__onAndroidHidEvent && window.__onAndroidHidEvent(${JSONObject.quote(payload.toString())});"
        mainHandler.post {
            webView.evaluateJavascript(js, null)
        }
    }

    private fun emitError(message: String) {
        emitEvent(
            JSONObject().apply {
                put("type", "error")
                put("message", message)
            }
        )
    }

    @JavascriptInterface
    fun isAvailable(): Boolean = bluetoothAdapter != null

    @JavascriptInterface
    fun isBluetoothEnabled(): Boolean = bluetoothAdapter?.isEnabled == true

    @JavascriptInterface
    fun requestBluetoothPermissions() {
        mainHandler.post {
            activity.requestRuntimePermissions()
        }
    }

    @JavascriptInterface
    @SuppressLint("MissingPermission")
    fun getBondedDevicesJson(): String {
        val array = JSONArray()
        val adapter = bluetoothAdapter ?: return array.toString()
        if (!hasConnectPermission()) {
            requestBluetoothPermissions()
            return array.toString()
        }
        ensureHidProfileProxy()
        adapter.bondedDevices?.forEach { device ->
            array.put(deviceToJson(device))
        }
        return array.toString()
    }

    @JavascriptInterface
    @SuppressLint("MissingPermission")
    fun startDiscovery(): Boolean {
        val adapter = bluetoothAdapter ?: run {
            emitError("Điện thoại không có bộ phát Bluetooth.")
            return false
        }
        if (!adapter.isEnabled) {
            emitError("Vui lòng bật Bluetooth trên điện thoại trước khi quét.")
            return false
        }
        if (!hasScanPermission() || !hasConnectPermission()) {
            requestBluetoothPermissions()
            emitError("Vui lòng cấp quyền Bluetooth để quét máy chiếu xung quanh.")
            return false
        }
        ensureHidProfileProxy()
        if (adapter.isDiscovering) {
            adapter.cancelDiscovery()
        }
        return adapter.startDiscovery()
    }

    @JavascriptInterface
    @SuppressLint("MissingPermission")
    fun stopDiscovery() {
        if (hasScanPermission() && bluetoothAdapter?.isDiscovering == true) {
            bluetoothAdapter.cancelDiscovery()
        }
    }

    @JavascriptInterface
    @SuppressLint("MissingPermission")
    fun makeDiscoverable(seconds: Int) {
        mainHandler.post {
            if (!hasConnectPermission()) {
                activity.requestRuntimePermissions()
                return@post
            }
            val intent = Intent(BluetoothAdapter.ACTION_REQUEST_DISCOVERABLE).apply {
                putExtra(BluetoothAdapter.EXTRA_DISCOVERABLE_DURATION, seconds.coerceIn(30, 300))
            }
            activity.startActivity(intent)
        }
    }

    @JavascriptInterface
    fun openBluetoothSettings() {
        mainHandler.post {
            activity.startActivity(Intent(Settings.ACTION_BLUETOOTH_SETTINGS))
        }
    }

    @JavascriptInterface
    @SuppressLint("MissingPermission")
    fun connectDevice(address: String): Boolean {
        val adapter = bluetoothAdapter ?: return false
        if (!hasConnectPermission()) {
            requestBluetoothPermissions()
            emitError("Cần cấp quyền Kết nối Bluetooth trước.")
            return false
        }
        if (hasScanPermission() && adapter.isDiscovering) {
            adapter.cancelDiscovery()
        }
        val device = try {
            adapter.getRemoteDevice(address)
        } catch (_: IllegalArgumentException) {
            emitError("Địa chỉ Bluetooth không hợp lệ.")
            return false
        }

        ensureHidProfileProxy()

        if (device.bondState != BluetoothDevice.BOND_BONDED) {
            pendingConnectDevice = device
            emitEvent(
                JSONObject().apply {
                    put("type", "bonding")
                    put("device", deviceToJson(device))
                }
            )
            return device.createBond()
        }

        if (!hidAppRegistered || hidDevice == null) {
            pendingConnectDevice = device
            ensureHidProfileProxy()
            return true
        }

        return connectHidHostInternal(device)
    }

    @SuppressLint("MissingPermission")
    private fun connectHidHostInternal(device: BluetoothDevice): Boolean {
        val hid = hidDevice ?: run {
            emitError("Dịch vụ Bluetooth HID chưa sẵn sàng. Hãy thử lại sau 1 giây.")
            return false
        }
        return try {
            hid.connect(device)
        } catch (e: Exception) {
            emitError("Không thể kết nối HID tới máy chiếu: ${e.message}")
            false
        }
    }

    @JavascriptInterface
    @SuppressLint("MissingPermission")
    fun disconnectDevice() {
        if (!hasConnectPermission()) return
        connectedHost?.let { host ->
            hidDevice?.disconnect(host)
        }
        connectedHost = null
    }

    @JavascriptInterface
    fun sendAction(actionJson: String): Boolean {
        val host = connectedHost ?: return false
        val hid = hidDevice ?: return false
        return try {
            val obj = JSONObject(actionJson)
            when (obj.optString("type")) {
                "NAV_DIR" -> when (obj.optString("direction")) {
                    "up" -> sendKeyboardTap(hid, host, 0, 0x52)    // Up Arrow
                    "down" -> sendKeyboardTap(hid, host, 0, 0x51)  // Down Arrow
                    "left" -> sendKeyboardTap(hid, host, 0, 0x50)  // Left Arrow
                    "right" -> sendKeyboardTap(hid, host, 0, 0x4F) // Right Arrow
                    else -> false
                }

                "NAV_OK" -> sendKeyboardTap(hid, host, 0, 0x28) // Enter / DPAD_CENTER
                "NAV_BACK" -> sendConsumerTap(hid, host, 0x0224) || sendKeyboardTap(hid, host, 0, 0x29)
                "NAV_HOME" -> sendConsumerTap(hid, host, 0x0223)
                "NAV_MENU" -> sendConsumerTap(hid, host, 0x0040)
                "POWER_TOGGLE", "POWER_SET" -> sendConsumerTap(hid, host, 0x0030)
                "VOLUME_STEP" -> {
                    val delta = obj.optInt("delta", 5)
                    sendConsumerTap(hid, host, if (delta >= 0) 0x00E9 else 0x00EA)
                }

                "MUTE_TOGGLE", "MUTE_SET" -> sendConsumerTap(hid, host, 0x00E2)
                "MEDIA_PLAY_PAUSE" -> sendConsumerTap(hid, host, 0x00CD)
                "MEDIA_SEEK" -> {
                    val dir = obj.optString("direction", "forward")
                    sendConsumerTap(hid, host, if (dir == "forward") 0x00B3 else 0x00B4)
                }

                "TOUCHPAD_MOVE" -> {
                    val dx = (obj.optDouble("dx", 0.0) * 6.0).toInt().coerceIn(-127, 127)
                    val dy = (obj.optDouble("dy", 0.0) * 6.0).toInt().coerceIn(-127, 127)
                    sendMouseReport(hid, host, 0, dx, dy)
                }

                "TOUCHPAD_CLICK" -> {
                    sendMouseReport(hid, host, 1, 0, 0)
                    Thread.sleep(25)
                    sendMouseReport(hid, host, 0, 0, 0)
                }

                "KEYBOARD_TEXT_SEND" -> {
                    val text = obj.optString("text", "")
                    val submit = obj.optBoolean("submit", false)
                    typeTextViaHid(hid, host, text, submit)
                }

                "KEYBOARD_KEY" -> when (obj.optString("key").uppercase()) {
                    "BACKSPACE" -> sendKeyboardTap(hid, host, 0, 0x2A)
                    "ENTER" -> sendKeyboardTap(hid, host, 0, 0x28)
                    "SPACE" -> sendKeyboardTap(hid, host, 0, 0x2C)
                    "TAB" -> sendKeyboardTap(hid, host, 0, 0x2B)
                    "ESC" -> sendKeyboardTap(hid, host, 0, 0x29)
                    "BACK" -> sendConsumerTap(hid, host, 0x0224)
                    "HOME" -> sendConsumerTap(hid, host, 0x0223)
                    else -> false
                }

                else -> false
            }
        } catch (_: Exception) {
            false
        }
    }

    @SuppressLint("MissingPermission")
    private fun sendKeyboardTap(
        hid: BluetoothHidDevice,
        host: BluetoothDevice,
        modifier: Int,
        keyCode: Int
    ): Boolean {
        if (!hasConnectPermission()) return false
        val down = byteArrayOf(modifier.toByte(), 0, keyCode.toByte(), 0, 0, 0, 0, 0)
        val up = ByteArray(8)
        val ok = hid.sendReport(host, REPORT_ID_KEYBOARD, down)
        Thread.sleep(18)
        hid.sendReport(host, REPORT_ID_KEYBOARD, up)
        return ok
    }

    @SuppressLint("MissingPermission")
    private fun sendConsumerTap(
        hid: BluetoothHidDevice,
        host: BluetoothDevice,
        usage: Int
    ): Boolean {
        if (!hasConnectPermission()) return false
        val down = byteArrayOf((usage and 0xFF).toByte(), ((usage shr 8) and 0xFF).toByte())
        val up = byteArrayOf(0, 0)
        val ok = hid.sendReport(host, REPORT_ID_CONSUMER, down)
        Thread.sleep(20)
        hid.sendReport(host, REPORT_ID_CONSUMER, up)
        return ok
    }

    @SuppressLint("MissingPermission")
    private fun sendMouseReport(
        hid: BluetoothHidDevice,
        host: BluetoothDevice,
        buttons: Int,
        dx: Int,
        dy: Int
    ): Boolean {
        if (!hasConnectPermission()) return false
        val report = byteArrayOf(buttons.toByte(), dx.toByte(), dy.toByte())
        return hid.sendReport(host, REPORT_ID_MOUSE, report)
    }

    private fun typeTextViaHid(
        hid: BluetoothHidDevice,
        host: BluetoothDevice,
        rawText: String,
        submit: Boolean
    ): Boolean {
        // HID keyboard scancodes use US-ASCII layout; normalize Vietnamese diacritics cleanly
        // so search queries on YouTube/Netflix/Google TV always arrive reliably.
        val normalized = Normalizer.normalize(rawText, Normalizer.Form.NFD)
            .replace(Regex("\\p{InCombiningDiacriticalMarks}+"), "")
            .replace('đ', 'd')
            .replace('Đ', 'D')

        for (ch in normalized) {
            val mapped = charToHidKey(ch) ?: continue
            sendKeyboardTap(hid, host, mapped.first, mapped.second)
            Thread.sleep(14)
        }
        if (submit) {
            Thread.sleep(30)
            sendKeyboardTap(hid, host, 0, 0x28) // Enter
        }
        return true
    }

    private fun charToHidKey(ch: Char): Pair<Int, Int>? {
        val shift = 0x02
        return when (ch) {
            in 'a'..'z' -> 0 to (0x04 + (ch - 'a'))
            in 'A'..'Z' -> shift to (0x04 + (ch - 'A'))
            in '1'..'9' -> 0 to (0x1E + (ch - '1'))
            '0' -> 0 to 0x27
            ' ' -> 0 to 0x2C
            '\n' -> 0 to 0x28
            '-' -> 0 to 0x2D
            '_' -> shift to 0x2D
            '=' -> 0 to 0x2E
            '+' -> shift to 0x2E
            '.' -> 0 to 0x37
            ',' -> 0 to 0x36
            '/' -> 0 to 0x38
            '?' -> shift to 0x38
            ':' -> shift to 0x33
            ';' -> 0 to 0x33
            '@' -> shift to 0x1F
            '!' -> shift to 0x1E
            else -> null
        }
    }
}
