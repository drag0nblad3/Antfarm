# Android packaging
Application ID com.drag0nblad3.antfarm, API 26+, target 35. Offline WebView wrapper with local HTTPS asset loader, no Internet permission, no JS bridge. Keep the original signing key and both passwords offline. Base64 is not encryption.

Add these Actions repository secrets: ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD. The workflow **Signed Android APK** can be run manually on main, or triggers when the Android version/build configuration changes on main. Download Antfarm-signed-apk from the successful run. Tests, unsigned build, alignment, signing, verification and checksum are included. No automatic distribution. Increase versionCode for updates. The first build and on-device smoke tests are not verified yet.

Local unsigned build: JDK 17, Gradle 8.9, SDK 35 and build tools 35.0.0: gradle -p android :app:assembleRelease.
