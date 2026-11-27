plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.chieuviet.remote"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.chieuviet.remote"
        // Android 9 (API 28) is required for native BluetoothHidDevice API
        minSdk = 28
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

// Automatically bundle the compiled Vite web app (../dist) into APK assets/www before build
val copyWebDist by tasks.registering(Copy::class) {
    val distDir = rootProject.file("../dist")
    from(distDir)
    into(file("src/main/assets/www"))
    doFirst {
        if (!distDir.exists() || !file("${distDir.absolutePath}/index.html").exists()) {
            throw GradleException(
                "Không tìm thấy thư mục dist/. Hãy chạy 'npm run build' ở thư mục gốc trước khi build APK."
            )
        }
    }
}

tasks.named("preBuild") {
    dependsOn(copyWebDist)
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
}
