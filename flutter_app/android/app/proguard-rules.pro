# Flutter wrapper
-keep class io.flutter.app.** { *; }
-keep class io.flutter.plugin.** { *; }
-keep class io.flutter.util.** { *; }
-keep class io.flutter.view.** { *; }
-keep class io.flutter.** { *; }
-keep class io.flutter.plugins.** { *; }

# image_picker
-keep class io.flutter.plugins.imagepicker.** { *; }

# share_plus
-keep class dev.fluttercommunity.plus.share.** { *; }

# gallery_saver
-keep class com.example.gallery_saver.** { *; }

# Gson / JSON (in case any plugin uses it)
-keepattributes Signature
-keepattributes *Annotation*
-dontwarn sun.misc.**
