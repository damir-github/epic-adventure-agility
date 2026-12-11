package com.epicadventure.agility.core.database

import androidx.room.Dao
import androidx.room.Entity
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Upsert
import kotlinx.coroutines.flow.Flow

/**
 * The last content payload (`GET /content`, M4-02) as received, so screens open instantly and
 * offline (TS §9.1). One row; filled in M5.
 */
@Entity(tableName = "content_cache")
data class ContentCacheEntity(
    @PrimaryKey val id: Int = SINGLE_ROW,
    val json: String,
    val fetchedAtEpochMs: Long,
) {
    companion object {
        const val SINGLE_ROW = 1
    }
}

@Dao
interface ContentCacheDao {
    @Query("SELECT * FROM content_cache WHERE id = ${ContentCacheEntity.SINGLE_ROW}")
    fun observe(): Flow<ContentCacheEntity?>

    @Upsert
    suspend fun save(entry: ContentCacheEntity)
}
