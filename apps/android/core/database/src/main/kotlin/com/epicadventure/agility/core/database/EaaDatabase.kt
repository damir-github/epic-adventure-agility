package com.epicadventure.agility.core.database

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

/** The app's local database. Bump [version] with a migration whenever an entity changes. */
@Database(entities = [ContentCacheEntity::class], version = 1, exportSchema = true)
abstract class EaaDatabase : RoomDatabase() {
    abstract fun contentCache(): ContentCacheDao
}

@Module
@InstallIn(SingletonComponent::class)
object DatabaseModule {
    @Provides
    @Singleton
    fun database(@ApplicationContext context: Context): EaaDatabase =
        Room.databaseBuilder(context, EaaDatabase::class.java, "eaa.db").build()

    @Provides
    fun contentCache(database: EaaDatabase): ContentCacheDao = database.contentCache()
}
