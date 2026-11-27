# Hướng dẫn đóng gói file APK (Chiếu Việt — Điều khiển Máy chiếu Bluetooth HID)

Dự án Android bản địa nằm hoàn chỉnh trong thư mục `android/`, sử dụng **Android `BluetoothHidDevice` API (Android 9+)** để biến điện thoại thành Remote + Bàn phím + Chuột Bluetooth HID thật, ghép đôi thẳng vào Bluetooth mặc định của máy chiếu Android (HY300, Wanbo, XGIMI, Xiaomi, Android TV...) mà **không cần cài gì trên máy chiếu**.

## Cách 1: Build tự động trên Cloud (Không cần cài Android Studio)
1. Tải mã nguồn / đẩy dự án lên GitHub.
2. Vào tab **Actions** → chọn workflow **Build Android APK (Chiếu Việt)** → nhấn **Run workflow**.
3. Sau ~2 phút, tải file `ChieuViet-Bluetooth-Remote-APK` (`app-debug.apk`) về điện thoại Android và cài đặt.

## Cách 2: Build trên máy tính (Android Studio hoặc Gradle)
1. Chạy lệnh build giao diện web ở thư mục gốc:
   ```bash
   npm install
   npm run build
   ```
2. Mở thư mục `android/` bằng **Android Studio** (hoặc chạy `gradle assembleDebug` trong thư mục `android/`).
   Gradle sẽ tự động sao chép thư mục `dist/` vào `android/app/src/main/assets/www/` và xuất file:
   `android/app/build/outputs/apk/debug/app-debug.apk`
3. Chép file `app-debug.apk` sang điện thoại Android và cài đặt.

## Cách dùng trên điện thoại sau khi cài APK
1. Mở ứng dụng **Chiếu Việt** → cấp quyền **Bluetooth** & **Micro**.
2. Vào mục **Bluetooth** → nhấn **Quét máy chiếu Bluetooth** (hoặc chọn máy chiếu Android đã ghép trong danh sách) → nhấn **Kết nối HID**.
3. Khi máy chiếu Android hiện hộp thoại ghép đôi, chọn **Chấp nhận / Pair**. Từ lúc đó mọi phím điều hướng, âm lượng, chuột cảm ứng, bàn phím ảo và giọng nói tiếng Việt sẽ điều khiển trực tiếp máy chiếu Android qua Bluetooth.
