# WorkManager creates its Room database by reflection; R8 removes the constructor
# in release builds and the app then crashes on start.
-keep class * extends androidx.room.RoomDatabase { <init>(); }
